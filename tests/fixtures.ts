import type { Analysis } from '../shared/schema';

/** A valid model answer. Tests override only the parts they care about. */
export function makeAnalysis(overrides: Partial<Analysis> = {}): Analysis {
  return {
    urgency: 'critical',
    urgencyReason: 'People may be trapped by smoke.',
    warnings: ['Do not use the lift.'],
    steps: [
      { text: 'Call 112 now and say there is a fire with people trapped.', source: 'text' },
      { text: 'Move everyone you can away from the smoke.', source: 'text' },
    ],
    fields: {
      location: { value: 'Sector 14 market, building behind it', source: 'text' },
      affected: { value: 'Three people on the 2nd floor', source: 'text' },
      incident: { value: 'Building fire with heavy smoke', source: 'text' },
      peopleCount: { value: '3', source: 'text' },
    },
    generalArea: 'Sector 14',
    missingDetails: ['exact building name'],
    contradictions: [
      {
        field: 'location',
        summary: 'Your message says Sector 14 market; the forwarded message says Sector 41.',
        options: [
          { value: 'Sector 14 market', source: 'text' },
          { value: 'Sector 41 bus depot', source: 'image' },
        ],
      },
    ],
    identifyingNames: ['Asha'],
    resourceIds: ['erss-112'],
    callScript: {
      en: 'There is a fire in a building with three people trapped on the 2nd floor.',
      hi: 'एक इमारत में आग लगी है और दूसरी मंज़िल पर तीन लोग फँसे हैं।',
    },
    report: {
      en: 'Fire reported in a building; three people trapped on the 2nd floor. Asha is nearby.',
      hi: 'इमारत में आग की सूचना; दूसरी मंज़िल पर तीन लोग फँसे हैं।',
    },
    heard: null,
    language: 'hinglish',
    ...overrides,
  };
}
