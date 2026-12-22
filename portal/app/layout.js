import { DM_Sans, Instrument_Sans, Instrument_Serif } from 'next/font/google';
import './globals.css';
import { BRAND } from '../lib/brand';

// Varsayılan marka yazı tipi (La Rachel için ayrıca Instrument Serif). latin-ext: Türkçe karakterler.
const dmSans = DM_Sans({ subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-dm' });
// La Rachel: larachelparis.com ile aynı yazı tipi.
const instrument = Instrument_Sans({ subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-brand' });
// La Rachel giriş ekranı başlığı için serif.
const instrumentSerif = Instrument_Serif({ subsets: ['latin', 'latin-ext'], weight: '400', style: ['normal', 'italic'], display: 'swap', variable: '--font-serif' });

export const metadata = {
  title: `${BRAND.name} iş birliği`,
  description: `${BRAND.name} içerik üreticisi iş birliği portalı`,
  robots: { index: false, follow: false },
  icons: { icon: BRAND.favicon },
};

export const viewport = { width: 'device-width', initialScale: 1, themeColor: BRAND.themeColor };

export default function RootLayout({ children }) {
  return (
    <html lang="tr" className={BRAND.key === 'larachel' ? `${dmSans.variable} ${instrument.variable} ${instrumentSerif.variable}` : dmSans.variable} data-brand={BRAND.key}>
      <body>{children}</body>
    </html>
  );
}
