// Guestbook doodles are stored as short text: each point is 3 characters
// (9 bits for x, 9 bits for y) and strokes are separated by a dot.
export type Point = [number, number];
export type Stroke = Point[];

export const W = 512;
export const H = 384;
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const clamp = (v: number, max: number) => Math.max(0, Math.min(max - 1, Math.round(v)));

export function encode(strokes: Stroke[]): string {
  return strokes
    .map((s) => s.map(([x, y]) => {
      const n = (clamp(x, W) << 9) | clamp(y, H);
      return ABC[n >> 12] + ABC[(n >> 6) & 63] + ABC[n & 63];
    }).join(''))
    .join('.');
}

export function decode(text: string): Stroke[] {
  return text.replace(/\s+/g, '').split('.').filter(Boolean).map((s) => {
    const out: Stroke = [];
    for (let i = 0; i + 2 < s.length; i += 3) {
      const n = (ABC.indexOf(s[i]) << 12) | (ABC.indexOf(s[i + 1]) << 6) | ABC.indexOf(s[i + 2]);
      out.push([(n >> 9) & 511, n & 511]);
    }
    return out;
  });
}

// Drop points that barely change the line (Ramer-Douglas-Peucker).
export function simplify(s: Stroke, eps: number): Stroke {
  if (s.length < 3) return s;
  const [ax, ay] = s[0];
  const [bx, by] = s[s.length - 1];
  const len = Math.hypot(bx - ax, by - ay);
  let far = 0;
  let at = 0;
  for (let i = 1; i < s.length - 1; i++) {
    const [x, y] = s[i];
    const d = len ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / len : Math.hypot(x - ax, y - ay);
    if (d > far) { far = d; at = i; }
  }
  if (far <= eps) return [s[0], s[s.length - 1]];
  return [...simplify(s.slice(0, at + 1), eps).slice(0, -1), ...simplify(s.slice(at), eps)];
}

// A smooth SVG path through the points.
export function toPath(s: Stroke): string {
  if (!s.length) return '';
  const [x0, y0] = s[0];
  if (s.length === 1) return `M${x0} ${y0}h.1`;
  let d = `M${x0} ${y0}`;
  for (let i = 1; i < s.length - 1; i++) {
    const [x, y] = s[i];
    const [nx, ny] = s[i + 1];
    d += `Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
  }
  const [lx, ly] = s[s.length - 1];
  return `${d}L${lx} ${ly}`;
}
