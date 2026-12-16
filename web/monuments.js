import { optics, foilGLSL } from "./foil.js";
import * as T from "./three.module.min.js";
import { mergeGeometries } from "./jsm/utils/BufferGeometryUtils.js";

const V = T.Vector3,
  tau = 2 * Math.PI,
  up = new V(0, 1, 0);
const brass = 0xd5953c,
  gold = 0xffce72,
  steel = 0x334553,
  black = 0x13202b,
  copper = 0xb5542e,
  jade = 0x178888,
  ivory = 0xffe2a0;
const polar = (r, a, z = 0) => [r * Math.cos(a), r * Math.sin(a), z];
const vs = `varying vec3 paint, N, eye, local, foilAxis;attribute float shine;varying float metal;
void main(){
  vec4 view=modelViewMatrix*vec4(position,1.);
  foilAxis=mat3(modelMatrix)*vec3(position.xy,.11+position.z*.07);
  eye=-view.xyz; N=normalMatrix*normal; local=position; paint=color; metal=shine;
  gl_Position=projectionMatrix*view;
}`;
const fs = `${foilGLSL}
varying vec3 paint,N,eye,local,foilAxis;varying float metal;
void main(){
 vec3 n=normalize(N),v=normalize(eye);
 if(!gl_FrontFacing)n=-n;
 vec3 l=normalize(mat3(viewMatrix)*vec3(.46,.87,.41));
 vec3 rim=normalize(mat3(viewMatrix)*vec3(-.7,.15,-.67));
 float f=pow(1.-max(0.,dot(n,v)),3.);
 float glint=pow(max(0.,dot(n,normalize(l+v))),32.);
 float grain=fract(sin(dot(floor(local*174.),vec3(12.93,78.213,27.1)))*43758.54);
 vec3 b=paint*(.28+1.08*max(0.,dot(n,l))+.45*max(0.,dot(n,rim)))*(.94+grain*.09);
 if(metal>.14 && metal<.20 && paint.r>paint.g*1.45){
   float ridge=local.x*31.+local.z*24.+2.*sin(local.y*3.+local.z*6.);
   b*=.89+.17*sin(ridge)+.12*sin(ridge*2.31+local.y*3.);
 }
 b+=mix(vec3(.7,.85,1.),paint,.45)*(f*.4+glint*1.45)*metal;
 if(effects>.5 && metal>.5){
   vec3 worldN=n*mat3(viewMatrix),worldV=v*mat3(viewMatrix);
   vec3 axis=foilAxis;
   vec3 film=foil(worldN,worldV,axis);
   float polished=1.-smoothstep(.11,.75,paint.r-paint.b);
   b+=film*(.29+.72*polished+.28*f)*metal;
   b+=vec3(.40,.65,.93)*f*f*.4;
 }
 gl_FragColor=vec4(metal<0.?paint*1.5:b,1.);
 #include <colorspace_fragment>
}`;

export function plan(i, info) {
  if (i < 162 || info(i, 24)) return null;
  const s = info(i, 4) >>> 0,
    x = info(i, 0),
    y = info(i, 1),
    z = info(i, 2);
  const first = i === 162,
    next = Array.from({ length: 14 }, (_, d) => d).some(
      (d) => (info(162, 3) >> d) & 1 && info(162, 9 + d) === i,
    );
  if (!first && !next && s % 100 >= 35) return null;
  const kind = first
    ? "wheel"
    : next
      ? x < 0 && y > 0
        ? "tree"
        : x < 0
          ? "guardians"
          : "engine"
      : y > 0
        ? x < 0
          ? "tree"
          : "engine"
        : y < 0
          ? x < 0
            ? "guardians"
            : "shrine"
          : x < 0
            ? "ribs"
            : "wheel";
  // Rotate toward the entrance so the first branch presents a recognisable silhouette.
  const angle = next
    ? Math.atan2(-x, -z)
    : first
      ? 0
      : (((s >> 8) & 3) * Math.PI) / 2;
  return { kind, angle, seed: s, first, next };
}

export function monument(config) {
  const { kind, angle, seed, first } = config;
  const group = new T.Group(),
    lanterns = [],
    colliders = [],
    pieces = [],
    animated = [];
  group.rotation.y = angle;
  let state = seed || 37;
  function rand() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function add(geometry, c, p = [0, 0, 0], rot = null, finish = 1) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (rot)
      rot.isQuaternion
        ? g.applyQuaternion(rot)
        : g.applyQuaternion(
            new T.Quaternion().setFromEuler(new T.Euler(...rot)),
          );
    g.translate(...p);
    g.deleteAttribute("uv");
    const n = g.attributes.position.count,
      rgb = new T.Color(c),
      a = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) rgb.toArray(a, 3 * j);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    g.setAttribute(
      "shine",
      new T.BufferAttribute(new Float32Array(n).fill(finish), 1),
    );
    pieces.push(g);
  }
  function batch(speed = 0) {
    if (!pieces.length) return;
    const m = new T.Mesh(
      mergeGeometries(pieces),
      new T.ShaderMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        uniforms: { ...optics },
        vertexShader: vs,
        fragmentShader: fs,
      }),
    );
    pieces.length = 0;
    group.add(m);
    if (speed) animated.push([m, speed]);
  }
  function solid(a, b, r) {
    const point = (p) =>
      new V(...p).applyQuaternion(group.quaternion).toArray();
    colliders.push([...point(a), ...point(b), r]);
  }
  const box = (p, size, c, rot, f) =>
    add(new T.BoxGeometry(...size), c, p, rot, f);
  const stone = (p, size, c, level = 0, f = 0.18) =>
    add(new T.IcosahedronGeometry(1, level).scale(...size), c, p, null, f);
  const ring = (r, t, z, c, f) =>
    add(new T.TorusGeometry(r, t, 8, 64), c, [0, 0, z], null, f);
  function strut(a, b, r, c, end = r, sides = 10, finish = 1) {
    const A = new V(...a),
      B = new V(...b),
      q = new T.Quaternion().setFromUnitVectors(
        up,
        B.clone().sub(A).normalize(),
      );
    add(
      new T.CylinderGeometry(end, r, A.distanceTo(B), sides),
      c,
      A.lerp(B, 0.5).toArray(),
      q,
      finish,
    );
  }
  function limb(points, radii, c, f = 1) {
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1],
        b = points[j],
        r = radii[j - 1],
        t = radii[j];
      strut(a, b, r, c, t, 10, f);
      solid(a, b, (r + t) * 0.5);
      if (j < points.length - 1) stone(b, [t, t, t], c, 1, f);
    }
  }
  function machine() {
    const engine = kind === "engine",
      z = first ? -0.55 : 0;
    const core = engine ? 1.18 : 1.42,
      accent = engine ? 0xff7639 : 0x64f8ef;
    // The rotating assembly stays inside a continuous annulus. The bore is always clear.
    for (let j = 0; j < 36; j++) {
      for (let dz of engine ? [-0.39, 0.39] : [0])
        solid(
          polar(core + 0.19, (j * tau) / 36, z + dz),
          polar(core + 0.19, ((j + 1) * tau) / 36, z + dz),
          engine ? 0.36 : 0.315,
        );
    }
    for (let side of [-1, 1]) {
      const front = z + side * (engine ? 0.54 : 0.17);
      ring(core, 0.095, front, steel);
      ring(core - 0.025, 0.03, front + 0.083 * side, accent, -1);
      ring(core + 0.336, 0.08, front, brass);
      ring(core + 0.39, 0.032, front, gold);
      for (let j = 0; j < 12; j++) {
        const a = (tau * j) / 12;
        box(polar(core + 0.17, a, front), [0.53, 0.134, 0.18], black, [
          0,
          0,
          a,
        ]);
        strut(
          polar(core + 0.21, a, front),
          polar(core + 0.21, a, front + 0.125 * side),
          0.065,
          gold,
          0.065,
          6,
        );
        box(
          polar(core + 0.015, a, front + 0.095 * side),
          [0.083, 0.072, 0.032],
          ivory,
          [0, 0, a],
          -1,
        );
      }
    }
    if (engine) {
      for (let j = 0; j < 16; j++) {
        const a = (tau * j) / 16;
        strut(
          polar(core + 0.23, a, -0.54),
          polar(core + 0.23, a, 0.54),
          0.132,
          j % 2 ? copper : steel,
        );
        for (let h of [-0.33, 0.33])
          strut(
            polar(core + 0.23, a, h - 0.038),
            polar(core + 0.23, a, h + 0.038),
            0.157,
            brass,
          );
      }
      for (let h of [-0.3, 0, 0.3]) ring(core, 0.026, h, accent, -1);
    }
    batch();
    ring(core + 0.19, 0.157, z, black);
    for (let j = 0; j < 40; j++) {
      const a = (tau * j) / 40;
      box(
        polar(core + 0.22, a, z),
        [0.43, 0.149, 0.22],
        j % 5 ? brass : copper,
        [0, 0, a + 0.17],
      );
      box(polar(core + 0.405, a, z), [0.095, 0.158, 0.245], gold, [
        0,
        0,
        a + 0.17,
      ]);
    }
    // Exposed flywheel teeth and moving counterweights on both faces.
    for (const side of [-1, 1]) {
      const front = z + side * (engine ? 0.686 : 0.323);
      ring(core + 0.194, 0.027, front, copper);
      for (let j = 0; j < 36; j++) {
        const a = (tau * j) / 36;
        box(
          polar(core + 0.192, a, front),
          [j % 6 ? 0.085 : 0.207, 0.043, 0.023],
          j % 6 ? gold : accent,
          [0, 0, a],
          j % 6 ? 1 : -1,
        );
      }
    }
    batch(engine ? -0.45 : 0.17);
  }
  function tree() {
    const bark = 0x88452a,
      blossom = seed % 4 === 0 && !config.next;
    const palette = blossom
      ? [0xca4160, 0xff8f9e, 0xfcc5bd, 0xa43564]
      : [0x126650, 0x3e9946, 0x9ecc50, 0x238b6d];
    // One split trunk, with an open arch between the two stems.
    limb(
      [
        [0, -2.29, 0],
        [0.1, -1.8, 0],
        [0, -1.39, 0],
      ],
      [0.18, 0.41, 0.35],
      bark,
      0.16,
    );
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7;
      limb(
        [
          [0, -1.64, 0],
          [0.52 * Math.cos(a), -1.94, 0.52 * Math.sin(a)],
          [0.95 * Math.cos(a), -2.04, 0.95 * Math.sin(a)],
        ],
        [0.17, 0.115, 0.025],
        bark,
        0.16,
      );
    }
    for (const s of [-1, 1]) {
      limb(
        [
          [0, -1.51, 0],
          [0.72 * s, -1.12, 0.11 * s],
          [1.08 * s, -0.53, 0],
          [1.18 * s, 0.15, -0.1 * s],
          [0.94 * s, 0.84, 0],
          [0.44 * s, 1.34, 0.065],
          [0, 1.57, 0],
        ],
        [0.29, 0.26, 0.24, 0.205, 0.19, 0.13, 0.085],
        bark,
        0.17,
      );
      for (let k = 0; k < 3; k++) {
        let p = [s * (1.13 + 0.18 * k), 1.26, 0.45];
        for (let j = 1; j <= 7 + k * 2; j++) {
          const q = [
            p[0] + 0.05 * Math.sin(j + k),
            p[1] - 0.106,
            p[2] + 0.022 * Math.cos(j),
          ];
          strut(p, q, 0.012, 0x4e6222, 0.012, 5, 0.1);
          const sign = j % 2 ? 1 : -1;
          add(
            new T.OctahedronGeometry(1).scale(0.054, 0.108, 0.023),
            palette[(j + k) % 4],
            [q[0] + 0.045 * sign, q[1] - 0.04, q[2]],
            [0, 0.25, sign * 0.72],
            0.1,
          );
          if (j % 4 === 0) stone(q, [0.04, 0.045, 0.044], 0xf5b54e, 1);
          p = q;
        }
      }
      for (let j = 0; j < 5; j++) {
        const u = 0.4 + j * 0.275,
          h = 1.85 - j * 0.18,
          w = (j % 2 ? -0.56 : 0.42) * s;
        limb(
          [
            [s * 0.93, 0.79, 0],
            [u * s, h - 0.23, w * 0.7],
            [u * s, h, w],
          ],
          [0.106, 0.074, 0.03],
          bark,
          0.18,
        );
        const crown = [u * s, h, w];
        solid(crown, crown, 0.33);
        for (let k = 0; k < 11; k++) {
          const p = [
            u * s + 0.67 * (rand() - 0.5),
            h + 0.4 * (rand() - 0.5),
            w + 0.62 * (rand() - 0.5),
          ];
          stone(
            p,
            [0.19 + rand() * 0.18, 0.13 + rand() * 0.14, 0.23 + rand() * 0.12],
            palette[Math.floor(rand() * 4)],
            k % 2,
            0.09,
          );
        }
        if (j === 2 || j === 4) {
          const b = [s * u, h - 0.68, w];
          strut(crown, b, 0.013, brass);
          stone(b, [0.092, 0.16, 0.092], 0xffb62e, 1, -1);
        }
      }
    }
    for (let j = 0; j < 9; j++)
      stone(
        [rand() - 0.5, 1.87 + rand() * 0.3, rand() - 0.5],
        [0.36, 0.244, 0.34],
        palette[j % 4],
        1,
        0.14,
      );
    solid([-0.42, 1.9, 0], [0.42, 1.9, 0], 0.39);
  }
  function guardians() {
    // Two monumental jackal figures sharing a plinth. The passage between them
    // runs underneath the solar disk and above the inscribed base.
    for (const s of [-1, 1]) {
      const x = s * 1.02,
        stoneColor = 0x24394a;
      solid([x, -1.51, 0], [x, 1.38, 0], 0.428);
      for (let side of [-1, 1]) {
        const leg = x + side * 0.155;
        strut([leg, -1.52, 0], [leg, -0.55, 0], 0.115, stoneColor, 0.154);
        box([leg, -1.45, 0.091], [0.24, 0.156, 0.395], black);
        for (const y of [-1.32, -1.24])
          strut([leg, y, 0], [leg, y + 0.04, 0], 0.132, brass);
      }
      strut([x, -0.81, 0], [x, -0.1, 0], 0.43, ivory, 0.278, 12);
      for (let j = -3; j <= 3; j++)
        strut(
          [x + j * 0.094, -0.8, 0.364 - Math.abs(j) * 0.031],
          [x + j * 0.056, -0.13, 0.25 - Math.abs(j) * 0.025],
          0.018,
          brass,
        );
      strut([x, -0.12, 0], [x, 0.62, 0], 0.244, stoneColor, 0.42);
      strut([x, -0.21, 0], [x, -0.08, 0], 0.31, brass);
      for (let j = 0; j < 5; j++)
        strut(
          [x, 0.51 + j * 0.059, 0],
          [x, 0.574 + j * 0.059, 0],
          0.467 - j * 0.052,
          j % 2 ? jade : gold,
          0.413 - j * 0.052,
          16,
        );
      for (const side of [-1, 1]) {
        const elbow = [x + side * 0.5, -0.01, 0.04];
        limb(
          [[x + side * 0.32, 0.52, 0], elbow, [x + side * 0.39, -0.54, 0.21]],
          [0.152, 0.115, 0.094],
          stoneColor,
        );
        strut(
          [x + side * 0.413, -0.44, 0.18],
          [x + side * 0.4, -0.505, 0.2],
          0.114,
          gold,
        );
      }
      stone([x, 1.025, 0.02], [0.349, 0.391, 0.335], black, 1, 0.66);
      strut([x, 1.025, 0.18], [x, 0.905, 0.586], 0.221, stoneColor, 0.12, 7);
      stone([x, 0.92, 0.595], [0.137, 0.087, 0.09], black);
      solid([x, 1, 0.12], [x, 0.92, 0.56], 0.16);
      for (const side of [-1, 1]) {
        const ear = [x + 0.264 * side, 1.824, -0.058],
          base = [x + 0.164 * side, 1.22, 0];
        strut(base, ear, 0.143, black, 0.013, 5);
        solid(base, ear, 0.079);
        strut(
          [base[0], 1.28, 0.111],
          [ear[0], 1.71, -0.011],
          0.077,
          brass,
          0.005,
          4,
        );
        stone(
          [x + 0.176 * side, 1.114, 0.275],
          [0.085, 0.034, 0.039],
          0x4fffee,
          1,
          -1,
        );
      }
      box([x, 1.259, 0.196], [0.472, 0.054, 0.099], gold);
    }
    box([0, -1.66, 0], [3.16, 0.25, 0.88], steel);
    box([0, -1.537, 0], [3.24, 0.055, 0.91], brass);
    solid([-1.45, -1.65, 0], [1.45, -1.65, 0], 0.29);
    for (let j = -8; j <= 8; j++)
      box(
        [j * 0.168, -1.667, 0.448],
        [0.068, 0.068, 0.028],
        gold,
        [0, 0, 0.785],
      );
    add(new T.TorusGeometry(0.279, 0.032, 8, 48), gold, [0, 1.59, 0]);
    stone([0, 1.59, 0], [0.252, 0.252, 0.115], gold, 2);

    solid([0, 1.59, 0], [0, 1.59, 0], 0.29);
    for (let s of [-1, 1])
      for (let j = 0; j < 6; j++)
        box(
          [s * (0.29 + j * 0.093), 1.57 + 0.035 * j, 0],
          [0.091, 0.37 - j * 0.037, 0.096],
          j % 2 ? jade : gold,
          [0, 0, -s * 0.33],
        );
    solid([-0.735, 1.63, 0], [0.735, 1.63, 0], 0.14);
  }
  function ribs() {
    for (let j = -3; j <= 3; j++) {
      const z = j * 0.45,
        r = 1.49 - 0.042 * j * j;
      stone([0, r, z], [0.215, 0.178, 0.275], ivory, 1);
      if (j < 3)
        solid([0, r, z], [0, 1.49 - 0.042 * (j + 1) ** 2, z + 0.45], 0.17);
      for (const side of [-1, 1]) {
        let p = [0, r, z];
        for (let k = 1; k <= 8; k++) {
          const a = k * 0.312;
          const q = [
            r * Math.sin(a) * side,
            r * Math.cos(a),
            z + 0.19 * Math.sin(a),
          ];
          strut(p, q, 0.145 - 0.014 * k, ivory, 0.131 - 0.014 * k, 8, 0.29);
          solid(p, q, 0.143 - 0.014 * k);
          p = q;
        }
        stone(p, [0.062, 0.111, 0.062], 0x71ffe5, 1, -1);
      }
    }
  }
  function shrine() {
    const paint = 0xc3361b;
    for (let s of [-1, 1]) {
      const base = [s * 1.33, -1.87, 0],
        top = [s * 1.068, 1.31, 0];
      strut(base, top, 0.185, paint, 0.137, 16);
      solid(base, top, 0.183);
      strut(base, [s * 1.29, -1.43, 0], 0.231, black, 0.196);
      for (const y of [-1.48, 0.74, 1.18])
        strut(
          [s * (1.176 - y * 0.08), y, 0],
          [s * (1.17 - y * 0.08), y + 0.055, 0],
          0.193,
          gold,
        );
      for (let j = 0; j < 3; j++) {
        const p = [s * 1.59, 0.55 - j * 0.41, 0];
        stone(p, [0.141, 0.176, 0.141], 0xff8e46, 2, -1);
        for (let k of [-1, 1])
          strut(
            [p[0], p[1] + k * 0.142, 0],
            [p[0], p[1] + k * 0.179, 0],
            0.107,
            brass,
          );
      }
      strut([s * 1.59, 0.95, 0], [s * 1.59, -0.5, 0], 0.02, brass);
      solid([s * 1.59, 0.63, 0], [s * 1.59, -0.39, 0], 0.134);
    }
    for (const [y, w, h, c] of [
      [0.915, 3.52, 0.154, paint],
      [1.29, 3.84, 0.21, paint],
      [1.435, 4, 0.098, brass],
      [1.57, 4.18, 0.188, black],
    ]) {
      box([0, y, 0], [w, h, h + 0.116], c);
      solid([-w / 2, y, 0], [w / 2, y, 0], h * 0.71);
      if (y > 1.4)
        for (let s of [-1, 1])
          box([s * 1.932, y + 0.057, 0], [0.48, h, 0.31], c, [0, 0, 0.26 * s]);
    }
    box([0, 1.095, 0], [0.37, 0.61, 0.36], gold);
    box([0, 1.095, 0.188], [0.31, 0.55, 0.027], black);
    for (let y of [0.99, 1.2])
      box([0, y, 0.209], [0.119, 0.119, 0.029], gold, [0, 0, 0.785]);
  }
  function grove() {
    const bark = 0x834129;
    // Plaited trunks grow out of a floating island. Their fork surrounds a
    // four-metre opening, with a second route between the roots underneath.
    stone([0, -5.88, 0], [3.35, 1.43, 2.97], 0x354441, 1);
    stone([0, -5.2, 0], [3.46, 1.02, 3.06], 0x597737, 1);
    for (let j = 0; j < 11; j++) {
      const a = (j * tau) / 11;
      const foot = [2.7 * Math.cos(a), -5.4, 2.38 * Math.sin(a)];
      solid([0, -5.6, 0], foot, 1);
      const u = foot[0],
        v = foot[2];
      limb(
        [
          [0, -3.8, 0],
          [u * 0.66, -4.38, v * 0.61],
          foot,
          [u * 0.76, -6.36 - rand(), v * 0.73],
        ],
        [0.53, 0.33, 0.24, 0.04],
        bark,
        0.18,
      );
    }
    for (const side of [-1, 1]) {
      const pts = [
        [0, -4.74, 0],
        [side * 0.64, -3.07, 0.22 * side],
        [side * 1.88, -1.93, 0.42 * side],
        [side * 2.39, -0.16, -0.23 * side],
        [side * 2.14, 1.44, -0.44 * side],
        [side * 1.23, 2.69, 0],
        [0, 3.49, 0],
      ];
      const rad = [1.1, 0.9, 0.72, 0.58, 0.57, 0.45, 0.47];
      limb(pts, rad, bark, 0.19);
      for (let j = 0; j < 10; j++) {
        const path = pts.map(([x, y, z], k) => [
          x + Math.cos((j * tau) / 10 + k * 0.43) * rad[k] * 0.9,
          y,
          z + Math.sin((j * tau) / 10 + k * 0.43) * rad[k] * 0.9,
        ]);
        for (let k = 1; k < path.length; k++)
          strut(
            path[k - 1],
            path[k],
            rad[k - 1] * 0.19,
            j % 3 ? 0x9c5a2b : 0x56351c,
            rad[k] * 0.19,
            6,
            0.14,
          );
      }
    }
    const foliage = [
      0x10564a, 0x11846a, 0x5a9938, 0xa4c842, 0xf4b63c, 0xd35a2b,
    ];
    for (let j = 0; j < 23; j++) {
      const a = j * 2.4,
        r = j < 15 ? 4.55 + rand() * 1.35 : rand() * 3.6,
        x = r * Math.cos(a),
        z = r * Math.sin(a);
      const y = 5.87 - r * 0.49 + rand() * 0.84;
      const p = [x, y, z],
        u = [x * 0.66, y - 0.55, z * 0.68];
      limb(
        [[Math.sign(x) * 1.4, 2.29, 0], u, p],
        [0.33, 0.21, 0.083],
        bark,
        0.15,
      );
      solid(p, p, 0.79);
      for (let k = 0; k < 22; k++) {
        let b = rand() * tau,
          w = rand() * 1.34,
          drop = rand() * 0.55;
        const cluster = [
          x + w * Math.cos(b),
          y + 0.44 - drop,
          z + w * Math.sin(b),
        ];
        const c =
          foliage[
            Math.min(
              5,
              Math.floor(
                (1 - drop) * 3 + rand() * 2.4 + (j % 5 === 0 ? 1 : 0),
              ) - 1,
            )
          ];
        stone(
          cluster,
          [0.46 + rand() * 0.4, 0.34 + rand() * 0.29, 0.64],
          c,
          k % 4 === 0 ? 1 : 0,
          0.13,
        );
        for (let h = 0; h < 3; h++) {
          const leaf = cluster.map((t) => t + rand() * 1.27 - 0.635);
          add(
            new T.OctahedronGeometry(1).scale(0.163, 0.055, 0.29),
            c,
            leaf,
            [rand(), b, h],
            0.08,
          );
        }
      }
      if (j < 15) {
        const h = y - 1.26 - rand() * 2.91;
        lanterns.push([x, h, z]);
        for (let k = 0; k < 6; k++) {
          const dx = Math.cos((k * tau) / 6),
            dz = Math.sin((k * tau) / 6);
          for (const sign of [-1, 1])
            strut(
              [x + dx * 0.24, h, z + dz * 0.24],
              [x + dx * 0.154, h + 0.298 * sign, z + dz * 0.154],
              0.015,
              brass,
              0.015,
              5,
            );
        }
        strut(p, [x, h, z], 0.022, brass);
        stone([x, h, z], [0.23, 0.39, 0.23], 0xffab36, 1, -1);
        for (let sign of [-1, 1])
          strut(
            [x, h + 0.27 * sign, z],
            [x, h + 0.34 * sign, z],
            0.185,
            brass,
            0.134,
          );
        for (let k = 0; k < 3; k++) {
          let v = [x + k * 0.29, y, z];
          for (let l = 0; l < 10 + k * 2; l++) {
            let q = [
              v[0] + 0.074 * Math.sin(l),
              v[1] - 0.189,
              v[2] + 0.051 * Math.cos(l + k),
            ];
            strut(v, q, 0.022, 0x445229, 0.022, 4, 0.1);
            add(
              new T.OctahedronGeometry(1).scale(0.092, 0.225, 0.065),
              foliage[l % 4],
              q,
              [0, k, l % 2 ? 0.46 : -0.46],
              0.1,
            );
            v = q;
          }
        }
      }
    }
  }
  function forge() {
    // Each rotor has a full static swept envelope, so its centre stays safe
    // even when the apparent teeth turn in opposite directions.
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8;
      const p = polar(5.58, a, -4.7),
        q = polar(5.58, a, 4.7);
      strut(p, q, 0.41, j % 2 ? steel : copper, 0.41, 12);
      solid(p, q, 0.43);
      for (const z of [-4, -2, 0, 2, 4]) {
        strut(
          polar(5.58, a, z - 0.16),
          polar(5.58, a, z + 0.16),
          0.535,
          brass,
          0.535,
          12,
        );
        strut(
          polar(5.58, a, z - 0.044),
          polar(5.58, a, z + 0.044),
          0.544,
          0xff8835,
          0.544,
          12,
          -1,
        );
      }
      for (let k of [-1, 1]) {
        const a0 = polar(3.47, a, 3.55 * k),
          a1 = polar(5.58, a, 3.55 * k);
        strut(a0, a1, 0.23, steel);
        solid(a0, a1, 0.25);
      }
    }
    batch();
    for (let k = -1; k <= 1; k++) {
      let r = k === 0 ? 4.71 : 2.94,
        z = k * 3.55;
      for (let j = 0; j < 48; j++) {
        let a = (j * tau) / 48;
        solid(polar(r, a, z), polar(r, a + tau / 48, z), 0.69);
        box(polar(r + 0.12, a, z), [1.27, 0.26, 0.64], j % 3 ? copper : brass, [
          0,
          0,
          a + 0.18,
        ]);
        for (let side of [-1, 1]) {
          const p = polar(r, a, z + 0.412 * side);
          stone(
            p,
            [0.109, 0.109, 0.104],
            j % 4 ? gold : 0x89ffff,
            0,
            j % 4 ? 1 : -1,
          );
          box(
            polar(r - 0.45, a, z + 0.3 * side),
            [0.18, 0.084, 0.29],
            0xffc65a,
            [0, 0, a],
            -1,
          );
        }
      }
      for (const sign of [-1, 1]) {
        ring(r + 0.31 * sign, 0.184, z, steel);
        ring(r - 0.48, 0.053, z + 0.23 * sign, 0x41ecff, -1);
        ring(r + 0.29, 0.081, z + 0.34 * sign, gold);
      }
      batch(k === 0 ? -0.14 : k * 0.23);
    }
  }
  ({
    grove,
    forge,
    wheel: machine,
    engine: machine,
    guardians,
    tree,
    ribs,
    shrine,
  })[kind]();
  batch();
  group.userData = {
    kind,
    colliders,
    lanterns,
    tick: (t) => {
      for (const [m, speed] of animated) m.rotation.z = speed * t;
    },
  };
  return group;
}
