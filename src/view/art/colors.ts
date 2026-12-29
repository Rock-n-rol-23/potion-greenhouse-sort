/** Palette from section 10.2 and small colour helpers. */

export const UI = {
  skyTop: '#1F3B4D',
  green: '#2F6B4F',
  glass: '#DDF3FF',
  outline: '#1B2430',
  panel: '#FFF4DC',
  panelShade: '#F1DDB4',
  text: '#2A2118',
  textSoft: '#6B5844',
  primary: '#5CCB5F',
  secondary: '#F2B544',
  seed: '#FFD45A',
  copper: '#C77B45',
  copperDark: '#8A4B2A',
  copperLight: '#F0B27A',
  wood: '#9A6A42',
  woodDark: '#6E4629',
  woodLight: '#C08C5A',
  white: '#FFFFFF',
} as const;

/** Potion colours by id, 1–12. Index 0 is unused. */
export const POTION: readonly string[] = [
  '#000000',
  '#E53935',
  '#1E6FE0',
  '#43A047',
  '#F6C51A',
  '#FB8C00',
  '#8E44D0',
  '#F06292',
  '#1FB6C9',
  '#8D5A3B',
  '#A4D65E',
  '#F1F1F1',
  '#2C3E70',
];

export type Rgb = [number, number, number];

export function toRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function toHex([r, g, b]: Rgb): string {
  const h = (v: number): string =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function mix(a: string, b: string, t: number): string {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex([0, 1, 2].map((i) => x[i]! + (y[i]! - x[i]!) * t) as Rgb);
}

export const lighten = (c: string, t: number): string => mix(c, '#FFFFFF', t);
export const darken = (c: string, t: number): string => mix(c, '#0E1420', t);

export function alpha(c: string, a: number): string {
  const [r, g, b] = toRgb(c);
  return `rgba(${r},${g},${b},${a})`;
}

export const toNumber = (hex: string): number => parseInt(hex.slice(1), 16);
