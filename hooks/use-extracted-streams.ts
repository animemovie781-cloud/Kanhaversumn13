'use client';

import {useEffect, useRef, useState, useCallback, useMemo} from 'react';
import {
  isDirectStreamUrl,
  type StreamFormat,
  type StreamItem,
  type StreamQuality,
  type StreamSubtitle,
} from '@/lib/mirrorbox-utils';

interface ExtractedApiSource {
  name: string;
  server: string;
  host: string;
  type: 'hls' | 'dash' | 'mp4' | 'webm' | 'mkv';
  format: StreamFormat;
  directUrl: string;
  proxyUrl: string;
  originalUrl: string;
  language?: string;
  source?: string;
  thumbnail?: string;
  subtitles?: StreamSubtitle[];
  qualities?: StreamQuality[];
}

export interface ExtractorReport {
  server: string;
  originalUrl: string;
  host: string;
  status: 'extracted' | 'direct' | 'embed_fallback';
  format: StreamFormat;
  name?: string;
  source?: string;
  reason?: string;
}

export interface ExtractorStats {
  total: number;
  extracted: number;
  direct: number;
  fallback: number;
  byFormat: {
    hls: number;
    dash: number;
    mp4: number;
    webm: number;
    mkv: number;
  };
}

export interface ExtractorMediaMeta {
  type: 'movie' | 'tv';
  tmdbId?: string;
  season?: number;
  episode?: number;
}

export function useStreamExtractor(
  streams: StreamItem[],
  onExtracted: (extracted: StreamItem[]) => void,
  media?: ExtractorMediaMeta
) {
  const attemptedRef = useRef<Set<string>>(new Set());
  const attemptedMediaRef = useRef<string | null>(null);
  const onExtractedRef = useRef(onExtracted);
  const [extracting, setExtracting] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [reports, setReports] = useState<ExtractorReport[]>([]);

  const mediaType = media?.type;
  const mediaTmdbId = media?.tmdbId && /^\d{1,12}$/.test(media.tmdbId)
    ? media.tmdbId
    : '';
  const mediaSeason = media?.season;
  const mediaEpisode = media?.episode;
  const mediaKey = mediaTmdbId
    ? `${mediaType}:${mediaTmdbId}:${mediaSeason || 0}:${mediaEpisode || 0}`
    : '';

  const activeReports = useMemo(
    () => (streams.length === 0 ? [] : reports),
    [streams.length, reports]
  );

  const stats = useMemo<ExtractorStats | null>(() => {
    if (activeReports.length === 0) return null;
    const byFormat = {hls: 0, dash: 0, mp4: 0, webm: 0, mkv: 0};
    let extracted = 0;
    let direct = 0;
    let fallback = 0;
    for (const item of activeReports) {
      if (item.status === 'extracted') extracted += 1;
      else if (item.status === 'direct') direct += 1;
      else fallback += 1;
      if (item.format in byFormat) {
        byFormat[item.format as keyof typeof byFormat] += 1;
      }
    }
    return {
      total: activeReports.length,
      extracted,
      direct,
      fallback,
      byFormat,
    };
  }, [activeReports]);

  useEffect(() => {
    onExtractedRef.current = onExtracted;
  }, [onExtracted]);

  useEffect(() => {
    if (streams.length === 0) {
      attemptedRef.current.clear();
      attemptedMediaRef.current = null;
    }
  }, [streams.length]);

  const reextract = useCallback(() => {
    attemptedRef.current.clear();
    attemptedMediaRef.current = null;
    setReports([]);
    setRetryToken((t) => t + 1);
  }, []);

  useEffect(() => {
    const pending = streams.filter((s) => {
      if (!s.link || s.isExtracted) return false;
      if (isDirectStreamUrl(s.link)) return false;
      if (!/^https:\/\//i.test(s.link)) return false;
      return !attemptedRef.current.has(s.link);
    });

    const needsMediaEnrichment =
      !!mediaKey &&
      attemptedMediaRef.current !== mediaKey &&
      streams.length > 0;

    if (pending.length === 0 && !needsMediaEnrichment) return;

    for (const s of pending) {
      attemptedRef.current.add(s.link);
    }
    if (needsMediaEnrichment) {
      attemptedMediaRef.current = mediaKey;
    }

    let cancelled = false;

    (async () => {
      if (!cancelled) setExtracting(true);
      try {
        const res = await fetch('/api/extract', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            servers: pending.map((s) => ({
              server: s.server,
              link: s.link,
              language: s.language,
              source: s.source,
            })),
            ...(needsMediaEnrichment && mediaType && mediaTmdbId
              ? {
                  media: {
                    type: mediaType,
                    tmdbId: mediaTmdbId,
                    season: mediaSeason,
                    episode: mediaEpisode,
                  },
                }
              : {}),
          }),
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const sources: ExtractedApiSource[] = Array.isArray(data?.sources)
          ? data.sources
          : [];
        const nextReports: ExtractorReport[] = Array.isArray(data?.results)
          ? data.results
          : [];

        if (!cancelled && nextReports.length > 0) {
          setReports((prev) => {
            const map = new Map(prev.map((r) => [r.originalUrl, r]));
            for (const r of nextReports) map.set(r.originalUrl, r);
            return Array.from(map.values());
          });
        }

        if (sources.length === 0 || cancelled) return;

        const mapped: StreamItem[] = sources.map((src) => ({
          server: src.name || `${src.server} (${src.type.toUpperCase()})`,
          language: src.language,
          link: src.proxyUrl || src.directUrl,
          directUrl: src.directUrl,
          originalLink: src.originalUrl,
          source: src.source || 'Direct',
          format: src.format || src.type,
          subtitles: Array.isArray(src.subtitles) ? src.subtitles : undefined,
          qualities: Array.isArray(src.qualities) ? src.qualities : undefined,
          isExtracted: true,
          is_bypassed: true,
        }));

        onExtractedRef.current(mapped);
      } catch {
        // silent fallback to original embed iframes
      } finally {
        if (!cancelled) {
          setExtracting(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [streams, retryToken, mediaKey, mediaType, mediaTmdbId, mediaSeason, mediaEpisode]);

  return {
    extracting: streams.length > 0 && extracting,
    reports: activeReports,
    stats,
    reextract,
  };
}
