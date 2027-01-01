import { getCollection } from 'astro:content';

// Every page gets its projects from here, in site order.
// Pages marked `draft: true` appear with `npm run dev` only, never in a build.
export async function getProjects() {
  const projects = await getCollection('projects', (p) => import.meta.env.DEV || !p.data.draft);
  return projects.sort((a, b) => a.data.order - b.data.order);
}
