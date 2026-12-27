export const photoWidths = [480, 960, 1600] as const;
export const photoUrl = (path: string, width: number) => `/api/photos/${path}?w=${photoWidths.find(w => w >= width) ?? photoWidths.at(-1)}`;
