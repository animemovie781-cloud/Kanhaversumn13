'use client';

import React, {useEffect, useRef, useState, useCallback} from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  PictureInPicture2,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import {
  detectStreamFormat,
  getStreamFormatBadge,
  type StreamFormat,
  type StreamQuality,
  type StreamSubtitle,
} from '@/lib/mirrorbox-utils';

interface QualityOption {
  index: number;
  label: string;
}

interface AudioTrackOption {
  index: number;
  label: string;
}

interface DirectVideoPlayerProps {
  src: string;
  title: string;
  poster?: string;
  formatHint?: StreamFormat;
  subtitles?: StreamSubtitle[];
  mp4Qualities?: StreamQuality[];
  onReady?: () => void;
  onError?: () => void;
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function DirectVideoPlayer({
  src,
  title,
  poster,
  formatHint,
  subtitles,
  mp4Qualities,
  onReady,
  onError,
}: DirectVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<any>(null);
  const dashRef = useRef<any>(null);
  const controlsTimerRef = useRef<number | null>(null);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
  }, [onReady, onError]);

  const initialDetected: StreamFormat =
    formatHint && formatHint !== 'embed' ? formatHint : detectStreamFormat(src);
  const [prevSrc, setPrevSrc] = useState(src);
  const [resolvedUrl, setResolvedUrl] = useState(src);
  const [format, setFormat] = useState<StreamFormat>(initialDetected);
  const [probing, setProbing] = useState(initialDetected === 'embed');
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [qualities, setQualities] = useState<QualityOption[]>([]);
  const [activeQuality, setActiveQuality] = useState<number>(-1);
  const [audioTracks, setAudioTracks] = useState<AudioTrackOption[]>([]);
  const [activeAudioTrack, setActiveAudioTrack] = useState<number>(0);
  const [activeSubtitle, setActiveSubtitle] = useState<number>(-1);
  const [activeMp4Quality, setActiveMp4Quality] = useState<number>(0);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const pendingSeekRef = useRef<number | null>(null);

  const showControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    if (controlsTimerRef.current) {
      window.clearTimeout(controlsTimerRef.current);
    }
    controlsTimerRef.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setControlsVisible(false);
        setSettingsOpen(false);
      }
    }, 3000);
  }, []);

  if (prevSrc !== src) {
    setPrevSrc(src);
    setStreamError(null);
    setQualities([]);
    setAudioTracks([]);
    setActiveQuality(-1);
    setActiveAudioTrack(0);
    setActiveSubtitle(-1);
    setActiveMp4Quality(0);
    setBuffering(true);
    const detected: StreamFormat =
      formatHint && formatHint !== 'embed'
        ? formatHint
        : detectStreamFormat(src);
    if (detected !== 'embed') {
      setResolvedUrl(src);
      setFormat(detected);
      setProbing(false);
    } else {
      setProbing(true);
    }
  }

  // Probe unknown extensions if needed
  useEffect(() => {
    const knownFormat: StreamFormat =
      formatHint && formatHint !== 'embed'
        ? formatHint
        : detectStreamFormat(src);
    if (knownFormat !== 'embed') return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(
          `/api/stream-probe?url=${encodeURIComponent(src)}`
        );
        if (!cancelled && res.ok) {
          const data = await res.json();
          setResolvedUrl(data.finalUrl || src);
          setFormat(
            data.format && data.format !== 'embed' ? data.format : 'mp4'
          );
          setProbing(false);
          return;
        }
      } catch {
        // fallback to direct video
      }
      if (!cancelled) {
        setResolvedUrl(src);
        setFormat('mp4');
        setProbing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [src, formatHint]);

  // Attach HLS / DASH / Native Media Engine
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !resolvedUrl || probing) return;

    let destroyed = false;

    const cleanupEngines = () => {
      if (hlsRef.current) {
        try {
          hlsRef.current.destroy();
        } catch {}
        hlsRef.current = null;
      }
      if (dashRef.current) {
        try {
          dashRef.current.reset();
        } catch {}
        dashRef.current = null;
      }
      video.removeAttribute('src');
      video.load();
    };

    cleanupEngines();

    const startNative = (url: string) => {
      video.src = url;
      const resumeAt = pendingSeekRef.current;
      if (resumeAt !== null && resumeAt > 0) {
        const restore = () => {
          try {
            video.currentTime = resumeAt;
          } catch {}
          pendingSeekRef.current = null;
          video.removeEventListener('loadedmetadata', restore);
        };
        video.addEventListener('loadedmetadata', restore);
      }
      video.play().catch(() => {});
    };

    (async () => {
      if (format === 'hls') {
        try {
          const HlsModule = await import('hls.js');
          const Hls = HlsModule.default;
          if (destroyed) return;

          if (Hls && Hls.isSupported()) {
            const hls = new Hls({
              enableWorker: true,
              lowLatencyMode: false,
              backBufferLength: 60,
            });
            hlsRef.current = hls;

            hls.on(Hls.Events.MANIFEST_PARSED, (_evt: any, data: any) => {
              if (destroyed) return;
              const levels: QualityOption[] = (data?.levels || []).map(
                (lvl: any, idx: number) => ({
                  index: idx,
                  label: lvl.height
                    ? `${lvl.height}p`
                    : `${Math.round((lvl.bitrate || 0) / 1000)} kbps`,
                })
              );
              setQualities(levels);
              setActiveQuality(-1);
              setBuffering(false);
              onReadyRef.current?.();
              video.play().catch(() => {});
            });

            hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_evt: any, data: any) => {
              if (destroyed) return;
              const tracks: AudioTrackOption[] = (
                data?.audioTracks || []
              ).map((t: any, idx: number) => ({
                index: idx,
                label: t.name || t.lang || `Audio ${idx + 1}`,
              }));
              setAudioTracks(tracks);
              setActiveAudioTrack(hls.audioTrack || 0);
            });

            hls.on(Hls.Events.ERROR, (_evt: any, data: any) => {
              if (destroyed || !data?.fatal) return;
              if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                hls.startLoad();
              } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
                hls.recoverMediaError();
              } else {
                setStreamError(
                  'Unable to load this HLS (.m3u8) stream. Check CORS or stream availability.'
                );
                setBuffering(false);
                onErrorRef.current?.();
              }
            });

            hls.loadSource(resolvedUrl);
            hls.attachMedia(video);
            return;
          }

          if (video.canPlayType('application/vnd.apple.mpegurl')) {
            startNative(resolvedUrl);
            return;
          }
        } catch {
          if (video.canPlayType('application/vnd.apple.mpegurl')) {
            startNative(resolvedUrl);
            return;
          }
        }
      }

      if (format === 'dash') {
        try {
          const dashModule: any = await import('dashjs');
          const dashjs = dashModule.default || dashModule;
          if (destroyed) return;

          const player = dashjs.MediaPlayer().create();
          dashRef.current = player;
          player.initialize(video, resolvedUrl, true);
          player.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, () => {
            if (destroyed) return;
            try {
              const bitrateList = player.getBitrateInfoListFor('video') || [];
              const opts: QualityOption[] = bitrateList.map((b: any) => ({
                index: b.qualityIndex,
                label: b.height
                  ? `${b.height}p`
                  : `${Math.round((b.bitrate || 0) / 1000)} kbps`,
              }));
              setQualities(opts);
            } catch {}
            setBuffering(false);
            onReadyRef.current?.();
          });
          player.on(dashjs.MediaPlayer.events.ERROR, () => {
            if (destroyed) return;
            setStreamError(
              'Unable to load this MPEG-DASH (.mpd) stream. Check CORS or manifest availability.'
            );
            setBuffering(false);
            onErrorRef.current?.();
          });
          return;
        } catch {
          // fallback below
        }
      }

      startNative(resolvedUrl);
    })();

    return () => {
      destroyed = true;
      cleanupEngines();
    };
  }, [resolvedUrl, format, probing]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (controlsTimerRef.current) {
        window.clearTimeout(controlsTimerRef.current);
      }
    };
  }, []);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    showControlsTemporarily();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const v = videoRef.current;
    if (v) {
      v.volume = val;
      v.muted = val === 0;
    }
    setVolume(val);
    setMuted(val === 0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const v = videoRef.current;
    if (v) {
      v.currentTime = val;
    }
    setCurrentTime(val);
    showControlsTemporarily();
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {}
    showControlsTemporarily();
  };

  const togglePiP = async () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await v.requestPictureInPicture();
      }
    } catch {}
  };

  const handleQualityChange = (idx: number) => {
    setActiveQuality(idx);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = idx;
    } else if (dashRef.current) {
      try {
        dashRef.current.updateSettings({
          streaming: {
            abr: {autoSwitchBitrate: {video: idx === -1}},
          },
        });
        if (idx !== -1) {
          dashRef.current.setQualityFor('video', idx);
        }
      } catch {}
    }
    setSettingsOpen(false);
  };

  const handleAudioTrackChange = (idx: number) => {
    setActiveAudioTrack(idx);
    if (hlsRef.current) {
      hlsRef.current.audioTrack = idx;
    }
    setSettingsOpen(false);
  };

  const handleSubtitleChange = (idx: number) => {
    setActiveSubtitle(idx);
    const v = videoRef.current;
    if (v && v.textTracks) {
      for (let i = 0; i < v.textTracks.length; i++) {
        v.textTracks[i].mode = i === idx ? 'showing' : 'hidden';
      }
    }
    setSettingsOpen(false);
  };

  const handleMp4QualityChange = (idx: number) => {
    if (!mp4Qualities || !mp4Qualities[idx]) return;
    const target = mp4Qualities[idx];
    const v = videoRef.current;
    if (v && isFinite(v.currentTime) && v.currentTime > 0) {
      pendingSeekRef.current = v.currentTime;
    }
    setActiveMp4Quality(idx);
    setStreamError(null);
    setBuffering(true);
    setResolvedUrl(target.url);
    setSettingsOpen(false);
  };

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
    setSettingsOpen(false);
  };

  const handleCopyUrl = () => {
    try {
      navigator.clipboard.writeText(resolvedUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const badge =
    format !== 'embed'
      ? {
          format,
          label: format === 'hls' ? 'M3U8' : format.toUpperCase(),
          isDirect: true,
        }
      : getStreamFormatBadge(resolvedUrl);
  const safeSubtitles = Array.isArray(subtitles) ? subtitles : [];
  const hasMp4Qualities =
    format !== 'hls' &&
    format !== 'dash' &&
    Array.isArray(mp4Qualities) &&
    mp4Qualities.length > 1;
  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (bufferedEnd / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={showControlsTemporarily}
      onTouchStart={showControlsTemporarily}
      className="relative w-full h-full bg-black overflow-hidden select-none group"
    >
      <video
        ref={videoRef}
        poster={poster}
        playsInline
        preload="auto"
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          setControlsVisible(true);
        }}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => {
          setBuffering(false);
          onReadyRef.current?.();
        }}
        onLoadedData={() => {
          setBuffering(false);
          onReadyRef.current?.();
        }}
        onTimeUpdate={() => {
          const v = videoRef.current;
          if (!v) return;
          setCurrentTime(v.currentTime);
          if (v.buffered.length > 0) {
            setBufferedEnd(v.buffered.end(v.buffered.length - 1));
          }
        }}
        onDurationChange={() => {
          if (videoRef.current && isFinite(videoRef.current.duration)) {
            setDuration(videoRef.current.duration);
          }
        }}
        onError={() => {
          if (!hlsRef.current && !dashRef.current) {
            setStreamError(
              'This direct video URL failed to play. The host may require different codecs or CORS headers.'
            );
            setBuffering(false);
            onErrorRef.current?.();
          }
        }}
        className="w-full h-full object-contain bg-black cursor-pointer"
      >
        {safeSubtitles.map((sub, idx) => (
          <track
            key={`${sub.url}-${idx}`}
            kind="subtitles"
            label={sub.label || `Sub ${idx + 1}`}
            srcLang={sub.lang || 'en'}
            src={sub.url}
          />
        ))}
      </video>

      {/* Buffering Spinner */}
      {buffering && !streamError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 z-20">
          <Loader2 className="w-10 h-10 text-red-500 animate-spin" />
        </div>
      )}

      {/* Error Overlay */}
      {streamError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 backdrop-blur-md p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#111116] border border-red-500/30 p-5 text-center space-y-3 shadow-2xl">
            <AlertCircle className="w-9 h-9 text-red-400 mx-auto" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              Direct Stream Error ({badge.label})
            </h3>
            <p className="text-xs text-gray-300 leading-relaxed">
              {streamError}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? 'Copied URL' : 'Copy Stream URL'}</span>
              </button>
              <a
                href={resolvedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Direct</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls Overlay */}
      {!streamError && (
        <div
          className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/70 to-transparent pt-12 pb-3 px-3 sm:px-5 transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Seekbar */}
          <div className="relative w-full h-4 flex items-center group/seek mb-1.5">
            <div className="w-full h-1.5 group-hover/seek:h-2 bg-white/20 rounded-full overflow-hidden transition-all">
              <div
                className="h-full bg-white/30"
                style={{width: `${Math.min(100, bufferedPct)}%`}}
              />
              <div
                className="h-full bg-gradient-to-r from-[#ff2a2a] to-[#ef4444] -mt-1.5 group-hover/seek:-mt-2"
                style={{width: `${Math.min(100, progressPct)}%`}}
              />
            </div>
            <input
              type="range"
              aria-label="Seek video"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            {/* Left Controls */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? 'Pause' : 'Play'}
                className="p-1.5 rounded-lg text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {playing ? (
                  <Pause className="w-5 h-5 fill-white" />
                ) : (
                  <Play className="w-5 h-5 fill-white" />
                )}
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="p-1.5 rounded-lg text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
                  ) : (
                    <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="Volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="hidden sm:block w-16 accent-red-500 cursor-pointer"
                />
              </div>

              <span className="text-[11px] sm:text-xs font-mono text-gray-200 tabular-nums whitespace-nowrap">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>

              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold tracking-wider uppercase">
                {badge.label}
              </span>

              <span className="hidden lg:inline truncate text-xs text-white/70 font-medium max-w-[200px]">
                {title}
              </span>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1 sm:gap-2 relative">
              <button
                type="button"
                onClick={handleCopyUrl}
                title="Copy Direct Stream URL"
                aria-label="Copy Direct Stream URL"
                className="p-1.5 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((prev) => !prev)}
                  title="Quality, Audio & Speed"
                  aria-label="Player Settings"
                  className="p-1.5 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 bottom-10 w-56 rounded-xl bg-[#0e0e14]/95 border border-white/15 backdrop-blur-xl shadow-2xl p-2.5 space-y-2.5 z-50 text-xs">
                    {qualities.length > 0 && (
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">
                          Quality
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => handleQualityChange(-1)}
                            className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                              activeQuality === -1
                                ? 'bg-red-600 text-white'
                                : 'bg-white/10 text-gray-200 hover:bg-white/20'
                            }`}
                          >
                            Auto
                          </button>
                          {qualities.map((q) => (
                            <button
                              key={q.index}
                              type="button"
                              onClick={() => handleQualityChange(q.index)}
                              className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                                activeQuality === q.index
                                  ? 'bg-red-600 text-white'
                                  : 'bg-white/10 text-gray-200 hover:bg-white/20'
                              }`}
                            >
                              {q.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {audioTracks.length > 1 && (
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">
                          Audio Track
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {audioTracks.map((t) => (
                            <button
                              key={t.index}
                              type="button"
                              onClick={() => handleAudioTrackChange(t.index)}
                              className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                                activeAudioTrack === t.index
                                  ? 'bg-red-600 text-white'
                                  : 'bg-white/10 text-gray-200 hover:bg-white/20'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {hasMp4Qualities && mp4Qualities && (
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">
                          Quality
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {mp4Qualities.map((q, idx) => (
                            <button
                              key={`${q.label}-${idx}`}
                              type="button"
                              onClick={() => handleMp4QualityChange(idx)}
                              className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                                activeMp4Quality === idx
                                  ? 'bg-red-600 text-white'
                                  : 'bg-white/10 text-gray-200 hover:bg-white/20'
                              }`}
                            >
                              {q.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {safeSubtitles.length > 0 && (
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">
                          Subtitles
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => handleSubtitleChange(-1)}
                            className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                              activeSubtitle === -1
                                ? 'bg-red-600 text-white'
                                : 'bg-white/10 text-gray-200 hover:bg-white/20'
                            }`}
                          >
                            Off
                          </button>
                          {safeSubtitles.map((sub, idx) => (
                            <button
                              key={`${sub.label}-${idx}`}
                              type="button"
                              onClick={() => handleSubtitleChange(idx)}
                              className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                                activeSubtitle === idx
                                  ? 'bg-red-600 text-white'
                                  : 'bg-white/10 text-gray-200 hover:bg-white/20'
                              }`}
                            >
                              {sub.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">
                        Speed
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {[0.5, 1, 1.25, 1.5, 2].map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => handleSpeedChange(rate)}
                            className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                              playbackRate === rate
                                ? 'bg-red-600 text-white'
                                : 'bg-white/10 text-gray-200 hover:bg-white/20'
                            }`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={togglePiP}
                title="Picture in Picture"
                aria-label="Picture in Picture"
                className="hidden sm:inline-flex p-1.5 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <PictureInPicture2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                className="p-1.5 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <Maximize className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
