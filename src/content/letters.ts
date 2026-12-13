/** Paper for letters to your future self at the Post Office. */
export interface PaperStyle {
  id: string;
  name: string;
}

export const PAPER_STYLES: readonly PaperStyle[] = [
  { id: 'cream-lined', name: 'Lined cream' },
  { id: 'blue-grid', name: 'Blue grid' },
  { id: 'rose-floral', name: 'Rose garden' },
  { id: 'mint-dots', name: 'Mint dots' },
  { id: 'night-stars', name: 'Starry night' },
  { id: 'kraft', name: 'Brown kraft' },
  { id: 'lavender-wave', name: 'Lavender waves' },
  { id: 'sunny-stripes', name: 'Sunny stripes' },
];

export const DEFAULT_PAPER = 'cream-lined';
export const MAX_LETTER_LENGTH = 2000;
export const isPaperStyle = (id: unknown): id is string => PAPER_STYLES.some((p) => p.id === id);
