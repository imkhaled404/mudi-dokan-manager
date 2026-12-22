import type { Metadata, Viewport } from 'next';
import { Hind_Siliguri } from 'next/font/google';
import './globals.css';

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bengali',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'মুদি – দোকান ম্যানেজার',
  description:
    'আপনার মুদি দোকানের পুরো হিসাব এক জায়গায়, বাংলায়। বিক্রি, স্টক, বাকি, বকেয়া মেসেজ রিমাইন্ডার, সরবরাহকারী, খরচ আর লাভ-ক্ষতি।',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#ef5326',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" className={hindSiliguri.variable} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
