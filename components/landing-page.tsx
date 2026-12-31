'use client';

import React, {useState, useRef, useEffect} from 'react';
import Link from 'next/link';
import {
  Film,
  Tv,
  Sparkles,
  Shield,
  X,
  Menu,
  ExternalLink,
  Check,
  Copy,
  ChevronUp,
  ChevronDown,
  Bot,
  Send,
} from 'lucide-react';
import {RecentContentSlider} from './recent-content-slider';
import {
  AutoUpdateIcon,
  ResponsiveIcon,
  HighQualityIcon,
  FastServersIcon,
  DownloadFeatureIcon,
} from './feature-icons';

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mode, setMode] = useState<'movie' | 'tv'>('movie');
  const [movieId, setMovieId] = useState('1311031');
  const [tvId, setTvId] = useState('127532');
  const [season, setSeason] = useState('1');
  const [episode, setEpisode] = useState('1');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [movieDocOpen, setMovieDocOpen] = useState(true);
  const [tvDocOpen, setTvDocOpen] = useState(true);
  const [aiDocOpen, setAiDocOpen] = useState(true);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const displayBaseUrl = 'https://commyapi.vercel.app';

  const aiPromptText = `You are an expert full-stack developer. Integrate the ToonStream Anime Streaming & Download API into our project.

### 🌐 ToonStream API Base URL:
${displayBaseUrl}

### 🎬 1. Streaming Embed URL Specifications:
- Movie / Anime Movie Streaming Embed URL:
  Format: ${displayBaseUrl}/movie/{id}
  Supported {id}:
  • Numeric TMDb ID (e.g., 1311031)
  • IMDb ID with 'tt' prefix (e.g., tt32820897)
  • AniList ID (e.g., al-131573, anilist:131573, or ?anilist=131573)
  • MyAnimeList ID (e.g., mal-38000, myanimelist:38000, or ?mal=38000)

- TV Shows / Anime Series Episode Embed URL:
  Format: ${displayBaseUrl}/tv/{id}/{season}/{episode}
  Supported {id}:
  • Numeric TMDb ID (e.g., 127532)
  • IMDb ID with 'tt' prefix (e.g., tt21209876)
  • AniList ID (e.g., al-16498, anilist:16498, or ?anilist=16498)
  • MyAnimeList ID (e.g., mal-38000, myanimelist:38000, or ?mal=38000)
  {season}: Season number integer (e.g., 1).
  {episode}: Episode number integer (e.g., 1).

### ⬇️ 2. Download URL Specifications:
- Movie / Anime Movie Download Endpoint / Landing:
  Format: ${displayBaseUrl}/download/movie/{id}

- TV Shows / Anime Series Episode Download Endpoint / Landing:
  Format: ${displayBaseUrl}/download/tv/{id}/{season}/{episode}

### 💡 Quick Examples:
- Movie (TMDb): ${displayBaseUrl}/movie/1311031
- Movie (IMDb): ${displayBaseUrl}/movie/tt32820897
- Movie (AniList): ${displayBaseUrl}/movie/al-131573
- Movie (MyAnimeList): ${displayBaseUrl}/movie/mal-48583
- TV Episode (TMDb): ${displayBaseUrl}/tv/127532/1/1
- TV Episode (IMDb): ${displayBaseUrl}/tv/tt21209876/1/1
- Anime Episode (AniList): ${displayBaseUrl}/tv/al-16498/1/1
- Anime Episode (MyAnimeList): ${displayBaseUrl}/tv/mal-38000/1/1

### 🖥️ Responsive Iframe Template:
<iframe
  src="{EMBED_URL}"
  width="100%"
  height="100%"
  frameborder="0"
  allowfullscreen
  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen; screen-wake-lock; orientation-lock; screen-orientation"
  referrerpolicy="origin"
  style="aspect-ratio: 16/9; border: none; border-radius: 12px; background: #000; width: 100%; height: 100%;"
></iframe>

### 🛠️ Developer Instructions:
- Implement responsive video player & download components for our movie & TV watch pages using these embed and download URLs.
- Dynamically inject the movie ID, TV show ID, season, and episode based on active route or user action.
- Provide download buttons linking to the download URL format alongside the embed player.`;

  const embedPath =
    mode === 'movie'
      ? `/movie/${movieId || '1311031'}`
      : `/tv/${tvId || '127532'}/${season || '1'}/${episode || '1'}`;

  const fullEmbedUrl = `${displayBaseUrl}${embedPath}`;

  const handleCopy = (text: string, key: string) => {
    try {
      navigator.clipboard.writeText(text);
    } catch {}
    setCopiedKey(key);
    if (copyTimerRef.current) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey(null);
    }, 2000);
  };

  const handleSelectRecent = (item: {
    type: 'movie' | 'tv';
    id: string;
    season: string;
    episode: string;
  }) => {
    if (item.type === 'movie') {
      setMode('movie');
      setMovieId(item.id);
    } else {
      setMode('tv');
      setTvId(item.id);
      if (item.season) setSeason(item.season);
      if (item.episode) setEpisode(item.episode);
    }
  };

  return (
    <div className="min-h-screen bg-[#060913] text-gray-100 relative overflow-x-hidden flex flex-col selection:bg-[#8a2be2] selection:text-white">
      {/* Background SVG Grid */}
      <div className="fixed inset-0 pointer-events-none text-slate-800/40 z-0">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern
              id="smallGrid"
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 8 0 L 0 0 0 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.5"
              />
            </pattern>
            <pattern
              id="grid"
              width="80"
              height="80"
              patternUnits="userSpaceOnUse"
            >
              <rect width="80" height="80" fill="url(#smallGrid)" />
              <path
                d="M 80 0 L 0 0 0 80"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[#060913]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center group py-1 sm:py-2">
            <img
              src="/logo.png"
              alt="ToonStream"
              referrerPolicy="no-referrer"
              className="h-7 sm:h-9 w-auto object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-[0_2px_12px_rgba(255,230,0,0.25)]"
            />
          </Link>

          <ul className="hidden sm:flex items-center gap-4 md:gap-6 text-xs sm:text-sm font-semibold">
            <li>
              <a
                href="#recent-content"
                className="text-gray-300 hover:text-white transition-colors flex items-center gap-1.5 py-1 px-1.5 whitespace-nowrap"
              >
                <Film className="w-4 h-4 text-emerald-400" />
                <span>Recent Content</span>
              </a>
            </li>
            <li>
              <a
                href="#features"
                className="text-gray-300 hover:text-white transition-colors flex items-center gap-1.5 py-1 px-1.5 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-purple-400" />
                <span>Features</span>
              </a>
            </li>
            <li>
              <a
                href="#api"
                className="text-gray-300 hover:text-white transition-colors flex items-center gap-1.5 py-1 px-1.5 whitespace-nowrap"
              >
                <Shield className="w-4 h-4 text-sky-400" />
                <span>API</span>
              </a>
            </li>
          </ul>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="sm:hidden p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white transition-all shadow-sm active:scale-95"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5 text-purple-400" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Mobile menu dropdown */}
        <div
          className={`sm:hidden overflow-hidden transition-all duration-300 ease-in-out border-t border-white/5 bg-[#060913]/95 backdrop-blur-2xl shadow-2xl ${
            mobileMenuOpen
              ? 'max-h-72 opacity-100 py-3 px-4'
              : 'max-h-0 opacity-0 py-0 px-4 pointer-events-none'
          }`}
        >
          <ul className="flex flex-col space-y-1.5 text-xs font-semibold">
            <li>
              <a
                href="#recent-content"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 p-2.5 rounded-xl text-gray-300 hover:text-white hover:bg-white/5 active:bg-white/10 transition-all border border-transparent hover:border-emerald-500/20"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                  <Film className="w-4 h-4" />
                </div>
                <span>Recent Content</span>
              </a>
            </li>
            <li>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 p-2.5 rounded-xl text-gray-300 hover:text-white hover:bg-white/5 active:bg-white/10 transition-all border border-transparent hover:border-purple-500/20"
              >
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span>Features</span>
              </a>
            </li>
            <li>
              <a
                href="#api"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 p-2.5 rounded-xl text-gray-300 hover:text-white hover:bg-white/5 active:bg-white/10 transition-all border border-transparent hover:border-sky-500/20"
              >
                <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <span>API</span>
              </a>
            </li>
          </ul>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 relative z-10 max-w-6xl w-full mx-auto px-3 sm:px-6 py-8 sm:py-12 space-y-12 sm:space-y-20">
        {/* Hero Section */}
        <section className="text-center max-w-3xl mx-auto pt-2 sm:pt-6 pb-2">
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.18] sm:leading-[1.15] mb-4 sm:mb-5">
            <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#8a2be2] via-[#6a5acd] to-[#00bfff]">
              Anime Streaming &amp; Download API
            </span>
            <br />
            <span className="text-white">ToonStream</span>
          </h1>
          <p className="text-gray-400 text-xs sm:text-sm md:text-base max-w-2xl mx-auto leading-relaxed px-1 sm:px-0">
            <strong className="text-gray-200">ToonStream Api</strong> offers
            lightning-fast, up-to-date streaming &amp; high-speed downloads for
            movies and tv shows, seamlessly integrating with your website
            through our embed &amp; download endpoints.
          </p>
        </section>

        {/* Interactive Demo Player Section */}
        <section id="demo-player" className="max-w-4xl mx-auto">
          <div className="bg-[#0b1020]/90 border border-white/10 rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-2xl backdrop-blur-xl">
            {/* Mode Switcher */}
            <div className="flex items-center justify-center mb-6 pb-4 border-b border-white/10">
              <div className="inline-flex bg-black/60 p-1.5 rounded-2xl border border-white/10 shadow-inner">
                <button
                  type="button"
                  onClick={() => setMode('movie')}
                  className={`px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                    mode === 'movie'
                      ? 'bg-[#0074D9] text-white shadow-lg shadow-blue-600/30 font-extrabold'
                      : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                  }`}
                >
                  <Film className="w-4 h-4" />
                  <span>Movie</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('tv')}
                  className={`px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                    mode === 'tv'
                      ? 'bg-[#0074D9] text-white shadow-lg shadow-blue-600/30 font-extrabold'
                      : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                  }`}
                >
                  <Tv className="w-4 h-4" />
                  <span>Series</span>
                </button>
              </div>
            </div>

            {/* ID / Season / Episode Inputs */}
            <div className="mb-4">
              {mode === 'movie' ? (
                <div className="flex justify-center">
                  <input
                    id="id"
                    aria-label="Movie ID (TMDb, IMDb, AniList, or MAL)"
                    type="text"
                    className="w-full max-w-md h-12 px-4 bg-black/50 border border-white/10 rounded-xl text-white text-center font-mono text-sm focus:outline-none focus:border-[#0074D9] focus:ring-1 focus:ring-[#0074D9] transition-all shadow-inner"
                    placeholder="TMDb / IMDb / AniList / MAL (e.g. 1311031, al-131573)"
                    value={movieId}
                    onChange={(e) => setMovieId(e.target.value)}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-2xl mx-auto">
                  <input
                    id="id"
                    aria-label="Series ID (TMDb, IMDb, AniList, or MAL)"
                    type="text"
                    className="col-span-2 sm:col-span-1 h-12 px-4 bg-black/50 border border-white/10 rounded-xl text-white text-center font-mono text-sm focus:outline-none focus:border-[#0074D9] transition-all shadow-inner"
                    placeholder="TMDb / IMDb / AniList / MAL (e.g. 127532, al-16498, mal-38000)"
                    value={tvId}
                    onChange={(e) => setTvId(e.target.value)}
                  />
                  <input
                    id="season"
                    aria-label="Season Number"
                    type="number"
                    min="1"
                    className="h-12 px-4 bg-black/50 border border-white/10 rounded-xl text-white text-center font-mono text-sm focus:outline-none focus:border-[#0074D9] transition-all shadow-inner"
                    placeholder="Season Number"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                  />
                  <input
                    id="episode"
                    aria-label="Episode Number"
                    type="number"
                    min="1"
                    className="h-12 px-4 bg-black/50 border border-white/10 rounded-xl text-white text-center font-mono text-sm focus:outline-none focus:border-[#0074D9] transition-all shadow-inner"
                    placeholder="Episode Number"
                    value={episode}
                    onChange={(e) => setEpisode(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Generated Embed URL Bar */}
            <div className="relative mb-6">
              <input
                id="embed"
                aria-label="Generated Embed URL"
                type="text"
                readOnly
                value={fullEmbedUrl}
                className="w-full h-11 sm:h-12 pl-3 sm:pl-4 pr-32 sm:pr-36 bg-black/60 border border-white/10 rounded-xl text-sky-400 text-center font-mono text-[11px] sm:text-sm select-all focus:outline-none"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                <Link
                  href={embedPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Open in new tab"
                  aria-label="Open embed URL in new tab"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => handleCopy(fullEmbedUrl, 'embed')}
                  className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#0074D9] hover:bg-blue-600 text-white font-semibold text-[11px] sm:text-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === 'embed' ? (
                    <Check className="w-3.5 h-3.5 text-green-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'embed' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Live Player Preview Iframe */}
            <div className="relative w-full aspect-video bg-black rounded-xl sm:rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
              <iframe
                src={embedPath}
                title="ToonStream Player Demo"
                className="w-full h-full border-none"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                referrerPolicy="origin"
              />
            </div>
          </div>
        </section>

        {/* Recently Added Content Carousel */}
        <RecentContentSlider onSelectItem={handleSelectRecent} />

        {/* Features Section */}
        <section id="features" className="scroll-mt-20 sm:scroll-mt-24">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Deliver an optimized <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8a2be2] via-[#6a5acd] to-[#00bfff]">
                User Experience
              </span>
            </h2>
            <p className="text-gray-400 text-xs sm:text-sm mt-2 sm:mt-3 px-2">
              There are plenty of essential features optimized to provide the
              best user experience.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5">
            {/* Auto Update */}
            <div className="group bg-[#0b1020]/80 border border-white/5 hover:border-cyan-500/40 rounded-2xl sm:rounded-3xl p-5 sm:p-6 transition-all duration-300 hover:-translate-y-1.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/10 rounded-full blur-xl pointer-events-none group-hover:bg-cyan-500/20 transition-all" />
              <div>
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-cyan-500/20 via-purple-500/15 to-transparent border border-cyan-500/30 flex items-center justify-center mb-4 sm:mb-5 shadow-inner group-hover:scale-110 transition-transform">
                  <AutoUpdateIcon className="w-12 h-12 sm:w-14 sm:h-14" />
                </div>
                <h5 className="text-base sm:text-lg font-bold text-white mb-1.5 group-hover:text-cyan-400 transition-colors">
                  Auto Update
                </h5>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Links are automatically updated with new or better quality as
                  soon as they are available online.
                </p>
              </div>
            </div>

            {/* Responsive */}
            <div className="group bg-[#0b1020]/80 border border-white/5 hover:border-purple-500/40 rounded-2xl sm:rounded-3xl p-5 sm:p-6 transition-all duration-300 hover:-translate-y-1.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/10 rounded-full blur-xl pointer-events-none group-hover:bg-purple-500/20 transition-all" />
              <div>
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-purple-500/20 via-pink-500/15 to-transparent border border-purple-500/30 flex items-center justify-center mb-4 sm:mb-5 shadow-inner group-hover:scale-110 transition-transform">
                  <ResponsiveIcon className="w-12 h-12 sm:w-14 sm:h-14" />
                </div>
                <h5 className="text-base sm:text-lg font-bold text-white mb-1.5 group-hover:text-purple-400 transition-colors">
                  Responsive
                </h5>
                <p className="text-xs text-gray-400 leading-relaxed">
                  The player is responsive and can work on every Desktop,
                  Mobile, Tablet without problem.
                </p>
              </div>
            </div>

            {/* High Quality */}
            <div className="group bg-[#0b1020]/80 border border-white/5 hover:border-amber-500/40 rounded-2xl sm:rounded-3xl p-5 sm:p-6 transition-all duration-300 hover:-translate-y-1.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-xl pointer-events-none group-hover:bg-amber-500/20 transition-all" />
              <div>
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-amber-500/20 via-yellow-500/15 to-transparent border border-amber-500/30 flex items-center justify-center mb-4 sm:mb-5 shadow-inner group-hover:scale-110 transition-transform">
                  <HighQualityIcon className="w-12 h-12 sm:w-14 sm:h-14" />
                </div>
                <h5 className="text-base sm:text-lg font-bold text-white mb-1.5 group-hover:text-amber-400 transition-colors">
                  High Quality
                </h5>
                <p className="text-xs text-gray-400 leading-relaxed">
                  The quality of the links is the latest available, mostly are
                  1080p and 4K for some of the Movies.
                </p>
              </div>
            </div>

            {/* Fast Streaming Servers */}
            <div className="group bg-[#0b1020]/80 border border-white/5 hover:border-emerald-500/40 rounded-2xl sm:rounded-3xl p-5 sm:p-6 transition-all duration-300 hover:-translate-y-1.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-xl pointer-events-none group-hover:bg-emerald-500/20 transition-all" />
              <div>
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-emerald-500/20 via-teal-500/15 to-transparent border border-emerald-500/30 flex items-center justify-center mb-4 sm:mb-5 shadow-inner group-hover:scale-110 transition-transform">
                  <FastServersIcon className="w-12 h-12 sm:w-14 sm:h-14" />
                </div>
                <h5 className="text-base sm:text-lg font-bold text-white mb-1.5 group-hover:text-emerald-400 transition-colors">
                  Fast Streaming Servers
                </h5>
                <p className="text-xs text-gray-400 leading-relaxed">
                  The player includes a list of fastest streaming servers, users
                  can easily optional.
                </p>
              </div>
            </div>

            {/* Download */}
            <div className="group bg-[#0b1020]/80 border border-white/5 hover:border-blue-500/40 rounded-2xl sm:rounded-3xl p-5 sm:p-6 transition-all duration-300 hover:-translate-y-1.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/10 rounded-full blur-xl pointer-events-none group-hover:bg-blue-500/20 transition-all" />
              <div>
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-blue-500/20 via-indigo-500/15 to-transparent border border-blue-500/30 flex items-center justify-center mb-4 sm:mb-5 shadow-inner group-hover:scale-110 transition-transform">
                  <DownloadFeatureIcon className="w-12 h-12 sm:w-14 sm:h-14" />
                </div>
                <h5 className="text-base sm:text-lg font-bold text-white mb-1.5 group-hover:text-blue-400 transition-colors">
                  Download
                </h5>
                <p className="text-xs text-gray-400 leading-relaxed">
                  High-speed CDN download links for all movies and episodes with
                  zero waiting time.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* API Documentation Section */}
        <section
          id="api"
          className="scroll-mt-20 sm:scroll-mt-24 max-w-4xl mx-auto"
        >
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8a2be2] via-[#6a5acd] to-[#00bfff]">
                API
              </span>{' '}
              Documentation
            </h2>
            <p className="text-gray-400 text-xs sm:text-sm mt-2 sm:mt-3 leading-relaxed px-1 sm:px-0">
              Detailed representation of the API endpoints for{' '}
              <strong>ToonStream Api</strong> includes comprehensive information
              regarding the available methods, request formats, required
              parameters and optional parameters.
            </p>
          </div>

          <div className="space-y-4">
            {/* Movie API Accordion */}
            <div className="bg-[#0b1020]/90 border border-white/10 rounded-2xl overflow-hidden shadow-xl">
              <button
                type="button"
                onClick={() => setMovieDocOpen(!movieDocOpen)}
                className="w-full p-4 text-left flex items-center justify-between font-bold text-xs sm:text-sm text-white hover:bg-white/5 transition-colors bg-gradient-to-r from-blue-950/30 via-transparent to-transparent cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#0074D9]/20 border border-[#0074D9]/40 flex items-center justify-center text-[#0074D9] shrink-0">
                    <Film className="w-4 h-4" />
                  </div>
                  <span className="text-white font-bold">Movie API</span>
                </div>
                {movieDocOpen ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </button>

              {movieDocOpen && (
                <div className="p-4 sm:p-6 border-t border-white/10 space-y-4 text-xs text-gray-300">
                  <div className="flex items-center gap-2 sm:gap-3 bg-black/60 p-2 sm:p-2.5 rounded-xl border border-white/10 font-mono text-[11px] sm:text-xs">
                    <span className="px-2.5 py-1 rounded-md bg-blue-500/20 text-blue-400 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider border border-blue-500/30 shrink-0 text-center min-w-[95px] sm:min-w-[105px]">
                      Stream Embed
                    </span>
                    <span className="truncate flex-1 text-sky-300 font-mono">
                      {displayBaseUrl}/movie/&#123;id&#125;
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          `${displayBaseUrl}/movie/{id}`,
                          'movie-embed'
                        )
                      }
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0 cursor-pointer"
                      title="Copy endpoint"
                      aria-label="Copy Movie Stream Embed endpoint"
                    >
                      {copiedKey === 'movie-embed' ? (
                        <Check className="w-3.5 h-3.5 text-green-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 bg-black/60 p-2 sm:p-2.5 rounded-xl border border-white/10 font-mono text-[11px] sm:text-xs">
                    <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-400 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider border border-emerald-500/30 shrink-0 text-center min-w-[95px] sm:min-w-[105px]">
                      Download
                    </span>
                    <span className="truncate flex-1 text-emerald-300 font-mono">
                      {displayBaseUrl}/download/movie/&#123;id&#125;
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          `${displayBaseUrl}/download/movie/{id}`,
                          'movie-download'
                        )
                      }
                      className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 transition-colors shrink-0 cursor-pointer"
                      title="Copy endpoint"
                      aria-label="Copy Movie Download endpoint"
                    >
                      {copiedKey === 'movie-download' ? (
                        <Check className="w-3.5 h-3.5 text-green-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="pt-2 border-t border-white/5">
                    <h6 className="font-bold text-white mb-1.5">
                      Valid Parameters:
                    </h6>
                    <div className="space-y-1 text-gray-400 leading-relaxed text-xs">
                      <p>
                        -{' '}
                        <code className="text-sky-300 font-mono">
                          &#123;id&#125;
                        </code>{' '}
                        <span className="text-red-400 font-semibold">
                          required
                        </span>{' '}
                        - TMDb ID (e.g.{' '}
                        <code className="text-gray-300">1311031</code>), IMDb ID
                        (e.g. <code className="text-gray-300">tt32820897</code>
                        ), AniList ID (e.g.{' '}
                        <code className="text-gray-300">al-131573</code>), or
                        MyAnimeList ID (e.g.{' '}
                        <code className="text-gray-300">mal-48583</code>).
                      </p>
                    </div>
                  </div>

                  <div>
                    <h6 className="font-bold text-white mb-1.5">Examples:</h6>
                    <div className="space-y-1 font-mono text-[11px] text-gray-400 break-all bg-black/40 p-3 rounded-xl border border-white/5">
                      <div>
                        <span className="text-gray-500 font-sans text-[10px] uppercase font-bold mr-1">
                          TMDb:
                        </span>
                        {displayBaseUrl}/movie/1311031
                      </div>
                      <div>
                        <span className="text-gray-500 font-sans text-[10px] uppercase font-bold mr-1">
                          IMDb:
                        </span>
                        {displayBaseUrl}/movie/tt32820897
                      </div>
                      <div>
                        <span className="text-gray-500 font-sans text-[10px] uppercase font-bold mr-1">
                          AniList:
                        </span>
                        {displayBaseUrl}/movie/al-131573
                      </div>
                      <div>
                        <span className="text-gray-500 font-sans text-[10px] uppercase font-bold mr-1">
                          MyAnimeList:
                        </span>
                        {displayBaseUrl}/movie/mal-48583
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* TV Series API Accordion */}
            <div className="bg-[#0b1020]/90 border border-white/10 rounded-2xl overflow-hidden shadow-xl">
              <button
                type="button"
                onClick={() => setTvDocOpen(!tvDocOpen)}
                className="w-full p-4 text-left flex items-center justify-between font-bold text-xs sm:text-sm text-white hover:bg-white/5 transition-colors bg-gradient-to-r from-blue-950/30 via-transparent to-transparent cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#0074D9]/20 border border-[#0074D9]/40 flex items-center justify-center text-[#0074D9] shrink-0">
                    <Tv className="w-4 h-4" />
                  </div>
                  <span className="text-white font-bold">TV Series API</span>
                </div>
                {tvDocOpen ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </button>

              {tvDocOpen && (
                <div className="p-4 sm:p-6 border-t border-white/10 space-y-4 text-xs text-gray-300">
                  <div className="flex items-center gap-2 sm:gap-3 bg-black/60 p-2 sm:p-2.5 rounded-xl border border-white/10 font-mono text-[11px] sm:text-xs">
                    <span className="px-2.5 py-1 rounded-md bg-blue-500/20 text-blue-400 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider border border-blue-500/30 shrink-0 text-center min-w-[95px] sm:min-w-[105px]">
                      Stream Embed
                    </span>
                    <span className="truncate flex-1 text-sky-300 font-mono">
                      {displayBaseUrl}
                      /tv/&#123;id&#125;/&#123;season&#125;/&#123;episode&#125;
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          `${displayBaseUrl}/tv/{id}/{season}/{episode}`,
                          'tv-embed'
                        )
                      }
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0 cursor-pointer"
                      title="Copy endpoint"
                      aria-label="Copy TV Stream Embed endpoint"
                    >
                      {copiedKey === 'tv-embed' ? (
                        <Check className="w-3.5 h-3.5 text-green-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 bg-black/60 p-2 sm:p-2.5 rounded-xl border border-white/10 font-mono text-[11px] sm:text-xs">
                    <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-400 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider border border-emerald-500/30 shrink-0 text-center min-w-[95px] sm:min-w-[105px]">
                      Download
                    </span>
                    <span className="truncate flex-1 text-emerald-300 font-mono">
                      {displayBaseUrl}
                      /download/tv/&#123;id&#125;/&#123;season&#125;/&#123;episode&#125;
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          `${displayBaseUrl}/download/tv/{id}/{season}/{episode}`,
                          'tv-download'
                        )
                      }
                      className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 transition-colors shrink-0 cursor-pointer"
                      title="Copy endpoint"
                      aria-label="Copy TV Download endpoint"
                    >
                      {copiedKey === 'tv-download' ? (
                        <Check className="w-3.5 h-3.5 text-green-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="pt-2 border-t border-white/5">
                    <h6 className="font-bold text-white mb-1.5">
                      Valid Parameters:
                    </h6>
                    <div className="space-y-1 text-gray-400 leading-relaxed text-xs">
                      <p>
                        -{' '}
                        <code className="text-sky-300 font-mono">
                          &#123;id&#125;
                        </code>{' '}
                        <span className="text-red-400 font-semibold">
                          required
                        </span>{' '}
                        - TMDb ID (e.g.{' '}
                        <code className="text-gray-300">127532</code>), IMDb ID
                        (e.g. <code className="text-gray-300">tt21209876</code>
                        ), AniList ID (e.g.{' '}
                        <code className="text-gray-300">al-16498</code>), or
                        MyAnimeList ID (e.g.{' '}
                        <code className="text-gray-300">mal-38000</code>).
                      </p>
                      <p>
                        -{' '}
                        <code className="text-sky-300 font-mono">
                          &#123;season&#125;
                        </code>{' '}
                        <span className="text-red-400 font-semibold">
                          required
                        </span>{' '}
                        - Season integer (e.g.{' '}
                        <code className="text-gray-300">1</code>).
                      </p>
                      <p>
                        -{' '}
                        <code className="text-sky-300 font-mono">
                          &#123;episode&#125;
                        </code>{' '}
                        <span className="text-red-400 font-semibold">
                          required
                        </span>{' '}
                        - Episode integer (e.g.{' '}
                        <code className="text-gray-300">1</code>).
                      </p>
                    </div>
                  </div>

                  <div>
                    <h6 className="font-bold text-white mb-1.5">Examples:</h6>
                    <div className="space-y-1 font-mono text-[11px] text-gray-400 break-all bg-black/40 p-3 rounded-xl border border-white/5">
                      <div>
                        <span className="text-gray-500 font-sans text-[10px] uppercase font-bold mr-1">
                          TMDb:
                        </span>
                        {displayBaseUrl}/tv/127532/1/1
                      </div>
                      <div>
                        <span className="text-gray-500 font-sans text-[10px] uppercase font-bold mr-1">
                          IMDb:
                        </span>
                        {displayBaseUrl}/tv/tt21209876/1/1
                      </div>
                      <div>
                        <span className="text-gray-500 font-sans text-[10px] uppercase font-bold mr-1">
                          AniList:
                        </span>
                        {displayBaseUrl}/tv/al-16498/1/1
                      </div>
                      <div>
                        <span className="text-gray-500 font-sans text-[10px] uppercase font-bold mr-1">
                          MyAnimeList:
                        </span>
                        {displayBaseUrl}/tv/mal-38000/1/1
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* AI Integration Prompt Accordion */}
            <div className="bg-[#0b1020]/90 border border-purple-500/30 rounded-2xl overflow-hidden shadow-xl shadow-purple-950/20">
              <button
                type="button"
                onClick={() => setAiDocOpen(!aiDocOpen)}
                className="w-full p-3.5 sm:p-4 text-left flex items-center justify-between font-bold text-xs sm:text-sm text-white hover:bg-white/5 transition-colors bg-gradient-to-r from-purple-900/20 via-transparent to-transparent cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-purple-500/30 shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-bold text-white block sm:inline">
                      AI Integration Prompt
                    </span>
                    <span className="sm:ml-2 text-[9px] sm:text-[10px] font-semibold text-purple-300 bg-purple-500/20 border border-purple-500/30 px-2 py-0.5 rounded-full inline-block mt-1 sm:mt-0">
                      Antigravity • ChatGPT • DeepSeek • Claude • etc..
                    </span>
                  </div>
                </div>
                {aiDocOpen ? (
                  <ChevronUp className="w-4 h-4 text-gray-400 shrink-0 ml-2" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400 shrink-0 ml-2" />
                )}
              </button>

              {aiDocOpen && (
                <div className="p-4 sm:p-5 border-t border-purple-500/20 space-y-4 text-xs text-gray-300">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-gray-400 text-xs leading-relaxed">
                      Copy this universal prompt into{' '}
                      <strong>Antigravity</strong>, <strong>DeepSeek</strong>,{' '}
                      <strong>ChatGPT</strong>, <strong>Claude</strong>,{' '}
                      <strong>Gemini</strong>, <strong>Cursor</strong>, or{' '}
                      <strong>Lovable</strong> to automatically generate
                      complete video player components for any framework or
                      project (React, Next.js, Vue, HTML, WordPress, PHP, etc.):
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(aiPromptText, 'ai-prompt')}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-purple-600/30 transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      {copiedKey === 'ai-prompt' ? (
                        <Check className="w-4 h-4 text-green-300" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>
                        {copiedKey === 'ai-prompt'
                          ? 'Prompt Copied!'
                          : 'Copy AI Prompt'}
                      </span>
                    </button>
                  </div>

                  <div className="relative group bg-black/75 border border-white/10 rounded-xl p-3 sm:p-4 font-mono text-[11px] sm:text-xs text-gray-300 leading-relaxed overflow-x-auto max-h-60 sm:max-h-72 overflow-y-auto">
                    <pre className="whitespace-pre-wrap selection:bg-purple-600 selection:text-white">
                      {aiPromptText}
                    </pre>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] text-gray-400">
                    <span className="font-semibold text-white">
                      Supported Platforms:
                    </span>
                    <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-purple-500/10 border border-purple-500/30 text-purple-300 font-semibold rounded-lg">
                      Antigravity
                    </span>
                    <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-blue-500/10 border border-blue-500/30 text-blue-300 font-semibold rounded-lg">
                      DeepSeek
                    </span>
                    <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-semibold rounded-lg">
                      ChatGPT
                    </span>
                    <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-amber-500/10 border border-amber-500/30 text-amber-300 font-semibold rounded-lg">
                      Claude
                    </span>
                    <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 font-semibold rounded-lg">
                      Gemini
                    </span>
                    <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-semibold rounded-lg">
                      Cursor AI
                    </span>
                    <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-pink-500/10 border border-pink-500/30 text-pink-300 font-semibold rounded-lg">
                      Lovable
                    </span>
                    <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-white/5 border border-white/10 text-gray-400 rounded-lg">
                      etc..
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        id="footer"
        className="relative z-10 border-t border-white/5 py-5 sm:py-6 text-center text-xs text-gray-500"
      >
        <div className="max-w-6xl mx-auto px-4">
          <p>© {new Date().getFullYear()} ToonStream Api. All rights reserved.</p>
        </div>
      </footer>

      {/* Floating Telegram Button */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50">
        <a
          href="https://t.me/toonstream"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Join ToonStream API on Telegram"
          className="relative block w-10 h-10 sm:w-11 sm:h-11 rounded-xl p-[2px] overflow-hidden group shadow-2xl hover:scale-105 transition-transform"
        >
          <div className="absolute inset-[-50%] bg-[conic-gradient(#7f00fe_0deg,#ffe600_120deg,transparent_100deg)] animate-spin" />
          <div className="relative w-full h-full bg-[#0a0e1a] rounded-[10px] flex items-center justify-center text-[#0088cc] group-hover:text-white transition-colors">
            <Send className="w-4 h-4 sm:w-5 sm:h-5 -rotate-12 translate-x-[-1px] translate-y-[-1px]" />
          </div>
        </a>
      </div>
    </div>
  );
}
