import type { UiLanguage } from '../../shared/schema';
import { scrubPhoneNumbers } from '../../shared/phoneScrub';
import { STRINGS } from '../i18n/strings';
import { LABELS, URGENCY_WORDS } from './reportLabels';
import {
  applyPrivacy,
  currentProse,
  factsCorrected,
  locationIsStale,
  locationText,
  privacyFiltered,
} from './reportPrivacy';
import {
  DEFAULT_SHARE_OPTIONS,
  type ActionTaken,
  type ReportInput,
  type ShareOptions,
} from './share';

/**
 * Report formatting: the one place that turns an analysis + the person's corrections into the
 * call script and the shareable report. Pure functions only.
 */

export { DEFAULT_SHARE_OPTIONS, type ReportInput, type ShareOptions } from './share';

function summaryText(input: ReportInput, options: ShareOptions, lang: UiLanguage): string {
  if (privacyFiltered(options)) return LABELS[lang].summaryWithheld;
  if (locationIsStale(input)) return LABELS[lang].summaryStale;
  if (factsCorrected(input)) return LABELS[lang].summaryCorrected;
  return input.analysis.report[lang];
}

/** A typed fact read out as a sentence: ends with a full stop in the script's language. */
function asSentence(text: string, lang: UiLanguage): string {
  const trimmed = text.trim();
  if (trimmed === '' || /[.!?।]$/u.test(trimmed)) return trimmed;
  return `${trimmed}${lang === 'hi' ? '।' : '.'}`;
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
    // After a correction the model's sentence may still state the old place (in a form exact
    // matching cannot find: "Neem Chowk" for "गली नंबर 3, नीम चौक"), count or incident, so the
    // reviewed incident field is used instead.
    situation:
      locationIsStale(input) || factsCorrected(input)
        ? asSentence(input.fields.incident.value ?? '', lang)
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
    `${factsCorrected(input) ? LABELS.en.stepsCorrected : LABELS.en.steps}:`,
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
