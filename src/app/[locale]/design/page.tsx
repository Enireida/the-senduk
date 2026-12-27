import { notFound } from 'next/navigation';
import { ListingCard } from '@/modules/catalog/ui/listing-card';
import { Costs } from '@/modules/orders/ui/costs';
import { OfferTag } from '@/modules/offers/ui/offer-tag';
import { env } from '@/shared/config/env';
import { ChestOpening, Logo, WovenBand } from '@/shared/ui/brand-marks';
import { Button } from '@/shared/ui/button';
import { Choices } from '@/shared/ui/choices';
import { CardSkeleton, EmptyState, Notice, Tag } from '@/shared/ui/feedback';
import { Checkbox, SelectField, TextField } from '@/shared/ui/fields';
import { HomeIcon, InboxIcon, PersonIcon, SearchIcon, SellIcon } from '@/shared/ui/icons';

const swatches = [['cherry', 'bg-cherry text-on-cherry'], ['saffron', 'bg-saffron text-on-saffron'], ['ink', 'bg-ink text-paper'], ['paper', 'bg-paper text-ink'], ['surface', 'bg-surface text-ink'], ['green', 'bg-green text-surface']] as const;
const card = { id: '1', title: 'Fustan i gjatë për mbrëmje', price: 6500, city: 'Korçë', size: 'M', status: 'active' as const, photo: { path: '/seed/gown-0.webp', width: 900, height: 1200 } };
const S = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="grid gap-5"><h2 className="text-2xl">{title}</h2>{children}</section>;
/** Development only. Not translated on purpose. */
export default async function DesignPage() {
  if (!['local', 'test'].includes(env().APP_ENV)) notFound();
  return <div className="grid gap-14"><div className="grid gap-5"><Logo /><h1 className="text-5xl font-extrabold">Sistemi i dizajnit</h1><WovenBand className="h-8" /></div>
    <S title="Ngjyrat"><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{swatches.map(([n, c]) => <div key={n} className={`flex h-24 items-end border border-line p-3 font-semibold ${c}`}>{n}</div>)}</div></S>
    <S title="Shkronjat"><p className="font-display text-6xl font-extrabold">Çështje gëzimi</p><p className="font-display text-2xl font-bold">Këmishë, çantë, këpucë: Ë ë Ç ç</p><p className="max-w-prose">Teksti i zakonshëm lexohet lehtë edhe në telefon. Çmimi, përmasat dhe gjendja shkruhen qartë.</p><p className="text-sm text-muted">Tekst ndihmës, 14 px</p></S>
    <S title="Butonat"><div className="flex flex-wrap gap-3"><Button>Shit artikullin</Button><Button look="secondary">Bëj ofertë</Button><Button look="accent">Mbi ngjyrën e markës</Button><Button look="quiet">Raporto</Button><Button isDisabled>Po dërgohet</Button></div></S>
    <S title="Fushat"><div className="grid max-w-2xl gap-5 sm:grid-cols-2"><TextField label="Titulli" hint="Shkurt dhe saktë" /><TextField label="Çmimi" defaultValue="100" error="Çmimi më i ulët është 300 lekë." /><SelectField name="demo" label="Gjendja" placeholder="Zgjidh" options={[{ value: 'a', label: 'Shumë e mirë' }]} /><Checkbox name="demo2">Mund ta jap me takim</Checkbox></div></S>
    <S title="Zgjedhjet"><div className="max-w-2xl"><Choices name="demo3" legend="Madhësia e pakos" hint="Me një zgjedhje" defaultValue={['b']} options={[{ value: 'a', label: 'E vogël', text: 'Çantë, shall' }, { value: 'b', label: 'Mesatare', text: 'Fustan, kostum' }, { value: 'c', label: 'E madhe', text: 'Nusërore' }]} /></div></S>
    <S title="Mesazhet"><div className="grid max-w-xl gap-3"><Notice tone="success">Ndryshimet u ruajtën.</Notice><Notice tone="error">Kodi nuk është i saktë.</Notice><Notice tone="info">Paguan kur e merr në dorë.</Notice><div className="flex gap-3"><Tag>Çmimi u ul</Tag><Tag tone="ink">Shitur</Tag></div></div></S>
    <S title="Llogaria e porosisë"><div className="max-w-md"><Costs rows={[['Fustan kadife', 6500], ['Transporti', 300], ['Tarifa e blerësit', 375]]} total={['Paguan në dorëzim', 7175]} /></div></S>
    <S title="Oferta"><div className="grid max-w-3xl gap-4 sm:grid-cols-2"><OfferTag offer={{ amount: 5200, status: 'open', mine: false, items: [] }} note="Skadon më 29 dhjetor, 18:00"><Button>Pranoje</Button></OfferTag><OfferTag offer={{ amount: 5800, status: 'accepted', mine: true, items: ['Fustan i gjatë', 'Shall mëndafshi'] }} /><OfferTag offer={{ amount: 5000, status: 'declined', mine: true, items: [] }} /></div></S>
    <S title="Artikulli në çdo gjendje"><div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><ListingCard listing={card} /><ListingCard listing={{ ...card, status: 'reserved' }} /><ListingCard listing={{ ...card, status: 'sold' }} /><CardSkeleton /></div></S>
    <S title="Ikonat"><div className="flex gap-6"><HomeIcon /><SearchIcon /><SellIcon /><InboxIcon /><PersonIcon /></div></S>
    <S title="Sënduku hapet"><ChestOpening label="Sënduku u hap" /></S>
    <S title="Gjendja bosh"><EmptyState title="Nuk u gjet asgjë" text="Provo një fjalë tjetër ose hiq një filtër." action={<Button look="secondary">Hiqi filtrat</Button>} /></S></div>;
}
