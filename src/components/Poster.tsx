import { useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { TIERS } from '../data/tiers';
import type { Card, SlotId } from '../lib/cards';
import { groupBySlot, traySlots } from '../lib/cards';
import { CardView } from './Card';

const DESIGN_W = 1080;
const DESIGN_H = 1350;
/** 一档一行能放几张：设计宽度 - 色块 - 托盘内边距，再按卡片+间距切 */
const CAP = (designW: number) => Math.max(1, Math.floor((designW - 230 - 28 + 9) / 141));

interface PosterProps {
  title: string;
  cards: Card[];
  selectedId: string | null;
  editingId: string | null;
  hoverSlot: SlotId | null;
  dragId: string | null;
  onTitle: (value: string) => void;
  onCardDown: (card: Card, event: ReactPointerEvent<HTMLDivElement>) => void;
  onCardEdit: (card: Card) => void;
  onCommit: (card: Card, value: string) => void;
  onCancelEdit: () => void;
}

/** 题目最多两行，超出的滚掉 */
function SubjectField({
  value,
  unit,
  onChange,
}: {
  value: string;
  unit: number;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value, unit]);

  return (
    <textarea
      ref={ref}
      className="poster__subject"
      rows={1}
      aria-label="题目"
      value={value}
      maxLength={34}
      placeholder="写个题目"
      spellCheck={false}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function Poster({
  title,
  cards,
  selectedId,
  editingId,
  hoverSlot,
  dragId,
  onTitle,
  onCardDown,
  onCardEdit,
  onCommit,
  onCancelEdit,
}: PosterProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState(0.5);
  const [limit, setLimit] = useState(5);

  /* 海报框就是画布：宽高都归 flex 管，字号/卡片按 min(宽,高) 推一个单位走 */
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const fit = () => {
      const { clientWidth, clientHeight } = box;
      if (!clientWidth || !clientHeight) return;
      const u = Math.min(clientWidth / DESIGN_W, clientHeight / DESIGN_H);
      setUnit(u);
      setLimit(CAP(clientWidth / u));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const groups = groupBySlot(cards);

  return (
    <div className="posterViewport">
      <div className="posterBox" ref={boxRef}>
        <div className="posterFrame">
          <article className="poster" style={{ ['--u' as string]: `${unit}px` }}>
            <div className="poster__head">
              <h1 className="poster__title" aria-label="从夯到拉锐评">
                <span>从</span>
                <span>夯</span>
                <span>到</span>
                <span className="poster__title--hollow">拉</span>
                <span>锐</span>
                <span>评</span>
              </h1>
              <SubjectField value={title} unit={unit} onChange={onTitle} />
            </div>

            <div className="poster__rows">
              {TIERS.map((tier) => {
                const { shown, hidden } = traySlots(groups[tier.id], limit);
                return (
                  <div
                    key={tier.id}
                    className="row board"
                    data-slot={tier.id}
                    data-drop={dragId && hoverSlot === tier.id ? 'true' : 'false'}
                  >
                    <div className="plate" style={{ background: tier.color, color: tier.ink }}>
                      <span
                        className="plate__label"
                        data-long={
                          tier.label.length > 2 && /[\u4e00-\u9fa5]/.test(tier.label)
                            ? 'true'
                            : 'false'
                        }
                      >
                        {tier.label}
                      </span>
                    </div>

                    <div className="tray">
                      {shown.map((card) => (
                        <CardView
                          key={card.id}
                          card={card}
                          selected={selectedId === card.id}
                          editing={editingId === card.id}
                          dragging={dragId === card.id}
                          onPointerDown={(event) => onCardDown(card, event)}
                          onDoubleClick={() => onCardEdit(card)}
                          onCommit={(value) => onCommit(card, value)}
                          onCancel={onCancelEdit}
                        />
                      ))}
                      {hidden > 0 && <span className="tray__more">+{hidden}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
