import { describe, expect, it } from 'vitest';
import {
  EMERGENCY_RESOURCE_ID,
  RESOURCES,
  VERIFIED_NUMBERS,
  resolveResourceIds,
  resourceCatalogForPrompt,
  resourcesForIds,
} from '../../shared/resources';

describe('resource directory', () => {
  it('has only https official sources and ISO dates', () => {
    for (const resource of RESOURCES) {
      expect(resource.sourceUrl).toMatch(/^https:\/\/[^/]*\.(gov|nic)\.in\//);
      expect(resource.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(VERIFIED_NUMBERS.has('112')).toBe(true);
  });

  it('drops unknown ids, de-duplicates and always leads with 112', () => {
    expect(resolveResourceIds(['made-up', EMERGENCY_RESOURCE_ID, 'made-up'])).toEqual([
      EMERGENCY_RESOURCE_ID,
    ]);
    expect(resolveResourceIds([])).toEqual([EMERGENCY_RESOURCE_ID]);
  });

  it('maps ids to entries', () => {
    expect(resourcesForIds(['nope']).map((r) => r.number)).toEqual(['112']);
    expect(resourcesForIds(['cyber-fraud-1930']).map((r) => r.number)).toEqual(['112', '1930']);
  });

  it('never puts numbers in the prompt catalogue', () => {
    const catalogue = resourceCatalogForPrompt();
    expect(catalogue).toContain(EMERGENCY_RESOURCE_ID);
    for (const number of VERIFIED_NUMBERS) {
      expect(catalogue.replace(EMERGENCY_RESOURCE_ID, '')).not.toContain(` ${number} `);
    }
  });
});
