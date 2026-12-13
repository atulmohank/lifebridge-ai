import type { Analysis, Fields, UiLanguage } from '../../shared/schema';
import { scrubPhoneNumbers } from '../../shared/phoneScrub';

/**
 * Report formatting: the one place that turns an analysis + the person's corrections into the
 * call script and the shareable report. Pure functions only.
 */

export interface ShareOptions {
  readonly excludeNames: boolean;
  readonly excludeLocation: boolean;
  /** Only included when the person typed it and chose to include it. */
  readonly callbackPhone: string | null;
}

interface ActionTaken {
  readonly text: string;
  /** Local time the person marked it done, e.g. "14:05". */
  readonly at: string;
}

export interface ReportInput {
  readonly analysis: Analysis;
  readonly fields: Fields;
  readonly helpingOther: boolean;
  readonly outdated: boolean;
  readonly actionsTaken?: readonly ActionTaken[];
}

export const DEFAULT_SHARE_OPTIONS: ShareOptions = {
  excludeNames: false,
  excludeLocation: false,
  callbackPhone: null,
};

const NAME_WITHHELD = { en: '[name withheld]', hi: '[नाम छिपाया गया]' } as const;
const LOCATION_WITHHELD = { en: '[location withheld]', hi: '[जगह छिपाई गई]' } as const;

const LABELS = {
  en: {
    heading: 'LIFEBridge incident report',
    unverified: 'Unverified, prepared by the person reporting. Confirm with authorities.',
    outdated: 'Some steps were made before the latest corrections and may not match them.',
    urgency: 'Urgency',
    location: 'Location',
    affected: 'Who is affected',
    incident: 'What happened',
    people: 'Number of people',
    unknown: 'not known yet',
    missing: 'Not yet known',
    summary: 'Summary',
    steps: 'Suggested first steps',
    taken: 'Actions already taken',
    callback: 'Callback number',
    reporter: 'Reported by',
    reporterOther: 'someone helping the affected person',
    reporterSelf: 'the affected person',
    notDispatched: 'No emergency service has been contacted by this app. Call 112.',
  },
  hi: {
    heading: 'LIFEBridge घटना रिपोर्ट',
    unverified: 'अपुष्ट, रिपोर्ट करने वाले व्यक्ति द्वारा तैयार। अधिकारियों से पुष्टि करें।',
    outdated: 'कुछ कदम ताज़ा सुधारों से पहले बने थे और उनसे मेल नहीं खा सकते।',
    urgency: 'तात्कालिकता',
    location: 'जगह',
    affected: 'कौन प्रभावित है',
    incident: 'क्या हुआ',
    people: 'लोगों की संख्या',
    unknown: 'अभी पता नहीं',
    missing: 'अभी पता नहीं',
    summary: 'सारांश',
    steps: 'सुझाए गए पहले कदम',
    taken: 'अब तक उठाए गए कदम',
    callback: 'कॉलबैक नंबर',
    reporter: 'रिपोर्ट करने वाले',
    reporterOther: 'प्रभावित व्यक्ति की मदद करने वाला व्यक्ति',
    reporterSelf: 'प्रभावित व्यक्ति स्वयं',
    notDispatched: 'इस ऐप ने किसी आपातकालीन सेवा से संपर्क नहीं किया है। 112 पर कॉल करें।',
  },
} as const;

const URGENCY_WORDS = {
  en: { critical: 'Critical', urgent: 'Urgent', moderate: 'Soon', low: 'Not urgent' },
  hi: { critical: 'गंभीर', urgent: 'तुरंत', moderate: 'जल्द', low: 'तुरंत नहीं' },
} as const;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Replaces each given term (case-insensitive) with a placeholder. */
export function redactTerms(text: string, terms: readonly string[], placeholder: string): string {
  return terms
    .map((term) => term.trim())
    .filter((term) => term.length >= 2)
    .sort((a, b) => b.length - a.length)
    .reduce((acc, term) => acc.replace(new RegExp(escapeRegExp(term), 'gi'), placeholder), text);
}

function locationText(input: ReportInput, options: ShareOptions, lang: UiLanguage): string | null {
  const exact = input.fields.location.value;
  if (!options.excludeLocation) return exact;
  return input.analysis.generalArea ?? (exact ? LOCATION_WITHHELD[lang] : null);
}

/** Applies the person's privacy choices to any free text that goes out. */
function applyPrivacy(
  text: string,
  input: ReportInput,
  options: ShareOptions,
  lang: UiLanguage,
): string {
  const withoutNames = options.excludeNames
    ? redactTerms(text, input.analysis.identifyingNames, NAME_WITHHELD[lang])
    : text;
  const exact = input.fields.location.value;
  if (!options.excludeLocation || !exact) return withoutNames;
  const replacement = input.analysis.generalArea ?? LOCATION_WITHHELD[lang];
  return redactTerms(withoutNames, [exact], replacement);
}

function joinMissing(missing: readonly string[], lang: UiLanguage): string {
  return missing.join(lang === 'hi' ? ', ' : '; ');
}

interface ScriptFacts {
  readonly place: string | null;
  readonly people: string | null;
  readonly missing: string;
  readonly situation: string;
  readonly helpingOther: boolean;
}

function englishScript(f: ScriptFacts): string[] {
  return [
    f.place
      ? `I'm reporting an incident near ${f.place}.`
      : `I'm reporting an incident. I do not know the exact location yet.`,
    f.situation,
    f.people ? `Number of people affected: ${f.people}.` : '',
    f.missing ? `We do not yet know: ${f.missing}.` : '',
    f.helpingOther ? 'I am calling to help someone else.' : 'I am calling about myself.',
  ];
}

function hindiScript(f: ScriptFacts): string[] {
  return [
    f.place
      ? `मैं ${f.place} के पास हुई एक घटना की सूचना दे रहा/रही हूँ।`
      : 'मैं एक घटना की सूचना दे रहा/रही हूँ। सटीक जगह अभी पता नहीं है।',
    f.situation,
    f.people ? `प्रभावित लोगों की संख्या: ${f.people}।` : '',
    f.missing ? `हमें अभी यह नहीं पता: ${f.missing}।` : '',
    f.helpingOther ? 'मैं किसी और की मदद के लिए कॉल कर रहा/रही हूँ।' : 'मैं अपने लिए कॉल कर रहा/रही हूँ।',
  ];
}

/** Bilingual call script built from the person's current facts, so it always matches them. */
export function buildCallScript(
  input: ReportInput,
  lang: UiLanguage,
  options: ShareOptions = DEFAULT_SHARE_OPTIONS,
): string {
  const facts: ScriptFacts = {
    place: locationText(input, options, lang),
    people: input.fields.peopleCount.value,
    missing: joinMissing(input.analysis.missingDetails, lang),
    situation: input.analysis.callScript[lang],
    helpingOther: input.helpingOther,
  };
  const parts = lang === 'en' ? englishScript(facts) : hindiScript(facts);
  return applyPrivacy(parts.filter(Boolean).join(' '), input, options, lang);
}

function reportSection(input: ReportInput, options: ShareOptions, lang: UiLanguage): string[] {
  const l = LABELS[lang];
  const { fields, analysis } = input;
  const value = (v: string | null): string => v ?? l.unknown;
  const phone = options.callbackPhone?.trim();

  return [
    `${l.urgency}: ${URGENCY_WORDS[lang][analysis.urgency]}`,
    `${l.location}: ${value(locationText(input, options, lang))}`,
    `${l.affected}: ${value(fields.affected.value)}`,
    `${l.incident}: ${value(fields.incident.value)}`,
    `${l.people}: ${value(fields.peopleCount.value)}`,
    analysis.missingDetails.length > 0
      ? `${l.missing}: ${joinMissing(analysis.missingDetails, lang)}`
      : '',
    `${l.reporter}: ${input.helpingOther ? l.reporterOther : l.reporterSelf}`,
    phone ? `${l.callback}: ${phone}` : '',
    '',
    `${l.summary}: ${analysis.report[lang]}`,
  ].filter((line, i, all) => line !== '' || all[i - 1] !== '');
}

/**
 * The shareable report: English block, then Hindi block. Step text is in the interface
 * language the analysis was made in, so it is listed once under the English block.
 */
export function buildReport(input: ReportInput, options: ShareOptions): string {
  const steps = input.analysis.steps.map((step, i) => `${i + 1}. ${step.text}`);
  const lines = [
    LABELS.en.heading,
    LABELS.en.unverified,
    input.outdated ? LABELS.en.outdated : '',
    '',
    ...reportSection(input, options, 'en'),
    '',
    `${LABELS.en.steps}:`,
    ...steps,
    ...takenLines(input.actionsTaken ?? []),
    '',
    `— ${LABELS.hi.heading} —`,
    LABELS.hi.unverified,
    '',
    ...reportSection(input, options, 'hi'),
    '',
    LABELS.en.notDispatched,
    LABELS.hi.notDispatched,
  ];

  const text = lines.join('\n').replace(/\n{3,}/g, '\n\n');
  const privateText = applyPrivacy(text, input, options, 'en');
  return keepCallback(scrubPhoneNumbers(privateText), options.callbackPhone);
}

function takenLines(taken: readonly ActionTaken[]): string[] {
  if (taken.length === 0) return [];
  return [
    '',
    `${LABELS.en.taken} / ${LABELS.hi.taken}:`,
    ...taken.map((a) => `- ${a.at} ${a.text}`),
  ];
}

/** The scrubber removes unverified numbers; the person's own callback number is restored. */
function keepCallback(text: string, phone: string | null): string {
  const value = phone?.trim();
  if (!value) return text;
  return text
    .replace(`${LABELS.en.callback}: [number removed]`, `${LABELS.en.callback}: ${value}`)
    .replace(`${LABELS.hi.callback}: [number removed]`, `${LABELS.hi.callback}: ${value}`);
}

/** WhatsApp share link. Opened only from an explicit tap. */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
