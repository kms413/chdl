import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Card, SlotId } from './cards';

interface Hit {
  slot: SlotId | null;
  beforeId: string | null;
  pool: boolean;
}

export interface GhostState {
  card: Card;
  x: number;
  y: number;
  ox: number;
  oy: number;
}

interface Session {
  card: Card;
  sx: number;
  sy: number;
  ox: number;
  oy: number;
  moved: boolean;
}

/** 找到指针底下是编辑区还是某一档，以及该插在谁前面 */
function hitTest(x: number, y: number, ignoreId: string): Hit | null {
  const element = document.elementFromPoint(x, y) as HTMLElement | null;
  if (element?.closest('[data-pool]')) return { pool: true, slot: null, beforeId: null };
  const slotEl = element?.closest<HTMLElement>('[data-slot]');
  if (!slotEl) return null;
  const slot = slotEl.dataset.slot as SlotId;
  const cards = Array.from(slotEl.querySelectorAll<HTMLElement>('[data-card-id]')).filter(
    (node) => node.dataset.cardId !== ignoreId,
  );

  let bestId: string | null = null;
  let bestSide: 'before' | 'after' = 'after';
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const node of cards) {
    const rect = node.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const distance = (cx - x) ** 2 + (cy - y) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestId = node.dataset.cardId ?? null;
      bestSide = x < cx ? 'before' : 'after';
    }
  }

  if (!bestId) return { pool: false, slot, beforeId: null };
  if (bestSide === 'before') return { pool: false, slot, beforeId: bestId };
  const index = cards.findIndex((node) => node.dataset.cardId === bestId);
  return { pool: false, slot, beforeId: cards[index + 1]?.dataset.cardId ?? null };
}

export function useCardDrag(handlers: {
  onSelect: (id: string) => void;
  onMove: (id: string, slot: SlotId | null, beforeId: string | null) => void;
  onDragStart?: (id: string) => void;
}) {
  const [ghost, setGhost] = useState<GhostState | null>(null);
  const [hoverSlot, setHoverSlot] = useState<SlotId | null>(null);
  const [hoverPool, setHoverPool] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  /** 这一轮指针到底拖没拖过：点一下是编辑，拖一下是换位 */
  const movedRef = useRef(false);

  const session = useRef<Session | null>(null);
  const callback = useRef(handlers);
  callback.current = handlers;

  const moveRef = useRef<(event: PointerEvent) => void>(() => {});
  const endRef = useRef<(event: PointerEvent) => void>(() => {});

  const onPointerMove = useCallback((event: PointerEvent) => moveRef.current(event), []);
  const onPointerUp = useCallback((event: PointerEvent) => endRef.current(event), []);

  moveRef.current = (event) => {
    const current = session.current;
    if (!current) return;
    if (!current.moved) {
      if (Math.hypot(event.clientX - current.sx, event.clientY - current.sy) < 6) return;
      current.moved = true;
      movedRef.current = true;
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
      window.getSelection()?.removeAllRanges();
      setDragId(current.card.id);
      callback.current.onDragStart?.(current.card.id);
    }
    setGhost({
      card: current.card,
      x: event.clientX,
      y: event.clientY,
      ox: current.ox,
      oy: current.oy,
    });
    const hit = hitTest(event.clientX, event.clientY, current.card.id);
    setHoverSlot(hit && !hit.pool ? hit.slot : null);
    setHoverPool(!!hit?.pool);
  };

  endRef.current = (event) => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    const current = session.current;
    session.current = null;
    if (current?.moved && event.type === 'pointerup') {
      const hit = hitTest(event.clientX, event.clientY, current.card.id);
      if (hit) {
        callback.current.onMove(current.card.id, hit.pool ? null : hit.slot, hit.beforeId);
      }
    }
    setGhost(null);
    setHoverSlot(null);
    setHoverPool(false);
    setDragId(null);
  };

  const start = useCallback(
    (card: Card, event: ReactPointerEvent<HTMLDivElement>, fromText = false) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const blocked = (event.target as HTMLElement).closest(
        fromText ? 'button' : 'input, textarea, button',
      );
      if (blocked) return;
      movedRef.current = false;
      callback.current.onSelect(card.id);
      const rect = event.currentTarget.getBoundingClientRect();
      session.current = {
        card,
        sx: event.clientX,
        sy: event.clientY,
        ox: event.clientX - rect.left,
        oy: event.clientY - rect.top,
        moved: false,
      };
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    },
    [onPointerMove, onPointerUp],
  );

  return { start, ghost, hoverSlot, hoverPool, dragId, movedRef };
}
