import React from 'react';
import Link from 'next/link';
import {AlertTriangle, Home} from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#060910] text-white flex items-center justify-center p-4">
      <div className="text-center max-w-md bg-[#0e1424] border border-white/10 rounded-3xl p-8 shadow-2xl">
        <div className="w-16 h-16 bg-amber-500/10 text-amber-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h1 className="text-4xl font-black text-white mb-2">404</h1>
        <h2 className="text-xl font-bold text-gray-200 mb-2">Page Not Found</h2>
        <p className="text-xs text-gray-400 mb-6">
          The requested endpoint or media resource does not exist or has been
          moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs transition-all shadow-lg shadow-purple-600/30"
        >
          <Home className="w-4 h-4" />
          <span>Return to Homepage</span>
        </Link>
      </div>
    </div>
  );
}
