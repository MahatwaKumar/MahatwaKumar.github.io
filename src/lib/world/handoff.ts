// Carries the home page's live canvas across to the project page, so the picture never cuts.
export interface Handoff { slug: string; drift(): number; shade(): void; release(fade: number): void }
export const handoff: { live: Handoff | null } = { live: null };
