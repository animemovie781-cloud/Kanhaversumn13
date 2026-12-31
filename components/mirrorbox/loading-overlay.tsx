'use client';

import React from 'react';

export function LoadingOverlay({visible = true}: {visible?: boolean}) {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-[#030305]/85 backdrop-blur-md transition-opacity duration-500">
      <div className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-transparent via-[#7e22ce] to-[#3b82f6] animate-spin">
        <div className="absolute inset-1 bg-[#030305] rounded-full" />
      </div>
    </div>
  );
}
