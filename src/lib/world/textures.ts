// Surface detail drawn once at load: processor floorplan, substrate traces, brushed metal.
import * as THREE from 'three';

export function random(seed: number) {
  let s = seed;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const canvas = (w: number, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
const texture = (c: HTMLCanvasElement, color: boolean) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// A chip floorplan: blocks split again and again, each filled with its own fine pattern
export function dieTextures(size: number, seed = 7) {
  const r = random(seed);
  const [c, x] = canvas(size), [g, y] = canvas(size);
  x.fillStyle = '#0b0f1a'; x.fillRect(0, 0, size, size);
  y.fillStyle = '#000'; y.fillRect(0, 0, size, size);
  const tones = ['#27324d', '#3a2b55', '#1d4a55', '#57382c', '#2c3f66', '#47325c', '#1f5a58'];
  const block = (px: number, py: number, w: number, h: number, depth: number) => {
    if (depth > 0 && (w > size * 0.09 || h > size * 0.09) && r() > 0.08) {
      const k = 0.3 + r() * 0.4;
      if (w > h) { block(px, py, w * k, h, depth - 1); block(px + w * k, py, w * (1 - k), h, depth - 1); } else { block(px, py, w, h * k, depth - 1); block(px, py + h * k, w, h * (1 - k), depth - 1); }
      return;
    }
    const m = size * 0.003;
    px += m; py += m; w -= 2 * m; h -= 2 * m;
    const tone = tones[Math.floor(r() * tones.length)];
    x.fillStyle = tone; x.fillRect(px, py, w, h);
    const step = size * (0.004 + r() * 0.008), dir = r() > 0.5, kind = r();
    x.globalAlpha = 0.55;
    for (let i = 0; i < (dir ? w : h); i += step) {
      x.fillStyle = r() > 0.5 ? '#8fa4d6' : '#05070d';
      x.globalAlpha = 0.12 + r() * 0.3;
      if (kind > 0.45) { if (dir) x.fillRect(px + i, py, step * 0.45, h); else x.fillRect(px, py + i, w, step * 0.45); } else for (let j = 0; j < (dir ? h : w); j += step * 1.6) if (r() > 0.35) { if (dir) x.fillRect(px + i, py + j, step * 0.6, step * 1.1); else x.fillRect(px + j, py + i, step * 1.1, step * 0.6); }
    }
    x.globalAlpha = 1;
    if (r() > 0.55) {
      y.strokeStyle = r() > 0.5 ? '#49e0e6' : '#ff8a4a'; y.lineWidth = size * 0.0016; y.globalAlpha = 0.35 + r() * 0.6;
      y.strokeRect(px, py, w, h);
      for (let i = 0; i < 7; i++) { y.fillStyle = y.strokeStyle; y.fillRect(px + r() * w, py + r() * h, size * (0.002 + r() * 0.02), size * 0.002); }
      y.globalAlpha = 1;
    }
  };
  block(0, 0, size, size, 9);
  x.strokeStyle = '#b98a4e'; x.lineWidth = size * 0.006; x.strokeRect(size * 0.006, size * 0.006, size * 0.988, size * 0.988);
  return { map: texture(c, true), glow: texture(g, true) };
}

// Circuit board: bundles of 45-degree traces with gold pads
export function boardTextures(size: number) {
  const r = random(21);
  const [c, x] = canvas(size), [m, z] = canvas(size);
  x.fillStyle = '#06231f'; x.fillRect(0, 0, size, size);
  z.fillStyle = '#006a00'; z.fillRect(0, 0, size, size); // green = roughness, blue = metal
  const s = size / 64;
  for (let b = 0; b < 46; b++) {
    let px = Math.floor(r() * 64), py = Math.floor(r() * 64), d = Math.floor(r() * 8);
    const n = 3 + Math.floor(r() * 7), pts: [number, number][] = [[px, py]];
    for (let k = 0; k < 5; k++) { d = (d + (r() > 0.5 ? 1 : 7)) % 8; const l = 3 + Math.floor(r() * 12); px += Math.round(Math.cos((d * Math.PI) / 4)) * l; py += Math.round(Math.sin((d * Math.PI) / 4)) * l; pts.push([px, py]); }
    for (let i = 0; i < n; i++) {
      const o = i * 0.62;
      for (const [q, col] of [[x, b % 5 ? '#14635a' : '#b88443'], [z, b % 5 ? '#005500' : '#0040ff']] as const) {
        q.strokeStyle = col; q.lineWidth = s * 0.26; q.beginPath();
        pts.forEach(([a, e], k) => (k ? q.lineTo((a + o) * s, (e + o) * s) : q.moveTo((a + o) * s, (e + o) * s)));
        q.stroke();
      }
    }
  }
  for (let i = 0; i < 520; i++) {
    const a = r() * size, e = r() * size, w = s * (0.25 + r() * 0.55);
    x.fillStyle = '#e0ab5d'; z.fillStyle = '#0038ff';
    for (const q of [x, z]) { q.beginPath(); q.arc(a, e, w, 0, 7); q.fill(); }
  }
  return { map: texture(c, true), orm: texture(m, false) };
}

// Machining lines: a roughness map for metal
export function brushedTexture(size: number) {
  const r = random(3), [c, x] = canvas(size);
  x.fillStyle = '#00b000'; x.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 5; i++) {
    const v = Math.floor(95 + r() * 160);
    x.fillStyle = `rgba(0,${v},0,${0.1 + r() * 0.25})`;
    x.fillRect(r() * size - size * 0.3, r() * size, size * (0.1 + r() * 0.8), 0.6 + r());
  }
  return texture(c, false);
}
