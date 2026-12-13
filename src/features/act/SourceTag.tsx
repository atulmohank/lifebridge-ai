import type { Source } from '../../../shared/schema';
import { Badge } from '../../components/ui/Badge';
import { useStrings } from '../../i18n/useStrings';

/** Marks where a claim came from. Typed text is the default and carries no tag. */
export function SourceTag({
  source,
}: {
  readonly source: Source | null;
}): React.JSX.Element | null {
  const t = useStrings();
  switch (source) {
    case 'image':
      return (
        <Badge tone="source" icon="forward">
          {t.fromForwarded}
        </Badge>
      );
    case 'audio':
      return (
        <Badge tone="source" icon="mic">
          {t.fromVoice}
        </Badge>
      );
    case 'user':
      return (
        <Badge tone="low" icon="check">
          {t.fromYou}
        </Badge>
      );
    case 'text':
    case null:
      return null;
  }
}
