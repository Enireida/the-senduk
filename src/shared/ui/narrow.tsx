import type { ReactNode } from 'react';
export const Narrow = ({ title, text, children }: { title: string; text?: string; children: ReactNode }) => <div className="mx-auto grid max-w-md gap-6 pt-4 sm:pt-10"><div className="grid gap-2"><h1 className="text-4xl">{title}</h1>{text && <p className="text-muted">{text}</p>}</div>{children}</div>;
