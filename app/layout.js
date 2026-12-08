import './globals.css';
import { Manrope } from 'next/font/google';
const font = Manrope({ subsets: ['latin', 'latin-ext'], display: 'swap' });
export const metadata = {
  title: 'LifeHub365',
  description: 'Banii, scadențele și actele casei tale, într-un singur loc.',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'LifeHub365', statusBarStyle: 'black-translucent' },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#070B14' };
const temaInit = "try{var d=document.documentElement;d.dataset.tema=localStorage.getItem('tema')||'dark';var a=localStorage.getItem('accent');if(a&&a!=='menta')d.dataset.accent=a}catch(e){}";
export default function RootLayout({ children }) {
  return (
    <html lang="ro" data-tema="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: temaInit }} /></head>
      <body className={font.className}>{children}</body>
    </html>
  );
}
