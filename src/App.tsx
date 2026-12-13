import { useCallback, useEffect, useRef, useState } from 'react';
import { TIERS } from './data/tiers';
import {
  MAX_CARDS,
  isBlank,
  makeCard,
  moveCard,
  removeCard,
  reroll,
  toCopyText,
  updateCard,
} from './lib/cards';
import type { Card, SlotId } from './lib/cards';
import { fileToCardImage, filesToCardImages } from './lib/image';
import { downloadPoster } from './lib/exportPoster';
import { applyTheme, readTheme } from './lib/theme';
import type { Theme } from './lib/theme';
import { useCardDrag } from './lib/useCardDrag';
import { Poster } from './components/Poster';
import { CardView } from './components/Card';
import { Inspector } from './components/Inspector';

const STORAGE_KEY = 'hangdao-la:v2';

interface Draft {
  title: string;
  cards: Card[];
}

interface Editing {
  id: string;
  where: 'poster' | 'panel';
}

function loadSaved(): Draft {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { title: '', cards: [] };
    const data = JSON.parse(raw) as { title?: unknown; cards?: unknown };
    const cards = Array.isArray(data.cards)
      ? data.cards
          .filter((item): item is Card => {
            if (!item || typeof item !== 'object') return false;
            const slot = (item as Card).slot;
            return (
              typeof (item as Card).id === 'string' &&
              (slot === null || TIERS.some((tier) => tier.id === slot))
            );
          })
          .slice(0, MAX_CARDS)
          .map((item) => ({
            id: item.id,
            name: typeof item.name === 'string' ? item.name : '',
            img: typeof item.img === 'string' && item.img ? item.img : null,
            slot: item.slot,
          }))
      : [];
    return { title: typeof data.title === 'string' ? data.title : '', cards };
  } catch {
    return { title: '', cards: [] };
  }
}

export function App() {
  const [boot] = useState(loadSaved);
  const [title, setTitle] = useState(boot.title);
  const [cards, setCards] = useState<Card[]>(boot.cards);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(readTheme);
  const toastTimer = useRef<number | undefined>(undefined);
  const selectedRef = useRef<string | null>(null);
  const latest = useRef({ title, cards });
  selectedRef.current = selectedId;
  latest.current = { title, cards };

  const selected = cards.find((card) => card.id === selectedId) ?? null;
  const pool = cards.filter((card) => card.slot === null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1900);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  /* 关页面、切后台之前把最后一步也落盘 */
  useEffect(() => {
    const write = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latest.current));
      } catch {
        /* 存不下就算了 */
      }
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') write();
    };
    window.addEventListener('pagehide', write);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', write);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  /* 存一下，刷新不丢 */
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, cards }));
      } catch {
        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ title, cards: cards.map((card) => ({ ...card, img: null })) }),
          );
        } catch {
          /* 存不下就算了 */
        }
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [title, cards]);

  const move = useCallback((id: string, slot: SlotId | null, beforeId: string | null) => {
    setCards((prev) => moveCard(prev, id, slot, beforeId));
    setEditing((current) => (current?.id === id ? null : current));
  }, []);

  const drag = useCardDrag({
    onSelect: setSelectedId,
    onMove: move,
    onDragStart: () => {
      /* 窄屏上抽屉一开就把海报盖住了，拖卡的时候先收起来，好拖进档里 */
      if (window.matchMedia('(max-width: 1080px)').matches) setDrawerOpen(false);
    },
  });

  /* 一个 ＋ 加一张空卡，卡自己就是输入框 */
  const addCard = useCallback(() => {
    if (cards.length >= MAX_CARDS) {
      notify('卡片到 30 张了');
      return;
    }
    const card = makeCard('', null);
    setCards((prev) => [...prev, card]);
    setSelectedId(card.id);
    setEditing({ id: card.id, where: 'panel' });
  }, [cards.length, notify, selected]);

  const editTile = useCallback(
    (card: Card) => {
      if (drag.movedRef.current) return;
      setSelectedId(card.id);
      setEditing({ id: card.id, where: 'panel' });
    },
    [drag.movedRef],
  );

  const editPoster = useCallback((card: Card) => {
    setSelectedId(card.id);
    setEditing({ id: card.id, where: 'poster' });
  }, []);

  const writeText = useCallback((id: string, value: string) => {
    setCards((prev) => updateCard(prev, id, { name: value }));
  }, []);

  const commit = useCallback((card: Card, value: string) => {
    setCards((prev) => updateCard(prev, card.id, { name: value.trim() }));
    setEditing(null);
  }, []);

  const cancelEdit = useCallback(() => setEditing(null), []);

  const setImage = useCallback(
    async (id: string, file: File) => {
      try {
        const img = await fileToCardImage(file);
        setCards((prev) => updateCard(prev, id, { img }));
        setSelectedId(id);
      } catch {
        notify('这张图打不开');
      }
    },
    [notify],
  );

  const dropCard = useCallback((id: string) => {
    setCards((prev) => removeCard(prev, id));
    setSelectedId((current) => (current === id ? null : current));
    setEditing((current) => (current?.id === id ? null : current));
  }, []);

  const clearPool = useCallback(() => {
    setCards((prev) => prev.filter((card) => card.slot !== null));
    setSelectedId(null);
    setEditing(null);
    notify('编辑区清空了');
  }, [notify]);

  /* 选走的空卡不留在海报上 */
  const lastSelected = useRef<string | null>(null);
  useEffect(() => {
    const previousId = lastSelected.current;
    lastSelected.current = selectedId;
    if (!previousId || previousId === selectedId) return;
    const previous = cards.find((card) => card.id === previousId);
    if (isBlank(previous)) setCards((prev) => removeCard(prev, previousId));
  }, [selectedId, cards]);

  /* 贴图、拖图进来：选中了卡就换它的图，没选就新开卡 */
  const placeImages = useCallback((images: string[]) => {
    if (!images.length) return;
    const target = selectedRef.current;
    setCards((prev) => {
      let next = prev;
      let rest = images;
      const card = target ? prev.find((item) => item.id === target) : undefined;
      if (card) {
        next = updateCard(next, card.id, { img: images[0] });
        rest = images.slice(1);
      }
      if (!rest.length) return next;
      const room = Math.max(0, MAX_CARDS - next.length);
      return [...next, ...rest.slice(0, room).map((img) => makeCard('', null, img))];
    });
  }, []);

  useEffect(() => {
    const onPaste = async (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (!files.length) return;
      event.preventDefault();
      placeImages(await filesToCardImages(files));
    };

    const onDragOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    };
    const onDrop = async (event: DragEvent) => {
      if (!event.dataTransfer?.files?.length) return;
      event.preventDefault();
      placeImages(await filesToCardImages(event.dataTransfer.files));
    };

    window.addEventListener('paste', onPaste);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [placeImages]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (editing) {
          setEditing(null);
          return;
        }
        if (drawerOpen) {
          setDrawerOpen(false);
          return;
        }
        setSelectedId(null);
        return;
      }
      const typing = (event.target as HTMLElement | null)?.closest('input, textarea');
      if (typing) return;
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedRef.current) {
        event.preventDefault();
        dropCard(selectedRef.current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, dropCard, editing]);

  const copyText = async () => {
    const text = toCopyText(title, cards);
    try {
      await navigator.clipboard.writeText(text);
      notify('文案已复制');
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      notify(ok ? '文案已复制' : '没复制上');
    }
  };

  const download = async () => {
    if (!cards.length) {
      notify('先往档里放点东西');
      return;
    }
    try {
      /* 先把选中态收掉，量出来的海报才是干净的那版 */
      setSelectedId(null);
      setEditing(null);
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      await downloadPoster(title);
      notify('PNG 已导出');
    } catch (error) {
      console.error('海报导出失败', error);
      notify('导出没成功，再点一次');
    }
  };

  return (
    <div className="app">
      <div className="work">
        <main
          className="stage"
          onPointerDown={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest('.card, button, textarea, input')) return;
            setSelectedId(null);
            setEditing(null);
          }}
        >
          <Poster
            title={title}
            cards={cards}
            selectedId={selectedId}
            editingId={editing?.where === 'poster' ? editing.id : null}
            hoverSlot={drag.hoverSlot}
            dragId={drag.dragId}
            onTitle={setTitle}
            onCardDown={drag.start}
            onCardEdit={editPoster}
            onCommit={commit}
            onCancelEdit={cancelEdit}
          />
        </main>

        <Inspector
          cards={pool}
          full={cards.length >= MAX_CARDS}
          poolHover={drag.hoverPool}
          selectedId={selectedId}
          editingId={editing?.where === 'panel' ? editing.id : null}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          onEdit={editTile}
          onStartDrag={drag.start}
          onText={writeText}
          onCommit={commit}
          onCancelEdit={cancelEdit}
          onDelete={dropCard}
          onAdd={addCard}
          onSetImage={(id, file) => void setImage(id, file)}
          onClearPool={clearPool}
        />
      </div>

      <div className="dock">
        <button
          type="button"
          className="dockBtn dockBtn--cards"
          onClick={() => setDrawerOpen(true)}
          aria-expanded={drawerOpen}
        >
          卡片
        </button>
        <button
          type="button"
          className="dockBtn"
          onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
          aria-label={theme === 'dark' ? '切到浅色主题' : '切到深色主题'}
        >
          {theme === 'dark' ? '浅色' : '深色'}
        </button>
        <button type="button" className="dockBtn" onClick={() => void copyText()}>
          复制文案
        </button>
        <button
          type="button"
          className="dockBtn"
          onClick={() => {
            setCards((prev) => reroll(prev));
            setEditing(null);
            notify('重新排了一遍');
          }}
          disabled={!cards.some((card) => card.slot)}
        >
          随手排
        </button>
        <button type="button" className="dockBtn dockBtn--main" onClick={() => void download()}>
          导出 PNG
        </button>
      </div>

      {drawerOpen && <div className="scrim" onClick={() => setDrawerOpen(false)} />}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      {drag.ghost && (
        <div
          className="ghost"
          style={{ left: drag.ghost.x - drag.ghost.ox, top: drag.ghost.y - drag.ghost.oy }}
        >
          <CardView card={drag.ghost.card} />
        </div>
      )}
    </div>
  );
}
