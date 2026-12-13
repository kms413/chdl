import { CARD_LIMIT, TIERS } from '../data/tiers';
import type { TierId } from '../data/tiers';

export type SlotId = TierId;

export interface Card {
  id: string;
  name: string;
  /** dataURL；有图时卡片显示图，没图时显示文字块 */
  img: string | null;
  /** null = 还在编辑区，没排进档里 */
  slot: SlotId | null;
}

export const MAX_CARDS = 30;

let seq = 0;
const uid = () => `c${(seq += 1)}`;

export function makeCard(name: string, slot: SlotId | null = null, img: string | null = null): Card {
  return { id: uid(), name, img, slot };
}

export function updateCard(cards: Card[], id: string, patch: Partial<Omit<Card, 'id'>>): Card[] {
  return cards.map((card) => (card.id === id ? { ...card, ...patch } : card));
}

export function removeCard(cards: Card[], id: string): Card[] {
  return cards.filter((card) => card.id !== id);
}

export const isBlank = (card: Card | null | undefined): boolean =>
  !!card && !card.name.trim() && !card.img;

/** 拖到某档：beforeId 为 null 表示放在该档末尾；slot 为 null 表示退回编辑区 */
export function moveCard(
  cards: Card[],
  id: string,
  slot: SlotId | null,
  beforeId: string | null,
): Card[] {
  const moving = cards.find((card) => card.id === id);
  if (!moving) return cards;
  if (slot === null) return cards.map((card) => (card.id === id ? { ...card, slot: null } : card));
  const rest = cards.filter((card) => card.id !== id);
  const next: Card = { ...moving, slot };
  const at = beforeId ? rest.findIndex((card) => card.id === beforeId) : -1;
  if (at >= 0) {
    rest.splice(at, 0, next);
    return rest;
  }
  let last = -1;
  rest.forEach((card, index) => {
    if (card.slot === slot) last = index;
  });
  if (last >= 0) rest.splice(last + 1, 0, next);
  else rest.push(next);
  return rest;
}

export function groupBySlot(cards: Card[]): Record<SlotId, Card[]> {
  const groups: Record<SlotId, Card[]> = { hang: [], top: [], above: [], npc: [], la: [] };
  for (const card of cards) if (card.slot) groups[card.slot].push(card);
  return groups;
}

/** 一档摆不下的时候，最后一个位置让给 +N；N 是没露出来的张数 */
export function traySlots(list: Card[], limit = CARD_LIMIT): { shown: Card[]; hidden: number } {
  if (list.length <= limit) return { shown: list, hidden: 0 };
  const shown = list.slice(0, Math.max(1, limit - 1));
  return { shown, hidden: list.length - shown.length };
}

const gauss = () => {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

export function randomTier(): SlotId {
  const score = 2 + gauss() * 1.12;
  return TIERS[Math.max(0, Math.min(TIERS.length - 1, Math.round(score)))].id;
}

/** 把已经排上去的重排一遍，编辑区里的不动 */
export function reroll(cards: Card[]): Card[] {
  return cards.map((card) => (card.slot ? { ...card, slot: randomTier() } : card));
}

export function toCopyText(title: string, cards: Card[]): string {
  const groups = groupBySlot(cards);
  const head = `【从夯到拉】${title.trim() || '今天排点什么'}`;
  const lines = TIERS.map((tier) => {
    const names = groups[tier.id].map((card) => card.name.trim() || '（图）');
    return `${tier.label}：${names.length ? names.join('、') : '空'}`;
  });
  return [head, ...lines, '—— 凭印象判定，不给理由'].join('\n');
}
