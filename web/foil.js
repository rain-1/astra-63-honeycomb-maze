import * as T from "./three.module.min.js";

// Adapted from Dmitry Kurash's holospot (MIT, see HOLOSPOT-LICENSE),
// revision 7ca9873f7834c4952df628fb26b85c78d9639c1d.
// engine/spectral/cmf.ts — Wyman, Sloan & Shirley's CIE 1931 lobe fit.
const X = [
  [0.362, 442, 0.0624, 0.0374],
  [1.056, 599.8, 0.0264, 0.0323],
  [-0.065, 501.1, 0.049, 0.0382],
];
const Y = [
  [0.821, 568.8, 0.0213, 0.0247],
  [0.286, 530.9, 0.0613, 0.0322],
];
const Z = [
  [1.217, 437, 0.0845, 0.0278],
  [0.681, 459, 0.0385, 0.0725],
];
function lobeSum(l, lobes) {
  let s = 0;
  for (const [a, b, g, d] of lobes) {
    const t = (l - b) * (l < b ? g : d);
    s += a * Math.exp(-0.5 * t * t);
  }
  return s;
}
// The eight-term Bessel series and thin-phase order efficiency from
// engine/shaders/lib/grating.glsl, precomputed for a single lacquer film.
function efficiency(m, lambda, cosSum) {
  const h = 0.5 * Math.min((Math.PI * 1.48 * 115 * cosSum) / lambda, 5.5);
  let term = 1,
    j = 0;
  for (let i = 1; i < m; i++) term *= h / i;
  for (let k = 0; k < 8; k++) {
    j += (term * h) / (k + m);
    term *= (-h * h) / ((k + 1) * (k + m));
  }
  return j * j;
}
// q = (light + view) projected onto the grating. Integrate a soft white
// source once, then use a single bilinear lookup per light in both eyes.
function buildSpectrum() {
  const w = 384,
    h = 32,
    bytes = new Uint8Array(w * h * 4);
  const samples = [];
  for (let l = 380; l <= 760; l += 4) {
    const x = lobeSum(l, X),
      y = lobeSum(l, Y),
      z = lobeSum(l, Z);
    samples.push([
      l,
      3.2406 * x - 1.5372 * y - 0.4986 * z,
      -0.9689 * x + 1.8758 * y + 0.0415 * z,
      0.0557 * x - 0.204 * y + 1.057 * z,
    ]);
  }
  for (let j = 0; j < h; j++) {
    const sum = new Float32Array(w * 3);
    for (const [l, r, g, b] of samples)
      for (let m = 1; m <= 3; m++) {
        const power = efficiency(m, l, (2 * (j + 0.5)) / h),
          center = (m * l) / 1080;
        const width = 0.047 + 0.009 * m;
        const lo = Math.max(0, Math.floor(((center - 3 * width) * w) / 2)),
          hi = Math.min(w, Math.ceil(((center + 3 * width) * w) / 2));
        for (let i = lo; i < hi; i++) {
          const q = (2 * (i + 0.5)) / w,
            energy = power * Math.exp(-0.5 * ((q - center) / width) ** 2);
          sum[3 * i] += energy * r;
          sum[3 * i + 1] += energy * g;
          sum[3 * i + 2] += energy * b;
        }
      }
    for (let i = 0; i < w; i++) {
      for (let k = 0; k < 3; k++)
        bytes[4 * (j * w + i) + k] = Math.round(
          255 * (1 - Math.exp(-0.115 * Math.max(0, sum[3 * i + k]))),
        );
      bytes[4 * (j * w + i) + 3] = 255;
    }
  }
  const table = new T.DataTexture(bytes, w, h);
  table.magFilter = table.minFilter = T.LinearFilter;
  table.needsUpdate = true;
  return table;
}
export const optics = {
  spectrum: { value: buildSpectrum() },
  effects: { value: 1 },
  seconds: { value: 0 },
};
export const foilGLSL = `
uniform sampler2D spectrum;
uniform float effects,seconds;
vec3 disperse(vec3 N,vec3 V,vec3 G,vec3 L){
  vec3 H=L+V;
  float along=dot(H,cross(N,G));
  float lightCos=max(dot(N,L),0.);
  vec2 coord=vec2(abs(dot(H,G)),dot(N,V)+lightCos)*.5;
  return texture2D(spectrum,coord).rgb*(.23+.77*lightCos)/(1.+2.4*along*along);
}
vec3 foil(vec3 N,vec3 V,vec3 direction){
  if(dot(N,V)<0.)N=-N;
  vec3 G=direction-N*dot(N,direction);
  G*=inversesqrt(max(.000001,dot(G,G)));
  return disperse(N,V,G,normalize(vec3(.63,.64,.74)))+
       .82*disperse(N,V,G,normalize(vec3(-.95,.32,-.52)))+
       .62*disperse(N,V,G,normalize(vec3(.24,-.91,.43)));
}
`;
