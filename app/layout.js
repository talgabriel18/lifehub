import './globals.css';
import { Manrope } from 'next/font/google';
const font = Manrope({ subsets: ['latin', 'latin-ext'], display: 'swap' });
export const metadata = {
  title: 'LifeHub365',
  description: 'Banii, scadențele și actele casei tale, într-un singur loc.',
  appleWebApp: { capable: true, title: 'LifeHub365', statusBarStyle: 'black-translucent' },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0B1F3A' };
export default function RootLayout({ children }) {
  return (<html lang="ro"><body className={font.className}>{children}</body></html>);
}
