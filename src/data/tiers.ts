export type TierId = 'hang' | 'top' | 'above' | 'npc' | 'la';

export interface Tier {
  id: TierId;
  /** 档位名，海报上打在左侧色块里 */
  label: string;
  /** 档位主色：网上那套「从夯到拉」图的经典配色 */
  color: string;
  /** 压在该色上的字色 */
  ink: string;
  /** 给面板和读屏用的一句解释 */
  hint: string;
}

/**
 * 从夯到拉：网上那套五级评价法，夯是天花板，拉完了是地板砖。
 * 色值是照梗图取的：金 → 橙 → 米白 → 灰绿 → 近黑，一档一色，不要渐变。
 */
export const TIERS: Tier[] = [
  { id: 'hang', label: '夯', color: '#FFC400', ink: '#1A1300', hint: '天花板' },
  { id: 'top', label: '顶级', color: '#F4571B', ink: '#1A0800', hint: '硬货' },
  { id: 'above', label: '人上人', color: '#E9E4D8', ink: '#17150F', hint: '还行' },
  { id: 'npc', label: 'NPC', color: '#8B958D', ink: '#0F1310', hint: '没存在感' },
  { id: 'la', label: '拉完了', color: '#26262B', ink: '#9E9EA6', hint: '贴地了' },
];

export const TIER_MAP: Record<TierId, Tier> = Object.fromEntries(
  TIERS.map((tier) => [tier.id, tier]),
) as Record<TierId, Tier>;

/** 海报上一档最多摆几张卡，超出的折成 +N */
export const CARD_LIMIT = 5;
