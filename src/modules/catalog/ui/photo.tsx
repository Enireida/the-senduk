'use client';
import Image from 'next/image';
import { photoUrl } from '../domain/photo';
/** Uploaded photos already exist in three sizes. Seed drawings go through the Next.js optimiser. */
export function Photo({ path, ...props }: { path: string; width: number; height: number; alt: string; sizes: string; preload?: boolean; className?: string }) {
  return path.startsWith('/') ? <Image src={path} {...props} alt={props.alt} /> : <Image src={path} loader={({ src, width }) => photoUrl(src, width)} {...props} alt={props.alt} />;
}
