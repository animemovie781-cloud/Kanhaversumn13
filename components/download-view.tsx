'use client';

import React, {useState, useEffect} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {
  Tv,
  Film,
  Star,
  Calendar,
  Clock,
  Server,
  FileDown,
  Play,
  ExternalLink,
  X,
} from 'lucide-react';
import {anifetchService, type ResolvedMediaResult} from '@/lib/mirrorbox-api';
import {getDownloadServerStyle, type DownloadItem} from '@/lib/mirrorbox-utils';
import {LoadingOverlay, RequestContentOverlay} from './loading-overlay';

export function DownloadView({
  routeId,
  routeSeason,
  routeEpisode,
  forceTvMode = false,
}: {
  routeId?: string;
  routeSeason?: string;
  routeEpisode?: string;
  forceTvMode?: boolean;
}) {
  const searchParams = useSearchParams();
  const anilistParam = searchParams.get('anilist') || searchParams.get('al');
  const malParam = searchParams.get('mal') || searchParams.get('myanimelist');
  const queryId = searchParams.get('id');
  const directUrl = searchParams.get('url');

  const resolvedId = anilistParam
    ? `al-${anilistParam}`
    : malParam
      ? `mal-${malParam}`
      : routeId || queryId || '';

  const seasonParam = routeSeason || searchParams.get('season');
  const episodeParam = routeEpisode || searchParams.get('episode');
  const isTv = forceTvMode || !!(seasonParam && episodeParam);
  const seasonNum = isTv ? parseInt(seasonParam || '1', 10) : 1;
  const episodeNum = isTv ? parseInt(episodeParam || '1', 10) : 1;

  const [loading, setLoading] = useState(true);
  const [downloadServers, setDownloadServers] = useState<DownloadItem[]>([]);
  const [primaryLink, setPrimaryLink] = useState('');
  const [title, setTitle] = useState('Download Media');
  const [tagline, setTagline] = useState('');
  const [overview, setOverview] = useState('');
  const [voteAverage, setVoteAverage] = useState(0);
  const [voteCount, setVoteCount] = useState(0);
  const [genres, setGenres] = useState<string[]>([]);
  const [releaseDate, setReleaseDate] = useState('');
  const [runtime, setRuntime] = useState(0);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [trailerUrl, setTrailerUrl] = useState<string | null>(null);
  const [trailerModalOpen, setTrailerModalOpen] = useState(false);
  const [backdropUrl, setBackdropUrl] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [qualityTag, setQualityTag] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const applyResolvedData = (
      data: ResolvedMediaResult,
      isFinal: boolean
    ) => {
      if (cancelled) return;
      const tmdb = data.tmdbMeta;
      const ani = data.anifetchMeta;
      const resolvedTitle = data.title;

      if (resolvedTitle) {
        setTitle(resolvedTitle);
        document.title = `Download ${resolvedTitle} - ToonStream`;
      }
      if (tmdb?.backdropUrl || ani?.backdrop) {
        setBackdropUrl(tmdb?.backdropUrl || ani?.backdrop || '');
      }
      if (tmdb?.posterUrl || ani?.poster) {
        setPosterUrl(tmdb?.posterUrl || ani?.poster || '');
      }
      if (tmdb?.overview || ani?.synopsis) {
        setOverview(tmdb?.overview || ani?.synopsis || '');
      }
      if (tmdb?.tagline) setTagline(tmdb.tagline);
      if (tmdb?.vote_average) {
        setVoteAverage(tmdb.vote_average);
      } else if (ani?.rating) {
        setVoteAverage(parseFloat(ani.rating) || 0);
      }
      if (tmdb?.vote_count) setVoteCount(tmdb.vote_count);
      if (tmdb?.genres && tmdb.genres.length > 0) {
        setGenres(tmdb.genres);
      } else if (ani?.genres && ani.genres.length > 0) {
        setGenres(ani.genres);
      }
      if (tmdb?.release_date || ani?.release_year) {
        setReleaseDate(tmdb?.release_date || ani?.release_year || '');
      }
      if (tmdb?.runtime) setRuntime(tmdb.runtime);
      if (tmdb?.trailerKey) setTrailerKey(tmdb.trailerKey);
      if (tmdb?.trailerUrl) setTrailerUrl(tmdb.trailerUrl);
      if (ani?.quality) setQualityTag(ani.quality);

      const combined: DownloadItem[] = [
        ...(data.downloads.length > 0
          ? data.downloads
          : data.streams.map((s) => ({
              server: s.server,
              language: s.language,
              link: s.link,
              source: s.source,
            }))),
      ].sort((a, b) => {
        const aFm = /filemoon/i.test(a.server || '');
        const bFm = /filemoon/i.test(b.server || '');
        if (aFm && !bFm) return -1;
        if (!aFm && bFm) return 1;
        return 0;
      });

      if (combined.length > 0) {
        setDownloadServers(combined);
        const best =
          combined.find((d) => d.quality?.includes('1080')) || combined[0];
        setPrimaryLink(best.link);
        setLoading(false);
      } else if (isFinal) {
        setErrorMsg(
          isTv
            ? 'Episode file not found in library.'
            : 'Movie file not found in library.'
        );
      }
    };

    (async () => {
      if (!resolvedId && !directUrl) {
        setErrorMsg('Required parameter (TMDb / IMDb ID) missing.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      setDownloadServers([]);
      setPrimaryLink('');

      try {
        if (isTv) {
          const res = await anifetchService.getTVEpisodeMedia(
            resolvedId || directUrl || '',
            seasonNum,
            episodeNum,
            directUrl,
            (partial) => applyResolvedData(partial, false)
          );
          applyResolvedData(res, true);
        } else {
          const res = await anifetchService.getMovieMedia(
            resolvedId || directUrl || '',
            directUrl,
            (partial) => applyResolvedData(partial, false)
          );
          applyResolvedData(res, true);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg('Service temporarily unavailable.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resolvedId, isTv, seasonNum, episodeNum, directUrl]);

  const runtimeLabel =
    runtime > 0 ? `${Math.floor(runtime / 60)}h ${runtime % 60}m` : null;
  const releaseYear = releaseDate ? releaseDate.split('-')[0] : null;
  const scorePercent = voteAverage ? Math.round(voteAverage * 10) : 0;

  return (
    <div className="min-h-screen bg-[#060913] text-gray-100 relative overflow-x-hidden flex flex-col justify-between selection:bg-[#8a2be2] selection:text-white">
      {backdropUrl && (
        <div
          className="fixed -top-[10%] -left-[10%] w-[120%] h-[120%] bg-cover bg-center filter blur-3xl opacity-25 pointer-events-none z-0 transition-opacity duration-1000"
          style={{backgroundImage: `url(${backdropUrl})`}}
        />
      )}

      {/* Background SVG Grid */}
      <div className="fixed inset-0 pointer-events-none text-slate-800/30 z-0">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern
              id="smallGridDl"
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
              id="gridDl"
              width="80"
              height="80"
              patternUnits="userSpaceOnUse"
            >
              <rect width="80" height="80" fill="url(#smallGridDl)" />
              <path
                d="M 80 0 L 0 0 0 80"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#gridDl)" />
        </svg>
      </div>

      {/* Header */}
      <header className="relative z-20 border-b border-white/5 bg-[#060913]/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center group py-1 sm:py-2">
            <img
              src="/logo.png"
              alt="ToonStream"
              referrerPolicy="no-referrer"
              className="h-7 sm:h-9 w-auto object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-[0_2px_12px_rgba(255,230,0,0.25)]"
            />
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex-1 flex flex-col items-center justify-center">
        <LoadingOverlay visible={loading} />

        {errorMsg ? (
          <RequestContentOverlay
            title={errorMsg}
            type={isTv ? 'tv' : 'movie'}
          />
        ) : (
          <div className="w-full bg-[#0b1020]/95 border border-white/10 rounded-3xl p-6 sm:p-8 md:p-10 shadow-2xl backdrop-blur-2xl space-y-6 sm:space-y-8 animate-fadeIn">
            {/* Media Header Info */}
            <div className="flex flex-col md:flex-row items-center md:items-start gap-6 pb-6 border-b border-white/10">
              <div className="relative group shrink-0">
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt={title}
                    referrerPolicy="no-referrer"
                    className="w-36 sm:w-48 h-52 sm:h-72 object-cover rounded-2xl shadow-2xl border border-white/15 transition-transform duration-300 group-hover:scale-[1.02]"
                    loading="eager"
                  />
                ) : (
                  <div className="w-36 sm:w-48 h-52 sm:h-72 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-500">
                    {isTv ? (
                      <Tv className="w-12 h-12 text-blue-400" />
                    ) : (
                      <Film className="w-12 h-12 text-purple-400" />
                    )}
                  </div>
                )}

                {scorePercent > 0 && (
                  <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-black/80 backdrop-blur-md border border-amber-400/40 text-amber-300 font-bold text-xs flex items-center gap-1 shadow-lg tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{voteAverage.toFixed(1)}</span>
                  </div>
                )}
              </div>

              <div className="flex-1 text-center md:text-left min-w-0 space-y-3.5">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight">
                  {title}
                </h1>

                {tagline && (
                  <p className="text-xs sm:text-sm italic text-gray-400 font-medium">
                    &ldquo;{tagline}&rdquo;
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs">
                  {scorePercent > 0 && (
                    <span className="px-2.5 py-1 bg-amber-500/15 border border-amber-500/30 text-amber-300 rounded-lg font-bold flex items-center gap-1.5 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{scorePercent}% Score</span>
                      {voteCount > 0 && (
                        <span className="text-[10px] text-amber-200/70">
                          ({voteCount.toLocaleString()})
                        </span>
                      )}
                    </span>
                  )}

                  {releaseYear && (
                    <span className="px-2.5 py-1 bg-white/5 border border-white/10 text-gray-300 rounded-lg font-mono flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-gray-400" />
                      <span>{releaseYear}</span>
                    </span>
                  )}

                  {runtimeLabel && (
                    <span className="px-2.5 py-1 bg-white/5 border border-white/10 text-gray-300 rounded-lg font-mono flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      <span>{runtimeLabel}</span>
                    </span>
                  )}

                  {isTv && (
                    <span className="px-2.5 py-1 bg-blue-500/20 rounded-lg border border-blue-500/30 font-mono font-bold text-blue-300 tabular-nums">
                      Season {seasonNum} • Episode {episodeNum}
                    </span>
                  )}

                  {qualityTag && (
                    <span className="px-2.5 py-1 bg-emerald-500/20 rounded-lg border border-emerald-500/30 font-mono font-bold text-emerald-300">
                      {qualityTag}
                    </span>
                  )}
                </div>

                {genres.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5 pt-1">
                    {genres.map((g) => (
                      <span
                        key={g}
                        className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-gray-300 text-[11px] font-medium"
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Download Servers Grid & Trailer Button */}
            <div className="space-y-4 pt-2">
              {downloadServers.length > 0 && (
                <div className="bg-[#0b1020]/90 border border-white/10 rounded-2xl sm:rounded-3xl p-3 sm:p-4 md:p-5 space-y-3 shadow-xl">
                  <div className="flex items-center justify-between px-1">
                    <div className="text-xs sm:text-sm font-bold uppercase tracking-wider text-gray-300 flex items-center gap-2">
                      <Server className="w-4 h-4 text-cyan-400" />
                      <span className="tabular-nums">
                        Available Download Servers ({downloadServers.length})
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                    {downloadServers.map((dl, idx) => {
                      const isSpanFull =
                        downloadServers.length % 2 !== 0 && idx === 0;
                      const style = getDownloadServerStyle(
                        dl.server || '',
                        idx
                      );
                      const isFileIcon = style.iconType === 'file';
                      const targetHref = dl.link || primaryLink;

                      return (
                        <a
                          key={`${dl.link}-${idx}`}
                          href={targetHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${
                            isSpanFull ? 'col-span-2' : 'col-span-1'
                          } ${style.bg} ${style.shadow} py-3 px-3 sm:px-4 rounded-xl sm:rounded-2xl text-white font-bold text-xs sm:text-sm shadow-md hover:shadow-lg hover:scale-[1.01] active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer group`}
                        >
                          {isFileIcon ? (
                            <FileDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white shrink-0 group-hover:scale-110 transition-transform" />
                          ) : (
                            <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white fill-white shrink-0 group-hover:scale-110 transition-transform" />
                          )}
                          <span className="truncate">
                            {dl.server || `Server ${idx + 1}`}
                          </span>
                          {dl.quality && (
                            <span className="text-[10px] uppercase font-semibold opacity-90 px-1.5 py-0.5 rounded bg-black/20 shrink-0 inline-block">
                              {dl.quality}
                            </span>
                          )}
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {trailerKey && (
                <button
                  type="button"
                  onClick={() => setTrailerModalOpen(true)}
                  className="w-full py-3 px-4 rounded-xl bg-white/5 hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 text-gray-200 hover:text-rose-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 text-rose-400 fill-rose-400" />
                  <span>Watch Trailer</span>
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Trailer Modal */}
      {trailerModalOpen && trailerKey && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-fadeIn"
          role="dialog"
          aria-modal="true"
          aria-label={`Trailer — ${title}`}
        >
          <div className="relative w-full max-w-3xl bg-[#0b1020] border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 bg-[#060913] border-b border-white/10">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Play className="w-4 h-4 text-rose-400 fill-rose-400" />
                <span>Trailer — {title}</span>
              </div>
              <div className="flex items-center gap-2">
                {trailerUrl && (
                  <a
                    href={trailerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-2 py-1 rounded bg-white/5 border border-white/10"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setTrailerModalOpen(false)}
                  aria-label="Close trailer modal"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="relative w-full aspect-video bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0`}
                title={`${title} Trailer`}
                className="absolute inset-0 w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/5 py-5 text-center text-xs text-gray-500">
        <p>© {new Date().getFullYear()} ToonStream Api. All rights reserved.</p>
      </footer>
    </div>
  );
}
