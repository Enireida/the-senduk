import { brand } from '@/config/brand';
/** Long texts, kept out of messages/ because nobody reads them inside a component. Only what the site really does; what is undecided stands in [square brackets]. */
export type Facts = { fixedFee: string; percent: string; examplePrice: string; exampleFee: string; minPrice: string; offerHours: number; reservationMinutes: number; dispatchDays: number; disputeHours: number };
type Section = { title: string; list?: 'steps'; text: string[] };
type Info = { title: string; intro: string; sections: Section[] };
type Both = Record<'sq' | 'en', (f: Facts) => Info>;

export const how: Both = {
  sq: f => ({ title: 'Si funksionon', intro: 'Rroba për raste të veçanta, nga një person te tjetri, kudo në Shqipëri.', sections: [
    { title: 'Kur blen', list: 'steps', text: ['Shiko fotot, gjendjen dhe përmasat në cm. Nëse ke pyetje, shkruaji shitësit.', `Porosit me çmimin e vendosur ose bëj një ofertë. Oferta vlen ${f.offerHours} orë.`, `Konfirmo porosinë me kodin që të vjen me SMS. Artikulli rezervohet për ty ${f.reservationMinutes} minuta.`, 'Paguan korrierin me para në dorë kur merr pakon.', `Kontrollo artikullin. Porosia mbyllet vetë ${f.disputeHours} orë pas dorëzimit. Nëse diçka nuk shkon, shkruaji shitësit para se të mbyllet.`] },
    { title: 'Kur shet', list: 'steps', text: ['Krijo llogari dhe verifiko numrin e celularit.', `Bëj foto, shkruaj përmasat dhe vendos çmimin, nga ${f.minPrice} e lart. Nëse artikulli ka dëmtim, tregoje me foto.`, `Kur vjen një porosi, ke ${f.dispatchDays} ditë ta dërgosh.`, 'Shitja nuk ka komision. Mënyra si i merr paratë varet nga korrieri që po zgjedhim.'] },
    { title: 'Sa kushton', text: [`Blerësi paguan çmimin e artikullit, tarifën e blerësit dhe transportin. Tarifa është ${f.fixedFee} plus ${f.percent} të çmimit. Për një artikull ${f.examplePrice}, tarifa është ${f.exampleFee}.`, 'Shuma e plotë del para se të porositësh.'] }
  ] }),
  en: f => ({ title: 'How it works', intro: 'Clothes for special occasions, from one person to another, anywhere in Albania.', sections: [
    { title: 'When you buy', list: 'steps', text: ['Look at the photos, the condition and the measurements in cm. If you have a question, write to the seller.', `Order at the asking price or make an offer. An offer stands for ${f.offerHours} hours.`, `Confirm the order with the code we send by SMS. The item is reserved for you for ${f.reservationMinutes} minutes.`, 'Pay the courier in cash when you receive the parcel.', `Check the item. The order closes by itself ${f.disputeHours} hours after delivery. If something is wrong, write to the seller before then.`] },
    { title: 'When you sell', list: 'steps', text: ['Create an account and verify your mobile number.', `Take photos, enter the measurements and set a price, from ${f.minPrice}. If the item is damaged, show it in a photo.`, `When an order comes in, you have ${f.dispatchDays} days to send it.`, 'There is no commission on the sale. How you receive the money depends on the courier we are choosing.'] },
    { title: 'What it costs', text: [`The buyer pays the price of the item, the buyer fee and shipping. The fee is ${f.fixedFee} plus ${f.percent} of the price. For an item of ${f.examplePrice} the fee is ${f.exampleFee}.`, 'The full amount is shown before you order.'] }
  ] })
};
export const terms: Both = {
  sq: f => ({ title: 'Kushtet e përdorimit', intro: `Këto kushte vlejnë kur përdor ${brand.name}.`, sections: [
    { title: 'Kush jemi', text: ['[Emri i biznesit, NIPT-i, adresa dhe kontakti: për t’u plotësuar para hapjes.]', `${brand.name} është vendi ku njerëzit shesin dhe blejnë nga njëri-tjetri. Artikujt i shesin përdoruesit, jo ne.`] },
    { title: 'Llogaria', text: ['Jep të dhëna të sakta dhe mos ia jep fjalëkalimin askujt. Për të shitur duhet një numër celulari i verifikuar.', '[Mosha minimale: për t’u vendosur me avokatin.]'] },
    { title: 'Kur shet', text: ['Shit vetëm atë që është e jotja dhe që e ke në dorë. Përdor fotot e tua dhe trego çdo dëmtim.', 'Mos shit artikuj të falsifikuar ose të vjedhur. [Lista e plotë e artikujve të ndaluar: për t’u vendosur.]', `Porosinë duhet ta dërgosh brenda ${f.dispatchDays} ditësh. Përndryshe ajo anulohet.`] },
    { title: 'Kur blen', text: [`Mbi çmimin e artikullit paguan tarifën e blerësit, ${f.fixedFee} plus ${f.percent}, dhe transportin. Shuma e plotë del para se të porositësh.`, `Porosia mbyllet ${f.disputeHours} orë pas dorëzimit.`, '[Kthimet, pakot e refuzuara ose të humbura dhe kush e paguan transportin: për t’u vendosur.]'] },
    { title: 'Çfarë nuk lejohet', text: ['Mos fyej, mos mashtro dhe mos vendos numra ose lidhje te përshkrimi i artikullit. Mund të heqim artikuj dhe të pezullojmë llogari që i shkelin këto kushte. Shitësi e sheh arsyen kur i hiqet një artikull.'] },
    { title: 'Përgjegjësia dhe ligji', text: ['[Për t’u shkruar nga avokati.]'] }
  ] }),
  en: f => ({ title: 'Terms of use', intro: `These terms apply when you use ${brand.name}.`, sections: [
    { title: 'Who we are', text: ['[Business name, NIPT, address and contact: to be completed before opening.]', `${brand.name} is a place where people sell to and buy from each other. The items are sold by members, not by us.`] },
    { title: 'Your account', text: ['Give correct details and do not share your password. To sell you need a verified mobile number.', '[Minimum age: to be decided with the lawyer.]'] },
    { title: 'When you sell', text: ['Sell only what is yours and in your hands. Use your own photos and show any damage.', 'Do not sell counterfeit or stolen items. [Full list of prohibited items: to be decided.]', `You must send an order within ${f.dispatchDays} days. Otherwise it is cancelled.`] },
    { title: 'When you buy', text: [`On top of the price you pay the buyer fee, ${f.fixedFee} plus ${f.percent}, and shipping. The full amount is shown before you order.`, `An order closes ${f.disputeHours} hours after delivery.`, '[Returns, refused or lost parcels and who pays the shipping: to be decided.]'] },
    { title: 'What is not allowed', text: ['Do not insult, do not cheat, and do not put numbers or links in an item description. We may remove items and suspend accounts that break these terms. Sellers see the reason when an item is removed.'] },
    { title: 'Liability and law', text: ['[To be written by the lawyer.]'] }
  ] })
};
export const privacy: Both = {
  sq: () => ({ title: 'Privatësia', intro: 'Çfarë ruajmë për ty dhe kush e sheh.', sections: [
    { title: 'Kush përgjigjet për të dhënat', text: ['[Emri i biznesit dhe kontakti për privatësinë: për t’u plotësuar para hapjes.]'] },
    { title: 'Çfarë ruajmë', text: ['Llogaria: email-i, emri i përdoruesit, qyteti, teksti i profilit dhe numri i celularit.', 'Artikujt: fotot dhe përshkrimet. Nga fotot heqim vendndodhjen dhe të dhënat e aparatit.', 'Porositë: emri, adresa dhe celulari për dorëzimin, artikujt dhe shumat.', 'Mesazhet, ofertat dhe raportet që dërgon.'] },
    { title: 'Çfarë shohin të tjerët', text: ['Të gjithë shohin emrin e përdoruesit, qytetin, tekstin e profilit dhe artikujt e tu publikë.', 'Email-i dhe celulari nuk shfaqen në faqe. Adresën e dorëzimit e përdor vetëm korrieri.', 'Mesazhet i shohin vetëm ti dhe personi me të cilin shkruhesh.'] },
    { title: 'Cookies', text: ['Përdorim vetëm cookies që duhen për hyrjen dhe gjuhën. Nuk ka cookies për reklama.'] },
    { title: 'Sa kohë dhe me kë', text: ['[Sa kohë ruhen të dhënat dhe cilat kompani na ndihmojnë, si serveri, SMS dhe korrieri: për t’u vendosur.]'] },
    { title: 'Të drejtat e tua', text: ['[Si i sheh, i ndryshon ose i fshin të dhënat, dhe ku ankohesh: për t’u shkruar nga avokati.]'] }
  ] }),
  en: () => ({ title: 'Privacy', intro: 'What we keep about you and who sees it.', sections: [
    { title: 'Who is responsible for the data', text: ['[Business name and privacy contact: to be completed before opening.]'] },
    { title: 'What we keep', text: ['Account: email, username, city, profile text and mobile number.', 'Items: photos and descriptions. We remove the location and camera data from photos.', 'Orders: name, address and mobile number for delivery, the items and the amounts.', 'The messages, offers and reports you send.'] },
    { title: 'What others see', text: ['Everyone sees your username, city, profile text and public items.', 'Your email and mobile number are not shown on the site. Only the courier uses the delivery address.', 'Messages are seen only by you and the person you write to.'] },
    { title: 'Cookies', text: ['We only use cookies needed for signing in and for the language. There are no advertising cookies.'] },
    { title: 'How long and with whom', text: ['[How long data is kept and which companies help us, such as hosting, SMS and courier: to be decided.]'] },
    { title: 'Your rights', text: ['[How to see, change or delete your data, and where to complain: to be written by the lawyer.]'] }
  ] })
};
