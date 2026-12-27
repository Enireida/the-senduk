import { Photo } from '@/modules/catalog/ui/photo';
type Item = { path: string | null; width: number | null; height: number | null };
/** Up to three photos side by side, for lists and summaries. */
export const OrderPhotos = ({ items }: { items: Item[] }) => <div className="flex shrink-0 gap-1">{items.slice(0, 3).map((p, i) => <div key={i} className={`${items.length > 1 ? 'w-11' : 'w-16'} aspect-3/4 overflow-hidden rounded-photo bg-line`}>{p.path && <Photo path={p.path} width={p.width!} height={p.height!} alt="" sizes="64px" className="size-full object-cover" />}</div>)}</div>;
