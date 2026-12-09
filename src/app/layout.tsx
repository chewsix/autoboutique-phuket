import type { Metadata, Viewport } from 'next';
import { Prompt } from 'next/font/google';
import './globals.css';

const prompt = Prompt({
  subsets: ['thai', 'latin'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-prompt',
});

export const metadata: Metadata = {
  title: 'Autoboutique Phuket | Luxury Automotive Detailing Studio (C-Cube Automotive)',
  description:
    'Autoboutique Phuket Ã¢â‚¬â€ Ã Â¸Â¨Ã Â¸Â¹Ã Â¸â„¢Ã Â¸Â¢Ã Â¹Å’Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸â€Ã Â¸Â¹Ã Â¹ÂÃ Â¸Â¥Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸â€¢Ã Â¸ÂÃ Â¹ÂÃ Â¸â€¢Ã Â¹Ë†Ã Â¸â€¡Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¢Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Å’Ã Â¸Â£Ã Â¸Â°Ã Â¸â€Ã Â¸Â±Ã Â¸Å¡Ã Â¸Å¾Ã Â¸Â£Ã Â¸ÂµÃ Â¹â‚¬Ã Â¸Â¡Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Â¡Ã Â¹Æ’Ã Â¸â„¢Ã Â¸Ë†Ã Â¸Â±Ã Â¸â€¡Ã Â¸Â«Ã Â¸Â§Ã Â¸Â±Ã Â¸â€Ã Â¸Â Ã Â¸Â¹Ã Â¹â‚¬Ã Â¸ÂÃ Â¹â€¡Ã Â¸â€¢ Ã Â¹â€šÃ Â¸â€Ã Â¸Â¢ C-Cube Automotive (Ã Â¸ÂÃ Â¹Ë†Ã Â¸Â­Ã Â¸â€¢Ã Â¸Â±Ã Â¹â€°Ã Â¸â€¡Ã Â¸â€ºÃ Â¸Âµ 2008) Crafted for Perfection, Driven by Passion. Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡Ã Â¸Â£Ã Â¸â€“Ã Â¸Å¾Ã Â¸Â£Ã Â¸ÂµÃ Â¹â‚¬Ã Â¸Â¡Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Â¡Ã Â¸Â­Ã Â¸Â­Ã Â¸â„¢Ã Â¹â€žÃ Â¸Â¥Ã Â¸â„¢Ã Â¹Å’',
  icons: {
    icon: '/logo.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#080808',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${prompt.variable} w-full max-w-full overflow-x-hidden scroll-smooth`}>
      <body className={`${prompt.className} w-full max-w-full min-h-screen antialiased font-sans selection:bg-[#1dc8cd] selection:text-slate-950 overflow-x-hidden`}>
        {children}
      </body>
    </html>
  );
}


