import React from 'react';
import { interpolate, spring } from 'remotion';

export type ArtworkKind =
  | 'eiffel-paris'
  | 'cafe-espresso'
  | 'globe-earth'
  | 'city-horizon'
  | 'sprout-harvest'
  | 'neural-circuit'
  | 'rocket-launch'
  | 'vinyl-sound'
  | 'mountain-peak'
  | 'compass-journey'
  | 'heart-community'
  | 'checkmark-seal'
  | 'abstract-waves'
  | 'camera-lens';

interface ArtworkProps {
  kind?: string;
  frame: number;
  fps: number;
  accentColor?: string;
  secondaryColor?: string;
  inkColor?: string;
  size?: number;
}

/**
 * Rich, multi-layered animated SVG illustrations tailored to the scene subject.
 * Works cleanly on light studio, vibrant color-block, warm editorial, and dark canvases.
 */
export const MotionArtwork: React.FC<ArtworkProps> = ({
  kind = 'abstract-waves',
  frame,
  fps,
  accentColor = '#ef233c',
  secondaryColor = '#f59e0b',
  inkColor = '#0f172a',
  size = 440,
}) => {
  const pulse = Math.sin(frame / 18);
  const floatY = Math.sin(frame / 22) * 8;
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });

  switch (kind) {
    case 'eiffel-paris':
      return (
        <svg width={size} height={size} viewBox="0 0 400 400" style={{ transform: `scale(${0.92 + enter * 0.08})` }}>
          <defs>
            <linearGradient id="parisSun" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={secondaryColor} stopOpacity="0.95" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.8" />
            </linearGradient>
          </defs>
          {/* Warm Sun Halo */}
          <circle cx="200" cy="185" r={125 + pulse * 4} fill="url(#parisSun)" opacity="0.22" />
          <circle cx="200" cy="185" r="88" fill="url(#parisSun)" opacity="0.88" />
          {/* Eiffel Silhouette */}
          <path
            d="M196 48 L204 48 L210 130 L234 250 L278 335 L245 335 L228 296 L172 296 L155 335 L122 335 L166 250 L190 130 Z"
            fill={inkColor}
          />
          {/* Tower Arch */}
          <path d="M174 335 Q200 285 226 335 Z" fill={secondaryColor} opacity="0.85" />
          {/* Observation Decks */}
          <rect x="176" y="185" width="48" height="8" rx="3" fill={inkColor} />
          <rect x="164" y="246" width="72" height="9" rx="3" fill={inkColor} />
          {/* Seine Ripples */}
          <path
            d={`M50 355 Q125 ${348 + pulse * 3} 200 355 T350 355`}
            stroke={accentColor}
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={`M85 372 Q150 ${367 - pulse * 3} 215 372 T320 372`}
            stroke={secondaryColor}
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      );

    case 'cafe-espresso':
      return (
        <svg width={size} height={size} viewBox="0 0 400 400" style={{ transform: `translateY(${floatY * 0.5}px)` }}>
          <circle cx="200" cy="215" r="135" fill={secondaryColor} opacity="0.14" />
          {/* Animated Steam Curls */}
          {[155, 200, 245].map((cx, i) => {
            const offset = ((frame * 1.4 + i * 24) % 70) / 70;
            const steamOp = Math.sin(offset * Math.PI) * 0.85;
            return (
              <path
                key={i}
                d={`M${cx} ${155 - offset * 48} Q${cx - 14} ${135 - offset * 48} ${cx + 6} ${115 - offset * 48} T${cx} ${85 - offset * 48}`}
                stroke={accentColor}
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
                opacity={steamOp}
              />
            );
          })}
          {/* Cup Body */}
          <path
            d="M115 175 L285 175 L270 278 C266 305 242 320 200 320 C158 320 134 305 130 278 Z"
            fill={inkColor}
          />
          {/* Handle */}
          <path d="M278 195 C322 195 322 260 272 265" stroke={inkColor} strokeWidth="16" fill="none" strokeLinecap="round" />
          {/* Coffee Crema */}
          <ellipse cx="200" cy="175" rx="85" ry="18" fill={secondaryColor} />
          {/* Saucer */}
          <ellipse cx="200" cy="332" rx="125" ry="16" fill={accentColor} opacity="0.85" />
        </svg>
      );

    case 'globe-earth': {
      const rot = (frame * 1.2) % 360;
      return (
        <svg width={size} height={size} viewBox="0 0 400 400">
          <defs>
            <radialGradient id="earthGrad" cx="38%" cy="35%" r="65%">
              <stop offset="0%" stopColor={accentColor} />
              <stop offset="55%" stopColor={secondaryColor} stopOpacity="0.85" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
          </defs>
          <circle cx="200" cy="200" r="145" fill="url(#earthGrad)" opacity="0.95" />
          {/* Meridians */}
          <ellipse cx="200" cy="200" rx={Math.abs(Math.cos((rot * Math.PI) / 180)) * 145} ry="145" fill="none" stroke="#ffffff" strokeWidth="2.5" opacity="0.35" />
          <ellipse cx="200" cy="200" rx="145" ry="52" fill="none" stroke="#ffffff" strokeWidth="2" opacity="0.3" />
          <ellipse cx="200" cy="200" rx="145" ry="102" fill="none" stroke="#ffffff" strokeWidth="2" opacity="0.2" />
          {/* Stylized Continents */}
          <path
            d="M140 120 Q175 105 205 135 Q235 160 210 205 Q190 250 155 235 Q125 210 140 120 Z"
            fill="#ffffff"
            opacity="0.28"
          />
          <path
            d="M235 150 Q275 145 295 185 Q280 235 245 225 Q225 190 235 150 Z"
            fill="#ffffff"
            opacity="0.24"
          />
        </svg>
      );
    }

    case 'city-horizon':
      return (
        <svg width={size} height={size} viewBox="0 0 400 400">
          <rect x="20" y="70" width="360" height="260" rx="28" fill={inkColor} opacity="0.08" />
          <circle cx="295" cy="130" r={38 + pulse * 2} fill={secondaryColor} opacity="0.85" />
          {/* Silhouette Buildings */}
          {[
            { x: 45, y: 175, w: 54, h: 155 },
            { x: 108, y: 120, w: 66, h: 210 },
            { x: 184, y: 150, w: 58, h: 180 },
            { x: 252, y: 105, w: 72, h: 225 },
            { x: 332, y: 185, w: 42, h: 145 },
          ].map((b, i) => (
            <g key={i}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="6" fill={inkColor} />
              <rect x={b.x + 10} y={b.y + 18} width="12" height="14" rx="2" fill={secondaryColor} opacity="0.9" />
              <rect x={b.x + 28} y={b.y + 18} width="12" height="14" rx="2" fill={accentColor} opacity="0.85" />
              <rect x={b.x + 10} y={b.y + 44} width="12" height="14" rx="2" fill="#ffffff" opacity="0.7" />
              <rect x={b.x + 28} y={b.y + 44} width="12" height="14" rx="2" fill={secondaryColor} opacity="0.8" />
            </g>
          ))}
        </svg>
      );

    case 'sprout-harvest': {
      const sway = Math.sin(frame / 20) * 6;
      return (
        <svg width={size} height={size} viewBox="0 0 400 400">
          <circle cx="200" cy="210" r="130" fill={accentColor} opacity="0.15" />
          {/* Soil Mound */}
          <path d="M80 325 Q200 275 320 325 Z" fill={inkColor} opacity="0.85" />
          {/* Stem */}
          <path d={`M200 305 Q${200 + sway} 215 200 135`} stroke={accentColor} strokeWidth="14" strokeLinecap="round" fill="none" />
          {/* Left Leaf */}
          <path
            d={`M198 220 C130 220 105 160 135 130 C165 100 198 155 198 220 Z`}
            fill={accentColor}
            transform={`rotate(${sway * 0.6} 198 220)`}
          />
          {/* Right Leaf */}
          <path
            d={`M202 180 C265 180 295 120 265 92 C235 65 202 120 202 180 Z`}
            fill={secondaryColor}
            transform={`rotate(${-sway * 0.6} 202 180)`}
          />
        </svg>
      );
    }

    case 'neural-circuit':
      return (
        <svg width={size} height={size} viewBox="0 0 400 400">
          {[
            [90, 120, 200, 200],
            [310, 110, 200, 200],
            [85, 285, 200, 200],
            [315, 285, 200, 200],
            [200, 65, 200, 200],
            [200, 340, 200, 200],
          ].map(([x1, y1, x2, y2], idx) => (
            <g key={idx}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={accentColor} strokeWidth="4" opacity="0.5" />
              <circle cx={x1} cy={y1} r="16" fill={inkColor} stroke={accentColor} strokeWidth="4" />
            </g>
          ))}
          <circle cx="200" cy="200" r={44 + pulse * 4} fill={accentColor} opacity="0.25" />
          <circle cx="200" cy="200" r="32" fill={accentColor} />
          <circle cx="200" cy="200" r="14" fill="#ffffff" />
        </svg>
      );

    case 'rocket-launch':
      return (
        <svg width={size} height={size} viewBox="0 0 400 400" style={{ transform: `translateY(${floatY}px)` }}>
          <circle cx="200" cy="195" r="135" fill={accentColor} opacity="0.14" />
          {/* Exhaust Flame */}
          <path
            d={`M180 285 L200 ${345 + Math.abs(pulse) * 28} L220 285 Z`}
            fill={secondaryColor}
          />
          {/* Fins */}
          <path d="M162 230 L128 282 L168 272 Z" fill={accentColor} />
          <path d="M238 230 L272 282 L232 272 Z" fill={accentColor} />
          {/* Body */}
          <path d="M200 65 C245 125 245 220 232 278 L168 278 C155 220 155 125 200 65 Z" fill={inkColor} />
          {/* Window */}
          <circle cx="200" cy="165" r="22" fill="#ffffff" stroke={accentColor} strokeWidth="6" />
        </svg>
      );

    case 'vinyl-sound': {
      const spin = (frame * 3) % 360;
      return (
        <svg width={size} height={size} viewBox="0 0 400 400" style={{ transform: `rotate(${spin}deg)` }}>
          <circle cx="200" cy="200" r="150" fill={inkColor} />
          <circle cx="200" cy="200" r="128" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="2" />
          <circle cx="200" cy="200" r="102" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
          <circle cx="200" cy="200" r="76" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
          <circle cx="200" cy="200" r="54" fill={accentColor} />
          <circle cx="200" cy="200" r="14" fill="#ffffff" />
        </svg>
      );
    }

    case 'mountain-peak':
      return (
        <svg width={size} height={size} viewBox="0 0 400 400">
          <circle cx="265" cy="125" r="46" fill={secondaryColor} opacity="0.9" />
          <path d="M35 320 L155 130 L265 320 Z" fill={inkColor} />
          <path d="M165 320 L275 155 L370 320 Z" fill={accentColor} opacity="0.92" />
          <path d="M155 130 L186 180 L155 168 L128 184 Z" fill="#ffffff" />
        </svg>
      );

    case 'compass-journey': {
      const needle = Math.sin(frame / 24) * 18 - 25;
      return (
        <svg width={size} height={size} viewBox="0 0 400 400">
          <circle cx="200" cy="200" r="140" fill="none" stroke={inkColor} strokeWidth="10" opacity="0.2" />
          <circle cx="200" cy="200" r="120" fill="none" stroke={accentColor} strokeWidth="5" strokeDasharray="14 10" />
          <g transform={`rotate(${needle} 200 200)`}>
            <polygon points="200,82 225,200 175,200" fill={accentColor} />
            <polygon points="200,318 225,200 175,200" fill={inkColor} opacity="0.7" />
            <circle cx="200" cy="200" r="16" fill="#ffffff" stroke={inkColor} strokeWidth="5" />
          </g>
        </svg>
      );
    }

    case 'checkmark-seal': {
      const drawLen = interpolate(frame, [4, 24], [180, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
      return (
        <svg width={size} height={size} viewBox="0 0 400 400">
          <defs>
            <radialGradient id="sealShadow" cx="45%" cy="35%" r="60%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="82%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </radialGradient>
          </defs>
          <circle cx="200" cy="200" r="138" fill="url(#sealShadow)" stroke="rgba(0,0,0,0.06)" strokeWidth="4" />
          <path
            d="M128 208 L180 264 L286 136"
            fill="none"
            stroke={accentColor}
            strokeWidth="36"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="300"
            strokeDashoffset={drawLen}
          />
        </svg>
      );
    }

    case 'heart-community':
      return (
        <svg width={size} height={size} viewBox="0 0 400 400" style={{ transform: `scale(${0.96 + pulse * 0.04})` }}>
          <circle cx="200" cy="200" r="142" fill={accentColor} opacity="0.14" />
          <path
            d="M200 315 C110 245 75 190 75 142 C75 102 108 75 148 75 C174 75 192 90 200 106 C208 90 226 75 252 75 C292 75 325 102 325 142 C325 190 290 245 200 315 Z"
            fill={accentColor}
          />
        </svg>
      );

    case 'camera-lens':
      return (
        <svg width={size} height={size} viewBox="0 0 400 400">
          <circle cx="200" cy="200" r="145" fill={inkColor} />
          <circle cx="200" cy="200" r="115" fill="none" stroke={accentColor} strokeWidth="6" />
          <circle cx="200" cy="200" r={68 + pulse * 5} fill={accentColor} opacity="0.3" />
          <circle cx="200" cy="200" r="42" fill="#ffffff" opacity="0.85" />
          <circle cx="182" cy="182" r="12" fill={accentColor} />
        </svg>
      );

    case 'character-hero': {
      const blinkScaleY = frame % 95 > 90 ? 0.15 : 1;
      const headTilt = Math.sin(frame / 28) * 3;
      return (
        <svg width={size} height={size} viewBox="0 0 400 400" style={{ transform: `translateY(${floatY * 0.6}px)` }}>
          <circle cx="200" cy="205" r="145" fill={accentColor} opacity="0.16" />
          {/* Shoulders / Hoodie */}
          <path d="M95 365 C105 275 145 252 200 252 C255 252 295 275 305 365 Z" fill={accentColor} />
          <path d="M165 256 L200 296 L235 256" fill="none" stroke="#ffffff" strokeWidth="5" opacity="0.7" />
          {/* Animated Head */}
          <g transform={`rotate(${headTilt} 200 175)`}>
            {/* Hair / Hood */}
            <circle cx="200" cy="162" r="82" fill={inkColor} />
            {/* Face */}
            <circle cx="200" cy="178" r="64" fill="#fcd34d" opacity="0.95" />
            <circle cx="200" cy="178" r="64" fill="#fde68a" opacity="0.7" />
            {/* Expressive Eyes with Natural Blink */}
            <ellipse cx="176" cy="172" rx="9" ry={11 * blinkScaleY} fill="#0f172a" />
            <ellipse cx="224" cy="172" rx="9" ry={11 * blinkScaleY} fill="#0f172a" />
            <circle cx="179" cy="168" r="3" fill="#ffffff" />
            <circle cx="227" cy="168" r="3" fill="#ffffff" />
            {/* Warm Smile */}
            <path d="M180 202 Q200 220 220 202" fill="none" stroke="#0f172a" strokeWidth="5.5" strokeLinecap="round" />
          </g>
        </svg>
      );
    }

    case 'character-story':
    case 'story-window-light':
    case 'story-companions':
    case 'story-close-emotion':
    case 'story-twilight-horizon': {
      const drift1 = (frame * 0.45) % 420;
      const drift2 = (frame * 0.3) % 420;
      const glowPulse = 0.72 + Math.sin(frame / 24) * 0.14;
      const silhouetteSway = Math.sin(frame / 36) * 2.5;
      const isCompanions = kind === 'story-companions';
      const isTwilight = kind === 'story-twilight-horizon';
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 400 400"
          preserveAspectRatio="xMidYMid slice"
          style={{ width: '100%', height: '100%' }}
        >
          <defs>
            <radialGradient id="storySky" cx="50%" cy="34%" r="72%">
              <stop offset="0%" stopColor={isTwilight ? '#92400e' : '#b45309'} stopOpacity="0.52" />
              <stop offset="55%" stopColor="#1e293b" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#05070d" stopOpacity="1" />
            </radialGradient>
            <linearGradient id="lightShaft" x1="0%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor={accentColor} stopOpacity={0.34 * glowPulse} />
              <stop offset="100%" stopColor={secondaryColor} stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="400" height="400" fill="url(#storySky)" />
          {/* Volumetric diagonal cinema light rays */}
          <polygon points="40,0 165,0 320,400 120,400" fill="url(#lightShaft)" />
          <polygon points="190,0 275,0 400,320 295,360" fill="url(#lightShaft)" opacity="0.65" />
          {/* Distant hillside / workshop depth */}
          <path d="M0 320 Q120 275 240 310 T400 295 L400 400 L0 400 Z" fill="#0b1120" opacity="0.88" />
          {/* Warm cinema silhouette figures instead of static circle sticker */}
          <g transform={`translate(${silhouetteSway}, 0)`}>
            {isCompanions ? (
              <>
                <path d="M115 385 C122 308 142 292 168 292 C194 292 214 308 220 385 Z" fill="#090d16" />
                <circle cx="168" cy="252" r="28" fill="#090d16" />
                <path d="M208 385 C215 322 232 308 254 308 C276 308 292 322 298 385 Z" fill="#0f172a" />
                <circle cx="254" cy="274" r="22" fill="#0f172a" />
              </>
            ) : (
              <>
                <path d="M136 392 C145 296 170 272 200 272 C230 272 255 296 264 392 Z" fill="#090d16" />
                <circle cx="200" cy="230" r="34" fill="#090d16" />
                <circle cx="200" cy="230" r="36" fill="none" stroke={accentColor} strokeWidth="2.2" opacity={0.42 * glowPulse} />
              </>
            )}
          </g>
          {/* Floating golden dust motes & bokeh embers */}
          <circle cx="96" cy={400 - drift1} r="3.5" fill={accentColor} opacity="0.55" />
          <circle cx="288" cy={400 - ((drift1 + 140) % 420)} r="2.5" fill="#fde68a" opacity="0.65" />
          <circle cx="162" cy={400 - drift2} r="4.5" fill={secondaryColor} opacity="0.32" />
          <circle cx="332" cy={400 - ((drift2 + 210) % 420)} r="3" fill={accentColor} opacity="0.45" />
        </svg>
      );
    }

    case 'abstract-waves':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 400 400">
          <path
            d={`M20 240 Q110 ${150 + pulse * 24} 200 220 T380 200 L380 380 L20 380 Z`}
            fill={accentColor}
            opacity="0.85"
          />
          <path
            d={`M20 280 Q130 ${210 - pulse * 20} 230 265 T380 250 L380 380 L20 380 Z`}
            fill={secondaryColor}
            opacity="0.7"
          />
        </svg>
      );
  }
};
