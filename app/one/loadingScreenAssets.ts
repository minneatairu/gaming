export type LoadingSlideMotion = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right';

export interface LoadingSlide {
  id: string;
  src: string;
  alt: string;
  category: 'character' | 'bronze' | 'environment';
  motion: LoadingSlideMotion;
  objectPosition?: string;
  fit?: 'cover' | 'contain';
}

export const LOADING_MIN_DISPLAY_MS = 2500;
export const LOADING_FADE_IN_MS = 300;
export const LOADING_FADE_OUT_MS = 500;
export const LOADING_SLIDE_INTERVAL_MS = 5000;
export const LOADING_SLIDE_CROSSFADE_MS = 1000;

/**
 * Placeholder loading-screen artwork using existing game assets.
 * Replace entries in this array to swap in custom loading illustrations.
 */
export const LOADING_SLIDES: readonly LoadingSlide[] = [
  {
    id: 'super-weaving-salon',
    src: '/episode-one/salon-wide.webp',
    alt: 'Super Weaving Salon signboard along Igùn Street',
    category: 'environment',
    motion: 'zoom-in',
    objectPosition: '50% 45%',
  },
  {
    id: 'restitution-fm-station',
    src: '/assets/aistudio/Gemini_Generated_Image_1f944c2956cd3ead_f0ab2773.jpeg',
    alt: 'Restitution FM broadcast station on Igùn Street, Benin City',
    category: 'environment',
    motion: 'pan-left',
    objectPosition: '50% 46%',
  },
  {
    id: 'mother-cupid',
    src: '/mothercupid2.png',
    alt: 'Mother CUPID standing under crimson rim light',
    category: 'character',
    motion: 'pan-right',
    objectPosition: '50% 36%',
  },
  {
    id: 'benin-bronze-head',
    src: '/bronze.png',
    alt: 'Repatriated Benin Bronze head sculpture',
    category: 'bronze',
    motion: 'zoom-out',
    objectPosition: '50% 48%',
    fit: 'contain',
  },
  {
    id: 'venus-leopard-silhouette',
    src: '/idiab2.png',
    alt: 'Venus in leopard-print bodysuit and silver heels',
    category: 'character',
    motion: 'zoom-in',
    objectPosition: '50% 22%',
  },
  {
    id: 'orange-cupid',
    src: '/orangecupid2.png',
    alt: 'Orange CUPID beneath a glowing halo',
    category: 'character',
    motion: 'pan-left',
    objectPosition: '50% 32%',
  },
  {
    id: 'sisterhood-bronze-crowns',
    src: '/idiaq6.png',
    alt: 'Coral-crowned Venus figures illuminated in crimson light',
    category: 'character',
    motion: 'zoom-out',
    objectPosition: '50% 34%',
  },
];

export const LOADING_TIPS: readonly string[] = [
  'Bookmark Benin Bronzes to locate them more easily on your map.',
  "Listen carefully to the auctioneer's announcements.",
  'During a NEPA outage, streetlights and market stall lights go out.',
  'CUPIDs may obstruct access to Benin Bronzes.',
];

export function getNextLoadingIndex(current: number, total: number): number {
  if (total <= 1) return 0;
  return (current + 1) % total;
}
