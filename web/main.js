import { optics } from "./foil.js";
import { plan, monument } from "./monuments.js";
import { makeCurio, species } from "./curios.js";
import * as T from "./three.module.min.js";
import { build, describeHive, halo, TORUS } from "./scenery.js";
const $ = (id) => document.getElementById(id),
  menu = $("menu"),
  guide = $("guide"),
  prompt = $("prompt");
const {
  instance: { exports: game },
} = await WebAssembly.instantiate(
  await (await fetch("mneme.wasm")).arrayBuffer(),
);
const renderer = new T.WebGLRenderer({ antialias: true }),
  canvas = renderer.domElement;
document.body.prepend(canvas);
renderer.xr.enabled = true;
const scene = new T.Scene(),
  rig = new T.Group(),
  camera = new T.PerspectiveCamera(73, 1, 0.035, 100);
rig.add(camera);
scene.add(rig);
scene.background = new T.Color(0x09151b);
let dirty = true,
  previous = "";
T.DefaultLoadingManager.onLoad = () => (dirty = true);
function setEffects(enabled) {
  optics.effects.value = enabled ? 1 : 0;
  $("foil").textContent =
    "Holographic foil · " + (enabled ? "On" : "Off") + " (H)";
  $("foil").setAttribute("aria-pressed", String(enabled));
  dirty = true;
}
let enabled = true;
try {
  enabled = localStorage.getItem("mneme:foil") !== "off";
} catch {}
setEffects(enabled);
$("foil").onclick = () => {
  setEffects(!optics.effects.value);
  try {
    localStorage.setItem("mneme:foil", optics.effects.value ? "on" : "off");
  } catch {}
};
function resize() {
  dirty = true;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.setSize(innerWidth, innerHeight);
}
onresize = resize;
resize();
const rooms = new Map(),
  keys = new Set(),
  vec = new T.Vector3(),
  dir = new T.Vector3(),
  side = new T.Vector3(),
  lift = new T.Vector3();
// Use a local flight frame so rolling through vertical never flips the mouse axes.
const attitude = new T.Quaternion(),
  turn = new T.Quaternion(),
  angles = new T.Euler();
function rotateFlight(dx, dy, roll) {
  attitude
    .multiply(turn.setFromEuler(angles.set(dy, dx, roll, "YXZ")))
    .normalize();
}
function levelView() {
  const look = dir.set(0, 0, -1).applyQuaternion(attitude);
  if (Math.hypot(look.x, look.z) > 0.0001) yaw = Math.atan2(-look.x, -look.z);
  pitch = Math.asin(T.MathUtils.clamp(look.y, -1, 1));
  attitude.setFromEuler(angles.set(pitch, yaw, 0, "YXZ"));
}

let at = -1,
  yaw = 0,
  pitch = 0,
  near = null,
  seed,
  lamps = {},
  last = 0,
  drag = false,
  active = false;
let journal = {},
  clock = 0,
  subject = null;
const sightings = new Set(),
  offset = new T.Vector3();
const chambers = [null, [], []],
  giants = [null, null, null],
  titles = ["", "The Lantern Grove", "The Astral Foundry"];
const zone = (i) => (i >= 162 ? game.info(i, 24) : 0);
const origin = (i) =>
  new T.Vector3(...[0, 1, 2].map((k) => game.info(i, k) * 4));
const starRooms = new Set();
const loopStars = new Set();
let savedHive = new Set(),
  savedLoop = new Set(),
  laps = 0,
  homeCentre = [0, 0, 0];
const circuitHint =
  "<kbd>W</kbd> Follow gold to return<i></i><kbd>Shift</kbd> Boost<i></i><kbd>B</kbd> Mark<i></i><kbd>Q / E</kbd> Roll";
function prepareLoop() {
  loopStars.clear();
  // Ten pearls on the solar circuit, fourteen off the beaten path.
  const others = [];
  for (let i = TORUS; i < TORUS + 500; i++) {
    if (game.info(i, 25) & 3) loopStars.add(i);
    else others.push(i);
  }
  others.sort((a, b) => (game.info(a, 4) >>> 0) - (game.info(b, 4) >>> 0));
  for (const i of others.slice(0, 14)) loopStars.add(i);
  savedLoop = new Set();
  try {
    savedLoop = new Set(
      JSON.parse(localStorage.getItem("mneme:loop:" + seed) || "[]").filter(
        (i) => loopStars.has(i),
      ),
    );
  } catch {}
}
function placeLoopRoom(i, r) {
  // Choose the nearby periodic image. The render neighbourhood is strictly
  // smaller than half a period, so each visible room has one unambiguous lift.
  for (let k = 0; k < 3; k++) {
    const here = game.centre(k),
      delta = game.info(i, k) - here;
    r.position.setComponent(
      k,
      5 * (here + delta - 10 * Math.round(delta / 10)),
    );
  }
}
function enterLoop() {
  yaw = -Math.PI / 4;
  pitch = 0;
  attitude.setFromEuler(angles.set(0, yaw, 0, "YXZ"));
  laps = 0;
  homeCentre = [0, 0, 0];
  // Force a new placement even when restarting from a translated home.
  const destination = game.enter_torus();
  if (at === destination) at = -1;
  refresh(destination);
  guide.innerHTML = circuitHint;
  guide.hidden = false;
}

let collected = new Set(),
  flashUntil = 0;
function arrange(total) {
  starRooms.clear();
  starRooms.add(162);
  for (const z of [1, 2]) {
    if (giants[z]) disposeRoom(giants[z]);
    giants[z] = null;
    chambers[z] = [];
  }
  const districts = Array.from({ length: 6 }, () => []);
  for (let i = 163; i < total; i++) {
    const z = zone(i);
    if (z) {
      chambers[z].push(i);
      if (game.info(i, 25) === 16383) starRooms.add(i);
    } else districts[describeHive(i, game.info).district].push(i);
  }
  for (const [j, list] of districts.entries()) {
    list.sort((a, b) => (game.info(a, 4) >>> 0) - (game.info(b, 4) >>> 0));
    for (const id of list.slice(0, 3 + (j % 2))) starRooms.add(id);
  }
  collected = new Set();
  try {
    collected = new Set(
      JSON.parse(localStorage.getItem("mneme:stars:" + seed) || "[]").filter(
        (id) => starRooms.has(id),
      ),
    );
  } catch {}
  savedHive = collected;
  prepareLoop();
  flashUntil = 0;
  $("toast").hidden = true;
  score();
}
function score() {
  const n = collected.size;
  $("progress").textContent = n + " / " + (n < 12 ? 12 : 24);
  $("goal").textContent =
    n === 24
      ? "All 24 stars found"
      : n >= 12
        ? "Constellation complete · " + n + " of 24"
        : "Find 12 astral stars · " + n + " collected";
  $("stars").classList.toggle("won", n >= 12);
  // The first twelve stars form a winged constellation. The remaining
  // twelve fill the surrounding sky.
  const wings = [
    [15, 16],
    [61, 22],
    [91, 38],
    [121, 29],
    [154, 45],
    [170, 12],
    [186, 45],
    [219, 29],
    [249, 38],
    [279, 22],
    [325, 16],
    [170, 57],
  ];
  const points = wings.concat([
    [25, 47],
    [48, 32],
    [72, 55],
    [95, 12],
    [134, 15],
    [144, 55],
    [196, 55],
    [206, 15],
    [245, 12],
    [268, 55],
    [292, 32],
    [315, 47],
  ]);
  let paths = "";
  for (const [a, b] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 8],
    [8, 9],
    [9, 10],
    [10, 11],
    [11, 0],
    [4, 11],
    [6, 11],
  ]) {
    paths +=
      '<path stroke="' +
      (n > Math.max(a, b) ? "#edc880" : "#475955") +
      '" stroke-width="1" d="M' +
      wings[a] +
      "L" +
      wings[b] +
      '"/>';
  }
  $("sky").innerHTML =
    paths +
    points
      .map(([x, y], j) =>
        j < n
          ? '<path transform="translate(' +
            x +
            " " +
            y +
            ')" d="M0 -6 1.7 -1.7 5 0 1.7 1.7 0 6 -1.7 1.7 -5 0 -1.7 -1.7Z" fill="#ffdd82" stroke="none"/>'
          : '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" stroke="#798d88" fill="#142024" r="' +
            (j < 12 ? 2.6 : 1.3) +
            '"/>',
      )
      .join("");
}
function makeStar() {
  const star = new T.Group(),
    m = new T.MeshBasicMaterial({ color: 0xffca42 }),
    pale = new T.MeshBasicMaterial({ color: 0xfff7bc });
  const shape = new T.Shape();
  for (let i = 0; i <= 16; i++) {
    const a = (i * Math.PI) / 8,
      r = i % 2 ? 0.103 : i % 4 ? 0.188 : 0.296;
    shape[i ? "lineTo" : "moveTo"](r * Math.sin(a), r * Math.cos(a));
  }
  const gem = new T.Mesh(
    new T.ExtrudeGeometry(shape, {
      depth: 0.036,
      bevelSize: 0.012,
      bevelThickness: 0.023,
      bevelSegments: 2,
    }),
    m,
  );
  gem.position.z = -0.018;
  star.add(gem);
  star.add(new T.Mesh(new T.OctahedronGeometry(0.119), pale));
  const orbit = new T.Mesh(new T.TorusGeometry(0.324, 0.009, 6, 44), pale);
  star.add(orbit);
  for (let j = 0; j < 4; j++) {
    const speck = new T.Mesh(new T.OctahedronGeometry(0.033), m);
    speck.position.set(
      0.324 * Math.cos((j * Math.PI) / 2),
      0.324 * Math.sin((j * Math.PI) / 2),
      0,
    );
    orbit.add(speck);
  }
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: 0xffab19,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.scale.setScalar(1.36);
  star.add(glow);
  star.userData.tick = (t) => {
    star.position.y = 0.09 * Math.sin(t * 2);
    gem.rotation.y = t * 1.48;
    orbit.rotation.set(0.41, 0.39 * Math.cos(t * 2), t * 0.53);
  };
  return star;
}
function collect(i) {
  collected.add(i);
  rooms.get(i).userData.star.visible = false;
  try {
    localStorage.setItem(
      (i >= TORUS ? "mneme:loop:" : "mneme:stars:") + seed,
      JSON.stringify([...collected]),
    );
  } catch {}
  score();
  const n = collected.size;
  $("toast").textContent =
    n === 24
      ? "All 24 stars found"
      : n === 12
        ? "Constellation complete · 12 stars"
        : "✦  Astral star  +1";
  $("toast").hidden = false;
  flashUntil = clock + (n % 12 === 0 ? 4 : 1.5);
  if (audio)
    for (let j = 0; j < (n % 12 === 0 ? 6 : 3); j++) {
      const osc = audio.createOscillator(),
        g = audio.createGain(),
        t = audio.currentTime + j * 0.11;
      osc.frequency.value = [523, 659, 784, 1046, 1318, 1568][j];
      g.gain.setValueAtTime(0.037, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.89);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.9);
    }
}
function buildGiant(z) {
  const centre = chambers[z].find((i) => game.info(i, 25) === 16383);
  const m = monument({
    kind: z === 1 ? "grove" : "forge",
    angle: 0,
    seed: game.info(centre, 4) >>> 0,
  });
  m.position.copy(origin(centre));
  for (const p of m.userData.lanterns) {
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xff9b29,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.scale.setScalar(2.58);
    glow.position.set(...p);
    m.add(glow);
  }
  // Register each solid in all the cells it can touch, including both sides
  // of invisible cell boundaries. Collisions stay in the Rust local frame.
  for (const i of chambers[z]) {
    const o = m.position.clone().sub(origin(i));
    game.reset_solids(i);
    for (const [x, y, w, u, v, b, r] of m.userData.colliders) {
      const a = new T.Vector3(x, y, w).add(o),
        end = new T.Vector3(u, v, b).add(o);
      if (a.length() > 4.8 + r + a.distanceTo(end)) continue;
      game.solid(i, ...a.toArray(), ...end.toArray(), r);
    }
  }
  const dots = [];
  for (let j = 0; j < 460; j++)
    dots.push(
      Math.sin(j * 78.1) * 7,
      Math.cos(j * 27.99) * 6,
      Math.sin(j * 29.472) * 6.5,
    );
  const motes = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(dots, 3),
    ),
    new T.PointsMaterial({
      size: 0.17,
      map: halo,
      blending: T.AdditiveBlending,
      color: z === 1 ? 0xffda70 : 0x98fbff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  m.add(motes);
  m.userData.dust = motes;
  giants[z] = m;
  scene.add(m);
}

function chooseSightings(total) {
  arrange(total);
  sightings.clear();
  const regions = species.map(() => []);
  for (let i = 162; i < total; i++)
    if (!zone(i)) regions[describeHive(i, game.info).district].push(i);
  // Pick about one room in four in each district; always include the threshold.
  for (const region of regions) {
    region.sort((a, b) => (game.info(a, 4) >>> 0) - (game.info(b, 4) >>> 0));
    for (const id of region.slice(0, Math.ceil(region.length / 4)))
      sightings.add(id);
  }
  sightings.add(162);
  for (let d = 0; d < 14; d++)
    if ((game.info(162, 3) >> d) & 1) {
      const i = game.info(162, 9 + d);
      if (i >= 162 && describeHive(i, game.info).district !== 3)
        sightings.add(i);
    }
}
function record() {
  if (!subject || subject.room !== at || journal[subject.type]) return;
  journal[subject.type] = describeHive(at, game.info).name;
  try {
    localStorage.setItem("mneme:journal:" + seed, JSON.stringify(journal));
  } catch {}
  if (audio)
    for (let j = 0; j < 3; j++) {
      const o = audio.createOscillator(),
        g = audio.createGain(),
        t = audio.currentTime + j * 0.09;
      o.frequency.value = [392, 493.88, 587.33][j];
      g.gain.setValueAtTime(0.04, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.51);
    }
}
function showJournal() {
  $("count").textContent = Object.keys(journal).length + " / 6";
  $("entries").replaceChildren(
    ...species.map((name, i) => {
      const row = document.createElement("li"),
        where = document.createElement("span");
      row.textContent = name;
      where.textContent = journal[i] || "Undiscovered";
      row.append(where);
      return row;
    }),
  );
}
function hiveTitle() {
  const { y, name, region } = describeHive(at, game.info);
  if (at >= TORUS) {
    $("level").textContent = region + (lamps[at] ? " · Marked" : "");
    $("title").textContent = name;
    $("laps").textContent =
      "∞  " + laps + (laps === 1 ? " return" : " returns");
    return;
  }
  if (zone(at)) {
    $("level").textContent =
      "Grand cavern · 26 cells" + (lamps[at] ? " · Marked" : "");
    $("title").textContent = titles[zone(at)];
    return;
  }
  $("level").textContent =
    region + " · " + (y > 0 ? "+" : "") + y + (lamps[at] ? " · Marked" : "");
  $("title").textContent = name;
}
function disposeRoom(r) {
  scene.remove(r);
  r.traverse((m) => {
    if (m.isMesh || m.isPoints) {
      m.geometry.dispose();
      let t = m.material.uniforms?.pattern?.value;
      if (t?.isCanvasTexture && t.image.width === 512 && t.image.height === 256)
        t.dispose();
    }
    m.material?.dispose();
  });
}
function refresh(next) {
  if (next === at) return;
  const fly = next >= 162,
    change = fly !== at >= 162;
  if (change && !renderer.xr.isPresenting) {
    if (fly) attitude.setFromEuler(angles.set(pitch, yaw, 0, "YXZ"));
    else {
      levelView();
      pitch = 0;
    }
  }
  const periodic = next >= TORUS;
  const previousZone = zone(at);
  const switched = periodic !== at >= TORUS;
  at = next;
  $("laps").hidden = !periodic;
  $("routeHelp").hidden = !periodic;
  if (switched) {
    collected = periodic ? savedLoop : savedHive;
    score();
    $("toast").hidden = true;
    if (!periodic) guide.hidden = true;
  }
  if (at === TORUS) {
    const centre = [0, 1, 2].map(game.centre);
    const winding = centre.map((x, k) => (x - homeCentre[k]) / 10);
    if (winding.some(Boolean)) {
      laps++;
      $("toast").textContent =
        "Back at Solstice Gate  ·  " +
        (laps === 1 ? "First return" : "Return " + laps);
      $("toast").hidden = false;
      flashUntil = clock + 2.6;
    }
    homeCentre = centre;
  }
  $("stars").hidden = !fly;
  if (previousZone && previousZone === zone(at)) {
    hiveTitle();
    return;
  }
  const visible = new Set([at]);
  const ownZone = zone(at);
  let layer = ownZone ? chambers[ownZone] : [at];
  for (const i of layer) visible.add(i);
  for (let l = 0; l < (ownZone ? 1 : 4); l++) {
    let nextLayer = [];
    for (let i of layer)
      for (let d = 0; d < (periodic ? 12 : fly ? 14 : 4); d++)
        if ((game.info(i, 3) >> d) & 1) {
          let j = game.info(i, 9 + d);
          if (j >= 162 === fly && !visible.has(j)) {
            visible.add(j);
            if (!zone(j)) nextLayer.push(j);
          }
        }
    layer = nextLayer;
  }
  for (const z of [1, 2]) {
    const show = chambers[z].some((i) => visible.has(i));
    if (show) {
      for (const i of chambers[z]) visible.add(i);
      if (!giants[z]) buildGiant(z);
    }
    if (giants[z]) giants[z].visible = show;
  }
  for (let [i, r] of rooms) r.visible = visible.has(i);
  for (let i of visible) {
    if (!rooms.has(i)) {
      const r = build(i, game.info, lamps[i] ?? i < 162);
      const design = periodic ? null : plan(i, game.info);
      if (design) {
        const model = monument(design);
        game.reset_solids(i);
        for (const segment of model.userData.colliders)
          game.solid(i, ...segment);
        r.userData.monument = model;
        r.add(model);
      }
      if (sightings.has(i)) {
        const h = describeHive(i, game.info);
        const curio = makeCurio(h, game.info(i, 4) >>> 0, i === 162);
        r.userData.curio = curio;
        r.userData.type = h.district;
        r.add(curio);
      }
      if ((periodic ? loopStars : starRooms).has(i) && !collected.has(i)) {
        const star = makeStar();
        if (periodic) star.rotation.y = -Math.PI / 4;
        r.add(star);
        r.userData.star = star;
      }
      rooms.set(i, r);
      scene.add(r);
    }
    if (periodic) placeLoopRoom(i, rooms.get(i));
    rooms.get(i).visible = true;
  }
  // Retain nearby meshes for backtracking, without keeping the whole maze on the GPU.
  for (const [id, r] of rooms) {
    if (rooms.size <= 85) break;
    if (!r.visible) {
      disposeRoom(r);
      rooms.delete(id);
    }
  }
  if (fly) hiveTitle();
  else {
    $("level").textContent =
      at === 47 ? "Stairwell" : at >= 81 ? "Floor 02" : "Floor 01";
    $("title").textContent =
      at === 47 ? "The Ascent" : at >= 81 ? "The Observatory" : "The Gallery";
  }
  if (change || switched) {
    guide.hidden = false;
    guide.innerHTML = fly
      ? "<kbd>W A S D</kbd> Fly<i></i><kbd>Space / C</kbd> Rise / dive<i></i><kbd>Q / E</kbd> Roll<i></i><kbd>X</kbd> Level<i></i><kbd>B</kbd> Mark"
      : "<kbd>W A S D</kbd> Move<i></i><kbd>E</kbd> Interact";
  }
  if (periodic && switched) guide.innerHTML = circuitHint;
  tune();
  if (audio && fly) {
    // A two-note signature ties the region to the shape of its exhibit.
    const { hz, kind } = describeHive(at, game.info);
    [hz * 3, hz * [4, 5, 6, 3.75, 4.5, 2.5, 3.375, 2][kind]].forEach((f, j) => {
      const start = audio.currentTime + j * 0.19,
        osc = audio.createOscillator(),
        env = audio.createGain();
      osc.frequency.value = f;
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(0.024, start + 0.026);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
      osc.connect(env).connect(master);
      osc.start(start);
      osc.stop(start + 1.45);
    });
  }
}
function load(n) {
  dirty = true;
  seed = n;
  $("seed").value = seed;
  chooseSightings(game.init(seed));
  journal = {};
  subject = null;
  try {
    journal = JSON.parse(localStorage.getItem("mneme:journal:" + seed) || "{}");
  } catch {}
  for (let r of rooms.values()) disposeRoom(r);
  rooms.clear();
  lamps = {};
  try {
    lamps = JSON.parse(localStorage.getItem("mneme:" + seed) || "{}");
  } catch {}
  at = -1;
  yaw = pitch = 0;
  attitude.identity();
  refresh(76);
}
let audio,
  master,
  air,
  voices = [],
  muted = false;
function tune() {
  if (!audio) return;
  const hive = at >= 162 ? describeHive(at, game.info) : null;
  air.frequency.setTargetAtTime(
    hive ? hive.wind : at >= 81 ? 560 : at % 9 < 3 ? 260 : 115,
    audio.currentTime,
    0.5,
  );
  const freq =
    at >= 162
      ? [
          hive.hz,
          hive.hz * 1.5,
          hive.hz * 2.002,
          hive.hz * (2.5 + hive.kind / 8),
        ]
      : at >= 81
        ? [98, 147, 196.4, 293.7]
        : at % 9 < 3
          ? [55, 82.4, 110.3, 164.8]
          : [65.4, 98, 130.55, 196];
  voices.forEach((v, i) =>
    v.frequency.setTargetAtTime(freq[i], audio.currentTime, 0.55),
  );
}
function startSound() {
  if (!audio) {
    audio = new AudioContext();
    master = audio.createGain();
    master.connect(audio.destination);
    const buf = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = audio.createBufferSource(),
      volume = audio.createGain();
    wind.buffer = buf;
    wind.loop = true;
    air = audio.createBiquadFilter();
    air.type = "lowpass";
    volume.gain.value = 0.048;
    wind.connect(air).connect(volume).connect(master);
    wind.start();
    for (let j = 0; j < 4; j++) {
      let osc = audio.createOscillator(),
        gain = audio.createGain(),
        lfo = audio.createOscillator(),
        depth = audio.createGain();
      gain.gain.value = 0.035 / (j + 1);
      depth.gain.value = gain.gain.value * 0.85;
      lfo.frequency.value = 0.052 + j * 0.031;
      lfo.connect(depth).connect(gain.gain);
      osc.connect(gain).connect(master);
      lfo.start();
      osc.start();
      voices.push(osc);
    }
    tune();
  }
  audio.resume();
  master.gain.setTargetAtTime(
    muted || menu.open ? 0 : 0.8,
    audio.currentTime,
    0.1,
  );
  $("waves").setAttribute(
    "d",
    muted ? "m17 10 5 5m0-5-5 5" : "M17 8q4 4 0 8m3-11q7 7 0 14",
  );
}
function interact() {
  if (at >= 162) near = at;
  if (near === null) return;
  dirty = true;
  lamps[near] = !(lamps[near] ?? near < 162);
  const value = lamps[near];
  for (const i of zone(at) ? chambers[zone(at)] : [near]) {
    lamps[i] = value;
    rooms.get(i)?.userData.toggle(value);
  }
  if (at >= 162) hiveTitle();
  try {
    localStorage.setItem("mneme:" + seed, JSON.stringify(lamps));
  } catch {}
  if (audio) {
    let o = audio.createOscillator(),
      g = audio.createGain();
    o.frequency.value = 780;
    g.gain.value = 0.09;
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.06);
    o.connect(g).connect(master);
    o.start();
    o.stop(audio.currentTime + 0.07);
  }
}
function engage() {
  menu.close();
  startSound();
  active = true;
  guide.hidden = true;
  if (!renderer.xr.isPresenting) canvas.requestPointerLock?.()?.catch(() => {});
}
function pause() {
  if (renderer.xr.isPresenting || menu.open) return;
  keys.clear();
  active = false;
  showJournal();
  menu.showModal();
  document.exitPointerLock();
  if (audio) master.gain.setTargetAtTime(0, audio.currentTime, 0.08);
}
$("pause").onclick = pause;
$("resume").onclick = engage;
menu.oncancel = (e) => {
  e.preventDefault();
  engage();
};
$("sound").onclick = () => {
  muted = audio ? !muted : false;
  startSound();
};
$("home").onclick = () => jump(false);
$("fly").onclick = () => jump(true);
function jump(fly) {
  game.jump(fly);
  yaw = pitch = 0;
  attitude.identity();
  engage();
  refresh(fly ? 162 : 76);
}
$("world").onsubmit = (e) => {
  e.preventDefault();
  const loop = at >= TORUS;
  load(+$("seed").value);
  engage();
  if (loop) enterLoop();
};
$("random").onclick = () => {
  const loop = at >= TORUS;
  load(crypto.getRandomValues(new Uint32Array(1))[0] || 1);
  engage();
  if (loop) enterLoop();
};
canvas.onmousedown = () => {
  drag = true;
  if (!document.pointerLockElement) engage();
  else if (at < 162) interact();
};
onmouseup = () => (drag = false);
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && active) pause();
};
onmousemove = (e) => {
  if (!menu.open && (drag || document.pointerLockElement)) {
    if (at >= 162 && !renderer.xr.isPresenting) {
      rotateFlight(-e.movementX * 0.0021, -e.movementY * 0.0021, 0);
      return;
    }
    yaw -= e.movementX * 0.0021;
    pitch -= e.movementY * 0.0021;
  }
};
onkeydown = (e) => {
  if (e.code === "KeyH" && !e.repeat && e.target.tagName !== "INPUT") {
    $("foil").click();
    return;
  }
  if (menu.open) return;
  if (e.code === "Escape" || e.code === "KeyP") {
    pause();
    return;
  }
  if (e.code === "KeyT" && !e.repeat) {
    keys.clear();
    if (at >= TORUS) {
      game.jump(true);
      yaw = pitch = 0;
      attitude.identity();
      refresh(162);
    } else enterLoop();
    return;
  }
  if (e.code === "KeyM" && !e.repeat) {
    $("sound").click();
    return;
  }
  if (!audio || audio.state === "suspended") startSound();
  keys.add(e.code);
  if (at >= 162 && e.code === "KeyX" && !renderer.xr.isPresenting) levelView();
  if (e.code === "KeyF" && !e.repeat) record();
  if (!e.repeat && (at >= 162 ? e.code === "KeyB" : e.code === "KeyE"))
    interact();
  if (/^Key[WASDQRE]|Arrow/.test(e.code)) guide.hidden = true;
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => {
  keys.clear();
  drag = false;
};
const xr = renderer.xr;
let grip = false,
  snap = false,
  trigger = false;
if (await navigator.xr?.isSessionSupported("immersive-vr").catch(() => false)) {
  $("xr").hidden = false;
  $("xr").onclick = async () => {
    const session = await navigator.xr.requestSession("immersive-vr", {
      optionalFeatures: ["local-floor"],
    });
    menu.close();
    startSound();
    pitch = 0;
    camera.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
    await xr.setSession(session);
    session.addEventListener("end", () => {
      camera.position.set(0, 0, 0);
      camera.rotation.set(0, 0, 0);
      pause();
    });
  };
}
function visitCavern(z) {
  yaw = pitch = 0;
  attitude.identity();
  refresh(game.visit(z));
}
for (const z of [1, 2])
  $("cave" + z).onclick = () => {
    engage();
    visitCavern(z);
  };
$("loop").onclick = () => {
  engage();
  enterLoop();
};
load(1847);
function enterFromLink() {
  if (!["#grove", "#forge", "#hive", "#torus"].includes(location.hash)) return;
  if (menu.open) menu.close();
  keys.clear();
  yaw = pitch = 0;
  attitude.identity();
  dirty = true;
  if (location.hash === "#torus") enterLoop();
  if (location.hash === "#grove") visitCavern(1);
  if (location.hash === "#forge") visitCavern(2);
  if (location.hash === "#hive") {
    game.jump(true);
    refresh(162);
  }
}
enterFromLink();
window.addEventListener("hashchange", enterFromLink);
const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
renderer.setAnimationLoop((time) => {
  const dt = Math.min(0.1, (time - last) / 1000);
  last = time;
  if (menu.open) return;
  let forward = axis("KeyW", "KeyS"),
    right = axis("KeyD", "KeyA"),
    rise = axis("Space", "KeyC"),
    vr = xr.isPresenting,
    fly = at >= 162;
  if (fly && !vr) {
    rotateFlight(
      axis("ArrowLeft", "ArrowRight") * dt * 1.9,
      axis("ArrowUp", "ArrowDown") * dt * 1.5,
      (Number(keys.has("KeyQ")) -
        Number(keys.has("KeyE") || keys.has("KeyR"))) *
        dt *
        1.8,
    );
  } else {
    yaw += axis("ArrowLeft", "ArrowRight") * dt * 1.9;
    pitch = T.MathUtils.clamp(
      pitch + axis("ArrowUp", "ArrowDown") * dt * 1.5,
      -1.545,
      1.545,
    );
  }
  if (vr) {
    for (let source of xr.getSession().inputSources) {
      const pad = source.gamepad;
      if (!pad) continue;
      const x = pad.axes[2] || 0,
        y = pad.axes[3] || 0;
      if (source.handedness === "left") {
        forward = Math.abs(y) > 0.16 ? -y : 0;
        right = Math.abs(x) > 0.16 ? x : 0;
      } else {
        rise = Math.abs(y) > 0.2 ? -y : 0;
        if (Math.abs(x) > 0.65 && !snap) yaw -= (Math.sign(x) * Math.PI) / 6;
        snap = Math.abs(x) > 0.5;
        if (pad.buttons[0]?.pressed && !trigger) interact();
        trigger = pad.buttons[0]?.pressed;
        if (pad.buttons[1]?.pressed && !grip) record();
        grip = pad.buttons[1]?.pressed;
      }
    }
  } else {
    if (fly) camera.quaternion.copy(attitude);
    else camera.rotation.set(pitch, 0, 0);
    camera.position.set(0, fly ? 0 : 1.64, 0);
  }
  rig.rotation.y = fly && !vr ? 0 : yaw;
  // The tracked camera inherits the locomotion rig’s snap turn.
  camera.getWorldDirection(dir);
  if (fly && !vr) {
    side.set(1, 0, 0).applyQuaternion(attitude);
    lift.set(0, 1, 0).applyQuaternion(attitude);
  } else {
    side.set(-dir.z, 0, dir.x).normalize();
    lift.set(0, 1, 0);
  }
  if (!fly) {
    dir.y = 0;
    dir.normalize();
  }
  vec.copy(dir).multiplyScalar(forward).addScaledVector(side, right);
  if (fly) vec.addScaledVector(lift, rise);
  vec
    .clampLength(0, 1)
    .multiplyScalar(dt * (keys.has("ShiftLeft") ? 4.6 : vr ? 1.7 : 2.65));
  const steps = Math.max(1, Math.ceil(vec.length() / 0.115));
  vec.divideScalar(steps);
  for (let k = 0; k < steps; k++) refresh(game.walk(vec.x, vec.y, vec.z));
  rig.position.set(...[0, 1, 2].map(game.position));
  if (vr && at >= 162) rig.position.y -= 1.6;
  near = null;
  const eye = camera.getWorldPosition(new T.Vector3());
  camera.getWorldDirection(dir);
  for (let [i, r] of rooms)
    if (i === at && r.userData.lamp) {
      let delta = vec.subVectors(r.userData.lamp, eye);
      if (delta.length() < 2.35 && delta.normalize().dot(dir) > 0.78) {
        near = i;
        break;
      }
    }
  subject = null;
  clock += dt;
  optics.seconds.value = clock;
  if (clock > flashUntil) $("toast").hidden = true;
  for (const g of giants)
    if (g?.visible) {
      g.userData.tick(clock);
      g.userData.dust.rotation.y = clock * 0.026;
    }
  if (at >= 162)
    for (const [id, r] of rooms) {
      const star = r.userData.star;
      if (r.visible && star && !collected.has(id)) {
        star.userData.tick(clock);
        if (id >= TORUS) {
          // Keep the distant line of stars from stacking over the nearest one.
          const phase = game.info(id, 0) * 2.4;
          star.position.y += Math.sin(phase) * 0.39;
          star.position.x = star.position.z = Math.sin(phase * 0.58) * 0.24;
          star.visible = offset.copy(r.position).sub(eye).length() < 22;
        }
        if (
          id === at &&
          offset.copy(r.position).add(star.position).distanceTo(eye) < 0.72
        )
          collect(id);
      }
      const model = r.userData.monument;
      if (r.visible && model) model.userData.tick(clock);
      const curio = r.userData.curio;
      if (!r.visible || !curio) continue;
      curio.userData.tick(clock);
      if (model && id !== 162) {
        // Keep journal specimens clear of the sculpture and its central passage.
        curio.position
          .multiplyScalar(0.47)
          .add(new T.Vector3(0.79, 0.17, 1.07))
          .applyQuaternion(model.quaternion);
      }
      const delta = offset.copy(r.position).add(curio.position).sub(eye),
        dist = delta.length();
      curio.visible = dist > 0.49 && dist < 15;
      if (
        id === at &&
        curio.visible &&
        dist < 3.4 &&
        delta.normalize().dot(dir) > 0.956
      ) {
        subject = { room: id, type: r.userData.type };
      }
    }
  prompt.hidden = near === null && !subject;
  if (subject) {
    const name = species[subject.type];
    const label = journal[subject.type]
      ? name + " · Logged " + Object.keys(journal).length + "/6"
      : "<kbd>F</kbd> Log " + name;
    if (prompt.dataset.room !== label) {
      prompt.dataset.room = label;
      prompt.innerHTML = label;
    }
  }
  if (
    near !== null &&
    (dirty || !prompt.innerHTML || prompt.dataset.room !== String(near))
  ) {
    prompt.dataset.room = near;
    prompt.innerHTML =
      "<kbd>E</kbd> Turn lamp " + ((lamps[near] ?? near < 162) ? "off" : "on");
  }
  const state = [at, ...rig.position.toArray(), yaw, pitch].join(",");
  if (at >= 162 || vr || dirty || state !== previous) {
    renderer.render(scene, camera);
    previous = state;
    dirty = false;
  }
});
