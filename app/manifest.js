export default function manifest() {
  return {
    name: 'LifeHub365',
    short_name: 'LifeHub365',
    description: 'Banii, scadențele și actele casei tale, într-un singur loc.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B1F3A',
    theme_color: '#0B1F3A',
    lang: 'ro',
    icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' }],
  };
}
