/**
 * Fictional demo scenarios. Names, places and events are invented for demonstration.
 * The third one pairs a Hinglish message with a forwarded screenshot that names a different
 * place, to show how LIFEBridge surfaces disagreement instead of guessing.
 */
export interface Example {
  readonly id: 'road' | 'elder' | 'conflict';
  readonly text: string;
  readonly imageUrl: string | null;
  readonly helpingOther: boolean;
}

export const EXAMPLES: readonly Example[] = [
  {
    id: 'road',
    text:
      'Two-wheeler skidded on the flyover exit near Lotus Park, Ward 9. The rider is sitting up, ' +
      'his leg is bleeding a lot and he says his neck hurts. Traffic is still moving around us.',
    imageUrl: null,
    helpingOther: true,
  },
  {
    id: 'elder',
    text:
      'मेरी पड़ोसी आंटी (लगभग 75 साल) रसोई में गिर गई हैं। होश में हैं पर उठ नहीं पा रहीं, ' +
      'कूल्हे में बहुत दर्द है। घर में और कोई नहीं है। गली नंबर 3, नीम चौक।',
    imageUrl: null,
    helpingOther: true,
  },
  {
    id: 'conflict',
    text:
      'Bhaiya jaldi help chahiye, Sector 14 market ke peeche wali building mein aag lagi hai, ' +
      'dhuan bahut hai, 2nd floor pe 3 log fanse hain. Ye forwarded message bhi aaya hai group mein.',
    imageUrl: '/examples/forwarded-message.png',
    helpingOther: true,
  },
];
