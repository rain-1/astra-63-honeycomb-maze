import { optics, foilGLSL } from "./foil.js";
import * as T from "./three.module.min.js";
import { mergeGeometries } from "./jsm/utils/BufferGeometryUtils.js";
const V = T.Vector3,
  pi = Math.PI,
  loader = new T.TextureLoader();
function texture(t) {
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
const art = [0, 1, 2, 3].map((i) => texture(loader.load("art" + i + ".jpg"))),
  rug = texture(loader.load("rug.jpg"));
function draw(w, h, f) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  f(c.getContext("2d"));
  return texture(new T.CanvasTexture(c));
}
// Eight etched panel designs share one atlas. The individual faces select
// their tile and rotation from the maze seed; no external texture downloads.
const inlay = draw(2048, 1024, (c) => {
  let state = 3721;
  const rng = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  for (let tile = 0; tile < 8; tile++) {
    c.save();
    c.translate(256 + 512 * (tile % 4), 256 + 512 * Math.floor(tile / 4));
    c.beginPath();
    c.rect(-256, -256, 512, 512);
    c.clip();
    const bg = c.createRadialGradient(-48, -60, 8, 0, 0, 310);
    bg.addColorStop(0, "#dfdfdf");
    bg.addColorStop(0.64, "#9f9f9f");
    bg.addColorStop(1, "#484848");
    c.fillStyle = bg;
    c.fillRect(-256, -256, 512, 512);
    function line(path, w = 2) {
      c.strokeStyle = "#10101085";
      c.lineWidth = w + 3;
      c.stroke(path);
      c.strokeStyle = "#ffffffbf";
      c.lineWidth = w;
      c.stroke(path);
    }
    function dot(x, y, r) {
      c.beginPath();
      c.arc(x, y, r, 0, 2 * pi);
      c.fillStyle = "#fff";
      c.fill();
    }
    for (let j = 0; j < 2800; j++) {
      c.fillStyle = rng() > 0.5 ? "#ffffff16" : "#00000014";
      c.fillRect(rng() * 512 - 256, rng() * 512 - 256, 1 + rng() * 7, 1.2);
    }
    if (tile === 0 || tile === 4) {
      for (let j = 0; j < 12; j++) {
        c.rotate(pi / 6);
        let p = new Path2D();
        p.moveTo(0, -10);
        p.bezierCurveTo(-61, -139, 57, -155, 0, -236);
        p.bezierCurveTo(-57, -155, 61, -139, 0, -10);
        line(p, 2);
        if (!tile) {
          for (let r = 80; r < 209; r += 14) {
            let q = new Path2D();
            q.moveTo(0, -r);
            q.quadraticCurveTo(9, -r - 18, 31, -r - 20);
            line(q, 1);
          }
        } else {
          p = new Path2D();
          p.moveTo(0, 0);
          p.lineTo(45, -162);
          p.lineTo(0, -205);
          p.lineTo(-45, -162);
          p.closePath();
          line(p);
        }
        dot(0, -207, 4);
      }
    } else if (tile === 1 || tile === 5) {
      for (let k = 0; k < 4; k++) {
        c.rotate(pi / 2);
        for (let j = 0; j < 11; j++) {
          let a = 14 * j + 9,
            b = 40 + Math.floor(rng() * 8) * 17,
            p = new Path2D();
          p.moveTo(a, -265);
          p.lineTo(a, -b - 38);
          p.lineTo(a - 31, -b - 7);
          p.lineTo(a - 31, -b + 15);
          line(p, j % 4 ? 1.4 : 4);
          dot(a - 31, -b + 15, 3.5);
        }
      }
      if (tile === 5)
        for (let j = 0; j < 7; j++) {
          let p = new Path2D();
          p.arc(0, 0, 30 + j * 24, j * 0.81, j * 0.81 + 4.6);
          line(p, j % 2 ? 3 : 1);
        }
    } else if (tile === 2) {
      for (let y = -320; y <= 300; y += 40)
        for (let x = -321; x < 330; x += 82)
          for (let r = 11; r <= 41; r += 10) {
            let p = new Path2D();
            p.arc(x + (y % 80 ? 41 : 0), y, r, pi, 2 * pi);
            line(p, 1.2);
          }
    } else if (tile === 3) {
      for (let j = 0; j < 72; j++) {
        c.rotate(pi / 36);
        let p = new Path2D();
        p.moveTo(0, -63);
        p.lineTo(0, -(j % 3 ? 150 : 234));
        line(p, j % 3 ? 1 : 3);
        dot(0, -174, 2);
      }
      for (const r of [38, 52, 61, 133, 145, 192, 208]) {
        let p = new Path2D();
        p.arc(0, 0, r, 0, 2 * pi);
        line(p);
      }
    } else if (tile === 6) {
      for (let j = 0; j < 320; j++)
        dot(rng() * 512 - 256, rng() * 512 - 256, 1 + rng() * 1.8);
      for (let j = 0; j < 5; j++) {
        c.rotate(1.27);
        let p = new Path2D();
        for (let k = 0; k < 9; k++) {
          let x = rng() * 102 - 51,
            y = -31 - k * 25;
          p.lineTo(x, y);
          dot(x, y, 4);
        }
        line(p, 1.5);
      }
    } else {
      for (let k = 0; k < 3; k++) {
        c.rotate(pi / 3);
        for (let x = -248; x < 261; x += 32) {
          const p = new Path2D();
          p.moveTo(x, -370);
          p.lineTo(x, 370);
          line(p, x % 3 ? 1 : 3);
        }
      }
    }
    c.restore();
  }
});

const grain = draw(256, 256, (c) => {
  for (let i = 0; i < 65536; i++) {
    let a = 145 + Math.random() * 110;
    c.fillStyle = "rgb(" + [a, a, a] + ")";
    c.fillRect(i % 256, i >> 8, 1, 1);
  }
});
const paper = draw(256, 256, (c) => {
  c.fillStyle = "#eeeae0";
  c.fillRect(0, 0, 256, 256);
  c.strokeStyle = "#ada78c";
  c.lineWidth = 2;
  for (let x = 0; x <= 256; x += 128)
    for (let y = 0; y <= 256; y += 128) {
      c.save();
      c.translate(x, y);
      for (let j = 0; j < 4; j++) {
        c.rotate(pi / 2);
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(-28, -20, 28, -40, 0, -60);
        c.bezierCurveTo(-28, -40, 28, -20, 0, 0);
        c.moveTo(0, -64);
        c.quadraticCurveTo(20, -22, 64, 0);
        c.stroke();
      }
      c.restore();
    }
});
const tiles = draw(512, 512, (c) => {
  for (let x = 0; x < 4; x++)
    for (let y = 0; y < 4; y++) {
      c.fillStyle = (x + y) % 2 ? "#504b40" : "#cebfa5";
      c.fillRect(128 * x, 128 * y, 128, 128);
      c.strokeStyle = "#30261d";
      c.strokeRect(128 * x, 128 * y, 128, 128);
    }
  for (let j = 0; j < 2900; j++) {
    c.fillStyle = "#1209040a";
    c.fillRect(Math.random() * 512, Math.random() * 512, Math.random() * 12, 2);
  }
});
export const halo = draw(128, 128, (c) => {
  let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let [a, b] of [
    [0, "#fff"],
    [0.15, "#fff6"],
    [0.55, "#fff1"],
    [1, "#fff0"],
  ])
    g.addColorStop(a, b);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
const stars = draw(1024, 1024, (c) => {
  c.fillStyle = "#0c1b35";
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1500; i++) {
    c.fillStyle = i % 4 ? "#adceef" : "#fff2c9";
    c.beginPath();
    c.arc(
      Math.random() * 1024,
      Math.random() * 1024,
      Math.random() ** 4 * 2 + 0.28,
      0,
      2 * pi,
    );
    c.fill();
  }
  c.strokeStyle = "#b6c9de77";
  c.lineWidth = 2;
  for (let r = 72; r <= 492; r += 60) {
    c.beginPath();
    c.arc(512, 512, r, 0, pi * 2);
    c.stroke();
  }
  for (let i = 0; i < 24; i++) {
    c.beginPath();
    c.moveTo(512, 512);
    c.lineTo(
      512 + 492 * Math.cos((i * pi) / 12),
      512 + 492 * Math.sin((i * pi) / 12),
    );
    c.stroke();
  }
});
// Each district occupies one side of a vertical band. Neighbouring rooms
// share materials and a chord, while their physical exhibits vary.
const districts = [
  ["Glasswood", 0x55edac, 0x143932, 0xc8f88d, 110, 760],
  ["The Caldera", 0xff9262, 0x522128, 0xffb557, 55, 285],
  ["The Sound", 0x63caff, 0x12335a, 0x87f7ff, 82.41, 1020],
  ["Sun Court", 0xffce81, 0x473621, 0xffda70, 98, 590],
  ["Nightfall", 0xb9a1ff, 0x29224e, 0xe8b3ff, 73.42, 420],
  ["Crane Garden", 0xff9bbc, 0x482238, 0xffdbbe, 130.81, 1480],
];
const glass = texture(loader.load("glass.jpg"));
const names = [
  "Orrery",
  "Lotus",
  "Geode",
  "Organ",
  "Turbine",
  "Helix",
  "Medusa",
  "Dial",
];
const epithets =
  "Silent Hollow Distant Lost Sleeping Hidden Echoing Ancient Secret Whispering Broken Drifting Last Wild Twin Wandering Frozen Little Fallen Veiled First Singing Solitary Rising".split(
    " ",
  );
export const TORUS = 351;
const loopNames = [
  "Solstice Gate",
  "Amber Tide",
  "Glass Orchard",
  "The Bell",
  "Blue Comet",
  "Night Crown",
  "The Aviary",
  "Cloud Atlas",
  "Copper Bloom",
  "Dawn Mirror",
];
export function describeHive(i, info) {
  if (i >= TORUS) {
    const route = info(i, 25),
      s = info(i, 4) >>> 0;
    const district =
      route & 3 ? [3, 2, 0, 5, 2, 4, 5, 4, 1, 0][info(i, 0)] : (s >>> 3) % 6;
    const [, tone, base, accent, hz, wind] = districts[district];
    const region =
      route & 3
        ? "Solar circuit"
        : route & 12
          ? "Tide circuit"
          : route & 48
            ? "Iris circuit"
            : "Diamond lattice";
    const id = i - TORUS;
    return {
      district,
      tone,
      base,
      accent,
      hz,
      wind,
      y: info(i, 1),
      kind: s % 8,
      region,
      name:
        route & 3
          ? loopNames[info(i, 0)]
          : epithets[(s >>> 11) % 24] +
            " " +
            names[s % 8] +
            " · " +
            String(id).padStart(3, "0"),
    };
  }
  const y = info(i, 1),
    district = (y > 0 ? 0 : y < 0 ? 4 : 2) + (info(i, 0) >= 0 ? 1 : 0);
  const [region, tone, base, accent, hz, wind] = districts[district];
  // A permutation of 192 names avoids collisions in the 188 outer chambers.
  const id = ((i - 163) * 73 + (info(162, 4) >>> 0)) % 192;
  const kind = i === 162 ? 0 : id % 8;
  return {
    district,
    region,
    tone,
    base,
    accent,
    hz,
    wind,
    kind,
    y,
    name:
      i === 162
        ? "The Meridian"
        : epithets[Math.floor(id / 8)] + " " + names[kind],
  };
}

const brass = 0xbd873e,
  dark = 0x291a14,
  wood = 0x613b25,
  trim = 0x96603a;
const boxGeo = new T.BoxGeometry(),
  planeGeo = new T.PlaneGeometry(),
  ballGeo = new T.SphereGeometry(1, 16, 12);
const vertex = `varying vec3 world; varying vec3 p,n;varying vec2 t;varying vec3 paint;
void main(){world=(modelMatrix*vec4(position,1.)).xyz;p=position;n=normal;t=uv;paint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fragment = `${foilGLSL}
varying vec3 world; varying vec3 p,n,paint;varying vec2 t;
uniform sampler2D pattern,noiseMap;uniform vec3 lamp,tint;uniform float power,mode,marked;
vec3 light(vec3 q,vec3 hue,float strength){
 vec3 d=q-p;float rr=dot(d,d);
 return hue*strength*(.18+.82*max(0.,dot(normalize(d),n)))/(.38+rr);
}
void main(){
 vec3 b=paint;
 #ifdef MAPPED
 b*=texture2D(pattern,t).rgb;
 #endif
 vec2 uv=abs(n.y)>.6?p.xz:vec2(abs(n.x)>.6?p.z:p.x,p.y);
 float grain=texture2D(noiseMap,uv*.73).r;
 float streak=texture2D(noiseMap,uv*vec2(.045,.89)).r;
 vec3 col;
 if(mode==3.)col=mix(vec3(.035,.048,.06),vec3(1.,.42,.045),marked);
 else if(mode==2.){col=b;if(length(lamp)>0. && distance(p,lamp)<.68 && power<.1)col*=.12;}
 else if(mode==5.){
   col=b;
   if(effects>.5){
     vec3 N=normalize(n),V=normalize(cameraPosition-world);
     vec3 direction=vec3(1.,.24,.45);
     vec2 pane=fract(t*vec2(3.,2.))-.5;
     float band=dot(pane,vec2(1.,-.52))+.51*dot(V,direction);
     float gleam=exp(-42.*band*band);
     float glassLight=.035+.21*gleam;
     col+=glassLight*(vec3(.24,.34,.45)+foil(N,V,direction))*smoothstep(.02,.6,length(b));
   }
 }
 else if(mode==4.){
   float etch=texture2D(pattern,t).r;
   vec3 enamel=paint*(.41+etch*1.12);
   col=enamel+vec3(.39,.25,.11)*pow(etch,4.)*.6;
   if(effects>.5){
     vec3 N=normalize(n),V=normalize(cameraPosition-world);
     vec3 radial=p-dot(p,N)*N;
     vec3 grooves=radial+.16*cross(N,radial);
     vec3 diffraction=foil(N,V,grooves);
     float engraving=smoothstep(.29,.82,etch);
     float rake=pow(1.-abs(dot(N,V)),3.);
     float sweep=.5+.5*cos(length(radial)*5.-seconds*.83+dot(world,vec3(.73,.36,.42)));
     // Etched lines catch much more light than the dark enamel below.
     col=col*(.84+.15*sweep)+diffraction*(.072+.74*engraving+.13*rake)*(.63+.37*sweep);
     col+=tint*engraving*.075*(1.+sweep);
   }
 }
 else if(mode==1.)col=b*(.34+light(vec3(0.),tint,15.)+light(vec3(0.,1.8,0.),vec3(1.,.84,.61),3.5))*(.78+.32*grain);
 else{
 vec3 warm=vec3(1.,.67,.36);
 vec3 L=vec3(.095,.125,.156)+light(vec3(0.,2.73,0.),tint,4.15);
 L+=light(lamp,warm,power);
 L+=light(vec3(-2.12,2.61,-.6),warm,1.95);
 L+=light(vec3(1.89,2.18,-2.24),warm,1.12);
 L+=light(vec3(0.,1.9,-3.9),tint,1.3);
 float edge=2.8-max(abs(p.x),abs(p.z));
 float ao=.54+.46*smoothstep(.0,.48,abs(n.y)>.6?edge:min(min(abs(p.y),abs(3.92-p.y)),2.8-min(abs(p.x),abs(p.z))));
 float shadow=1.;
 if(p.y<.04 && abs(n.y)>.6 && length(lamp)>0.){
 vec2 q=abs(lamp.x)>1.?p.xz:p.zx;
 float side=abs(lamp.x)>1.?sign(lamp.x):-sign(lamp.z);
 q=vec2(q.x*side,q.y*side);
 shadow=.36+.64*smoothstep(0.,.66,length(max(abs(q-vec2(abs(lamp.x)>1.?2.31:-2.31,0.))-vec2(.25,.86),0.)));
 }
 col=b*L*ao*shadow*(.77+.27*grain+.19*streak);
 }
 if(effects>.5 && mode==1.){
    vec3 V=normalize(cameraPosition-world);
    vec3 N=normalize(n);
    float polished=smoothstep(.09,.5,max(paint.r,paint.b));
    col+=foil(N,V,p+vec3(.24,.34,.16))*polished*.32;
 }
 #ifdef PERIODIC
 col=mix(col,vec3(.003,.0075,.011),smoothstep(12.,26.,distance(cameraPosition,world)));
 #endif
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
export function build(i, info, on) {
  const group = new T.Group(),
    batches = new Map(),
    fly = i >= 162,
    up = i >= 81 && !fly,
    s = info(i, 4) >>> 0,
    doors = info(i, 3),
    start = i === 76;
  group.position.set(
    ...[0, 1, 2].map((k) => info(i, k) * (fly || k === 1 ? 4 : 5.6)),
  );
  const hive = fly ? describeHive(i, info) : null;
  const tint = new T.Color(fly ? hive.tone : up ? 0xb4ddff : 0xffdfac);
  const power = { value: 0 },
    lamp = { value: new V() },
    glows = [];
  let root = group;
  function mesh(geo, color, x, y, z, w, h, d, map = null, lit = false) {
    let m = new T.Mesh(geo, null);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    root.add(m);
    let key = (map?.uuid || "") + lit;
    if (!batches.has(key)) batches.set(key, { map, lit, items: [] });
    batches.get(key).items.push([m, new T.Color(color)]);
    return m;
  }
  const box = (x, y, z, w, h, d, c, l = false) =>
    mesh(boxGeo, c, x, y, z, w, h, d, null, l);
  const orb = (x, y, z, w, h, d, c, l = false) =>
    mesh(ballGeo, c, x, y, z, w, h, d, null, l);
  function plane(x, y, z, w, h, c, map, rx = 1, ry = 1, lit = false) {
    let geo = planeGeo.clone();
    let uv = geo.attributes.uv;
    for (let j = 0; j < 4; j++) uv.setXY(j, uv.getX(j) * rx, uv.getY(j) * ry);
    return mesh(geo, c, x, y, z, w, h, 1, map, lit);
  }
  function cyl(x, y, z, a, b, h, c, l = false) {
    return mesh(
      new T.CylinderGeometry(a, b, 1, 32),
      c,
      x,
      y,
      z,
      1,
      h,
      1,
      null,
      l,
    );
  }
  function glow(x, y, z, r, color) {
    let m = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    m.position.set(x, y, z);
    m.scale.setScalar(r);
    root.add(m);
    glows.push(m);
    return m;
  }
  function bar(a, b, r, c, l = false) {
    const center = a.clone().lerp(b, 0.5),
      m = box(...center.toArray(), r, r, a.distanceTo(b), c, l);
    m.quaternion.setFromUnitVectors(
      new V(0, 0, 1),
      b.clone().sub(a).normalize(),
    );
  }
  function sign(x, y, z, w, h, label) {
    const map = draw(512, 256, (c) => {
      c.fillStyle = "#132626";
      c.fillRect(0, 0, 512, 256);
      c.strokeStyle = c.fillStyle = "#ffe3a4";
      c.lineWidth = 5;
      c.strokeRect(9, 9, 494, 238);
      c.lineWidth = 2;
      c.strokeRect(19, 19, 474, 218);
      c.textAlign = "center";
      c.font = label.length > 4 ? "56px Georgia" : "148px Georgia";
      c.fillText(label, 256, label.length > 4 ? 148 : 179);
    });
    box(x, y, z - 0.03, w + 0.04, h + 0.04, 0.05, brass);
    plane(x, y, z, w, h, 0xffffff, map);
  }
  function arch() {
    for (let side of [-1, 1]) {
      box(side * 1.33, 1.01, -2.63, 0.23, 2.02, 0.29, wood);
      for (let [r, c] of [
        [1.2, brass],
        [1.27, trim],
        [1.39, brass],
      ])
        box(side * r, 1, -2.465, 0.033, 2, 0.055, c);
      for (let [y, w, h] of [
        [0.16, 0.39, 0.32],
        [1.93, 0.38, 0.1],
        [2.02, 0.46, 0.076],
      ])
        box(side * 1.33, y, -2.61, w, h, 0.4, wood);
    }
    for (let [r, t, c] of [
      [1.31, 0.24, wood],
      [1.2, 0.035, brass],
      [1.39, 0.04, brass],
      [1.27, 0.04, trim],
    ]) {
      let m = mesh(
        new T.TorusGeometry(r, t / 2, 8, 48, pi),
        c,
        0,
        2,
        t > 0.2 ? -2.62 : -2.486,
        1,
        1,
        t > 0.2 ? 1.3 : 1,
      );
    }
    box(0, 3.32, -2.58, 0.24, 0.32, 0.32, brass);
  }
  function pendant(y) {
    cyl(0, (y + 3.98) / 2, 0, 0.021, 0.021, 3.98 - y, brass);
    cyl(0, 3.91, 0, 0.25, 0.19, 0.08, wood);
    cyl(0, y + 0.16, 0, 0.095, 0.35, 0.17, brass);
    orb(0, y - 0.005, 0, 0.325, 0.225, 0.325, 0xffedbc, true);
    cyl(0, y + 0.05, 0, 0.348, 0.348, 0.045, brass);
    cyl(0, y - 0.2, 0, 0.14, 0.08, 0.07, brass);
    orb(0, y - 0.26, 0, 0.05, 0.08, 0.05, brass);
    glow(0, y - 0.08, 0, 1.75, 0xffad53);
  }
  function picture(id) {
    for (let [w, h, z, c] of [
      [2.68, 1.78, 0.13, dark],
      [2.61, 1.71, 0.17, brass],
      [2.49, 1.59, 0.18, wood],
      [2.41, 1.51, 0.2, 0xeab563],
    ])
      box(0, 2.1, -2.8 + z, w, h, 0.048, c);
    plane(0, 2.1, -2.56, 2.33, 1.43, 0xffffff, art[id]);
    box(0, 3.07, -2.49, 0.065, 0.055, 0.42, brass);
    box(0, 3.04, -2.29, 1.13, 0.09, 0.14, brass);
    box(0, 2.991, -2.29, 1.04, 0.014, 0.1, 0xffe299, true);
  }
  function table() {
    for (let x of [-0.87, 0.87])
      for (let z of [-2.55, -2.07]) {
        cyl(x, 0.42, z, 0.065, 0.035, 0.84, wood);
        cyl(x, 0.09, z, 0.05, 0.05, 0.07, brass);
      }
    box(0, 0.76, -2.32, 1.93, 0.24, 0.59, wood);
    box(0, 0.91, -2.32, 2.1, 0.09, 0.74, trim);
    for (let x of [-0.48, 0.48]) {
      box(x, 0.76, -2.01, 0.88, 0.17, 0.042, dark);
      orb(x, 0.76, -1.96, 0.04, 0.04, 0.04, brass);
    }
    for (let j = 0; j < 3; j++)
      box(
        -0.03,
        1 + j * 0.078,
        -2.28,
        0.39,
        0.076,
        0.28,
        [0x88371e, 0x24413f, 0xaf8956][j],
      ).rotation.y = j * 0.24;
    const x = -0.61,
      z = -2.25;
    cyl(x, 1, z, 0.135, 0.19, 0.085, brass);
    orb(x, 1.21, z, 0.15, 0.19, 0.15, 0x205552);
    cyl(x, 1.43, z, 0.03, 0.045, 0.34, brass);
    cyl(x, 1.68, z, 0.19, 0.325, 0.39, 0xffcf7a, true);
    for (let [y, r] of [
      [1.88, 0.195],
      [1.48, 0.33],
    ])
      cyl(x, y, z, r, r, 0.024, brass);
    orb(x, 1.93, z, 0.036, 0.062, 0.036, brass);
    const light = glow(x, 1.66, z + 0.17, 2.45, 0xff9d36);
    lamp.value
      .set(x, 1.65, z + 0.22)
      .applyAxisAngle(new V(0, 1, 0), root.rotation.y);
    group.userData.lamp = lamp.value.clone().add(group.position);
    group.userData.toggle = (v) => {
      power.value = v ? 3.65 : 0;
      light.visible = v;
    };
    group.userData.toggle(on);
    orb(0.61, 1.21, z, 0.18, 0.28, 0.18, 0x427875);
    cyl(0.61, 1.48, z, 0.09, 0.075, 0.17, brass);
    for (let j = 0; j < 16; j++) {
      let a = j * 2.4,
        b = new V(
          0.61 + Math.sin(a) * 0.31,
          1.78 + 0.33 * Math.cos(j * 7),
          z + Math.cos(a) * 0.17,
        );
      bar(new V(0.61, 1.49, z), b, 0.012, 0x577642);
      orb(...b.toArray(), 0.075, 0.055, 0.08, j % 3 ? 0xc54922 : 0xffba4c);
    }
  }
  if (!fly) {
    const wall = up
      ? [0x8798a1, 0x718490, 0x596775][s % 3]
      : start || i === 67
        ? 0x36746b
        : [0x38736a, 0x964932, 0x95764b, 0x486678][s % 4];
    if (i === 47) {
      for (let j = 0; j < 22; j++) {
        let y = (4 * (j + 1)) / 22,
          z = 2.8 - ((j + 0.5) * 5.6) / 22;
        box(0, y - 0.1, z, 5.6, 0.2, 0.26, wood);
        box(0, y, z, 1.8, 0.012, 0.26, 0x942e17);
      }
      for (let a of [-1, 1]) {
        box(1.33 * a, 4, 0, 0.12, 8, 5.6, wall);
        bar(new V(a * 1.22, 1, 2.8), new V(a * 1.22, 5, -2.8), 0.1, brass);
      }
      box(0, 7.95, 0, 5.6, 0.1, 5.6, dark);
    } else {
      plane(
        0,
        0,
        0,
        5.6,
        5.6,
        up ? 0x889baa : 0xffffff,
        tiles,
        2.5,
        2.5,
      ).rotation.x = -pi / 2;
      if ([76, 67, 58, 56].includes(i) || s % 5 === 0)
        plane(0, 0.009, 0, 1.94, 5.6, 0xffffff, rug, 1, 2).rotation.x = -pi / 2;
      if ([67, 66, 65].includes(i))
        plane(0, 0.014, 0, 1.94, 5.6, 0xffffff, rug, 1, 2).rotation.set(
          -pi / 2,
          0,
          pi / 2,
        );
      box(0, 3.99, 0, 5.6, 0.08, 5.6, up ? 0x8d9ca7 : 0xbea37e);
      for (let a of [-1, 1])
        for (let r of [1.68, 2.58]) {
          box(a * r, 3.88, 0, 0.13, 0.15, 5.6, wood);
          box(0, 3.88, a * r, 5.6, 0.15, 0.13, wood);
          box(a * r, 3.797, 0, 0.028, 0.02, 5.6, brass);
          box(0, 3.797, a * r, 5.6, 0.02, 0.028, brass);
        }
      if (up) {
        plane(0, 3.92, 0, 5.4, 5.4, 0xffffff, stars, 1, 1, true).rotation.x =
          pi / 2;
        mesh(
          new T.TorusGeometry(0.66, 0.025, 8, 48),
          brass,
          0,
          3.26,
          0,
          1,
          1,
          1,
        ).rotation.x = pi / 2;
        for (let j = 0; j < 8; j++)
          orb(
            0.66 * Math.cos((j * pi) / 4),
            3.24,
            0.66 * Math.sin((j * pi) / 4),
            0.058,
            0.058,
            0.058,
            0xbceaff,
            true,
          );
      }
      pendant(up ? 3.25 : 2.97);
      for (let d = 0; d < 4; d++) {
        root = new T.Group();
        group.add(root);
        root.rotation.y = (-d * pi) / 2;
        const open = (doors >> d) & 1,
          panels = !up || s % 2;
        function section(x, w) {
          box(x, 1.97, -2.78, w, 3.94, 0.04, wall);
          plane(x, 2.46, -2.75, w, 2.98, wall, paper, w * 1.5, 4.47);
          if (panels) {
            box(x, 0.54, -2.72, w, 1.08, 0.11, dark);
            let count = Math.round(w / 0.7);
            for (let j = 0; j < count; j++) {
              const a = x - w / 2 + (w / count) * (j + 0.5);
              box(a, 0.55, -2.65, w / count - 0.08, 0.79, 0.042, wood);
              box(a, 0.55, -2.62, w / count - 0.155, 0.7, 0.025, 0x42281d);
            }
            for (let [y, h, c] of [
              [0.08, 0.16, wood],
              [1.04, 0.09, wood],
              [1.105, 0.029, brass],
              [0.969, 0.026, trim],
            ])
              box(x, y, -2.64, w, h, 0.17, c);
          }
        }
        if (!open) section(0, 5.6);
        else {
          for (let a of [-1, 1]) section(a * 2.055, 1.49);
          for (let j = 0; j < 48; j++) {
            let x = ((j - 23.5) * 2.62) / 48,
              y = 2 + Math.sqrt(1.31 ** 2 - x * x);
            box(
              x,
              (3.96 + y) / 2,
              -2.77,
              2.62 / 48 + 0.001,
              3.96 - y,
              0.05,
              wall,
            );
          }
          arch();
          if (i === 58 && d === 0) {
            box(0, 1.61, -2.79, 2.61, 3.22, 0.02, 0x144959, true);
            for (let j = 0; j < 5; j++)
              mesh(
                new T.TorusGeometry(0.92 - j * 0.147, 0.014, 6, 6),
                0x80ffff,
                0,
                1.63,
                -2.76,
                1,
                1,
                1,
                null,
                true,
              ).rotation.z = pi / 6;
            glow(0, 1.6, -2.58, 3.8, 0x09ffff);
            sign(-1.99, 1.8, -2.63, 1.14, 0.42, "THE HIVE");
          }
        }
        box(0, 3.71, -2.69, 5.6, 0.16, 0.2, wood);
        box(0, 3.61, -2.64, 5.6, 0.032, 0.2, brass);
        if ((start && d === 0) || (!start && !open && s % 7 === d))
          sign(-1.98, 1.84, -2.61, 0.72, 0.48, String(i + 1).padStart(3, "0"));
        if (!open && !(start && d === 2)) {
          if (info(i, 5 + d)) {
            if (start) {
              root = new T.Group();
              group.add(root);
              root.rotation.y = (-d * pi) / 2;
              root.translateX(-0.38);
            }
            table();
            lamp.value.add(root.position);
            group.userData.lamp.add(root.position);
          } else if ((start && d === 3) || (s >>> d) % 4 === 1) {
            if (start) {
              root = new T.Group();
              group.add(root);
              root.rotation.y = (-d * pi) / 2;
              root.translateX(0.45);
            }
            picture(start ? 0 : (s + d) % 4);
          } else if ((up && (s + d) % 3 === 1) || (!up && (s + d) % 9 === 2)) {
            // A brass armillary sphere, mounted clear of the walking path.
            box(0, 1.31, -2.56, 1.05, 0.09, 0.42, wood);
            cyl(0, 1.4, -2.45, 0.15, 0.24, 0.16, brass);
            orb(0, 2.01, -2.45, 0.18, 0.18, 0.18, 0x7adadf, true);
            for (let j = 0; j < 4; j++) {
              let ring = mesh(
                new T.TorusGeometry(0.43 + 0.03 * j, 0.018, 6, 36),
                brass,
                0,
                2.01,
                -2.45,
                1,
                1,
                1,
              );
              ring.rotation.set(0.53 * j, 0.31 * j, 0.5);
            }
            glow(0, 2.01, -2.21, 1.4, 0x55cfff);
          } else if ((s + d) % 6 === 3) {
            box(0, 1.97, -2.57, 2.35, 1.76, 0.22, dark);
            for (let row = 0; row < 4; row++) {
              let y = 1.12 + row * 0.424;
              box(0, y, -2.43, 2.4, 0.047, 0.31, wood);
              for (let k = 0; k < 19; k++) {
                let a = (s + k * 17 + row * 31) % 23,
                  h = 0.22 + 0.007 * a,
                  x = -1.05 + k * 0.116;
                box(
                  x,
                  y + 0.025 + h / 2,
                  -2.37,
                  0.106,
                  h,
                  0.165,
                  [0x983826, 0x1b5851, 0xab7233, 0x344e67, 0x612b19][a % 5],
                );
                box(x, y + 0.07, -2.282, 0.095, 0.013, 0.008, brass);
              }
            }
            box(0, 2.85, -2.43, 2.49, 0.105, 0.41, trim);
          } else if ((s + d) % 5 === 0) {
            for (let x of [-0.32, -0.18])
              box(x, 2.75, -2.65, 0.05, 2.2, 0.05, 0x44494b);
            box(0, 1.69, -2.57, 1, 0.94, 0.2, 0x364043);
            for (let j = 0; j < 4; j++) {
              box(-0.31 + j * 0.2, 1.58, -2.45, 0.12, 0.24, 0.09, dark);
              orb(
                -0.31 + j * 0.2,
                1.94,
                -2.44,
                0.038,
                0.038,
                0.04,
                j % 2 ? 0xee5032 : 0x56ffa1,
                true,
              );
            }
          }
        }
        if (d === 0 || (!open && d === 2)) {
          box(1.95, 2.15, -2.64, 0.2, 0.55, 0.15, brass);
          cyl(1.95, 2.18, -2.42, 0.114, 0.114, 0.44, 0xffe3a0, true);
          for (let y of [1.93, 2.43])
            cyl(1.95, y, -2.42, 0.135, 0.135, 0.065, brass);
          glow(1.95, 2.17, -2.29, 1.58, 0xffac47);
        }
      }
    }
  } else {
    const loop = i >= TORUS;
    const cavern = info(i, 24),
      seams = info(i, 25);
    const exhibit = loop
        ? Array.from({ length: 12 }, (_, j) => (j * 5 + s) % 12).find(
            (j) => !((doors >> j) & 1),
          )
        : info(i, 23),
      { accent, base, kind, district } = hive;
    // All parts are modelled in face-local coordinates, with +Z into the room.
    function mount(mid, n) {
      root = new T.Group();
      group.add(root);
      root.position.copy(mid).addScaledVector(n, -0.055);
      const inward = n.clone().negate();
      const right = new V()
        .crossVectors(
          Math.abs(n.y) > 0.99 ? new V(0, 0, -1) : new V(0, 1, 0),
          inward,
        )
        .normalize();
      root.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(right, inward.clone().cross(right), inward),
      );
    }
    const gold = 0xe6ac57,
      ivory = 0xffedb9;
    function hoop(r, t, z, c, lit = false, x = 0, y = 0) {
      return mesh(
        new T.TorusGeometry(r, t, 6, 48),
        c,
        x,
        y,
        z,
        1,
        1,
        1,
        null,
        lit,
      );
    }
    function display() {
      const phase = (s % 31) * 0.13,
        count = 7 + (s % 5);
      // Enamel backing, beaded bezel and a ring of radial brass indices.
      mesh(
        new T.CylinderGeometry(1.12, 1.17, 0.08, 48),
        0x0a1723,
        0,
        0,
        0.045,
        1,
        1,
        1,
      ).rotation.x = pi / 2;
      hoop(1.14, 0.044, 0.082, gold);
      hoop(1.04, 0.012, 0.102, accent, true);
      for (let j = 0; j < 32; j++) {
        const a = (j * pi) / 16;
        box(
          Math.sin(a) * 0.98,
          Math.cos(a) * 0.98,
          0.102,
          0.025,
          j % 4 ? 0.055 : 0.13,
          0.03,
          j % 4 ? gold : ivory,
          j % 4 === 0,
        ).rotation.z = -a;
      }
      const gem = (x, y, z, w, h, d, c, lit = false) =>
        mesh(new T.OctahedronGeometry(1), c, x, y, z, w, h, d, null, lit);
      switch (kind) {
        case 0: // armillary
          for (let j = 0; j < 3; j++) {
            let ring = hoop(
              0.63 + j * 0.108,
              0.023,
              0.44,
              j === 1 ? gold : ivory,
              j !== 1,
            );
            ring.rotation.set(0.21 * j, 0.21 * (1 - j), phase + j * 1.1, "ZXY");
            const p = new V(0.63 + j * 0.108, 0, 0).applyQuaternion(
              ring.quaternion,
            );
            orb(p.x, p.y, 0.44 + p.z, 0.065, 0.065, 0.065, accent, true);
          }
          mesh(
            new T.IcosahedronGeometry(0.26),
            accent,
            0,
            0,
            0.51,
            1,
            1,
            1,
            null,
            true,
          );
          glow(0, 0, 0.77, 1.7, accent);
          break;
        case 1: // overlapping petals
          for (let j = 0; j < count * 2; j++) {
            const a = (j * pi) / count,
              r = j % 2 ? 0.49 : 0.31;
            orb(
              r * Math.sin(a),
              r * Math.cos(a),
              j % 2 ? 0.22 : 0.42,
              0.13,
              j % 2 ? 0.4 : 0.29,
              0.1,
              j % 2 ? 0x459f86 : accent,
            ).rotation.z = -a;
          }
          orb(0, 0, 0.55, 0.18, 0.18, 0.12, ivory, true);
          break;
        case 2:
          for (let j = 0; j < count; j++) {
            const a = (j * 2 * pi) / count,
              r = 0.38 + 0.12 * Math.cos(j * 7);
            gem(
              Math.sin(a) * r,
              Math.cos(a) * r,
              0.31,
              0.19,
              0.42,
              0.21,
              j % 2 ? accent : 0x92d9ff,
            ).rotation.z = -a;
          }
          gem(0, 0, 0.42, 0.26, 0.49, 0.34, ivory, true).rotation.z = phase;
          break;
        case 3:
          for (let j = -4; j <= 4; j++) {
            const h = 0.56 + 0.95 * Math.abs(Math.cos(j * 0.52 + phase));
            cyl(j * 0.171, h / 2 - 0.64, 0.26, 0.069, 0.069, h, gold);
            for (let y of [-0.57, h - 0.69])
              cyl(j * 0.171, y, 0.26, 0.082, 0.082, 0.045, accent, true);
          }
          box(0, -0.44, 0.32, 1.65, 0.066, 0.09, gold);
          break;
        case 4:
          for (let j = 0; j < count; j++) {
            let a = (j * 2 * pi) / count;
            mesh(
              new T.ConeGeometry(0.205, 0.7, 4),
              j % 2 ? gold : accent,
              Math.sin(a) * 0.49,
              Math.cos(a) * 0.49,
              0.31,
              1,
              1,
              1,
            ).rotation.z = 0.43 - a;
          }
          hoop(0.24, 0.06, 0.48, gold);
          orb(0, 0, 0.46, 0.18, 0.18, 0.19, ivory, true);
          break;
        case 5:
          for (let j = 0; j < 15; j++) {
            const a = j * 0.49 + phase,
              x = 0.51 * Math.sin(a),
              z = 0.24 * Math.cos(a),
              y = j * 0.108 - 0.756;
            bar(new V(x, y, 0.47 + z), new V(-x, y, 0.47 - z), 0.035, gold);
            for (let k of [-1, 1])
              orb(
                k * x,
                y,
                0.47 + z * k,
                0.066,
                0.066,
                0.066,
                k > 0 ? ivory : accent,
                true,
              );
          }
          break;
        case 6:
          orb(0, 0.35, 0.35, 0.56, 0.39, 0.3, accent);
          for (let j = -3; j <= 3; j++) {
            let p = new V(j * 0.135, 0.27, 0.45);
            for (let k = 1; k <= 7; k++) {
              const q = new V(
                j * 0.135 + 0.1 * Math.sin(k + j + phase),
                0.27 - k * (0.155 - 0.012 * Math.abs(j)),
                0.45 + 0.1 * Math.cos(k + j),
              );
              bar(p, q, 0.028, j % 2 ? accent : ivory, true);
              p = q;
            }
            orb(p.x, p.y, p.z, 0.05, 0.05, 0.05, accent, true);
          }
          break;
        case 7:
          for (let j = 0; j < 12; j++) {
            let a = (j * pi) / 6;
            gem(
              0.75 * Math.sin(a),
              0.75 * Math.cos(a),
              0.18,
              0.047,
              0.106,
              0.04,
              ivory,
              true,
            ).rotation.z = -a;
          }
          for (let a of [phase, phase * 3 + 0.4])
            bar(
              new V(0, 0, 0.27),
              new V(0.65 * Math.sin(a), 0.65 * Math.cos(a), 0.27),
              0.052,
              gold,
            );
          hoop(0.56, 0.015, 0.21, accent, true);
          orb(0, 0, 0.33, 0.11, 0.11, 0.1, ivory, true);
      }
    }
    function windowPane() {
      const geo = new T.CircleGeometry(1, 64),
        uv = geo.attributes.uv;
      for (let j = 0; j < uv.count; j++) {
        uv.setXY(
          j,
          ((district % 3) + 0.03 + 0.94 * uv.getX(j)) / 3,
          (1 - Math.floor(district / 3) + 0.03 + 0.94 * uv.getY(j)) / 2,
        );
      }
      mesh(geo, 0xffffff, 0, 0, 0.04, 1.68, 1.68, 1, glass, "glass");
      hoop(1.7, 0.054, 0.046, gold);
      hoop(1.79, 0.013, 0.046, accent, true);
      for (let j = 0; j < 12; j++) {
        const a = (j * pi) / 6;
        box(
          1.753 * Math.sin(a),
          1.753 * Math.cos(a),
          0.057,
          0.075,
          0.168,
          0.065,
          gold,
        ).rotation.z = -a;
      }
    }
    const panels = Array.from(
      { length: 8 },
      (_, j) => 6 + ((s + j * 3) % 8),
    ).filter((d) => !((doors >> d) & 1) && d !== exhibit);
    // Put the arrival windows beside the orrery, in view from the portal.
    const windows = new Set(
      i === 162
        ? [11, 12, ...panels.slice(0, 1)]
        : panels.slice(0, 1 + (s % 2)),
    );
    const marked = { value: on ? 1 : 0 };
    group.userData.toggle = (v) => (marked.value = v ? 1 : 0);
    group.userData.marked = marked;

    // Intersect the 14 supporting planes with the 24 permutations of (0, ±2, ±4).
    let verts = [];
    for (let a of [-4, 4])
      for (let b of [-2, 2])
        for (let v of [
          [0, a, b],
          [0, b, a],
          [a, 0, b],
          [b, 0, a],
          [a, b, 0],
          [b, a, 0],
        ])
          verts.push(new V(...v));
    let normals = [
      [0, 0, -2],
      [2, 0, 0],
      [0, 0, 2],
      [-2, 0, 0],
      [0, 2, 0],
      [0, -2, 0],
    ];
    for (let z of [1, -1])
      for (let y of [1, -1]) for (let x of [1, -1]) normals.push([x, y, z]);
    if (loop) {
      verts = [];
      for (const sign of [-1, 1]) {
        for (let axis = 0; axis < 3; axis++)
          verts.push(new V().setComponent(axis, 5 * sign));
        for (const b of [-2.5, 2.5])
          for (const c of [-2.5, 2.5]) verts.push(new V(2.5 * sign, b, c));
      }
      normals = [
        [1, 0, -1],
        [-1, 0, 1],
        [1, 0, 1],
        [-1, 0, -1],
        [0, 1, -1],
        [0, -1, 1],
        [0, 1, 1],
        [0, -1, -1],
        [1, 1, 0],
        [-1, -1, 0],
        [1, -1, 0],
        [-1, 1, 0],
      ];
      windows.clear();
      for (let j = 0; j < 12; j++) {
        const d = (s + j * 7) % 12;
        if (!((doors >> d) & 1) && d !== exhibit && windows.size < 2)
          windows.add(d);
      }
    }
    normals.forEach((v, d) => {
      if (!loop && (seams >> d) & 1) return;
      let mid = new V(...v).multiplyScalar(loop ? 2.5 : 2),
        n = mid.clone().normalize(),
        points = verts.filter((p) => Math.abs(n.dot(p) - mid.length()) < 0.01);
      let u = points[0].clone().sub(mid).normalize(),
        w = n.clone().cross(u);
      const angle = (p) => Math.atan2(w.dot(p), u.dot(p));
      points.sort((a, b) => angle(a) - angle(b));
      let open = (doors >> d) & 1,
        exit = i === 162 && d === 2;
      function ring(scale) {
        return points.map((p) =>
          mid.clone().lerp(p, scale).multiplyScalar(0.996),
        );
      }
      function sheet(a, b, c, l) {
        let vs = [];
        for (let j = 0; j < a.length; j++) {
          let k = (j + 1) % a.length;
          for (let v of [a[j], b[j], a[k], b[j], b[k], a[k]])
            vs.push(...v.toArray());
        }
        let geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.Float32BufferAttribute(vs, 3));
        geo.setAttribute(
          "uv",
          new T.Float32BufferAttribute(
            new Float32Array((vs.length / 3) * 2),
            2,
          ),
        );
        geo.computeVertexNormals();
        if (l === "inlay") {
          const tile = cavern
            ? (cavern === 1 ? [0, 4, 6] : [1, 5, 7])[(s + d) % 3]
            : ((s >>> 3) + d * 5) % 8;
          const uv = geo.attributes.uv,
            a = (((s % 12) + d) * pi) / 6;
          const xAxis = u.clone().applyAxisAngle(n, a),
            yAxis = w.clone().applyAxisAngle(n, a);
          for (let j = 0; j < uv.count; j++) {
            const q = new V()
              .fromArray(vs, j * 3)
              .sub(mid)
              .multiplyScalar(loop ? 0.136 : 0.61 / (d < 6 ? 2 : Math.sqrt(8)));
            uv.setXY(
              j,
              ((tile % 4) + 0.5 + q.dot(xAxis)) / 4,
              (1 - Math.floor(tile / 4) + 0.5 + q.dot(yAxis)) / 2,
            );
          }
        }
        mesh(geo, c, 0, 0, 0, 1, 1, 1, l === "inlay" ? inlay : null, l);
      }
      if (loop) {
        // The two long corners of every face are axial vertices. All framing
        // follows the true rhombus, including its 1:√2 diagonal ratio.
        const track = (seams >> d) & 1;
        const path = track ? [0xffc359, 0x64f6dc, 0xc19cff][d >> 1] : 0x6ecaf5;
        const trim = track ? 0xd99c49 : 0x6381a0;
        sheet(points, ring(0.965), 0x0b1629);
        sheet(ring(0.965), ring(0.94), trim);
        sheet(ring(0.94), ring(0.895), 0xffbb47, "mark");
        sheet(ring(0.895), ring(0.84), 0x192235);
        if (open) {
          sheet(ring(0.84), ring(0.809), path, true);
          sheet(ring(0.809), ring(0.793), trim);
          const lip = ring(0.793);
          sheet(
            lip,
            lip.map((p) => p.clone().addScaledVector(n, 0.0142)),
            0x526881,
          );
          if (track) {
            // The diamond's pearls and luminous bars are visible from both directions.
            for (let j = 0; j < 4; j++) {
              let a = ring(0.866)[j],
                b = ring(0.866)[(j + 1) % 4];
              a.addScaledVector(n, -0.05);
              b.addScaledVector(n, -0.05);
              for (const r of [0.19, 0.81]) {
                const p = a.clone().lerp(b, r);
                mesh(
                  new T.OctahedronGeometry(0.091),
                  path,
                  ...p.toArray(),
                  1,
                  1,
                  1,
                  null,
                  true,
                );
              }
              bar(
                a.clone().lerp(b, 0.31),
                a.clone().lerp(b, 0.69),
                0.036,
                trim,
              );
            }
          }
          if (i === 351 && d < 2) {
            // Split solar coronet on both sides of the home station.
            mount(mid, n);
            for (let j = 0; j < 48; j++) {
              const a = (j * pi) / 24,
                cs = Math.cos(a),
                sn = Math.sin(a);
              const r =
                1 / (Math.abs(cs) / Math.sqrt(12.5) + Math.abs(sn) / 2.5);
              const h = j % 6 === 0 ? 0.33 : j % 2 ? 0.116 : 0.205;
              const x = cs * (r * 0.876),
                y = sn * (r * 0.876);
              box(
                x,
                y,
                0.09,
                0.055,
                h,
                0.075,
                j % 2 ? gold : ivory,
                j % 2 === 0,
              ).rotation.z = a - pi / 2;
              if (j % 6 === 0) {
                mesh(
                  new T.OctahedronGeometry(0.14),
                  0xffb52b,
                  x,
                  y,
                  0.17,
                  1,
                  1,
                  1,
                  null,
                  true,
                );
                glow(x, y, 0.21, 0.86, 0xff9b21);
              }
            }
            root = group;
          }
        } else {
          sheet(ring(0.84), ring(0.825), accent, true);
          sheet(ring(0.825), ring(0), base, "inlay");
          mount(mid, n);
          if (d === exhibit) {
            root.scale.set(1.14, 1.14, 0.28);
            display();
          } else if (windows.has(d)) {
            root.scale.set(0.87, 0.87, 1);
            windowPane();
          } else if ((s + d) % 4 === 1) {
            for (const r of [0.49, 0.56, 1.09])
              hoop(r, 0.015, 0.045, r === 0.49 ? accent : gold, r === 0.49);
            const count = 5 + (((s >>> 3) + d) % 7);
            for (let j = 0; j < count; j++) {
              const a = (2 * pi * j) / count;
              mesh(
                new T.OctahedronGeometry(1),
                j % 2 ? gold : accent,
                0.828 * Math.cos(a),
                0.828 * Math.sin(a),
                0.094,
                0.094,
                0.224,
                0.075,
                null,
                j % 2 === 0,
              ).rotation.z = a - pi / 2;
            }
          }
          root = group;
        }
        return;
      }
      if (cavern && !open) {
        const solid =
          cavern === 1
            ? [0x113932, 0x12313c, 0x1f4535]
            : [0x2c3041, 0x35313a, 0x382622];
        sheet(points, ring(0.955), 0x0d171e);
        sheet(ring(0.955), ring(0.94), 0xd2a258, "mark");
        sheet(
          ring(0.94),
          ring(0.929),
          cavern === 1 ? 0x387164 : 0x97563a,
          true,
        );
        sheet(ring(0.929), ring(0), solid[(s + d) % 3], "inlay");
        return;
      }
      const frame = n.y > 0.1 ? 0xb88447 : n.y < -0.1 ? 0x345a90 : 0x627279;
      sheet(points, ring(0.94), 0x141b26);
      sheet(ring(0.94), ring(0.926), frame);
      sheet(ring(0.926), ring(0.895), 0xffbb47, "mark");
      sheet(
        ring(0.895),
        ring(0.86),
        open ? (exit ? 0xffcd63 : 0x77fffa) : 0x263439,
        open,
      );
      if (!open || exit) {
        sheet(ring(0.86), ring(0.8), frame);
        sheet(ring(0.8), ring(0.78), n.y > 0 ? 0xc79250 : 0x4774a9, true);
        sheet(
          ring(0.78),
          ring(0),
          exit ? 0xffb14d : base,
          exit ? true : "inlay",
        );
        if (!exit) {
          mount(mid, n);
          if (d === exhibit) display();
          else if (windows.has(d)) windowPane();
          else if ((d + s) % 4 === 0 || d === 4 || d === 5) {
            const size = d < 6 ? 0.74 : 1.19;
            hoop(size, 0.026, 0.025, frame);
            hoop(size * 0.88, 0.012, 0.027, accent, true);
            const rays = n.y > 0 ? 8 : 4;
            for (let j = 0; j < rays; j++) {
              const a = (j * 2 * pi) / rays;
              mesh(
                new T.OctahedronGeometry(1),
                j % 2 ? gold : accent,
                size * 0.46 * Math.sin(a),
                size * 0.46 * Math.cos(a),
                0.045,
                0.065,
                size * 0.31,
                0.052,
                null,
                j % 2 === 0,
              ).rotation.z = -a;
            }
            orb(0, 0, 0.044, 0.106, 0.106, 0.075, ivory, true);
          } else {
            root = group;
            const r = 0.43 + ((s + d) % 3) * 0.085;
            sheet(
              ring(r).map((p) => p.addScaledVector(n, -0.025)),
              ring(r - 0.012).map((p) => p.addScaledVector(n, -0.025)),
              frame,
            );
          }
          root = group;
        }
      } else {
        const a = ring(0.86),
          b = a.map((p) => p.clone().addScaledVector(n, mid.length() * 0.004));
        sheet(a, b, 0x58858b);
      }
    });
  }
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(),
    out = new T.Group();
  out.position.copy(group.position);
  out.userData = group.userData;
  for (let { items, map, lit } of batches.values()) {
    let geos = items.map(([m, c]) => {
      const g = m.geometry.index
        ? m.geometry.toNonIndexed()
        : m.geometry.clone();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      const count = g.attributes.position.count,
        colors = new Float32Array(count * 3);
      for (let j = 0; j < count; j++) c.toArray(colors, 3 * j);
      g.setAttribute("color", new T.BufferAttribute(colors, 3));
      return g;
    });
    let material = new T.ShaderMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      defines: {
        ...(map ? { MAPPED: 1 } : {}),
        ...(i >= TORUS ? { PERIODIC: 1 } : {}),
      },
      uniforms: {
        ...optics,
        noiseMap: { value: grain },
        pattern: { value: map },
        lamp,
        power,
        tint: { value: tint },
        marked: group.userData.marked ?? { value: 0 },
        mode: {
          value:
            lit === "glass"
              ? 5
              : lit === "inlay"
                ? 4
                : lit === "mark"
                  ? 3
                  : lit
                    ? 2
                    : fly
                      ? 1
                      : 0,
        },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    out.add(new T.Mesh(mergeGeometries(geos), material));
  }
  for (let m of glows) {
    m.position.copy(m.getWorldPosition(new V()).sub(group.position));
    out.add(m);
  }
  return out;
}
