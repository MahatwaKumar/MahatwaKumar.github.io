// Runs the workbench: camera moves (short clips), the close-up stills, the cards and the live monitor.
import { drawScreen, SCREEN } from './screen';

const SRC = (id: string) => ({ still: `/bench/${id}.webp`, go: `/bench/${id}.mp4`, back: `/bench/${id}-back.mp4` });
type P = [number, number];

/** CSS matrix that maps a w×h box onto four corners (top left, top right, bottom right, bottom left). */
function quad(w: number, h: number, [a, b, c, d]: P[]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0];
  const dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det;
  const m = [b[0] - a[0] + g * b[0], d[0] - a[0] + k * d[0], a[0], b[1] - a[1] + g * b[1], d[1] - a[1] + k * d[1], a[1]];
  return `matrix3d(${[m[0] / w, m[3] / w, 0, g / w, m[1] / h, m[4] / h, 0, k / h, 0, 0, 1, 0, m[2], m[5], 0, 1].join(',')})`;
}

export function initBench(root: HTMLElement, mapSrc: string) {
  const ac = new AbortController();
  const on = { signal: ac.signal };
  const q = <T extends Element>(s: string) => root.querySelector(s) as T;
  const frame = q<HTMLElement>('.frame');
  const shot = q<HTMLImageElement>('.shot');
  const live = q<HTMLCanvasElement>('.live');
  const videos = [...root.querySelectorAll('video')];
  const cards = [...root.querySelectorAll<HTMLElement>('.card')];
  const ids = cards.map((c) => c.id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let cur: string | null = null;
  let turn = 0;
  let from: HTMLElement | null = null;

  // ---- the monitor keeps running while it is in view
  const corners = { home: JSON.parse(root.dataset.screenHome!) as P[], monitor: JSON.parse(root.dataset.screen!) as P[] };
  const ctx = live.getContext('2d')!;
  const map = new Image();
  let step = 412, last = 0, raf = 0, ready = false;
  const place = () => {
    const w = frame.clientWidth, h = frame.clientHeight;
    const wide = cur ? 1600 : 800;
    if (live.width !== wide) { live.width = wide; live.height = (wide * 9) / 16; }
    live.style.transform = quad(800, 450, corners[cur ? 'monitor' : 'home'].map(([x, y]) => [x * w, y * h]));
    live.classList.toggle('on', ready && (!cur || cur === 'monitor'));
    paint();
  };
  const paint = () => {
    if (!ready) return;
    ctx.setTransform(live.width / SCREEN.W, 0, 0, live.width / SCREEN.W, 0, 0);
    drawScreen(ctx, map, step);
  };
  const loop = (t: number) => {
    raf = requestAnimationFrame(loop);
    if (t - last < 90 || !live.classList.contains('on') || root.classList.contains('moving') || document.hidden) return;
    last = t;
    step = step > SCREEN.LAST + 50 ? 1 : step + 2;
    paint();
  };
  map.onload = () => {
    if (ac.signal.aborted) return;
    ready = true;
    place();
    if (!calm.matches) raf = requestAnimationFrame(loop);
  };
  map.src = mapSrc;
  const ro = new ResizeObserver(place);
  ro.observe(frame);

  // ---- camera moves
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const got = new Set<string>();
  const warm = (id: string) => {
    if (got.has(id)) return;
    got.add(id);
    new Image().src = SRC(id).still;
    if (!calm.matches) for (const u of [SRC(id).go, SRC(id).back]) fetch(u).catch(() => got.delete(id));
  };
  const cover = (v: HTMLVideoElement, show: boolean) => { v.style.visibility = show ? 'visible' : 'hidden'; v.style.opacity = '1'; };
  /** Play a clip over everything. Resolves with the clip still showing its last frame, or null if it could not play. */
  async function play(src: string, rate: number, me: number) {
    const v = videos.find((x) => x.style.visibility !== 'visible') ?? videos[0];
    v.src = src;
    v.load();
    v.defaultPlaybackRate = v.playbackRate = rate;
    const ended = new Promise<boolean>((r) => { v.onended = () => r(true); v.onerror = () => r(false); });
    const begun = await Promise.race([v.play().then(() => true, () => false), wait(2500).then(() => false)]);
    if (me !== turn) return null;
    if (!begun) { v.pause(); return null; }
    cover(v, true);
    for (const o of videos) if (o !== v) cover(o, false);
    return (await Promise.race([ended, wait(5000).then(() => false)])) && me === turn ? v : null;
  }
  const lift = async (v: HTMLVideoElement | null) => {
    if (!v) { videos.forEach((x) => cover(x, false)); return; }
    v.style.opacity = '0';
    await wait(300);
    if (v.style.opacity === '0') cover(v, false);
  };
  const still = async (id: string) => {
    shot.src = SRC(id).still;
    await Promise.race([shot.decode().catch(() => {}), wait(4000)]);
  };
  const card = (id: string | null) => cards.forEach((c) => c.classList.toggle('on', c.id === id));
  const mark = (id: string | null) =>
    root.querySelectorAll('.list a').forEach((a) => ((a as HTMLElement).dataset.open === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  const url = (id: string | null) => history.replaceState(history.state, '', id ? `#${id}` : location.pathname + location.search);

  async function open(id: string, direct = false) {
    if (id === cur || !ids.includes(id)) return;
    const me = ++turn;
    const was = cur;
    hot(null);
    warm(id);
    cur = id;
    url(id);
    mark(id);
    card(null);
    root.classList.add('moving');
    const pic = still; // the close-up is loaded while the camera moves
    let v: HTMLVideoElement | null = null;
    if (!calm.matches && !direct) {
      if (was) await play(SRC(was).back, 1.7, me);
      if (me !== turn) return;
      const move = play(SRC(id).go, 1, me);
      wait(was ? 700 : 850).then(() => { if (me === turn) { root.classList.add('open'); card(id); } });
      v = await move;
      if (me !== turn) return;
    }
    await pic(id);
    if (me !== turn) return;
    shot.style.visibility = 'visible';
    root.classList.add('open');
    root.classList.remove('moving');
    place();
    card(id);
    void lift(v);
    document.getElementById(id)?.focus({ preventScroll: true });
    if (innerWidth < 900) scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
    const i = ids.indexOf(id);
    warm(ids[(i + 1) % ids.length]);
  }
  async function home() {
    if (!cur) return;
    const me = ++turn;
    const was = cur;
    cur = null;
    url(null);
    mark(null);
    card(null);
    root.classList.add('moving');
    root.classList.remove('open');
    const v = calm.matches ? null : await play(SRC(was).back, 1, me);
    if (me !== turn) return;
    shot.style.visibility = 'hidden';
    root.classList.remove('moving');
    place();
    void lift(v);
    (from?.isConnected ? from : root.querySelector<HTMLElement>(`.list [data-open="${was}"]`))?.focus({ preventScroll: true });
    from = null;
  }
  const step1 = (d: number) => cur && void open(ids[(ids.indexOf(cur) + d + ids.length) % ids.length]);

  // ---- input
  const spot = (id?: string) => (id ? root.querySelector<HTMLElement>(`.spots [data-open="${id}"]`) : null);
  function hot(id: string | null | undefined) {
    root.querySelectorAll('.spots .hot').forEach((a) => a.classList.remove('hot'));
    if (id) { spot(id)?.classList.add('hot'); warm(id); }
  }
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const a = t.closest<HTMLElement>('[data-open]');
    if (a) {
      const m = e as MouseEvent;
      if (m.ctrlKey || m.metaKey || m.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      from = a.closest('.list') ? a : root.querySelector<HTMLElement>(`.list [data-open="${a.dataset.open}"]`);
      void open(a.dataset.open!);
      return;
    }
    const go = t.closest<HTMLElement>('[data-go]')?.dataset.go;
    if (go === 'back') void home();
    else if (go) step1(go === 'next' ? 1 : -1);
  }, { ...on, capture: true });
  for (const type of ['pointerover', 'focusin'])
    root.addEventListener(type, (e) => { if (!cur) hot((e.target as HTMLElement).closest<HTMLElement>('[data-open]')?.dataset.open); }, on);
  root.addEventListener('pointerleave', () => hot(null), on);
  root.addEventListener('focusout', () => hot(null), on);
  document.addEventListener('keydown', (e) => {
    if (!cur || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') void home();
    else if (e.key === 'ArrowRight') step1(1);
    else if (e.key === 'ArrowLeft') step1(-1);
  }, on);
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (ids.includes(id)) void open(id); else if (cur) void home(); }, on);

  const start = location.hash.slice(1);
  if (ids.includes(start)) { void open(start, true); scrollTo(0, 0); }

  return () => {
    turn++;
    ac.abort();
    ro.disconnect();
    cancelAnimationFrame(raf);
    videos.forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); });
  };
}
