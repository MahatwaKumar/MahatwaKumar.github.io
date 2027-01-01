// Home page 3D model: a cold plate on a processor with four memory (HBM) stacks.
// Plan dimensions follow the four-stack package in the HBM project (60 x 50 mm lid).
// Thicknesses and fin count are changed so the layers can be seen.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface Box { size: [number, number, number]; at: [number, number, number]; color: string; metal?: number; rough?: number }
interface Layer { half: [number, number]; y: number; boxes: Box[] }

const COPPER = '#b4602f';
const S = 0.1; // mm to scene units
const STACKS: [number, number][] = [[-20.6, -6], [-20.6, 6], [20.6, -6], [20.6, 6]];
const FINS = 34;

function buildLayers(): Layer[] {
  const layers: Layer[] = [];
  let y = 0;
  const add = (thick: number, half: [number, number], make: (y0: number) => Box[]) => {
    layers.push({ half, y: y + thick / 2, boxes: make(y) });
    y += thick;
  };
  const slab = (w: number, d: number, h: number, color: string, metal = 0, rough = 0.6) => (y0: number): Box[] =>
    [{ size: [w, h, d], at: [0, y0 + h / 2, 0], color, metal, rough }];

  add(1.8, [33, 28], slab(66, 56, 1.8, '#2e6b5e', 0, 0.7)); // substrate
  add(2.6, [26.1, 14.2], (y0) => {
    const b: Box[] = [{ size: [28.3, 2.2, 28.3], at: [0, y0 + 1.1, 0], color: '#3d4f6e', metal: 0.3, rough: 0.35 }];
    for (const x of [-10.9, -4.9, 4.9, 10.9]) for (const z of [-6.9, 6.9]) b.push({ size: [5.5, 0.4, 13.4], at: [x, y0 + 2.4, z], color: '#f0935a', metal: 0.1, rough: 0.5 });
    for (const [x, z] of STACKS) for (let i = 0; i < 6; i++) b.push({ size: [11, 0.3, 11], at: [x, y0 + 0.2 + i * 0.44, z], color: i % 2 ? '#bdeee8' : '#16a79c', rough: 0.45 });
    return b;
  });
  add(0.7, [26.1, 14.2], (y0) => [
    { size: [28.3, 0.7, 28.3], at: [0, y0 + 0.35, 0], color: '#8d9bb0', rough: 0.9 },
    ...STACKS.map(([x, z]): Box => ({ size: [11, 0.7, 11], at: [x, y0 + 0.35, z], color: '#8d9bb0', rough: 0.9 })),
  ]);
  add(2.5, [30, 25], slab(60, 50, 2.5, COPPER, 0.85, 0.34)); // lid
  add(0.7, [30, 25], slab(60, 50, 0.7, '#8d9bb0', 0, 0.9)); // second interface
  add(1.8, [30, 25], slab(60, 50, 1.8, COPPER, 0.85, 0.34)); // plate base
  add(5, [28, 22], (y0) => Array.from({ length: FINS }, (_, i): Box => ({ size: [56, 5, 0.6], at: [0, y0 + 2.5, -21.7 + (i * 43.4) / (FINS - 1)], color: '#c06a38', metal: 0.8, rough: 0.36 })));
  return layers;
}

// Evenly spread random points over the faces of a set of boxes.
function sample(boxes: Box[], n: number): { p: number[]; c: number[] } {
  const faces: { box: Box; axis: number; sign: number }[] = [];
  const cumulative: number[] = [];
  let area = 0;
  for (const box of boxes) for (let axis = 0; axis < 3; axis++) for (const sign of [-1, 1]) {
    area += box.size[(axis + 1) % 3] * box.size[(axis + 2) % 3];
    faces.push({ box, axis, sign });
    cumulative.push(area);
  }
  const p: number[] = [];
  const c: number[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const r = Math.random() * area;
    const { box, axis, sign } = faces[cumulative.findIndex((a) => a >= r)];
    const v = box.size.map((s, k) => box.at[k] + (k === axis ? (sign * s) / 2 : (Math.random() - 0.5) * s));
    p.push(v[0] * S, v[1] * S, v[2] * S);
    color.set(box.color);
    const shade = 0.85 + Math.random() * 0.5;
    c.push(color.r * shade, color.g * shade, color.b * shade);
  }
  return { p, c };
}

const pointVertex = /* glsl */ `
  attribute vec3 aColor; attribute vec3 aRand; attribute float aLift;
  uniform float uExplode, uScatter, uTime, uSize, uHover, uAspect, uTone, uGlow, uAll, uRadius, uMax; uniform vec2 uMouse;
  varying vec3 vColor;
  void main() {
    vec3 p = position;
    p.y += aLift * uExplode;
    float a = uScatter * (1.5 + aRand.y * 2.0);
    p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
    p += aRand * uScatter * 2.0 + 0.025 * sin(uTime * 1.3 + aRand.zxy * 20.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * mv;
    vec2 d = clip.xy / clip.w - uMouse;
    d.x *= uAspect;
    float near = smoothstep(uRadius, uRadius * 0.55, length(d)) * uHover;
    mv.xyz += vec3(normalize(d + 0.0001) * 0.12 + aRand.xy * 0.22, 0.5 * aRand.z) * near;
    gl_Position = projectionMatrix * mv;
    // Only points under the cursor show (all of them while the model is forming)
    if (aRand.x * 0.5 + 0.5 > max(uAll, near)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = min(uMax, uSize * (0.75 + 0.5 * abs(aRand.z)) / -mv.z);
    vColor = aColor * uTone * (1.0 + near * uGlow);
  }`;
const pointFragment = /* glsl */ `
  varying vec3 vColor;
  void main() {
    if (length(gl_PointCoord - 0.5) > 0.5) discard;
    gl_FragColor = vec4(vColor, 1.0);
    #include <colorspace_fragment>
  }`;
const flowVertex = /* glsl */ `
  attribute float aPhase; uniform float uTime, uLift, uSize, uMax; varying float vT;
  void main() {
    vT = fract(aPhase + uTime * 0.11);
    vec3 p = position; p.x = mix(-3.9, 3.9, vT); p.y += uLift;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(uMax, uSize / -mv.z);
  }`;
const flowFragment = /* glsl */ `
  uniform vec3 uCold, uWarm; uniform float uOpacity; varying float vT;
  void main() {
    if (length(gl_PointCoord - 0.5) > 0.5) discard;
    gl_FragColor = vec4(mix(uCold, uWarm, smoothstep(0.15, 0.95, vT)), uOpacity * smoothstep(0.0, 0.08, vT) * smoothstep(1.0, 0.92, vT));
    #include <colorspace_fragment>
  }`;

export function createStack(stage: HTMLElement, canvas: HTMLCanvasElement, labels: HTMLElement[], lines: SVGLineElement[], still: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  const key = new THREE.DirectionalLight('#fff3e6', 1.6);
  key.position.set(4, 9, 6);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 100);
  const group = new THREE.Group();
  scene.add(group);

  const layers = buildLayers();
  const mid = (layers.length - 1) / 2;
  const height = layers.reduce((m, l) => Math.max(m, l.y), 0) + 2.5;
  const lift = (i: number) => (i - mid) * 1.2; // gap between layers when exploded
  const small = stage.clientWidth < 420;
  const total = small ? 16000 : 34000;
  const share = [0.13, 0.25, 0.07, 0.13, 0.08, 0.12, 0.22];

  // Solid parts: one mesh per layer and finish
  const solid: { mesh: THREE.Mesh; layer: number }[] = [];
  const mats: THREE.MeshStandardMaterial[] = [];
  const pos: number[] = [], col: number[] = [], rnd: number[] = [], lifts: number[] = [];
  layers.forEach((l, i) => {
    const finishes = new Map<string, Box[]>();
    for (const b of l.boxes) { const k = `${b.metal ?? 0}|${b.rough ?? 0.6}`; finishes.set(k, [...(finishes.get(k) ?? []), b]); }
    for (const [k, boxes] of finishes) {
      const [metalness, roughness] = k.split('|').map(Number);
      const geo = mergeGeometries(boxes.map((b) => {
        const g = new THREE.BoxGeometry(...(b.size.map((v) => v * S) as [number, number, number]));
        g.translate(b.at[0] * S, b.at[1] * S, b.at[2] * S);
        const c = new THREE.Color(b.color);
        g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
        return g;
      }));
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness, alphaHash: true });
      // Cut away the solid surface under the cursor, with a grainy edge
      mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { uMouse: pu.uMouse, uRes: pu.uRes, uHover: pu.uHover, uRadius: pu.uRadius });
        s.fragmentShader = s.fragmentShader
          .replace('void main() {', 'uniform vec2 uMouse, uRes; uniform float uHover, uRadius;\nvoid main() {')
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            vec2 cd = gl_FragCoord.xy / uRes * 2.0 - 1.0 - uMouse;
            cd.x *= uRes.x / uRes.y;
            float cut = smoothstep(uRadius, uRadius * 0.55, length(cd)) * uHover;
            if (fract(sin(dot(floor(gl_FragCoord.xy / 2.0), vec2(12.9898, 78.233))) * 43758.5453) < cut) discard;`);
      };
      const mesh = new THREE.Mesh(geo, mat);
      mats.push(mat); solid.push({ mesh, layer: i }); group.add(mesh);
    }
    const n = Math.round(total * share[i]);
    const s = sample(l.boxes, n);
    pos.push(...s.p); col.push(...s.c);
    for (let j = 0; j < n; j++) { rnd.push(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); lifts.push(lift(i)); }
  });

  const pu = { uExplode: { value: 0 }, uScatter: { value: 0 }, uTime: { value: 0 }, uSize: { value: 1 }, uHover: { value: 0 }, uAspect: { value: 1 }, uTone: { value: 1 }, uGlow: { value: 0.5 }, uAll: { value: 0 }, uRadius: { value: 0.4 }, uMax: { value: 10 }, uMouse: { value: new THREE.Vector2(9, 9) }, uRes: { value: new THREE.Vector2(1, 1) } };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pg.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  pg.setAttribute('aRand', new THREE.Float32BufferAttribute(rnd, 3));
  pg.setAttribute('aLift', new THREE.Float32BufferAttribute(lifts, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, vertexShader: pointVertex, fragmentShader: pointFragment }));
  points.frustumCulled = false;
  group.add(points);

  // Coolant: dots run between the fins and change from teal to orange as they warm up
  const fu = { uTime: { value: 0 }, uLift: { value: 0 }, uSize: { value: 1 }, uMax: pu.uMax, uOpacity: { value: 1 }, uCold: { value: new THREE.Color() }, uWarm: { value: new THREE.Color() } };
  const fg = new THREE.BufferGeometry();
  const nFlow = small ? 260 : 480;
  const fp: number[] = [], fa: number[] = [];
  const finY = layers[layers.length - 1].y;
  for (let i = 0; i < nFlow; i++) {
    fp.push(0, (finY - 1 + Math.random() * 4) * S, (-21.7 + ((Math.floor(Math.random() * (FINS - 1)) + 0.5) * 43.4) / (FINS - 1)) * S);
    fa.push(Math.random());
  }
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  fg.setAttribute('aPhase', new THREE.Float32BufferAttribute(fa, 1));
  const flow = new THREE.Points(fg, new THREE.ShaderMaterial({ uniforms: fu, vertexShader: flowVertex, fragmentShader: flowFragment, transparent: true, depthWrite: false }));
  flow.frustumCulled = false;
  group.add(flow);

  // The model sits on the page background, so dots are darker in the light theme
  const darkMode = matchMedia('(prefers-color-scheme: dark)');
  const theme = () => {
    const set = document.documentElement.dataset.theme;
    const dark = set ? set === 'dark' : darkMode.matches;
    fu.uCold.value.set(dark ? '#6ff0e2' : '#0b8f88');
    fu.uWarm.value.set(dark ? '#ffb070' : '#d2500f');
    pu.uTone.value = dark ? 1 : 0.72;
    pu.uGlow.value = dark ? 0.35 : -0.1;
  };
  theme();

  let target = 1; // how far apart the layers should be, 0 to 1
  let above = 0; // 0 = angled view beside the text, 1 = seen from straight above, filling the screen
  const mouse = new THREE.Vector2(9, 9);
  const now = { explode: 1, particles: 0, scatter: 0, hover: 0, above: 0 };
  let w = 1, h = 1, sw = 1, sh = 1, left = 0, top = 0, yaw = 0, drag: { id: number; x: number; yaw: number } | null = null, raf = 0, last = 0, time = 0, onScreen = true;
  const v = new THREE.Vector3();

  // The canvas can be larger than the stage: the stage is where the model sits at the start
  const place = () => {
    const c = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect();
    left = s.left - c.left; top = s.top - c.top;
  };
  const resize = () => {
    const host = canvas.parentElement!;
    w = host.clientWidth; h = host.clientHeight; sw = stage.clientWidth; sh = stage.clientHeight;
    if (!w || !h || !sw || !sh) return;
    const dpr = Math.min(devicePixelRatio, small ? 1.75 : 2, Math.sqrt(5e6 / (w * h)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = sw / sh;
    pu.uAspect.value = w / h;
    pu.uRadius.value = (0.4 * sh) / h;
    pu.uRes.value.set(w * dpr, h * dpr);
    pu.uSize.value = sh * dpr * 0.112;
    fu.uSize.value = sh * dpr * 0.15;
    pu.uMax.value = 7 * dpr;
  };

  const draw = () => {
    const e = now.explode;
    const p = now.particles < 0.03 ? 0 : now.particles;
    solid.forEach(({ mesh, layer }) => { mesh.position.y = lift(layer) * e; mesh.visible = p < 0.98; });
    mats.forEach((m) => { m.opacity = 1 - p; });
    pu.uExplode.value = e; pu.uScatter.value = now.scatter; pu.uTime.value = time; pu.uAll.value = Math.min(1, p * 1.6); pu.uHover.value = now.hover < 0.03 ? 0 : now.hover;
    const t = now.above < 0.001 ? 0 : now.above > 0.999 ? 1 : now.above;
    if (t < 1) place();
    points.visible = p > 0 || now.hover > 0.01;
    fu.uTime.value = time; fu.uLift.value = lift(layers.length - 1) * e; fu.uOpacity.value = 1 - Math.min(1, now.scatter * 4);

    // Step back and make room for the labels as the layers separate
    const fit = Math.max(1, 1.02 / camera.aspect);
    const mix = THREE.MathUtils.lerp;
    key.intensity = mix(1.6, 0.15, t); // less glare once the plate is a background
    scene.environmentIntensity = mix(1, 0.5, t);
    const near = (20.5 + 10.5 * e) * fit;
    const wide = Math.min(4.8, (3.8 * w) / h); // part of the plate that fills the screen from above
    const over = (wide * sh) / (w * 2 * Math.tan(THREE.MathUtils.degToRad(13)));
    const dist = near * (over / near) ** t;
    const tilt = mix(0.56 - 0.12 * e, Math.PI / 2, t);
    camera.position.set(0, (height * S * t) / 2 + Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    camera.rotation.set(-tilt, 0, 0);
    camera.setViewOffset(sw, sh, mix(sw * 0.165 * e - left, (sw - w) / 2, t), mix(-top, (sh - h) / 2, t), w, h);
    group.rotation.y = (-0.62 + yaw + (still ? 0 : Math.sin(time * 0.35) * 0.16)) * (1 - t);
    group.position.y = -(height * S) / 2;
    group.updateMatrixWorld();
    camera.updateMatrixWorld();
    renderer.render(scene, camera);

    const show = Math.max(0, Math.min(1, (e - 0.55) / 0.35)) * (1 - Math.min(1, now.scatter * 3));
    const at: { x: number; y: number }[] = [];
    labels.forEach((_, k) => {
      const i = layers.length - 1 - k; // labels run from top to bottom
      const l = layers[i];
      let x = -1, y = 0;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        v.set(sx * l.half[0] * S, l.y * S + lift(i) * e, sz * l.half[1] * S).applyMatrix4(group.matrixWorld).project(camera);
        const px = (v.x * 0.5 + 0.5) * w - left;
        if (px > x) { x = px; y = (-v.y * 0.5 + 0.5) * h - top; }
      }
      at.push({ x, y });
    });
    // Labels sit beside their layer but never overlap each other
    const half = labels.map((el) => el.offsetHeight / 2);
    const ly = at.map((a) => a.y);
    for (let k = ly.length - 2; k >= 0; k--) ly[k] = Math.min(ly[k], ly[k + 1] - half[k + 1] - half[k] - 5);
    labels.forEach((el, k) => {
      const { x, y } = at[k];
      el.style.transform = `translateY(${(ly[k] - half[k]).toFixed(1)}px)`;
      el.style.opacity = String(show);
      const line = lines[k];
      line.setAttribute('x1', String(x + 3)); line.setAttribute('x2', String(Math.max(x + 3, el.offsetLeft - 6)));
      line.setAttribute('y1', String(y)); line.setAttribute('y2', String(ly[k]));
      line.style.opacity = String(show * 0.7);
    });
  };

  const tick = (t: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t; time += dt;
    const k = 1 - Math.exp(-dt * 7);
    now.explode += (target - now.explode) * k;
    now.above += (above - now.above) * k;
    now.scatter += (0 - now.scatter) * (1 - Math.exp(-dt * 1.9));
    // Solid once the particles have landed; the part under the cursor breaks up again
    if (hovering && now.above < 0.3) {
      ray.setFromCamera(mouse, camera);
      if (ray.intersectObjects(solid.map((s) => s.mesh), false).length) touched = time;
    }
    const over = hovering && time - touched < 0.45; // the delay bridges the gaps between layers
    const forming = now.scatter > 0.05;
    now.particles += ((forming ? 1 : 0) - now.particles) * (1 - Math.exp(-dt * (forming ? 7 : 4)));
    now.hover += ((over && !forming ? 1 : 0) - now.hover) * k;
    if (now.hover < 0.02) pu.uMouse.value.copy(mouse);
    else pu.uMouse.value.lerp(mouse, 1 - Math.exp(-dt * 12));
    draw();
  };
  const run = () => {
    const go = !still && onScreen && !document.hidden;
    if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
  };

  let hovering = false, touched = -9;
  const ray = new THREE.Raycaster();
  const off = new AbortController();
  const on = { signal: off.signal };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && !drag) return;
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    hovering = true;
    if (drag && e.pointerId === drag.id) { yaw = drag.yaw + (e.clientX - drag.x) * 0.008; if (still) draw(); }
  };
  stage.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, yaw }; stage.setPointerCapture(e.pointerId); move(e); }, on);
  const up = (e: PointerEvent) => { drag = null; if (e.pointerType !== 'mouse') hovering = false; };
  stage.addEventListener('pointerup', up, on);
  stage.addEventListener('pointercancel', up, on);
  addEventListener('pointermove', move, on);
  document.documentElement.addEventListener('pointerleave', () => { hovering = false; }, on);
  document.addEventListener('visibilitychange', run, on);
  const onTheme = () => { theme(); draw(); };
  darkMode.addEventListener('change', onTheme, on);
  const mo = new MutationObserver(onTheme);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const io = new IntersectionObserver(([x]) => { onScreen = x.isIntersecting; run(); });
  io.observe(canvas);
  const refit = () => { resize(); draw(); };
  const ro = new ResizeObserver(refit);
  ro.observe(stage); ro.observe(canvas);
  resize(); draw(); run();

  return {
    refit,
    set(explode: number, fromAbove: number) { target = explode; above = fromAbove; },
    intro() {
      if (still) return;
      now.explode = target; now.above = above;
      if (!above) { now.particles = 1; now.scatter = 1; }
    },
    destroy() {
      cancelAnimationFrame(raf); raf = 0; off.abort(); io.disconnect(); mo.disconnect(); ro.disconnect();
      scene.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
      env.dispose(); pmrem.dispose(); renderer.dispose();
    },
  };
}
