/** Cities and towns by county (qark), the biggest place first. Villages go in the "neighbourhood or village" field of the address. */
export const counties = {
  Tiranë: ['Tiranë', 'Kamëz', 'Vorë', 'Kavajë', 'Rrogozhinë'],
  Durrës: ['Durrës', 'Shijak', 'Sukth', 'Manëz', 'Krujë', 'Fushë-Krujë'],
  Shkodër: ['Shkodër', 'Koplik', 'Bajzë', 'Vau i Dejës', 'Velipojë', 'Pukë', 'Fushë-Arrëz'],
  Lezhë: ['Lezhë', 'Shëngjin', 'Rrëshen', 'Rubik', 'Kurbnesh', 'Reps', 'Laç', 'Mamurras', 'Milot'],
  Kukës: ['Kukës', 'Krumë', 'Bajram Curri'],
  Dibër: ['Peshkopi', 'Burrel', 'Klos', 'Bulqizë'],
  Elbasan: ['Elbasan', 'Cërrik', 'Belsh', 'Peqin', 'Gramsh', 'Librazhd', 'Prrenjas'],
  Fier: ['Fier', 'Patos', 'Roskovec', 'Lushnjë', 'Divjakë', 'Ballsh'],
  Berat: ['Berat', 'Ura Vajgurore', 'Kuçovë', 'Poliçan', 'Çorovodë'],
  Korçë: ['Korçë', 'Maliq', 'Bilisht', 'Ersekë', 'Leskovik', 'Pogradec'],
  Gjirokastër: ['Gjirokastër', 'Libohovë', 'Tepelenë', 'Memaliaj', 'Përmet', 'Këlcyrë'],
  Vlorë: ['Vlorë', 'Orikum', 'Selenicë', 'Himarë', 'Sarandë', 'Delvinë', 'Konispol']
} as const;
export type City = (typeof counties)[keyof typeof counties][number];
export const cities: readonly City[] = Object.values(counties).flat();
