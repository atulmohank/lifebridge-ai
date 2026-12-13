import { useState } from 'react';
import { useStrings } from '../../i18n/useStrings';
import { EXAMPLES, type Example } from '../../lib/examples';
import { toAttachment } from '../../lib/media';
import type { Draft } from '../../lib/session';

interface ExamplesProps {
  readonly onLoad: (draft: Draft) => void;
}

async function draftFor(example: Example): Promise<Draft> {
  const image = example.imageUrl
    ? await toAttachment(await (await fetch(example.imageUrl)).blob(), 'image/png')
    : null;
  return { text: example.text, image, audio: null, helpingOther: example.helpingOther };
}

/** Three fictional scenarios, clearly labelled, that fill the composer. */
export function Examples({ onLoad }: ExamplesProps): React.JSX.Element {
  const t = useStrings();
  const [busy, setBusy] = useState<Example['id'] | null>(null);
  const labels: Readonly<Record<Example['id'], string>> = {
    road: t.exampleRoad,
    elder: t.exampleElder,
    conflict: t.exampleConflict,
  };

  const load = async (example: Example): Promise<void> => {
    setBusy(example.id);
    try {
      onLoad(await draftFor(example));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="examples-title">
      <h2 id="examples-title" className="text-lg font-bold">
        {t.examplesTitle}
      </h2>
      <p className="mb-3 text-sm text-ink-soft">{t.examplesNote}</p>
      <ul className="flex flex-wrap gap-2 lg:flex-col lg:items-start">
        {EXAMPLES.map((example) => (
          <li key={example.id}>
            <button
              type="button"
              onClick={() => void load(example)}
              disabled={busy !== null}
              data-example={example.id}
              className="min-h-11 rounded-pill border-2 border-dashed border-coral bg-coral-wash px-4 py-1.5 text-left text-base font-bold text-coral-ink hover:border-solid disabled:opacity-60"
            >
              {labels[example.id]}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
