'use client';

import {useEffect, useRef} from 'react';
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

export function useStreamExtractor(
  streams: StreamItem[],
  onExtracted: (extracted: StreamItem[]) => void
) {
  const attemptedRef = useRef<Set<string>>(new Set());
  const onExtractedRef = useRef(onExtracted);

  useEffect(() => {
    onExtractedRef.current = onExtracted;
  }, [onExtracted]);

  // Reset attempt cache whenever the streams list is completely cleared
  useEffect(() => {
    if (streams.length === 0) {
      attemptedRef.current.clear();
    }
  }, [streams.length]);

  useEffect(() => {
    const pending = streams.filter((s) => {
      if (!s.link || s.isExtracted) return false;
      if (isDirectStreamUrl(s.link)) return false;
      if (!/^https:\/\//i.test(s.link)) return false;
      return !attemptedRef.current.has(s.link);
    });

    if (pending.length === 0) return;

    for (const s of pending) {
      attemptedRef.current.add(s.link);
    }

    let cancelled = false;

    (async () => {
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
          }),
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const sources: ExtractedApiSource[] = Array.isArray(data?.sources)
          ? data.sources
          : [];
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
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [streams]);
}
