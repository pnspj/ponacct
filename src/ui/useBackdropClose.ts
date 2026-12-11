import { useRef, type MouseEvent, type PointerEvent } from 'react';

/** Whether the pointer is on the backdrop: outside the dialog's box, not merely on its own padding. */
const onBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
  if (e.target !== e.currentTarget) return false;
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
};

/**
 * Props for a modal <dialog> that closes when its backdrop is clicked. Clicks on the dialog's own padding
 * also target the dialog element, so the position decides; and the press must start on the backdrop too,
 * so a drag that begins inside (selecting text, say) and ends outside does not close it.
 */
export function useBackdropClose(close?: () => void) {
  const pressedOnBackdrop = useRef(false);
  return {
    onPointerDown: (e: PointerEvent<HTMLDialogElement>) => {
      pressedOnBackdrop.current = onBackdrop(e);
    },
    onClick: (e: MouseEvent<HTMLDialogElement>) => {
      const fromBackdrop = pressedOnBackdrop.current;
      pressedOnBackdrop.current = false;
      if (!fromBackdrop || !onBackdrop(e)) return;
      if (close) close();
      else e.currentTarget.close();
    },
  };
}
