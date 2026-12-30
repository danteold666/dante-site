import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const readJson = p => JSON.parse(fs.readFileSync(root + p, 'utf8'));

/** Роздрібна ціна: націнка у відсотках, але не менше minMargin; округлення вгору до ...9. */
export function retail(drop, { multiplier, minMargin }) {
  const raw = Math.max(drop * multiplier, drop + minMargin);
  return Math.ceil((raw - 9) / 10) * 10 + 9;
}
