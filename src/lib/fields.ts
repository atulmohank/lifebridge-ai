import {
  FIELD_KEYS,
  type Analysis,
  type Corrections,
  type FieldKey,
  type FieldValue,
  type Fields,
} from '../../shared/schema';

/** Fields as the person sees them: their edits win over what the model inferred. */
export function effectiveFields(analysis: Analysis, edits: Corrections): Fields {
  const pick = (key: FieldKey): FieldValue => {
    const edit = edits[key];
    return edit === undefined
      ? analysis.fields[key]
      : // Untrimmed, so a space typed into a controlled input is not eaten mid-word.
        { value: edit.trim() === '' ? null : edit, source: 'user' };
  };
  return {
    location: pick('location'),
    affected: pick('affected'),
    incident: pick('incident'),
    peopleCount: pick('peopleCount'),
  };
}

/** Keys whose edited value differs from what the current analysis was built on. */
export function changedFields(
  analysis: Analysis,
  edits: Corrections,
  applied: Corrections,
): FieldKey[] {
  return FIELD_KEYS.filter((key) => {
    const edit = edits[key];
    if (edit === undefined) return false;
    const basis = applied[key] ?? analysis.fields[key].value ?? '';
    return edit.trim() !== basis.trim();
  });
}

export function isOutdated(analysis: Analysis, edits: Corrections, applied: Corrections): boolean {
  return changedFields(analysis, edits, applied).length > 0;
}
