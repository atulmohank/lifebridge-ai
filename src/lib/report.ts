import type { Analysis, Fields, UiLanguage } from '../../shared/schema';
import { scrubPhoneNumbers } from '../../shared/phoneScrub';
import { UNKNOWN_PLACE, replaceTerms, staleLocation } from '../../shared/text';
import { STRINGS } from '../i18n/strings';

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

/**
 * The model's coarse area is only trusted while the location is still the model's own: once
 * the person corrects or clears it, the area may describe the old place, so it is not used.
 */
function coarseArea(input: ReportInput): string | null {
  return input.fields.location.source === 'user' ? null : input.analysis.generalArea;
}

/**
 * The location line. With "exclude exact location" it is the model's coarse area when that is
 * still current, otherwise a withheld placeholder; unknown stays unknown.
 */
function locationText(input: ReportInput, options: ShareOptions, lang: UiLanguage): string | null {
  const exact = input.fields.location.value;
  if (!options.excludeLocation || !exact) return exact;
  return coarseArea(input) ?? LOCATION_WITHHELD[lang];
}

/** The model's location if the person has since changed or cleared it. */
function staleTerms(input: ReportInput): string[] {
  const stale = staleLocation(input.analysis.fields.location.value, input.fields.location.value);
  return stale ? [stale] : [];
}

/**
 * Model prose (summary, call script, steps) written before a location correction still names
 * the old place: it is replaced with the current location line, never shown as current.
 */
function currentProse(
  text: string,
  input: ReportInput,
  options: ShareOptions,
  lang: UiLanguage,
): string {
  const place = locationText(input, options, lang) ?? UNKNOWN_PLACE[lang];
  return replaceTerms(text, staleTerms(input), place);
}

/** Applies the person's privacy choices to any free text that goes out. */
function applyPrivacy(
  text: string,
  input: ReportInput,
  options: ShareOptions,
  lang: UiLanguage,
): string {
  const withoutNames = options.excludeNames
    ? replaceTerms(text, input.analysis.identifyingNames, NAME_WITHHELD[lang])
    : text;
  const exact = input.fields.location.value;
  if (!options.excludeLocation) return withoutNames;
  const terms = [...(exact ? [exact] : []), ...staleTerms(input)];
  return replaceTerms(withoutNames, terms, coarseArea(input) ?? LOCATION_WITHHELD[lang]);
}

/**
 * With names or the exact location left out, the model's free-text summary is not shared at
 * all: it is bilingual prose, and a name or place may appear in a form (another script, a
 * nickname) that exact matching cannot find. The rest of the report comes from fields.
 */
function privacyFiltered(options: ShareOptions): boolean {
  return options.excludeNames || options.excludeLocation;
}

/** The location changed after the analysis was made, so its prose may describe the old place. */
function locationIsStale(input: ReportInput): boolean {
  return staleTerms(input).length > 0;
}

function summaryText(input: ReportInput, options: ShareOptions, lang: UiLanguage): string {
  if (privacyFiltered(options)) return LABELS[lang].summaryWithheld;
  if (locationIsStale(input)) return LABELS[lang].summaryStale;
  return input.analysis.report[lang];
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
    missing: currentProse(joinMissing(input.analysis.missingDetails, lang), input, options, lang),
    // The model's sentence may name the old place in a form exact matching cannot find
    // ("Neem Chowk" for "गली नंबर 3, नीम चौक"), so the person's own incident field is used.
    situation: locationIsStale(input)
      ? (input.fields.incident.value ?? '')
      : input.analysis.callScript[lang],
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
  const prose = (text: string): string => currentProse(text, input, options, lang);

  return [
    `${l.urgency}: ${URGENCY_WORDS[lang][analysis.urgency]}`,
    `${l.location}: ${value(locationText(input, options, lang))}`,
    `${l.affected}: ${value(fields.affected.value)}`,
    `${l.incident}: ${value(fields.incident.value)}`,
    `${l.people}: ${value(fields.peopleCount.value)}`,
    analysis.missingDetails.length > 0
      ? `${l.missing}: ${prose(joinMissing(analysis.missingDetails, lang))}`
      : '',
    `${l.reporter}: ${input.helpingOther ? l.reporterOther : l.reporterSelf}`,
    phone ? `${l.callback}: ${phone}` : '',
    '',
    `${l.summary}: ${summaryText(input, options, lang)}`,
  ].filter((line, i, all) => line !== '' || all[i - 1] !== '');
}

/** Heading, the interface's "Unverified" label and, when it applies, the outdated warning. */
function blockHeader(input: ReportInput, lang: UiLanguage): string[] {
  const heading = lang === 'en' ? LABELS.en.heading : `— ${LABELS.hi.heading} —`;
  return [heading, STRINGS[lang].unverified, input.outdated ? LABELS[lang].outdated : '', ''];
}

/**
 * The shareable report: English block, then Hindi block, each with its own labels and its own
 * privacy placeholders. Step text is in the interface language the analysis was made in, so it
 * is listed once under the English block.
 */
export function buildReport(input: ReportInput, options: ShareOptions): string {
  const steps = input.analysis.steps.map(
    (step, i) => `${i + 1}. ${currentProse(step.text, input, options, 'en')}`,
  );
  const english = [
    ...blockHeader(input, 'en'),
    ...reportSection(input, options, 'en'),
    '',
    `${LABELS.en.steps}:`,
    ...steps,
    ...takenLines(input.actionsTaken ?? []),
  ];
  const hindi = [...blockHeader(input, 'hi'), ...reportSection(input, options, 'hi')];
  const block = (lines: readonly string[], lang: UiLanguage): string =>
    applyPrivacy(lines.join('\n'), input, options, lang);

  const text = [
    block(english, 'en'),
    '',
    block(hindi, 'hi'),
    '',
    LABELS.en.notDispatched,
    LABELS.hi.notDispatched,
  ]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
  return keepCallback(scrubPhoneNumbers(text), options.callbackPhone);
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
