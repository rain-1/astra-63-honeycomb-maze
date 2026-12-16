import { monument, plan } from "../web/monuments.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const game = new WebAssembly.Instance(
  new WebAssembly.Module(
    readFileSync(new URL("../web/mneme.wasm", import.meta.url)),
  ),
).exports;
const total = game.init(1847);
const counts = {},
  tested = new Set();
const directions = [
  [0, 0, -2],
  [2, 0, 0],
  [0, 0, 2],
  [-2, 0, 0],
  [0, 2, 0],
  [0, -2, 0],
];
for (let z of [1, -1])
  for (let y of [1, -1]) for (let x of [1, -1]) directions.push([x, y, z]);
// Flood from the centre in 25 cm steps, inside the wall and exhibit limits.
// An extra 6 cm beyond the player radius protects the gaps between samples.
function routes(model, exhibit, doors) {
  const solids = model.userData.colliders.map(([x, y, z, u, v, w, r]) => {
    u -= x;
    v -= y;
    w -= z;
    return [
      x,
      y,
      z,
      u,
      v,
      w,
      1 / Math.max(1e-8, u * u + v * v + w * w),
      (r + 0.205) ** 2,
    ];
  });
  const n = directions[exhibit],
    bound = exhibit < 6 ? 5.8 : 4.1;
  const seen = new Uint8Array(33 ** 3),
    queue = [[0, 0, 0]];
  for (let k = 0; k < queue.length; k++) {
    const [x, y, z] = queue[k];
    for (let d = 0; d < 6; d++) {
      const a = x + directions[d][0] / 2,
        b = y + directions[d][1] / 2,
        c = z + directions[d][2] / 2;
      const id = 17968 + a * 1089 + b * 33 + c;
      if (seen[id]) continue;
      seen[id] = 1;
      if (
        Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) > 14 ||
        Math.abs(a) + Math.abs(b) + Math.abs(c) > 22 ||
        a * n[0] + b * n[1] + c * n[2] > bound * 4
      )
        continue;
      let blocked = false;
      for (const [px, py, pz, u, v, w, inv, rr] of solids) {
        const dx = a * 0.25 - px,
          dy = b * 0.25 - py,
          dz = c * 0.25 - pz;
        const t = Math.max(0, Math.min(1, (dx * u + dy * v + dz * w) * inv));
        if ((dx - t * u) ** 2 + (dy - t * v) ** 2 + (dz - t * w) ** 2 < rr) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        seen[id] = 2;
        queue.push([a, b, c]);
      }
    }
  }
  for (let d = 0; d < 14; d++)
    if ((doors >> d) & 1) {
      const [x, y, z] = directions[d].map((v) => v * 7);
      assert.equal(
        seen[17968 + x * 1089 + y * 33 + z],
        2,
        "blocked exit " + d + " in " + model.userData.kind,
      );
    }
}
for (let i = 162; i < total; i++) {
  const design = plan(i, game.info);
  if (!design) continue;
  const model = monument(design);
  counts[design.kind] = (counts[design.kind] || 0) + 1;
  routes(model, game.info(i, 23), game.info(i, 3));
  if (!tested.has(design.kind)) {
    tested.add(design.kind);
    // Actual Wasm movement through each design's bore, in local orientation.
    const local = monument({ ...design, angle: 0 });
    game.jump(true);
    game.reset_solids(162);
    for (const s of local.userData.colliders) game.solid(162, ...s);
    for (let j = 0; j < 52; j++) game.walk(0, 0, -0.1);
    assert.ok(Math.abs(game.position(2) + 2.12) < 0.01, design.kind);
    if (design.kind === "wheel") {
      game.jump(true);
      for (let j = 0; j < 16; j++) game.walk(0.1, 0, 0);
      for (let j = 0; j < 40; j++) game.walk(0, 0, -0.1);
      assert.ok(game.position(2) > -0.2, "passed through solid rim");
    }
  }
}
assert.equal(tested.size, 6);
console.log("All landmark interiors and exit approaches passed", counts);

// Fly through the centres of both giant landmarks across cell boundaries.
for (const z of [1, 2]) {
  const ids = Array.from({ length: total - 162 }, (_, j) => j + 162).filter(
    (i) => game.info(i, 24) === z,
  );
  assert.equal(ids.length, 26);
  const center = ids.find((i) => game.info(i, 25) === 16383);
  const m = monument({
    kind: z === 1 ? "grove" : "forge",
    angle: 0,
    seed: game.info(center, 4),
  });
  for (const i of ids) {
    const delta = [0, 1, 2].map(
      (k) => 4 * (game.info(center, k) - game.info(i, k)),
    );
    for (const segment of m.userData.colliders)
      game.solid(i, ...segment.map((v, k) => (k === 6 ? v : v + delta[k % 3])));
  }
  game.visit(z);
  const crossed = new Set();
  for (let step = 0; step < 185; step++) crossed.add(game.walk(0, 0, -0.1));
  assert.equal(crossed.size, 3);
  assert.ok(crossed.has(center));
  assert.ok(Math.abs(game.position(2) + 24.2) < 0.01);
}
console.log("Both cavern flights passed");
