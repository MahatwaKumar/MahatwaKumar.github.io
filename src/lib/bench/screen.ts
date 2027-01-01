// What the monitor on the workbench shows: the lid temperature map beside an illustrated solver run.
const W = 1600;
const H = 900;
const LAST = 600;
const FIELDS = [
  { n: 'Ux', c: '#7cc4de', a: 5.3, k: 95, s: 1 },
  { n: 'Uy', c: '#4f9fbd', a: 5.0, k: 110, s: 2 },
  { n: 'Uz', c: '#a7b4bd', a: 4.8, k: 120, s: 3 },
  { n: 'p', c: '#e9c46a', a: 4.1, k: 140, s: 4 },
  { n: 'T', c: '#e27a45', a: 5.8, k: 190, s: 5 },
];
const wob = (i: number, s: number) => Math.sin(i * 0.31 + s * 2.1) * 0.05 + Math.sin(i * 0.83 * s + s) * 0.04;
const res = (i: number, f: (typeof FIELDS)[number]) =>
  10 ** (-f.a * (1 - Math.exp(-i / f.k)) + wob(i, f.s) * Math.min(1, i / 20));

/** Draw the screen at solver iteration `step` (1 to 600). `map` is the finished temperature map. */
export function drawScreen(x: CanvasRenderingContext2D, map: CanvasImageSource, step: number) {
  const i = Math.max(1, Math.min(LAST, Math.floor(step)));
  const mono = (s: number, w = 400) => `${w} ${s}px Consolas, Menlo, monospace`;
  const sans = (s: number, w = 400) => `${w} ${s}px "Segoe UI", system-ui, sans-serif`;
  x.fillStyle = '#0c1116';
  x.fillRect(0, 0, W, H);
  x.fillStyle = '#18212a';
  x.fillRect(0, 0, W, 46);
  x.fillStyle = '#dfe7ec';
  x.font = sans(21, 600);
  x.fillText('OpenFOAM', 24, 31);
  x.fillStyle = '#8fa0ab';
  x.font = sans(19);
  x.fillText('steady conjugate heat transfer, microchannel lid', 142, 31);
  x.fillStyle = i < LAST ? '#e27a45' : '#6fbf8f';
  x.beginPath();
  x.arc(1452, 24, 7, 0, 7);
  x.fill();
  x.fillText(i < LAST ? 'running' : 'finished', 1470, 31);

  // temperature map, filling in as the run settles
  const done = 1 - Math.exp(-i / 130);
  x.fillStyle = '#dfe7ec';
  x.font = sans(24, 600);
  x.fillText('Temperature rise above the coolant inlet', 32, 92);
  x.fillStyle = '#1b0c41';
  x.fillRect(32, 116, 700, 656);
  x.globalAlpha = done;
  x.drawImage(map, 32, 116, 700, 656);
  x.globalAlpha = 1;
  const g = x.createLinearGradient(32, 0, 732, 0);
  ['#000004', '#320a5e', '#781c6d', '#bc3754', '#ed6925', '#fbb61a', '#fcffa4'].forEach((c, k) => g.addColorStop(k / 6, c));
  x.fillStyle = g;
  x.fillRect(32, 796, 700, 20);
  x.fillStyle = '#aebac3';
  x.font = sans(21);
  ['0', '10', '20', '30', '40 K'].forEach((t, k) => x.fillText(t, 32 + k * 170 - (k ? 10 : 0), 846));
  x.fillText('Peak 35.2 K, simulated', 470, 882);

  // residuals
  const [px, py, pw, ph] = [850, 116, 710, 360];
  x.fillStyle = '#dfe7ec';
  x.font = sans(24, 600);
  x.fillText('Residuals', px - 50, 92);
  x.strokeStyle = '#26323c';
  x.lineWidth = 1.5;
  x.fillStyle = '#8fa0ab';
  x.font = mono(18);
  for (let d = 0; d <= 6; d++) {
    const y = py + (ph * d) / 6;
    x.beginPath();
    x.moveTo(px, y);
    x.lineTo(px + pw, y);
    x.stroke();
    x.fillText(d ? `1e-${d}` : '1', px - 50, y + 6);
  }
  for (let d = 0; d <= 6; d++) x.fillText(String(d * 100), px + (pw * d) / 6 - 14, py + ph + 26);
  FIELDS.forEach((f, k) => {
    x.strokeStyle = f.c;
    x.lineWidth = 3;
    x.beginPath();
    for (let j = 1; j <= i; j += 2) x.lineTo(px + (pw * j) / LAST, py + (-Math.log10(res(j, f)) * ph) / 6);
    x.stroke();
    x.fillStyle = f.c;
    x.font = mono(20, 700);
    x.fillText(f.n, px + 420 + k * 60, py + 28);
  });

  // solver output
  x.fillStyle = '#070a0d';
  x.fillRect(800, 536, 768, 332);
  x.save();
  x.beginPath();
  x.rect(800, 540, 768, 324);
  x.clip();
  x.font = mono(19);
  const lines: [string, string][] = [];
  for (let j = Math.max(1, i - 1); j <= i; j++) {
    lines.push([`Time = ${j}`, '#dfe7ec']);
    for (const f of FIELDS) {
      const r = res(j, f);
      lines.push([
        `Solving for ${f.n.padEnd(2)}, Initial residual = ${r.toExponential(3)}, Iterations ${f.n === 'p' ? 6 : 2}`,
        '#8fa9b6',
      ]);
    }
    lines.push(['', '']);
  }
  const shown = lines.slice(-12);
  shown.forEach(([t, c], k) => {
    x.fillStyle = c;
    x.fillText(t, 818, 568 + k * 26);
  });
  x.restore();
}
export const SCREEN = { W, H, LAST };
