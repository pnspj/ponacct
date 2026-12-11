import type { KeyboardEvent } from 'react';

/**
 * True while an IME is composing, so Enter (confirm) and Esc (cancel) belong to the conversion,
 * not to the field. Safari reports the confirming Enter with isComposing false but keyCode 229.
 */
export const isComposing = (e: KeyboardEvent) => e.nativeEvent.isComposing || e.keyCode === 229;
