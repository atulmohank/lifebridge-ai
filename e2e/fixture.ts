/** Deterministic API answer for e2e runs (CI has no Gemini key). */
export const ANALYSIS = {
  urgency: 'critical',
  urgencyReason: 'A building fire with people trapped by smoke can become life-threatening fast.',
  warnings: ['Do not use the lift.', 'Stay low under the smoke.'],
  steps: [
    { text: 'Call 112 now and say people are trapped on the 2nd floor.', source: 'text' },
    { text: 'Move everyone you can away from the smoke.', source: 'text' },
    { text: 'Keep the stairwell clear for firefighters.', source: 'text' },
  ],
  fields: {
    location: { value: 'Behind Sector 14 market', source: 'text' },
    affected: { value: 'Three people on the 2nd floor', source: 'text' },
    incident: { value: 'Building fire with heavy smoke', source: 'text' },
    peopleCount: { value: '3', source: 'text' },
  },
  generalArea: 'Sector 14',
  missingDetails: ['building name', 'anyone injured'],
  contradictions: [
    {
      field: 'location',
      summary:
        'Your message says Sector 14 market; the forwarded message says Sector 41 bus depot.',
      options: [
        { value: 'Behind Sector 14 market', source: 'text' },
        { value: 'Sector 41 bus depot', source: 'image' },
      ],
    },
  ],
  identifyingNames: [],
  resourceIds: ['erss-112'],
  callScript: {
    en: 'There is a fire in a building with three people trapped on the 2nd floor.',
    hi: 'एक इमारत में आग लगी है और दूसरी मंज़िल पर तीन लोग फँसे हैं।',
  },
  report: {
    en: 'Building fire reported; three people trapped on the 2nd floor; heavy smoke.',
    hi: 'इमारत में आग; दूसरी मंज़िल पर तीन लोग फँसे; बहुत धुआँ।',
  },
  heard: null,
  language: 'hinglish',
} as const;
