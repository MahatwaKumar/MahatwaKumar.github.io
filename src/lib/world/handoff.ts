// Carries a live canvas across a page change, so the picture never cuts: home to project, and back again.
type World = Awaited<ReturnType<typeof import('./world').createWorld>>;
export interface Handoff { slug: string; back: boolean; drift(): number; shade(): void; release(fade: number): void }
export const handoff: {
  live: Handoff | null;
  /** The home scene, paused while a project page is open, so coming back is instant */
  home: { world: World; canvas: HTMLCanvasElement } | null;
} = { live: null, home: null };

interface Mover { step(dt: number): void; destroy(): void; readonly drift: number }
/** Puts the canvas in a box above both pages and keeps it moving until the next page's scene takes over */
export function carry(world: Mover, canvas: HTMLCanvasElement, view: HTMLElement, slug: string, back: boolean, done: () => void = () => world.destroy()) {
  const box = document.createElement('div');
  box.style.cssText = `position:fixed;inset:0 auto auto 0;z-index:1;pointer-events:none;background:#04070c;width:${view.clientWidth}px;height:${view.clientHeight}px`;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:1';
  box.append(canvas); document.documentElement.append(box);
  let id = 0, before = performance.now(), over = false;
  const go = (t: number) => { id = requestAnimationFrame(go); world.step(Math.min((t - before) / 1000, 1 / 30)); before = t; }; id = requestAnimationFrame(go);
  const release = (fade: number) => { if (over) return; over = true; handoff.live = null; box.style.transition = `opacity ${fade}ms`; box.style.opacity = '0'; setTimeout(() => { cancelAnimationFrame(id); box.remove(); done(); }, fade + 30); };
  handoff.live = { slug, back, drift: () => world.drift, release, shade() { const d = document.createElement('div'); d.className = 'carry-shade'; box.append(d); } };
  setTimeout(() => release(400), 12000);
}
