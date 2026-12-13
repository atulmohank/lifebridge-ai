import { useEffect, useRef, type ReactNode } from 'react';
import { useStrings } from '../../i18n/useStrings';
import { Button } from './Button';

interface SheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly children: ReactNode;
}

/**
 * Modal sheet built on the native <dialog>: focus is trapped, Escape closes it and focus
 * returns to the opener. Slides up from the bottom on phones, centred on wide screens.
 */
export function Sheet({ open, onClose, title, children }: SheetProps): React.JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useStrings();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="sheet-title"
      className="no-print m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-card bg-ivory p-0 text-ink sm:m-auto sm:max-w-2xl sm:rounded-card"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-sand bg-ivory px-5 py-3">
        <h2 id="sheet-title" className="text-xl font-bold">
          {title}
        </h2>
        <Button variant="quiet" onClick={onClose}>
          {t.close}
        </Button>
      </div>
      <div className="px-5 pt-4 pb-8">{children}</div>
    </dialog>
  );
}
