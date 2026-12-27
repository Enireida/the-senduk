/** Draws the seed pictures. They are our own drawings, owned by the project: no licence needed. */
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
const palettes = [['#e9dfe6', '#a3123f', '#7d0d30'], ['#dfe5e8', '#264a5e', '#19323f'], ['#efe6d2', '#f2b632', '#c98f14'], ['#e0e8e2', '#1f7a5a', '#145540']] as const;
const hook = '<path d="M450 235v-45c0-42 56-34 44-66-10-24-46-20-48 8" fill="none" stroke="#1b1420" stroke-width="9" stroke-linecap="round"/><path d="M285 300 450 232l165 68" fill="none" stroke="#1b1420" stroke-width="13" stroke-linecap="round"/>';
const shapes: Record<string, (c: string, d: string) => string> = {
  gown: (c, d) => `${hook}<path fill="${c}" d="M345 275q30 110 105 130 75-20 105-130l28 14q-16 140-23 230 110 250 150 520-260 60-520 0 40-270 150-520-7-90-23-230z"/><path d="M340 519h220" stroke="${d}" stroke-width="22"/><path d="M400 540q-40 260-70 510M450 540v520M500 540q40 260 70 510" fill="none" stroke="${d}" stroke-width="6"/>`,
  bridal: (_, d) => `${hook}<path fill="#fffdfb" stroke="${d}" stroke-width="5" stroke-linejoin="round" d="M350 285Q405 385 450 345Q495 385 550 285L575 300L545 510Q700 700 760 1060Q450 1130 140 1060Q200 700 355 510L325 300Z"/><path d="M355 510h190" stroke="${d}" stroke-width="12"/><path d="M225 850q225 60 450 0M185 960q265 66 530 0" fill="none" stroke="${d}" stroke-width="5" stroke-dasharray="1 16" stroke-linecap="round"/>`,
  suit: (c, d) => `${hook}<path fill="${c}" d="m355 275 95 60 95-60 125 60 50 520-85 14-45-330v500H310V539l-45 330-85-14 50-520z"/><path fill="#fff" d="m390 290 60 40 60-40-60 250z"/><path fill="${d}" d="m435 335 15-12 15 12 10 130-25 45-25-45zM355 275l-25 110 45 10-30 30 105 175-60-300zM545 275l25 110-45 10 30 30-105 175 60-300z"/><circle cx="450" cy="680" r="11" fill="${d}"/><circle cx="450" cy="780" r="11" fill="${d}"/>`,
  shoes: (c, d) => ['translate(60 -90)', 'translate(-60 370)'].map(t => `<g transform="${t}"><path fill="${c}" d="M190 330q70 0 110 70 110 160 290 190 90 15 100 60H470q-150-20-240-150l-10 270h-32z"/><path fill="${d}" d="M470 650h220v20H480z"/></g>`).join(''),
  bag: (c, d) => `<path d="M300 560c0-330 300-330 300 0" fill="none" stroke="${d}" stroke-width="20"/><path fill="${c}" d="M210 540h480l50 380H160z"/><path fill="${d}" d="M210 540h480l12 90-252 110-252-110z"/><circle cx="450" cy="735" r="27" fill="#f4f3f7"/>`,
  shawl: (c, d) => `<path d="M200 300h500" stroke="#1b1420" stroke-width="18" stroke-linecap="round"/><path fill="${c}" d="M290 290h320l40 640H250z"/><path d="M265 720h370M258 810h384" stroke="${d}" stroke-width="26"/><path d="M262 930v70m47-70v70m47-70v70m47-70v70m47-70v70m47-70v70m47-70v70m47-70v70m45-70v70" stroke="${c}" stroke-width="8"/>`
};
await mkdir('public/seed', { recursive: true });
await Promise.all(Object.entries(shapes).flatMap(([name, draw]) => palettes.map(([bg, c, d], i) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><path fill="${bg}" d="M0 0h900v1200H0z"/><ellipse cx="450" cy="1095" rx="310" ry="24" fill="#1b1420" opacity=".12"/>${draw(c, d)}</svg>`)).webp({ quality: 82 }).toFile(`public/seed/${name}-${i}.webp`))));
