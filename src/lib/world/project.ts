// The world behind one project page. Each project has its own setting (looks.ts), route and set pieces:
// finned copper for the lid, memory dies for the HBM study, cells and channel plates for the battery,
// and the real CAD at a large scale for the arm and the exosuit. It is an illustration, not to scale.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import * as sh from './shaders';
import { random } from './textures';
import { createKit } from './kit';
import { aim, type Dive } from './dives';
import { looks, setting, skyShader, type Kind } from './looks';

export type { Kind };
export interface ProjectOptions { kind: Kind; lite: boolean; model?: string; images: Record<string, string>; stops: number; arrive: boolean }

const { lerp, clamp, damp } = THREE.MathUtils;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
interface Shot { a: number; r: number; y: number; look: number; side: number; x?: number; z?: number }
interface Piece { root: THREE.Group; spin: THREE.Group; layers: { o: THREE.Object3D; y: number }[]; mid: number; burst: number; want: number; turn: number; speed: number; sway: number }

export async function createProject(canvas: HTMLCanvasElement, { kind, lite, model, images, stops, arrive }: ProjectOptions) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  if (info && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) { renderer.dispose(); throw new Error('No graphics hardware'); }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; const L = looks[kind]; renderer.toneMappingExposure = L.exposure;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 90), r = random(23);
  const time = { value: 0 }, scan = { value: -999 }, junk: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { junk.push(x); return x; };
  let dead = false;
  const kit = createKit(renderer, scene, lite, keep, scan, L.lamps, L.room), { key, rim, ember, phys, copper, polished, gold, silicon, dram, carrier, pcb, brushed, box, merge, grid, unit, mesh, makers, memory } = kit;
  const cadKind = kind === 'arm' || kind === 'exosuit', LAST = stops - 1, GAP = L.gap, axis = new THREE.Vector3(...L.axis), spot = (k: number) => axis.clone().multiplyScalar(GAP * k);
  rim.color.set(L.rim); ember.color.set(L.ember);

  // Pictures of results, laid on the parts they belong to
  const pictures: Record<string, THREE.Texture> = {};
  await Promise.all(Object.entries(images).map(async ([k, url]) => { try { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; pictures[k] = keep(t); } catch { /* the part stays plain */ } }));
  // A flat result map on a metal tile
  const tile = (pic: string, w: number, d: number, base: THREE.Material = carrier) => {
    const g = new THREE.Group(); g.add(mesh(box(w + 0.12, 0.1, d + 0.12, 0, -0.06, 0, 0.03), base));
    const p = mesh(new THREE.PlaneGeometry(w, d), keep(new THREE.MeshBasicMaterial(pictures[pic] ? { map: pictures[pic], color: '#d2d2d2' } : { color: '#222a36' })), 0.002); p.rotation.x = -Math.PI / 2; g.add(p); return g;
  };
  const put = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };

  // Coolant drawn as dashes running along a thin line
  const short = keep(new THREE.ShaderMaterial({ uniforms: { uTime: time, uC: { value: new THREE.Color(L.flow[0]) }, uH: { value: new THREE.Color(L.flow[1]) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime; uniform vec3 uC, uH; varying vec2 vUv; void main() { float d = fract(vUv.x * 5.0 - uTime * 0.7); gl_FragColor = vec4(mix(uC, uH, vUv.x) * (0.16 + 1.5 * smoothstep(0.3, 1.0, d)) * smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x), 1.0); }' }));
  const tube = (pts: number[][], w: number, m: THREE.Material = short, seg = 90) => new THREE.Mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...(p as [number, number, number])))), seg, w, 6)), m);

  const fins = (w: number, d: number, h: number, n: number, x = 0, y = 0, z = 0) => Array.from({ length: n }, (_, i) => box(w, h, d / n * 0.46, x, y + h / 2, z + (i / (n - 1) - 0.5) * d * 0.96, 0.004));
  const glow = (c: string, k: number) => keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }));
  const grease = phys({ color: '#f2c64a', metalness: 0.1, roughness: 0.5, emissive: '#c77a10', emissiveIntensity: 0.55 });
  const orange = phys({ color: '#d4561c', metalness: 0, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const alu = phys({ color: '#98a2ae', metalness: 1, roughness: 0.42, roughnessMap: brushed });
  const water = phys({ color: '#35d6ff', emissive: '#0a8fd0', emissiveIntensity: 0.9, transparent: true, opacity: 0.42, roughness: 0.03, metalness: 0, clearcoat: 1, depthWrite: false });
  const hot = glow('#ff7a1f', 4);
  const warmDram = (c: string, k: number) => phys({ map: memory.map, emissiveMap: memory.map, color: '#ffffff', emissive: c, emissiveIntensity: k, metalness: 0.6, roughness: 0.22, clearcoat: 1 });
  const towers = (spots: number[][], n: number, s: number, gap: number) => merge(spots.flatMap(([x, z]) => Array.from({ length: n }, (_, k) => box(s, gap * 0.5, s, x, k * gap, z, 0.01))));

  // ---- Set pieces, top to bottom. Children are layers that move apart when a piece opens. ----
  const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
  const n0 = lite ? 22 : 40;
  const pieces: Record<'lid' | 'hbm' | 'battery', (() => { o: THREE.Object3D; size: number; open?: number; tilt?: number })[]> = {
    lid: [
      () => ({ o: makers.lid(), size: 4.3 }),
      // The usual sandwich: cold plate, grease, lid, grease, chip
      () => ({ o: group(mesh(merge([box(6, 0.6, 5.2), ...fins(5.6, 5, 1, n0, 0, 0.3)]), copper, 3.4), mesh(box(5.7, 0.07, 4.9), grease, 2.45), mesh(box(6, 0.8, 5.2, 0, 0, 0, 0.05), polished, 1.6), mesh(box(3.3, 0.06, 3.3), grease, 0.75), mesh(box(3.2, 0.32, 3.2), silicon, 0.3), mesh(box(6.4, 0.2, 5.6), pcb, -0.35)), size: 4.2, open: 0.45 }),
      // Fins cut into the lid itself: two layers fewer
      () => ({ o: group(mesh(merge([box(6, 0.6, 5.2), ...fins(5.6, 5, 1, n0, 0, 0.3)]), copper, 1.5), mesh(box(3.3, 0.06, 3.3), grease, 0.75), mesh(box(3.2, 0.32, 3.2), silicon, 0.3), mesh(box(6.4, 0.2, 5.6), pcb, -0.35)), size: 4.2, open: 0.7 }),
      // The two simulated temperature maps, standard plate above and microchannel lid below
      () => ({ o: group(put(tile('map1', 5, 4.69, copper), 0, 2.3, 0), put(tile('map2', 5, 4.69, copper), 0, -2.3, 0)), size: 3.3, tilt: 0.95 }),
      () => { const o = makers.lid(); o.children.forEach((c) => { c.position.y *= 0.28; }); return { o, size: 4.2 }; },
      () => ({ o: group(mesh(merge([box(9, 0.7, 6), ...fins(8.8, 5.8, 2.6, lite ? 9 : 13, 0, 0.35)]), copper), ...Array.from({ length: lite ? 12 : 26 }, (_, i) => { const n = lite ? 9 : 13, lane = ((i % (n - 1)) + 0.5) / (n - 1) - 0.5; const z = lane * 5.8 * 0.96, y = 0.6 + r() * 1.9; return tube([[-5.6, y, z], [-2, y + 0.1, z + 0.03], [2, y - 0.1, z - 0.03], [5.6, y, z]], 0.035 + r() * 0.03); })), size: 5.2 }),
      () => ({ o: makers.lid(), size: 4.3 }),
    ],
    hbm: [
      () => ({ o: makers.hbm(), size: 4.3 }),
      // One memory stack, with its copper vias
      () => ({ o: group(...Array.from({ length: 9 }, (_, k) => mesh(box(3.2, 0.16, 3.2, 0, 0, 0, 0.02), k ? warmDram(k < 5 ? '#ff5a1c' : '#9a3cff', 3.2) : carrier, k * 0.42)), mesh(merge(grid(7, 7, 2.5, 2.5, (a, b) => { const q = new THREE.CylinderGeometry(0.045, 0.045, 3.3, 6); q.translate(a, 0, b); return q; })), gold, 1.68)), size: 3.9, open: 0.25 }),
      // The layers between the chip and the coolant
      () => ({ o: group(mesh(merge([box(6, 0.45, 5), ...fins(5.6, 4.8, 0.9, n0, 0, 0.22)]), copper, 3.3), mesh(box(5.8, 0.06, 4.8), grease, 2.6), mesh(box(6, 0.5, 5, 0, 0, 0, 0.04), polished, 2), mesh(merge([box(2.9, 0.06, 2.9), ...[-2.1, 2.1].flatMap((x) => [-0.6, 0.6].map((z) => box(1.1, 0.06, 1.1, x, 0, z)))]), grease, 1.3), mesh(towers([[-2.1, -0.6], [-2.1, 0.6], [2.1, -0.6], [2.1, 0.6]], 6, 1.05, 0.12), dram, 0.35), mesh(box(2.83, 0.6, 2.83), silicon, 0.6), mesh(box(6.4, 0.2, 5.4), pcb, -0.1)), size: 4.2, open: 0.5 }),
      // Simulated temperatures on the chip and its memory, with coolant crossing from left to right
      () => ({ o: group(put(tile('map1', 2.9, 2.9), 0, 0, 0), ...[-0.64, 0.64].flatMap((z) => [put(tile('map2', 1.14, 1.14), -2.2, 0, z), put(tile('map3', 1.14, 1.14), 2.2, 0, z)]), ...Array.from({ length: lite ? 8 : 16 }, (_, i, ) => { const z = (i / (lite ? 7 : 15) - 0.5) * 3, y = 0.75 + 0.12 * Math.sin(i * 2.4); return tube([[-4, y + 0.3, z], [-1.5, y, z], [1.5, y, z], [4, y + 0.3, z]], 0.016); })), size: 4.3, tilt: 0.72 }),
      // Eight stacks: the corner stacks run cooler than the middle ones
      () => ({ o: group(mesh(box(2.6, 0.5, 3.3), silicon, 0.3), ...([['#c43a6a', -2, [-1.95, 1.95]], ['#e04a4a', -2, [-0.65, 0.65]], ['#ff6a24', 2, [-1.95, 1.95]], ['#ffa51c', 2, [-0.65, 0.65]]] as [string, number, number[]][]).map(([c, x, zs]) => mesh(towers(zs.map((z) => [x, z]), 7, 1.1, 0.15), warmDram(c, 4.5), 0.15)), mesh(box(5.8, 0.12, 5.6), carrier, -0.05), mesh(box(6.4, 0.2, 6.2), pcb, -0.4)), size: 4.3, open: 0.15 }),
      () => ({ o: group(...Array.from({ length: 13 }, (_, k) => mesh(box(4, 0.13, 4, 0, 0, 0, 0.02), k % 3 ? dram : warmDram(k < 7 ? '#ff5a1c' : '#7a3cff', 3.5), k * 0.5)), mesh(merge(grid(8, 8, 3.3, 3.3, (a, b) => { const q = new THREE.CylinderGeometry(0.05, 0.05, 6.1, 6); q.translate(a, 0, b); return q; })), gold, 3)), size: 5.4 }),
      () => ({ o: makers.hbm(), size: 4.3 }),
    ],
    battery: [
      () => ({ o: makers.battery(), size: 4.6 }),
      // Cells that heat each other up
      () => ({ o: group(mesh(merge([-3, -1.8, -0.6, 0.6, 1.8, 3].map((x) => box(1, 2.6, 2.7, x, 0, 0, 0.06))), alu, 1.4), mesh(merge([-3, -1.8, -0.6, 0.6, 1.8, 3].flatMap((x) => [-0.7, 0.7].map((z) => box(0.34, 0.1, 0.34, x, 0, z)))), gold, 2.74), mesh(merge([-2.4, -1.2, 0, 1.2, 2.4].map((x) => box(0.05, 2.2, 2.3, x, 0, 0, 0.005))), hot, 1.4), mesh(box(7.4, 0.14, 3.2), alu, -0.1)), size: 4.3, open: 0.2 }),
      // Three channel plates: serpentine, parallel and pin-fin
      () => {
        const tray = (inner: THREE.BufferGeometry[]) => merge([box(6.6, 0.16, 4.2, 0, -0.16, 0), ...[-1, 1].map((s) => box(6.6, 0.34, 0.26, 0, 0.05, s * 1.97)), ...[-1, 1].map((s) => box(0.26, 0.34, 3.7, s * 3.17, 0.05, 0)), ...inner]);
        const pins = Array.from({ length: lite ? 120 : 231 }, (_, i) => { const nx = lite ? 15 : 21, c = i % nx, q = Math.floor(i / nx), g = new THREE.CylinderGeometry(0.06, 0.06, 0.3, 6); g.translate((c / (nx - 1) - 0.5) * 5.6, 0.05, (q / (lite ? 7 : 10) - 0.5) * 3.2 + (c % 2 ? 0.08 : -0.08)); return g; });
        const plate = (g: THREE.BufferGeometry, y: number) => { const o = group(mesh(g, orange), mesh(box(6.1, 0.14, 3.7, 0, -0.02, 0, 0.01), water)); o.position.y = y; return o; };
        return { o: group(plate(tray(Array.from({ length: 9 }, (_, k) => box(5.5, 0.3, 0.1, k % 2 ? 0.34 : -0.34, 0.05, (k - 4) * 0.38))), 2.5), plate(tray(Array.from({ length: 9 }, (_, k) => box(4.9, 0.3, 0.1, 0, 0.05, (k - 4) * 0.38))), 0), plate(tray(pins), -2.5)), size: 4, tilt: 0.66 };
      },
      // Simulated sheet temperatures for the three layouts, on one scale
      () => ({ o: group(put(tile('map1', 5, 3.36, alu), 0, 3.1, 0), put(tile('map2', 5, 3.36, alu), 0, 0, 0), put(tile('map3', 5, 3.36, alu), 0, -3.1, 0)), size: 3.7, tilt: 0.9 }),
      // Pin-fin plate under its simulated flow
      () => ({ o: group(put(tile('speed', 5.6, 3.2, orange), 0, 1.9, 0), (() => { const o = makers.battery(); o.children.slice(3).forEach((c) => { c.visible = false; }); o.scale.setScalar(0.8); return o; })()), size: 4.4, tilt: 0.7 }),
      () => { const o = makers.battery(); o.children[3].position.y = 1.5; o.children[4].position.y = 0.25; return { o, size: 4.6 }; },
      () => ({ o: makers.battery(), size: 4.6 }),
    ],
  };

  const stations: Piece[] = [];
  const station = (k: number, o: THREE.Object3D, size: number, open = 0, tilt = 0.5) => {
    const root = new THREE.Group(), spin = new THREE.Group(); root.position.copy(spot(k)); root.rotation.x = tilt; root.add(spin); scene.add(root);
    const layers = o.children.map((c) => ({ o: c, y: c.position.y })); spin.add(unit(o, size));
    const s: Piece = { root, spin, layers, mid: -o.position.y, burst: 0, want: open, turn: 0, speed: 0, sway: 0.35 }; stations[k] = s; return s;
  };

  let hero: THREE.Object3D, end: THREE.Object3D, dive: Dive, cadSize = new THREE.Vector3(1, 1, 1);
  const uBurst = { value: 0 }, body = new THREE.Group(), BODY = 15, bodyY = -2;
  const list: Shot[] = [];
  if (!cadKind) {
    const made = pieces[kind as 'lid'];
    for (let k = 0; k < stops; k++) {
      const p = made[k === LAST ? 6 : Math.min(k, 5)]();
      station(k, p.o, p.size, p.open ?? 0, p.tilt ?? 0.5); if (!k) hero = p.o; if (k === LAST) end = p.o;
      const inside = k === 5 && k !== LAST;
      const c = spot(k); list.push({ a: L.turn(k), x: c.x, z: c.z, r: inside ? 6.4 : 9.4, y: c.y + (inside ? 1.6 : 0.6), look: c.y + 0.05, side: inside ? 0.29 : 0.245 });
    }
    dive = aim(hero!, kind)!;
  } else {
    // The real CAD, scaled up, is the spine: the camera works its way down it
    const o = await kit.cad(model!); if (dead) throw new Error('left');
    kit.burst(o, uBurst, []); const b = new THREE.Box3().setFromObject(o); cadSize = b.getSize(new THREE.Vector3());
    body.add(unit(o, BODY)); body.position.y = bodyY; scene.add(body); hero = end = o; dive = aim(o, kind)!;
    const f = (q: number) => bodyY + (q - 0.5) * BODY * (cadSize.y / Math.max(cadSize.x, cadSize.y, cadSize.z));
    const path: [number, number, number][] = kind === 'arm'
      ? [[0.5, 29, 0.4], [0.9, 9.5, 1.5], [0.5, 27, 2.7], [0.55, 12, 3.9], [0.32, 12, 5.1], [0.1, 10.5, 6.2]]
      : [[0.5, 30, 0.4], [0.93, 9, 1.5], [0.5, 29, 2.7], [0.42, 11, 3.9], [0.2, 12, 5.1], [0.3, 9.5, 6.2]];
    for (let k = 0; k < stops; k++) { const [q, rad, a] = k === LAST ? [0.5, 29, 7.1] : path[Math.min(k, 5)]; list.push({ a, r: rad, y: f(q) + rad * 0.07, look: f(q), side: 0.235, x: 0, z: 0 }); }
    // Aim at the part itself, not at the middle of the box: average the surface near each height
    const at = new THREE.Vector3(), sum = new THREE.Vector3(); body.updateMatrixWorld(true);
    for (const s of list) { let c = 0; sum.set(0, 0, 0); if (s.r < 20) o.traverse((m) => { if (!(m instanceof THREE.Mesh)) return; const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k += 7) { at.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld); if (Math.abs(at.y - s.look) < 1.3) { sum.add(at); c++; } } }); if (c) { s.x = sum.x / c; s.z = sum.z / c; } }
  }
  const ends = [0, L.axis[1] * GAP * LAST], top = Math.max(...ends) + 4, low = Math.min(...ends) - 5, span = top - low;

  // ---- The spine between the set pieces ----
  const links: { m: THREE.InstancedMesh; step: number; off: number; turn: number; size: number }[] = [];
  const link = (geo: THREE.BufferGeometry, mat: THREE.Material, step: number, off = 0, turn = 0.2, size = 1) => { const m = new THREE.InstancedMesh(keep(geo), mat, Math.ceil(span / step) + 1); m.frustumCulled = false; scene.add(m); links.push({ m, step, off, turn, size }); };
  if (kind === 'lid') { link(merge([box(2.3, 0.12, 2), ...fins(2.1, 1.9, 0.34, lite ? 16 : 26, 0, 0.06)]), copper, 1.1, 0, 0.16); link(box(1.1, 0.06, 1.1, 0, 0, 0, 0.006), silicon, 1.1, 0.42, 0.16); }
  if (kind === 'hbm') { link(box(1.9, 0.06, 1.9, 0, 0, 0, 0.008), dram, 0.24, 0, 0.012); link(merge(grid(5, 5, 1.4, 1.4, (a, b) => { const q = new THREE.CylinderGeometry(0.025, 0.025, 0.24, 5); q.translate(a, 0.12, b); return q; })), gold, 0.24, 0, 0.012); }
  // ---- The setting: backdrop and moving effects made for this project ----
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(60, 48, 32)), keep(new THREE.ShaderMaterial({ uniforms: { uTime: time }, vertexShader: sh.skyVertex, fragmentShader: skyShader(kind), side: THREE.BackSide, depthWrite: false }))); dome.renderOrder = -10; scene.add(dome);
  const live = setting(kind, { scene, lite, keep, time, r, end: GAP * LAST, floor: bodyY - BODY * (cadSize.y / Math.max(cadSize.x, cadSize.y, cadSize.z)) / 2 - 0.02, points: list.map((s) => new THREE.Vector3(s.x ?? 0, s.look, s.z ?? 0)), orange });

  // ---- Finishing ----
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lite ? 2 : 4 }), composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), L.bloom, 0.65, 1), last = new ShaderPass(sh.finish);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new ShaderPass(sh.clean)); composer.addPass(bloom); composer.addPass(last); composer.addPass(new OutputPass());
  let w = 1, h = 1, scale = Math.min(devicePixelRatio, lite ? 1.3 : 1.5), tall = false, lens = 35;
  const size = () => {
    const host = canvas.parentElement!; w = host.clientWidth || 1; h = host.clientHeight || 1; tall = w < 900 || w / h < 1;
    const dpr = Math.min(scale, Math.sqrt((lite ? 1.4e6 : 3e6) / (w * h))); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h);
    camera.aspect = w / h; lens = tall ? 48 : w / h < 1.5 ? 40 : 35; last.uniforms.uSplit.value = 0;
  };

  const at = { p: 0, want: 0, vel: 0, in: arrive ? 0 : 1, drift: 0, go: -1, wait: 0 }, mouse = new THREE.Vector2(), ease = new THREE.Vector2(), v = new THREE.Vector3(), o3 = new THREE.Object3D(), centre = new THREE.Vector3();
  const from = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(); let held = false, apart = false;
  const between = (p: number) => {
    const i = clamp(Math.floor(p), 0, list.length - 2), t = clamp(p - i, 0, 1), k = lerp(t * t * (3 - 2 * t), t, 0.22), a = list[i], b = list[i + 1], s = { a: 0, r: 0, y: 0, look: 0, side: 0, x: 0, z: 0 };
    for (const q of ['a', 'r', 'y', 'look', 'side'] as const) s[q] = lerp(a[q], b[q], k); s.x = lerp(a.x ?? 0, b.x ?? 0, k); s.z = lerp(a.z ?? 0, b.z ?? 0, k);
    if (kind === 'lid') s.r -= Math.sin(t * Math.PI) * 3; // in close to the layers on the way down
    if (kind === 'hbm') s.r += Math.sin(t * Math.PI) * 2; // stand back while rising through a floor
    if (kind === 'battery') { s.y += Math.sin(t * Math.PI) * 1.5; s.look -= Math.sin(t * Math.PI) * 1.9; } // look down at the pins while gliding
    return s;
  };
  const creep = () => 1 - Math.exp(-at.wait * 0.35);
  const step = (dt: number) => {
    time.value += dt; const t = time.value, was = at.p;
    at.p = damp(at.p, at.want, at.go >= 0 ? 7 : 3.6, dt); at.vel = damp(at.vel, clamp((at.p - was) / Math.max(dt, 0.001), -2.5, 2.5), 5, dt);
    if (at.in < 1) { at.in = Math.min(1, at.in + dt / 3.4); if (at.want > 0.3) at.in = Math.min(1, at.in + dt); }
    const s = between(at.p), out = at.in ** 2 * (3 - 2 * at.in), near = clamp(Math.round(at.p), 0, LAST);
    ease.x = damp(ease.x, mouse.x, 3, dt); ease.y = damp(ease.y, mouse.y, 3, dt);

    stations.forEach((q, k) => {
      const d = at.p - k; q.root.visible = Math.abs(d) < 1.6; if (!q.root.visible) return;
      if (!(held && near === k)) { q.turn += q.speed * dt; q.speed = damp(q.speed, 0, 2.2, dt); }
      q.spin.rotation.y = list[k].a + 0.5 + q.turn + q.sway * Math.sin(t * 0.3 + k) * out + d * 0.9;
      q.burst = damp(q.burst, (k === 0 && apart ? 1 : q.want) * smooth(0.95, 0.15, Math.abs(d)), 3, dt);
      for (const l of q.layers) l.o.position.y = l.y + (l.y - q.mid) * q.burst * 0.8;
      q.root.scale.setScalar(Math.max(0.001, smooth(1.5, 0.7, Math.abs(d)) * (1 - 0.2 * (k === 0 && apart ? q.burst : 0))));
      // Tilt towards the camera wherever it is
      q.root.rotation.set(0, 0, 0); q.root.rotateOnWorldAxis(v.set(Math.cos(list[k].a), 0, -Math.sin(list[k].a)), tilts[k]); q.root.position.copy(spot(k)); if (kind === 'battery') { q.root.position.y += 0.16 * Math.sin(t * 0.8 + k); q.root.rotateZ(0.025 * Math.sin(t * 0.6 + k)); }
    });
    if (cadKind) {
      if (!held) { turnBody += speedBody * dt; speedBody = damp(speedBody, 0, 2.2, dt); }
      body.rotation.y = turnBody + 0.1 * Math.sin(t * 0.2) * out;
      uBurst.value = damp(uBurst.value, Math.max(apart && at.p < 0.6 ? 0.62 : 0, 0.55 * smooth(0.75, 0.15, Math.abs(at.p - 2))), 3, dt);
    }
    links.forEach((l) => {
      let n = 0;
      for (let y = top - l.off; y > low; y -= l.step) {
        if (Math.abs(y - s.look) > 10) continue;
        const k = clamp(Math.round(y / GAP * L.axis[1]), 0, LAST), d = Math.abs(y - GAP * k * L.axis[1]), grow = smooth(2.5, 3.5, d); if (grow < 0.02) continue;
        o3.position.set(0, y, 0); o3.rotation.set(0, (y / l.step) * l.turn + t * 0.06, 0); o3.scale.set(grow, 1, grow); o3.updateMatrix(); l.m.setMatrixAt(n++, o3.matrix);
      }
      l.m.count = n; l.m.instanceMatrix.needsUpdate = true;
    });

    const a = s.a + ease.x * 0.09 + Math.sin(t * 0.16) * 0.03, far = s.r * (tall ? 1.28 : w / h < 1.5 ? 1.14 : 1);
    camera.position.set(s.x + Math.sin(a) * far, s.y + ease.y * -0.35 + Math.sin(t * 0.21) * 0.08, s.z + Math.cos(a) * far); camera.up.set(0, 1, 0); camera.lookAt(s.x, s.look, s.z); if (kind === 'lid' || kind === 'battery') camera.rotateZ(at.vel * 0.018);
    camera.fov = lens; camera.near = 0.1; let shift = 1;
    if (out < 1) {
      // Arriving: start inside the part, where the home page left off, then back out of it
      hero.updateWorldMatrix(true, false); const k = smooth(0.12, 1, at.in), z = smooth(0, 0.6, at.in);
      q1.copy(camera.quaternion); from.copy(camera.position); dive.place(hero, z, at.drift, v, q2); camera.position.copy(v).lerp(from, k * k); camera.quaternion.slerpQuaternions(q2, q1, smooth(0.2, 0.95, at.in));
      camera.fov = lerp(dive.fov, lens, k); camera.near = lerp(0.003, 0.1, k ** 4); shift = smooth(0, 0.5, at.in);
    }
    if (at.go >= 0) {
      // Leaving: the way in, run backwards. Into the part, to the exact view the home page zooms out from
      at.go += dt / 1.75; const g = Math.min(1, at.go), body = at.want > LAST / 2 ? end : hero; at.wait = Math.max(0, at.go - 1);
      body.updateWorldMatrix(true, false); dive.place(body, 1 - smooth(0.3, 1, g), creep(), v, q2);
      camera.position.lerp(v, smooth(0.08, 0.66, g)); camera.quaternion.slerp(q2, smooth(0.12, 0.78, g));
      camera.fov = lerp(camera.fov, dive.fov, smooth(0.2, 1, g)); camera.near = lerp(0.1, 0.003, smooth(0.2, 0.9, g)); shift *= 1 - smooth(0, 1, g);
    }
    camera.setViewOffset(w, h, tall ? 0 : -s.side * w * shift, tall ? h * 0.1 * shift : 0, w, h);
    dome.position.copy(camera.position);
    key.intensity = 1.3; key.position.set(camera.position.x + 2, s.look + 7, camera.position.z + 3); key.target.position.set(s.x, s.look, s.z);
    const u = cadKind ? 1.7 : 1; rim.intensity = 6.5 * u * u * L.lights; rim.distance = 16 * u; ember.intensity = 5.5 * u * u * L.lights; ember.distance = 13 * u;
    rim.position.set(s.x + Math.sin(a + 2.2) * 4.4 * u, s.look + 1.8, s.z + Math.cos(a + 2.2) * 4.4 * u); ember.position.set(s.x + Math.sin(a - 1.1) * 3.9 * u, s.look - 1.8, s.z + Math.cos(a - 1.1) * 3.9 * u);
    scene.environmentRotation.y = a + 0.12 * Math.sin(t * 0.23); silicon.emissiveIntensity = 2.6 + 0.8 * Math.sin(t * 1.3);
    live({ at: centre.set(s.x, s.look, s.z), t, dt, p: at.p, vel: at.vel }); last.uniforms.uTime.value = t;
    composer.render(dt);
  };
  const tilts = Array.from({ length: stops }, (_, k) => stations[k]?.root.rotation.x ?? 0.5); let turnBody = 0, speedBody = 0;

  // Compile in the background and visit every stop once while hidden, so nothing stutters later
  size(); renderer.setRenderTarget(target); await renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(null);
  const arriveAt = at.in; at.in = 1;
  for (let k = LAST; k >= 0; k--) { if (dead) break; at.p = at.want = k; step(0.0001); await new Promise((q) => setTimeout(q)); }
  at.in = arriveAt; time.value = 0;
  let level = 0;
  return {
    size, step,
    set(p: number, now = false) { at.want = p; if (now) at.p = p; },
    drift(x: number) { at.drift = x; },
    /** Fly into the part at whichever end of the page is nearer */
    leave() { apart = false; held = false; at.in = 1; at.want = at.want > LAST / 2 ? LAST : 0; at.go = 0; },
    stay() { at.go = -1; at.wait = 0; },
    get creep() { return creep(); },
    skip() { at.in = 1; },
    move(x: number, y: number) { mouse.set(x, y); },
    hold(on: boolean) { held = on; },
    drag(dx: number, secs: number) { const k = dx * 0.008, fast = clamp(k / Math.max(secs, 0.008), -6, 6), q = stations[clamp(Math.round(at.p), 0, LAST)]; if (cadKind) { turnBody += k; speedBody = fast; } else if (q) { q.turn += k; q.speed = fast; } },
    explode(on: boolean) { apart = on; },
    get info() { return { ...renderer.info.render, level, p: at.p, in: at.in }; },
    ease() { level++; if (level === 1) { scale = Math.min(scale, 1); size(); } else if (level === 2) { bloom.enabled = false; } else if (level === 3) { scale = 0.7; size(); } return level < 3; },
    destroy() { dead = true; scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); }); junk.forEach((x) => x.dispose()); bloom.dispose(); composer.dispose(); target.dispose(); renderer.dispose(); },
  };
}
