import type { ReactNode } from 'react';
/** Our own icon set: 24px grid, 1.75 stroke, square-cut ends like chest joinery. */
const icon = (path: ReactNode) => function Icon({ size = 24 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true" focusable="false">{path}</svg>;
};
export const HomeIcon = icon(<><path d="M3 11 12 4l9 7" /><path d="M5.500 9.500V20h13V9.500" /><path d="M10 20v-5.500h4V20" /></>);
export const SearchIcon = icon(<><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" /></>);
export const SellIcon = icon(<><path d="M4 11h16v9H4zM4 11l2-6h12l2 6" /><path d="M12 13.500v4M10 15.500h4" /></>);
export const InboxIcon = icon(<><path d="M3.500 5h17v12H11l-4.500 3.500V17h-3z" /><path d="M8 9.500h8M8 12.500h5" /></>);
export const PersonIcon = icon(<><circle cx="12" cy="8" r="4" /><path d="M4 20.500c.5-4.500 3.500-6.500 8-6.500s7.500 2 8 6.500" /></>);
export const CheckIcon = icon(<path d="m4.500 12.500 5 5 10-11" />);
export const ChevronIcon = icon(<path d="m6 9.500 6 6 6-6" />);
export const AlertIcon = icon(<><path d="M12 3.500 21.500 20h-19z" /><path d="M12 10v4.500M12 16.500v1.500" /></>);
export const FilterIcon = icon(<><path d="M3 7h9M18 7h3M3 17h3M12 17h9" /><path d="M12 4.500h6v5h-6zM6 14.500h6v5H6z" /></>);
export const CloseIcon = icon(<path d="m5.500 5.500 13 13M18.500 5.500l-13 13" />);
export const CameraIcon = icon(<><path d="M3 7.500h4.500l2-3h5l2 3H21V19H3z" /><circle cx="12" cy="13" r="3.500" /></>);
