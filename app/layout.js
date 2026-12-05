import './globals.css';
export const metadata = { title: 'Buget de acasă', description: 'Cheltuieli, scadențe și solduri pentru gospodăria ta.' };
export const viewport = { width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }) {
  return (<html lang="ro"><body>{children}</body></html>);
}
