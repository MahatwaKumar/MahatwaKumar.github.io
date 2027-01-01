// The setting of each project page: its light, backdrop and moving effects. Nothing here is shared with the home page,
// and each one is drawn from what the project is about. Illustrations, not simulation results.
import * as THREE from 'three';
import { noise } from './shaders';
import type { Keep, Lamp } from './kit';

export type Kind = 'lid' | 'hbm' | 'battery' | 'arm' | 'exosuit';
export interface Look { axis: [number, number, number]; gap: number; turn: (k: number) => number; lamps: Lamp[]; room: string; rim: string; ember: string; lights: number; bloom: number; exposure: number; flow: [string, string]; sky: string }

export const looks: Record<Kind, Look> = {
  // Inside a copper channel: fins all round, heat below, cold coolant arriving in the middle
  lid: {
    axis: [0, -1, 0], gap: 9, turn: (k) => -0.35 + k * 1.3, room: '#0a0503', rim: '#7fd0ff', ember: '#ff6a20', lights: 1, bloom: 0.3, exposure: 1.05, flow: ['#3fb4ff', '#ff8a3a'],
    lamps: [['#fff1e0', 7, 8, 2.4, 1, 11, 4], ['#ffd2a8', 2.6, 7, 4.2, 1.5, 11, -4.2], ['#ffffff', 11, 0.5, 10, -9, 2, 6], ['#ffb27a', 4, 2.4, 7, 7, 3, 9], ['#ff7a2c', 6, 5, 2.4, 6, -8, 4], ['#ff9a50', 3, 1, 10, -10, 0, -5], ['#8fd4ff', 5, 0.5, 9, 11, 2, -4]],
    sky: /* glsl */ `
      float az = atan(d.x, d.z) * 22.0, f = abs(fract(az) - 0.5) * 2.0;
      float fin = smoothstep(0.35, 0.5, f) * (1.0 - smoothstep(0.86, 1.0, f) * 0.6);
      float sheen = pow(0.5 + 0.5 * sin(az * 0.28 + uTime * 0.12), 6.0);
      vec3 heat = mix(vec3(0.02, 0.05, 0.085), vec3(0.34, 0.085, 0.015), smoothstep(0.55, -0.75, d.y));
      c = heat * (0.16 + 0.3 * fin * (0.35 + sheen)) * smoothstep(1.0, 0.1, abs(d.y));`,
  },
  // Rising through the floors of a memory stack
  hbm: {
    axis: [0, 1, 0], gap: 9, turn: (k) => -0.35 - k * 0.72, room: '#05040c', rim: '#8a6bff', ember: '#ff3d6e', lights: 1, bloom: 0.36, exposure: 1.05, flow: ['#7a5cff', '#ff4f5e'],
    lamps: [['#f2ecff', 6, 8, 2.4, 1, 11, 4], ['#ffffff', 10, 0.5, 10, -9, 2, 6], ['#7a5cff', 7, 2, 9, -10, 0, -3], ['#ff3d6e', 6, 3, 4, 9, -4, 5], ['#c9b8ff', 3, 7, 4, 0, 11, -5], ['#ffb0c0', 2.4, 3, 7, 7, 3, 9]],
    sky: /* glsl */ `
      vec2 g = vec2(atan(d.x, d.z) * 9.0, d.y * 14.0), q = abs(fract(g) - 0.5);
      float cell = hash(vec3(floor(g), 3.0)), on = step(0.8, cell) * (0.4 + 0.6 * step(0.5, fract(cell * 31.0 + uTime * 0.13)));
      c = mix(vec3(0.012, 0.008, 0.035), vec3(0.03, 0.005, 0.022), smoothstep(-0.6, 0.7, d.y)) + vec3(0.07, 0.04, 0.19) * on * step(max(q.x, q.y), 0.36) * 0.14;`,
  },
  // Under water, gliding along a channel full of pins
  battery: {
    axis: [1, 0, 0], gap: 11, turn: (k) => 0.12 + 0.34 * Math.sin(k * 1.9 - 1.1), room: '#03100f', rim: '#5ff0e0', ember: '#ff8648', lights: 0.8, bloom: 0.16, exposure: 1.08, flow: ['#9ff4ea', '#9ff4ea'],
    lamps: [['#eafffb', 8, 9, 5, 0, 11, 2], ['#d4fff8', 3.5, 6, 6, 2, 9, -7], ['#ffffff', 8, 0.5, 10, -9, 2, 6], ['#4fe0d0', 4, 2, 10, -11, 0, -3], ['#3aa8c8', 3, 2, 9, 11, 0, -4], ['#ffc8a0', 2.4, 3, 6, 7, 3, 9]],
    sky: /* glsl */ `
      float up = smoothstep(-0.35, 0.95, d.y), ray = atan(d.x, d.z + 0.6) * 7.0;
      float shaft = pow(0.5 + 0.5 * sin(ray + sin(ray * 2.3 + uTime * 0.17) + uTime * 0.11), 3.0);
      c = mix(vec3(0.001, 0.012, 0.018), vec3(0.012, 0.12, 0.125), up * up) + vec3(0.05, 0.2, 0.19) * shaft * smoothstep(-0.25, 0.8, d.y) * 0.32;`,
  },
  // A robot test cell: grey room, soft boxes, measured floor
  arm: {
    axis: [0, 0, 0], gap: 0, turn: (k) => k, room: '#0b0c0e', rim: '#dfe9f5', ember: '#ffb648', lights: 1, bloom: 0.07, exposure: 1.3, flow: ['#ffffff', '#ffffff'],
    lamps: [['#ffffff', 7, 9, 5, 0, 11, 3], ['#ffffff', 5, 4, 9, -10, 2, 4], ['#eef3fa', 3, 4, 9, 10, 2, 4], ['#ffffff', 9, 0.6, 9, 9, 2, -6], ['#ffcf80', 3, 6, 1.4, 2, -8, 6], ['#dfe8f2', 2.4, 9, 3, 0, 5, -11]],
    sky: /* glsl */ `
      float wall = smoothstep(-0.05, 0.16, d.y) * smoothstep(0.95, 0.05, d.y);
      c = vec3(0.008, 0.009, 0.011) + vec3(0.05, 0.055, 0.063) * wall * (0.55 + 0.45 * smoothstep(-0.6, 0.9, d.x));`,
  },
  // Listening for three taps: signal traces all the way round
  exosuit: {
    axis: [0, 0, 0], gap: 0, turn: (k) => k, room: '#0a0509', rim: '#8dffc8', ember: '#ff7f9c', lights: 1, bloom: 0.26, exposure: 1.3, flow: ['#8dffc8', '#ff7f9c'],
    lamps: [['#fff4f6', 6.5, 8, 3, 1, 11, 4], ['#ffffff', 9, 0.5, 10, -9, 2, 6], ['#8dffc8', 4, 1.4, 11, -11, 0, -3], ['#ff7f9c', 4.5, 2, 9, 11, 0, -3], ['#ffe0d8', 3, 3, 7, 7, 3, 9], ['#ffffff', 2, 8, 3, 0, 10, -6]],
    sky: /* glsl */ `c = mix(vec3(0.016, 0.004, 0.013), vec3(0.006, 0.014, 0.02), 0.5 + 0.5 * d.y) + vec3(0.05, 0.012, 0.03) * exp(-abs(d.y) * 4.0);`,
  },
};

export const skyShader = (k: Kind) => /* glsl */ `uniform float uTime; varying vec3 vDir; ${noise} void main() { vec3 d = normalize(vDir), c = vec3(0.0); ${looks[k].sky} gl_FragColor = vec4(c, 1.0); }`;

interface View { at: THREE.Vector3; t: number; dt: number; p: number; vel: number }
export interface Place { scene: THREE.Scene; lite: boolean; keep: Keep; time: { value: number }; r: () => number; end: number; floor: number; points: THREE.Vector3[]; orange: THREE.Material }
const hex = (c: string) => new THREE.Color(c);

// Many copies of one small shape, moved on the graphics card
function swarm({ scene, keep, time, r }: Place, n: number, shape: THREE.BufferGeometry, body: string, paint: string, uniforms: Record<string, THREE.IUniform> = {}) {
  const g = keep(new THREE.InstancedBufferGeometry()), s = new Float32Array(n * 4).map(() => r());
  g.index = shape.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, shape.attributes[k]);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const u = { uTime: time, uAt: { value: new THREE.Vector3() }, ...uniforms };
  const m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aS; ${Object.keys(uniforms).map((k) => `uniform vec3 ${k};`).join(' ')} uniform float uTime; uniform vec3 uAt; varying vec3 vC; varying float vA; varying vec2 vUv; varying float vE; ${noise}
      void main() { vUv = uv; vA = 1.0; vC = vec3(1.0); vE = 0.0; vec3 p = position, o = vec3(0.0); ${body}
        vec4 mv = viewMatrix * vec4(o + p, 1.0); vE = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        vA *= smoothstep(2.5, 6.0, -mv.z) * smoothstep(30.0, 14.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vA; varying vec2 vUv; varying float vE; void main() { float a = vA; ${paint} if (a < 0.004) discard; gl_FragColor = vec4(vC * a, 1.0); }`,
  })));
  m.frustumCulled = false; scene.add(m);
  return (v: THREE.Vector3) => u.uAt.value.copy(v);
}
// A flat sheet with its own pattern; p is the position on it
function sheet({ scene, keep, time }: Place, w: number, d: number, y: number, code: string, uniforms: Record<string, THREE.IUniform> = {}) {
  const u = { uTime: time, ...uniforms }, m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, d)), keep(new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; varying float vZ; void main() { vP = position.xy; vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${Object.keys(uniforms).map((k) => `uniform float ${k};`).join(' ')} uniform float uTime; varying vec2 vP; varying float vZ; ${noise}
      float line(float x, float w) { float e = fwidth(x); return (1.0 - smoothstep(w, w + e * 1.5, abs(fract(x - 0.5) - 0.5))) * min(1.0, 0.35 / max(e, 0.0001)); }
      void main() { vec2 p = vP; vec3 c = vec3(0.0); ${code} gl_FragColor = vec4(c, 1.0); }`,
  })));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.frustumCulled = false; scene.add(m); return m;
}

const settings: Record<Kind, (w: Place) => (v: View) => void> = {
  lid(w) {
    // Coolant enters in the middle and splits both ways, one lane per channel, warming up as it goes
    const go = swarm(w, w.lite ? 500 : 1500, new THREE.BoxGeometry(1, 0.016, 0.016), `
      float side = aS.x < 0.5 ? -1.0 : 1.0, u = fract(aS.y + uTime * (0.05 + 0.05 * aS.z)), lane = (floor(aS.w * 40.0) - 19.5) * 0.5;
      float y = uAt.y + mod(aS.x * 97.0 + aS.z * 13.0 - uAt.y, 14.0) - 7.0;
      p.x *= 0.35 + 1.1 * u; o = vec3(side * (0.4 + u * 13.0), y, lane);
      vC = mix(vec3(0.12, 0.55, 1.0), vec3(1.0, 0.36, 0.07), smoothstep(0.1, 0.75, u)) * 1.5;
      vA = smoothstep(0.0, 0.1, u) * smoothstep(1.0, 0.75, u) * smoothstep(3.0, 4.2, length(o.xz)) * (0.3 + 0.7 * aS.z);`, '');
    // Heat rising off the processor
    const up = swarm(w, w.lite ? 30 : 70, new THREE.PlaneGeometry(1, 1), `
      float u = fract(aS.x + uTime * 0.06 * (0.6 + aS.y)), a = aS.z * 6.283; vec3 q = vec3(cos(a) * (3.2 + aS.w * 3.0), uAt.y - 6.0 + u * 11.0, sin(a) * (3.2 + aS.w * 3.0));
      q.x += 0.5 * sin(u * 9.0 + aS.w * 20.0); vec3 rx = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); p = rx * position.x * 0.9 + vec3(0.0, position.y * 4.5, 0.0); o = q;
      vC = vec3(1.0, 0.3, 0.06); vA = sin(u * 3.1416) * 0.1;`, 'vec2 q = (vUv - 0.5) * 2.0; a *= pow(max(0.0, 1.0 - dot(q, q)), 2.0);');
    return ({ at }) => { go(at); up(at); };
  },
  hbm(w) {
    // Bits climbing the vias, and circuit floors the camera rises through
    const go = swarm(w, w.lite ? 420 : 1300, new THREE.BoxGeometry(1, 1, 1), `
      vec2 cell = floor((aS.xz - 0.5) * 26.0) * 0.7; float beat = uTime * (0.35 + 0.5 * aS.y) + aS.w * 50.0, k = floor(beat), f = smoothstep(0.0, 0.45, fract(beat));
      float y = uAt.y + mod((k + f) * 0.9 + aS.w * 37.0 - uAt.y, 16.0) - 8.0, run = f * (1.0 - f) * 4.0;
      p *= vec3(0.045, 0.045 + run * 0.5, 0.045); o = vec3(cell.x, y, cell.y);
      vC = mix(vec3(0.34, 0.2, 1.0), vec3(1.0, 0.13, 0.3), step(0.72, aS.y)) * (0.9 + run * 1.6); vA = smoothstep(3.0, 3.8, length(cell)) * smoothstep(5.0, 9.0, distance(o, cameraPosition));`, '');
    const floors = Array.from({ length: w.points.length + 1 }, (_, k) => sheet(w, 34, 34, (k - 0.5) * 9, `
      float r = length(p); if (r < 2.2 || r > 16.5) discard; vec2 b = floor(p / 2.4); vec2 q = hash(vec3(b, ${k}.0)) > 0.5 ? p : p.yx;
      float lane = floor(q.y * 5.0), seg = floor(q.x * 0.55 + hash(vec3(lane, ${k}.0, 1.0)) * 9.0), on = step(0.42, hash(vec3(seg, lane, ${k}.0)));
      float l = line(q.y * 5.0 + 0.5, 0.05) * on, run = pow(fract(q.x * 0.16 * (hash(vec3(lane)) > 0.5 ? 1.0 : -1.0) - uTime * 0.25 + hash(vec3(lane, 2.0, 5.0))), 14.0);
      vec2 pad = abs(fract(p * 0.833) - 0.5); float via = smoothstep(0.1, 0.07, length(pad)) - smoothstep(0.06, 0.03, length(pad));
      c = (vec3(0.16, 0.09, 0.55) * l + vec3(1.0, 0.16, 0.36) * l * run * 2.2 + vec3(0.5, 0.3, 0.9) * via * 0.35) * smoothstep(2.2, 3.4, r) * smoothstep(16.0, 6.0, r) * smoothstep(1.5, 5.0, vZ);`));
    return ({ at }) => { go(at); floors.forEach((f) => { f.visible = Math.abs(f.position.y - at.y) < 9.5; }); };
  },
  battery(w) {
    // One long channel under the parts: staggered pins, water bending round them, light from the surface
    const F = -4.1, D = 1.3, o = new THREE.Object3D(), nx = 34, nz = 13, pins = new THREE.InstancedMesh(w.keep(new THREE.CylinderGeometry(0.27, 0.27, 0.95, w.lite ? 12 : 20)), w.orange, nx * nz);
    pins.frustumCulled = false; w.scene.add(pins);
    const swim = `float row = floor(x / ${D}); float w0 = x / ${D} * 3.14159;`;
    const go = swarm(w, w.lite ? 420 : 1200, new THREE.BoxGeometry(1, 0.014, 0.014, 6), `
      float x = uAt.x + mod(aS.x * 50.0 + uTime * (1.1 + aS.y) - uAt.x, 34.0) - 17.0 + position.x * 1.5, lane = (floor(aS.z * 13.0) - 6.5) * ${D}; ${swim}
      p.x = 0.0; o = vec3(x, ${F} + 0.15 + aS.w * 0.75, lane + ${D / 2} + 0.34 * sin(w0) + (aS.y - 0.5) * 0.22);
      vC = vec3(0.35, 1.0, 0.92); vA = (0.25 + 0.5 * aS.y) * (1.0 - abs(position.x) * 1.9) * smoothstep(17.0, 11.0, abs(x - uAt.x));`, '');
    const air = swarm(w, w.lite ? 50 : 130, new THREE.SphereGeometry(1, w.lite ? 10 : 16, w.lite ? 8 : 12), `
      float u = fract(aS.x + uTime * (0.03 + 0.05 * aS.y)), x = uAt.x + mod(aS.z * 60.0 - uAt.x, 26.0) - 13.0; p *= 0.025 + 0.13 * pow(aS.w, 5.0) * (0.6 + 0.6 * u);
      o = vec3(x + 0.18 * sin(u * 30.0 + aS.w * 20.0), ${F} + u * 12.0, (fract(aS.w * 17.0) - 0.5) * 15.0); o.z += sign(o.z) * 2.2; vC = vec3(0.55, 1.0, 0.95); vA = smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.8, u);`, 'a *= 0.06 + 1.1 * pow(vE, 3.0);');
    const at0 = { value: 0 };
    const bed = sheet(w, 60, 24, F - 0.46, `
      vec2 q = mod((p + vec2(uAt, 0.0)) * 0.85, 6.28318) - 250.0, i = q; float s = 1.0; for (int n = 0; n < 4; n++) { float t = uTime * 0.5 * (1.0 - 3.5 / float(n + 1)); i = q + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x)); s += 1.0 / length(vec2(q.x / (sin(i.x + t) / 0.005), q.y / (cos(i.y + t) / 0.005))); }
      s = pow(abs(1.17 - pow(s / 4.0, 1.4)), 8.0); c = vec3(0.004, 0.035, 0.038) + vec3(0.16, 0.66, 0.6) * min(s, 1.4) * 0.42; c *= smoothstep(20.0, 5.0, length(p));`, { uAt: at0 });
    return ({ at }) => {
      const first = Math.floor(at.x / D) - nx / 2; let n = 0;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = first + i; o.position.set(c * D, F, (j - 6 + (((c % 2) + 2) % 2 ? 0.5 : 0)) * D); o.updateMatrix(); pins.setMatrixAt(n++, o.matrix); }
      pins.instanceMatrix.needsUpdate = true; go(at); air(at); bed.position.x = at0.value = at.x;
    };
  },
  arm(w) {
    // Measured floor with a degree dial round the base
    sheet(w, 90, 90, w.floor, `
      float r = length(p), a = atan(p.y, p.x) / 6.28318, fade = smoothstep(42.0, 8.0, r);
      c = vec3(0.3, 0.33, 0.37) * (line(p.x, 0.012) + line(p.y, 0.012)) * 0.13 * fade + vec3(0.6, 0.66, 0.74) * (line(p.x / 5.0, 0.005) + line(p.y / 5.0, 0.005)) * 0.2 * fade;
      float big = line(a * 36.0, 0.03), small = line(a * 180.0, 0.07), ring = 1.0 - smoothstep(0.0, 0.05, abs(r - 6.2)), sweep = pow(fract(a - uTime * 0.04), 10.0);
      c += vec3(1.0, 0.66, 0.2) * (ring * 0.8 + step(6.2, r) * (small * step(r, 6.55) + big * step(r, 7.0)) * 0.55 + step(3.6, r) * step(r, 6.2) * sweep * 0.16);
      c += vec3(0.5, 0.55, 0.62) * exp(-r * 0.24) * 0.09;`);
    // Reach arcs, a motion path with waypoints, and a marker that runs along it. Illustrative, not test data
    const lines = (pts: THREE.Vector3[], c: string, k: number, dash = 0) => {
      const g = w.keep(new THREE.BufferGeometry().setFromPoints(pts)), m = w.keep(dash ? new THREE.LineDashedMaterial({ color: hex(c), dashSize: dash, gapSize: dash * 0.8 }) : new THREE.LineBasicMaterial({ color: hex(c) })); m.transparent = true; m.opacity = k; m.depthWrite = false;
      const l = new THREE.Line(g, m); if (dash) l.computeLineDistances(); l.frustumCulled = false; w.scene.add(l); return m;
    };
    const R = 11.5, base = w.floor + 2.5, arc = (f: (x: number) => [number, number, number]) => Array.from({ length: 121 }, (_, i) => new THREE.Vector3(...f(i / 120)));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI; lines(arc((x) => [Math.cos(x * Math.PI) * Math.cos(a) * R, base + Math.sin(x * Math.PI) * R, Math.cos(x * Math.PI) * Math.sin(a) * R]), '#b9c6d6', 0.2, 0.22); }
    for (const e of [0, 0.5, 0.95]) lines(arc((x) => [Math.cos(x * 6.2832) * Math.cos(e) * R, base + Math.sin(e) * R, Math.sin(x * 6.2832) * Math.cos(e) * R]), '#b9c6d6', 0.26);
    const way = new THREE.CatmullRomCurve3([[-7, 3.5, 5], [-3.5, 8, 6.5], [2.5, 9.6, 5.5], [7, 6.5, 3], [8, 2.2, -2], [4.5, 1.2, -6], [-3, 5.6, -7], [-8, 7, -2]].map(([x, y, z]) => new THREE.Vector3(x, w.floor + y + 1, z)), true);
    lines(way.getPoints(320), '#ffb648', 0.75, 0.16);
    const mark = (s: number, c: string) => { const m = new THREE.Mesh(w.keep(new THREE.OctahedronGeometry(s)), w.keep(new THREE.MeshBasicMaterial({ color: hex(c) }))); w.scene.add(m); return m; };
    for (let k = 0; k < 8; k++) mark(0.13, '#ffb648').position.copy(way.getPointAt(k / 8));
    const run = mark(0.2, '#ffffff');
    // A protractor opens round whichever joint is being read about
    const dials = w.points.map((p, k) => { if (!k || k === w.points.length - 1) return null; const m = sheet(w, 9, 9, 0, `float r = length(p), a = atan(p.y, p.x) / 6.28318; c = vec3(1.0, 0.7, 0.28) * ((1.0 - smoothstep(0.0, 0.035, abs(r - 3.4))) * 0.9 + step(3.4, r) * step(r, 3.62) * line(a * 90.0, 0.06) * 0.6 + step(3.4, r) * step(r, 3.95) * line(a * 12.0, 0.014)) * uOn; c *= step(fract(a + 0.25), uOn);`, { uOn: { value: 0 } }); m.position.copy(p); return m; });
    return ({ t, p }) => { way.getPointAt((t * 0.035) % 1, run.position); run.rotation.y = t; dials.forEach((m, k) => { if (!m) return; const on = k === 2 ? 0 : Math.max(0, 1 - Math.abs(p - k) * 1.8); m.visible = on > 0.01; (m.material as THREE.ShaderMaterial).uniforms.uOn.value = on; }); };
  },
  exosuit(w) {
    // Signal traces wrapped round the brace. Every few seconds three taps run through them
    const rows = w.lite ? 26 : 46, n = w.lite ? 260 : 520, a = new Float32Array(rows * (n - 1) * 2 * 3); let q = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n - 1; i++) for (const e of [i, i + 1]) a.set([(e / (n - 1)) * 6.28318, j / (rows - 1), (j * 7.31) % 1], q++ * 3);
    const g = w.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const wave = new THREE.LineSegments(g, w.keep(new THREE.ShaderMaterial({
      uniforms: { uTime: w.time, uY: { value: w.floor } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime, uY; varying vec3 vC; ${noise}
        float tap(float x) { return exp(-x * x * 9000.0) - 0.4 * exp(-(x - 0.016) * (x - 0.016) * 7000.0); }
        void main() { float a = position.x, v = position.y, R = 15.0 + 3.0 * sin(v * 3.1416); float u = fract(a / 6.28318 * 2.0 - uTime * 0.07 + v * 0.12);
          float s = tap(u - 0.42) + tap(u - 0.5) + tap(u - 0.58), calm = (vnoise(vec3(a * 9.0, position.z * 40.0, uTime * 0.5)) - 0.5) * 0.5 + (vnoise(vec3(a * 34.0, position.z * 90.0, uTime)) - 0.5) * 0.16;
          float mid = exp(-pow((v - 0.55) * 3.0, 2.0)); float y = uY + v * 19.0 - 1.5 + calm + s * (0.5 + 2.1 * mid);
          vC = mix(vec3(0.1, 0.42, 0.3), vec3(0.5, 0.12, 0.22), v) * (0.22 + 0.4 * mid) + vec3(0.55, 1.0, 0.8) * abs(s) * 1.3;
          gl_Position = projectionMatrix * viewMatrix * vec4(sin(a) * R, y, cos(a) * R, 1.0); }`,
      fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }',
    })));
    wave.frustumCulled = false; w.scene.add(wave);
    // The ear pod sends rings out in threes, and the command travels down to the drive
    const pod = w.points[1], drive = w.points[3] ?? pod, ring = { value: pod.clone() };
    swarm(w, 3, new THREE.PlaneGeometry(1, 1), `
      float id = float(gl_InstanceID), u = clamp((mod(uTime, 4.2) - id * 0.34) / 2.4, 0.0, 1.0); vec3 rx = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), ry = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      p = (rx * position.x + ry * position.y) * (0.4 + 11.0 * u); o = uPod; vC = vec3(0.5, 1.0, 0.78); vA = (1.0 - u) * (1.0 - u) * step(0.001, u) * 0.9;`, 'float d = length(vUv - 0.5) * 2.0; a *= smoothstep(0.93, 0.975, d) * smoothstep(1.0, 0.98, d) + 0.05 * smoothstep(0.5, 1.0, d) * step(d, 0.98);', { uPod: ring });
    swarm(w, w.lite ? 24 : 42, new THREE.SphereGeometry(0.05, 8, 6), `
      float u = fract(floor(aS.x * 3.0) * 0.07 + aS.y * 0.05 + uTime * 0.16); vec3 m = mix(uPod, uTo, 0.5) + vec3(2.6, 0.8, 2.6); o = mix(mix(uPod, m, u), mix(m, uTo, u), u) + (aS.xyz - 0.5) * 0.16;
      vC = mix(vec3(0.5, 1.0, 0.78), vec3(1.0, 0.45, 0.58), u) * 1.6; vA = sin(u * 3.1416);`, '', { uPod: ring, uTo: { value: drive.clone() } });
    return () => {};
  },
};
export const setting = (k: Kind, w: Place) => settings[k](w);
