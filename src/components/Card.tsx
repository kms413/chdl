import { useLayoutEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Card as CardModel } from '../lib/cards';
import { textSizeFor } from '../lib/text';

interface CardViewProps {
  card: CardModel;
  selected?: boolean;
  dragging?: boolean;
  editing?: boolean;
  onPointerDown?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onDoubleClick?: () => void;
  onInput?: (value: string) => void;
  onCommit?: (value: string) => void;
  onCancel?: () => void;
  allowDragFromText?: boolean;
}

export function CardView({
  card,
  selected,
  dragging,
  editing,
  onPointerDown,
  onDoubleClick,
  onInput,
  onCommit,
  onCancel,
  allowDragFromText,
}: CardViewProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const name = card.name.trim();

  /* 输入框跟着字长高，靠外面的容器把它压在正中 */
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  });

  return (
    <div
      className="card"
      data-card-id={card.id}
      data-selected={selected ? 'true' : 'false'}
      data-dragging={dragging ? 'true' : 'false'}
      data-editing={editing ? 'true' : 'false'}
      data-img={card.img ? 'true' : 'false'}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      title={name || undefined}
    >
      {editing ? (
        <div className="card__editWrap">
          <textarea
            ref={inputRef}
            className="card__edit"
            aria-label="卡片文字"
            defaultValue={card.name}
            autoFocus
            rows={1}
            maxLength={60}
            spellCheck={false}
            placeholder="写点什么"
            style={{ ['--edit-size' as string]: textSizeFor(card.name) }}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => onInput?.(event.currentTarget.value)}
            onPointerDown={(event) => {
              if (!allowDragFromText) event.stopPropagation();
            }}
            onBlur={(event) => onCommit?.(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.blur();
              }
              if (event.key === 'Escape') {
                event.preventDefault();
                event.currentTarget.value = card.name;
                onCancel?.();
              }
            }}
          />
        </div>
      ) : card.img ? (
        <>
          <img className="card__img" src={card.img} alt="" draggable={false} />
          {name ? <span className="card__tag">{name}</span> : null}
        </>
      ) : (
        <span className="card__text" style={{ ['--text-size' as string]: textSizeFor(card.name) }}>
          {card.name}
        </span>
      )}
    </div>
  );
}
