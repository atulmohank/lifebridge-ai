import type { UiLanguage } from '../../shared/schema';
import { UNKNOWN_PLACE, replaceTerms, staleLocation } from '../../shared/text';
import { LOCATION_WITHHELD, NAME_WITHHELD } from './reportLabels';
import type { ReportInput, ShareOptions } from './share';

/**
 * Privacy and correction rules shared by the call script, the on-screen preview and the
 * exported report, so every outgoing text withholds and updates the same things.
 */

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
export function locationText(
  input: ReportInput,
  options: ShareOptions,
  lang: UiLanguage,
): string | null {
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
export function currentProse(
  text: string,
  input: ReportInput,
  options: ShareOptions,
  lang: UiLanguage,
): string {
  const place = locationText(input, options, lang) ?? UNKNOWN_PLACE[lang];
  return replaceTerms(text, staleTerms(input), place);
}

/** Applies the person's privacy choices to any free text that goes out. */
export function applyPrivacy(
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
export function privacyFiltered(options: ShareOptions): boolean {
  return options.excludeNames || options.excludeLocation;
}

/** The location changed after the analysis was made, so its prose may describe the old place. */
/**
 * The person corrected the number of people or what happened. The model's prose may still
 * state the old fact (it can repeat its first answer even after a re-analysis), and digits or
 * words cannot be swapped safely, so hand-off text is built from the reviewed fields instead.
 */
export function factsCorrected(input: ReportInput): boolean {
  return input.fields.peopleCount.source === 'user' || input.fields.incident.source === 'user';
}

export function locationIsStale(input: ReportInput): boolean {
  return staleTerms(input).length > 0;
}
