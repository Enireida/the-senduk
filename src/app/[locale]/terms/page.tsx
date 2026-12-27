import { InfoPage, infoTitle } from '@/modules/info';
export const generateMetadata = infoTitle('terms');
export default function Page() { return <InfoPage page="terms" />; }
