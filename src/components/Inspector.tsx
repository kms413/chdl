import { useEffect, useRef, useState } from 'react';
import type { DragEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { Card as CardModel } from '../lib/cards';
import { CardView } from './Card';

interface InspectorProps {
  /** 编辑区里的卡：还没排进档的 */
  cards: CardModel[];
  full: boolean;
  poolHover: boolean;
  selectedId: string | null;
  editingId: string | null;
  open: boolean;
  onClose: () => void;
  onEdit: (card: CardModel) => void;
  onStartDrag: (
    card: CardModel,
    event: ReactPointerEvent<HTMLDivElement>,
    fromText?: boolean,
  ) => void;
  onText: (id: string, value: string) => void;
  onCommit: (card: CardModel, value: string) => void;
  onCancelEdit: () => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  onSetImage: (id: string, file: File) => void;
  onClearPool: () => void;
}

/** 卡片的容器：卡在这儿写，写好了拖到左边档里 */
export function Inspector({
  cards,
  full,
  poolHover,
  selectedId,
  editingId,
  open,
  onClose,
  onEdit,
  onStartDrag,
  onText,
  onCommit,
  onCancelEdit,
  onDelete,
  onAdd,
  onSetImage,
  onClearPool,
}: InspectorProps) {
  const [overId, setOverId] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  const tileRefs = useRef(new Map<string, HTMLDivElement>());

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 3200);
    return () => window.clearTimeout(timer);
  }, [armed]);

  const focusId = editingId ?? selectedId;
  useEffect(() => {
    if (!focusId) return;
    tileRefs.current.get(focusId)?.scrollIntoView({ block: 'nearest' });
  }, [focusId]);

  return (
    <aside
      className="ins"
      data-open={open ? 'true' : 'false'}
      data-pool-hover={poolHover ? 'true' : 'false'}
      aria-label="卡片"
    >
      <header className="ins__head">
        <h2 className="ins__title">卡片</h2>
        <button type="button" className="ins__close" onClick={onClose} aria-label="收起卡片">
          ×
        </button>
      </header>

      <div className="ins__scroll" data-pool="true">
        <div className="tiles">
          {cards.map((card) => (
            <div
              key={card.id}
              ref={(node) => {
                if (node) tileRefs.current.set(card.id, node);
                else tileRefs.current.delete(card.id);
              }}
              className="tile"
              data-over={overId === card.id ? 'true' : 'false'}
              onPointerDown={(event) => onStartDrag(card, event, true)}
              onClick={(event) => {
                if ((event.target as HTMLElement).closest('button, textarea')) return;
                onEdit(card);
              }}
              onDragOver={(event: DragEvent<HTMLDivElement>) => {
                if (!Array.from(event.dataTransfer.types).includes('Files')) return;
                event.preventDefault();
                event.stopPropagation();
                setOverId(card.id);
              }}
              onDragLeave={() => setOverId((current) => (current === card.id ? null : current))}
              onDrop={(event: DragEvent<HTMLDivElement>) => {
                event.preventDefault();
                event.stopPropagation();
                setOverId(null);
                const file = Array.from(event.dataTransfer.files).find((item) =>
                  item.type.startsWith('image/'),
                );
                if (file) onSetImage(card.id, file);
              }}
            >
              <CardView
                card={card}
                selected={selectedId === card.id}
                editing={editingId === card.id}
                onInput={(value) => onText(card.id, value)}
                onCommit={(value) => onCommit(card, value)}
                onCancel={onCancelEdit}
                allowDragFromText
              />
              <button
                type="button"
                className="tile__x"
                aria-label={`删掉「${card.name.trim() || '这张卡'}」`}
                onClick={(event) => {
                  event.stopPropagation();
                  onDelete(card.id);
                }}
              >
                ×
              </button>
            </div>
          ))}

          <div className="tile tile--add">
            <button
              type="button"
              className="tileAdd"
              onClick={onAdd}
              disabled={full}
              aria-label="加一张卡"
            >
              ＋
            </button>
          </div>
        </div>

        {cards.length > 0 && (
          <div className="ins__foot">
            <button
              type="button"
              className="clear"
              data-armed={armed ? 'true' : 'false'}
              onClick={() => {
                if (!armed) {
                  setArmed(true);
                  return;
                }
                setArmed(false);
                onClearPool();
              }}
              onBlur={() => setArmed(false)}
            >
              {armed ? '再点一次，全清掉' : '清空编辑区'}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
