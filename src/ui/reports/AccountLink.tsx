import type { ComponentProps } from 'react';
import { Badge } from '../Badge';

type Props = ComponentProps<typeof Badge> & { onOpen: () => void };

/** A badge that navigates somewhere else in the result pane when clicked. */
export function AccountLink({ onOpen, ...badge }: Props) {
  return (
    <button type="button" className="badge-link" onClick={onOpen}>
      <Badge {...badge} />
    </button>
  );
}
