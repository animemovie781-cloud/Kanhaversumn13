'use client';

import React from 'react';
import {Send} from 'lucide-react';

export function LoadingOverlay({visible = true}: {visible?: boolean}) {
  if (!visible) return null;
  return (
    <div
      data-testid="loading-overlay"
      className="fixed inset-0 flex items-center justify-center z-50 bg-[#030305]/85 backdrop-blur-md transition-opacity duration-500"
    >
      <div className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-transparent via-[#7e22ce] to-[#3b82f6] animate-spin">
        <div className="absolute inset-1 bg-[#030305] rounded-full" />
      </div>
    </div>
  );
}

const DEFAULT_TELEGRAM_URL = 'https://t.me/toonstream';

export function RequestContentOverlay({
  title = 'Not Available',
  type = 'movie',
  telegramUrl = DEFAULT_TELEGRAM_URL,
}: {
  title?: string;
  type?: 'movie' | 'tv' | string;
  telegramUrl?: string;
}) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/85 backdrop-blur-sm z-[9999] p-2 sm:p-4 select-none animate-fadeIn overflow-hidden">
      <div className="relative w-auto max-w-[88%] sm:max-w-xs rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 text-center bg-gradient-to-br from-[#141419]/98 to-[#0a0a0f]/98 border border-white/10 shadow-2xl flex flex-col items-center justify-center animate-slideUp">
        <div className="w-9 h-9 sm:w-12 sm:h-12 mb-1.5 sm:mb-2.5 bg-blue-500/15 border border-blue-500/30 rounded-xl sm:rounded-2xl flex items-center justify-center text-[#0088cc] shadow-md shrink-0">
          <Send className="w-4 h-4 sm:w-6 sm:h-6 transform -rotate-12" />
        </div>
        <h2 className="text-sm sm:text-lg font-bold text-white mb-2 sm:mb-3.5 tracking-tight leading-tight">
          {title}
        </h2>
        <a
          href={telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 py-1.5 sm:py-2.5 px-3.5 sm:px-5 rounded-xl sm:rounded-2xl bg-[#0088cc] hover:bg-[#0099e6] active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-md shadow-sky-600/30 transition-all duration-200 cursor-pointer whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>
            Request{' '}
            {type === 'movie'
              ? 'Movie'
              : type === 'tv'
                ? 'Episode'
                : 'Content'}
          </span>
        </a>
      </div>
    </div>
  );
}
