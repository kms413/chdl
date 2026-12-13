/** 按最长那一行定字号：字越多越小，免得压出卡片 */
export function textSizeFor(name: string): number {
  const longest = name
    .split(/\r?\n/)
    .reduce((max, line) => Math.max(max, Array.from(line.trim()).length), 0);
  if (longest <= 2) return 32;
  if (longest <= 3) return 30;
  if (longest <= 4) return 27;
  if (longest <= 5) return 23;
  if (longest <= 6) return 20;
  if (longest <= 8) return 18;
  if (longest <= 11) return 16;
  return 14;
}
