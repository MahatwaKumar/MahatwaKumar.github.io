// Parts shared by the home scene and the project scenes: studio light, materials, models and CAD loading.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { dieTextures, boardTextures, brushedTexture } from './textures';

export type Keep = <T extends { dispose(): void }>(x: T) => T;
export type Lamp = [string, number, number, number, number, number, number]; // colour, power, width, height, x, y, z

export function createKit(renderer: THREE.WebGLRenderer, scene: THREE.Scene, lite: boolean, keep: Keep, scan: { value: number }, lamps?: Lamp[], dark = '#05080d') {
  // Studio: black room with coloured strip lights, which is what the metal and glass reflect
  {
    const room = new THREE.Scene();
    const lamp = (c: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    room.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: dark, side: THREE.BackSide })));
    // Seen from the camera: +z is behind it, -x is left
    if (lamps) lamps.forEach((l) => lamp(...l)); else {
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
    }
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

  const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, bevel = 0.012): THREE.BufferGeometry => { const g = new RoundedBoxGeometry(w, h, d, 1, Math.min(bevel, h * 0.45)); g.translate(x, y, z); return g.index ? g.toNonIndexed() : g; };
  const merge = (g: THREE.BufferGeometry[]) => mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)));
  const ball = (x: number, y: number, z: number, s: number) => { const g = new THREE.SphereGeometry(s, lite ? 6 : 8, 5); g.translate(x, y, z); return g; };
  const grid = (nx: number, nz: number, w: number, d: number, f: (x: number, z: number) => THREE.BufferGeometry) => Array.from({ length: nx * nz }, (_, i) => f(((i % nx) / (nx - 1) - 0.5) * w, (Math.floor(i / nx) / (nz - 1) - 0.5) * d));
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
  const burst = (o: THREE.Object3D, amount: { value: number }, regions: number[][]) => {
    const all: THREE.Mesh[] = []; o.updateMatrixWorld(true); o.traverse((m) => { if (m instanceof THREE.Mesh) all.push(m); });
    const b = new THREE.Box3().setFromObject(o), mid = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()), q = new THREE.Vector3();
    const spots = regions.map(() => ({ o, p: new THREE.Vector3(), c: mid, n: 0 }));
    for (const m of all) {
      const pos = m.geometry.attributes.position, idx = m.geometry.index, n = pos.count, up = new Int32Array(n).map((_, k) => k), seen = new Map<string, number>();
      const root = (k: number) => { while (up[k] !== k) { up[k] = up[up[k]]; k = up[k]; } return k; };
      const world = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) {
        q.fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld); world.set([q.x, q.y, q.z], k * 3);
        const id = `${Math.round(q.x * 5e3)},${Math.round(q.y * 5e3)},${Math.round(q.z * 5e3)}`, was = seen.get(id); if (was === undefined) seen.set(id, k); else up[root(k)] = root(was);
        regions.forEach((w, j) => { const x = (q.x - b.min.x) / size.x, y = (q.y - b.min.y) / size.y, z = (q.z - b.min.z) / size.z; if (x >= w[0] && x <= w[1] && y >= w[2] && y <= w[3] && z >= w[4] && z <= w[5]) { spots[j].p.add(q); spots[j].n++; } });
      }
      if (idx) for (let k = 0; k < idx.count; k += 3) { const a = root(idx.getX(k)); up[root(idx.getX(k + 1))] = a; up[root(idx.getX(k + 2))] = root(a); }
      const box3 = new Map<number, THREE.Box3>(); for (let k = 0; k < n; k++) { const w = root(k); let x = box3.get(w); if (!x) box3.set(w, (x = new THREE.Box3())); x.expandByPoint(q.fromArray(world, k * 3)); }
      const inv = new THREE.Matrix3().setFromMatrix4(m.matrixWorld.clone().invert()), moves = new Map<number, THREE.Vector3>(); box3.forEach((x, w) => moves.set(w, x.getCenter(new THREE.Vector3()).sub(mid).applyMatrix3(inv)));
      const out = new Float32Array(n * 3); for (let k = 0; k < n; k++) moves.get(root(k))!.toArray(out, k * 3);
      m.geometry.setAttribute('aBurst', new THREE.BufferAttribute(out, 3));
      const mat = m.material as THREE.Material;
      mat.onBeforeCompile = (p) => { p.uniforms.uBurst = amount; p.vertexShader = 'attribute vec3 aBurst; uniform float uBurst;\n' + p.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += aBurst * uBurst;'); };
      mat.customProgramCacheKey = () => 'burst';
    }
    spots.forEach((w) => { w.p.divideScalar(Math.max(1, w.n)); });
    return spots;
  };
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const cad = async (url: string) => {
    const { scene: o } = await gltf.loadAsync(url);
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      keep(m.geometry);
      const s = m.material as THREE.MeshStandardMaterial, hsl = s.color.getHSL({ h: 0, s: 0, l: 0 });
      m.material = phys({ color: s.color, metalness: hsl.s < 0.2 ? 0.85 : 0.25, roughness: hsl.l < 0.2 ? 0.42 : 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15, side: THREE.DoubleSide, envMapIntensity: 1.3 });
      s.dispose();
    });
    return o;
  };
  return { key, rim, ember, die, memory, board, brushed, phys, swept, copper, polished, gold, silicon, dram, carrier, pcb, glass, box, merge, ball, grid, unit, mesh, makers, burst, cad };
}
