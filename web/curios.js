import * as T from "./three.module.min.js";
import { mergeGeometries } from "./jsm/utils/BufferGeometryUtils.js";

export const species = [
  "Glasswing",
  "Ember rocket",
  "Tide bell",
  "Sun balloon",
  "Moon system",
  "Paper crane",
];
const pi = Math.PI,
  V = T.Vector3;
const brass = 0xd99c47,
  cream = 0xffefb9,
  ink = 0x282033,
  red = 0xe14638;

// Bake highlights and contact shading into a single mesh per moving part.
function piece(parent, make) {
  const parts = [];
  function put(geo, c, x, y, z, rx = 0, ry = 0, rz = 0) {
    geo.rotateX(rx);
    geo.rotateY(ry);
    geo.rotateZ(rz);
    geo.translate(x, y, z);
    const g = geo.index ? geo.toNonIndexed() : geo,
      normals = g.attributes.normal;
    g.deleteAttribute("uv");
    const rgb = new T.Color(c),
      colors = new Float32Array(normals.count * 3);
    for (let k = 0; k < normals.count; k++) {
      const diffuse =
        0.39 +
        0.72 *
          Math.max(
            0,
            0.78 * normals.getY(k) +
              0.48 * normals.getZ(k) -
              0.39 * normals.getX(k),
          );
      const spec =
        0.33 *
        Math.pow(
          Math.max(
            0,
            0.46 * normals.getY(k) +
              0.86 * normals.getZ(k) -
              0.22 * normals.getX(k),
          ),
          18,
        );
      colors.set(
        [
          rgb.r * diffuse + spec,
          rgb.g * diffuse + spec,
          rgb.b * diffuse + spec,
        ],
        k * 3,
      );
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  const ball = (x, y, z, w, h, d, c, rz = 0) =>
    put(new T.SphereGeometry(1, 18, 12).scale(w, h, d), c, x, y, z, 0, 0, rz);
  const rod = (a, b, r, c) => {
    const u = new V(...a),
      v = new V(...b),
      mid = u.clone().lerp(v, 0.5);
    const q = new T.Quaternion().setFromUnitVectors(
      new V(0, 1, 0),
      v.clone().sub(u).normalize(),
    );
    put(
      new T.CylinderGeometry(r, r, u.distanceTo(v), 6).applyQuaternion(q),
      c,
      ...mid.toArray(),
    );
  };
  const ring = (x, y, z, r, t, c, rx = pi / 2, rz = 0) =>
    put(new T.TorusGeometry(r, t, 6, 40), c, x, y, z, rx, 0, rz);
  const face = (a, b, d, c) => {
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute([...a, ...b, ...d], 3),
    );
    g.computeVertexNormals();
    put(g, c, 0, 0, 0);
  };
  make({ put, ball, ring, rod, face });
  const part = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }),
  );
  parent.add(part);
  return part;
}

export function makeCurio(hive, seed, arrival = false) {
  const body = new T.Group(),
    type = hive.district;
  const phase = arrival ? 0 : (seed % 100) * 0.0628;
  const motions = [];
  const pair = (make) => {
    for (const side of [-1, 1]) make(side);
  };
  const variant = seed % 3;
  const enamel = [0x31d8b4, 0xf45626, 0x5ee6ff, 0xdb3d25, 0xaf86fc, 0xf47da3][
    type
  ];
  const trim = [cream, brass, 0xfdd4ab][variant];
  if (type === 3) {
    // Sixteen sewn gores taper into a wicker gondola and suspension ropes.
    piece(body, ({ put, ball, ring, rod }) => {
      const profile = [
        [-0.17, 0.068],
        [-0.12, 0.099],
        [-0.04, 0.16],
        [0.04, 0.204],
        [0.13, 0.22],
        [0.215, 0.2],
        [0.29, 0.15],
        [0.338, 0.082],
        [0.35, 0],
      ].map(([y, r]) => new T.Vector2(r, y));
      for (let j = 0; j < 16; j++) {
        let a = (j * pi) / 8;
        put(
          new T.LatheGeometry(profile, 4, a, pi / 8),
          j % 2 ? cream : arrival ? red : [red, 0x298179, 0xe58d27][variant],
          0,
          0,
          0,
        );
        for (let k = 1; k < profile.length; k++) {
          const pos = (p) => [p.x * Math.sin(a), p.y, p.x * Math.cos(a)];
          rod(pos(profile[k - 1]), pos(profile[k]), 0.0024, brass);
        }
      }
      for (let y of [0.045, 0.06]) ring(0, y, 0, 0.21, 0.005, brass);
      ring(0, -0.17, 0, 0.07, 0.009, brass);
      for (let x of [-1, 1])
        for (let z of [-1, 1])
          rod(
            [x * 0.049, -0.17, z * 0.049],
            [x * 0.043, -0.29, z * 0.043],
            0.0045,
            ink,
          );
      put(
        new T.CylinderGeometry(0.069, 0.052, 0.075, 8),
        0xb3662d,
        0,
        -0.313,
        0,
      );
      for (let j = 0; j < 4; j++)
        ring(0, -0.28 - 0.019 * j, 0, 0.069 - j * 0.005, 0.004, brass);
      ball(0, -0.243, 0, 0.021, 0.04, 0.021, 0xffb033);
      ball(0, 0.35, 0, 0.034, 0.017, 0.034, brass);
    });
  } else if (type === 0) {
    piece(body, ({ ball, rod }) => {
      ball(0, 0, 0, 0.038, 0.215, 0.037, ink);
      ball(0, 0.175, 0, 0.047, 0.047, 0.045, brass);
      pair((s) => {
        rod([0, 0.18, 0], [s * 0.083, 0.306, 0], 0.005, ink);
        ball(s * 0.083, 0.306, 0, 0.013, 0.013, 0.013, cream);
      });
    });
    pair((s) => {
      const wing = piece(body, ({ ball, rod }) => {
        for (const [x, y, r, h, a] of [
          [0.19, 0.115, 0.137, 0.246, -0.88],
          [0.155, -0.107, 0.116, 0.17, 0.87],
        ]) {
          ball(s * x, y, 0, r, h, 0.023, ink, s * a);
          ball(s * x, y, 0, r * 0.84, h * 0.88, 0.027, enamel, s * a);
          for (let j = -1; j <= 1; j += 2)
            ball(s * x, y, j * 0.025, 0.05, 0.05, 0.009, 0x14568b);
          rod([0, 0, 0.028], [s * x * 1.7, y * 1.8, 0.028], 0.005, brass);
        }
        for (let j = 0; j < 5; j++)
          ball(
            s * (0.22 + 0.032 * j),
            0.286 - 0.032 * j,
            0.019,
            0.014,
            0.014,
            0.012,
            cream,
          );
      });
      motions.push(
        (t) => (wing.rotation.y = s * (0.36 + 0.55 * Math.sin(t * 4.2))),
      );
    });
  } else if (type === 1) {
    piece(body, ({ put, ball, ring, face }) => {
      ball(0, 0.045, 0, 0.143, 0.285, 0.143, cream);
      put(new T.ConeGeometry(0.122, 0.196, 24), red, 0, 0.265, 0);
      ring(0, 0.17, 0, 0.125, 0.011, brass);
      for (let j = 0; j < 4; j++) {
        let a = (j * pi) / 2,
          pt = (r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
        face(pt(0.1, -0.02), pt(0.24, -0.3), pt(0.064, -0.19), red);
        ball(...pt(0.21, -0.27), 0.036, 0.082, 0.036, red);
      }
      ring(0, 0.055, 0.14, 0.062, 0.014, brass, 0);
      ball(0, 0.055, 0.14, 0.056, 0.056, 0.021, 0x48cbe8);
      put(new T.CylinderGeometry(0.064, 0.089, 0.078, 16), ink, 0, -0.212, 0);
    });
    const flame = piece(body, ({ ball }) =>
      ball(0, -0.086, 0, 0.062, 0.128, 0.062, 0xff9c22),
    );
    flame.position.y = -0.237;
    motions.push((t) => (flame.scale.y = 0.83 + 0.18 * Math.sin(17 * t)));
  } else if (type === 2) {
    const bell = piece(body, ({ put, ring, ball }) => {
      put(
        new T.SphereGeometry(0.265, 24, 16, 0, 2 * pi, 0, pi / 2),
        enamel,
        0,
        0.036,
        0,
      );
      ring(0, 0.035, 0, 0.26, 0.015, 0x395abc);
      for (let j = 0; j < 12; j++)
        ball(
          0.243 * Math.sin((j * pi) / 6),
          0.035,
          0.243 * Math.cos((j * pi) / 6),
          0.037,
          0.047,
          0.037,
          cream,
        );
    });
    motions.push((t) => {
      bell.scale.y = 1 + 0.12 * Math.sin(3 * t);
      bell.scale.x = bell.scale.z = 1 - 0.08 * Math.sin(3 * t);
    });
    for (let j = 0; j < 7; j++) {
      const arm = piece(body, ({ rod, ball }) => {
        let p = [0, 0, 0];
        for (let k = 1; k <= 9; k++) {
          const q = [
            0.037 * Math.sin(k * 0.86 + j),
            -k * (0.035 + 0.01 * Math.sin(j)),
            0.017 * Math.sin(k),
          ];
          rod(p, q, 0.009, k % 2 ? cream : enamel);
          p = q;
        }
        ball(...p, 0.022, 0.022, 0.022, enamel);
      });
      arm.position.set(
        0.155 * Math.sin(j * 0.898),
        0.03,
        0.155 * Math.cos(j * 0.898),
      );
      motions.push((t) => (arm.rotation.z = 0.23 * Math.sin(t * 2 + j)));
    }
  } else if (type === 4) {
    piece(body, ({ ball, ring }) => {
      ball(0, 0, 0, 0.205, 0.205, 0.205, enamel);
      for (let j = 0; j < 5; j++)
        ring(
          0,
          0,
          0,
          0.279 + j * 0.027,
          0.009,
          j % 2 ? 0xb5abff : trim,
          1.14,
          0.34,
        );
      for (let y of [-0.113, -0.07, 0.047, 0.076])
        ring(0, y, 0, Math.sqrt(0.205 ** 2 - y * y), 0.006, 0x7350a7);
    });
    const moon = piece(body, ({ ball }) =>
      ball(0.475, 0, 0, 0.061, 0.061, 0.061, cream),
    );
    motions.push((t) => {
      moon.rotation.y = t * 1.28;
      moon.position.y = 0.125 * Math.sin(t * 1.28);
    });
  } else {
    piece(body, ({ face }) => {
      for (let s of [-1, 1]) {
        const a = [0, 0.04, 0.13],
          b = [0.12 * s, -0.04, 0],
          c = [0, -0.13, 0],
          d = [0, 0.19, -0.38];
        face(a, b, c, cream);
        face(b, c, d, enamel);
        face(a, b, d, 0xffb9b8);
        face(a, [0.04 * s, 0.26, 0.24], b, cream);
        face([0.04 * s, 0.26, 0.24], [0, 0.18, 0.39], [0, 0.2, 0.2], red);
      }
    });
    pair((s) => {
      const wing = piece(body, ({ face }) => {
        const tip = [s * 0.465, 0.12, -0.15];
        face([0, 0, 0.13], [s * 0.2, 0.08, 0.088], tip, cream);
        face([0, 0, 0.13], tip, [0, 0, -0.2], enamel);
      });
      motions.push((t) => (wing.rotation.z = s * 0.48 * Math.sin(t * 2.6)));
    });
  }
  body.userData.tick = (t) => {
    t += phase;
    body.position.set(
      (arrival ? 0.88 : 1.03) * Math.cos(phase + 0.32 * Math.sin(t * 0.47)),
      0.23 * Math.sin(t * 1.2) - 0.21,
      0.92 * Math.sin(phase + 0.38 * Math.cos(t * 0.53)),
    );
    body.rotation.set(
      0.105 * Math.sin(t * 0.95),
      type === 3 ? t * 0.29 : 0.55 * Math.sin(t * 0.78),
      0.11 * Math.cos(t * 1.13),
    );
    for (const motion of motions) motion(t);
  };
  body.userData.tick(0);
  return body;
}
