import type { Metadata, Viewport } from 'next';
import { DM_Sans, Crimson_Pro } from 'next/font/google';
import './globals.css';

const sans = DM_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const serif = Crimson_Pro({ subsets: ['latin'], variable: '--font-serif', weight: ['600', '700'], display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'FUNÉRARIUM DAV-AMEN', template: '%s · FUNÉRARIUM DAV-AMEN' },
  description: 'Plateforme de solidarité et de gestion des cotisations funéraires des enseignants.',
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: '#073e1e', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var t=localStorage.getItem('theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}})()" }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
