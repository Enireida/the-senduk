import { InfoPage, infoTitle } from '@/modules/info';
export const generateMetadata = infoTitle('privacy');
export default function Page() { return <InfoPage page="privacy" />; }
