import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
  Audio,
  staticFile,
} from 'remotion';
import { MotionArtwork } from './MotionArtwork';

export type AnimationType =
  | 'fade'
  | 'slide-up'
  | 'slide-left'
  | 'slide-right'
  | 'scale'
  | 'pop'
  | 'spin'
  | 'flip'
  | 'none';

export type TransitionType =
  | 'curtain-wipe-left'
  | 'curtain-wipe-up'
  | 'chevron-open'
  | 'circle-iris'
  | 'slide-push-left'
  | 'slide-push-up'
  | 'zoom-through'
  | 'cross-dissolve';

export type CanvasMode = 'light' | 'vibrant' | 'editorial' | 'blur-backdrop' | 'dark';

export interface ShowcaseCard {
  title: string;
  caption?: string;
  artwork?: string;
  accentColor?: string;
  image?: string;
}

export interface BubbleItem {
  artwork?: string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  x?: number; // percentage 0-100
  y?: number; // percentage 0-100
  bgColor?: string;
}

export interface VisualElement {
  type:
    | 'word-cascade'
    | 'kinetic-contrast'
    | 'orbital-badge'
    | 'floating-cards'
    | 'bubble-cluster'
    | 'split-showcase'
    | 'hero-statement'
    | 'svg-illustration'
    | 'kinetic-title'
    | 'quote-card'
    | 'metric-grid'
    | 'story-bullets'
    | 'audio-visualizer'
    | 'card'
    | 'metric'
    | 'text'
    | 'badge';
  content?: string;
  subcontent?: string;
  kicker?: string;
  kickerPosition?: 'top' | 'bottom';
  kickerColor?: string;
  words?: string[];
  highlightWord?: string;
  staggerStyle?: 'staircase' | 'inline' | 'punch';
  artwork?: string;
  align?: 'media-left' | 'media-right';
  cards?: ShowcaseCard[];
  bubbles?: BubbleItem[];
  items?: string[];
  bullets?: string[];
  metrics?: Array<{ label: string; value: string }>;
  quoteAuthor?: string;
  accentColor?: string;
  secondaryColor?: string;
  styleVariant?: 'soft-fade-word' | 'wide-cinematic' | 'editorial-serif';
  style?: React.CSSProperties;
  animation?: {
    type?: AnimationType;
    delayFrames?: number;
    damping?: number;
    stiffness?: number;
  };
}

export interface FreeformScene {
  durationRatio?: number;
  layout?:
    | 'free-stage'
    | 'centered'
    | 'split-left'
    | 'split-right'
    | 'split-stage'
    | 'editorial-offset'
    | 'card-wave'
    | 'bubble-stage'
    | 'orbital-stage'
    | 'kinetic-hero'
    | 'quote-card'
    | 'metric-grid'
    | 'story-bullets';
  sceneDescription?: string;
  hideCaptions?: boolean;
  transition?: {
    type?: TransitionType;
    color?: string;
    durationFrames?: number;
  };
  canvas?: {
    mode?: CanvasMode;
    background?: string;
    textColor?: string;
    accentColor?: string;
    secondaryColor?: string;
    pattern?: 'none' | 'subtle-dots' | 'minimal-grid' | 'radial-glow';
    backdropArtwork?: string;
  };
  // Legacy compatibility fields
  background?: {
    css?: string;
    particleType?: 'circles' | 'squares' | 'lines' | 'organic' | 'none';
  };
  decorations?: {
    glowColor?: string;
    gridOpacity?: number;
    showVisualizer?: boolean;
    cameraMotion?: 'push' | 'pull' | 'pan-left' | 'pan-right' | 'drift' | 'static';
  };
  containerStyle?: React.CSSProperties;
  elements: VisualElement[];
}

export interface FreeformVideoProps {
  durationSeconds?: number;
  audioFile?: string;
  audioVolume?: number;
  subtitles?: string;
  chapterTitle?: string;
  globalStyle?: {
    fontFamily?: string;
    primaryColor?: string;
  };
  colorPalette?: string[];
  scenes: FreeformScene[];
}

export const defaultFreeformProps: FreeformVideoProps = {
  durationSeconds: 15,
  scenes: [
    {
      layout: 'bubble-stage',
      canvas: {
        mode: 'vibrant',
        background: 'linear-gradient(135deg, #f43f5e 0%, #dc2626 100%)',
        textColor: '#ffffff',
        accentColor: '#fde047',
      },
      elements: [
        {
          type: 'word-cascade',
          content: 'What if every story felt alive?',
          highlightWord: 'alive?',
          staggerStyle: 'staircase',
        },
        {
          type: 'bubble-cluster',
          bubbles: [
            { artwork: 'spark', size: 'lg', x: 74, y: 34, bgColor: '#fde047' },
            { artwork: 'camera-lens', size: 'md', x: 64, y: 66, bgColor: '#ffffff' },
          ],
        },
      ],
    },
  ],
};

function isLightCanvas(scene: FreeformScene): boolean {
  const mode = scene.canvas?.mode;
  if (mode === 'light' || mode === 'editorial') return true;
  if (mode === 'vibrant' || mode === 'dark' || mode === 'blur-backdrop') return false;
  const bg = (scene.canvas?.background || scene.background?.css || '').toLowerCase();
  return bg.includes('#fff') || bg.includes('#faf') || bg.includes('#fef') || bg.includes('255, 255, 255');
}

function getSceneColors(scene: FreeformScene, fallbackAccent: string) {
  const light = isLightCanvas(scene);
  const bg =
    scene.canvas?.background ||
    scene.background?.css ||
    (light ? '#ffffff' : '#0b0f19');
  const textColor = scene.canvas?.textColor || (light ? '#0f172a' : '#ffffff');
  const accentColor =
    scene.canvas?.accentColor ||
    scene.decorations?.glowColor ||
    fallbackAccent ||
    (light ? '#dc2626' : '#38bdf8');
  const secondaryColor = scene.canvas?.secondaryColor || (light ? '#f59e0b' : '#fbbf24');
  return { light, bg, textColor, accentColor, secondaryColor };
}

/**
 * 1. Word-by-word kinetic arrival with staggered pop & optional staircase wave
 */
const WordCascadeDisplay: React.FC<{
  words: string[];
  highlightWord?: string;
  staggerStyle?: 'staircase' | 'inline' | 'punch';
  frame: number;
  fps: number;
  textColor: string;
  accentColor: string;
  style?: React.CSSProperties;
}> = ({
  words,
  highlightWord,
  staggerStyle = 'staircase',
  frame,
  fps,
  textColor,
  accentColor,
  style,
}) => {
  const stepFrames = 5;
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        justifyContent: staggerStyle === 'punch' ? 'center' : 'flex-start',
        gap: '14px 26px',
        maxWidth: 1180,
        ...style,
      }}
    >
      {words.map((word, idx) => {
        const localF = Math.max(0, frame - idx * stepFrames);
        const s = spring({ frame: localF, fps, config: { damping: 14, stiffness: 160 } });
        const visible = frame >= idx * stepFrames;
        const cleanWord = word.replace(/[.,!?]/g, '').toLowerCase();
        const isHighlight =
          highlightWord &&
          (word.toLowerCase() === highlightWord.toLowerCase() ||
            cleanWord === highlightWord.replace(/[.,!?]/g, '').toLowerCase());
        const isLatest = frame >= idx * stepFrames && frame < (idx + 1) * stepFrames + 4;
        const staircaseOffset = staggerStyle === 'staircase' ? (idx % 3) * 14 : 0;

        return (
          <span
            key={idx}
            style={{
              display: 'inline-block',
              fontSize: isHighlight ? 96 : 82,
              fontWeight: isHighlight || isLatest ? 900 : 700,
              letterSpacing: '-0.03em',
              lineHeight: 1.08,
              color: isHighlight ? accentColor : textColor,
              opacity: visible ? Math.min(1, s * 1.15) : 0,
              transform: `translateY(${(1 - s) * 32 + staircaseOffset}px) scale(${0.86 + s * 0.14})`,
              textDecoration: isHighlight ? 'underline' : 'none',
              textUnderlineOffset: '12px',
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};

/**
 * 2. Dramatic High-Contrast Typography Pair (e.g. "A BUSINESS / That Creates Jobs")
 */
const KineticContrastDisplay: React.FC<{
  content?: string;
  kicker?: string;
  kickerPosition?: 'top' | 'bottom';
  kickerColor?: string;
  textColor: string;
  accentColor: string;
  frame: number;
  fps: number;
  style?: React.CSSProperties;
}> = ({
  content = '',
  kicker = '',
  kickerPosition = 'bottom',
  kickerColor,
  textColor,
  accentColor,
  frame,
  fps,
  style,
}) => {
  const mainSpring = spring({ frame, fps, config: { damping: 14, stiffness: 140 } });
  const kickerSpring = spring({ frame: Math.max(0, frame - 7), fps, config: { damping: 16, stiffness: 130 } });

  const resolvedKickerColor = kickerColor || (textColor === '#ffffff' ? '#0f172a' : accentColor);

  const kickerEl = kicker ? (
    <div
      style={{
        fontSize: 48,
        fontWeight: 700,
        letterSpacing: '-0.02em',
        color: resolvedKickerColor,
        opacity: kickerSpring,
        transform: `translateY(${(1 - kickerSpring) * 24}px)`,
      }}
    >
      {kicker}
    </div>
  ) : null;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 10,
        maxWidth: 1450,
        ...style,
      }}
    >
      {kickerPosition === 'top' && kickerEl}
      <div
        style={{
          fontSize: 122,
          fontWeight: 900,
          lineHeight: 0.98,
          letterSpacing: '-0.035em',
          color: textColor,
          opacity: mainSpring,
          transform: `scale(${0.88 + mainSpring * 0.12})`,
        }}
      >
        {content}
      </div>
      {kickerPosition !== 'top' && kickerEl}
    </div>
  );
};

/**
 * 3. Sculptural Orbital Badge with Animated Ring & Curved SVG Title
 */
const OrbitalBadgeDisplay: React.FC<{
  content?: string;
  artwork?: string;
  accentColor: string;
  textColor: string;
  frame: number;
  fps: number;
}> = ({ content = '', artwork = 'checkmark-seal', accentColor, textColor, frame, fps }) => {
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 140 } });
  const arcOffset = interpolate(frame, [2, 26], [850, 120], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rot = frame * 0.35;

  return (
    <div
      style={{
        position: 'relative',
        width: 560,
        height: 560,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `scale(${0.7 + pop * 0.3})`,
        opacity: pop,
      }}
    >
      {/* Animated Outer Thin Orbital Arc + Curved Label */}
      <svg
        width="560"
        height="560"
        viewBox="0 0 560 560"
        style={{ position: 'absolute', inset: 0, overflow: 'visible' }}
      >
        <defs>
          <path id="orbitalTextCurve" d="M 90,280 A 190,190 0 1,1 470,280" />
        </defs>
        <circle
          cx="280"
          cy="280"
          r="210"
          fill="none"
          stroke={accentColor}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="980"
          strokeDashoffset={arcOffset}
          transform={`rotate(${rot} 280 280)`}
        />
        {content && (
          <text
            fill={textColor}
            fontSize="36"
            fontWeight="900"
            letterSpacing="0.06em"
            textAnchor="middle"
          >
            <textPath href="#orbitalTextCurve" startOffset="28%">
              {content}
            </textPath>
          </text>
        )}
      </svg>

      {/* Sculpted Inner Artwork Circle */}
      <div style={{ width: 320, height: 320, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <MotionArtwork
          kind={artwork}
          frame={frame}
          fps={fps}
          accentColor={accentColor}
          inkColor={textColor}
          size={310}
        />
      </div>
    </div>
  );
};

/**
 * 4. Floating Framed Visual Showcase Cards (arc or staggered row)
 */
const FloatingCardsDisplay: React.FC<{
  cards: ShowcaseCard[];
  accentColor: string;
  secondaryColor: string;
  textColor: string;
  isLight: boolean;
  frame: number;
  fps: number;
}> = ({ cards = [], accentColor, secondaryColor, textColor, isLight, frame, fps }) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: 28,
        width: '100%',
        maxWidth: 1620,
        marginTop: 18,
      }}
    >
      {cards.map((card, idx) => {
        const localF = Math.max(0, frame - idx * 4);
        const s = spring({ frame: localF, fps, config: { damping: 14, stiffness: 130 } });
        const waveOffset = Math.abs(idx - (cards.length - 1) / 2) * 14 - 16;
        const floatBob = Math.sin(frame / 18 + idx * 1.4) * 5;
        const borderCol = card.accentColor || accentColor;

        return (
          <div
            key={idx}
            style={{
              flex: '1 1 260px',
              maxWidth: 360,
              minHeight: 245,
              borderRadius: 24,
              background: isLight ? '#ffffff' : 'rgba(15, 23, 42, 0.92)',
              border: `4px solid ${borderCol}`,
              boxShadow: `0 22px 48px rgba(0,0,0,${isLight ? 0.14 : 0.45})`,
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              textAlign: 'center',
              opacity: s,
              transform: `translateY(${(1 - s) * 90 + waveOffset + floatBob}px) scale(${0.9 + s * 0.1})`,
            }}
          >
            <div style={{ width: 150, height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MotionArtwork
                kind={card.artwork || 'abstract-waves'}
                frame={frame + idx * 10}
                fps={fps}
                accentColor={borderCol}
                secondaryColor={secondaryColor}
                inkColor={isLight ? '#0f172a' : '#f8fafc'}
                size={145}
              />
            </div>
            <div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  color: isLight ? '#0f172a' : '#ffffff',
                  lineHeight: 1.2,
                  marginBottom: 6,
                }}
              >
                {card.title}
              </div>
              {card.caption && (
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 500,
                    color: isLight ? '#475569' : '#cbd5e1',
                    lineHeight: 1.35,
                  }}
                >
                  {card.caption}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * 5. Playful Depth-Staggered Circular Bubble Constellation
 */
const BubbleClusterDisplay: React.FC<{
  bubbles: BubbleItem[];
  accentColor: string;
  inkColor: string;
  frame: number;
  fps: number;
}> = ({ bubbles = [], accentColor, inkColor, frame, fps }) => {
  const sizeMap = { lg: 220, md: 120, sm: 72 };
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {bubbles.map((b, idx) => {
        const localF = Math.max(0, frame - idx * 5);
        const pop = spring({ frame: localF, fps, config: { damping: 11, stiffness: 160 } });
        const px = sizeMap[b.size || 'md'] || 130;
        const bobX = Math.cos(frame / 24 + idx * 2) * 10;
        const bobY = Math.sin(frame / 20 + idx * 1.5) * 12;

        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: `${b.x ?? 72}%`,
              top: `${b.y ?? 35}%`,
              width: px,
              height: px,
              borderRadius: '50%',
              backgroundColor: b.bgColor || accentColor,
              border: '6px solid rgba(255,255,255,0.9)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.24)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `translate(-50%, -50%) translate(${bobX}px, ${bobY}px) scale(${pop})`,
              opacity: pop,
              overflow: 'hidden',
            }}
          >
            <MotionArtwork
              kind={b.artwork || 'spark'}
              frame={frame}
              fps={fps}
              accentColor={accentColor}
              inkColor="#0f172a"
              size={px * 0.72}
            />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * 6. Asymmetric Split Composition (Bold Typography + Rich Artwork)
 */
const SplitShowcaseDisplay: React.FC<{
  kicker?: string;
  content?: string;
  subcontent?: string;
  artwork?: string;
  align?: 'media-left' | 'media-right';
  textColor: string;
  accentColor: string;
  secondaryColor: string;
  frame: number;
  fps: number;
}> = ({
  kicker,
  content,
  subcontent,
  artwork = 'abstract-waves',
  align = 'media-right',
  textColor,
  accentColor,
  secondaryColor,
  frame,
  fps,
}) => {
  const textSpring = spring({ frame, fps, config: { damping: 15, stiffness: 130 } });
  const artSpring = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 14, stiffness: 120 } });

  const textBlock = (
    <div
      style={{
        flex: '1 1 54%',
        textAlign: 'left',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        opacity: textSpring,
        transform: `translateX(${(1 - textSpring) * (align === 'media-right' ? -40 : 40)}px)`,
      }}
    >
      {kicker && (
        <div
          style={{
            fontSize: 32,
            fontWeight: 700,
            color: accentColor,
            letterSpacing: '0.02em',
          }}
        >
          {kicker}
        </div>
      )}
      <div
        style={{
          fontSize: 82,
          fontWeight: 900,
          lineHeight: 1.05,
          letterSpacing: '-0.03em',
          color: textColor,
        }}
      >
        {content}
      </div>
      {subcontent && (
        <div
          style={{
            fontSize: 30,
            fontWeight: 500,
            lineHeight: 1.38,
            color: textColor,
            opacity: 0.78,
            maxWidth: 680,
          }}
        >
          {subcontent}
        </div>
      )}
    </div>
  );

  const artBlock = (
    <div
      style={{
        flex: '1 1 42%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: artSpring,
        transform: `translateY(${(1 - artSpring) * 45}px) scale(${0.9 + artSpring * 0.1})`,
      }}
    >
      <MotionArtwork
        kind={artwork}
        frame={frame}
        fps={fps}
        accentColor={accentColor}
        secondaryColor={secondaryColor}
        inkColor={textColor}
        size={480}
      />
    </div>
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: align === 'media-left' ? 'row-reverse' : 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 56,
        width: '100%',
        maxWidth: 1600,
      }}
    >
      {textBlock}
      {artBlock}
    </div>
  );
};

/**
 * 7. Audio Equalizer (Strict Opt-In Only for Music Prompts)
 */
const AudioVisualizerBarChart: React.FC<{
  frame: number;
  accentColor: string;
  style?: React.CSSProperties;
}> = ({ frame, accentColor, style }) => {
  const barCount = 32;
  const bars = Array.from({ length: barCount }, (_, i) => {
    const wave1 = Math.abs(Math.sin(frame * 0.22 + i * 0.45));
    const wave2 = Math.abs(Math.cos(frame * 0.14 - i * 0.35));
    const rawHeight = 14 + (wave1 * 0.6 + wave2 * 0.4) * 84;
    return Math.max(12, Math.min(100, rawHeight));
  });

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: 8,
        height: 110,
        padding: '12px 24px',
        ...style,
      }}
    >
      {bars.map((h, i) => (
        <div
          key={i}
          style={{
            width: 8,
            height: `${h}%`,
            borderRadius: '4px 4px 1px 1px',
            background: `linear-gradient(to top, ${accentColor} 0%, #ffffff 100%)`,
          }}
        />
      ))}
    </div>
  );
};

/**
 * Adaptive Quote Card respecting light & dark canvases
 */
const QuoteCardDisplay: React.FC<{
  quote?: string;
  author?: string;
  accentColor: string;
  isLight: boolean;
  style?: React.CSSProperties;
}> = ({ quote = '', author = '', accentColor, isLight, style }) => {
  return (
    <div
      style={{
        maxWidth: 1220,
        width: '86%',
        background: isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(20px)',
        borderRadius: 28,
        borderLeft: `8px solid ${accentColor}`,
        padding: '48px 56px',
        boxShadow: isLight ? '0 24px 60px rgba(15, 23, 42, 0.12)' : '0 24px 60px rgba(0,0,0,0.55)',
        textAlign: 'left',
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
        ...style,
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: 42,
          fontWeight: 700,
          fontStyle: 'italic',
          color: isLight ? '#0f172a' : '#f8fafc',
          lineHeight: 1.32,
          letterSpacing: '-0.015em',
        }}
      >
        “{quote}”
      </p>
      {author && (
        <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: accentColor }}>
          — {author}
        </div>
      )}
    </div>
  );
};

/**
 * Adaptive Metric Grid respecting light & dark canvases
 */
const MetricGridDisplay: React.FC<{
  metrics?: Array<{ label: string; value: string }>;
  accentColor: string;
  isLight: boolean;
  textColor: string;
  style?: React.CSSProperties;
}> = ({ metrics = [], accentColor, isLight, textColor, style }) => {
  if (!metrics || metrics.length === 0) return null;
  return (
    <div style={{ display: 'flex', gap: 28, justifyContent: 'center', flexWrap: 'wrap', maxWidth: 1380, ...style }}>
      {metrics.map((m, idx) => (
        <div
          key={idx}
          style={{
            flex: '1 1 280px',
            maxWidth: 400,
            background: isLight ? '#f8fafc' : 'rgba(255, 255, 255, 0.08)',
            border: `2px solid ${isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.16)'}`,
            borderTop: `6px solid ${accentColor}`,
            borderRadius: 20,
            padding: '34px 28px',
            textAlign: 'center',
            boxShadow: isLight ? '0 14px 36px rgba(15,23,42,0.07)' : 'none',
          }}
        >
          <div style={{ fontSize: 68, fontWeight: 900, lineHeight: 1.05, color: accentColor, marginBottom: 10 }}>
            {m.value}
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, color: textColor, opacity: 0.85, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {m.label}
          </div>
        </div>
      ))}
    </div>
  );
};

function renderElement(
  el: VisualElement,
  sceneLocalFrame: number,
  fps: number,
  colors: { light: boolean; textColor: string; accentColor: string; secondaryColor: string }
) {
  const anim = el.animation || { type: 'slide-up', delayFrames: 0 };
  const localFrame = Math.max(0, sceneLocalFrame - (anim.delayFrames || 0));
  const elementAccent = el.accentColor || colors.accentColor;

  let opacity = 1;
  let transform = '';

  if (anim.type === 'slide-up') {
    const s = spring({ frame: localFrame, fps, config: { damping: anim.damping || 15, stiffness: anim.stiffness || 130 } });
    opacity = s;
    transform = `translateY(${(1 - s) * 36}px)`;
  } else if (anim.type === 'slide-left') {
    const s = spring({ frame: localFrame, fps, config: { damping: anim.damping || 15, stiffness: anim.stiffness || 130 } });
    opacity = s;
    transform = `translateX(${(1 - s) * 55}px)`;
  } else if (anim.type === 'slide-right') {
    const s = spring({ frame: localFrame, fps, config: { damping: anim.damping || 15, stiffness: anim.stiffness || 130 } });
    opacity = s;
    transform = `translateX(${(s - 1) * 55}px)`;
  } else if (anim.type === 'pop' || anim.type === 'scale') {
    const s = spring({ frame: localFrame, fps, config: { damping: anim.damping || 12, stiffness: anim.stiffness || 160 } });
    opacity = s;
    transform = `scale(${0.82 + s * 0.18})`;
  } else if (anim.type === 'fade') {
    opacity = interpolate(localFrame, [0, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  }

  const combinedStyle: React.CSSProperties = {
    ...el.style,
    opacity,
    transform: `${transform} ${el.style?.transform || ''}`.trim(),
  };

  switch (el.type) {
    case 'word-cascade': {
      const wordList =
        el.words && el.words.length > 0
          ? el.words
          : (el.content || '').split(/\s+/).filter(Boolean);
      return (
        <WordCascadeDisplay
          words={wordList}
          highlightWord={el.highlightWord}
          staggerStyle={el.staggerStyle}
          frame={localFrame}
          fps={fps}
          textColor={colors.textColor}
          accentColor={elementAccent}
          style={el.style}
        />
      );
    }

    case 'kinetic-contrast':
      return (
        <KineticContrastDisplay
          content={el.content}
          kicker={el.kicker || el.subcontent}
          kickerPosition={el.kickerPosition}
          kickerColor={el.kickerColor}
          textColor={colors.textColor}
          accentColor={elementAccent}
          frame={localFrame}
          fps={fps}
          style={el.style}
        />
      );

    case 'orbital-badge':
      return (
        <OrbitalBadgeDisplay
          content={el.content}
          artwork={el.artwork}
          accentColor={elementAccent}
          textColor={colors.textColor}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'floating-cards':
      return (
        <FloatingCardsDisplay
          cards={el.cards || []}
          accentColor={elementAccent}
          secondaryColor={colors.secondaryColor}
          textColor={colors.textColor}
          isLight={colors.light}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'bubble-cluster':
      return (
        <BubbleClusterDisplay
          bubbles={el.bubbles || []}
          accentColor={elementAccent}
          inkColor={colors.textColor}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'split-showcase':
      return (
        <SplitShowcaseDisplay
          kicker={el.kicker}
          content={el.content}
          subcontent={el.subcontent}
          artwork={el.artwork}
          align={el.align}
          textColor={colors.textColor}
          accentColor={elementAccent}
          secondaryColor={colors.secondaryColor}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'svg-illustration':
      return (
        <div style={combinedStyle}>
          <MotionArtwork
            kind={el.artwork || 'abstract-waves'}
            frame={localFrame}
            fps={fps}
            accentColor={elementAccent}
            secondaryColor={colors.secondaryColor}
            inkColor={colors.textColor}
            size={420}
          />
        </div>
      );

    case 'hero-statement': {
      const isSoftWord = el.styleVariant === 'soft-fade-word';
      return (
        <div style={{ maxWidth: 1450, textAlign: 'center', ...combinedStyle }}>
          <div
            style={{
              fontSize: isSoftWord ? 136 : 78,
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
              ...(isSoftWord
                ? {
                    background: `linear-gradient(180deg, ${elementAccent} 0%, ${colors.light ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.4)'} 100%)`,
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }
                : {
                    color: colors.textColor,
                    textShadow: colors.light ? 'none' : '0 8px 30px rgba(0,0,0,0.45)',
                  }),
            }}
          >
            {el.content}
          </div>
          {el.subcontent && (
            <div style={{ fontSize: 32, fontWeight: 500, color: colors.textColor, opacity: 0.82, marginTop: 18 }}>
              {el.subcontent}
            </div>
          )}
        </div>
      );
    }

    case 'kinetic-title':
      return (
        <div style={{ maxWidth: 1400, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', ...combinedStyle }}>
          <h1
            style={{
              margin: 0,
              fontSize: 88,
              fontWeight: 900,
              lineHeight: 1.06,
              letterSpacing: '-0.03em',
              color: colors.textColor,
            }}
          >
            {el.content}
          </h1>
          <div
            style={{
              width: 120,
              height: 6,
              borderRadius: 999,
              backgroundColor: elementAccent,
              marginTop: 22,
              marginBottom: 18,
            }}
          />
          {el.subcontent && (
            <p style={{ margin: 0, fontSize: 32, fontWeight: 500, color: colors.textColor, opacity: 0.8, maxWidth: 1060, lineHeight: 1.35 }}>
              {el.subcontent}
            </p>
          )}
        </div>
      );

    case 'audio-visualizer':
      return <AudioVisualizerBarChart frame={localFrame} accentColor={elementAccent} style={combinedStyle} />;

    case 'quote-card':
      return (
        <QuoteCardDisplay
          quote={el.content}
          author={el.quoteAuthor || el.subcontent}
          accentColor={elementAccent}
          isLight={colors.light}
          style={combinedStyle}
        />
      );

    case 'metric-grid':
      return (
        <MetricGridDisplay
          metrics={el.metrics}
          accentColor={elementAccent}
          isLight={colors.light}
          textColor={colors.textColor}
          style={combinedStyle}
        />
      );

    case 'story-bullets': {
      // Support BOTH el.items and el.bullets!
      const bulletList = el.items || el.bullets || [];
      return (
        <div style={{ ...combinedStyle, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 1050, width: '90%' }}>
          {bulletList.map((item, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                fontSize: 28,
                fontWeight: 700,
                color: colors.textColor,
                background: colors.light ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.07)',
                padding: '18px 26px',
                borderRadius: 16,
                borderLeft: `6px solid ${elementAccent}`,
                textAlign: 'left',
              }}
            >
              {item}
            </div>
          ))}
        </div>
      );
    }

    case 'badge':
      return null;

    case 'metric':
      return (
        <div style={combinedStyle}>
          <div style={{ fontSize: 130, fontWeight: 900, lineHeight: 1, color: elementAccent }}>{el.content}</div>
          {el.subcontent && <div style={{ fontSize: 32, fontWeight: 700, marginTop: 12, color: colors.textColor }}>{el.subcontent}</div>}
        </div>
      );

    case 'text':
    default:
      return <div style={{ fontSize: 48, fontWeight: 700, color: colors.textColor, ...combinedStyle }}>{el.content}</div>;
  }
}

/**
 * Single Scene Layer Renderer (used for both active incoming & frozen outgoing during transitions)
 */
const SceneLayer: React.FC<{
  scene: FreeformScene;
  localFrame: number;
  sceneDuration: number;
  fps: number;
  fallbackAccent: string;
  fontFamily?: string;
}> = ({ scene, localFrame, sceneDuration, fps, fallbackAccent, fontFamily }) => {
  const colors = getSceneColors(scene, fallbackAccent);
  const pattern = scene.canvas?.pattern || 'none';
  const cameraType = scene.decorations?.cameraMotion || 'push';

  // Expressive camera motion
  const progress = Math.min(1, Math.max(0, localFrame / Math.max(1, sceneDuration)));
  let cameraTransform = 'scale(1)';
  if (cameraType === 'push') cameraTransform = `scale(${1 + progress * 0.05})`;
  else if (cameraType === 'pull') cameraTransform = `scale(${1.06 - progress * 0.06})`;
  else if (cameraType === 'pan-left') cameraTransform = `scale(1.04) translateX(${14 - progress * 28}px)`;
  else if (cameraType === 'pan-right') cameraTransform = `scale(1.04) translateX(${-14 + progress * 28}px)`;
  else if (cameraType === 'drift') cameraTransform = `scale(${1.02 + Math.sin(progress * Math.PI) * 0.025})`;

  // Layout alignment
  const layout = scene.layout || 'centered';
  const isLeftAligned = layout === 'bubble-stage' || layout === 'editorial-offset' || layout === 'split-left';

  return (
    <AbsoluteFill
      style={{
        background: colors.bg,
        color: colors.textColor,
        fontFamily: fontFamily || 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Optional Atmospheric Blurred Backdrop Artwork */}
      {(scene.canvas?.backdropArtwork || scene.canvas?.mode === 'blur-backdrop') && (
        <AbsoluteFill
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            filter: 'blur(26px) saturate(1.15)',
            opacity: 0.72,
            transform: `scale(${1.35 + progress * 0.08})`,
            pointerEvents: 'none',
          }}
        >
          <MotionArtwork
            kind={scene.canvas?.backdropArtwork || 'globe-earth'}
            frame={localFrame}
            fps={fps}
            accentColor={colors.accentColor}
            secondaryColor={colors.secondaryColor}
            inkColor={colors.textColor}
            size={920}
          />
        </AbsoluteFill>
      )}

      {/* Optional Subtle Background Pattern (Only if chosen by AI) */}
      {pattern === 'minimal-grid' && (
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(to right, ${colors.light ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)'} 1px, transparent 1px), linear-gradient(to bottom, ${colors.light ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)'} 1px, transparent 1px)`,
            backgroundSize: '80px 80px',
            pointerEvents: 'none',
          }}
        />
      )}
      {pattern === 'subtle-dots' && (
        <AbsoluteFill
          style={{
            backgroundImage: `radial-gradient(${colors.light ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.12)'} 1.5px, transparent 1.5px)`,
            backgroundSize: '36px 36px',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Scene Foreground Composition */}
      <AbsoluteFill
        style={{
          transform: cameraTransform,
          display: 'flex',
          flexDirection: layout === 'split-stage' ? 'row' : 'column',
          alignItems: isLeftAligned ? 'flex-start' : 'center',
          justifyContent: 'center',
          textAlign: isLeftAligned ? 'left' : 'center',
          padding: layout === 'card-wave' ? '50px 90px 135px 90px' : '70px 110px 110px 110px',
          gap: layout === 'card-wave' ? 34 : 24,
          ...scene.containerStyle,
        }}
      >
        {(scene.elements || []).map((el, idx) => (
          <React.Fragment key={idx}>
            {renderElement(el, localFrame, fps, colors)}
          </React.Fragment>
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * Adaptive Bottom Kinetic Subtitles (Contrast-aware for white, vibrant, and dark scenes)
 */
const DynamicKineticSubtitles: React.FC<{
  text: string;
  frame: number;
  durationInFrames: number;
  accentColor: string;
  isLightScene: boolean;
}> = ({ text, frame, durationInFrames, accentColor, isLightScene }) => {
  if (!text || text.trim().length === 0) return null;

  const words = React.useMemo(() => text.trim().split(/\s+/).filter(Boolean), [text]);
  if (words.length === 0) return null;

  const phrases = React.useMemo(() => {
    const list: string[][] = [];
    for (let i = 0; i < words.length; i += 4) {
      list.push(words.slice(i, i + 4));
    }
    return list;
  }, [words]);

  const totalPhrases = phrases.length;
  const progressRatio = Math.max(0, Math.min(0.999, frame / Math.max(1, durationInFrames)));
  const phraseIndex = Math.min(totalPhrases - 1, Math.floor(progressRatio * totalPhrases));
  const activePhrase = phrases[phraseIndex] || phrases[0];
  const phraseProgress = (progressRatio * totalPhrases) % 1;
  const activeWordInPhrase = Math.floor(phraseProgress * activePhrase.length);

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 38,
        left: '50%',
        transform: 'translateX(-50%)',
        maxWidth: 1480,
        width: '90%',
        textAlign: 'center',
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
        {activePhrase.map((word, wIdx) => {
          const isCurrent = wIdx === activeWordInPhrase;
          const isPast = wIdx < activeWordInPhrase;

          const baseColor = isLightScene
            ? isPast
              ? '#0f172a'
              : 'rgba(15, 23, 42, 0.48)'
            : isPast
            ? '#ffffff'
            : 'rgba(255, 255, 255, 0.48)';

          return (
            <span
              key={`${phraseIndex}-${wIdx}`}
              style={{
                fontSize: 38,
                fontWeight: 900,
                textTransform: 'uppercase',
                letterSpacing: '-0.01em',
                lineHeight: 1.15,
                color: isCurrent ? accentColor : baseColor,
                textShadow: isLightScene
                  ? '0 2px 10px rgba(255,255,255,0.95), 0 1px 2px rgba(255,255,255,0.9)'
                  : '0 4px 16px rgba(0,0,0,0.85)',
                transform: isCurrent ? 'scale(1.08)' : 'scale(1.0)',
                display: 'inline-block',
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const PALETTE_FALLBACK = ['#dc2626', '#2563eb', '#f59e0b', '#059669', '#7c3aed'];

export const FreeformVideoCanvas: React.FC<FreeformVideoProps> = ({
  durationSeconds = 15,
  audioFile,
  audioVolume = 0.65,
  subtitles,
  globalStyle,
  colorPalette,
  scenes = defaultFreeformProps.scenes,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const palette = colorPalette && colorPalette.length > 0 ? colorPalette : PALETTE_FALLBACK;

  const safeScenes = scenes && scenes.length > 0 ? scenes : defaultFreeformProps.scenes;
  const totalScenes = safeScenes.length;
  const ratios = safeScenes.map((s) => s.durationRatio || 1);
  const sumRatios = ratios.reduce((a, b) => a + b, 0);

  const sceneWindows: Array<{ start: number; end: number; duration: number }> = [];
  let accum = 0;
  for (let i = 0; i < totalScenes; i++) {
    const start = Math.round((accum / sumRatios) * durationInFrames);
    accum += ratios[i];
    const end = i === totalScenes - 1 ? durationInFrames : Math.round((accum / sumRatios) * durationInFrames);
    sceneWindows.push({ start, end, duration: Math.max(1, end - start) });
  }

  let activeIndex = 0;
  for (let i = 0; i < totalScenes; i++) {
    if (frame >= sceneWindows[i].start && frame < sceneWindows[i].end) {
      activeIndex = i;
      break;
    }
  }
  if (frame >= durationInFrames) activeIndex = totalScenes - 1;

  const currentWindow = sceneWindows[activeIndex];
  const activeScene = safeScenes[activeIndex];
  const sceneLocalFrame = frame - currentWindow.start;
  const activeColors = getSceneColors(activeScene, palette[activeIndex % palette.length]);

  // Transition calculation against previous scene during entry
  const prevScene = activeIndex > 0 ? safeScenes[activeIndex - 1] : null;
  const prevWindow = activeIndex > 0 ? sceneWindows[activeIndex - 1] : null;
  const transDur = Math.min(activeScene.transition?.durationFrames || 16, Math.floor(currentWindow.duration / 2));
  const isTransitioning = Boolean(prevScene && sceneLocalFrame < transDur);
  const tRaw = isTransitioning ? sceneLocalFrame / Math.max(1, transDur) : 1;
  // Smooth ease-out cubic for clean geometric wipes & chevron openings
  const tEased = isTransitioning ? 1 - Math.pow(1 - tRaw, 3) : 1;
  const tType: TransitionType = activeScene.transition?.type || 'curtain-wipe-left';
  const tColor = activeScene.transition?.color || activeColors.accentColor;

  let outgoingStyle: React.CSSProperties = {};
  let incomingStyle: React.CSSProperties = {};
  let transitionOverlay: React.ReactNode = null;

  if (isTransitioning) {
    switch (tType) {
      case 'curtain-wipe-left': {
        const revealLeftPct = Math.round((1 - tEased) * 100);
        incomingStyle = { clipPath: `inset(0 0 0 ${revealLeftPct}%)` };
        // Thin leading color ribbon right on the wipe boundary
        const curtainLeftPct = (1 - tEased) * 100;
        transitionOverlay = (
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${curtainLeftPct}%`,
              width: '10%',
              backgroundColor: tColor,
              boxShadow: '-10px 0 30px rgba(0,0,0,0.2)',
              pointerEvents: 'none',
              zIndex: 35,
            }}
          />
        );
        break;
      }

      case 'curtain-wipe-up': {
        const revealTopPct = Math.round((1 - tEased) * 100);
        incomingStyle = { clipPath: `inset(${revealTopPct}% 0 0 0)` };
        transitionOverlay = (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: `${(1 - tEased) * 100}%`,
              height: '9%',
              backgroundColor: tColor,
              pointerEvents: 'none',
              zIndex: 35,
            }}
          />
        );
        break;
      }

      case 'chevron-open': {
        const spread = tEased * 55;
        const topEdge = Math.max(0, 50 - spread);
        const topTip = Math.max(0, 50 - spread * 1.45);
        const botEdge = Math.min(100, 50 + spread);
        const botTip = Math.min(100, 50 + spread * 1.45);
        incomingStyle = {
          clipPath: `polygon(0% ${topEdge}%, 50% ${topTip}%, 100% ${topEdge}%, 100% ${botEdge}%, 50% ${botTip}%, 0% ${botEdge}%)`,
        };
        // Bold top & bottom V-chevron colored blades parting cleanly from center
        transitionOverlay = (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 35 }}
          >
            <polygon
              points={`0,${Math.max(-15, topEdge - 10)} 50,${Math.max(-15, topTip - 10)} 100,${Math.max(-15, topEdge - 10)} 100,${topEdge} 50,${topTip} 0,${topEdge}`}
              fill={tColor}
            />
            <polygon
              points={`0,${botEdge} 50,${botTip} 100,${botEdge} 100,${Math.min(115, botEdge + 10)} 50,${Math.min(115, botTip + 10)} 0,${Math.min(115, botEdge + 10)}`}
              fill={tColor}
            />
          </svg>
        );
        break;
      }

      case 'circle-iris': {
        const radius = Math.round(tEased * 145);
        incomingStyle = { clipPath: `circle(${radius}% at 50% 50%)` };
        break;
      }

      case 'slide-push-left':
        outgoingStyle = { transform: `translateX(${-tEased * 100}%)` };
        incomingStyle = { transform: `translateX(${(1 - tEased) * 100}%)` };
        break;

      case 'slide-push-up':
        outgoingStyle = { transform: `translateY(${-tEased * 25}%)`, opacity: 1 - tEased * 0.4 };
        incomingStyle = { transform: `translateY(${(1 - tEased) * 100}%)` };
        break;

      case 'zoom-through':
        outgoingStyle = { transform: `scale(${1 + tEased * 0.25})`, opacity: 1 - tRaw };
        incomingStyle = { transform: `scale(${0.92 + tEased * 0.08})`, opacity: tRaw };
        break;

      case 'cross-dissolve':
      default:
        incomingStyle = { opacity: tRaw };
        break;
    }
  }

  return (
    <AbsoluteFill
      style={{
        overflow: 'hidden',
        backgroundColor: activeColors.bg,
        fontFamily: globalStyle?.fontFamily || 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* Outgoing Scene during active transition */}
      {isTransitioning && prevScene && prevWindow && (
        <AbsoluteFill style={outgoingStyle}>
          <SceneLayer
            scene={prevScene}
            localFrame={prevWindow.duration - 1}
            sceneDuration={prevWindow.duration}
            fps={fps}
            fallbackAccent={palette[(activeIndex - 1) % palette.length]}
            fontFamily={globalStyle?.fontFamily}
          />
        </AbsoluteFill>
      )}

      {/* Active / Incoming Scene */}
      <AbsoluteFill style={incomingStyle}>
        <SceneLayer
          scene={activeScene}
          localFrame={sceneLocalFrame}
          sceneDuration={currentWindow.duration}
          fps={fps}
          fallbackAccent={palette[activeIndex % palette.length]}
          fontFamily={globalStyle?.fontFamily}
        />
      </AbsoluteFill>

      {transitionOverlay}

      {/* Adaptive Kinetic Subtitles */}
      {subtitles && !activeScene.hideCaptions && (
        <DynamicKineticSubtitles
          text={subtitles}
          frame={frame}
          durationInFrames={durationInFrames}
          accentColor={activeColors.accentColor}
          isLightScene={activeColors.light}
        />
      )}

      {audioFile && <Audio src={staticFile(audioFile)} volume={audioVolume} />}
    </AbsoluteFill>
  );
};
