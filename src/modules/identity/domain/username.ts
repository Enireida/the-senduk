import { brand } from '@/config/brand';
const reserved = new Set(['admin', 'support', 'ndihma', 'help', 'moderator', brand.name.toLowerCase(), 'official', 'zyrtare']);
export function parseUsername(input: string): string | null {
  const name = input.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_.]{2,23}$/.test(name) && !reserved.has(name) ? name : null;
}
