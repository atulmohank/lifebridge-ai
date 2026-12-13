/** Report labels and placeholders in each report language. Plain data, no logic. */

export const NAME_WITHHELD = { en: '[name withheld]', hi: '[नाम छिपाया गया]' } as const;
export const LOCATION_WITHHELD = { en: '[location withheld]', hi: '[जगह छिपाई गई]' } as const;

export const LABELS = {
  en: {
    heading: 'LIFEBridge incident report',
    outdated: 'Some steps were made before the latest corrections and may not match them.',
    urgency: 'Urgency',
    location: 'Location',
    affected: 'Who is affected',
    incident: 'What happened',
    people: 'Number of people',
    unknown: 'not known yet',
    missing: 'Not yet known',
    summary: 'Summary',
    summaryWithheld: 'left out to protect privacy',
    summaryStale: 'made before your location correction; update the plan to include it',
    summaryCorrected:
      'left out because it was written before your corrections; the facts above are current',
    steps: 'Suggested first steps',
    stepsCorrected:
      'Suggested first steps (may not reflect your corrections; the facts above are current)',
    taken: 'Actions already taken',
    callback: 'Callback number',
    reporter: 'Reported by',
    reporterOther: 'someone helping the affected person',
    reporterSelf: 'the affected person',
    notDispatched: 'No emergency service has been contacted by this app. Call 112.',
  },
  hi: {
    heading: 'LIFEBridge घटना रिपोर्ट',
    outdated: 'कुछ कदम ताज़ा सुधारों से पहले बने थे और उनसे मेल नहीं खा सकते।',
    urgency: 'तात्कालिकता',
    location: 'जगह',
    affected: 'कौन प्रभावित है',
    incident: 'क्या हुआ',
    people: 'लोगों की संख्या',
    unknown: 'अभी पता नहीं',
    missing: 'अभी पता नहीं',
    summary: 'सारांश',
    summaryWithheld: 'निजता के लिए छोड़ा गया',
    summaryStale: 'जगह के सुधार से पहले बना था; इसे शामिल करने के लिए योजना अपडेट करें',
    summaryCorrected: 'छोड़ा गया, क्योंकि यह आपके सुधारों से पहले लिखा गया था; ऊपर की जानकारी ताज़ा है',
    steps: 'सुझाए गए पहले कदम',
    stepsCorrected: 'सुझाए गए पहले कदम (शायद इनमें आपके सुधार न हों; ऊपर की जानकारी ताज़ा है)',
    taken: 'अब तक उठाए गए कदम',
    callback: 'कॉलबैक नंबर',
    reporter: 'रिपोर्ट करने वाले',
    reporterOther: 'प्रभावित व्यक्ति की मदद करने वाला व्यक्ति',
    reporterSelf: 'प्रभावित व्यक्ति स्वयं',
    notDispatched: 'इस ऐप ने किसी आपातकालीन सेवा से संपर्क नहीं किया है। 112 पर कॉल करें।',
  },
} as const;

export const URGENCY_WORDS = {
  en: { critical: 'Critical', urgent: 'Urgent', moderate: 'Soon', low: 'Not urgent' },
  hi: { critical: 'गंभीर', urgent: 'तुरंत', moderate: 'जल्द', low: 'तुरंत नहीं' },
} as const;
