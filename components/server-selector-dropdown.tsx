'use client';

import React, {useState, useMemo} from 'react';
import {
  Layers,
  LayoutGrid,
  X,
  Check,
  Play,
  Zap,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import {
  formatServerLabel,
  getStreamFormatBadge,
  type StreamItem,
} from '@/lib/mirrorbox-utils';
import type {ExtractorStats} from '@/hooks/use-extracted-streams';

type ProviderTab =
  | 'all'
  | 'direct'
  | 'animesalt'
  | 'desidub'
  | 'anikoto'
  | 'toonstream';

interface IndexedStream {
  stream: StreamItem;
  originalIndex: number;
}

interface ServerSelectorDropdownProps {
  streams: StreamItem[];
  selectedIndex: number;
  dropdownOpen: boolean;
  dropdownClosing: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSelectServer: (index: number) => void;
  extracting?: boolean;
  extractStats?: ExtractorStats | null;
  onReextract?: () => void;
}

export function ServerSelectorDropdown({
  streams,
  selectedIndex,
  dropdownOpen,
  dropdownClosing,
  onOpen,
  onClose,
  onSelectServer,
  extracting,
  extractStats,
  onReextract,
}: ServerSelectorDropdownProps) {
  const [activeTab, setActiveTab] = useState<ProviderTab>('all');

  const {
    allItems,
    directItems,
    animeSaltItems,
    desiDubItems,
    aniKotoItems,
    toonStreamItems,
  } = useMemo(() => {
    const allList: IndexedStream[] = [];
    const directList: IndexedStream[] = [];
    const asList: IndexedStream[] = [];
    const ddList: IndexedStream[] = [];
    const akList: IndexedStream[] = [];
    const tsList: IndexedStream[] = [];

    streams.forEach((s, idx) => {
      const item = {stream: s, originalIndex: idx};
      allList.push(item);

      const badge =
        s.format && s.format !== 'embed'
          ? {
              format: s.format,
              label:
                s.format === 'hls'
                  ? 'M3U8'
                  : s.format === 'dash'
                    ? 'DASH'
                    : s.format.toUpperCase(),
              isDirect: true,
            }
          : getStreamFormatBadge(s.link);
      if (badge.isDirect) {
        directList.push(item);
      }

      const src = (s.source || '').toLowerCase();
      const link = (s.link || '').toLowerCase();
      if (src === 'direct') {
        // Already included in directList and allList
      } else if (
        src.includes('anikoto') ||
        src.includes('koto') ||
        link.includes('anikoto')
      ) {
        akList.push(item);
      } else if (src.includes('desidub') || link.includes('desidub')) {
        ddList.push(item);
      } else if (src.includes('toon') || link.includes('toonstream')) {
        tsList.push(item);
      } else {
        asList.push(item);
      }
    });

    return {
      allItems: allList,
      directItems: directList,
      animeSaltItems: asList,
      desiDubItems: ddList,
      aniKotoItems: akList,
      toonStreamItems: tsList,
    };
  }, [streams]);

  const displayedItems = useMemo(() => {
    switch (activeTab) {
      case 'direct':
        return directItems;
      case 'animesalt':
        return animeSaltItems;
      case 'desidub':
        return desiDubItems;
      case 'anikoto':
        return aniKotoItems;
      case 'toonstream':
        return toonStreamItems;
      case 'all':
      default:
        return allItems;
    }
  }, [
    activeTab,
    allItems,
    directItems,
    animeSaltItems,
    desiDubItems,
    aniKotoItems,
    toonStreamItems,
  ]);

  const tabs: Array<{
    id: ProviderTab;
    label: string;
    count: number;
    renderIcon: () => React.ReactNode;
  }> = [
    {
      id: 'all',
      label: 'All Servers',
      count: allItems.length,
      renderIcon: () => (
        <LayoutGrid className="w-3.5 h-3.5 text-white shrink-0" />
      ),
    },
    ...(directItems.length > 0
      ? [
          {
            id: 'direct' as const,
            label: 'Direct (M3U8/MPD/MP4)',
            count: directItems.length,
            renderIcon: () => (
              <span className="w-4 h-4 rounded-[5px] bg-[#10b981] flex items-center justify-center shrink-0 shadow-[0_0_6px_rgba(16,185,129,0.65)]">
                <Zap className="w-2.5 h-2.5 text-white fill-white" />
              </span>
            ),
          },
        ]
      : []),
    {
      id: 'animesalt',
      label: 'AnimeSalt',
      count: animeSaltItems.length,
      renderIcon: () => (
        <span className="w-4 h-4 rounded-[5px] bg-[#e50914] flex items-center justify-center shrink-0 shadow-[0_0_6px_rgba(229,9,20,0.6)]">
          <Play className="w-2.5 h-2.5 text-white fill-white ml-0.5" />
        </span>
      ),
    },
    {
      id: 'desidub',
      label: 'DesiDubAnime',
      count: desiDubItems.length,
      renderIcon: () => (
        <span className="w-4 h-4 rounded-[5px] bg-[#9333ea] flex items-center justify-center shrink-0 shadow-[0_0_6px_rgba(147,51,234,0.6)]">
          <span className="text-[9px] font-black text-white leading-none">
            D
          </span>
        </span>
      ),
    },
    {
      id: 'anikoto',
      label: 'Anikoto',
      count: aniKotoItems.length,
      renderIcon: () => (
        <span className="w-4 h-4 rounded-[5px] bg-[#f97316] flex items-center justify-center shrink-0 shadow-[0_0_6px_rgba(249,115,22,0.6)]">
          <span className="text-[9px] font-black text-white leading-none">
            A
          </span>
        </span>
      ),
    },
    {
      id: 'toonstream',
      label: 'ToonStream',
      count: toonStreamItems.length,
      renderIcon: () => (
        <span className="w-4 h-4 rounded-[5px] bg-[#2563eb] flex items-center justify-center shrink-0 shadow-[0_0_6px_rgba(37,99,235,0.6)]">
          <Play className="w-2.5 h-2.5 text-white fill-white ml-0.5" />
        </span>
      ),
    },
  ];

  return (
    <div className="relative">
      {!dropdownOpen && (
        <button
          type="button"
          onClick={onOpen}
          className="flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#0b0b0e]/85 hover:bg-[#14141a]/95 text-white border border-white/10 hover:border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.65)] transition-all duration-150 cursor-pointer"
          title="Select Stream Server & Audio Language"
          aria-label="Select Stream Server & Audio Language"
        >
          <Layers className="w-5 h-5 sm:w-5.5 sm:h-5.5 text-white" />
        </button>
      )}

      {dropdownOpen && (
        <div
          className={`absolute right-0 top-0 w-[310px] sm:w-[440px] max-w-[calc(100vw-1.5rem)] flex flex-col rounded-[22px] bg-[#0a0a0d]/92 border border-white/15 backdrop-blur-2xl shadow-[0_24px_60px_rgba(0,0,0,0.9)] z-50 overflow-hidden ${
            dropdownClosing
              ? 'animate-playerDropdownClose'
              : 'animate-playerDropdown'
          }`}
        >
          {/* Decorative Bottom-Right Crimson Wave Glow */}
          <div className="pointer-events-none absolute -bottom-10 -right-10 w-48 h-28 bg-gradient-to-tl from-[#ef4444]/35 via-[#991b1b]/20 to-transparent blur-xl rounded-full z-0" />
          <svg
            className="pointer-events-none absolute bottom-0 right-0 w-44 h-16 opacity-60 z-0"
            viewBox="0 0 200 70"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M0 70C60 70 85 35 140 45C175 51 190 25 200 10V70H0Z"
              fill="url(#crimsonWave)"
            />
            <defs>
              <linearGradient
                id="crimsonWave"
                x1="100"
                y1="10"
                x2="180"
                y2="70"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#ef4444" stopOpacity="0.45" />
                <stop offset="1" stopColor="#7f1d1d" stopOpacity="0.1" />
              </linearGradient>
            </defs>
          </svg>

          {/* Header */}
          <div className="relative z-10 shrink-0 px-4 sm:px-5 pt-3.5 sm:pt-4 pb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <Layers className="w-5 h-5 sm:w-6 sm:h-6 text-white stroke-[2.2] shrink-0" />
              <span className="text-[16px] sm:text-[19px] font-bold tracking-tight text-white tabular-nums truncate">
                Servers ({streams.length})
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {onReextract && (
                <button
                  type="button"
                  onClick={onReextract}
                  disabled={!!extracting}
                  className="p-1.5 rounded-full text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  title="Re-extract direct streams (HLS / DASH / MP4)"
                  aria-label="Re-extract direct streams"
                >
                  {extracting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 -mr-1 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                title="Close"
                aria-label="Close server list"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>

          {/* Extractor Format Summary */}
          {(extracting || (extractStats && extractStats.total > 0)) && (
            <div className="relative z-10 shrink-0 px-4 sm:px-5 pb-2 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-semibold">
              {extracting ? (
                <span className="flex items-center gap-1.5 text-emerald-300/90">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Extracting HLS / DASH / MP4 streams...
                </span>
              ) : extractStats ? (
                <div className="flex items-center gap-1.5 flex-wrap text-white/70">
                  <span className="text-emerald-300">
                    {extractStats.extracted + extractStats.direct} Direct
                  </span>
                  {extractStats.byFormat.hls > 0 && (
                    <span className="text-white/55">
                      • {extractStats.byFormat.hls} HLS
                    </span>
                  )}
                  {extractStats.byFormat.dash > 0 && (
                    <span className="text-white/55">
                      • {extractStats.byFormat.dash} DASH
                    </span>
                  )}
                  {extractStats.byFormat.mp4 > 0 && (
                    <span className="text-white/55">
                      • {extractStats.byFormat.mp4} MP4
                    </span>
                  )}
                  <span className="text-white/40">
                    • {extractStats.fallback} Embed
                  </span>
                </div>
              ) : null}
            </div>
          )}

          {/* Source Category Pill Tabs */}
          <div className="relative z-10 shrink-0 px-3.5 sm:px-4 pb-2.5">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {tabs.map((tab) => {
                const isSelected = activeTab === tab.id;
                const isEmpty = tab.id !== 'all' && tab.count === 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`group shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all duration-200 cursor-pointer select-none ${
                      isSelected
                        ? 'bg-gradient-to-b from-[#ff2a2a] to-[#d60000] text-white border border-[#ff7a7a]/80 shadow-[0_0_16px_rgba(239,68,68,0.65)]'
                        : isEmpty
                          ? 'bg-[#121216]/70 hover:bg-[#1c1c24] text-white/45 hover:text-white/75 border border-white/10'
                          : 'bg-[#15151a]/90 hover:bg-[#22222a] text-white/85 hover:text-white border border-white/15'
                    }`}
                  >
                    {tab.renderIcon()}
                    <span className="whitespace-nowrap">{tab.label}</span>
                    {tab.id !== 'all' && tab.count > 0 && (
                      <span
                        className={`text-[10px] font-bold tabular-nums px-1.5 py-0.2 rounded-full ${
                          isSelected
                            ? 'bg-black/25 text-white'
                            : 'bg-white/10 text-white/75'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filtered Server List */}
          <div className="relative z-10 overflow-y-auto max-h-[210px] sm:max-h-[240px] px-3.5 sm:px-4 pb-4 pt-1 space-y-2 overscroll-contain">
            {displayedItems.length > 0 ? (
              displayedItems.map(({stream, originalIndex}, idx) => {
                const isActive = originalIndex === selectedIndex;
                const displayNum =
                  activeTab === 'all' ? originalIndex + 1 : idx + 1;
                const formatBadge =
                  stream.format && stream.format !== 'embed'
                    ? {
                        format: stream.format,
                        label:
                          stream.format === 'hls'
                            ? 'M3U8'
                            : stream.format === 'dash'
                              ? 'DASH'
                              : stream.format.toUpperCase(),
                        isDirect: true,
                      }
                    : getStreamFormatBadge(stream.link);

                return (
                  <button
                    type="button"
                    key={`${stream.source || 'srv'}-${stream.link}-${originalIndex}`}
                    onClick={() => onSelectServer(originalIndex)}
                    className={`group w-full text-left px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl flex items-center justify-between gap-2.5 transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#450a0a]/90 via-[#691313]/75 to-[#2c0707]/90 border border-[#ff3333] shadow-[0_0_18px_rgba(239,68,68,0.4),inset_0_0_12px_rgba(239,68,68,0.22)] text-white'
                        : 'bg-[#16161b]/85 hover:bg-[#1f1f27]/95 border border-white/10 hover:border-white/20 text-white/90 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isActive ? (
                        <span className="w-5 h-5 rounded-full bg-[#ef4444]/30 border border-[#ff6b6b]/80 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(239,68,68,0.85)]">
                          <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-[#ef4444] to-[#fb923c]" />
                        </span>
                      ) : (
                        <span className="w-5 h-5 rounded-full border-[1.5px] border-white/35 group-hover:border-white/60 shrink-0 transition-colors" />
                      )}
                      <span className="truncate text-[13px] sm:text-[15px] font-bold tracking-wide">
                        {formatServerLabel(stream, idx)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider uppercase border ${
                          formatBadge.isDirect
                            ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                            : 'bg-white/5 border-white/10 text-white/50'
                        }`}
                      >
                        {formatBadge.label}
                      </span>
                      <span
                        className={`text-xs sm:text-sm font-semibold tabular-nums ${
                          isActive
                            ? 'text-white/95'
                            : 'text-white/65 group-hover:text-white/90'
                        }`}
                      >
                        #{displayNum}
                      </span>
                      {isActive && (
                        <span className="w-5 h-5 rounded-full bg-gradient-to-b from-[#ff3b3b] to-[#dc2626] flex items-center justify-center shadow-[0_0_10px_rgba(239,68,68,0.85)]">
                          <Check className="w-3 h-3 text-white stroke-[3]" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="py-6 px-3 text-center rounded-xl bg-[#141419]/80 border border-white/10">
                <p className="text-xs sm:text-sm text-white/60 font-medium">
                  No video servers available for this provider.
                </p>
                {activeTab !== 'all' && allItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('all')}
                    className="mt-2.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer"
                  >
                    Show All Servers ({allItems.length})
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
