'use client';

import React, {useState, useEffect, useMemo} from 'react';
import {Film, Tv, Star} from 'lucide-react';
import {anifetchService, tmdbService} from '@/lib/mirrorbox-api';
import {
  cleanDisplayTitle,
  extractSeasonEpisode,
  extractSlugFromLink,
} from '@/lib/mirrorbox-utils';

const RECENT_SLIDER_CACHE_KEY = 'toonstream_recent_slider_cache_v11';
const CACHE_TTL_MS = 10 * 60 * 1000;

export interface RecentSliderItem {
  id: string;
  type: 'movie' | 'tv';
  title: string;
  posterUrl: string | null;
  backdropUrl?: string | null;
  releaseDate?: string;
  year: string;
  rating?: number;
  season: number;
  episode: number;
  source?: string;
  overview?: string;
}

export function RecentContentSlider({
  onSelectItem,
}: {
  onSelectItem?: (item: {
    type: 'movie' | 'tv';
    id: string;
    season: string;
    episode: string;
  }) => void;
}) {
  const [items, setItems] = useState<RecentSliderItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        try {
          const cached = localStorage.getItem(RECENT_SLIDER_CACHE_KEY);
          if (cached) {
            const parsed = JSON.parse(cached);
            if (
              parsed &&
              Array.isArray(parsed.items) &&
              parsed.items.length > 0 &&
              Date.now() - (parsed.ts || 0) < CACHE_TTL_MS
            ) {
              if (mounted) {
                setItems(parsed.items);
                setLoading(false);
              }
              return;
            }
          }
        } catch {}

        const {
          items: rawItems,
          movies,
          series,
        } = await anifetchService.getRecentAddedContent();
        if (!mounted) return;

        const list =
          rawItems && rawItems.length > 0 ? rawItems : [...movies, ...series];

        const initialMapped: RecentSliderItem[] = list.map((raw) => {
          const mediaType: 'movie' | 'tv' =
            raw.type === 'movie' || raw.link.includes('/movies/')
              ? 'movie'
              : 'tv';
          const {season, episode} = extractSeasonEpisode(raw);
          const slug = extractSlugFromLink(raw.link, raw.title);
          const cleanedTitle = cleanDisplayTitle(raw.title) || raw.title;
          const parsedRating = raw.rating ? parseFloat(raw.rating) : undefined;

          anifetchService.registerKnownLink(slug, {
            link: raw.link,
            title: cleanedTitle,
            type: mediaType,
            source: raw.source,
          });
          anifetchService.registerKnownLink(cleanedTitle.toLowerCase().trim(), {
            link: raw.link,
            title: cleanedTitle,
            type: mediaType,
            source: raw.source,
          });

          return {
            id: slug,
            type: mediaType,
            title: cleanedTitle,
            posterUrl: raw.image || null,
            year: '',
            rating:
              parsedRating && !isNaN(parsedRating) ? parsedRating : undefined,
            season,
            episode,
            source: raw.source,
          };
        });

        if (initialMapped.length > 0 && mounted) {
          setItems(initialMapped);
          setLoading(false);
        } else if (mounted) {
          setLoading(false);
        }

        const enriched = await Promise.all(
          list.map(async (raw, idx) => {
            const base = initialMapped[idx];
            const mediaType = base.type;
            const searchTitle = cleanDisplayTitle(raw.title) || raw.title;
            try {
              const found = await tmdbService.searchMulti(searchTitle);
              const match =
                found.find((p) => p.media_type === mediaType) || found[0];
              if (match) {
                const tmdbId = String(match.id);
                const resolvedTitle = match.title || base.title;
                anifetchService.registerKnownLink(tmdbId, {
                  link: raw.link,
                  title: resolvedTitle,
                  type: mediaType,
                  source: raw.source,
                });
                anifetchService.registerKnownLink(
                  resolvedTitle.toLowerCase().trim(),
                  {
                    link: raw.link,
                    title: resolvedTitle,
                    type: mediaType,
                    source: raw.source,
                  }
                );
                const vote = match.vote_average
                  ? Number(match.vote_average.toFixed(1))
                  : base.rating;
                const relDate = match.release_date || '';
                return {
                  ...base,
                  id: tmdbId,
                  title: resolvedTitle,
                  posterUrl: match.poster_path || base.posterUrl,
                  backdropUrl: match.backdrop_path || null,
                  releaseDate: relDate,
                  year: relDate ? relDate.split('-')[0] : '',
                  rating: vote && !isNaN(vote) ? vote : undefined,
                  overview: match.overview,
                };
              }
            } catch {}
            return base;
          })
        );

        if (mounted && enriched.length > 0) {
          setItems(enriched);
          setLoading(false);
          try {
            localStorage.setItem(
              RECENT_SLIDER_CACHE_KEY,
              JSON.stringify({ts: Date.now(), items: enriched})
            );
          } catch {}
        }
      } catch {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const handleCardClick = (item: RecentSliderItem) => {
    if (onSelectItem) {
      onSelectItem({
        type: item.type,
        id: item.id,
        season: item.season ? String(item.season) : '1',
        episode: item.episode ? String(item.episode) : '1',
      });
    }
    const demoEl = document.getElementById('demo-player');
    if (demoEl) {
      demoEl.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
  };

  const loopItems = useMemo(() => {
    if (items.length === 0) return [];
    let repeated = [...items];
    while (repeated.length < 12) {
      repeated = [...repeated, ...items];
    }
    return [...repeated, ...repeated];
  }, [items]);

  if (!loading && items.length === 0) return null;

  return (
    <section
      id="recent-content"
      className="scroll-mt-20 sm:scroll-mt-24 relative z-10 w-full max-w-6xl mx-auto my-4 sm:my-8"
    >
      <div className="text-center max-w-2xl mx-auto mb-6 px-1 sm:px-0">
        <h3 className="text-xl sm:text-3xl font-black text-white tracking-tight">
          Recently Added{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8a2be2] via-[#0074D9] to-[#00bfff]">
            Content
          </span>
        </h3>
        <p className="text-gray-400 text-xs sm:text-sm mt-1">
          Auto-synced stream and download releases ready for API embed. Click
          any title to test live in the player above.
        </p>
      </div>

      <div className="relative group/slider overflow-hidden rounded-2xl sm:rounded-3xl p-1 min-h-[260px]">
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 sm:w-16 bg-gradient-to-r from-[#060913] to-transparent z-20" />
        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 sm:w-16 bg-gradient-to-l from-[#060913] to-transparent z-20" />

        {loading ? (
          <div className="flex items-center gap-4 overflow-hidden py-2 px-1">
            {[...Array(6)].map((_, idx) => (
              <div
                key={idx}
                className="flex-shrink-0 w-48 sm:w-56 h-72 bg-[#0b1020]/60 border border-white/5 rounded-2xl animate-pulse p-3 flex flex-col justify-between"
              >
                <div className="aspect-[2/3] w-full bg-white/5 rounded-xl" />
                <div className="space-y-2 mt-3">
                  <div className="h-4 bg-white/5 rounded w-3/4" />
                  <div className="h-3 bg-white/5 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="animate-infinite-scroll flex items-stretch gap-3.5 sm:gap-4 py-2 px-1">
            {loopItems.map((item, idx) => (
              <button
                type="button"
                key={`${item.type}-${item.id}-${idx}`}
                onClick={() => handleCardClick(item)}
                aria-label={`Test ${item.title} in player`}
                className="group/card text-left flex-shrink-0 w-48 sm:w-56 bg-[#0c1224] hover:bg-[#121a30] border border-white/10 hover:border-purple-500/50 rounded-2xl p-2.5 sm:p-3 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl hover:shadow-purple-900/30 cursor-pointer flex flex-col justify-between relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-purple-600/10 rounded-full pointer-events-none group-hover/card:bg-purple-600/20 transition-colors" />
                <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-black border border-white/5 shadow-inner">
                  {item.posterUrl ? (
                    <img
                      src={item.posterUrl}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-b from-gray-900 to-black text-gray-400">
                      {item.type === 'movie' ? (
                        <Film className="w-8 h-8 mb-2 text-purple-400/60" />
                      ) : (
                        <Tv className="w-8 h-8 mb-2 text-blue-400/60" />
                      )}
                      <span className="text-xs font-bold line-clamp-2">
                        {item.title}
                      </span>
                    </div>
                  )}

                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider shadow-md border ${
                        item.type === 'movie'
                          ? 'bg-purple-950 text-purple-200 border-purple-400/40'
                          : 'bg-blue-950 text-blue-200 border-blue-400/40'
                      }`}
                    >
                      {item.type === 'movie' ? 'Movie' : 'Series'}
                    </span>

                    {item.rating !== undefined && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-black/90 border border-amber-500/30 text-amber-300 text-[10px] font-bold shadow-md tabular-nums">
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        <span>{item.rating}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex-1 flex flex-col justify-between w-full">
                  <div>
                    <h4
                      className="font-bold text-white text-xs sm:text-sm line-clamp-1 group-hover/card:text-purple-300 transition-colors"
                      title={item.title}
                    >
                      {item.title}
                    </h4>
                    {item.year && (
                      <div className="flex items-center text-[11px] text-gray-400 mt-1 tabular-nums">
                        <span>{item.year}</span>
                      </div>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
