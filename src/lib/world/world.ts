// The home page world: one tall exploded chip package, seen by a camera that travels down it.
// It is an illustration. The parts in front of the glass panels follow each project:
// real CAD for the arm and the exosuit, simplified models for the three cooling projects.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as sh from './shaders';
import { random, dieTextures, boardTextures, brushedTexture } from './textures';

export interface PanelSource { kind: 'lid' | 'hbm' | 'battery' | 'model'; image: string; model?: string }
export interface WorldOptions { lite: boolean; panels: PanelSource[] }

const { lerp, clamp, damp } = THREE.MathUtils;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Where things are, from top to bottom
const MODULE = 2.9, MODULES = 15, FIRST = 2; // FIRST = chapter of the first project
const panelY = (i: number) => -11.5 - i * 4.4;
const panelA = (i: number) => 0.9 + i * 1.5;
const WATER = -41.6;
const bendX = (y: number) => 0.4 * Math.sin(y * 0.42) * smooth(0, -5, y);
const bendZ = (y: number) => 0.4 * Math.sin(y * 0.33 + 1) * smooth(0, -5, y);

interface Shot { a: number; r: number; y: number; look: number; side: number; A: string; B: string }
const shots = (n: number): Shot[] => [
  { a: -0.55, r: 8.6, y: 3.9, look: -0.75, side: 0.2, A: '#0c5a6b', B: '#3c1d72' },
  { a: 0.35, r: 6.6, y: -3.3, look: -5.4, side: 0.21, A: '#0d6a78', B: '#15306b' },
  ...Array.from({ length: n }, (_, i): Shot => ({ a: panelA(i), r: 10.2, y: panelY(i) + 0.55, look: panelY(i), side: 0.17, A: ['#0b5c78', '#7a2a12', '#0a6b5c', '#234a9a', '#5a2390'][i % 5], B: ['#5a2390', '#4c1a7a', '#1c3f8c', '#7a2c4f', '#0b6a78'][i % 5] })),
  { a: panelA(n) + 0.3, r: 5.4, y: -33.1, look: -34.1, side: 0.2, A: '#7a3312', B: '#4a1d6e' },
  { a: panelA(n) + 1.5, r: 8.6, y: -36.5, look: -39.8, side: 0.19, A: '#8a3a10', B: '#0b5b6b' },
];

export async function createWorld(canvas: HTMLCanvasElement, { lite, panels }: WorldOptions) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  if (info && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) { renderer.dispose(); throw new Error('No graphics hardware'); }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 90);
  const r = random(11);
  const time = { value: 0 }, scan = { value: 3 };
  let dead = false;
  const junk: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { junk.push(x); return x; };

  // Studio: black room with coloured strip lights, which is what the metal and glass reflect
  {
    const room = new THREE.Scene();
    const lamp = (c: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: '#05080d', side: THREE.BackSide })));
    // Seen from the camera: +z is behind it, -x is left
    lamp('#fff3e6', 6, 8, 2.4, 1, 11, 4);
    lamp('#e8f4ff', 1.5, 9, 1.6, -1, 6.4, -9);
    lamp('#fff6ec', 2.4, 7, 4.2, 1.5, 11, -4.2);
    lamp('#ffffff', 12, 0.5, 10, -9, 2, 6);
    lamp('#ffe2c4', 3.2, 2.4, 7, 7, 3, 9);
    lamp('#ffeede', 1.6, 8, 4, -4, 2, 12);
    lamp('#27d3e6', 6, 1.1, 12, -11, 0, -3);
    lamp('#27a0ff', 4, 0.6, 9, -8, -2, -9);
    lamp('#8a5cff', 4, 0.6, 9, 11, -3, -5);
    lamp('#ff6a24', 7, 3, 2.4, 8, -7, 6);
    lamp('#ffffff', 11, 0.35, 8, 11, 4, 2);
    lamp('#3d7bff', 3, 8, 1.2, 0, -10, -5);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = keep(pm.fromScene(room, 0.012)).texture;
    pm.dispose();
    room.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
  }
  const key = new THREE.DirectionalLight('#fff0dd', 0.9);
  const rim = new THREE.PointLight('#30d5ff', 9, 16, 1.6), ember = new THREE.PointLight('#ff7a30', 8, 13, 1.6);
  scene.add(key, key.target, rim, ember);

  // Materials
  const texSize = lite ? 512 : 1024;
  const die = dieTextures(texSize * (lite ? 1 : 2)), memory = dieTextures(texSize, 31), board = boardTextures(texSize * (lite ? 1 : 2)), brushed = brushedTexture(texSize);
  [die.map, die.glow, memory.map, memory.glow, board.map, board.orm, brushed].forEach(keep);
  const phys = (o: THREE.MeshPhysicalMaterialParameters) => keep(new THREE.MeshPhysicalMaterial(o));
  // Stack materials appear behind a bright line that sweeps down (the opening)
  const swept = <T extends THREE.Material>(m: T) => {
    m.onBeforeCompile = (p) => {
      p.uniforms.uScan = scan;
      p.vertexShader = 'varying float vWy;\n' + p.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vWy = (modelMatrix * wq).y;`);
      p.fragmentShader = 'varying float vWy; uniform float uScan;\n' + p.fragmentShader
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (vWy < uScan) discard;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(0.15, 0.7, 1.1) * 1.5 * exp(-(vWy - uScan) * 16.0) + vec3(0.9, 0.35, 0.1) * 0.25 * exp(-(vWy - uScan) * 2.0);');
    };
    m.customProgramCacheKey = () => 'swept';
    return m;
  };
  const copper = phys({ color: '#e08a5c', metalness: 1, roughness: 0.42, roughnessMap: brushed, envMapIntensity: 1.1 });
  const polished = phys({ color: '#f0a277', metalness: 1, roughness: 0.16, roughnessMap: brushed, clearcoat: 0.4, clearcoatRoughness: 0.1 });
  const gold = phys({ color: '#ffc76e', metalness: 1, roughness: 0.22 });
  const silicon = phys({ map: die.map, emissiveMap: die.glow, emissive: '#ffffff', emissiveIntensity: 1.6, metalness: 0.85, roughness: 0.2, iridescence: 1, iridescenceIOR: 2.1, iridescenceThicknessRange: [180, 620], clearcoat: 1, clearcoatRoughness: 0.04 });
  const dram = phys({ map: memory.map, emissiveMap: memory.glow, emissive: '#7fe9ff', emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.2, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [250, 700] });
  const carrier = phys({ color: '#171c2b', metalness: 0.9, roughness: 0.16, iridescence: 0.8, iridescenceIOR: 2, iridescenceThicknessRange: [200, 500] });
  const pcb = phys({ map: board.map, metalnessMap: board.orm, roughnessMap: board.orm, metalness: 1, roughness: 1, clearcoat: 0.7, clearcoatRoughness: 0.12 });
  const glass = phys(lite
    ? { color: '#9fe8ff', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.22, iridescence: 1, iridescenceIOR: 1.6, depthWrite: false }
    : { color: '#e4fbff', metalness: 0, roughness: 0.06, transmission: 1, thickness: 0.35, ior: 1.46, dispersion: 2, iridescence: 0.9, iridescenceIOR: 1.5, iridescenceThicknessRange: [150, 600], attenuationColor: '#5fd8ee', attenuationDistance: 1.6 });

  [copper, polished, gold, silicon, dram, carrier, pcb, glass].forEach(swept);

  // One package, layer by layer. Each entry is drawn once per package, all packages in one go.
  const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, bevel = 0.012): THREE.BufferGeometry => { const g = new RoundedBoxGeometry(w, h, d, 1, Math.min(bevel, h * 0.45)); g.translate(x, y, z); return g.index ? g.toNonIndexed() : g; };
  const merge = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)));
  const FINS = lite ? 26 : 40;
  const stacks: [number, number][] = [[-0.86, -0.34], [-0.86, 0.34], [0.86, -0.34], [0.86, 0.34]];
  const ball = (x: number, y: number, z: number, s: number) => { const g = new THREE.SphereGeometry(s, lite ? 6 : 8, 5); g.translate(x, y, z); return g; };
  const grid = (nx: number, nz: number, w: number, d: number, f: (x: number, z: number) => THREE.BufferGeometry) => Array.from({ length: nx * nz }, (_, i) => f(((i % nx) / (nx - 1) - 0.5) * w, (Math.floor(i / nx) / (nz - 1) - 0.5) * d));
  const parts: { geo: THREE.BufferGeometry; mat: THREE.Material; at: number; turn: number }[] = [
    { at: 0.12, turn: 0, mat: copper, geo: merge([box(2.6, 0.16, 2.2), ...Array.from({ length: FINS }, (_, i) => box(2.4, 0.4, 0.024, 0, 0.27, (i / (FINS - 1) - 0.5) * 2, 0.004))]) },
    { at: 0.12, turn: 0, mat: gold, geo: merge([[-1.2, -1], [1.2, -1], [-1.2, 1], [1.2, 1]].map(([x, z]) => { const g = new THREE.CylinderGeometry(0.055, 0.055, 0.08, 6); g.translate(x, 0.1, z); return g; })) },
    { at: -0.46, turn: 0.05, mat: glass, geo: box(2.75, 0.07, 2.35, 0, 0, 0, 0.03) },
    { at: -0.74, turn: 0.09, mat: polished, geo: merge([box(2.45, 0.12, 2.05, 0, 0, 0, 0.03), box(1.15, 0.05, 1.2, 0, -0.08, 0)]) },
    { at: -1.3, turn: 0.13, mat: silicon, geo: box(1.08, 0.07, 1.12, 0, 0.06, 0, 0.006) },
    { at: -1.3, turn: 0.13, mat: dram, geo: merge(stacks.flatMap(([x, z]) => Array.from({ length: 8 }, (_, k) => box(0.52, 0.02, 0.56, x, 0.03 + k * 0.042, z, 0.004)))) },
    { at: -1.3, turn: 0.13, mat: gold, geo: merge(stacks.flatMap(([x, z]) => grid(5, 5, 0.42, 0.46, (a, b) => { const g = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 5); g.translate(x + a, 0.17, z + b); return g; }))) },
    { at: -1.3, turn: 0.13, mat: carrier, geo: box(2.35, 0.045, 1.7) },
    { at: -1.66, turn: 0.18, mat: pcb, geo: box(2.7, 0.09, 2.3, 0, 0, 0, 0.01) },
    { at: -1.66, turn: 0.18, mat: gold, geo: merge([...grid(lite ? 9 : 15, lite ? 8 : 13, 2.45, 2.05, (x, z) => ball(x, -0.075, z, 0.045)), ...[-1.2, -0.4, 0.4, 1.2].flatMap((x) => [-1.05, 1.05].map((z) => box(0.13, 0.05, 0.07, x, 0.07, z)))]) },
    { at: -2.15, turn: 0.22, mat: polished, geo: merge([-0.9, -0.3, 0.3, 0.9].flatMap((x) => [-0.7, 0.7].map((z) => { const g = new THREE.CylinderGeometry(0.022, 0.022, 0.9, 8); g.translate(x, 0, z); return g; }))) },
  ];
  // Heights of the same layers once the package is closed up
  const CLOSED = [0, 0, -0.115, -0.21, -0.62, -0.62, -0.62, -0.62, -0.69, -0.69, -0.69];
  const stack = parts.map((p) => {
    const m = new THREE.InstancedMesh(keep(p.geo), p.mat, MODULES);
    m.frustumCulled = false; scene.add(m);
    return { ...p, mesh: m };
  });

  // Coolant tubes winding down the stack
  const flowMat = keep(new THREE.ShaderMaterial({ uniforms: { uTime: time, uScan: scan, uRep: { value: 1 }, uGlass: { value: 0 } }, vertexShader: sh.flowVertex, fragmentShader: sh.flowFragment }));
  const shellMat = keep(new THREE.ShaderMaterial({ uniforms: { uTime: time, uScan: scan, uRep: { value: 1 }, uGlass: { value: 1 } }, vertexShader: sh.flowVertex, fragmentShader: sh.flowFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (let k = 0; k < 3; k++) {
    const pts = Array.from({ length: 150 }, (_, i) => {
      const y = 1.4 - (i / 149) * (1.6 - WATER), a = i * (0.33 + k * 0.02) + k * 2.1, q = 2.05 + 0.28 * Math.sin(i * 0.6 + k * 2) + k * 0.12;
      return new THREE.Vector3(bendX(y) + Math.cos(a) * q, y + 0.25 * Math.sin(i * 0.9 + k), bendZ(y) + Math.sin(a) * q);
    });
    const curve = new THREE.CatmullRomCurve3(pts), w = [0.034, 0.05, 0.022][k];
    scene.add(new THREE.Mesh(keep(new THREE.TubeGeometry(curve, lite ? 700 : 1300, w, 6)), flowMat));
    if (k < 2) scene.add(new THREE.Mesh(keep(new THREE.TubeGeometry(curve, lite ? 700 : 1300, w * 1.9, 10)), shellMat));
  }

  // Backdrop
  const sky = new THREE.ShaderMaterial({ uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uTime: time }, vertexShader: sh.skyVertex, fragmentShader: sh.skyFragment, side: THREE.BackSide, depthWrite: false });
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(60, 32, 24)), keep(sky));
  dome.renderOrder = -10; scene.add(dome);

  // Dust: loose clouds and threads in the three site colours plus violet
  const palette = ['#2fe0e6', '#2a86ff', '#9a4dff', '#ff7a35', '#ffb25a', '#ff4f8a'].map((c) => new THREE.Color(c));
  const count = lite ? 15000 : 70000;
  const dp = new Float32Array(count * 3), dc = new Float32Array(count * 3), ds = new Float32Array(count * 4);
  const gauss = () => (r() + r() + r() + r() - 2) * 0.9;
  const clouds = Array.from({ length: 120 }, () => { const a = r() * 6.28, q = 2.1 + r() * 3.4, y = 2.5 - r() * 46; const heat = clamp(-y / 42 + (r() - 0.5) * 0.7, 0, 0.999); return { x: Math.cos(a) * q, y, z: Math.sin(a) * q, s: 0.25 + r() * 0.8, c: Math.floor(heat * 6) }; });
  for (let i = 0; i < count; i++) {
    let x: number, y: number, z: number, c: number;
    if (i % 5 < 3) { const g = clouds[Math.floor(r() * clouds.length)]; x = g.x + gauss() * g.s; y = g.y + gauss() * g.s * 1.7; z = g.z + gauss() * g.s; c = g.c; } else { const a = r() * 6.28, q = 1.6 + r() * r() * 8; x = Math.cos(a) * q; y = 4 - r() * 48; z = Math.sin(a) * q; c = Math.floor(clamp(-y / 42 + (r() - 0.5) * 0.9, 0, 0.999) * 6); }
    dp.set([x, Math.max(y, WATER + 0.05), z], i * 3);
    const col = palette[c], l = 0.4 + r() * 1.3; dc.set([col.r * l, col.g * l, col.b * l], i * 3);
    ds.set([r(), r(), r(), r()], i * 4);
  }
  const dustGeo = keep(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dc, 3)); dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(ds, 4));
  const du = { uTime: time, uSize: { value: 1 }, uVel: { value: 0 }, uForm: { value: 0 }, uMax: { value: 9 }, uMouse: { value: new THREE.Vector2(9, 9) }, uAspect: { value: 1 } };
  const dust = new THREE.Points(dustGeo, keep(new THREE.ShaderMaterial({ uniforms: du, vertexShader: sh.dustVertex, fragmentShader: sh.dustFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  dust.frustumCulled = false; scene.add(dust);

  // Points that gather into the first package, sampled from its real surfaces
  const gu = { uTime: time, uForm: { value: 0 }, uSize: { value: 1 }, uScan: scan };
  const gather = (() => {
    const n = lite ? 7000 : 26000, pos = new Float32Array(n * 3), seed = new Float32Array(n * 4), m4 = new THREE.Matrix4(), q = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const use = stack.filter((s) => s.mat !== gold).map((s) => {
      const g = s.geo.attributes.position, sum = new Float32Array(g.count / 3); let t = 0;
      for (let k = 0; k < sum.length; k++) { q.fromBufferAttribute(g, k * 3); b.fromBufferAttribute(g, k * 3 + 1).sub(q); c.fromBufferAttribute(g, k * 3 + 2).sub(q); sum[k] = t += b.cross(c).length(); }
      return { s, g, sum };
    });
    const pick = (sum: Float32Array) => { const x = r() * sum[sum.length - 1]; let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < x) lo = m + 1; else hi = m; } return lo * 3; };
    for (let i = 0; i < n; i++) {
      const { s, g, sum } = use[i % use.length], tri = pick(sum), deep = i % 3 === 0 ? 1 : 0;
      let u = r(), w = r(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
      q.fromBufferAttribute(g, tri); b.fromBufferAttribute(g, tri + 1).sub(q); c.fromBufferAttribute(g, tri + 2).sub(q); q.addScaledVector(b, u).addScaledVector(c, w);
      m4.makeRotationY(deep * 0.34 + s.turn * 1.6); q.applyMatrix4(m4); q.y += s.at * 1.05 - deep * MODULE;
      pos.set([q.x * 1.05, q.y, q.z * 1.05], i * 3); seed.set([r(), r(), r(), r()], i * 4);
    }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const o = new THREE.Points(g, keep(new THREE.ShaderMaterial({ uniforms: gu, vertexShader: sh.gatherVertex, fragmentShader: sh.gatherFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    o.frustumCulled = false; scene.add(o); return o;
  })();

  // Haze cards
  {
    const n = lite ? 22 : 54, at = new Float32Array(n * 3), kind = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / n) * 43, a = r() * 6.28, q = 2.2 + r() * 2.6;
      at.set([Math.cos(a) * q, y, Math.sin(a) * q], i * 3);
      kind.set([4 + r() * 4, r() * 10, clamp(Math.floor(-y / 42 * 3 + (r() - 0.5) * 1.6), 0, 2), 0.16 + r() * 0.24], i * 4);
    }
    const g = keep(new THREE.InstancedBufferGeometry()); const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 3)); g.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({ uniforms: { uTime: time, uCols: { value: ['#1fb6d8', '#8a3cf0', '#ff6a2a'].map((c) => new THREE.Color(c)) } }, vertexShader: sh.hazeVertex, fragmentShader: sh.hazeFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    m.frustumCulled = false; scene.add(m);
  }

  const list = shots(panels.length);
  // Camera numbers at any point between two stops
  const between = (p: number) => {
    const i = clamp(Math.floor(p), 0, list.length - 2), t = clamp(p - i, 0, 1), k = t * t * (3 - 2 * t), a = list[i], b = list[i + 1];
    const s = { a: 0, r: 0, y: 0, look: 0, side: 0 };
    for (const q of ['a', 'r', 'y', 'look', 'side'] as const) s[q] = lerp(a[q], b[q], k);
    if (p > FIRST - 1 && p < list.length - 1) s.r += Math.sin(t * Math.PI) * 1.1; // swing out between stops
    return s;
  };

  // Loose flakes of copper and silicon, and coolant droplets
  const bits = (n: number, geo: THREE.BufferGeometry, mat: THREE.Material, near: number, far: number, size: [number, number]) => {
    const m = new THREE.InstancedMesh(keep(geo), mat, n);
    m.frustumCulled = false; scene.add(m);
    return { m, d: Array.from({ length: n }, () => ({ a: r() * 6.28, q: near + r() * (far - near), y: 3 - r() * 45, s: size[0] + r() * r() * (size[1] - size[0]), w: (r() - 0.5) * 1.2, t: r() * 50 })) };
  };
  const loose = [
    bits(lite ? 90 : 260, new THREE.BoxGeometry(1, 0.08, 0.7), polished, 1.9, 5.5, [0.02, 0.1]),
    bits(lite ? 40 : 120, new THREE.BoxGeometry(1, 0.05, 1), silicon, 2, 5.5, [0.04, 0.2]),
    bits(lite ? 50 : 150, new THREE.SphereGeometry(0.5, lite ? 10 : 18, lite ? 8 : 12), phys({ color: '#bdefff', metalness: 0, roughness: 0, transparent: true, opacity: 0.3, iridescence: 1, iridescenceIOR: 1.5, envMapIntensity: 2.2, depthWrite: false }), 1.9, 5, [0.03, 0.22]),
  ];

  // Glass panels, with a part floating in front of each
  const PW = 4.1, PH = 2.55;
  const slabGeo = keep(new RoundedBoxGeometry(PW + 0.14, PH + 0.14, 0.12, 5, 0.06)), picGeo = keep(new THREE.PlaneGeometry(PW, PH));
  const slabMat = phys(lite
    ? { color: '#bfeaff', transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0, iridescence: 1, iridescenceIOR: 1.7, depthWrite: false }
    : { color: '#f2fbff', transmission: 1, thickness: 0.5, roughness: 0.24, ior: 1.42, metalness: 0, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 700], clearcoat: 1, clearcoatRoughness: 0.03 });
  const loader = new THREE.TextureLoader();
  const pictures = new Map<string, THREE.Texture>();
  await Promise.all(panels.map(async (p) => { try { const t = await loader.loadAsync(p.image); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; pictures.set(p.image, keep(t)); } catch { /* the panel stays plain glass */ } }));
  const tints = ['#2fc4ff', '#ff6a2f', '#1fe0b0', '#4f8cff', '#b15cff'];
  const cards = panels.map((p, i) => {
    const g = new THREE.Group(), a = panelA(i), y = panelY(i);
    g.position.set(bendX(y) + Math.sin(a) * 2.75, y, bendZ(y) + Math.cos(a) * 2.75);
    const slab = new THREE.Mesh(slabGeo, slabMat); slab.userData.panel = i;
    const mat = keep(new THREE.ShaderMaterial({ uniforms: { uMap: { value: pictures.get(p.image) ?? null }, uTime: time, uOn: { value: 0 }, uHover: { value: 0 }, uRatio: { value: PW / PH }, uTint: { value: new THREE.Color(tints[i % 5]) } }, vertexShader: sh.panelVertex, fragmentShader: sh.panelFragment, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    const pic = new THREE.Mesh(picGeo, mat); pic.position.z = 0.075; pic.renderOrder = 2;
    const part = new THREE.Group(), spin = new THREE.Group(); part.add(spin); spin.visible = false; part.position.set(0, 0, 1.25); part.rotation.x = p.kind === 'model' ? 0.12 : 0.62;
    g.add(slab, pic, part); scene.add(g);
    return { g, a, mat, part, spin, slab, on: 0, hover: 0, turn: 0, tip: 0, speed: 0, burst: 0, open: false, layers: [] as { o: THREE.Object3D; x: number; y: number }[], mid: 0, points: [] as { o: THREE.Object3D; p: THREE.Vector3; c?: THREE.Vector3 }[], uBurst: { value: 0 } };
  });

  const unit = (o: THREE.Object3D, size: number) => { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); const w = new THREE.Group(); o.position.sub(c); w.add(o); w.scale.setScalar(size / Math.max(s.x, s.y, s.z)); return w; };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, y = 0) => { const q = new THREE.Mesh(keep(g), m); q.position.y = y; return q; };
  const makers: Record<'lid' | 'hbm' | 'battery', () => THREE.Object3D> = {
    // 64 x 60 mm copper lid with fins cut into it, over two processors and eight memory stacks (fins thickened)
    lid() {
      const g = new THREE.Group();
      const n = lite ? 34 : 64;
      g.add(mesh(merge([box(6.4, 0.3, 6), ...Array.from({ length: n }, (_, i) => box(5.6, 0.55, 0.036, 0, 0.42, (i / (n - 1) - 0.5) * 5.2, 0.006))]), copper, 1.35));
      g.add(mesh(merge([-1.28, 1.28].map((z) => box(2.7, 0.16, 2.4, 0, 0, z))), silicon));
      g.add(mesh(merge([-2.1, 2.1].flatMap((x) => [-1.95, -0.65, 0.65, 1.95].map((z) => box(1.05, 0.16, 1.05, x, 0, z)))), dram));
      g.add(mesh(box(6.4, 0.16, 6), pcb, -0.5));
      const hot = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a1f').multiplyScalar(4) }));
      g.add(mesh(merge([[-0.5, -1.75], [0.5, -0.8], [0.5, 0.8], [-0.5, 1.75]].map(([x, z]) => box(0.4, 0.02, 0.4, x, 0.09, z, 0.004))), hot));
      return g;
    },
    // Processor and four memory stacks; inlet-side memory cooler, outlet-side memory hotter
    hbm() {
      const g = new THREE.Group();
      const warm = (c: string, k: number) => phys({ map: memory.map, emissiveMap: memory.map, color: '#ffffff', emissive: c, emissiveIntensity: k, metalness: 0.6, roughness: 0.22, clearcoat: 1 });
      const inlet = warm('#7a2fff', 5), outlet = warm('#ff5a1c', 7);
      const tower = (x: number, z: number) => Array.from({ length: 9 }, (_, k) => box(1.1, 0.07, 1.1, x, k * 0.135, z, 0.01));
      g.add(mesh(merge([...tower(-2.06, -0.6), ...tower(-2.06, 0.6)]), inlet, 0.1), mesh(merge([...tower(2.06, -0.6), ...tower(2.06, 0.6)]), outlet, 0.1));
      g.add(mesh(merge([-2.06, 2.06].flatMap((x) => [-0.6, 0.6].flatMap((z) => grid(6, 6, 0.9, 0.9, (a, b) => { const q = new THREE.CylinderGeometry(0.02, 0.02, 1.1, 5); q.translate(x + a, 0.6, z + b); return q; })))), gold));
      g.add(mesh(box(2.83, 0.3, 2.83), silicon, 0.15), mesh(box(5.9, 0.12, 4.2), carrier, -0.12), mesh(box(6.6, 0.2, 5.4), pcb, -0.5));
      g.add(mesh(box(6, 0.16, 5, 0, 0, 0, 0.05), phys({ color: '#bfeaff', transparent: true, opacity: 0.13, roughness: 0.04, metalness: 0, clearcoat: 1, iridescence: 0.5, depthWrite: false }), 2.1));
      return g;
    },
    // Pin-fin channel body with staggered pins, aluminium sheet and the four heater blocks lifted off
    battery() {
      const g = new THREE.Group();
      const body = phys({ color: '#d4561c', metalness: 0, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 });
      const alu = phys({ color: '#8f98a3', metalness: 1, roughness: 0.5, roughnessMap: brushed });
      g.add(mesh(merge([box(8, 0.25, 5.2, 0, -0.2, 0), ...[-1, 1].map((s) => box(8, 0.35, 0.75, 0, 0.1, s * 2.22)), ...[-1, 1].map((s) => box(0.9, 0.35, 3.7, s * 3.55, 0.1, 0))]), body));
      const pins = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(0.075, 0.075, 0.3, lite ? 8 : 12)), body, 338), o = new THREE.Object3D();
      for (let i = 0; i < 338; i++) { const c = i % 26, q = Math.floor(i / 26); o.position.set((c / 25 - 0.5) * 5.6, 0.07, (q / 12 - 0.5) * 3.1 + (c % 2 ? 0.065 : -0.065)); o.updateMatrix(); pins.setMatrixAt(i, o.matrix); }
      g.add(pins);
      g.add(mesh(box(6.1, 0.16, 3.6, 0, 0, 0, 0.01), phys({ color: '#35d6ff', emissive: '#0a8fd0', emissiveIntensity: 0.9, transparent: true, opacity: 0.42, roughness: 0.03, metalness: 0, clearcoat: 1, depthWrite: false }), 0.04));
      g.add(mesh(merge([-2.4, -0.8, 0.8, 2.4].map((x) => box(1.42, 2.3, 3.4, x, 0, 0, 0.06))), alu, 4.6), mesh(box(8, 0.12, 5.2, 0, 0, 0, 0.02), alu, 2.6));
      return g;
    },
  };
  // The CAD files hold many separate solids in one mesh: find them, and give each its own direction to move in
  const burst = (o: THREE.Object3D, card: (typeof cards)[number]) => {
    const all: THREE.Mesh[] = []; o.updateMatrixWorld(true); o.traverse((m) => { if (m instanceof THREE.Mesh) all.push(m); });
    const b = new THREE.Box3().setFromObject(o), mid = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()), q = new THREE.Vector3();
    const spots = card.points = (p3s[card.slab.userData.panel] ?? []).map(() => ({ o, p: new THREE.Vector3(), c: mid, n: 0 }));
    for (const m of all) {
      const pos = m.geometry.attributes.position, idx = m.geometry.index, n = pos.count, up = new Int32Array(n).map((_, k) => k), seen = new Map<string, number>();
      const root = (k: number) => { while (up[k] !== k) { up[k] = up[up[k]]; k = up[k]; } return k; };
      const world = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) {
        q.fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld); world.set([q.x, q.y, q.z], k * 3);
        const id = `${Math.round(q.x * 5e3)},${Math.round(q.y * 5e3)},${Math.round(q.z * 5e3)}`, was = seen.get(id); if (was === undefined) seen.set(id, k); else up[root(k)] = root(was);
        (p3s[card.slab.userData.panel] ?? []).forEach((w, j) => { const x = (q.x - b.min.x) / size.x, y = (q.y - b.min.y) / size.y, z = (q.z - b.min.z) / size.z; if (x >= w[0] && x <= w[1] && y >= w[2] && y <= w[3] && z >= w[4] && z <= w[5]) { spots[j].p.add(q); spots[j].n++; } });
      }
      if (idx) for (let k = 0; k < idx.count; k += 3) { const a = root(idx.getX(k)); up[root(idx.getX(k + 1))] = a; up[root(idx.getX(k + 2))] = root(a); }
      const box3 = new Map<number, THREE.Box3>(); for (let k = 0; k < n; k++) { const w = root(k); let x = box3.get(w); if (!x) box3.set(w, (x = new THREE.Box3())); x.expandByPoint(q.fromArray(world, k * 3)); }
      const inv = new THREE.Matrix3().setFromMatrix4(m.matrixWorld.clone().invert()), moves = new Map<number, THREE.Vector3>(); box3.forEach((x, w) => moves.set(w, x.getCenter(new THREE.Vector3()).sub(mid).applyMatrix3(inv)));
      const out = new Float32Array(n * 3); for (let k = 0; k < n; k++) moves.get(root(k))!.toArray(out, k * 3);
      m.geometry.setAttribute('aBurst', new THREE.BufferAttribute(out, 3));
      const mat = m.material as THREE.Material;
      mat.onBeforeCompile = (p) => { p.uniforms.uBurst = card.uBurst; p.vertexShader = 'attribute vec3 aBurst; uniform float uBurst;\n' + p.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += aBurst * uBurst;'); };
      mat.customProgramCacheKey = () => 'burst';
    }
    spots.forEach((w) => { w.p.divideScalar(Math.max(1, w.n)); });
  };
  // Regions of the two CAD models that the labels point to, as fractions of their size
  const p3s: Record<number, number[][]> = { 3: [[0, 1, 0.9, 1, 0, 1], [0, 1, 0.5, 0.56, 0, 1], [0, 1, 0, 0.1, 0, 1]], 4: [[0, 1, 0.94, 1, 0, 1], [0, 0.3, 0.2, 0.5, 0, 1], [0, 1, 0, 0.12, 0, 1]] };
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const loadPart = async (i: number) => {
    const p = panels[i];
    const card = cards[i];
    if (p.kind !== 'model') {
      const o = makers[p.kind]();
      card.points = ({ lid: [[0, -2.7, 0.65, 2.2], [1, -1.2, 0.08, 1.3], [2, -2.55, 0.05, 2.1]], hbm: [[0, -2.5, 0.7, 0.9], [1, 2.1, 1.15, 0.6], [3, -0.6, 0.18, 0.8]], battery: [[3, -3.05, 0.2, 1.72], [4, -3.9, 0, 0.2], [1, -2.2, 0.2, 1.3]] } as Record<string, number[][]>)[p.kind].map(([k, x, y, z]) => ({ o: o.children[k], p: new THREE.Vector3(x, y, z) }));
      card.layers = o.children.map((c) => ({ o: c, x: c.position.x, y: c.position.y }));
      const u = unit(o, p.kind === 'battery' ? 2.75 : 2.55); card.mid = -o.position.y; card.spin.add(u); return;
    }
    try {
      const { scene: o } = await gltf.loadAsync(p.model!);
      if (dead) return;
      o.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        keep(m.geometry);
        const s = m.material as THREE.MeshStandardMaterial, hsl = s.color.getHSL({ h: 0, s: 0, l: 0 });
        m.material = phys({ color: s.color, metalness: hsl.s < 0.2 ? 0.85 : 0.25, roughness: hsl.l < 0.2 ? 0.42 : 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15, side: THREE.DoubleSide, envMapIntensity: 1.3 });
        s.dispose();
      });
      burst(o, card);
      card.spin.add(unit(o, 2.5));
    } catch { /* the panel still shows its picture */ }
  };

  // Pool at the foot of the stack
  const pool = new Reflector(keep(new THREE.CircleGeometry(27, 48)), { textureWidth: lite ? 512 : 1024, textureHeight: lite ? 512 : 1024, clipBias: 0.02, multisample: lite ? 0 : 2, shader: { name: 'Pool', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uTouch: { value: new THREE.Vector2(9, 9) }, uTouchAge: { value: 99 } }, vertexShader: sh.poolVertex, fragmentShader: sh.poolFragment }, color: '#ffffff' });
  pool.rotation.x = -Math.PI / 2; pool.position.y = WATER;
  const pu = (pool.material as THREE.ShaderMaterial).uniforms; (pool.material as THREE.ShaderMaterial).transparent = true;
  scene.add(pool);

  // Channel: copper fins at a giant scale, built along the camera's own path
  const DIVE = FIRST + 1, UP = new THREE.Vector3(0, 1, 0);
  const at3 = (p: number, out: THREE.Vector3) => { const s = between(p); return out.set(bendX(s.look) + Math.sin(s.a) * s.r, s.y, bendZ(s.look) + Math.cos(s.a) * s.r); };
  // The camera leaves its orbit here and takes a straight line through the fins
  const ease3 = (t: number) => t * t * (3 - 2 * t), T0 = 0.16, T1 = 0.84, run0 = at3(DIVE + T0, new THREE.Vector3()), run1 = at3(DIVE + T1, new THREE.Vector3()), along = run1.clone().sub(run0).normalize();
  const straight = (t: number, out: THREE.Vector3) => out.lerpVectors(run0, run1, (ease3(clamp(t, 0, 1)) - ease3(T0)) / (ease3(T1) - ease3(T0)));
  const channel = new THREE.Group(); scene.add(channel);
  {
    const N = 60, side = along.clone().cross(UP).normalize(), inward = side.dot(run0) + side.dot(run1) < 0 ? 1 : -1;
    const line = Array.from({ length: N + 1 }, (_, i) => ({ c: run0.clone().lerp(run1, lerp(0.04, 1.3, i / N)), side }));
    const ribbon = (x: number, w: number, y0: number, y1: number) => {
      const pos: number[] = [], uv: number[] = [], ix: number[] = [], ring = [[x - w, y0], [x - w, y1], [x + w, y1], [x + w, y0]];
      for (let f = 0; f < 4; f++) for (let i = 0; i <= N; i++) for (const e of [f, (f + 1) % 4]) {
        const taper = Math.min(1, Math.min(i, N - i) / 3 + 0.25), cx = x + (ring[e][0] - x) * taper;
        pos.push(line[i].c.x + line[i].side.x * cx, line[i].c.y + ring[e][1], line[i].c.z + line[i].side.z * cx); uv.push(i / 2.5, e === f ? 0 : 2);
      }
      for (let f = 0; f < 4; f++) for (let i = 0; i < N; i++) { const k = (f * (N + 1) + i) * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
    };
    const wall = phys({ color: '#f2a67e', metalness: 1, roughness: 0.3, roughnessMap: brushed, side: THREE.DoubleSide, envMapIntensity: 2.3 });
    const walls = [-8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2].map((k) => ribbon((k + 0.5) * 1.15 * inward, 0.15, -1.6, 0.5)); walls.push(ribbon(-3.1 * inward, 5, -1.85, -1.58));
    walls.forEach((g) => channel.add(new THREE.Mesh(keep(g), wall)));
    const water = keep(new THREE.ShaderMaterial({ uniforms: { uTime: time, uScan: scan, uRep: { value: 0.35 }, uGlass: { value: 0 } }, vertexShader: sh.flowVertex, fragmentShader: sh.flowFragment }));
    for (let k = 0; k < (lite ? 14 : 34); k++) {
      const lane = (k % 5) - 3, x = lane * 1.15 * inward + (r() - 0.5) * 0.66, y = -1.5 + r() * (lane ? 1.7 : 1.05), w = r() * 6;
      const c = new THREE.CatmullRomCurve3(line.filter((_, i) => i % 6 === 0).map((l, i) => new THREE.Vector3(l.c.x + l.side.x * (x + 0.05 * Math.sin(i + w)), l.c.y + y + 0.07 * Math.sin(i * 1.3 + w), l.c.z + l.side.z * (x + 0.05 * Math.sin(i + w)))));
      channel.add(new THREE.Mesh(keep(new THREE.TubeGeometry(c, 120, 0.008 + r() * 0.016, 5)), water));
    }
    const beads = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.5, 12, 8)), loose[2].m.material as THREE.Material, lite ? 120 : 420), o = new THREE.Object3D();
    for (let k = 0; k < beads.count; k++) { const l = line[Math.floor(r() * N)], x = ((k % 4) - 2) * 1.15 * inward + (r() - 0.5) * 0.75; o.position.copy(l.c).addScaledVector(side, x); o.position.y += -1.45 + r() * 1.8; o.scale.setScalar(0.015 + r() * r() * 0.07); o.updateMatrix(); beads.setMatrixAt(k, o.matrix); }
    beads.frustumCulled = false; channel.add(beads);
    channel.visible = false;
  }

  // Finishing
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lite ? 2 : 4 });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), lite ? 0.3 : 0.36, 0.65, 1);
  const last = new ShaderPass(sh.finish);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new ShaderPass(sh.clean)); composer.addPass(bloom); composer.addPass(last); composer.addPass(new OutputPass());

  let w = 1, h = 1, scale = Math.min(devicePixelRatio, lite ? 1.4 : 1.6), tall = false, lens = 35;
  const size = () => {
    const host = canvas.parentElement!; w = host.clientWidth || 1; h = host.clientHeight || 1; tall = w / h < 0.85;
    const dpr = Math.min(scale, Math.sqrt((lite ? 1.5e6 : 3.4e6) / (w * h)));
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr); composer.setSize(w, h);
    camera.aspect = w / h; lens = tall ? 46 : w / h < 1.35 ? 41 : 35;
    du.uSize.value = h * dpr * 0.036; du.uMax.value = 9 * dpr; gu.uSize.value = h * dpr * 0.05; du.uAspect.value = w / h;
    last.uniforms.uSplit.value = tall ? 0.5 : 1;
  };

  const cA = new THREE.Color(), cB = new THREE.Color();
  const at = { p: 0, want: 0, vel: 0, form: 0 }, mouse = new THREE.Vector2(0, 0), ease = new THREE.Vector2(0, 0), ray = new THREE.Raycaster(), o3 = new THREE.Object3D(), v = new THREE.Vector3();
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ahead = new THREE.Vector3(), v2 = new THREE.Vector3();
  let entering = -1, enterT = 0, held = -1;
  let hovered = -1, hasMouse = false, touchAge = 99;
  let shot = { a: 0, r: 0, y: 0, look: 0, side: 0 };
  const pose = (p: number) => {
    const i = clamp(Math.floor(p), 0, list.length - 2), t = clamp(p - i, 0, 1), k = t * t * (3 - 2 * t), a = list[i], b = list[i + 1];
    shot = between(p);
    sky.uniforms.uA.value.set(a.A).lerp(cA.set(b.A), k); sky.uniforms.uB.value.set(a.B).lerp(cB.set(b.B), k);
  };

  const step = (dt: number) => {
    time.value += dt;
    const t = time.value, before = at.p;
    at.p = damp(at.p, at.want, 4.2, dt); at.form = Math.min(1, at.form + dt / 3.6);
    at.vel = damp(at.vel, clamp((at.p - before) / Math.max(dt, 0.001), -2.5, 2.5), 5, dt);
    pose(at.p);
    ease.x = damp(ease.x, mouse.x, 3, dt); ease.y = damp(ease.y, mouse.y, 3, dt);
    // How far into the channel we are, and how finished the chip at the end is
    const dt3 = at.p - DIVE, deep = smooth(0.12, 0.3, dt3) * (1 - smooth(0.72, 0.9, dt3)), end = smooth(list.length - 1.75, list.length - 1.06, at.p);
    channel.visible = dt3 > 0.06 && dt3 < 0.94;
    const calm = 1 - deep, wide = tall ? 1.22 : w / h < 1.5 ? 1.16 : 1;
    const a = shot.a + (ease.x * 0.1 + Math.sin(t * 0.16) * 0.035) * calm, intro = 1 - (1 - at.form) ** 4, far = shot.r * lerp(1, wide, calm) + (1 - intro) * 4;
    camera.position.set(bendX(shot.look) + Math.sin(a) * far, Math.max(shot.y + (ease.y * -0.35 + Math.sin(t * 0.21) * 0.08) * calm, WATER + 0.6), bendZ(shot.look) + Math.cos(a) * far);
    camera.lookAt(bendX(shot.look), shot.look, bendZ(shot.look));
    if (deep > 0) { q1.copy(camera.quaternion); camera.position.lerp(straight(dt3, v), deep); camera.position.y += deep * 1.15 * (1 - smooth(0.24, 0.42, dt3) + smooth(0.58, 0.76, dt3)); ahead.copy(along); ahead.y -= 0.5 * (1 - smooth(0.22, 0.44, dt3)); camera.lookAt(v.copy(camera.position).addScaledVector(ahead, 4)); q2.copy(camera.quaternion); camera.quaternion.slerpQuaternions(q1, q2, deep); camera.rotateY(-ease.x * 0.16 * deep); camera.rotateX(ease.y * 0.1 * deep); }
    camera.rotateZ(at.vel * 0.018 * calm);
    let shift = calm, drop = calm;
    if (entering >= 0) {
      // Fly through the panel of the project that was opened
      enterT = Math.min(1, enterT + dt / 0.95); const k = enterT * enterT * (3 - 2 * enterT), c = cards[entering];
      c.g.getWorldPosition(v); c.g.getWorldDirection(ahead); q1.copy(camera.quaternion);
      camera.position.lerp(v2.copy(v).addScaledVector(ahead, 0.55), k); camera.lookAt(v); q2.copy(camera.quaternion); camera.quaternion.slerpQuaternions(q1, q2, Math.min(1, k * 1.6));
      shift *= 1 - k; drop *= 1 - k;
    }
    camera.fov = lens + 30 * deep;
    camera.setViewOffset(w, h, tall ? 0 : -shot.side * w * shift, tall ? h * 0.17 * drop : 0, w, h);
    dome.position.copy(camera.position);

    // Packages near the camera's height open up; the ones far off screen are not drawn
    const sweep = clamp((at.form - 0.4) / 0.6, 0, 1); scan.value = at.form >= 1 ? -999 : 2 - 62 * sweep ** 3;
    gather.visible = at.form < 1; gather.rotation.y = t * 0.05 + at.p * 0.2; gu.uForm.value = at.form;
    const facing = list[list.length - 1].a - Math.PI / 2 - Math.PI * 3 + 0.62 + 0.22 * Math.sin(t * 0.25); // fins towards the camera
    let n = 0;
    for (let m = 0; m < MODULES; m++) {
      const last = m === MODULES - 1, base = -m * MODULE; if (Math.abs(base - 1 - camera.position.y) > 15) continue;
      // At the end the last package closes up into one finished chip, and the rest rise out of view
      const my = last ? lerp(base, -38.85 + 0.07 * Math.sin(t * 0.7), end) : base + end * end * 16, shut = last ? end : 0;
      const near = Math.exp(-((my - 1 - shot.look) ** 2) / 9) * (1 - shut), open = 0.74 + 0.26 * near + 0.03 * Math.sin(t * 0.7 + m), loose = (m ? 1 : 0) * (1 - shut);
      const big = lerp(m ? 0.9 + 0.1 * Math.sin(m * 1.9) : 1.06, 1.16, shut);
      for (let k = 0; k < stack.length; k++) {
        const s = stack[k], y = my + lerp(s.at * open * 1.1, CLOSED[k] * big, shut);
        o3.position.set(bendX(y) * (1 - shut), y, bendZ(y) * (1 - shut));
        o3.rotation.set(0.05 * Math.sin(m * 2.2 + t * 0.3) * loose + 0.05 * shut, lerp(m * 0.34 + s.turn * (1 + 1.5 * near) + t * 0.05 + at.p * 0.2, facing, shut), 0.05 * Math.cos(m * 1.7 + t * 0.26) * loose);
        o3.scale.setScalar(big); if (k === stack.length - 1) o3.scale.multiplyScalar(Math.max(0.001, 1 - shut)); o3.updateMatrix(); s.mesh.setMatrixAt(n, o3.matrix);
      }
      n++;
    }
    for (const s of stack) { s.mesh.count = n; s.mesh.instanceMatrix.needsUpdate = true; }

    loose.forEach(({ m, d }, k) => {
      let c = 0;
      for (const b of d) {
        const y = k === 2 ? 3 - ((((3 - b.y) + t * 0.12 * (0.5 + b.s * 4)) % 44.5)) : b.y + 0.2 * Math.sin(t * 0.3 + b.t);
        if (Math.abs(y - camera.position.y) > 9) continue;
        const g = b.a + t * 0.05 * b.w + at.p * 0.12 * b.w;
        o3.position.set(Math.cos(g) * b.q * (1 + (1 - intro) * 1.5), y, Math.sin(g) * b.q * (1 + (1 - intro) * 1.5));
        o3.rotation.set(t * b.w + b.t, t * b.w * 0.7, b.t); o3.scale.setScalar(b.s); o3.updateMatrix(); m.setMatrixAt(c++, o3.matrix);
      }
      m.count = c; m.instanceMatrix.needsUpdate = true;
    });

    // Panels turn to the camera as it arrives
    hovered = -1;
    const near = Math.round(at.p) - FIRST;
    if (hasMouse && near >= 0 && near < cards.length && Math.abs(at.p - FIRST - near) < 0.25) {
      ray.setFromCamera(mouse, camera);
      cards[near].part.getWorldPosition(v);
      if (ray.intersectObject(cards[near].slab, false).length || ray.ray.distanceToPoint(v) < 1.5) hovered = near;
    }
    cards.forEach((c, i) => {
      const d = at.p - FIRST - i;
      c.g.visible = Math.abs(d) < 2.3; if (!c.g.visible) return;
      c.on = smooth(0.85, 0.1, Math.abs(d)); c.hover = damp(c.hover, hovered === i ? 1 : 0, 6, dt);
      c.mat.uniforms.uOn.value = c.on; c.mat.uniforms.uHover.value = entering === i ? 1 + enterT : c.hover;
      c.g.rotation.set(0.03 * Math.sin(t * 0.5 + i), c.a + d * 0.35 + 0.16 - ease.x * 0.07 + 0.03 * Math.sin(t * 0.4 + i * 2), 0);
      c.g.position.y = panelY(i) + 0.07 * Math.sin(t * 0.6 + i);
      if (held !== i) { c.turn += c.speed * dt; c.speed = damp(c.speed, 0, 2.2, dt); c.tip = damp(c.tip, 0, 1.2, dt); }
      if (Math.abs(d) > 0.9) { c.turn = 0; c.speed = 0; c.open = false; }
      c.burst = damp(c.burst, c.open ? 1 : 0, 4.5, dt); c.uBurst.value = c.burst * 0.62;
      for (const l of c.layers) { l.o.position.y = l.y + (l.y - c.mid) * c.burst * 0.85; }
      c.part.rotation.x = (panels[i].kind === 'model' ? 0.12 : 0.62 - 0.2 * c.burst) + c.tip;
      c.spin.rotation.y = c.turn + (panels[i].kind === 'model' ? -0.5 + t * 0.25 : 0.45 + 0.4 * Math.sin(t * 0.3)) + d * 1.6; c.part.position.y = 0.08 * Math.sin(t * 0.8 + i * 1.3);
      c.part.scale.setScalar(Math.max(0.001, (0.72 + 0.28 * c.on + 0.05 * c.hover) * (1 - 0.24 * c.burst) * (entering === i ? 1 - enterT * 1.4 : 1)));
    });

    key.intensity = 0.9 + 2.2 * end; rim.intensity = (9 + 16 * end) * (1 - deep); ember.intensity = (8 + 14 * end) * (1 - deep);
    key.position.set(camera.position.x + 2, shot.look + 7, camera.position.z + 3); key.target.position.set(0, shot.look, 0);
    rim.position.set(Math.sin(a + 2.2) * 4.2, shot.look + 1.6, Math.cos(a + 2.2) * 4.2);
    ember.position.set(Math.sin(a - 1.1) * 3.6, shot.look - 1.8, Math.cos(a - 1.1) * 3.6);
    scene.environmentRotation.y = a + 0.12 * Math.sin(t * 0.23) + deep * 1.2;
    silicon.emissiveIntensity = 2.6 + 0.8 * Math.sin(t * 1.3);
    du.uVel.value = at.vel; du.uForm.value = at.form; du.uMouse.value.copy(hasMouse ? ease : v.set(9, 9, 0) as never);
    last.uniforms.uTime.value = t;
    pool.visible = at.p > list.length - 2.6;
    if (pool.visible) { touchAge += dt; pu.uTime.value = t; pu.uTouchAge.value = touchAge; }
    composer.render(dt);
  };

  const move = (x: number, y: number, real: boolean) => {
    mouse.set(x, y); hasMouse = real;
    if (pool.visible && real && touchAge > 0.45) { ray.setFromCamera(mouse, camera); const q = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER), v); if (q && q.length() < 60) { pu.uTouch.value.set(q.x, q.z); touchAge = 0; } }
  };

  // Compile in the background, for the off-screen target the scene is drawn into, so the page never freezes
  const prepare = () => { renderer.setRenderTarget(target); const done = renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(null); return done; };
  // Then draw each thing once at a tiny size, one per frame, so nothing stutters when it first comes into view
  const tiny = keep(new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: target.samples }));
  const warmed = new WeakSet<THREE.Object3D>();
  const warm = async () => {
    const all: THREE.Object3D[] = [];
    scene.traverse((o) => { if (o !== pool && !warmed.has(o) && ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints)) all.push(o); });
    let t0 = performance.now();
    for (const o of all) {
      if (dead) return;
      warmed.add(o);
      const parent = o.parent!, culled = o.frustumCulled, mask = camera.layers.mask, was = o.layers.mask;
      const hidden: THREE.Object3D[] = [];
      for (let p: THREE.Object3D | null = parent; p; p = p.parent) if (!p.visible) { p.visible = true; hidden.push(p); }
      o.frustumCulled = false; o.layers.set(7); camera.layers.set(7);
      scene.traverse((l) => { if ((l as THREE.Light).isLight) l.layers.enable(7); });
      renderer.setRenderTarget(tiny); renderer.render(scene, camera); renderer.setRenderTarget(null);
      o.frustumCulled = culled; o.layers.mask = was; camera.layers.mask = mask; hidden.forEach((p) => { p.visible = false; });
      if (performance.now() - t0 > 12) { await new Promise((q) => setTimeout(q)); t0 = performance.now(); }
    }
  };
  // The CAD models get a few seconds to arrive before the scene is shown; on a slow connection they join later
  const loads = panels.map((_, k) => loadPart(k)), here = new Set<number>();
  loads.forEach((l, k) => l.then(() => here.add(k)));
  size(); pose(0);
  await Promise.race([Promise.all(loads), new Promise((q) => setTimeout(q, 2500))]);
  const early = new Set(here);
  await prepare(); await warm();
  cards.forEach((c, k) => { c.spin.visible = early.has(k); });
  // Visit every stop once while the scene is still hidden
  at.form = 0.5; step(0.0001); at.form = 1; at.p = at.want = DIVE + 0.5; step(0.0001);
  for (let k = list.length - 1; k >= 0; k--) { at.p = at.want = k; step(0.0001); await new Promise((q) => setTimeout(q)); }
  at.form = 0;
  const ready = Promise.all(loads).then(async () => {
    if (dead || early.size === panels.length) return;
    await prepare(); await warm();
    if (!dead) cards.forEach((c) => { c.spin.visible = true; });
  });
  let level = 0;
  return {
    ready, size, step, move,
    set(p: number, now = false) { at.want = p; if (now) { at.p = p; at.vel = 0; } },
    form(x: number) { at.form = x; },
    get hovered() { return hovered; },
    // Drag to turn a part
    hold(i: number) { held = i; },
    drag(dx: number, dy: number, secs: number) { const c = cards[held]; if (!c) return; c.turn += dx * 0.009; c.speed = clamp((dx * 0.009) / Math.max(secs, 0.008), -7, 7); c.tip = clamp(c.tip + dy * 0.006, -0.7, 0.7); },
    explode(i: number, on: boolean) { if (cards[i]) cards[i].open = on; },
    enter(i: number) { entering = i; enterT = 0; },
    // Where the labelled parts of a stop are on screen, in page pixels
    spots(stop: number) {
      const out: { x: number; y: number }[] = [], put = (q: THREE.Vector3) => { q.project(camera); out.push({ x: (q.x + 1) / 2 * w, y: (1 - q.y) / 2 * h }); };
      if (stop === 1) {
        const left = v2.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(-1.15).clone(); for (const [k, m] of [[5, 1], [8, 1], [0, 2]]) { const my = -m * MODULE, y = my + stack[k].at * 1.1 * (0.74 + 0.26 * Math.exp(-((my - 1 - shot.look) ** 2) / 9)) + (k === 5 ? 0.15 : 0); put(v.set(bendX(y), y, bendZ(y)).addScaledVector(left, k === 5 ? 0.75 : 1).addScaledVector(v2.copy(camera.position).setY(y).sub(v).normalize(), 0.7)); }
      } else for (const s of cards[stop - FIRST]?.points ?? []) { v.copy(s.p); if (s.c) v.addScaledVector(v2.copy(s.p).sub(s.c), cards[stop - FIRST].uBurst.value); put(s.o.localToWorld(v)); }
      return out;
    },
    get info() { return { ...renderer.info.render, level, p: at.p }; },
    // Called when frames take too long: drop resolution first, then real refraction, then reflections
    ease() {
      level++;
      if (level === 1) { scale = Math.min(scale, 1); size(); }
      else if (level === 2) { for (const m of [glass, slabMat]) { m.transmission = 0; m.transparent = true; m.opacity = 0.2; m.depthWrite = false; m.needsUpdate = true; } }
      else if (level === 3) { scale = 0.75; bloom.strength = 0.3; size(); }
      return level < 3;
    },
    destroy() {
      dead = true;
      scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
      pool.dispose(); junk.forEach((x) => x.dispose()); bloom.dispose(); composer.dispose(); target.dispose(); renderer.dispose();
    },
  };
}
