import type {Metadata, Viewport} from 'next';
import {Inter, Outfit, JetBrains_Mono, Space_Grotesk} from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#030712',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://commyapi.vercel.app'),
  title: 'ToonStream API | Next-Gen Video Streaming & Download Embed Engine',
  description:
    'ToonStream is a fast, reliable, and scalable video streaming & download embed API for webmasters and developers. Integrate high-speed movie and TV series streams instantly with TMDb & IMDb IDs.',
  applicationName: 'ToonStream API',
  authors: [{name: 'ToonStream Team'}],
  keywords: [
    'ToonStream API',
    'video streaming API',
    'movie embed player',
    'TV shows embed API',
    'TMDb streaming API',
    'IMDb embed player',
    'high speed video download',
    'boxdrive stream',
    'responsive video player iframe',
  ],
  icons: {
    icon: '/images/play-button.png',
    apple: '/images/play-button.png',
  },
  openGraph: {
    type: 'website',
    title: 'ToonStream API | Next-Gen Video Streaming & Download Embed Engine',
    description:
      'Integrate ultra-fast movie & TV show video streams and high-speed downloads into your website using simple TMDb & IMDb embed endpoints.',
    siteName: 'ToonStream API',
    locale: 'en_US',
    images: ['/logo.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ToonStream API | Next-Gen Video Streaming & Download Embed Engine',
    description:
      'Fast, reliable, and scalable video streaming and high-speed download API engine for developers.',
    images: ['/logo.png'],
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${outfit.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#030712] text-[#f1f5f9] overflow-x-hidden font-sans"
      >
        {children}
      </body>
    </html>
  );
}
