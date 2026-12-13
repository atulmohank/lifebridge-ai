interface ScrollTextProps {
  readonly text: string;
  readonly labelledBy: string;
  readonly className?: string;
}

/** Scrollable, keyboard-reachable block of plain text (reports and previews). */
export function ScrollText({
  text,
  labelledBy,
  className = '',
}: ScrollTextProps): React.JSX.Element {
  return (
    <pre
      aria-labelledby={labelledBy}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable region must be keyboard reachable (WCAG 2.1.1)
      tabIndex={0}
      className={`overflow-auto rounded-2xl p-4 font-sans text-base whitespace-pre-wrap ${className}`}
    >
      {text}
    </pre>
  );
}
