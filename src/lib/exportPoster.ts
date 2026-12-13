/**
 * 导出的 PNG 直接从页面上的海报量出来画：
 * 海报现在是流式的（框占满、档位铺开），尺寸随窗口变，
 * 所以按「1080 / 海报实际宽度」这个比例把每块量到的框重画一遍，
 * 看到什么就导出什么。
 */
export const POSTER_W = 1080;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const num = (value: string | null | undefined) => {
  const parsed = Number.parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed : 0;
};

/** 排一行字：换行照排，超宽折行，超出 maxLines 用省略号收尾 */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines: string[] = [];
  const paras = text.replace(/\r/g, '').split('\n');
  let truncated = false;

  for (let p = 0; p < paras.length; p += 1) {
    const chars = Array.from(paras[p]);
    let line = '';
    for (let i = 0; i < chars.length; i += 1) {
      const next = line + chars[i];
      if (line && ctx.measureText(next).width > maxWidth) {
        if (lines.length === maxLines - 1) {
          truncated = true;
          break;
        }
        lines.push(line);
        line = chars[i];
      } else {
        line = next;
      }
    }
    if (truncated) break;
    lines.push(line);
    if (lines.length >= maxLines) {
      if (p < paras.length - 1) truncated = true;
      break;
    }
  }

  if (!lines.length) lines.push('');
  if (truncated) {
    const index = lines.length - 1;
    let last = lines[index];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[index] = `${last}…`;
  }
  return lines;
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  cx: number,
  cy: number,
  lineH: number,
) {
  const top = cy - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, index) => ctx.fillText(line, cx, top + index * lineH));
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

export async function downloadPoster(title: string) {
  const poster = document.querySelector<HTMLElement>('.poster');
  if (!poster) throw new Error('海报不在页面上');
  await document.fonts.ready;

  const pr = poster.getBoundingClientRect();
  if (!pr.width || !pr.height) throw new Error('海报还没量出来');

  const scale = POSTER_W / pr.width;
  const W = POSTER_W;
  const H = Math.round(pr.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('画不出来');
  ctx.textBaseline = 'middle';

  const rel = (el: Element): Box => {
    const r = el.getBoundingClientRect();
    return {
      x: (r.left - pr.left) * scale,
      y: (r.top - pr.top) * scale,
      w: r.width * scale,
      h: r.height * scale,
    };
  };

  const fontOf = (el: Element) => {
    const cs = getComputedStyle(el);
    return `${cs.fontWeight} ${num(cs.fontSize) * scale}px ${cs.fontFamily}`;
  };

  const images = Array.from(poster.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth) resolve();
          else {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          }
        }),
    ),
  );

  ctx.fillStyle = getComputedStyle(poster).backgroundColor || '#0c0c0d';
  ctx.fillRect(0, 0, W, H);

  // 标题：每个字按页面上的位置画，空心的那个描边
  ctx.textAlign = 'center';
  poster.querySelectorAll<HTMLElement>('.poster__title span').forEach((span) => {
    const box = rel(span);
    const cs = getComputedStyle(span);
    const stroke = num(cs.getPropertyValue('-webkit-text-stroke-width'));
    const text = span.textContent ?? '';
    ctx.font = fontOf(span);
    if (stroke > 0) {
      ctx.lineWidth = stroke * scale;
      ctx.strokeStyle = cs.getPropertyValue('-webkit-text-stroke-color') || cs.color;
      ctx.strokeText(text, box.x + box.w / 2, box.y + box.h / 2);
    } else {
      ctx.fillStyle = cs.color;
      ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2);
    }
  });

  // 题目（文本框的上边框就是那条横线）
  const subject = poster.querySelector<HTMLTextAreaElement>('.poster__subject');
  if (subject) {
    const box = rel(subject);
    const cs = getComputedStyle(subject);
    const border = num(cs.borderTopWidth) * scale;
    ctx.fillStyle = cs.borderTopColor;
    ctx.fillRect(box.x, box.y, box.w, Math.max(1, border));

    const text = subject.value.trim();
    if (text) {
      ctx.font = fontOf(subject);
      ctx.fillStyle = cs.color;
      ctx.textAlign = 'left';
      const padL = num(cs.paddingLeft) * scale;
      const padT = num(cs.paddingTop) * scale;
      const lineH = num(cs.lineHeight) * scale || num(cs.fontSize) * 1.26 * scale;
      const maxW = box.w - padL - num(cs.paddingRight) * scale;
      const lines = wrapText(ctx, text, maxW, 2);
      lines.forEach((line, index) => {
        ctx.fillText(line, box.x + padL, box.y + border + padT + lineH * (index + 0.5));
      });
      ctx.textAlign = 'center';
    }
  }

  const posterStyle = getComputedStyle(poster);
  const unit = num(posterStyle.getPropertyValue('--u'));
  const hair = posterStyle.getPropertyValue('--poster-plate-hair').trim() || 'rgba(255,255,255,0.16)';

  poster.querySelectorAll<HTMLElement>('.row').forEach((row) => {
    const rowBox = rel(row);
    const rowCs = getComputedStyle(row);
    ctx.fillStyle = rowCs.backgroundColor;
    ctx.fillRect(rowBox.x, rowBox.y, rowBox.w, rowBox.h);

    const plate = row.querySelector<HTMLElement>('.plate');
    if (plate) {
      const box = rel(plate);
      const cs = getComputedStyle(plate);
      ctx.fillStyle = cs.backgroundColor;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.fillStyle = hair;
      ctx.fillRect(box.x, box.y, box.w, Math.max(1, 3 * unit * scale));

      const label = plate.querySelector<HTMLElement>('.plate__label');
      if (label) {
        const lbox = rel(label);
        ctx.font = fontOf(label);
        ctx.fillStyle = getComputedStyle(label).color;
        ctx.textAlign = 'center';
        ctx.fillText(label.textContent ?? '', lbox.x + lbox.w / 2, lbox.y + lbox.h / 2);
      }
    }

    row.querySelectorAll<HTMLElement>('.card').forEach((card) => {
      const box = rel(card);
      const cs = getComputedStyle(card);
      ctx.fillStyle = cs.backgroundColor;
      ctx.fillRect(box.x, box.y, box.w, box.h);

      const img = card.querySelector('img');
      if (img) drawCover(ctx, img, box.x, box.y, box.w, box.h);

      const text = card.querySelector<HTMLElement>('.card__text');
      if (text) {
        const tcs = getComputedStyle(text);
        ctx.font = `${tcs.fontWeight} ${num(tcs.fontSize) * scale}px ${tcs.fontFamily}`;
        ctx.fillStyle = tcs.color;
        ctx.textAlign = 'center';
        const padX = num(tcs.paddingLeft) * scale;
        const border = num(cs.borderLeftWidth) * scale;
        const lines = wrapText(ctx, text.textContent ?? '', box.w - border * 2 - padX * 2, 3);
        const lineH = num(tcs.lineHeight) * scale || num(tcs.fontSize) * 1.2 * scale;
        drawLines(ctx, lines, box.x + box.w / 2, box.y + box.h / 2, lineH);
      }

      const tag = card.querySelector<HTMLElement>('.card__tag');
      if (tag) {
        const tbox = rel(tag);
        const tcs = getComputedStyle(tag);
        const shade = ctx.createLinearGradient(0, tbox.y, 0, tbox.y + tbox.h);
        shade.addColorStop(0, 'rgba(10,10,11,0)');
        shade.addColorStop(1, 'rgba(10,10,11,0.88)');
        ctx.fillStyle = shade;
        ctx.fillRect(tbox.x, tbox.y, tbox.w, tbox.h);
        ctx.font = fontOf(tag);
        ctx.fillStyle = tcs.color;
        ctx.textAlign = 'center';
        ctx.fillText(tag.textContent ?? '', tbox.x + tbox.w / 2, tbox.y + tbox.h / 2);
      }

      const border = num(cs.borderTopWidth) * scale;
      ctx.strokeStyle = cs.borderTopColor;
      ctx.lineWidth = border;
      ctx.strokeRect(
        box.x + border / 2,
        box.y + border / 2,
        box.w - border,
        box.h - border,
      );
    });

    const more = row.querySelector<HTMLElement>('.tray__more');
    if (more) {
      const box = rel(more);
      ctx.font = fontOf(more);
      ctx.fillStyle = getComputedStyle(more).color;
      ctx.textAlign = 'center';
      ctx.fillText(more.textContent ?? '', box.x + box.w / 2, box.y + box.h / 2);
    }
  });

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('canvas 没画出东西');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeTitle = (title.trim() || '从夯到拉锐评').replace(/[\\/:*?"<>|]/g, '');
  a.href = url;
  a.download = `${safeTitle}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
