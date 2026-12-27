import type { Colour } from '../domain/listing';
// Colours of the clothes themselves, not of the interface, so they are not theme tokens.
const hex: Record<Colour, string> = { black: '#111', white: '#fff', ivory: '#f6efdc', beige: '#d9c3a0', grey: '#8d8d92', silver: '#c9ced6', gold: '#c9a24b', yellow: '#f4d03f', orange: '#e67e22', red: '#d3222a', cherry: '#7f1130', pink: '#f1a1bd', purple: '#6c3f8f', blue: '#2a56a8', green: '#2e7d4f', brown: '#6d4527', multi: 'conic-gradient(#d3222a,#f4d03f,#2e7d4f,#2a56a8,#d3222a)' };
/** A shirt button in the colour of the cloth. */
export const ColourDot = ({ colour }: { colour: Colour }) => <span aria-hidden="true" className="grid size-6 shrink-0 grid-cols-2 place-content-center gap-1 rounded-full border border-control shadow-[inset_0_0_0_3px_rgb(0_0_0/.14),inset_0_0_0_4px_rgb(255_255_255/.35)]" style={{ background: hex[colour] }}>{[0, 1, 2, 3].map(i => <span key={i} className="size-[3px] rounded-full bg-ink ring-1 ring-surface/50" />)}</span>;
