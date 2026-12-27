import type { Colour } from '../domain/listing';
// Colours of the clothes themselves, not of the interface, so they are not theme tokens.
const hex: Record<Colour, string> = { black: '#111', white: '#fff', ivory: '#f6efdc', beige: '#d9c3a0', grey: '#8d8d92', silver: '#c9ced6', gold: '#c9a24b', yellow: '#f4d03f', orange: '#e67e22', red: '#d3222a', cherry: '#7f1130', pink: '#f1a1bd', purple: '#6c3f8f', blue: '#2a56a8', green: '#2e7d4f', brown: '#6d4527', multi: 'conic-gradient(#d3222a,#f4d03f,#2e7d4f,#2a56a8,#d3222a)' };
export const ColourDot = ({ colour }: { colour: Colour }) => <span aria-hidden="true" className="size-5 shrink-0 rounded-full border border-control" style={{ background: hex[colour] }} />;
