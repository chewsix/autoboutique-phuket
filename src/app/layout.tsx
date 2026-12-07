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
    'Autoboutique Phuket — ศูนย์บริการดูแลและตกแต่งรถยนต์ระดับพรีเมียมในจังหวัดภูเก็ต โดย C-Cube Automotive (ก่อตั้งปี 2008) Crafted for Perfection, Driven by Passion. ระบบจองคิวล้างรถพรีเมียมออนไลน์',
  icons: {
    icon: '/logo.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#080C14',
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
