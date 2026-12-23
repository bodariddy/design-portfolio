// Cover art per project, shared by the work grid and the homepage variants.
import type { ImageMetadata } from 'astro';
import q1 from '../assets/work/qash/home-gbp.webp';
import q2 from '../assets/work/qash/card.webp';
import e1 from '../assets/work/en1/landing.webp';
import c1 from '../assets/work/clink/hero.webp';
import g1 from '../assets/work/glover-lite/dashboard-final.webp';
import g2 from '../assets/work/glover-lite/airtime.webp';
import w1 from '../assets/work/weave/home.webp';
import w2 from '../assets/work/weave/review.webp';
import r1 from '../assets/work/roqqu/home.webp';
import r2 from '../assets/work/roqqu/stocks-home.webp';
import ed from '../assets/work/edubanc/hero.webp';
import st from '../assets/work/stemuli/hero.webp';

// Each cover = a 3-colour mesh in the project's palette + real screens in premium frames.
export type Cover =
  | { kind: 'phones'; front: ImageMetadata; back?: ImageMetadata }
  | { kind: 'browser'; img: ImageMetadata; url: string }
  | { kind: 'float'; img: ImageMetadata; cutout?: boolean }
  | { kind: 'photo'; img: ImageMetadata }; // a styled product photo that fills the cover // cutout: devices with transparent background, no card behind
export const covers: Record<string, Cover> = {
  roqqu: { kind: 'phones', front: r1, back: r2 },
  qash: { kind: 'phones', front: q1, back: q2 },
  en1: { kind: 'browser', img: e1, url: 'en1.ng' },
  clink: { kind: 'float', img: c1, cutout: true },
  'glover-lite': { kind: 'phones', front: g1, back: g2 },
  weave: { kind: 'phones', front: w1, back: w2 },
  edubanc: { kind: 'photo', img: ed },
  stemuli: { kind: 'photo', img: st },
};
