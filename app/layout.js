import './globals.css';
import { Manrope } from 'next/font/google';
const font = Manrope({ subsets: ['latin', 'latin-ext'], display: 'swap' });
export const metadata = {
  title: 'LifeHub365',
  description: 'Banii, scadențele și actele casei tale, într-un singur loc.',
  icons: { icon: '/icon.png', apple: '/icon.png' },
  appleWebApp: { capable: true, title: 'LifeHub365', statusBarStyle: 'black-translucent' },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#070B14' };
const temaInit = "try{var d=document.documentElement,s=localStorage;d.dataset.tema=s.getItem('tema')||'dark';var a=s.getItem('accent');if(a&&a!=='menta')d.dataset.accent=a;if(a==='custom'){d.style.setProperty('--a1',s.getItem('a1')||'#34E0B5');d.style.setProperty('--a2',s.getItem('a2')||'#18A9E0')}d.dataset.anim=s.getItem('anim')||(matchMedia('(prefers-reduced-motion: reduce)').matches?'reduse':'complete')}catch(e){}";
export default function RootLayout({ children }) {
  return (
    <html lang="ro" data-tema="dark" data-anim="complete" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: temaInit }} /></head>
      <body className={font.className}>{children}</body>
    </html>
  );
}
