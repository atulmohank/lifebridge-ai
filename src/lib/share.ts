import type { Analysis, Fields } from '../../shared/schema';

/**
 * What a hand-off is built from and how the person chose to share it. Kept apart from report
 * formatting so the session reducer can hold share choices without importing the formatter.
 */

export interface ShareOptions {
  readonly excludeNames: boolean;
  readonly excludeLocation: boolean;
  /** Only included when the person typed it and chose to include it. */
  readonly callbackPhone: string | null;
}

export interface ActionTaken {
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
