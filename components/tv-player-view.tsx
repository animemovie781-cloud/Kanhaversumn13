'use client';

import React, {useState, useEffect, useRef, useMemo, useCallback} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Download} from 'lucide-react';
import {
  anifetchService,
  selectPreferredStreamIndex,
  savePreferredServer,
} from '@/lib/mirrorbox-api';
import {isDirectStreamUrl, type StreamItem} from '@/lib/mirrorbox-utils';
import {useStreamExtractor} from '@/hooks/use-extracted-streams';
import {LoadingOverlay, RequestContentOverlay} from './loading-overlay';
import {ServerSelectorDropdown} from './server-selector-dropdown';
import {DirectVideoPlayer} from './direct-video-player';

export function TVPlayerView({
  routeId,
  routeSeason,
  routeEpisode,
}: {
  routeId?: string;
  routeSeason?: string;
  routeEpisode?: string;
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

  const seasonNum = parseInt(
    routeSeason || searchParams.get('season') || '1',
    10
  );
  const episodeNum = parseInt(
    routeEpisode || searchParams.get('episode') || '1',
    10
  );

  const [loading, setLoading] = useState(true);
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [extractedStreams, setExtractedStreams] = useState<StreamItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dropdownClosing, setDropdownClosing] = useState(false);
  const [backdropUrl, setBackdropUrl] = useState('');
  const [mediaTitle, setMediaTitle] = useState('Stream Episode');
  const [tmdbId, setTmdbId] = useState(() =>
    /^\d{1,12}$/.test(resolvedId) ? resolvedId : ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hideCursor, setHideCursor] = useState(false);

  const cursorTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const userPickedServerRef = useRef(false);

  const allStreams = useMemo(() => {
    if (extractedStreams.length === 0) return streams;
    const seen = new Set<string>();
    const combined: StreamItem[] = [];
    for (const s of extractedStreams) {
      if (!seen.has(s.link)) {
        seen.add(s.link);
        combined.push(s);
      }
    }
    for (const s of streams) {
      if (!seen.has(s.link)) {
        seen.add(s.link);
        combined.push(s);
      }
    }
    return combined;
  }, [extractedStreams, streams]);

  const effectiveSelectedIndex = useMemo(() => {
    if (allStreams.length === 0) return 0;
    if (selectedLink) {
      const idx = allStreams.findIndex((s) => s.link === selectedLink);
      if (idx !== -1) return idx;
    }
    if (extractedStreams.length > 0) {
      return selectPreferredStreamIndex(allStreams);
    }
    return selectedIndex < allStreams.length ? selectedIndex : 0;
  }, [allStreams, extractedStreams.length, selectedIndex, selectedLink]);

  const handleExtracted = useCallback((items: StreamItem[]) => {
    setExtractedStreams((prev) => {
      const seen = new Set(prev.map((s) => s.link));
      const additions = items.filter((i) => !seen.has(i.link));
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  }, []);

  const extractorMedia = useMemo(
    () => ({
      type: 'tv' as const,
      tmdbId,
      season: Number.isFinite(seasonNum) ? seasonNum : undefined,
      episode: Number.isFinite(episodeNum) ? episodeNum : undefined,
    }),
    [tmdbId, seasonNum, episodeNum]
  );

  const {
    extracting,
    stats: extractStats,
    reextract,
  } = useStreamExtractor(streams, handleExtracted, extractorMedia);

  const closeDropdown = () => {
    setDropdownClosing(true);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setDropdownOpen(false);
      setDropdownClosing(false);
    }, 200);
  };

  const openDropdown = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setDropdownClosing(false);
    setDropdownOpen(true);
  };

  const handleSelectServer = (index: number) => {
    if (index === effectiveSelectedIndex) {
      closeDropdown();
      return;
    }
    userPickedServerRef.current = true;
    const chosen = allStreams[index];
    if (chosen) {
      setSelectedLink(chosen.link);
      savePreferredServer(chosen.server || `Server ${index + 1}`);
    }
    setLoading(true);
    setSelectedIndex(index);
    closeDropdown();
  };

  const activeStream = allStreams[effectiveSelectedIndex] || null;
  const activeLink = activeStream?.link || '';

  useEffect(() => {
    if (loading && activeLink) {
      const t = window.setTimeout(() => {
        setLoading(false);
      }, 4500);
      return () => window.clearTimeout(t);
    }
  }, [loading, activeLink]);

  useEffect(() => {
    const resetCursorIdle = () => {
      setHideCursor(false);
      if (cursorTimerRef.current) window.clearTimeout(cursorTimerRef.current);
      cursorTimerRef.current = window.setTimeout(() => {
        setHideCursor(true);
      }, 3500);
    };

    window.addEventListener('mousemove', resetCursorIdle);
    window.addEventListener('touchstart', resetCursorIdle);
    window.addEventListener('click', resetCursorIdle);
    resetCursorIdle();

    return () => {
      window.removeEventListener('mousemove', resetCursorIdle);
      window.removeEventListener('touchstart', resetCursorIdle);
      window.removeEventListener('click', resetCursorIdle);
      if (cursorTimerRef.current) window.clearTimeout(cursorTimerRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if ((!resolvedId && !directUrl) || isNaN(seasonNum) || isNaN(episodeNum)) {
        setErrorMsg('Required parameters (id, season, episode) are missing.');
        setLoading(false);
        return;
      }
      userPickedServerRef.current = false;
      setLoading(true);
      setErrorMsg(null);
      setStreams([]);
      setExtractedStreams([]);
      setSelectedIndex(0);
      setSelectedLink(null);
      setTmdbId(/^\d{1,12}$/.test(resolvedId) ? resolvedId : '');

      try {
        const result = await anifetchService.getTVEpisodeMedia(
          resolvedId || directUrl || '',
          seasonNum,
          episodeNum,
          directUrl,
          (partial) => {
            if (cancelled) return;
            if (partial.title) {
              setMediaTitle(partial.title);
              document.title = `Watching ${partial.title}`;
            }
            if (partial.tmdbMeta?.id) {
              const idStr = String(partial.tmdbMeta.id).trim();
              if (/^\d{1,12}$/.test(idStr)) setTmdbId(idStr);
            }
            const bg =
              partial.tmdbMeta?.backdropUrl ||
              partial.anifetchMeta?.backdrop ||
              partial.tmdbMeta?.posterUrl ||
              partial.anifetchMeta?.poster;
            if (bg) setBackdropUrl(bg);

            if (partial.streams.length > 0) {
              setStreams(partial.streams);
              if (!userPickedServerRef.current) {
                const prefIdx = selectPreferredStreamIndex(partial.streams);
                setSelectedIndex(prefIdx);
              }
              openDropdown();
            }
          }
        );

        if (cancelled) return;
        if (result.title) {
          setMediaTitle(result.title);
          document.title = `Watching ${result.title}`;
        }
        if (result.tmdbMeta?.id) {
          const idStr = String(result.tmdbMeta.id).trim();
          if (/^\d{1,12}$/.test(idStr)) setTmdbId(idStr);
        }
        const bg =
          result.tmdbMeta?.backdropUrl ||
          result.anifetchMeta?.backdrop ||
          result.tmdbMeta?.posterUrl ||
          result.anifetchMeta?.poster;
        if (bg) setBackdropUrl(bg);

        if (result.streams.length > 0) {
          setStreams(result.streams);
          if (!userPickedServerRef.current) {
            const prefIdx = selectPreferredStreamIndex(result.streams);
            setSelectedIndex(prefIdx);
          }
          openDropdown();
        } else {
          setErrorMsg('Not Available');
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg('Service Temporarily Unavailable.');
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resolvedId, seasonNum, episodeNum, directUrl]);

  const isDirectVideo =
    (!!activeStream?.format && activeStream.format !== 'embed') ||
    isDirectStreamUrl(activeLink);
  const queryUrlSuffix = directUrl
    ? `?url=${encodeURIComponent(directUrl)}`
    : '';

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden bg-[#030305] text-white select-none ${
        hideCursor ? 'cursor-none' : ''
      }`}
    >
      {backdropUrl && (
        <div
          className="fixed -top-[5%] -left-[5%] w-[110%] h-[110%] bg-cover bg-center filter blur-3xl brightness-[0.25] pointer-events-none z-0 transition-opacity duration-1000"
          style={{backgroundImage: `url(${backdropUrl})`}}
        />
      )}

      {/* Top-Left Download Link Button */}
      {activeLink && !errorMsg && (
        <div className="absolute top-3 sm:top-4 left-3 sm:left-4 z-40">
          <Link
            href={`/download/tv/${encodeURIComponent(resolvedId || 'stream')}/${seasonNum}/${episodeNum}${queryUrlSuffix}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#0b0b0e]/85 hover:bg-[#14141a]/95 text-white border border-white/10 hover:border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.65)] transition-all duration-150"
            title="Download"
            aria-label="Download Episode"
          >
            <Download className="w-5 h-5 sm:w-5.5 sm:h-5.5 text-white" />
          </Link>
        </div>
      )}

      {/* Top-Right Server Switcher */}
      {activeLink && !errorMsg && allStreams.length > 0 && (
        <div className="absolute top-3 sm:top-4 right-3 sm:right-4 z-40">
          <ServerSelectorDropdown
            streams={allStreams}
            selectedIndex={effectiveSelectedIndex}
            dropdownOpen={dropdownOpen}
            dropdownClosing={dropdownClosing}
            onOpen={openDropdown}
            onClose={closeDropdown}
            onSelectServer={handleSelectServer}
            extracting={extracting}
            extractStats={extractStats}
            onReextract={reextract}
          />
        </div>
      )}

      <LoadingOverlay visible={loading} />

      {errorMsg ? (
        <RequestContentOverlay title={errorMsg} type="tv" />
      ) : (
        activeLink && (
          <div className="absolute inset-0 z-10 w-full h-full">
            {isDirectVideo ? (
              <DirectVideoPlayer
                key={activeLink}
                src={activeLink}
                title={mediaTitle}
                poster={backdropUrl}
                formatHint={activeStream?.format}
                subtitles={activeStream?.subtitles}
                mp4Qualities={activeStream?.qualities}
                onReady={() => setLoading(false)}
                onError={() => setLoading(false)}
              />
            ) : (
              <iframe
                key={activeLink}
                id="playerFrame"
                src={activeLink}
                title={mediaTitle}
                className="w-full h-full border-none bg-black"
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media; accelerometer; gyroscope"
                referrerPolicy="origin"
                scrolling="no"
                onLoad={() => setLoading(false)}
              />
            )}
          </div>
        )
      )}
    </div>
  );
}
