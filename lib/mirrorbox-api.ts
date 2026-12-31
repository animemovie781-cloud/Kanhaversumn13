import {
  parseAnimeId,
  sanitizeUrl,
  scoreTitleMatch,
  deduplicateTitleKey,
  buildDirectEpisodeUrl,
  findPreferredServerIndex,
  normalizeServerKey,
  isDirectStreamUrl,
  getStreamFormatBadge,
  type StreamItem,
  type DownloadItem,
  type ParsedAnimeId,
} from './mirrorbox-utils';

const ANIME_CACHE_KEY = 'toonstream_anime_cache_v1';
const TMDB_CACHE_KEY = 'toonstream_tmdb_cache_v1';
const ANIFETCH_HOME_CACHE_KEY = 'toonstream_anifetch_home_cache_v5';
const ANIFETCH_MEDIA_CACHE_KEY = 'toonstream_anifetch_media_cache_v4';
const ANIFETCH_KNOWN_LINKS_KEY = 'toonstream_anifetch_known_links_v3';
const ANIFETCH_LAST_CALL_KEY = 'toonstream_anifetch_last_call_ts';
const SELECTED_SERVER_KEY = 'toonstream_selected_server';

const ANILIST_GRAPHQL_URL = 'https://graphql.anilist.co';
const TMDB_API_KEY = '371c10909d11f866a3a1786e3a43cd8e';
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_THUMB = 'https://image.tmdb.org/t/p/w92';
const TMDB_POSTER = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP = 'https://image.tmdb.org/t/p/w1280';
const ANIFETCH_BASE_URL = 'https://anifetch.code9x-rs.workers.dev';

export interface TmdbMediaDetails {
  id: string | number;
  title: string;
  originalTitle: string;
  tagline: string;
  backdropUrl: string;
  posterUrl: string;
  posterThumbUrl: string;
  overview: string;
  release_date: string;
  vote_average: number;
  vote_count: number;
  genres: string[];
  runtime?: number;
  number_of_seasons?: number;
  number_of_episodes?: number;
  trailerKey: string | null;
  trailerUrl: string | null;
  isAnime?: boolean;
  anilistId?: number;
  malId?: number;
}

export interface AnifetchMetadata {
  title?: string;
  backdrop?: string;
  poster?: string;
  synopsis?: string;
  rating?: string;
  genres?: string[];
  release_year?: string;
  quality?: string;
}

export interface ResolvedMediaResult {
  title: string;
  episodeTitle?: string;
  tmdbMeta: TmdbMediaDetails | null;
  anifetchMeta?: AnifetchMetadata;
  streams: StreamItem[];
  downloads: DownloadItem[];
}

export interface SearchResultItem {
  id: string | number;
  title: string;
  original_title: string;
  media_type: 'movie' | 'tv';
  release_date: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview?: string;
  vote_average?: number;
}

export interface RecentContentRawItem {
  title: string;
  link: string;
  image?: string | null;
  type?: string;
  season_tag?: string | null;
  episode_tag?: string | null;
  rating?: string | null;
  source?: string;
}

// Curated fallback items in case upstream worker is slow or rate-limited
const FALLBACK_RECENT_ITEMS: RecentContentRawItem[] = [
  {
    title: 'Demon Slayer: Kimetsu no Yaiba Infinity Castle',
    link: 'https://animesalt.cx/movies/demon-slayer-kimetsu-no-yaiba-infinity-castle/',
    image: 'https://image.tmdb.org/t/p/w500/aFRDH3P7TX61FVGpaLhKr6QiOC1.jpg',
    type: 'movie',
    rating: '8.6',
    source: 'AnimeSalt',
  },
  {
    title: 'Solo Leveling',
    link: 'https://animesalt.cx/series/solo-leveling/',
    image: 'https://image.tmdb.org/t/p/w500/rsOApVLbIQEcNkqSlOxNPyg3FyI.jpg',
    type: 'series',
    season_tag: 'S1',
    episode_tag: 'EP1',
    rating: '8.7',
    source: 'AnimeSalt',
  },
  {
    title: 'Jujutsu Kaisen 0',
    link: 'https://toonstream.us/movies/jujutsu-kaisen-0/',
    image: 'https://image.tmdb.org/t/p/w500/3pTwMUEavTzVOh6yLN0aEwR7uSy.jpg',
    type: 'movie',
    rating: '8.4',
    source: 'ToonStream',
  },
  {
    title: 'Attack on Titan',
    link: 'https://animesalt.cx/series/attack-on-titan/',
    image: 'https://image.tmdb.org/t/p/w500/hTP1DtLGFamjfu8WqjnuQdP1n4i.jpg',
    type: 'series',
    season_tag: 'S1',
    episode_tag: 'EP1',
    rating: '8.9',
    source: 'AnimeSalt',
  },
  {
    title: 'Dan Da Dan',
    link: 'https://animesalt.cx/series/dan-da-dan/',
    image: 'https://image.tmdb.org/t/p/w500/6qfZAOEUFIrbUH3JvePclx1nXzz.jpg',
    type: 'series',
    season_tag: 'S1',
    episode_tag: 'EP1',
    rating: '8.6',
    source: 'ToonStream',
  },
  {
    title: 'One Piece Film: Red',
    link: 'https://toonstream.us/movies/one-piece-film-red/',
    image: 'https://image.tmdb.org/t/p/w500/ogDXuVkO92GcETZfSofXXemw7gb.jpg',
    type: 'movie',
    rating: '7.8',
    source: 'ToonStream',
  },
  {
    title: 'Chainsaw Man',
    link: 'https://animesalt.cx/series/chainsaw-man/',
    image: 'https://image.tmdb.org/t/p/w500/npdB6eFzizki0WaZ1OvKcJrWe97.jpg',
    type: 'series',
    season_tag: 'S1',
    episode_tag: 'EP1',
    rating: '8.5',
    source: 'AnimeSalt',
  },
  {
    title: 'Suzume',
    link: 'https://toonstream.us/movies/suzume/',
    image: 'https://image.tmdb.org/t/p/w500/vIeu8WysZrTSFb2uhPViKjX9EcC.jpg',
    type: 'movie',
    rating: '8.0',
    source: 'ToonStream',
  },
];

// Caches
const animeCache = new Map<string, any>();
const animeInflight = new Map<string, Promise<any>>();
const tmdbMovieCache = new Map<string, TmdbMediaDetails>();
const tmdbTvCache = new Map<string, TmdbMediaDetails>();
const tmdbSearchCache = new Map<string, SearchResultItem[]>();
const tmdbInflight = new Map<string, Promise<any>>();

const anifetchSearchCache = new Map<string, any[]>();
const anifetchEpisodesCache = new Map<string, any>();
const anifetchStreamsCache = new Map<string, any>();
const anifetchResolvedCache = new Map<string, {ts: number; data: ResolvedMediaResult}>();
const knownLinksMap = new Map<string, any>();
const anifetchInflight = new Map<string, Promise<any>>();

let homeFeedCache: {timestamp: number; sections: any[]; totalSections: number} | null = null;

function initCachesFromStorage() {
  if (typeof window === 'undefined') return;
  try {
    const rawAnime = localStorage.getItem(ANIME_CACHE_KEY);
    if (rawAnime) {
      const parsed = JSON.parse(rawAnime);
      if (parsed && Date.now() - (parsed.ts || 0) <= 7200000 && parsed.items) {
        for (const [k, v] of Object.entries(parsed.items)) {
          animeCache.set(k, v);
        }
      }
    }
  } catch {}

  try {
    const rawTmdb = localStorage.getItem(TMDB_CACHE_KEY);
    if (rawTmdb) {
      const parsed = JSON.parse(rawTmdb);
      if (parsed && Date.now() - (parsed.ts || 0) <= 3600000) {
        if (parsed.movies) {
          for (const [k, v] of Object.entries(parsed.movies)) {
            tmdbMovieCache.set(k, v as TmdbMediaDetails);
          }
        }
        if (parsed.tv) {
          for (const [k, v] of Object.entries(parsed.tv)) {
            tmdbTvCache.set(k, v as TmdbMediaDetails);
          }
        }
        if (parsed.search) {
          for (const [k, v] of Object.entries(parsed.search)) {
            tmdbSearchCache.set(k, v as SearchResultItem[]);
          }
        }
      }
    }
  } catch {}

  try {
    const rawMedia = localStorage.getItem(ANIFETCH_MEDIA_CACHE_KEY);
    if (rawMedia) {
      const parsed = JSON.parse(rawMedia);
      const now = Date.now();
      if (parsed && now - (parsed.ts || 0) < 1800000) {
        if (parsed.streams) {
          for (const [k, v] of Object.entries(parsed.streams)) {
            anifetchStreamsCache.set(k, v);
          }
        }
        if (parsed.search) {
          for (const [k, v] of Object.entries(parsed.search)) {
            anifetchSearchCache.set(k, v as any[]);
          }
        }
        if (parsed.resolved) {
          for (const [k, v] of Object.entries(parsed.resolved)) {
            const item = v as {ts: number; data: ResolvedMediaResult};
            if (now - item.ts < 1800000) {
              anifetchResolvedCache.set(k, item);
            }
          }
        }
      }
    }
  } catch {}

  try {
    const rawKnown = localStorage.getItem(ANIFETCH_KNOWN_LINKS_KEY);
    if (rawKnown) {
      const parsed = JSON.parse(rawKnown);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          knownLinksMap.set(k, v);
        }
      }
    }
  } catch {}
}

initCachesFromStorage();

let animePersistTimer: number | null = null;
function persistAnimeCache() {
  if (typeof window === 'undefined' || animePersistTimer !== null) return;
  animePersistTimer = window.setTimeout(() => {
    animePersistTimer = null;
    try {
      const items: Record<string, any> = {};
      Array.from(animeCache.entries())
        .slice(-60)
        .forEach(([k, v]) => {
          items[k] = v;
        });
      localStorage.setItem(
        ANIME_CACHE_KEY,
        JSON.stringify({ts: Date.now(), items})
      );
    } catch {}
  }, 300);
}

let tmdbPersistTimer: number | null = null;
function persistTmdbCache() {
  if (typeof window === 'undefined' || tmdbPersistTimer !== null) return;
  tmdbPersistTimer = window.setTimeout(() => {
    tmdbPersistTimer = null;
    try {
      const movies: Record<string, any> = {};
      const tv: Record<string, any> = {};
      const search: Record<string, any> = {};
      Array.from(tmdbMovieCache.entries())
        .slice(-60)
        .forEach(([k, v]) => (movies[k] = v));
      Array.from(tmdbTvCache.entries())
        .slice(-60)
        .forEach(([k, v]) => (tv[k] = v));
      Array.from(tmdbSearchCache.entries())
        .slice(-60)
        .forEach(([k, v]) => (search[k] = v));
      localStorage.setItem(
        TMDB_CACHE_KEY,
        JSON.stringify({ts: Date.now(), movies, tv, search})
      );
    } catch {}
  }, 300);
}

let anifetchPersistTimer: number | null = null;
function persistAnifetchCache() {
  if (typeof window === 'undefined' || anifetchPersistTimer !== null) return;
  anifetchPersistTimer = window.setTimeout(() => {
    anifetchPersistTimer = null;
    try {
      const streams: Record<string, any> = {};
      const search: Record<string, any> = {};
      const resolved: Record<string, any> = {};
      Array.from(anifetchStreamsCache.entries())
        .slice(-40)
        .forEach(([k, v]) => (streams[k] = v));
      Array.from(anifetchSearchCache.entries())
        .slice(-40)
        .forEach(([k, v]) => (search[k] = v));
      Array.from(anifetchResolvedCache.entries())
        .slice(-40)
        .forEach(([k, v]) => (resolved[k] = v));
      localStorage.setItem(
        ANIFETCH_MEDIA_CACHE_KEY,
        JSON.stringify({ts: Date.now(), streams, search, resolved})
      );
    } catch {}
  }, 250);
}

const ANILIST_QUERY = `
query ($id: Int, $idMal: Int) {
  Media(id: $id, idMal: $idMal, type: ANIME) {
    id
    idMal
    title {
      romaji
      english
      native
    }
    synonyms
    format
    episodes
    duration
    status
    startDate {
      year
      month
      day
    }
    description(asHtml: false)
    coverImage {
      extraLarge
      large
      medium
    }
    bannerImage
    genres
    averageScore
  }
}
`;

export const anilistService = {
  async fetchAnimeDetails(parsed: ParsedAnimeId) {
    const key = `${parsed.source}:${parsed.id}`;
    if (animeCache.has(key)) return animeCache.get(key);
    if (animeInflight.has(key)) return animeInflight.get(key);

    const promise = (async () => {
      try {
        const variables: Record<string, number> = {};
        if (parsed.source === 'anilist') {
          variables.id = parsed.id;
        } else {
          variables.idMal = parsed.id;
        }
        const res = await fetch(ANILIST_GRAPHQL_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({query: ANILIST_QUERY, variables}),
        });
        if (!res.ok) return null;
        const json = await res.json();
        const media = json?.data?.Media;
        if (!media) return null;

        const english = media.title?.english?.trim() || '';
        const romaji = media.title?.romaji?.trim() || '';
        const native = media.title?.native?.trim() || '';
        const title = english || romaji || native || `Anime ${media.id}`;
        const synonyms: string[] = Array.isArray(media.synonyms)
          ? media.synonyms
          : [];
        const allSet = new Set<string>();
        if (english) allSet.add(english);
        if (romaji) allSet.add(romaji);
        synonyms.forEach((syn) => {
          const s = syn.trim();
          if (s && s.length > 2) allSet.add(s);
        });

        const isMovie = media.format === 'MOVIE';
        const posterUrl =
          media.coverImage?.extraLarge ||
          media.coverImage?.large ||
          media.coverImage?.medium ||
          '';
        const posterThumbUrl = media.coverImage?.medium || posterUrl;
        const backdropUrl = media.bannerImage || posterUrl;
        const overview = (media.description || '')
          .replace(/<[^>]*>/g, '')
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, '&')
          .replace(/&#039;/g, "'")
          .trim();

        const details = {
          id: media.id,
          idMal: media.idMal,
          title,
          englishTitle: english || undefined,
          romajiTitle: romaji || undefined,
          nativeTitle: native || undefined,
          synonyms,
          allTitles: Array.from(allSet),
          format: media.format || (isMovie ? 'MOVIE' : 'TV'),
          isMovie,
          episodes: media.episodes || undefined,
          posterUrl,
          posterThumbUrl,
          backdropUrl,
          overview,
          releaseYear: media.startDate?.year
            ? String(media.startDate.year)
            : undefined,
          voteAverage:
            typeof media.averageScore === 'number'
              ? Math.round(media.averageScore) / 10
              : 0,
          genres: Array.isArray(media.genres) ? media.genres : [],
        };

        animeCache.set(key, details);
        if (details.id) animeCache.set(`anilist:${details.id}`, details);
        if (details.idMal) animeCache.set(`mal:${details.idMal}`, details);
        persistAnimeCache();
        return details;
      } catch {
        return null;
      } finally {
        animeInflight.delete(key);
      }
    })();

    animeInflight.set(key, promise);
    return promise;
  },

  toTmdbCompatible(anime: any): TmdbMediaDetails {
    return {
      id: `al-${anime.id}`,
      title: anime.title,
      originalTitle: anime.romajiTitle || anime.nativeTitle || '',
      tagline: anime.nativeTitle || '',
      backdropUrl: anime.backdropUrl,
      posterUrl: anime.posterUrl,
      posterThumbUrl: anime.posterThumbUrl,
      overview: anime.overview,
      release_date: anime.releaseYear ? `${anime.releaseYear}-01-01` : '',
      vote_average: anime.voteAverage,
      vote_count: 0,
      genres: anime.genres,
      runtime: 0,
      number_of_seasons: 1,
      number_of_episodes: anime.episodes || 1,
      trailerKey: null,
      trailerUrl: null,
      isAnime: true,
      anilistId: anime.id,
      malId: anime.idMal,
    };
  },
};

async function fetchJsonDedup(url: string): Promise<any> {
  if (tmdbInflight.has(url)) return tmdbInflight.get(url);
  const promise = (async () => {
    try {
      const res = await fetch(url);
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    } finally {
      tmdbInflight.delete(url);
    }
  })();
  tmdbInflight.set(url, promise);
  return promise;
}

export const tmdbService = {
  async searchMulti(query: string): Promise<SearchResultItem[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const lower = trimmed.toLowerCase();
    if (tmdbSearchCache.has(lower)) return tmdbSearchCache.get(lower)!;

    if (/^tt\d+/i.test(trimmed)) {
      const found = await fetchJsonDedup(
        `${TMDB_BASE_URL}/find/${trimmed}?api_key=${TMDB_API_KEY}&external_source=imdb_id`
      );
      if (found) {
        const combined = [
          ...(found.movie_results || []).map((m: any) => ({
            ...m,
            media_type: 'movie' as const,
          })),
          ...(found.tv_results || []).map((t: any) => ({
            ...t,
            media_type: 'tv' as const,
          })),
        ];
        if (combined.length > 0) {
          const mapped: SearchResultItem[] = combined.map((r: any) => ({
            id: r.id,
            title: r.title || r.name || 'Unknown',
            original_title: r.original_title || r.original_name || '',
            media_type: r.media_type,
            release_date: r.release_date || r.first_air_date || '',
            poster_path: r.poster_path ? `${TMDB_POSTER}${r.poster_path}` : null,
            backdrop_path: r.backdrop_path
              ? `${TMDB_BACKDROP}${r.backdrop_path}`
              : null,
            overview: r.overview,
            vote_average:
              typeof r.vote_average === 'number' ? r.vote_average : undefined,
          }));
          tmdbSearchCache.set(lower, mapped);
          persistTmdbCache();
          return mapped;
        }
      }
    }

    const res = await fetchJsonDedup(
      `${TMDB_BASE_URL}/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(trimmed)}`
    );
    if (!res?.results) return [];
    const results: SearchResultItem[] = res.results
      .filter((r: any) => r.media_type === 'movie' || r.media_type === 'tv')
      .map((r: any) => ({
        id: r.id,
        title: r.title || r.name || 'Unknown',
        original_title: r.original_title || r.original_name || '',
        media_type: r.media_type,
        release_date: r.release_date || r.first_air_date || '',
        poster_path: r.poster_path ? `${TMDB_POSTER}${r.poster_path}` : null,
        backdrop_path: r.backdrop_path
          ? `${TMDB_BACKDROP}${r.backdrop_path}`
          : null,
        overview: r.overview,
        vote_average:
          typeof r.vote_average === 'number' ? r.vote_average : undefined,
      }));
    if (results.length > 0) {
      tmdbSearchCache.set(lower, results);
      persistTmdbCache();
    }
    return results;
  },

  async searchTV(query: string): Promise<SearchResultItem[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    if (/^tt\d+/i.test(trimmed)) {
      const tvResults =
        (
          await fetchJsonDedup(
            `${TMDB_BASE_URL}/find/${trimmed}?api_key=${TMDB_API_KEY}&external_source=imdb_id`
          )
        )?.tv_results || [];
      if (tvResults.length > 0) {
        return tvResults.map((r: any) => ({
          id: r.id,
          title: r.name || 'Unknown',
          original_title: r.original_name || '',
          media_type: 'tv' as const,
          release_date: r.first_air_date || '',
          poster_path: r.poster_path ? `${TMDB_POSTER}${r.poster_path}` : null,
          backdrop_path: r.backdrop_path
            ? `${TMDB_BACKDROP}${r.backdrop_path}`
            : null,
          overview: r.overview,
          vote_average:
            typeof r.vote_average === 'number' ? r.vote_average : undefined,
        }));
      }
    }
    const res = await fetchJsonDedup(
      `${TMDB_BASE_URL}/search/tv?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(trimmed)}`
    );
    if (!res?.results) return [];
    return res.results.map((r: any) => ({
      id: r.id,
      title: r.name || 'Unknown',
      original_title: r.original_name || '',
      media_type: 'tv' as const,
      release_date: r.first_air_date || '',
      poster_path: r.poster_path ? `${TMDB_POSTER}${r.poster_path}` : null,
      backdrop_path: r.backdrop_path
        ? `${TMDB_BACKDROP}${r.backdrop_path}`
        : null,
      overview: r.overview,
      vote_average:
        typeof r.vote_average === 'number' ? r.vote_average : undefined,
    }));
  },

  async findByImdbId(imdbId: string) {
    const trimmed = imdbId.trim();
    if (!trimmed) return null;
    const res = await fetchJsonDedup(
      `${TMDB_BASE_URL}/find/${trimmed}?api_key=${TMDB_API_KEY}&external_source=imdb_id`
    );
    if (!res) return null;
    if (res.movie_results && res.movie_results.length > 0) {
      return {
        tmdbId: String(res.movie_results[0].id),
        mediaType: 'movie' as const,
        title: res.movie_results[0].title,
      };
    }
    if (res.tv_results && res.tv_results.length > 0) {
      return {
        tmdbId: String(res.tv_results[0].id),
        mediaType: 'tv' as const,
        title: res.tv_results[0].name,
      };
    }
    return null;
  },

  async resolveToTmdbId(
    idOrSlug: string,
    preferredType: 'movie' | 'tv' = 'movie'
  ): Promise<string> {
    const trimmed = idOrSlug.trim();
    if (!trimmed) return '';
    if (/^\d+$/.test(trimmed)) return trimmed;
    if (/^tt\d+/i.test(trimmed)) {
      const found = await this.findByImdbId(trimmed);
      if (found?.tmdbId) return found.tmdbId;
    }
    const cleanQuery = trimmed.replace(/[-_]+/g, ' ').trim();
    if (
      cleanQuery &&
      !cleanQuery.startsWith('http') &&
      cleanQuery.toLowerCase() !== 'stream'
    ) {
      const multi = await this.searchMulti(cleanQuery);
      const match =
        multi.find((item) => item.media_type === preferredType) || multi[0];
      if (match) return String(match.id);
    }
    return trimmed;
  },

  async getMovieDetails(idOrQuery: string | number): Promise<TmdbMediaDetails | null> {
    try {
      const raw = String(idOrQuery).trim();
      if (!raw || raw.toLowerCase() === 'stream') return null;

      const parsedAnime = parseAnimeId(raw);
      if (parsedAnime) {
        const anime = await anilistService.fetchAnimeDetails(parsedAnime);
        if (anime) {
          const searchTitle = anime.englishTitle || anime.title;
          const tmdbMatch = (await this.searchMulti(searchTitle)).find(
            (item) => item.media_type === 'movie'
          );
          if (tmdbMatch) {
            const details = await this.getMovieDetails(tmdbMatch.id);
            if (details) {
              return {
                ...details,
                title: anime.title || details.title,
                originalTitle: anime.romajiTitle || details.originalTitle,
                posterUrl: details.posterUrl || anime.posterUrl,
                backdropUrl: details.backdropUrl || anime.backdropUrl,
                overview: details.overview || anime.overview,
                vote_average: details.vote_average || anime.voteAverage,
                isAnime: true,
                anilistId: anime.id,
                malId: anime.idMal,
              };
            }
          }
          return anilistService.toTmdbCompatible(anime);
        }
      }

      let tmdbId = raw;
      if (/^tt\d+/i.test(raw)) {
        const found = await this.findByImdbId(raw);
        if (found) tmdbId = found.tmdbId;
      } else if (!/^\d+$/.test(raw)) {
        tmdbId = await this.resolveToTmdbId(raw, 'movie');
      }

      if (!/^\d+$/.test(tmdbId)) return null;
      if (tmdbMovieCache.has(tmdbId)) return tmdbMovieCache.get(tmdbId)!;

      const data = await fetchJsonDedup(
        `${TMDB_BASE_URL}/movie/${tmdbId}?api_key=${TMDB_API_KEY}&language=en-US&append_to_response=videos`
      );
      if (!data) return null;

      const videos: any[] = data.videos?.results || [];
      const trailer =
        videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
        videos.find((v) => v.site === 'YouTube' && v.type === 'Teaser') ||
        videos.find((v) => v.site === 'YouTube');

      const details: TmdbMediaDetails = {
        id: data.id,
        title: data.title || 'Stream',
        originalTitle: data.original_title || '',
        tagline: data.tagline || '',
        backdropUrl: data.backdrop_path
          ? `${TMDB_BACKDROP}${data.backdrop_path}`
          : '',
        posterUrl: data.poster_path ? `${TMDB_POSTER}${data.poster_path}` : '',
        posterThumbUrl: data.poster_path
          ? `${TMDB_THUMB}${data.poster_path}`
          : '',
        overview: data.overview || '',
        release_date: data.release_date || '',
        vote_average:
          typeof data.vote_average === 'number' ? data.vote_average : 0,
        vote_count: data.vote_count || 0,
        genres: Array.isArray(data.genres)
          ? data.genres.map((g: any) => g.name)
          : [],
        runtime: data.runtime || 0,
        trailerKey: trailer?.key || null,
        trailerUrl: trailer?.key
          ? `https://www.youtube.com/watch?v=${trailer.key}`
          : null,
      };

      tmdbMovieCache.set(tmdbId, details);
      persistTmdbCache();
      return details;
    } catch {
      return null;
    }
  },

  async getTVDetails(idOrQuery: string | number): Promise<TmdbMediaDetails | null> {
    try {
      const raw = String(idOrQuery).trim();
      if (!raw || raw.toLowerCase() === 'stream') return null;

      const parsedAnime = parseAnimeId(raw);
      if (parsedAnime) {
        const anime = await anilistService.fetchAnimeDetails(parsedAnime);
        if (anime) {
          const searchTitle = anime.englishTitle || anime.title;
          const tmdbMatch = (await this.searchTV(searchTitle))[0];
          if (tmdbMatch) {
            const details = await this.getTVDetails(tmdbMatch.id);
            if (details) {
              return {
                ...details,
                title: anime.title || details.title,
                originalTitle: anime.romajiTitle || details.originalTitle,
                posterUrl: details.posterUrl || anime.posterUrl,
                backdropUrl: details.backdropUrl || anime.backdropUrl,
                overview: details.overview || anime.overview,
                number_of_episodes:
                  anime.episodes || details.number_of_episodes,
                vote_average: details.vote_average || anime.voteAverage,
                isAnime: true,
                anilistId: anime.id,
                malId: anime.idMal,
              };
            }
          }
          return anilistService.toTmdbCompatible(anime);
        }
      }

      let tmdbId = raw;
      if (/^tt\d+/i.test(raw)) {
        const found = await this.findByImdbId(raw);
        if (found) tmdbId = found.tmdbId;
      } else if (!/^\d+$/.test(raw)) {
        tmdbId = await this.resolveToTmdbId(raw, 'tv');
      }

      if (!/^\d+$/.test(tmdbId)) return null;
      if (tmdbTvCache.has(tmdbId)) return tmdbTvCache.get(tmdbId)!;

      const data = await fetchJsonDedup(
        `${TMDB_BASE_URL}/tv/${tmdbId}?api_key=${TMDB_API_KEY}&language=en-US&append_to_response=videos`
      );
      if (!data) return null;

      const videos: any[] = data.videos?.results || [];
      const trailer =
        videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
        videos.find((v) => v.site === 'YouTube' && v.type === 'Teaser') ||
        videos.find((v) => v.site === 'YouTube');

      const details: TmdbMediaDetails = {
        id: data.id,
        title: data.name || 'Stream Episode',
        originalTitle: data.original_name || '',
        tagline: data.tagline || '',
        backdropUrl: data.backdrop_path
          ? `${TMDB_BACKDROP}${data.backdrop_path}`
          : '',
        posterUrl: data.poster_path ? `${TMDB_POSTER}${data.poster_path}` : '',
        posterThumbUrl: data.poster_path
          ? `${TMDB_THUMB}${data.poster_path}`
          : '',
        overview: data.overview || '',
        release_date: data.first_air_date || '',
        vote_average:
          typeof data.vote_average === 'number' ? data.vote_average : 0,
        vote_count: data.vote_count || 0,
        genres: Array.isArray(data.genres)
          ? data.genres.map((g: any) => g.name)
          : [],
        number_of_seasons: data.number_of_seasons || 1,
        number_of_episodes: data.number_of_episodes || 1,
        trailerKey: trailer?.key || null,
        trailerUrl: trailer?.key
          ? `https://www.youtube.com/watch?v=${trailer.key}`
          : null,
      };

      tmdbTvCache.set(tmdbId, details);
      persistTmdbCache();
      return details;
    } catch {
      return null;
    }
  },
};

// Priority Queue for AniFetch worker requests
const requestQueue: Array<{
  priority: number;
  run: () => Promise<any>;
  resolve: (val: any) => void;
  reject: (err: any) => void;
}> = [];
let activeRequests = 0;
const MIN_DELAY_MS = 180;

async function throttleRequest(priority: number) {
  if (typeof window === 'undefined') return;
  try {
    const lastTs = Number(localStorage.getItem(ANIFETCH_LAST_CALL_KEY) || '0');
    const elapsed = Date.now() - lastTs;
    const targetWait = priority < 5 ? 320 : MIN_DELAY_MS;
    if (elapsed >= 0 && elapsed < targetWait) {
      await new Promise((r) => setTimeout(r, targetWait - elapsed));
    }
    localStorage.setItem(ANIFETCH_LAST_CALL_KEY, String(Date.now()));
  } catch {}
}

function processQueue() {
  if (activeRequests >= 2 || requestQueue.length === 0) return;
  requestQueue.sort((a, b) => b.priority - a.priority);
  const next = requestQueue.shift()!;
  activeRequests++;
  (async () => {
    try {
      await throttleRequest(next.priority);
      const res = await next.run();
      next.resolve(res);
    } catch (err) {
      next.reject(err);
    } finally {
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem(ANIFETCH_LAST_CALL_KEY, String(Date.now()));
        }
      } catch {}
      setTimeout(() => {
        activeRequests--;
        processQueue();
      }, MIN_DELAY_MS);
    }
  })();
}

function enqueueRequest<T>(run: () => Promise<T>, priority = 10): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    requestQueue.push({priority, run, resolve, reject});
    processQueue();
  });
}

async function fetchAnifetchJson(
  url: string,
  retries = 3,
  priority = 10,
  timeoutMs = 18000
): Promise<any> {
  if (anifetchInflight.has(url)) return anifetchInflight.get(url);
  const promise = enqueueRequest(async () => {
    for (let attempt = 1; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {signal: controller.signal});
        clearTimeout(timer);
        if (res.ok) return await res.json();
        if (
          res.status !== 503 &&
          res.status !== 502 &&
          res.status !== 504 &&
          res.status !== 429
        ) {
          return null;
        }
      } catch {
        clearTimeout(timer);
      }
      if (attempt < retries) {
        const delay = 300 * attempt + Math.floor(Math.random() * 100);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
    return null;
  }, priority);

  anifetchInflight.set(url, promise);
  try {
    return await promise;
  } finally {
    anifetchInflight.delete(url);
  }
}

function getSourceEndpointPrefix(sourceOrUrl?: string): string {
  const s = (sourceOrUrl || '').toLowerCase();
  return s.includes('toonstream') || s.includes('toon')
    ? '/api/toonstream'
    : '/api/animesalt';
}

function getSourceLabel(sourceOrUrl?: string): string {
  const s = (sourceOrUrl || '').toLowerCase();
  if (s.includes('desidub')) return 'DesiDubAnime';
  return s.includes('toonstream') || s.includes('toon')
    ? 'ToonStream'
    : 'AnimeSalt';
}

export const anifetchService = {
  registerKnownLink(key: string, info: any) {
    if (!key || !info?.link) return;
    knownLinksMap.set(String(key), info);
    if (typeof window === 'undefined') return;
    try {
      const obj: Record<string, any> = {};
      Array.from(knownLinksMap.entries())
        .slice(-50)
        .forEach(([k, v]) => (obj[k] = v));
      localStorage.setItem(ANIFETCH_KNOWN_LINKS_KEY, JSON.stringify(obj));
    } catch {}
  },

  async getHomeFeed(forceRefresh = false) {
    if (
      !forceRefresh &&
      homeFeedCache &&
      Date.now() - homeFeedCache.timestamp < 600000
    ) {
      return {
        sections: homeFeedCache.sections,
        totalSections: homeFeedCache.totalSections,
      };
    }

    let cachedStorage: any = null;
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(ANIFETCH_HOME_CACHE_KEY);
        if (raw) {
          cachedStorage = JSON.parse(raw);
          if (
            !forceRefresh &&
            cachedStorage &&
            Date.now() - cachedStorage.timestamp < 600000
          ) {
            homeFeedCache = cachedStorage;
            return {
              sections: cachedStorage.sections,
              totalSections: cachedStorage.totalSections,
            };
          }
        }
      } catch {}
    }

    const sections: any[] = [];
    const data = await fetchAnifetchJson(
      `${ANIFETCH_BASE_URL}/api/home`,
      2,
      2,
      12000
    ).catch(() => null);

    if (data && Array.isArray(data.sections) && data.sections.length > 0) {
      for (const sec of data.sections) {
        const items = (sec.items || []).map((item: any) => ({
          ...item,
          link: sanitizeUrl(item.link),
          source: sec.source || item.source || 'AniFetch',
        }));
        if (items.length > 0) {
          sections.push({
            id: sec.id || `feed_${sections.length}`,
            title: sec.title || 'Recent Releases',
            source: sec.source || 'AniFetch',
            count: items.length,
            items,
          });
        }
      }
    } else {
      const [asRes, tsRes] = await Promise.allSettled([
        fetchAnifetchJson(`${ANIFETCH_BASE_URL}/api/animesalt/home`, 2, 2, 10000),
        fetchAnifetchJson(
          `${ANIFETCH_BASE_URL}/api/toonstream/home`,
          2,
          2,
          10000
        ),
      ]);
      if (
        asRes.status === 'fulfilled' &&
        asRes.value &&
        Array.isArray(asRes.value.sections)
      ) {
        for (const sec of asRes.value.sections) {
          const items = (sec.items || []).map((item: any) => ({
            ...item,
            link: sanitizeUrl(item.link),
            source: 'AnimeSalt',
          }));
          if (items.length > 0) {
            sections.push({
              id: sec.id || `as_${sections.length}`,
              title: sec.title || 'Recent Releases',
              source: 'AnimeSalt',
              count: items.length,
              items,
            });
          }
        }
      }
      if (
        tsRes.status === 'fulfilled' &&
        tsRes.value &&
        Array.isArray(tsRes.value.sections)
      ) {
        for (const sec of tsRes.value.sections) {
          const items = (sec.items || []).map((item: any) => ({
            ...item,
            link: sanitizeUrl(item.link),
            source: 'ToonStream',
          }));
          if (items.length > 0) {
            sections.push({
              id: sec.id || `ts_${sections.length}`,
              title: sec.title || 'Recent Releases',
              source: 'ToonStream',
              count: items.length,
              items,
            });
          }
        }
      }
    }

    if (sections.length === 0 && cachedStorage) {
      return {
        sections: cachedStorage.sections,
        totalSections: cachedStorage.totalSections,
      };
    }

    if (sections.length > 0) {
      homeFeedCache = {
        timestamp: Date.now(),
        sections,
        totalSections: sections.length,
      };
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem(
            ANIFETCH_HOME_CACHE_KEY,
            JSON.stringify(homeFeedCache)
          );
        }
      } catch {}
    }

    return {sections, totalSections: sections.length};
  },

  async getRecentAddedContent() {
    try {
      const [{sections}, desidubRes] = await Promise.all([
        this.getHomeFeed(),
        fetchAnifetchJson('/api/desidub?action=home', 1, 1, 8000).catch(
          () => null
        ),
      ]);
      const findSection = (titleFragment: string, sourceFragment: string) => {
        const tf = titleFragment.toLowerCase();
        const sf = sourceFragment.toLowerCase();
        return sections.find((sec: any) => {
          const t = (sec.title || '').toLowerCase();
          const s = (sec.source || '').toLowerCase();
          return t.includes(tf) && (s.includes(sf) || t.includes(sf));
        });
      };

      const seen = new Set<string>();
      const pickItems = (
        sec: any,
        limit: number,
        type: 'series' | 'movie',
        source: string
      ): RecentContentRawItem[] => {
        const picked: RecentContentRawItem[] = [];
        for (const item of sec?.items || []) {
          if (!item.title || !item.link) continue;
          const lowerLink = item.link.toLowerCase();
          if (lowerLink.includes('anikoto') || lowerLink.includes('koto')) {
            continue;
          }
          const key = deduplicateTitleKey(item.title);
          if (!key || seen.has(key)) continue;
          seen.add(key);
          picked.push({...item, type, source});
          if (picked.length >= limit) break;
        }
        return picked;
      };

      const tsSeries = pickItems(
        findSection('fresh anime series', 'toon'),
        3,
        'series',
        'ToonStream'
      );
      const tsMovies = pickItems(
        findSection('anime movies', 'toon'),
        3,
        'movie',
        'ToonStream'
      );
      const asSeries = pickItems(
        findSection('fresh drops', 'salt'),
        3,
        'series',
        'AnimeSalt'
      );
      const asMovies = pickItems(
        findSection('latest anime movies', 'salt'),
        3,
        'movie',
        'AnimeSalt'
      );

      const ddSeries: RecentContentRawItem[] = [];
      const ddMovies: RecentContentRawItem[] = [];
      const ddHomeList = Array.isArray(desidubRes?.items)
        ? desidubRes.items
        : Array.isArray(desidubRes?.results)
          ? desidubRes.results
          : [];
      if (ddHomeList.length > 0) {
        for (const item of ddHomeList) {
          if (!item.title || !item.link) continue;
          const key = deduplicateTitleKey(item.title);
          if (!key || seen.has(key)) continue;
          seen.add(key);
          const itemType: 'series' | 'movie' =
            item.type === 'movie' ? 'movie' : 'series';
          const formatted: RecentContentRawItem = {
            title: item.title,
            image: item.image,
            link: item.link,
            type: itemType,
            source: 'DesiDubAnime',
          };
          if (itemType === 'movie' && ddMovies.length < 2) {
            ddMovies.push(formatted);
          } else if (itemType === 'series' && ddSeries.length < 3) {
            ddSeries.push(formatted);
          }
          if (ddSeries.length >= 3 && ddMovies.length >= 2) break;
        }
      }

      const combined = [
        ...tsSeries,
        ...tsMovies,
        ...asSeries,
        ...asMovies,
        ...ddSeries,
        ...ddMovies,
      ];
      if (combined.length > 0) {
        return {
          items: combined,
          movies: [...tsMovies, ...asMovies, ...ddMovies],
          series: [...tsSeries, ...asSeries, ...ddSeries],
        };
      }
    } catch {}

    return {
      items: FALLBACK_RECENT_ITEMS,
      movies: FALLBACK_RECENT_ITEMS.filter((i) => i.type === 'movie'),
      series: FALLBACK_RECENT_ITEMS.filter((i) => i.type === 'series'),
    };
  },

  async searchSource(query: string, source: 'AnimeSalt' | 'ToonStream') {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const cacheKey = `${source}:${trimmed.toLowerCase()}`;
    if (anifetchSearchCache.has(cacheKey)) {
      return anifetchSearchCache.get(cacheKey)!;
    }

    const prefix =
      source === 'ToonStream' ? '/api/toonstream' : '/api/animesalt';
    try {
      const data = await fetchAnifetchJson(
        `${ANIFETCH_BASE_URL}${prefix}/search?q=${encodeURIComponent(trimmed)}`,
        4,
        10
      );
      const results = (Array.isArray(data?.results) ? data.results : [])
        .map((item: any) => ({
          title: item.title || 'Untitled',
          link: sanitizeUrl(item.link),
          image: item.image || null,
          type:
            item.type ||
            (item.link && item.link.includes('/movies/')
              ? 'movie'
              : item.link && item.link.includes('/episode/')
                ? 'episode'
                : 'series'),
          season_tag: item.season_tag || null,
          episode_tag: item.episode_tag || null,
          rating: item.rating || null,
          source,
        }))
        .filter((item: any) => !!item.link);

      if (results.length > 0) {
        anifetchSearchCache.set(cacheKey, results);
        persistAnifetchCache();
      }
      return results;
    } catch {
      return [];
    }
  },

  async search(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const cacheKey = `all:${trimmed.toLowerCase()}`;
    if (anifetchSearchCache.has(cacheKey)) {
      return anifetchSearchCache.get(cacheKey)!;
    }

    try {
      const data = await fetchAnifetchJson(
        `${ANIFETCH_BASE_URL}/api/search?q=${encodeURIComponent(trimmed)}`,
        2,
        10,
        12000
      );
      if (data && Array.isArray(data.results) && data.results.length > 0) {
        const results = data.results
          .map((item: any) => ({
            title: item.title || 'Untitled',
            link: sanitizeUrl(item.link),
            image: item.image || null,
            type:
              item.type ||
              (item.link && item.link.includes('/movies/')
                ? 'movie'
                : item.link && item.link.includes('/episode/')
                  ? 'episode'
                  : 'series'),
            season_tag: item.season_tag || null,
            episode_tag: item.episode_tag || null,
            rating: item.rating || null,
            source: item.source || 'AniFetch',
          }))
          .filter((item: any) => !!item.link);
        if (results.length > 0) {
          anifetchSearchCache.set(cacheKey, results);
          persistAnifetchCache();
          return results;
        }
      }
    } catch {}

    const [asResults, tsResults] = await Promise.all([
      this.searchSource(trimmed, 'AnimeSalt'),
      this.searchSource(trimmed, 'ToonStream'),
    ]);
    const combined = [...asResults, ...tsResults];
    if (combined.length > 0) {
      anifetchSearchCache.set(cacheKey, combined);
      persistAnifetchCache();
    }
    return combined;
  },

  async getStreamsByUrl(url: string, sourceHint?: string) {
    const clean = sanitizeUrl(url);
    if (!clean) return {streams: [], downloads: []};
    if (anifetchStreamsCache.has(clean)) return anifetchStreamsCache.get(clean);

    if (isDirectStreamUrl(clean)) {
      const badge = getStreamFormatBadge(clean);
      const directRes = {
        streams: [
          {
            server: `Direct ${badge.label}`,
            link: clean,
            is_bypassed: true,
            source: 'Direct',
          },
        ],
        downloads: [
          {
            server: `Direct ${badge.label}`,
            quality: 'Original',
            link: clean,
            source: 'Direct',
          },
        ],
      };
      anifetchStreamsCache.set(clean, directRes);
      return directRes;
    }

    if (clean.includes('anikoto')) {
      const match = clean.match(/\/watch\/([^/?#]+)(?:\/ep-?(\d+))?/i);
      const slug = match
        ? match[1]
        : clean.split('/').filter(Boolean).pop() || '';
      const epNum = match && match[2] ? parseInt(match[2], 10) : 1;
      const epData = await this.getAniKotoEpisodes(slug);
      const episodes = Array.isArray(epData?.episodes) ? epData.episodes : [];
      const targetEp =
        episodes.find(
          (e: any) => e.episode_number === epNum || e.epNum === epNum
        ) || episodes[0];
      if (targetEp?.data_ids) {
        const serversData = await this.getAniKotoServers(targetEp.data_ids);
        const subServers = (serversData?.servers?.sub || []).map((s: any) => ({
          ...s,
          type: 'sub',
        }));
        const dubServers = (serversData?.servers?.dub || []).map((s: any) => ({
          ...s,
          type: 'dub',
        }));
        const allServers = [...subServers, ...dubServers];
        const resolvedStreams = (
          await Promise.all(
            allServers.map(async (srv) => {
              const link = await this.resolveAniKotoStream(srv.link_id);
              if (!link) return null;
              return {
                server: srv.name || 'Server',
                language: srv.type === 'sub' ? 'Sub' : 'Dub',
                link,
                source: 'AniKoto',
              };
            })
          )
        ).filter(Boolean) as StreamItem[];
        const resObj = {streams: resolvedStreams, downloads: []};
        if (resolvedStreams.length > 0) {
          anifetchStreamsCache.set(clean, resObj);
        }
        return resObj;
      }
    }

    if (clean.includes('desidubanime')) {
      try {
        const res = await fetch(
          `/api/desidub?action=resolve&url=${encodeURIComponent(clean)}`
        );
        if (res.ok) {
          const data = await res.json();
          const streams: StreamItem[] = Array.isArray(data?.streams)
            ? data.streams
            : [];
          const downloads: DownloadItem[] = Array.isArray(data?.downloads)
            ? data.downloads
            : [];
          const resObj = {streams, downloads};
          if (streams.length > 0 || downloads.length > 0) {
            anifetchStreamsCache.set(clean, resObj);
          }
          return resObj;
        }
      } catch {
        // ignore
      }
      return {streams: [], downloads: []};
    }

    const prefix = getSourceEndpointPrefix(sourceHint || clean);
    const sourceLabel = getSourceLabel(sourceHint || clean);
    try {
      const data = await fetchAnifetchJson(
        `${ANIFETCH_BASE_URL}${prefix}/streams?url=${encodeURIComponent(clean)}`,
        3,
        10
      );
      if (!data) return {streams: [], downloads: []};
      const rawStreams = Array.isArray(data.streams) ? data.streams : [];
      const rawDownloads = Array.isArray(data.downloads) ? data.downloads : [];
      const streams: StreamItem[] = rawStreams
        .map((s: any) => ({
          server: s.server || 'Server',
          language: s.language || undefined,
          link: sanitizeUrl(s.link),
          is_bypassed: !!s.is_bypassed,
          source: sourceLabel,
        }))
        .filter((s: StreamItem) => !!s.link);

      const downloads: DownloadItem[] = rawDownloads
        .map((d: any) => ({
          server: d.server || 'Download',
          language: d.language || undefined,
          quality: d.quality || undefined,
          link: sanitizeUrl(d.link),
          source: sourceLabel,
        }))
        .filter((d: DownloadItem) => !!d.link);

      // Promote any direct media/manifest URLs (m3u8, mpd, mp4, mkv, webm) found in downloads into streams
      const seenStreamLinks = new Set(streams.map((s) => s.link));
      for (const dl of downloads) {
        if (isDirectStreamUrl(dl.link) && !seenStreamLinks.has(dl.link)) {
          seenStreamLinks.add(dl.link);
          const qualitySuffix = dl.quality ? ` ${dl.quality}` : '';
          streams.push({
            server: `${dl.server}${qualitySuffix}`.trim(),
            language: dl.language,
            link: dl.link,
            is_bypassed: true,
            source: sourceLabel,
          });
        }
      }

      const result = {
        title: data.title,
        poster_image: data.poster_image,
        thumbnail_image: data.thumbnail_image,
        metadata: data.metadata,
        streams,
        downloads,
      };
      if (streams.length > 0 || downloads.length > 0) {
        anifetchStreamsCache.set(clean, result);
        persistAnifetchCache();
      }
      return result;
    } catch {
      return {streams: [], downloads: []};
    }
  },

  async getSeriesEpisodes(
    seriesUrl: string,
    sourceHint?: string,
    options?: {season?: number; postId?: string; ajaxUrl?: string}
  ) {
    const clean = sanitizeUrl(seriesUrl);
    const prefix = getSourceEndpointPrefix(sourceHint || clean);
    const cacheKey = `${prefix}:${clean}:${options?.season || ''}:${options?.postId || ''}:${options?.ajaxUrl || ''}`;
    if (anifetchEpisodesCache.has(cacheKey)) {
      return anifetchEpisodesCache.get(cacheKey);
    }

    try {
      const params = new URLSearchParams();
      if (clean) params.set('url', clean);
      if (options?.season !== undefined) {
        params.set('season', String(options.season));
      }
      if (options?.postId) params.set('postId', options.postId);
      if (options?.ajaxUrl) params.set('ajaxUrl', options.ajaxUrl);

      const data = await fetchAnifetchJson(
        `${ANIFETCH_BASE_URL}${prefix}/episodes?${params.toString()}`,
        3,
        10
      );
      if (!data) return {seasons: [], episodes: []};
      const result = {
        seasons: Array.isArray(data.seasons) ? data.seasons : [],
        episodes: Array.isArray(data.episodes) ? data.episodes : [],
        metadata: data.metadata,
      };
      if (result.seasons.length > 0 || result.episodes.length > 0) {
        anifetchEpisodesCache.set(cacheKey, result);
      }
      return result;
    } catch {
      return {seasons: [], episodes: []};
    }
  },

  async resolveEpisodeUrl(
    seriesUrl: string,
    season: number,
    episode: number,
    sourceHint?: string
  ) {
    const data = await this.getSeriesEpisodes(seriesUrl, sourceHint, {season});
    const seasons: any[] = data.seasons || [];
    const episodes: any[] = data.episodes || [];

    const matchEpisodeInList = (list: any[], sNum: number, eNum: number) => {
      if (!list || list.length === 0) return null;
      const sxTag = `${sNum}x${eNum}`.toLowerCase();
      const exactSx = list.find((ep) => {
        const epNum = String(ep.epNum || '').toLowerCase().trim();
        const link = String(ep.link || '').toLowerCase();
        return (
          epNum === sxTag ||
          link.endsWith(`-${sxTag}/`) ||
          link.endsWith(`-${sxTag}`)
        );
      });
      if (exactSx) return exactSx;

      const byNum = list.find((ep) => {
        const epNum = String(ep.epNum || '').trim();
        if (epNum === String(eNum)) return true;
        const parts = epNum.split('x');
        return (
          parts.length === 2 &&
          Number(parts[0]) === sNum &&
          Number(parts[1]) === eNum
        );
      });
      return byNum || (eNum >= 1 && eNum <= list.length ? list[eNum - 1] : null);
    };

    if (seasons.length > 0) {
      const targetSeason =
        seasons.find((s) => Number(s.seasonNum) === season) ||
        seasons.find((s) =>
          new RegExp(`\\bseason\\s*${season}\\b`, 'i').test(s.name || '')
        ) ||
        seasons[season - 1];

      if (targetSeason) {
        let epList = targetSeason.episodes || [];
        if (
          epList.length === 0 &&
          (targetSeason.postId || targetSeason.ajaxUrl)
        ) {
          epList =
            (
              await this.getSeriesEpisodes(seriesUrl, sourceHint, {
                season: targetSeason.seasonNum || season,
                postId: targetSeason.postId,
                ajaxUrl: targetSeason.ajaxUrl,
              })
            ).episodes || [];
        }
        const matched = matchEpisodeInList(epList, season, episode);
        if (matched?.link) {
          return {
            episodeUrl: sanitizeUrl(matched.link),
            episodeTitle: matched.title,
            metadata: data.metadata,
          };
        }
      }

      const flattened = seasons.reduce(
        (acc: any[], s: any) => acc.concat(s.episodes || []),
        []
      );
      const flatMatch =
        flattened.find((ep: any) => {
          const epNum = String(ep.epNum || '').trim();
          if (epNum === String(episode)) return true;
          const parts = epNum.split('x');
          return parts.length === 2 && Number(parts[1]) === episode;
        }) ||
        (episode >= 1 && episode <= flattened.length
          ? flattened[episode - 1]
          : null);

      if (flatMatch?.link) {
        return {
          episodeUrl: sanitizeUrl(flatMatch.link),
          episodeTitle: flatMatch.title,
          metadata: data.metadata,
        };
      }
    }

    const directMatch = matchEpisodeInList(episodes, season, episode);
    if (directMatch?.link) {
      return {
        episodeUrl: sanitizeUrl(directMatch.link),
        episodeTitle: directMatch.title,
        metadata: data.metadata,
      };
    }

    return {episodeUrl: null, metadata: data.metadata};
  },

  async resolveMovieFromCandidates(candidates: any[], sourceHint: string) {
    for (const cand of candidates) {
      try {
        if (cand.type === 'series') {
          const directUrl = buildDirectEpisodeUrl(cand.link, 1, 1);
          if (directUrl) {
            const res = await this.getStreamsByUrl(directUrl, sourceHint);
            if (res.streams.length > 0 || res.downloads.length > 0) return res;
          }
          const resolved = await this.resolveEpisodeUrl(
            cand.link,
            1,
            1,
            sourceHint
          );
          if (resolved.episodeUrl) {
            const res = await this.getStreamsByUrl(
              resolved.episodeUrl,
              sourceHint
            );
            if (res.streams.length > 0 || res.downloads.length > 0) return res;
          }
        } else {
          const res = await this.getStreamsByUrl(cand.link, sourceHint);
          if (res.streams.length > 0 || res.downloads.length > 0) return res;
        }
      } catch {}
    }
    return {
      streams: [],
      downloads: [],
      metadata: undefined,
      title: undefined,
    };
  },

  async resolveTVEpisodeFromCandidates(
    candidates: any[],
    season: number,
    episode: number,
    sourceHint: string
  ) {
    for (const cand of candidates) {
      try {
        if (cand.type === 'episode' || cand.type === 'movie') {
          const res = await this.getStreamsByUrl(cand.link, sourceHint);
          if (res.streams.length > 0 || res.downloads.length > 0) {
            return {...res, episodeTitle: cand.title};
          }
          continue;
        }
        const directUrl = buildDirectEpisodeUrl(cand.link, season, episode);
        if (directUrl) {
          const res = await this.getStreamsByUrl(directUrl, sourceHint);
          if (res.streams.length > 0 || res.downloads.length > 0) {
            return {...res, episodeTitle: res.title};
          }
        }
        const resolved = await this.resolveEpisodeUrl(
          cand.link,
          season,
          episode,
          sourceHint
        );
        if (resolved.episodeUrl) {
          const res = await this.getStreamsByUrl(
            resolved.episodeUrl,
            sourceHint
          );
          if (res.streams.length > 0 || res.downloads.length > 0) {
            return {
              ...res,
              metadata: resolved.metadata || res.metadata,
              episodeTitle: resolved.episodeTitle,
            };
          }
        }
      } catch {}
    }
    return {
      streams: [],
      downloads: [],
      metadata: undefined,
      episodeTitle: undefined,
    };
  },

  async searchAniKoto(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return [];
    try {
      const data = await fetchAnifetchJson(
        `${ANIFETCH_BASE_URL}/api/anikoto/search?q=${encodeURIComponent(trimmed)}`,
        2,
        15
      );
      return Array.isArray(data?.results) ? data.results : [];
    } catch {
      return [];
    }
  },

  async getAniKotoEpisodes(idOrSlug: string) {
    if (!idOrSlug) return null;
    try {
      return await fetchAnifetchJson(
        `${ANIFETCH_BASE_URL}/api/anikoto/episodes?id=${encodeURIComponent(idOrSlug)}`,
        2,
        15
      );
    } catch {
      return null;
    }
  },

  async getAniKotoServers(dataIds: string) {
    if (!dataIds) return null;
    try {
      return await fetchAnifetchJson(
        `${ANIFETCH_BASE_URL}/api/anikoto/servers?servers=${encodeURIComponent(dataIds)}`,
        2,
        15
      );
    } catch {
      return null;
    }
  },

  async resolveAniKotoStream(linkId: string): Promise<string | null> {
    if (!linkId) return null;
    try {
      const data = await fetchAnifetchJson(
        `${ANIFETCH_BASE_URL}/api/anikoto/streams?link_id=${encodeURIComponent(linkId)}`,
        2,
        15
      );
      return data?.stream_url || data?.streams?.[0]?.link || null;
    } catch {
      return null;
    }
  },

  async resolveAniKotoMovieStreams(titles: string[]) {
    if (!titles || titles.length === 0) return {streams: [], downloads: []};
    try {
      const candidates: any[] = [];
      for (const title of titles.slice(0, 3)) {
        const res = await this.searchAniKoto(title);
        if (res.length > 0) {
          candidates.push(...res);
          if (res.some((item: any) => scoreTitleMatch(item.title, titles) >= 80)) {
            break;
          }
        }
      }
      if (candidates.length === 0) return {streams: [], downloads: []};

      const best = Array.from(
        new Map(candidates.map((c) => [c.id || c.slug, c])).values()
      )
        .map((item) => {
          let score = scoreTitleMatch(item.title, titles);
          if (item.title_jp) {
            score = Math.max(score, scoreTitleMatch(item.title_jp, titles));
          }
          if (score >= 40 && item.type?.toLowerCase() === 'movie') {
            score += 25;
          }
          return {item, score};
        })
        .filter((x) => x.score >= 45)
        .sort((a, b) => b.score - a.score)[0]?.item;

      if (!best?.slug && !best?.id) return {streams: [], downloads: []};
      const firstEp = (await this.getAniKotoEpisodes(best.slug || best.id))
        ?.episodes?.[0];
      if (!firstEp?.data_ids) return {streams: [], downloads: []};

      const serversData = await this.getAniKotoServers(firstEp.data_ids);
      const sub = (serversData?.servers?.sub || []).map((s: any) => ({
        ...s,
        type: 'sub',
      }));
      const dub = (serversData?.servers?.dub || []).map((s: any) => ({
        ...s,
        type: 'dub',
      }));
      const all = [...sub, ...dub];
      const streams = (
        await Promise.all(
          all.map(async (srv) => {
            const link = await this.resolveAniKotoStream(srv.link_id);
            if (!link) return null;
            return {
              server: srv.name || 'Server',
              language: srv.type === 'sub' ? 'Sub' : 'Dub',
              link,
              source: 'AniKoto',
            };
          })
        )
      ).filter(Boolean) as StreamItem[];
      return {streams, downloads: []};
    } catch {
      return {streams: [], downloads: []};
    }
  },

  async resolveAniKotoTVStreams(
    titles: string[],
    season: number,
    episode: number
  ) {
    if (!titles || titles.length === 0) return {streams: [], downloads: []};
    try {
      const searchQueries: string[] = [];
      for (const t of titles.slice(0, 2)) {
        if (season > 1) {
          searchQueries.push(`${t} Season ${season}`);
          searchQueries.push(`${t} ${season}nd Season`);
          searchQueries.push(`${t} ${season}rd Season`);
          searchQueries.push(`${t} ${season}th Season`);
          searchQueries.push(`${t} S${season}`);
        }
        searchQueries.push(t);
      }

      const candidates: any[] = [];
      for (const q of searchQueries.slice(0, 4)) {
        const res = await this.searchAniKoto(q);
        if (res.length > 0) {
          candidates.push(...res);
          if (
            res.some(
              (item: any) => scoreTitleMatch(item.title, searchQueries) >= 80
            )
          ) {
            break;
          }
        }
      }
      if (candidates.length === 0) return {streams: [], downloads: []};

      const best = Array.from(
        new Map(candidates.map((c) => [c.id || c.slug, c])).values()
      )
        .map((item) => {
          let score = scoreTitleMatch(item.title, searchQueries);
          if (item.title_jp) {
            score = Math.max(
              score,
              scoreTitleMatch(item.title_jp, searchQueries)
            );
          }
          if (
            score >= 40 &&
            (item.type?.toLowerCase() === 'tv' ||
              item.type?.toLowerCase() === 'ona')
          ) {
            score += 15;
          }
          return {item, score};
        })
        .filter((x) => x.score >= 45)
        .sort((a, b) => b.score - a.score)[0]?.item;

      if (!best?.slug && !best?.id) return {streams: [], downloads: []};
      const epData = await this.getAniKotoEpisodes(best.slug || best.id);
      const episodes: any[] = Array.isArray(epData?.episodes)
        ? epData.episodes
        : [];
      const targetEp =
        episodes.find(
          (e) => e.episode_number === episode || e.epNum === episode
        ) || (episode === 1 ? episodes[0] : null);
      if (!targetEp?.data_ids) return {streams: [], downloads: []};

      const serversData = await this.getAniKotoServers(targetEp.data_ids);
      const sub = (serversData?.servers?.sub || []).map((s: any) => ({
        ...s,
        type: 'sub',
      }));
      const dub = (serversData?.servers?.dub || []).map((s: any) => ({
        ...s,
        type: 'dub',
      }));
      const all = [...sub, ...dub];
      const streams = (
        await Promise.all(
          all.map(async (srv) => {
            const link = await this.resolveAniKotoStream(srv.link_id);
            if (!link) return null;
            return {
              server: srv.name || 'Server',
              language: srv.type === 'sub' ? 'Sub' : 'Dub',
              link,
              source: 'AniKoto',
            };
          })
        )
      ).filter(Boolean) as StreamItem[];
      return {streams, downloads: []};
    } catch {
      return {streams: [], downloads: []};
    }
  },

  async searchDesiDub(query: string): Promise<{results: any[]; blocked?: boolean}> {
    const trimmed = query.trim();
    if (!trimmed) return {results: []};
    const cacheKey = `DesiDubAnime:${trimmed.toLowerCase()}`;
    if (anifetchSearchCache.has(cacheKey)) {
      return {results: anifetchSearchCache.get(cacheKey)!};
    }
    try {
      const res = await fetch(
        `/api/desidub?action=search&q=${encodeURIComponent(trimmed)}`
      );
      if (!res.ok) return {results: []};
      const data = await res.json();
      const results = Array.isArray(data?.results) ? data.results : [];
      if (results.length > 0) {
        anifetchSearchCache.set(cacheKey, results);
      }
      return {results, blocked: !!data?.blocked};
    } catch {
      return {results: []};
    }
  },

  async resolveDesiDubByUrl(url: string, episode = 1) {
    if (!url) return {streams: [], downloads: []};
    try {
      const res = await fetch(
        `/api/desidub?action=resolve&url=${encodeURIComponent(url)}&episode=${episode}`
      );
      if (!res.ok) return {streams: [], downloads: []};
      const data = await res.json();
      return {
        streams: Array.isArray(data?.streams)
          ? (data.streams as StreamItem[])
          : [],
        downloads: Array.isArray(data?.downloads)
          ? (data.downloads as DownloadItem[])
          : [],
      };
    } catch {
      return {streams: [], downloads: []};
    }
  },

  async resolveDesiDubMovieStreams(titles: string[]) {
    if (!titles || titles.length === 0) return {streams: [], downloads: []};
    try {
      const candidates: any[] = [];
      for (const title of titles.slice(0, 3)) {
        const {results: res, blocked} = await this.searchDesiDub(title);
        if (blocked) break;
        if (res.length > 0) {
          candidates.push(...res);
          if (
            res.some(
              (item: any) =>
                Math.max(
                  scoreTitleMatch(item.title, titles),
                  scoreTitleMatch(item.altTitle, titles)
                ) >= 80
            )
          ) {
            break;
          }
        }
      }
      if (candidates.length === 0) return {streams: [], downloads: []};

      const ranked = Array.from(
        new Map(candidates.map((c) => [c.link, c])).values()
      )
        .map((item) => {
          let score = scoreTitleMatch(item.title, titles);
          if (item.altTitle) {
            score = Math.max(score, scoreTitleMatch(item.altTitle, titles));
          }
          if (score >= 40 && item.type === 'movie') {
            score += 25;
          }
          return {item, score};
        })
        .filter((x) => x.score >= 45)
        .sort((a, b) => b.score - a.score);

      for (const entry of ranked.slice(0, 2)) {
        const resolved = await this.resolveDesiDubByUrl(entry.item.link, 1);
        if (resolved.streams.length > 0 || resolved.downloads.length > 0) {
          return resolved;
        }
      }
      return {streams: [], downloads: []};
    } catch {
      return {streams: [], downloads: []};
    }
  },

  async resolveDesiDubTVStreams(
    titles: string[],
    season: number,
    episode: number
  ) {
    if (!titles || titles.length === 0) return {streams: [], downloads: []};
    try {
      const ordinalSuffix = (n: number) => {
        const mod100 = n % 100;
        if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
        if (n % 10 === 1) return `${n}st`;
        if (n % 10 === 2) return `${n}nd`;
        if (n % 10 === 3) return `${n}rd`;
        return `${n}th`;
      };

      const searchQueries: string[] = [];
      for (const t of titles.slice(0, 2)) {
        if (season > 1) {
          searchQueries.push(`${t} Season ${season}`);
          searchQueries.push(t);
          searchQueries.push(`${t} ${ordinalSuffix(season)} Season`);
        } else {
          searchQueries.push(t);
        }
      }

      const uniqueQueries = Array.from(new Set(searchQueries));
      const candidates: any[] = [];
      for (const q of uniqueQueries.slice(0, 3)) {
        const {results: res, blocked} = await this.searchDesiDub(q);
        if (blocked) break;
        if (res.length > 0) {
          candidates.push(...res);
          if (
            res.some(
              (item: any) =>
                Math.max(
                  scoreTitleMatch(item.title, uniqueQueries),
                  scoreTitleMatch(item.altTitle, uniqueQueries)
                ) >= 80
            )
          ) {
            break;
          }
        }
      }
      if (candidates.length === 0) return {streams: [], downloads: []};

      const seasonRegex = new RegExp(
        `(?:season[-\\s]*0*${season}\\b|\\b0*${season}(?:st|nd|rd|th)[-\\s]*season)`,
        'i'
      );
      const otherSeasonRegex = new RegExp(
        `(?:season[-\\s]*([2-9]|\\d{2,})\\b|\\b([2-9]|\\d{2,})(?:nd|rd|th)[-\\s]*season)`,
        'i'
      );

      const ranked = Array.from(
        new Map(candidates.map((c) => [c.link, c])).values()
      )
        .map((item) => {
          let score = scoreTitleMatch(item.title, uniqueQueries);
          if (item.altTitle) {
            score = Math.max(
              score,
              scoreTitleMatch(item.altTitle, uniqueQueries)
            );
          }
          const combinedText = `${item.title} ${item.altTitle || ''} ${item.link}`;
          if (season > 1) {
            if (seasonRegex.test(combinedText)) score += 30;
          } else {
            if (/season[-\s]*0*1\b/i.test(combinedText)) score += 20;
            if (otherSeasonRegex.test(combinedText)) score -= 25;
          }
          if (score >= 40 && item.type === 'series') {
            score += 15;
          }
          return {item, score};
        })
        .filter((x) => x.score >= 40)
        .sort((a, b) => b.score - a.score);

      for (const entry of ranked.slice(0, 2)) {
        const resolved = await this.resolveDesiDubByUrl(
          entry.item.link,
          episode
        );
        if (resolved.streams.length > 0 || resolved.downloads.length > 0) {
          return resolved;
        }
      }
      return {streams: [], downloads: []};
    } catch {
      return {streams: [], downloads: []};
    }
  },

  async getMovieMedia(
    idOrQuery: string,
    directUrl?: string | null,
    onProgress?: (partial: ResolvedMediaResult) => void
  ): Promise<ResolvedMediaResult> {
    const trimmed = idOrQuery.trim();
    const cacheKey = `movie:${trimmed}:${directUrl || ''}`;
    const cached = anifetchResolvedCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 1800000) {
      if (onProgress) onProgress(cached.data);
      return cached.data;
    }

    const known = knownLinksMap.get(trimmed);
    const targetUrl =
      directUrl || (trimmed.startsWith('http') ? trimmed : known?.link || null);

    const [tmdbMeta, directStreams] = await Promise.all([
      tmdbService.getMovieDetails(trimmed),
      targetUrl ? this.getStreamsByUrl(targetUrl) : Promise.resolve(null),
    ]);

    const titles: string[] = [];
    if (tmdbMeta?.title) titles.push(tmdbMeta.title);
    if (known?.title && !titles.includes(known.title)) titles.push(known.title);
    if (
      tmdbMeta?.originalTitle &&
      tmdbMeta.originalTitle !== tmdbMeta.title
    ) {
      titles.push(tmdbMeta.originalTitle);
    }

    const parsedAnime = parseAnimeId(trimmed);
    if (parsedAnime) {
      const anime = await anilistService.fetchAnimeDetails(parsedAnime);
      if (anime) {
        for (const t of anime.allTitles) {
          if (!titles.includes(t)) titles.push(t);
        }
      }
    }

    if (
      !tmdbMeta &&
      trimmed &&
      !/^\d+$/.test(trimmed) &&
      !trimmed.startsWith('http')
    ) {
      titles.push(trimmed.replace(/[-_]+/g, ' '));
    }
    if (directStreams) {
      const dt = directStreams.metadata?.title || directStreams.title;
      if (dt && !titles.includes(dt)) titles.push(dt);
    }

    for (const t of [...titles]) {
      if (t.includes(':')) {
        const parts = t
          .split(':')
          .map((p) => p.trim())
          .filter(Boolean);
        if (parts[0] && parts[0].length >= 3 && !titles.includes(parts[0])) {
          titles.push(parts[0]);
        }
        if (parts[1] && parts[1].length >= 4 && !titles.includes(parts[1])) {
          titles.push(parts[1]);
        }
      }
    }

    if (
      directStreams &&
      (directStreams.streams.length > 0 ||
        directStreams.downloads.length > 0) &&
      onProgress
    ) {
      onProgress({
        title:
          tmdbMeta?.title ||
          directStreams.metadata?.title ||
          directStreams.title ||
          'Movie Stream',
        tmdbMeta,
        anifetchMeta: directStreams.metadata,
        streams: directStreams.streams,
        downloads: directStreams.downloads,
      });
    } else if (tmdbMeta && onProgress) {
      onProgress({
        title: tmdbMeta.title,
        tmdbMeta,
        streams: [],
        downloads: [],
      });
    }

    const searchResults: any[] = [];
    for (const t of titles.slice(0, 2)) {
      const found = await this.search(t);
      if (found.length > 0) {
        searchResults.push(...found);
        if (
          found.some((item: any) => scoreTitleMatch(item.title, titles) >= 65)
        ) {
          break;
        }
      }
    }

    const ranked = Array.from(
      new Map(
        searchResults.filter((r) => r.link).map((r) => [r.link, r])
      ).values()
    )
      .map((item) => {
        let score = scoreTitleMatch(item.title, titles);
        if (score >= 45 && item.type === 'movie') score += 20;
        return {item, score};
      })
      .filter((x) => x.score >= 45)
      .sort((a, b) => b.score - a.score);

    const asCandidates = ranked
      .filter((x) => x.item.source === 'AnimeSalt')
      .slice(0, 2)
      .map((x) => x.item);
    const tsCandidates = ranked
      .filter((x) => x.item.source === 'ToonStream')
      .slice(0, 2)
      .map((x) => x.item);

    const accStreams: StreamItem[] = [...(directStreams?.streams || [])];
    const accDownloads: DownloadItem[] = [...(directStreams?.downloads || [])];
    const seenStreams = new Set(accStreams.map((s) => s.link));
    const seenDownloads = new Set(accDownloads.map((d) => d.link));

    const emitPartial = (res: any) => {
      if (!onProgress) return;
      let changed = false;
      for (const s of res.streams || []) {
        if (!seenStreams.has(s.link)) {
          seenStreams.add(s.link);
          accStreams.push(s);
          changed = true;
        }
      }
      for (const d of res.downloads || []) {
        if (!seenDownloads.has(d.link)) {
          seenDownloads.add(d.link);
          accDownloads.push(d);
          changed = true;
        }
      }
      if (changed) {
        onProgress({
          title:
            tmdbMeta?.title ||
            res.metadata?.title ||
            res.title ||
            titles[0] ||
            'Movie Stream',
          tmdbMeta,
          anifetchMeta: res.metadata,
          streams: [...accStreams],
          downloads: [...accDownloads],
        });
      }
    };

    const [asRes, tsRes, ddRes, akRes] = await Promise.all([
      this.resolveMovieFromCandidates(asCandidates, 'AnimeSalt').then((r) => {
        emitPartial(r);
        return r;
      }),
      this.resolveMovieFromCandidates(tsCandidates, 'ToonStream').then((r) => {
        emitPartial(r);
        return r;
      }),
      this.resolveDesiDubMovieStreams(titles)
        .then((r) => {
          emitPartial(r);
          return {...r, metadata: undefined};
        })
        .catch(() => ({streams: [], downloads: [], metadata: undefined})),
      this.resolveAniKotoMovieStreams(titles)
        .then((r) => {
          emitPartial(r);
          return r;
        })
        .catch(() => ({streams: [], downloads: [], metadata: undefined})),
    ]);

    const finalStreams: StreamItem[] = [];
    const finalDownloads: DownloadItem[] = [];
    const finalSeenStreams = new Set<string>();
    const finalSeenDownloads = new Set<string>();
    const isTsDirect = !!(
      directUrl && directUrl.toLowerCase().includes('toonstream')
    );
    const isDdDirect = !!(
      directUrl && directUrl.toLowerCase().includes('desidub')
    );
    const isAkDirect = !!(
      directUrl && directUrl.toLowerCase().includes('anikoto')
    );

    const orderedSources = [
      ...(directStreams && !isTsDirect && !isDdDirect && !isAkDirect
        ? [directStreams]
        : []),
      asRes,
      ...(directStreams && isTsDirect ? [directStreams] : []),
      tsRes,
      ...(directStreams && isDdDirect ? [directStreams] : []),
      ddRes,
      ...(directStreams && isAkDirect ? [directStreams] : []),
      akRes,
    ];

    let anifetchMeta: AnifetchMetadata | undefined;
    for (const src of orderedSources) {
      if (!anifetchMeta && src.metadata) anifetchMeta = src.metadata;
      for (const s of src.streams || []) {
        if (!finalSeenStreams.has(s.link)) {
          finalSeenStreams.add(s.link);
          finalStreams.push(s);
        }
      }
      for (const d of src.downloads || []) {
        if (!finalSeenDownloads.has(d.link)) {
          finalSeenDownloads.add(d.link);
          finalDownloads.push(d);
        }
      }
    }

    const result: ResolvedMediaResult = {
      title:
        tmdbMeta?.title ||
        anifetchMeta?.title ||
        titles[0] ||
        'Movie Stream',
      tmdbMeta,
      anifetchMeta,
      streams: finalStreams,
      downloads: finalDownloads,
    };

    if (finalStreams.length > 0 || finalDownloads.length > 0) {
      anifetchResolvedCache.set(cacheKey, {ts: Date.now(), data: result});
      persistAnifetchCache();
    }
    return result;
  },

  async getTVEpisodeMedia(
    idOrQuery: string,
    season: number,
    episode: number,
    directUrl?: string | null,
    onProgress?: (partial: ResolvedMediaResult) => void
  ): Promise<ResolvedMediaResult> {
    const trimmed = idOrQuery.trim();
    const epTag = `S${String(season).padStart(2, '0')} E${String(episode).padStart(2, '0')}`;
    const cacheKey = `tv:${trimmed}:${season}:${episode}:${directUrl || ''}`;
    const cached = anifetchResolvedCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 1800000) {
      if (onProgress) onProgress(cached.data);
      return cached.data;
    }

    const known = knownLinksMap.get(trimmed);
    const targetUrl =
      directUrl || (trimmed.startsWith('http') ? trimmed : known?.link || null);

    const [tmdbMeta, directStreams] = await Promise.all([
      tmdbService.getTVDetails(trimmed),
      targetUrl
        ? isDirectStreamUrl(targetUrl)
          ? this.getStreamsByUrl(targetUrl).then((r) => ({
              ...r,
              metadata: undefined,
              episodeTitle: undefined,
            }))
          : targetUrl.toLowerCase().includes('desidub')
            ? this.resolveDesiDubByUrl(targetUrl, episode).then((r) => ({
                ...r,
                metadata: undefined,
                episodeTitle: undefined,
              }))
            : this.resolveTVEpisodeFromCandidates(
                [
                  {
                    title: known?.title || 'Series',
                    link: targetUrl,
                    type: targetUrl.includes('/episode/') ? 'episode' : 'series',
                    source: getSourceLabel(targetUrl),
                  },
                ],
                season,
                episode,
                getSourceLabel(targetUrl)
              )
        : Promise.resolve(null),
    ]);

    const titles: string[] = [];
    if (tmdbMeta?.title) titles.push(tmdbMeta.title);
    if (known?.title && !titles.includes(known.title)) titles.push(known.title);
    if (
      tmdbMeta?.originalTitle &&
      tmdbMeta.originalTitle !== tmdbMeta.title
    ) {
      titles.push(tmdbMeta.originalTitle);
    }

    const parsedAnime = parseAnimeId(trimmed);
    if (parsedAnime) {
      const anime = await anilistService.fetchAnimeDetails(parsedAnime);
      if (anime) {
        for (const t of anime.allTitles) {
          if (!titles.includes(t)) titles.push(t);
        }
      }
    }

    if (
      !tmdbMeta &&
      trimmed &&
      !/^\d+$/.test(trimmed) &&
      !trimmed.startsWith('http')
    ) {
      titles.push(trimmed.replace(/[-_]+/g, ' '));
    }
    if (
      directStreams?.metadata?.title &&
      !titles.includes(directStreams.metadata.title)
    ) {
      titles.push(directStreams.metadata.title);
    }

    for (const t of [...titles]) {
      if (t.includes(':')) {
        const prefix = t.split(':')[0].trim();
        if (prefix.length >= 3 && !titles.includes(prefix)) {
          titles.push(prefix);
        }
      }
    }

    if (
      directStreams &&
      (directStreams.streams.length > 0 ||
        directStreams.downloads.length > 0) &&
      onProgress
    ) {
      const baseTitle =
        tmdbMeta?.title ||
        directStreams.metadata?.title ||
        known?.title ||
        'Series';
      onProgress({
        title: `${baseTitle} - ${epTag}`,
        episodeTitle: directStreams.episodeTitle,
        tmdbMeta,
        anifetchMeta: directStreams.metadata,
        streams: directStreams.streams,
        downloads: directStreams.downloads,
      });
    } else if (tmdbMeta && onProgress) {
      onProgress({
        title: `${tmdbMeta.title} - ${epTag}`,
        tmdbMeta,
        streams: [],
        downloads: [],
      });
    }

    const searchResults: any[] = [];
    for (const t of titles.slice(0, 2)) {
      const found = await this.search(t);
      if (found.length > 0) {
        searchResults.push(...found);
        if (
          found.some((item: any) => scoreTitleMatch(item.title, titles) >= 65)
        ) {
          break;
        }
      }
    }

    const ranked = Array.from(
      new Map(
        searchResults.filter((r) => r.link).map((r) => [r.link, r])
      ).values()
    )
      .map((item) => {
        let score = scoreTitleMatch(item.title, titles);
        if (score >= 45 && item.type === 'series') score += 20;
        return {item, score};
      })
      .filter((x) => x.score >= 45)
      .sort((a, b) => b.score - a.score);

    const asCandidates = ranked
      .filter((x) => x.item.source === 'AnimeSalt' && x.item.type !== 'movie')
      .slice(0, 2)
      .map((x) => x.item);
    const tsCandidates = ranked
      .filter((x) => x.item.source === 'ToonStream' && x.item.type !== 'movie')
      .slice(0, 2)
      .map((x) => x.item);

    const accStreams: StreamItem[] = [...(directStreams?.streams || [])];
    const accDownloads: DownloadItem[] = [...(directStreams?.downloads || [])];
    const seenStreams = new Set(accStreams.map((s) => s.link));
    const seenDownloads = new Set(accDownloads.map((d) => d.link));

    const emitPartial = (res: any) => {
      if (!onProgress) return;
      let changed = false;
      for (const s of res.streams || []) {
        if (!seenStreams.has(s.link)) {
          seenStreams.add(s.link);
          accStreams.push(s);
          changed = true;
        }
      }
      for (const d of res.downloads || []) {
        if (!seenDownloads.has(d.link)) {
          seenDownloads.add(d.link);
          accDownloads.push(d);
          changed = true;
        }
      }
      if (changed) {
        const baseTitle =
          tmdbMeta?.title || res.metadata?.title || titles[0] || 'Series';
        onProgress({
          title: `${baseTitle} - ${epTag}`,
          episodeTitle: res.episodeTitle,
          tmdbMeta,
          anifetchMeta: res.metadata,
          streams: [...accStreams],
          downloads: [...accDownloads],
        });
      }
    };

    const [asRes, tsRes, ddRes, akRes] = await Promise.all([
      this.resolveTVEpisodeFromCandidates(
        asCandidates,
        season,
        episode,
        'AnimeSalt'
      ).then((r) => {
        emitPartial(r);
        return r;
      }),
      this.resolveTVEpisodeFromCandidates(
        tsCandidates,
        season,
        episode,
        'ToonStream'
      ).then((r) => {
        emitPartial(r);
        return r;
      }),
      this.resolveDesiDubTVStreams(titles, season, episode)
        .then((r) => {
          emitPartial(r);
          return {...r, metadata: undefined, episodeTitle: undefined};
        })
        .catch(() => ({
          streams: [],
          downloads: [],
          metadata: undefined,
          episodeTitle: undefined,
        })),
      this.resolveAniKotoTVStreams(titles, season, episode)
        .then((r) => {
          emitPartial(r);
          return r;
        })
        .catch(() => ({
          streams: [],
          downloads: [],
          metadata: undefined,
          episodeTitle: undefined,
        })),
    ]);

    const finalStreams: StreamItem[] = [];
    const finalDownloads: DownloadItem[] = [];
    const finalSeenStreams = new Set<string>();
    const finalSeenDownloads = new Set<string>();
    const isTsDirect = !!(
      directUrl && directUrl.toLowerCase().includes('toonstream')
    );
    const isDdDirect = !!(
      directUrl && directUrl.toLowerCase().includes('desidub')
    );
    const isAkDirect = !!(
      directUrl && directUrl.toLowerCase().includes('anikoto')
    );

    const orderedSources = [
      ...(directStreams && !isTsDirect && !isDdDirect && !isAkDirect
        ? [directStreams]
        : []),
      asRes,
      ...(directStreams && isTsDirect ? [directStreams] : []),
      tsRes,
      ...(directStreams && isDdDirect ? [directStreams] : []),
      ddRes,
      ...(directStreams && isAkDirect ? [directStreams] : []),
      akRes,
    ];

    let anifetchMeta: AnifetchMetadata | undefined;
    let episodeTitle: string | undefined;
    for (const src of orderedSources) {
      if (!anifetchMeta && src.metadata) anifetchMeta = src.metadata;
      if (!episodeTitle && src.episodeTitle) episodeTitle = src.episodeTitle;
      for (const s of src.streams || []) {
        if (!finalSeenStreams.has(s.link)) {
          finalSeenStreams.add(s.link);
          finalStreams.push(s);
        }
      }
      for (const d of src.downloads || []) {
        if (!finalSeenDownloads.has(d.link)) {
          finalSeenDownloads.add(d.link);
          finalDownloads.push(d);
        }
      }
    }

    const result: ResolvedMediaResult = {
      title: `${tmdbMeta?.title || anifetchMeta?.title || titles[0] || 'Series'} - ${epTag}`,
      episodeTitle,
      tmdbMeta,
      anifetchMeta,
      streams: finalStreams,
      downloads: finalDownloads,
    };

    if (finalStreams.length > 0 || finalDownloads.length > 0) {
      anifetchResolvedCache.set(cacheKey, {ts: Date.now(), data: result});
      persistAnifetchCache();
    }
    return result;
  },
};

export function getSavedPreferredServer(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = localStorage.getItem(SELECTED_SERVER_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function savePreferredServer(serverName: string) {
  if (typeof window === 'undefined') return;
  try {
    if (serverName && typeof serverName === 'string') {
      localStorage.setItem(SELECTED_SERVER_KEY, serverName.trim());
    }
  } catch {}
}

export function selectPreferredStreamIndex(
  streams: Array<{server?: string}>
): number {
  return findPreferredServerIndex(streams, getSavedPreferredServer());
}

export {normalizeServerKey};
