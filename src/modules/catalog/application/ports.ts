export type PhotoFile = { name: string; data: Buffer };
export interface PhotoStore {
  put(folder: string, files: PhotoFile[]): Promise<void>;
  read(folder: string, name: string): Promise<Buffer | null>;
  remove(folder: string): Promise<void>;
}
export type ProcessedPhoto = { width: number; height: number; files: PhotoFile[] };
export type PhotoProblem = 'photo_type' | 'photo_small';
/** Decides by content, never by file name or declared type. */
export type PhotoProcessor = (bytes: Buffer) => Promise<ProcessedPhoto | PhotoProblem>;
