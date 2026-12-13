const MAX_EDGE = 480;

function readAsDataURL(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片读不出来'));
    img.src = src;
  });
}

/** 缩到 480px 再存：卡在 1080 的海报里才 132px，够用了 */
function fit(w: number, h: number) {
  const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** 有没有透明像素：有就存 PNG，没有就转 JPEG，省一大半存储 */
function hasAlpha(ctx: CanvasRenderingContext2D): boolean {
  try {
    const { data } = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 250) return true;
    }
    return false;
  } catch {
    return true;
  }
}

export async function fileToCardImage(file: Blob): Promise<string> {
  const raw = await readAsDataURL(file);
  // 动图原样留着，预览里还能动
  if (file.type === 'image/gif' && raw.length < 1_200_000) return raw;

  const img = await loadImage(raw);
  if (!img.width || !img.height) return raw;
  const { w, h } = fit(img.width, img.height);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return raw;
  ctx.drawImage(img, 0, 0, w, h);

  const probe = document.createElement('canvas');
  probe.width = 24;
  probe.height = 24;
  const probeCtx = probe.getContext('2d');
  if (probeCtx) {
    probeCtx.drawImage(img, 0, 0, 24, 24);
    if (hasAlpha(probeCtx)) return canvas.toDataURL('image/png');
  }
  return canvas.toDataURL('image/jpeg', 0.86);
}

export async function filesToCardImages(files: FileList | File[]): Promise<string[]> {
  const images = Array.from(files).filter((file) => file.type.startsWith('image/'));
  const out: string[] = [];
  for (const file of images) {
    try {
      out.push(await fileToCardImage(file));
    } catch {
      /* 单张失败就跳过，别把整批带崩 */
    }
  }
  return out;
}
