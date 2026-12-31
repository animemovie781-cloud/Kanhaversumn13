'use client';

import React from 'react';

export function AutoUpdateIcon({
  className = 'w-12 h-12 sm:w-14 sm:h-14',
}: {
  className?: string;
}) {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_0_12px_rgba(6,182,212,0.45)]"
      >
        <defs>
          <linearGradient id="auGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00F2FE" />
            <stop offset="100%" stopColor="#4FACFE" />
          </linearGradient>
          <linearGradient id="auGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8A2BE2" />
            <stop offset="100%" stopColor="#00E5FF" />
          </linearGradient>
          <radialGradient id="auGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00F2FE" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#00F2FE" stopOpacity="0" />
          </radialGradient>
        </defs>
        <style>{`
          @keyframes flaticonSpinCW {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          @keyframes flaticonPulseDot {
            0%, 100% { transform: scale(1); opacity: 0.8; }
            50% { transform: scale(1.3); opacity: 1; }
          }
          @keyframes flaticonOrbit {
            0% { transform: rotate(0deg) translateX(21px) rotate(0deg); }
            100% { transform: rotate(360deg) translateX(21px) rotate(-360deg); }
          }
          .animate-spin-cw {
            transform-origin: 32px 32px;
            animation: flaticonSpinCW 4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }
          .animate-pulse-core {
            transform-origin: 32px 32px;
            animation: flaticonPulseDot 2s ease-in-out infinite;
          }
          .animate-orbit-sparkle {
            transform-origin: 32px 32px;
            animation: flaticonOrbit 3s linear infinite;
          }
        `}</style>
        <circle cx="32" cy="32" r="28" fill="url(#auGlow)" />
        <g className="animate-spin-cw">
          <path
            d="M 32 11 A 21 21 0 0 1 53 32"
            stroke="url(#auGrad1)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <polygon points="53,24 53,35 43,33" fill="#00F2FE" />
          <path
            d="M 32 53 A 21 21 0 0 1 11 32"
            stroke="url(#auGrad2)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <polygon points="11,40 11,29 21,31" fill="#8A2BE2" />
        </g>
        <g className="animate-pulse-core">
          <circle
            cx="32"
            cy="32"
            r="8"
            fill="#0b1020"
            stroke="url(#auGrad1)"
            strokeWidth="2.5"
          />
          <circle cx="32" cy="32" r="4" fill="#00E5FF" />
        </g>
        <g className="animate-orbit-sparkle">
          <circle cx="32" cy="32" r="2.5" fill="#FFFFFF" />
        </g>
        <g transform="translate(48, 6)">
          <circle
            cx="4"
            cy="4"
            r="4"
            fill="#00F2FE"
            opacity="0.4"
            className="animate-ping"
          />
          <circle cx="4" cy="4" r="3" fill="#00F2FE" />
        </g>
      </svg>
    </div>
  );
}

export function ResponsiveIcon({
  className = 'w-12 h-12 sm:w-14 sm:h-14',
}: {
  className?: string;
}) {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_0_12px_rgba(168,85,247,0.45)]"
      >
        <defs>
          <linearGradient id="screenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#312e81" />
          </linearGradient>
          <linearGradient id="phoneGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
          <linearGradient
            id="phoneScreenGrad"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#1e1b4b" />
          </linearGradient>
        </defs>
        <style>{`
          @keyframes flaticonPhoneFloat {
            0%, 100% { transform: translateY(0px) rotate(0deg); }
            50% { transform: translateY(-4px) rotate(-3deg); }
          }
          @keyframes flaticonWifiPing {
            0% { opacity: 0.2; transform: scale(0.9); }
            50% { opacity: 1; transform: scale(1.05); }
            100% { opacity: 0.2; transform: scale(0.9); }
          }
          @keyframes flaticonPlayPulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.2); }
          }
          .animate-flaticon-phone {
            transform-origin: 46px 44px;
            animation: flaticonPhoneFloat 3s ease-in-out infinite;
          }
          .animate-wifi-wave-1 {
            transform-origin: 20px 10px;
            animation: flaticonWifiPing 2s ease-in-out infinite;
          }
          .animate-wifi-wave-2 {
            transform-origin: 20px 10px;
            animation: flaticonWifiPing 2s ease-in-out 0.4s infinite;
          }
          .animate-play-pulse {
            transform-origin: 46px 40px;
            animation: flaticonPlayPulse 2s ease-in-out infinite;
          }
        `}</style>
        <g id="monitor">
          <path d="M 20 46 L 24 40 L 16 40 Z" fill="#475569" opacity="0.6" />
          <rect x="12" y="46" width="16" height="3" rx="1.5" fill="#64748b" />
          <rect
            x="6"
            y="16"
            width="36"
            height="24"
            rx="4"
            fill="#0f172a"
            stroke="#475569"
            strokeWidth="2"
          />
          <rect
            x="8"
            y="18"
            width="32"
            height="18"
            rx="2"
            fill="url(#screenGrad)"
          />
          <polygon points="21,24 21,30 27,27" fill="#C084FC" opacity="0.9" />
          <line
            x1="10"
            y1="33"
            x2="28"
            y2="33"
            stroke="#818CF8"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="28"
            y1="33"
            x2="38"
            y2="33"
            stroke="#334155"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
        <g id="phone" className="animate-flaticon-phone">
          <rect
            x="36"
            y="24"
            width="20"
            height="34"
            rx="4.5"
            fill="url(#phoneGrad)"
          />
          <rect
            x="37.5"
            y="26"
            width="17"
            height="28"
            rx="3"
            fill="url(#phoneScreenGrad)"
            stroke="#C084FC"
            strokeWidth="0.8"
          />
          <rect x="43" y="27" width="6" height="1.2" rx="0.6" fill="#A855F7" />
          <g className="animate-play-pulse">
            <polygon points="44,37 44,43 50,40" fill="#E879F9" />
          </g>
          <line
            x1="42"
            y1="52"
            x2="50"
            y2="52"
            stroke="#A855F7"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
        <g id="wifi-waves" transform="translate(6, 6)">
          <path
            d="M 2 8 A 8 8 0 0 1 14 8"
            fill="none"
            stroke="#C084FC"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="animate-wifi-wave-1"
          />
          <path
            d="M 5 11 A 4 4 0 0 1 11 11"
            fill="none"
            stroke="#E879F9"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="animate-wifi-wave-2"
          />
          <circle cx="8" cy="13" r="1.2" fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
}

export function HighQualityIcon({
  className = 'w-12 h-12 sm:w-14 sm:h-14',
}: {
  className?: string;
}) {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_0_12px_rgba(245,158,11,0.5)]"
      >
        <defs>
          <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <linearGradient id="badgeRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <clipPath id="badgeClip">
            <polygon points="32,20 45,26 45,42 32,48 19,42 19,26" />
          </clipPath>
        </defs>
        <style>{`
          @keyframes flaticonSparkleLarge {
            0%, 100% { transform: scale(1) rotate(0deg); opacity: 0.9; }
            50% { transform: scale(1.35) rotate(45deg); opacity: 1; }
          }
          @keyframes flaticonSparkleSmall {
            0%, 100% { transform: scale(0.8) rotate(0deg); opacity: 0.7; }
            50% { transform: scale(1.25) rotate(-45deg); opacity: 1; }
          }
          @keyframes flaticonBadgeTilt {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-3px); }
          }
          @keyframes flaticonGleam {
            0% { transform: translateX(-35px) rotate(25deg); opacity: 0; }
            40% { opacity: 0.6; }
            80%, 100% { transform: translateX(35px) rotate(25deg); opacity: 0; }
          }
          .animate-flaticon-badge {
            transform-origin: 32px 34px;
            animation: flaticonBadgeTilt 3s ease-in-out infinite;
          }
          .animate-sparkle-1 {
            transform-origin: 48px 14px;
            animation: flaticonSparkleLarge 2s ease-in-out infinite;
          }
          .animate-sparkle-2 {
            transform-origin: 14px 44px;
            animation: flaticonSparkleSmall 2.2s ease-in-out 0.6s infinite;
          }
          .animate-sparkle-3 {
            transform-origin: 52px 42px;
            animation: flaticonSparkleSmall 1.8s ease-in-out 1.1s infinite;
          }
          .animate-gleam {
            animation: flaticonGleam 3s ease-in-out infinite;
          }
        `}</style>
        <g className="animate-flaticon-badge">
          <polygon
            points="32,16 49,24 49,44 32,52 15,44 15,24"
            fill="url(#goldGrad)"
            stroke="url(#badgeRim)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon
            points="32,20 45,26 45,42 32,48 19,42 19,26"
            fill="#0f172a"
            stroke="#FBBF24"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <text
            x="32"
            y="38"
            textAnchor="middle"
            fill="#FDE047"
            fontSize="15"
            fontWeight="900"
            fontFamily="sans-serif"
            letterSpacing="0.5"
          >
            4K
          </text>
          <g clipPath="url(#badgeClip)">
            <rect
              x="28"
              y="16"
              width="6"
              height="38"
              fill="#FFFFFF"
              opacity="0.3"
              className="animate-gleam"
            />
          </g>
        </g>
        <g className="animate-sparkle-1">
          <path
            d="M 48 8 Q 48 14 54 14 Q 48 14 48 20 Q 48 14 42 14 Q 48 14 48 8 Z"
            fill="#FDE047"
          />
          <circle cx="48" cy="14" r="1.5" fill="#FFFFFF" />
        </g>
        <g className="animate-sparkle-2">
          <path
            d="M 14 38 Q 14 44 20 44 Q 14 44 14 50 Q 14 44 8 44 Q 14 44 14 38 Z"
            fill="#FBBF24"
          />
          <circle cx="14" cy="44" r="1" fill="#FFFFFF" />
        </g>
        <g className="animate-sparkle-3">
          <path
            d="M 52 38 Q 52 42 56 42 Q 52 42 52 46 Q 52 42 48 42 Q 52 42 52 38 Z"
            fill="#FDE047"
          />
        </g>
      </svg>
    </div>
  );
}

export function FastServersIcon({
  className = 'w-12 h-12 sm:w-14 sm:h-14',
}: {
  className?: string;
}) {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_0_12px_rgba(16,185,129,0.5)]"
      >
        <defs>
          <linearGradient id="serverGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#064e3b" />
            <stop offset="50%" stopColor="#047857" />
            <stop offset="100%" stopColor="#065f46" />
          </linearGradient>
          <linearGradient id="serverGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#065f46" />
            <stop offset="50%" stopColor="#059669" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>
          <linearGradient id="boltGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#EAB308" />
          </linearGradient>
        </defs>
        <style>{`
          @keyframes flaticonBlinkLED1 {
            0%, 100% { fill: #34D399; opacity: 1; filter: drop-shadow(0 0 3px #34D399); }
            50% { fill: #064E3B; opacity: 0.3; filter: none; }
          }
          @keyframes flaticonBlinkLED2 {
            0%, 100% { fill: #064E3B; opacity: 0.3; filter: none; }
            50% { fill: #38BDF8; opacity: 1; filter: drop-shadow(0 0 3px #38BDF8); }
          }
          @keyframes flaticonBoltSurge {
            0%, 100% { transform: scale(1) translateY(0); filter: drop-shadow(0 0 6px #FACC15); }
            50% { transform: scale(1.15) translateY(-2px); filter: drop-shadow(0 0 12px #FACC15); }
          }
          .animate-led-1 { animation: flaticonBlinkLED1 1.2s infinite; }
          .animate-led-2 { animation: flaticonBlinkLED2 1.2s infinite; }
          .animate-bolt {
            transform-origin: 46px 20px;
            animation: flaticonBoltSurge 1.8s ease-in-out infinite;
          }
        `}</style>
        <g id="rack-top">
          <rect
            x="10"
            y="14"
            width="38"
            height="13"
            rx="3.5"
            fill="url(#serverGrad1)"
            stroke="#10B981"
            strokeWidth="1.5"
          />
          <circle cx="15" cy="20.5" r="2" className="animate-led-1" />
          <circle cx="21" cy="20.5" r="2" className="animate-led-2" />
          <line
            x1="28"
            y1="18.5"
            x2="42"
            y2="18.5"
            stroke="#34D399"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.6"
          />
          <line
            x1="28"
            y1="22.5"
            x2="38"
            y2="22.5"
            stroke="#34D399"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.6"
          />
        </g>
        <g id="rack-mid">
          <rect
            x="10"
            y="30"
            width="38"
            height="13"
            rx="3.5"
            fill="url(#serverGrad2)"
            stroke="#10B981"
            strokeWidth="1.5"
          />
          <circle cx="15" cy="36.5" r="2" className="animate-led-2" />
          <circle cx="21" cy="36.5" r="2" className="animate-led-1" />
          <line
            x1="28"
            y1="34.5"
            x2="42"
            y2="34.5"
            stroke="#34D399"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.6"
          />
          <line
            x1="28"
            y1="38.5"
            x2="36"
            y2="38.5"
            stroke="#34D399"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.6"
          />
        </g>
        <g id="rack-bot">
          <rect
            x="10"
            y="46"
            width="38"
            height="13"
            rx="3.5"
            fill="url(#serverGrad1)"
            stroke="#10B981"
            strokeWidth="1.5"
          />
          <circle cx="15" cy="52.5" r="2" className="animate-led-1" />
          <circle cx="21" cy="52.5" r="2" className="animate-led-2" />
          <line
            x1="28"
            y1="50.5"
            x2="42"
            y2="50.5"
            stroke="#34D399"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.6"
          />
          <line
            x1="28"
            y1="54.5"
            x2="40"
            y2="54.5"
            stroke="#34D399"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.6"
          />
        </g>
        <g className="animate-bolt">
          <polygon
            points="51,8 39,24 47,24 43,38 57,20 49,20"
            fill="url(#boltGrad)"
            stroke="#FEF08A"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}

export function DownloadFeatureIcon({
  className = 'w-12 h-12 sm:w-14 sm:h-14',
}: {
  className?: string;
}) {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_0_12px_rgba(59,130,246,0.5)]"
      >
        <defs>
          <linearGradient id="cloudGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
          <linearGradient id="arrowGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>
        <style>{`
          @keyframes flaticonArrowDrop {
            0% { transform: translateY(-10px); opacity: 0; }
            30% { opacity: 1; }
            70% { transform: translateY(6px); opacity: 1; }
            100% { transform: translateY(14px); opacity: 0; }
          }
          @keyframes flaticonTrayPulse {
            0%, 100% { transform: scale(1); opacity: 0.8; }
            50% { transform: scale(1.08); opacity: 1; }
          }
          @keyframes flaticonSpeedStreak {
            0% { transform: translateY(-6px); opacity: 0; }
            50% { opacity: 0.8; }
            100% { transform: translateY(10px); opacity: 0; }
          }
          .animate-download-arrow {
            animation: flaticonArrowDrop 1.8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }
          .animate-tray-bounce {
            transform-origin: 32px 55px;
            animation: flaticonTrayPulse 1.8s ease-in-out infinite;
          }
          .animate-streak-1 {
            animation: flaticonSpeedStreak 1.4s linear infinite;
          }
          .animate-streak-2 {
            animation: flaticonSpeedStreak 1.4s linear 0.4s infinite;
          }
        `}</style>
        <path
          d="M 22 28 A 9 9 0 0 1 39 23 A 11 11 0 0 1 50 34 A 7 7 0 0 1 47 41 L 18 41 A 8 8 0 0 1 22 28 Z"
          fill="url(#cloudGrad)"
          stroke="#60A5FA"
          strokeWidth="1.8"
        />
        <line
          x1="13"
          y1="36"
          x2="13"
          y2="44"
          stroke="#38BDF8"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="animate-streak-1"
        />
        <line
          x1="52"
          y1="34"
          x2="52"
          y2="42"
          stroke="#60A5FA"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="animate-streak-2"
        />
        <g className="animate-download-arrow">
          <path
            d="M 32 24 L 32 43 M 24 37 L 32 45 L 40 37"
            stroke="url(#arrowGrad)"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className="animate-tray-bounce">
          <path
            d="M 18 51 L 22 55 L 42 55 L 46 51"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="26"
            y1="58"
            x2="38"
            y2="58"
            stroke="#60A5FA"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.6"
          />
        </g>
        <g transform="translate(42, 10)">
          <rect
            x="0"
            y="0"
            width="18"
            height="9"
            rx="4.5"
            fill="#2563EB"
            stroke="#60A5FA"
            strokeWidth="0.8"
          />
          <text
            x="9"
            y="7"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="6.5"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            FAST
          </text>
        </g>
      </svg>
    </div>
  );
}
