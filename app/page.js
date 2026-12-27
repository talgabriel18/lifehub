import App from '@/components/App';
import { ErrorBoundary } from '@/components/Stari';
export default function Page() { return <ErrorBoundary><App /></ErrorBoundary>; }
