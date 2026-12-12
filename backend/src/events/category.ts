export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

export type Category = (typeof CATEGORIES)[number];
