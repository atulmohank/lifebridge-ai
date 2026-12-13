import { z } from 'zod';
import directoryJson from './resources.json' with { type: 'json' };

const ResourceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  number: z.string().regex(/^\d{3,6}$/),
  purpose: z.string().min(1),
  jurisdiction: z.string().min(1),
  sourceUrl: z.url().startsWith('https://'),
  verifiedAt: z.iso.date(),
});

export type Resource = z.infer<typeof ResourceSchema>;

/** The verified directory, validated once at module load. Throws if the JSON is malformed. */
export const RESOURCES: readonly Resource[] = Object.freeze(
  z.array(ResourceSchema).min(1).parse(directoryJson),
);

export const EMERGENCY_RESOURCE_ID = 'erss-112';

const RESOURCE_BY_ID: ReadonlyMap<string, Resource> = new Map(RESOURCES.map((r) => [r.id, r]));

/** Every number in the directory; anything else found in AI prose gets scrubbed. */
export const VERIFIED_NUMBERS: ReadonlySet<string> = new Set(RESOURCES.map((r) => r.number));

/**
 * Keeps only ids that exist in the verified directory, de-duplicated, with the national
 * emergency number always first.
 */
export function resolveResourceIds(ids: readonly string[]): string[] {
  const known = ids.filter((id) => RESOURCE_BY_ID.has(id) && id !== EMERGENCY_RESOURCE_ID);
  return [EMERGENCY_RESOURCE_ID, ...new Set(known)];
}

/** Maps resolved ids to directory entries, silently skipping unknown ids. */
export function resourcesForIds(ids: readonly string[]): Resource[] {
  return resolveResourceIds(ids).flatMap((id) => {
    const resource = RESOURCE_BY_ID.get(id);
    return resource ? [resource] : [];
  });
}

/** Short catalogue for the model prompt: ids and purposes only, never numbers. */
export function resourceCatalogForPrompt(): string {
  return RESOURCES.map((r) => `- ${r.id}: ${r.purpose} (${r.jurisdiction})`).join('\n');
}
