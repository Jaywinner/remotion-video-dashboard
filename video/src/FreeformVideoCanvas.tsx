import React from 'react';
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  Sequence,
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
  | 'cross-dissolve'
  | 'fade-black';

export type CanvasMode =
  | 'light'
  | 'studio-light'
  | 'drafting-grid'
  | 'vibrant'
  | 'editorial'
  | 'blur-backdrop'
  | 'dark'
  | 'obsidian-glow'
  | 'story-cinema';

export interface ShowcaseCard {
  title: string;
  caption?: string;
  artwork?: string;
  imagePrompt?: string;
  imageUrl?: string;
  accentColor?: string;
}

export interface BubbleItem {
  artwork?: string;
  imagePrompt?: string;
  imageUrl?: string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  x?: number; // percentage 0-100
  y?: number; // percentage 0-100
  bgColor?: string;
}

export interface VectorDef {
  id: string;
  type?: 'linearGradient' | 'radialGradient';
  x1?: string;
  y1?: string;
  x2?: string;
  y2?: string;
  stops: Array<{ offset: string; color: string; opacity?: number }>;
}

export interface VectorShape {
  kind: 'circle' | 'ellipse' | 'rect' | 'line' | 'path' | 'polygon' | 'polyline' | 'text';
  cx?: number;
  cy?: number;
  r?: number;
  rx?: number;
  ry?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  d?: string;
  points?: string;
  text?: string;
  fontSize?: number;
  fontWeight?: number;
  textAnchor?: 'start' | 'middle' | 'end';
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeDasharray?: string;
  strokeLinecap?: 'butt' | 'round' | 'square';
  opacity?: number;
  transformOrigin?: string;
  shadow?: boolean | { dx?: number; dy?: number; blur?: number; opacity?: number };
  glow?: boolean | { color?: string; blur?: number };
  animate?: {
    entry?: 'draw' | 'spring-pop' | 'fade' | 'slide-up' | 'slide-down' | 'slide-left' | 'slide-right' | 'scale-in' | 'none';
    delay?: number;
    duration?: number;
    loop?: 'float' | 'rotate' | 'orbit' | 'pulse' | 'breathe' | 'wave' | 'pendulum' | 'dash-flow' | 'tick' | 'none';
    speed?: number;
    amplitude?: number;
    orbitRadius?: number;
    orbitCenterX?: number;
    orbitCenterY?: number;
    startAngle?: number;
  };
}

export interface MotionLayer {
  kind:
    | 'headline'
    | 'glass-panel'
    | 'stat-bar'
    | 'list-item'
    | 'typing-bar'
    | 'sparkline'
    | 'equalizer'
    | 'halo-orb'
    | 'inline-vector'
    | 'media-card';
  imageUrl?: string;
  rounded?: number;
  text?: string;
  kicker?: string;
  subtext?: string;
  highlightWord?: string;
  revealStyle?: 'blur-cascade' | 'mask-up' | 'tracking-settle' | 'word-pop';
  size?: 'xl' | 'lg' | 'md' | 'sm';
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  title?: string;
  subtitle?: string;
  badge?: string;
  meta?: string;
  caption?: string;
  valueText?: string;
  label?: string;
  targetPercent?: number;
  styleVariant?: 'pill-slider' | 'ring-gauge' | 'bar-meter' | 'big-kpi';
  activeHighlight?: boolean;
  placeholder?: string;
  points?: number[];
  barCount?: number;
  barHeight?: number;
  orbSize?: number;
  accentColor?: string;
  width?: string | number;
  colSpan?: number;
  delayFrames?: number;
  enterMotion?: 'blur-in' | 'spring-up' | 'slide-left' | 'slide-right' | 'scale-pop' | 'fade';
  tiltDeg?: number;
  glow?: boolean;
  layers?: MotionLayer[];
  shapes?: VectorShape[];
  defs?: VectorDef[];
  viewBox?: string;
  vectorHeight?: number;
}

export interface VisualElement {
  type:
    | 'vector-canvas'
    | 'motion-stage'
    | 'word-cascade'
    | 'kinetic-focus'
    | 'vector-metaphor'
    | 'notification-stack'
    | 'orb-waveform'
    | 'glass-app-card'
    | 'media-window'
    | 'bento-grid'
    | 'kinetic-contrast'
    | 'orbital-badge'
    | 'floating-cards'
    | 'bubble-cluster'
    | 'split-showcase'
    | 'character-spotlight'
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
  imagePrompt?: string;
  imageUrl?: string;
  align?: 'media-left' | 'media-right';
  cards?: ShowcaseCard[];
  bubbles?: BubbleItem[];
  items?: string[];
  bullets?: string[];
  metrics?: Array<{ label: string; value: string }>;
  quoteAuthor?: string;
  characterName?: string;
  accentColor?: string;
  secondaryColor?: string;
  topText?: string;
  bottomText?: string;
  typographyStyle?: 'blur-cascade' | 'clean-fade' | 'tracking-settle';
  viewBox?: string;
  defs?: VectorDef[];
  shapes?: VectorShape[];
  backdropGlow?: { color?: string; radius?: number; cx?: number; cy?: number; intensity?: number };
  arrangement?: 'center-stack' | 'split-horizontal' | 'split-vertical' | 'bento-custom' | 'floating-angled';
  deviceFrame?: 'none' | 'phone' | 'browser' | 'tablet';
  tilt3d?: { rotateX?: number; rotateY?: number; rotateZ?: number };
  layers?: MotionLayer[];
  hideSubtitles?: boolean;
  metaphor?:
    | 'interlocking-rings'
    | 'decision-tree'
    | 'stepping-stones'
    | 'light-beam'
    | 'trajectory-line'
    | 'drafting-objects';
  iconKind?: 'hammer' | 'prism' | 'curve' | 'rocket' | 'wallet' | 'gear' | 'chart' | 'clock';
  variant?: 'menu' | 'stat-pill' | 'player' | 'search';
  notifications?: Array<{ name: string; message: string; time?: string; handle?: string; glowColor?: string }>;
  progressPercent?: number;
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
  remotionVisual?: {
    type: 'pen-explainer';
    stage: 'overview' | 'exploded' | 'tip' | 'ink-flow' | 'writing';
    heading: string;
  };
  layout?:
    | 'story-frame'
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
  narrationCue?: string;
  visualLabel?: string;
  mediaType?: 'image' | 'video' | 'animation';
  animationStyle?: string;
  imagePrompt?: string;
  motionPrompt?: string;
  imageUrl?: string;
  videoUrl?: string;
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
    haloRings?: boolean;
    gridSize?: number;
    ambientOrbs?: Array<{ x?: number; y?: number; radius?: number; color?: string; opacity?: number }>;
  };
  background?: {
    css?: string;
    particleType?: 'circles' | 'squares' | 'lines' | 'organic' | 'none';
  };
  decorations?: {
    glowColor?: string;
    gridOpacity?: number;
    showVisualizer?: boolean;
    cameraMotion?: 'push' | 'pull' | 'pan-left' | 'pan-right' | 'drift' | 'static' | 'slow-zoom-in' | 'slow-zoom-out' | 'gentle-drift';
  };
  containerStyle?: React.CSSProperties;
  elements: VisualElement[];
}

export interface FreeformVideoProps {
  durationSeconds?: number;
  aspectRatio?: '16:9' | '9:16';
  templateStyle?: 'motion-graphics' | 'story-mode';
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
  aspectRatio: '16:9',
  templateStyle: 'motion-graphics',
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
            { artwork: 'character-hero', size: 'lg', x: 74, y: 34, bgColor: '#fde047' },
            { artwork: 'camera-lens', size: 'md', x: 64, y: 66, bgColor: '#ffffff' },
          ],
        },
      ],
    },
  ],
};

function isLightCanvas(scene: FreeformScene): boolean {
  const mode = scene.canvas?.mode;
  if (mode === 'light' || mode === 'studio-light' || mode === 'drafting-grid' || mode === 'editorial') return true;
  if (mode === 'vibrant' || mode === 'dark' || mode === 'obsidian-glow' || mode === 'blur-backdrop' || mode === 'story-cinema') return false;
  const bg = (scene.canvas?.background || scene.background?.css || '').toLowerCase();
  return bg.includes('#fff') || bg.includes('#faf') || bg.includes('#fef') || bg.includes('#f3f') || bg.includes('#ece') || bg.includes('255, 255, 255');
}

function getSceneColors(scene: FreeformScene, fallbackAccent: string, useUnifiedMotionStyle = false) {
  const light = useUnifiedMotionStyle ? isLightCanvas(scene) : isLightCanvas(scene);
  const mode = scene.canvas?.mode;
  const defaultBg =
    mode === 'drafting-grid'
      ? '#ececee'
      : mode === 'studio-light'
        ? '#f3f4f6'
        : mode === 'obsidian-glow'
          ? '#090b10'
          : light
            ? '#f5f5f7'
            : '#090b10';
  const bg = scene.canvas?.background || scene.background?.css || defaultBg;
  const textColor = scene.canvas?.textColor || (light ? '#111827' : '#f8fafc');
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
  isPortrait: boolean;
  style?: React.CSSProperties;
}> = ({
  words,
  highlightWord,
  staggerStyle = 'staircase',
  frame,
  fps,
  textColor,
  accentColor,
  isPortrait,
  style,
}) => {
  const stepFrames = 5;
  const baseFont = isPortrait ? 66 : 82;
  const hiFont = isPortrait ? 78 : 96;

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        justifyContent: staggerStyle === 'punch' || isPortrait ? 'center' : 'flex-start',
        gap: isPortrait ? '10px 18px' : '14px 26px',
        maxWidth: isPortrait ? 900 : 1180,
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
        const staircaseOffset = staggerStyle === 'staircase' ? (idx % 3) * (isPortrait ? 8 : 14) : 0;

        return (
          <span
            key={idx}
            style={{
              display: 'inline-block',
              fontSize: isHighlight ? hiFont : baseFont,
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
 * 2. Dramatic High-Contrast Typography Pair
 */
const KineticContrastDisplay: React.FC<{
  content?: string;
  kicker?: string;
  kickerPosition?: 'top' | 'bottom';
  kickerColor?: string;
  textColor: string;
  accentColor: string;
  isPortrait: boolean;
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
  isPortrait,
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
        fontSize: isPortrait ? 38 : 48,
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
        maxWidth: isPortrait ? 940 : 1450,
        ...style,
      }}
    >
      {kickerPosition === 'top' && kickerEl}
      <div
        style={{
          fontSize: isPortrait ? 88 : 118,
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
 * 4. Floating Framed Visual Showcase Cards (Supports AI imageUrl + fallback MotionArtwork)
 */
const FloatingCardsDisplay: React.FC<{
  cards: ShowcaseCard[];
  accentColor: string;
  secondaryColor: string;
  textColor: string;
  isLight: boolean;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({ cards = [], accentColor, secondaryColor, isLight, isPortrait, frame, fps }) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        alignItems: isPortrait ? 'center' : 'flex-end',
        justifyContent: 'center',
        gap: isPortrait ? 20 : 28,
        width: '100%',
        maxWidth: isPortrait ? 860 : 1620,
        marginTop: 12,
      }}
    >
      {cards.map((card, idx) => {
        const localF = Math.max(0, frame - idx * 4);
        const s = spring({ frame: localF, fps, config: { damping: 14, stiffness: 130 } });
        const waveOffset = isPortrait ? 0 : Math.abs(idx - (cards.length - 1) / 2) * 14 - 16;
        const floatBob = Math.sin(frame / 18 + idx * 1.4) * 5;
        const borderCol = card.accentColor || accentColor;

        return (
          <div
            key={idx}
            style={{
              flex: isPortrait ? '0 0 auto' : '1 1 260px',
              width: isPortrait ? '100%' : undefined,
              maxWidth: isPortrait ? 720 : 360,
              minHeight: isPortrait ? 190 : 255,
              borderRadius: 24,
              background: isLight ? '#ffffff' : 'rgba(15, 23, 42, 0.92)',
              border: `4px solid ${borderCol}`,
              boxShadow: `0 22px 48px rgba(0,0,0,${isLight ? 0.14 : 0.45})`,
              padding: card.imageUrl ? '14px' : '20px 22px',
              display: 'flex',
              flexDirection: isPortrait && card.imageUrl ? 'row' : 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              textAlign: isPortrait && card.imageUrl ? 'left' : 'center',
              opacity: s,
              transform: `translateY(${(1 - s) * 90 + waveOffset + floatBob}px) scale(${0.9 + s * 0.1})`,
              overflow: 'hidden',
            }}
          >
            {card.imageUrl ? (
              <Img
                src={card.imageUrl}
                style={{
                  width: isPortrait ? 160 : '100%',
                  height: isPortrait ? 150 : 175,
                  borderRadius: 16,
                  objectFit: 'cover',
                  flexShrink: 0,
                }}
              />
            ) : (
              <div style={{ width: 140, height: 140, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <MotionArtwork
                  kind={card.artwork || 'abstract-waves'}
                  frame={frame + idx * 10}
                  fps={fps}
                  accentColor={borderCol}
                  secondaryColor={secondaryColor}
                  inkColor={isLight ? '#0f172a' : '#f8fafc'}
                  size={135}
                />
              </div>
            )}

            <div style={{ padding: card.imageUrl ? '4px 8px 8px 8px' : 0 }}>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 800,
                  color: isLight ? '#0f172a' : '#ffffff',
                  lineHeight: 1.2,
                  marginBottom: 4,
                }}
              >
                {card.title}
              </div>
              {card.caption && (
                <div
                  style={{
                    fontSize: 17,
                    fontWeight: 500,
                    color: isLight ? '#475569' : '#cbd5e1',
                    lineHeight: 1.32,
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
 * 5. Playful Depth-Staggered Circular Bubble Constellation (Supports AI imageUrl portraits & characters!)
 */
const BubbleClusterDisplay: React.FC<{
  bubbles: BubbleItem[];
  accentColor: string;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({ bubbles = [], accentColor, isPortrait, frame, fps }) => {
  const sizeMap = isPortrait ? { lg: 190, md: 115, sm: 76 } : { lg: 220, md: 120, sm: 72 };
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {bubbles.map((b, idx) => {
        const localF = Math.max(0, frame - idx * 5);
        const pop = spring({ frame: localF, fps, config: { damping: 11, stiffness: 160 } });
        const px = sizeMap[b.size || 'md'] || 130;
        const bobX = Math.cos(frame / 24 + idx * 2) * 10;
        const bobY = Math.sin(frame / 20 + idx * 1.5) * 12;

        // Adjust coordinates gracefully for portrait mode so bubbles sit below/above centered text
        const posX = b.x ?? (isPortrait ? 50 + (idx % 2 === 0 ? -22 : 22) : 74);
        const posY = b.y ?? (isPortrait ? 65 + idx * 10 : 36);

        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: `${posX}%`,
              top: `${posY}%`,
              width: px,
              height: px,
              borderRadius: '50%',
              backgroundColor: b.bgColor || accentColor,
              border: '6px solid rgba(255,255,255,0.94)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.24)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `translate(-50%, -50%) translate(${bobX}px, ${bobY}px) scale(${pop})`,
              opacity: pop,
              overflow: 'hidden',
            }}
          >
            {b.imageUrl ? (
              <Img src={b.imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <MotionArtwork
                kind={b.artwork || 'character-hero'}
                frame={frame}
                fps={fps}
                accentColor={accentColor}
                inkColor="#0f172a"
                size={px * 0.74}
              />
            )}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * 6. Asymmetric Split Composition (Supports Real AI Images / Characters OR Vector Illustrations!)
 */
const SplitShowcaseDisplay: React.FC<{
  kicker?: string;
  content?: string;
  subcontent?: string;
  artwork?: string;
  imageUrl?: string;
  align?: 'media-left' | 'media-right';
  textColor: string;
  accentColor: string;
  secondaryColor: string;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({
  kicker,
  content,
  subcontent,
  artwork = 'abstract-waves',
  imageUrl,
  align = 'media-right',
  textColor,
  accentColor,
  secondaryColor,
  isPortrait,
  frame,
  fps,
}) => {
  const textSpring = spring({ frame, fps, config: { damping: 15, stiffness: 130 } });
  const artSpring = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 14, stiffness: 120 } });
  const floatY = Math.sin(frame / 22) * 8;

  const textBlock = (
    <div
      style={{
        flex: isPortrait ? '0 0 auto' : '1 1 54%',
        textAlign: isPortrait ? 'center' : 'left',
        display: 'flex',
        flexDirection: 'column',
        alignItems: isPortrait ? 'center' : 'flex-start',
        gap: 16,
        opacity: textSpring,
        transform: `translateX(${(1 - textSpring) * (isPortrait ? 0 : align === 'media-right' ? -40 : 40)}px)`,
      }}
    >
      {kicker && (
        <div style={{ fontSize: isPortrait ? 28 : 32, fontWeight: 700, color: accentColor, letterSpacing: '0.02em' }}>
          {kicker}
        </div>
      )}
      <div
        style={{
          fontSize: isPortrait ? 64 : 82,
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
            fontSize: isPortrait ? 26 : 30,
            fontWeight: 500,
            lineHeight: 1.38,
            color: textColor,
            opacity: 0.78,
            maxWidth: isPortrait ? 820 : 680,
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
        flex: isPortrait ? '0 0 auto' : '1 1 42%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: artSpring,
        transform: `translateY(${(1 - artSpring) * 45 + floatY}px) scale(${0.92 + artSpring * 0.08})`,
      }}
    >
      {imageUrl ? (
        <div
          style={{
            width: isPortrait ? 560 : 540,
            height: isPortrait ? 520 : 480,
            borderRadius: 32,
            overflow: 'hidden',
            boxShadow: '0 28px 65px rgba(0,0,0,0.22)',
            border: `4px solid ${accentColor}44`,
          }}
        >
          <Img src={imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      ) : (
        <MotionArtwork
          kind={artwork}
          frame={frame}
          fps={fps}
          accentColor={accentColor}
          secondaryColor={secondaryColor}
          inkColor={textColor}
          size={isPortrait ? 400 : 480}
        />
      )}
    </div>
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isPortrait ? 'column' : align === 'media-left' ? 'row-reverse' : 'row',
        alignItems: 'center',
        justifyContent: isPortrait ? 'center' : 'space-between',
        gap: isPortrait ? 44 : 56,
        width: '100%',
        maxWidth: isPortrait ? 920 : 1600,
      }}
    >
      {textBlock}
      {artBlock}
    </div>
  );
};

/**
 * 7. Character Spotlight (Motion Graphics character showcase card/cutout)
 */
const CharacterSpotlightDisplay: React.FC<{
  imageUrl?: string;
  artwork?: string;
  characterName?: string;
  content?: string;
  accentColor: string;
  textColor: string;
  frame: number;
  fps: number;
}> = ({ imageUrl, artwork = 'character-hero', characterName, content, accentColor, textColor, frame, fps }) => {
  const s = spring({ frame, fps, config: { damping: 13, stiffness: 130 } });
  const floatY = Math.sin(frame / 20) * 10;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 20,
        opacity: s,
        transform: `translateY(${(1 - s) * 50 + floatY}px) scale(${0.88 + s * 0.12})`,
      }}
    >
      <div
        style={{
          width: 400,
          height: 400,
          borderRadius: '50%',
          border: `6px solid ${accentColor}`,
          boxShadow: `0 25px 65px ${accentColor}44`,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(255,255,255,0.08)',
        }}
      >
        {imageUrl ? (
          <Img src={imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <MotionArtwork kind={artwork} frame={frame} fps={fps} accentColor={accentColor} inkColor={textColor} size={360} />
        )}
      </div>
      {characterName && (
        <div style={{ fontSize: 38, fontWeight: 900, color: accentColor, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
          {characterName}
        </div>
      )}
      {content && (
        <div style={{ fontSize: 34, fontWeight: 700, color: textColor, maxWidth: 900, textAlign: 'center', lineHeight: 1.25 }}>
          {content}
        </div>
      )}
    </div>
  );
};

/**
 * Audio Equalizer (Strict Opt-In Only for Music Prompts)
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
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 8, height: 110, padding: '12px 24px', ...style }}>
      {bars.map((h, i) => (
        <div key={i} style={{ width: 8, height: `${h}%`, borderRadius: '4px 4px 1px 1px', background: `linear-gradient(to top, ${accentColor} 0%, #ffffff 100%)` }} />
      ))}
    </div>
  );
};

const QuoteCardDisplay: React.FC<{
  quote?: string;
  author?: string;
  accentColor: string;
  isLight: boolean;
  isPortrait: boolean;
  style?: React.CSSProperties;
}> = ({ quote = '', author = '', accentColor, isLight, isPortrait, style }) => {
  return (
    <div
      style={{
        maxWidth: isPortrait ? 900 : 1220,
        width: '88%',
        background: isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(20px)',
        borderRadius: 28,
        borderLeft: `8px solid ${accentColor}`,
        padding: isPortrait ? '36px 38px' : '48px 56px',
        boxShadow: isLight ? '0 24px 60px rgba(15, 23, 42, 0.12)' : '0 24px 60px rgba(0,0,0,0.55)',
        textAlign: 'left',
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
        ...style,
      }}
    >
      <p style={{ margin: 0, fontSize: isPortrait ? 34 : 42, fontWeight: 700, fontStyle: 'italic', color: isLight ? '#0f172a' : '#f8fafc', lineHeight: 1.32 }}>
        “{quote}”
      </p>
      {author && (
        <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: accentColor }}>
          — {author}
        </div>
      )}
    </div>
  );
};

const MetricGridDisplay: React.FC<{
  metrics?: Array<{ label: string; value: string }>;
  accentColor: string;
  isLight: boolean;
  textColor: string;
  style?: React.CSSProperties;
}> = ({ metrics = [], accentColor, isLight, textColor, style }) => {
  if (!metrics || metrics.length === 0) return null;
  return (
    <div style={{ display: 'flex', gap: 24, justifyContent: 'center', flexWrap: 'wrap', maxWidth: 1380, ...style }}>
      {metrics.map((m, idx) => (
        <div
          key={idx}
          style={{
            flex: '1 1 260px',
            maxWidth: 400,
            background: isLight ? '#f8fafc' : 'rgba(255, 255, 255, 0.08)',
            border: `2px solid ${isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.16)'}`,
            borderTop: `6px solid ${accentColor}`,
            borderRadius: 20,
            padding: '32px 24px',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1.05, color: accentColor, marginBottom: 10 }}>{m.value}</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: textColor, opacity: 0.85, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {m.label}
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * Apple Studio Word Reveal with smooth blur-to-sharp entrance + subtle concentric halo rings
 */
const KineticFocusDisplay: React.FC<{
  content?: string;
  highlightWord?: string;
  subcontent?: string;
  textColor: string;
  accentColor: string;
  isLight: boolean;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({ content = '', highlightWord, subcontent, textColor, accentColor, isLight, isPortrait, frame, fps }) => {
  const words = content.split(/\s+/).filter(Boolean);
  const stepFrames = Math.max(3, Math.min(6, Math.round(28 / Math.max(2, words.length))));
  const ringPulse = 1 + Math.sin(frame / 20) * 0.04;

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', maxWidth: isPortrait ? 920 : 1420 }}>
      {/* Soft concentric radial rings behind typography */}
      <svg
        width={isPortrait ? 860 : 1200}
        height={isPortrait ? 860 : 720}
        viewBox="0 0 800 800"
        style={{ position: 'absolute', opacity: isLight ? 0.45 : 0.22, pointerEvents: 'none', transform: `scale(${ringPulse})` }}
      >
        <circle cx="400" cy="400" r="190" fill="none" stroke={isLight ? '#94a3b8' : '#ffffff'} strokeWidth="1.2" opacity="0.55" />
        <circle cx="400" cy="400" r="290" fill="none" stroke={isLight ? '#94a3b8' : '#ffffff'} strokeWidth="1" opacity="0.38" />
        <circle cx="400" cy="400" r="380" fill="none" stroke={isLight ? '#94a3b8' : '#ffffff'} strokeWidth="0.8" opacity="0.22" />
      </svg>

      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'baseline',
          gap: isPortrait ? '12px 18px' : '14px 24px',
        }}
      >
        {words.map((word, idx) => {
          const localF = Math.max(0, frame - idx * stepFrames);
          const s = spring({ frame: localF, fps, config: { damping: 18, stiffness: 125 } });
          const blurPx = (1 - s) * 10;
          const cleanWord = word.replace(/[.,!?;:]/g, '').toLowerCase();
          const isHighlight =
            highlightWord &&
            cleanWord === highlightWord.replace(/[.,!?;:]/g, '').toLowerCase();
          return (
            <span
              key={idx}
              style={{
                display: 'inline-block',
                fontSize: isPortrait ? 64 : 84,
                fontWeight: isHighlight ? 700 : 600,
                letterSpacing: '-0.03em',
                lineHeight: 1.12,
                color: isHighlight ? accentColor : textColor,
                opacity: s,
                filter: blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
                transform: `translateY(${(1 - s) * 20}px) scale(${0.95 + s * 0.05})`,
              }}
            >
              {word}
            </span>
          );
        })}
      </div>

      {subcontent && (
        <div
          style={{
            marginTop: 22,
            fontSize: isPortrait ? 28 : 32,
            fontWeight: 500,
            color: textColor,
            opacity: interpolate(frame, [10, 24], [0, 0.72], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
          }}
        >
          {subcontent}
        </div>
      )}
    </div>
  );
};

/**
 * Minimalist Vector Metaphor & Drafting-Grid Scene (topText + animated geometric SVG + bottomText)
 */
const VectorMetaphorDisplay: React.FC<{
  topText?: string;
  bottomText?: string;
  metaphor?: string;
  iconKind?: string;
  textColor: string;
  accentColor: string;
  isLight: boolean;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({
  topText = '',
  bottomText = '',
  metaphor = 'interlocking-rings',
  iconKind = 'prism',
  textColor,
  accentColor,
  isLight,
  isPortrait,
  frame,
  fps,
}) => {
  const topReveal = spring({ frame, fps, config: { damping: 18, stiffness: 110 } });
  const graphicReveal = spring({ frame: Math.max(0, frame - 5), fps, config: { damping: 16, stiffness: 95 } });
  const bottomReveal = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 18, stiffness: 105 } });
  const lineColor = isLight ? '#1e293b' : '#f8fafc';
  const svgW = isPortrait ? 680 : 880;
  const svgH = isPortrait ? 440 : 400;

  const renderGraphic = () => {
    switch (metaphor) {
      case 'decision-tree': {
        const nodes = [60, 120, 180, 240, 300, 360, 420, 480];
        const drawProgress = interpolate(frame, [4, 28], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        return (
          <svg width={svgW} height={svgH} viewBox="0 0 540 280">
            <circle cx="270" cy="42" r="6" fill={lineColor} />
            {nodes.map((x, idx) => (
              <g key={idx}>
                <line
                  x1="270"
                  y1="42"
                  x2={270 + (x - 270) * drawProgress}
                  y2={42 + (220 - 42) * drawProgress}
                  stroke={lineColor}
                  strokeWidth="1.8"
                  opacity="0.72"
                />
                {drawProgress > 0.75 && (
                  <rect
                    x={x - 10}
                    y="210"
                    width="20"
                    height="20"
                    rx="2"
                    fill={idx === 3 || idx === 4 ? accentColor : lineColor}
                    opacity={interpolate(drawProgress, [0.75, 1], [0, 1])}
                  />
                )}
              </g>
            ))}
          </svg>
        );
      }

      case 'stepping-stones': {
        const steps = [
          { x: 65, y: 215, w: 68, h: 24 },
          { x: 185, y: 170, w: 62, h: 20 },
          { x: 300, y: 128, w: 56, h: 17 },
          { x: 405, y: 88, w: 52, h: 14 },
        ];
        return (
          <svg width={svgW} height={svgH} viewBox="0 0 540 280">
            {steps.map((st, idx) => {
              const s = spring({ frame: Math.max(0, frame - idx * 6), fps, config: { damping: 14, stiffness: 130 } });
              return (
                <polygon
                  key={idx}
                  points={`${st.x},${st.y + st.h} ${st.x + 16},${st.y} ${st.x + st.w + 16},${st.y} ${st.x + st.w},${st.y + st.h}`}
                  fill={idx === steps.length - 1 ? accentColor : lineColor}
                  opacity={s * (0.55 + idx * 0.15)}
                  transform={`translate(0 ${(1 - s) * 24})`}
                />
              );
            })}
          </svg>
        );
      }

      case 'light-beam': {
        const glowScale = 0.94 + Math.sin(frame / 14) * 0.08;
        const sphereBob = Math.sin(frame / 18) * 6;
        return (
          <svg width={svgW} height={svgH} viewBox="0 0 540 280">
            <defs>
              <linearGradient id="beamGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={lineColor} stopOpacity="0.95" />
                <stop offset="85%" stopColor={accentColor} stopOpacity="0.85" />
                <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
              </linearGradient>
              <radialGradient id="floorGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={lineColor} stopOpacity="0.4" />
                <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="270" cy="235" rx={110 * glowScale} ry="28" fill="url(#floorGlow)" />
            <rect x="260" y="10" width="20" height="215" rx="8" fill="url(#beamGrad)" opacity="0.9" />
            <rect x="266" y="10" width="8" height="205" fill="#ffffff" />
            <circle cx="270" cy={210 + sphereBob} r="16" fill={isLight ? '#0f172a' : '#050609'} stroke={lineColor} strokeWidth="2.5" />
          </svg>
        );
      }

      case 'trajectory-line': {
        const drawT = interpolate(frame, [3, 28], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        const px = 110 + drawT * 310;
        const py = 55 + drawT * 175;
        return (
          <svg width={svgW} height={svgH} viewBox="0 0 540 280">
            <line x1="110" y1="55" x2={px} y2={py} stroke={lineColor} strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
            <circle cx={px} cy={py} r="7" fill={accentColor} />
            <circle cx={px} cy={py} r={14 + Math.sin(frame / 8) * 3} fill={accentColor} opacity="0.22" />
          </svg>
        );
      }

      case 'drafting-objects': {
        const rot = Math.sin(frame / 26) * 8;
        const drift = Math.sin(frame / 20) * 8;
        return (
          <svg width={svgW} height={svgH} viewBox="0 0 600 260" style={{ overflow: 'visible' }}>
            <defs>
              <filter id="gridObjShadow" x="-30%" y="-30%" width="180%" height="180%">
                <feDropShadow dx="10" dy="16" stdDeviation="7" floodColor="rgba(0,0,0,0.24)" />
              </filter>
            </defs>
            {/* Left minimal geometric tool/icon */}
            <g transform={`translate(135, ${130 + drift}) rotate(${-22 + rot})`} filter="url(#gridObjShadow)">
              {iconKind === 'wallet' ? (
                <>
                  <rect x="-42" y="-28" width="84" height="56" rx="12" fill="#334155" />
                  <rect x="6" y="-12" width="38" height="24" rx="8" fill={accentColor} />
                  <circle cx="24" cy="0" r="5" fill="#ffffff" />
                </>
              ) : (
                <>
                  <rect x="-7" y="-20" width="14" height="68" rx="6" fill="#334155" />
                  <rect x="-26" y="-34" width="52" height="20" rx="5" fill="#94a3b8" />
                </>
              )}
            </g>
            {/* Center 3D-shaded beveled diamond */}
            <g transform={`translate(300, ${130 - drift * 0.6}) scale(${graphicReveal})`} filter="url(#gridObjShadow)">
              <polygon points="0,-42 42,0 0,42 -42,0" fill="#cbd5e1" stroke={accentColor} strokeWidth="3" />
              <polygon points="0,-42 42,0 0,0" fill="#f8fafc" opacity="0.9" />
              <polygon points="0,0 42,0 0,42" fill="#64748b" opacity="0.65" />
              <polygon points="0,0 0,42 -42,0" fill="#94a3b8" opacity="0.75" />
            </g>
            {/* Right Bezier curve with golden control handles */}
            <g transform={`translate(430, ${142 + drift * 0.5})`} filter="url(#gridObjShadow)">
              <path d="M-35 16 Q0 -45 45 14" fill="none" stroke={accentColor} strokeWidth="6" strokeLinecap="round" />
              <line x1="-50" y1="16" x2="-12" y2="16" stroke="#eab308" strokeWidth="4" strokeLinecap="round" />
              <line x1="22" y1="14" x2="62" y2="14" stroke="#eab308" strokeWidth="4" strokeLinecap="round" />
              <circle cx="-50" cy="16" r="4.5" fill="#eab308" />
              <circle cx="-12" cy="16" r="4.5" fill="#eab308" />
              <circle cx="22" cy="14" r="4.5" fill="#eab308" />
              <circle cx="62" cy="14" r="4.5" fill="#eab308" />
            </g>
          </svg>
        );
      }

      case 'interlocking-rings':
      default: {
        const spin = frame * 1.1;
        return (
          <svg width={svgW} height={svgH} viewBox="0 0 540 300">
            {[
              { cx: 270, cy: 102, dir: 1 },
              { cx: 214, cy: 192, dir: -1 },
              { cx: 326, cy: 192, dir: 1 },
            ].map((ring, idx) => (
              <g key={idx} transform={`rotate(${spin * ring.dir} ${ring.cx} ${ring.cy})`}>
                <circle
                  cx={ring.cx}
                  cy={ring.cy}
                  r="58"
                  fill="none"
                  stroke={lineColor}
                  strokeWidth="2.2"
                  strokeDasharray="240 24"
                  opacity="0.9"
                />
                <circle cx={ring.cx} cy={ring.cy} r="4.5" fill={idx === 0 ? accentColor : lineColor} />
                <rect x={ring.cx + 52} y={ring.cy - 4} width="8" height="8" fill={lineColor} opacity="0.85" />
              </g>
            ))}
          </svg>
        );
      }
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isPortrait ? 32 : 22,
        maxWidth: isPortrait ? 920 : 1360,
        width: '100%',
      }}
    >
      {topText && (
        <div
          style={{
            fontSize: isPortrait ? 38 : 42,
            fontWeight: 500,
            letterSpacing: '-0.02em',
            color: textColor,
            opacity: topReveal,
            transform: `translateY(${(1 - topReveal) * 18}px)`,
            textAlign: 'center',
          }}
        >
          {topText}
        </div>
      )}

      <div style={{ transform: `scale(${0.92 + graphicReveal * 0.08})`, opacity: graphicReveal }}>
        {renderGraphic()}
      </div>

      {bottomText && (
        <div
          style={{
            fontSize: isPortrait ? 38 : 44,
            fontWeight: 600,
            letterSpacing: '-0.02em',
            color: textColor,
            opacity: bottomReveal,
            transform: `translateY(${(1 - bottomReveal) * 18}px)`,
            textAlign: 'center',
          }}
        >
          {bottomText}
        </div>
      )}
    </div>
  );
};

/**
 * 3D Perspective Smartphone & Cascading Frosted Notification Pills (matches ref_1!)
 */
const NotificationStackDisplay: React.FC<{
  notifications?: Array<{ name: string; message: string; time?: string; handle?: string; glowColor?: string }>;
  content?: string;
  accentColor: string;
  isLight: boolean;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({ notifications = [], content = '', accentColor, isLight, isPortrait, frame, fps }) => {
  const defaultNotes = [
    { name: 'Alex', message: 'Still waiting for your approval', time: '18:20', glowColor: '#10b981' },
    { name: 'Sara', message: 'Can we launch the campaign now?', time: '18:22', glowColor: '#38bdf8' },
    { name: 'Will', message: 'Updated the live metrics deck', time: '18:25', glowColor: '#a855f7' },
    { name: 'Maya', message: 'Confirmed for tomorrow morning!', time: '18:27', glowColor: '#10b981' },
  ];
  const cards = notifications.length > 0 ? notifications : defaultNotes;
  const phoneRise = spring({ frame, fps, config: { damping: 16, stiffness: 105 } });

  return (
    <div style={{ position: 'relative', width: '100%', height: isPortrait ? 1100 : 720, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {/* Tilted Smartphone Shell */}
      <div
        style={{
          width: isPortrait ? 360 : 320,
          height: isPortrait ? 700 : 610,
          borderRadius: 48,
          background: 'linear-gradient(160deg, #1e293b 0%, #090d16 100%)',
          border: '6px solid #334155',
          boxShadow: '0 40px 90px rgba(0,0,0,0.45)',
          transform: `perspective(1100px) rotateX(${(1 - phoneRise) * 28}deg) translateY(${(1 - phoneRise) * 90}px) scale(${0.92 + phoneRise * 0.08})`,
          opacity: phoneRise,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          paddingTop: 28,
        }}
      >
        <div style={{ width: 96, height: 22, borderRadius: 999, background: '#020617', marginBottom: 42 }} />
        {content && (
          <div style={{ fontSize: 28, fontWeight: 600, color: '#f8fafc', opacity: 0.9, padding: '0 22px', textAlign: 'center' }}>
            {content}
          </div>
        )}
      </div>

      {/* Cascading Glowing Frosted Notification Cards */}
      {cards.slice(0, 5).map((item, idx) => {
        const delay = 4 + idx * 4;
        const enter = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 15, stiffness: 120 } });
        const fromLeft = idx % 2 === 0;
        const slideX = (fromLeft ? -1 : 1) * (1 - enter) * 220 + Math.sin((frame + idx * 18) / 28) * 14;
        const yPos = isPortrait ? 200 + idx * 145 : 105 + idx * 108;
        const rim = item.glowColor || accentColor;

        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              top: yPos,
              left: isPortrait ? (fromLeft ? '6%' : '18%') : fromLeft ? '14%' : '36%',
              width: isPortrait ? 520 : 580,
              background: isLight ? 'rgba(255,255,255,0.92)' : 'rgba(248, 250, 252, 0.94)',
              color: '#0f172a',
              borderRadius: 20,
              padding: '16px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              border: `1.5px solid ${rim}88`,
              boxShadow: `0 18px 42px rgba(0,0,0,0.22), 0 0 22px ${rim}44`,
              backdropFilter: 'blur(14px)',
              opacity: enter,
              transform: `translateX(${slideX}px) scale(${0.92 + enter * 0.08})`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: `linear-gradient(135deg, ${rim} 0%, #1e293b 100%)`,
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {item.name?.[0] || 'A'}
              </div>
              <div style={{ textAlign: 'left', minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 20 }}>{item.name}</div>
                <div style={{ fontSize: 16, color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {item.message}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#059669' }}>{item.time || '18:20'}</span>
              <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#10b981', color: '#fff', fontSize: 12, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                2
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Glowing Radial Orb + Live Animated Waveform Strip + Accent Headline (matches ref_1!)
 */
const OrbWaveformDisplay: React.FC<{
  content?: string;
  highlightWord?: string;
  accentColor: string;
  textColor: string;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({ content = 'Instant Replies', highlightWord = 'Replies', accentColor, textColor, isPortrait, frame, fps }) => {
  const s = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const words = content.split(/\s+/).filter(Boolean);
  const resolvedAccent = accentColor || '#3b82f6';
  const pulse = 1 + Math.sin(frame / 10) * 0.08;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: isPortrait ? 38 : 30 }}>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center', opacity: s, transform: `translateY(${(1 - s) * 20}px)` }}>
        {words.map((w, idx) => {
          const isHi = w.toLowerCase().replace(/[.,!?]/g, '') === highlightWord.toLowerCase().replace(/[.,!?]/g, '');
          return (
            <span
              key={idx}
              style={{
                fontSize: isPortrait ? 64 : 84,
                fontWeight: 700,
                letterSpacing: '-0.03em',
                color: isHi ? resolvedAccent : textColor,
              }}
            >
              {w}
            </span>
          );
        })}
      </div>

      {/* Animated Equalizer Bars */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 74, opacity: s }}>
        {Array.from({ length: 28 }).map((_, i) => {
          const centerDist = Math.abs(i - 13.5) / 14;
          const wave = Math.abs(Math.sin(frame * 0.25 + i * 0.7)) * (1 - centerDist * 0.65);
          const h = Math.max(8, Math.round(12 + wave * 64));
          return (
            <div
              key={i}
              style={{
                width: 4,
                height: h,
                borderRadius: 999,
                background: i % 3 === 0 ? resolvedAccent : '#e2e8f0',
                opacity: 0.45 + wave * 0.55,
              }}
            />
          );
        })}
      </div>

      {/* Luminous Sphere Inside Halo Rings */}
      <div style={{ position: 'relative', width: isPortrait ? 280 : 250, height: isPortrait ? 280 : 250, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 12 }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: `1.5px solid ${resolvedAccent}55`,
            transform: `scale(${pulse * 1.15})`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 28,
            borderRadius: '50%',
            border: `1.5px solid ${resolvedAccent}88`,
            transform: `scale(${2 - pulse})`,
          }}
        />
        <div
          style={{
            width: isPortrait ? 136 : 124,
            height: isPortrait ? 136 : 124,
            borderRadius: '50%',
            background: `radial-gradient(circle at 35% 30%, #ffffff 0%, ${resolvedAccent} 45%, #1e1b4b 100%)`,
            boxShadow: `0 0 65px ${resolvedAccent}, 0 0 120px ${resolvedAccent}88`,
            transform: `scale(${s * (0.96 + Math.sin(frame / 12) * 0.05)})`,
          }}
        />
      </div>
    </div>
  );
};

/**
 * Frosted Glass App Menu Card OR Live Slider Stat Pill (matches ref_1 Business menu & ref_2 Cardio Fitness pill!)
 */
const GlassAppCardDisplay: React.FC<{
  variant?: 'menu' | 'stat-pill';
  content?: string;
  kicker?: string;
  items?: string[];
  progressPercent?: number;
  accentColor: string;
  isLight: boolean;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({
  variant = 'menu',
  content = 'Overview',
  kicker = 'Metric',
  items = ['Leadership', 'Teamwork', 'Execution', 'Growth'],
  progressPercent = 76,
  accentColor,
  isLight,
  isPortrait,
  frame,
  fps,
}) => {
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 125 } });

  if (variant === 'stat-pill') {
    const fillPct = interpolate(frame, [6, 36], [12, progressPercent], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <div
        style={{
          width: isPortrait ? 560 : 540,
          borderRadius: 42,
          padding: '34px 40px',
          background: isLight
            ? `linear-gradient(135deg, ${accentColor}26 0%, ${accentColor}12 100%)`
            : `linear-gradient(135deg, rgba(255,255,255,0.12) 0%, ${accentColor}22 100%)`,
          border: `1.5px solid ${accentColor}55`,
          boxShadow: isLight ? '0 24px 60px rgba(0,0,0,0.08)' : '0 24px 60px rgba(0,0,0,0.45)',
          backdropFilter: 'blur(20px)',
          transform: `scale(${0.88 + enter * 0.12}) translateY(${(1 - enter) * 26}px)`,
          opacity: enter,
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 28, height: 28, borderRadius: '50%', background: accentColor, boxShadow: `0 0 18px ${accentColor}99` }} />
          <span style={{ fontSize: 30, fontWeight: 700, color: accentColor }}>{kicker}</span>
          <span style={{ fontSize: 28, fontWeight: 500, color: isLight ? '#64748b' : '#cbd5e1' }}>{content}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 22 }}>
          <div style={{ fontSize: 26, fontWeight: 700, color: isLight ? '#111827' : '#ffffff' }}>
            Peak <span style={{ fontWeight: 400, opacity: 0.72 }}>range</span>
          </div>
          <div style={{ flex: 1, height: 22, borderRadius: 999, background: isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.14)', padding: 4, display: 'flex', alignItems: 'center' }}>
            <div style={{ width: `${fillPct}%`, height: '100%', borderRadius: 999, background: accentColor }} />
          </div>
        </div>
      </div>
    );
  }

  const activeIdx = Math.floor(frame / 18) % Math.max(1, items.length);
  return (
    <div
      style={{
        width: isPortrait ? 560 : 580,
        borderRadius: 38,
        overflow: 'hidden',
        background: isLight ? 'rgba(255,255,255,0.88)' : 'rgba(13, 16, 26, 0.88)',
        border: `1.5px solid ${isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.22)'}`,
        boxShadow: isLight ? '0 32px 80px rgba(0,0,0,0.12)' : '0 32px 90px rgba(0,0,0,0.65)',
        backdropFilter: 'blur(24px)',
        transform: `scale(${0.9 + enter * 0.1}) translateY(${(1 - enter) * 30}px)`,
        opacity: enter,
      }}
    >
      {/* Brushed Gradient Header */}
      <div
        style={{
          padding: '28px 34px',
          background: isLight
            ? `linear-gradient(135deg, ${accentColor}30 0%, rgba(226,232,240,0.75) 100%)`
            : `linear-gradient(135deg, rgba(148,163,184,0.45) 0%, rgba(51,65,85,0.35) 100%)`,
          fontSize: 38,
          fontWeight: 700,
          color: isLight ? '#0f172a' : '#ffffff',
          textAlign: 'left',
          letterSpacing: '-0.02em',
        }}
      >
        {content}
      </div>

      {/* Menu Rows */}
      <div style={{ padding: '18px 26px 26px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {items.slice(0, 4).map((item, idx) => {
          const isCurrent = idx === activeIdx;
          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                padding: '12px 16px',
                borderRadius: 16,
                background: isCurrent ? (isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.09)') : 'transparent',
                color: isCurrent ? (isLight ? '#0f172a' : '#ffffff') : isLight ? 'rgba(15,23,42,0.48)' : 'rgba(255,255,255,0.45)',
                fontSize: 26,
                fontWeight: isCurrent ? 700 : 500,
                textAlign: 'left',
              }}
            >
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  border: `2px solid ${isCurrent ? accentColor : 'currentColor'}`,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 14,
                  flexShrink: 0,
                }}
              >
                {idx + 1}
              </span>
              <span>{item}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Clean Player Mockup OR Typewriter Search Bar (matches ref_2 YouTube player card & ref_1 search bar!)
 */
const MediaWindowDisplay: React.FC<{
  variant?: 'player' | 'search';
  content?: string;
  subcontent?: string;
  accentColor: string;
  isLight: boolean;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({ variant = 'player', content = '', subcontent = '', accentColor, isLight, isPortrait, frame, fps }) => {
  const s = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });

  if (variant === 'search') {
    const typedCount = Math.floor(interpolate(frame, [6, 38], [0, content.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
    const visibleQuery = content.slice(0, typedCount);
    const cursorBlink = Math.floor(frame / 10) % 2 === 0;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, opacity: s, transform: `scale(${0.92 + s * 0.08})` }}>
        {subcontent && (
          <div style={{ fontSize: isPortrait ? 38 : 48, fontWeight: 700, color: isLight ? '#0f172a' : '#ffffff', letterSpacing: '-0.02em' }}>
            {subcontent}
          </div>
        )}
        <div
          style={{
            width: isPortrait ? 640 : 760,
            borderRadius: 22,
            border: `2.5px solid ${isLight ? '#cbd5e1' : 'rgba(255,255,255,0.85)'}`,
            background: isLight ? '#ffffff' : '#0f172a',
            padding: '18px 26px',
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            boxShadow: `0 18px 46px rgba(0,0,0,0.22), 0 0 28px ${accentColor}33`,
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={isLight ? '#0f172a' : '#ffffff'} strokeWidth="2.4">
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.2" y2="16.2" />
          </svg>
          <span style={{ fontSize: isPortrait ? 28 : 32, fontWeight: 600, color: isLight ? '#0f172a' : '#ffffff', textAlign: 'left', flex: 1 }}>
            {visibleQuery}
            <span style={{ opacity: cursorBlink ? 1 : 0, color: accentColor }}>|</span>
          </span>
        </div>
      </div>
    );
  }

  const scrub = interpolate(frame, [4, 65], [18, 86], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ width: isPortrait ? 760 : 940, opacity: s, transform: `scale(${0.92 + s * 0.08}) translateY(${(1 - s) * 24}px)` }}>
      <div
        style={{
          borderRadius: 24,
          background: '#0f1117',
          aspectRatio: '16 / 9',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: isPortrait ? 24 : 34,
          boxShadow: '0 32px 80px rgba(0,0,0,0.28)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div />
        <div style={{ fontSize: isPortrait ? 30 : 40, fontWeight: 600, color: 'rgba(255,255,255,0.65)', textAlign: 'center', padding: '0 20px' }}>
          {content}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ width: '100%', height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
            <div style={{ width: `${scrub}%`, height: '100%', background: accentColor || '#ef4444' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'rgba(255,255,255,0.72)', fontSize: 16, fontWeight: 600 }}>
            <span>▶ Playing</span>
            <span>HD · 30fps</span>
          </div>
        </div>
      </div>
      {subcontent && (
        <div style={{ marginTop: 18, textAlign: 'left', fontSize: 24, fontWeight: 700, color: isLight ? '#111827' : '#f8fafc' }}>
          {subcontent}
        </div>
      )}
    </div>
  );
};

/**
 * Staggered Multi-Card Bento Showcase Grid (matches ref_2 Apple card montage!)
 */
const BentoGridDisplay: React.FC<{
  cards?: ShowcaseCard[];
  accentColor: string;
  isLight: boolean;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({ cards = [], accentColor, isLight, isPortrait, frame, fps }) => {
  const drift = interpolate(frame, [0, 90], [18, -18], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const visibleCards = cards.slice(0, isPortrait ? 4 : 6);
  const cols = isPortrait ? 2 : 3;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: isPortrait ? 18 : 22,
        width: '100%',
        maxWidth: isPortrait ? 880 : 1380,
        transform: `translateY(${drift}px)`,
      }}
    >
      {visibleCards.map((c, idx) => {
        const s = spring({ frame: Math.max(0, frame - idx * 3), fps, config: { damping: 16, stiffness: 120 } });
        const cardAccent = c.accentColor || accentColor;
        return (
          <div
            key={idx}
            style={{
              borderRadius: 20,
              padding: isPortrait ? '24px 20px' : '28px 26px',
              background: isLight
                ? '#ffffff'
                : `linear-gradient(155deg, ${cardAccent}28 0%, rgba(17,24,39,0.92) 100%)`,
              border: `1.5px solid ${cardAccent}44`,
              boxShadow: isLight ? '0 16px 36px rgba(0,0,0,0.08)' : '0 20px 44px rgba(0,0,0,0.45)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14,
              minHeight: isPortrait ? 185 : 195,
              opacity: s,
              transform: `scale(${0.92 + s * 0.08})`,
              textAlign: 'left',
            }}
          >
            <div style={{ width: 38, height: 38, borderRadius: 10, background: cardAccent, opacity: 0.9 }} />
            <div>
              <div style={{ fontSize: isPortrait ? 26 : 30, fontWeight: 800, color: isLight ? '#0f172a' : '#ffffff', letterSpacing: '-0.02em' }}>
                {c.title}
              </div>
              {c.caption && (
                <div style={{ fontSize: isPortrait ? 18 : 19, color: isLight ? '#475569' : '#cbd5e1', marginTop: 6, lineHeight: 1.3 }}>
                  {c.caption}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const numOr = (val: unknown, fallback: number): number => {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
};

const resolveVectorColor = (
  token: string | undefined,
  ctx: { accentColor: string; secondaryColor: string; textColor: string; isLight: boolean },
  fallback = 'none'
): string => {
  if (!token || typeof token !== 'string') return fallback;
  const normalized = token.trim().toLowerCase();
  if (normalized === 'accent') return ctx.accentColor;
  if (normalized === 'secondary') return ctx.secondaryColor;
  if (normalized === 'ink' || normalized === 'text') return ctx.textColor;
  if (normalized === 'muted') return ctx.isLight ? 'rgba(15,23,42,0.34)' : 'rgba(255,255,255,0.42)';
  if (normalized === 'glass') return ctx.isLight ? 'rgba(255,255,255,0.74)' : 'rgba(255,255,255,0.12)';
  if (normalized === 'paper') return ctx.isLight ? '#ffffff' : '#0f172a';
  return token;
};

const renderKineticWords = (
  text: string,
  {
    highlightWord,
    revealStyle = 'blur-cascade',
    frame,
    fps,
    textColor,
    accentColor,
    fontSize,
    fontWeight = 600,
    italic = false,
    justify = 'center',
  }: {
    highlightWord?: string;
    revealStyle?: 'blur-cascade' | 'mask-up' | 'tracking-settle' | 'word-pop' | 'clean-fade';
    frame: number;
    fps: number;
    textColor: string;
    accentColor: string;
    fontSize: number;
    fontWeight?: number;
    italic?: boolean;
    justify?: 'flex-start' | 'center' | 'flex-end';
  }
) => {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const stepFrames = Math.max(2, Math.min(5, Math.round(24 / Math.max(2, words.length))));
  const cleanHighlight = (highlightWord || '').replace(/[.,!?;:'"]/g, '').toLowerCase();

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: justify,
        alignItems: 'baseline',
        gap: `${Math.round(fontSize * 0.14)}px ${Math.round(fontSize * 0.24)}px`,
      }}
    >
      {words.map((word, idx) => {
        const localF = Math.max(0, frame - idx * stepFrames);
        const s = spring({ frame: localF, fps, config: { damping: 18, stiffness: 135 } });
        const cleanWord = word.replace(/[.,!?;:'"]/g, '').toLowerCase();
        const isHighlight = Boolean(cleanHighlight && cleanWord === cleanHighlight);

        let extraTransform = `translateY(${(1 - s) * 18}px) scale(${0.96 + s * 0.04})`;
        let filterStr = 'none';
        let letterSpacing = '-0.03em';

        if (revealStyle === 'blur-cascade') {
          const blurPx = (1 - s) * 11;
          filterStr = blurPx > 0.25 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
        } else if (revealStyle === 'mask-up') {
          extraTransform = `translateY(${(1 - s) * 32}px)`;
        } else if (revealStyle === 'tracking-settle') {
          letterSpacing = `${((1 - s) * 0.12 - 0.03).toFixed(3)}em`;
          extraTransform = `scale(${0.97 + s * 0.03})`;
        } else if (revealStyle === 'word-pop') {
          extraTransform = `scale(${0.8 + s * 0.2})`;
        }

        return (
          <span
            key={idx}
            style={{
              display: 'inline-block',
              fontSize,
              fontWeight: isHighlight ? Math.min(900, fontWeight + 150) : fontWeight,
              fontStyle: italic && isHighlight ? 'italic' : 'normal',
              lineHeight: 1.12,
              letterSpacing,
              color: isHighlight ? accentColor : textColor,
              opacity: s,
              filter: filterStr,
              transform: extraTransform,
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
 * Procedural Animated Vector Engine — renders arbitrary bespoke SVG shapes & motion physics
 * composed specifically for each scene without canned shape enums.
 */
const ProceduralVectorScene: React.FC<{
  shapes: VectorShape[];
  defs?: VectorDef[];
  viewBox?: string;
  width: number | string;
  height: number | string;
  textColor: string;
  accentColor: string;
  secondaryColor: string;
  isLight: boolean;
  frame: number;
  fps: number;
}> = ({
  shapes = [],
  defs = [],
  viewBox = '0 0 800 500',
  width,
  height,
  textColor,
  accentColor,
  secondaryColor,
  isLight,
  frame,
  fps,
}) => {
  const scopeRaw = React.useId();
  const scopeId = React.useMemo(() => scopeRaw.replace(/[^a-zA-Z0-9_-]/g, ''), [scopeRaw]);
  const colorCtx = { accentColor, secondaryColor, textColor, isLight };

  const rewriteGradRef = (val?: string) => {
    if (!val) return undefined;
    return val.replace(/url\(#([^)]+)\)/g, (_m, id) => `url(#${scopeId}_${id})`);
  };

  return (
    <svg width={width} height={height} viewBox={viewBox} style={{ overflow: 'visible', maxWidth: '100%' }}>
      {defs.length > 0 && (
        <defs>
          {defs.map((d, dIdx) => {
            const scopedId = `${scopeId}_${d.id || `grad${dIdx}`}`;
            if (d.type === 'radialGradient') {
              return (
                <radialGradient key={scopedId} id={scopedId}>
                  {(d.stops || []).map((st, sIdx) => (
                    <stop
                      key={sIdx}
                      offset={st.offset || `${sIdx * 100}%`}
                      stopColor={resolveVectorColor(st.color, colorCtx, accentColor)}
                      stopOpacity={st.opacity ?? 1}
                    />
                  ))}
                </radialGradient>
              );
            }
            return (
              <linearGradient
                key={scopedId}
                id={scopedId}
                x1={d.x1 || '0%'}
                y1={d.y1 || '0%'}
                x2={d.x2 || '100%'}
                y2={d.y2 || '100%'}
              >
                {(d.stops || []).map((st, sIdx) => (
                  <stop
                    key={sIdx}
                    offset={st.offset || `${sIdx * 100}%`}
                    stopColor={resolveVectorColor(st.color, colorCtx, accentColor)}
                    stopOpacity={st.opacity ?? 1}
                  />
                ))}
              </linearGradient>
            );
          })}
        </defs>
      )}

      {shapes.map((shape, idx) => {
        if (!shape || !shape.kind) return null;
        const anim = shape.animate || {};
        const delay = numOr(anim.delay, 0);
        const speed = numOr(anim.speed, 1);
        const amp = numOr(anim.amplitude, 8);
        const entryType = anim.entry || 'spring-pop';
        const loopType = anim.loop || 'none';
        const localF = Math.max(0, frame - delay);
        const entryDur = Math.max(6, numOr(anim.duration, 20));
        const enterSpring = spring({ frame: localF, fps, config: { damping: 16, stiffness: 130 } });
        const drawProgress = interpolate(localF, [0, entryDur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

        let opacityMult = shape.opacity ?? 1;
        let tx = 0;
        let ty = 0;
        let rot = 0;
        let scl = 1;

        if (entryType === 'fade') {
          opacityMult *= drawProgress;
        } else if (entryType === 'spring-pop' || entryType === 'scale-in') {
          opacityMult *= enterSpring;
          scl *= 0.8 + enterSpring * 0.2;
        } else if (entryType === 'slide-up') {
          opacityMult *= enterSpring;
          ty += (1 - enterSpring) * 28;
        } else if (entryType === 'slide-down') {
          opacityMult *= enterSpring;
          ty -= (1 - enterSpring) * 28;
        } else if (entryType === 'slide-left') {
          opacityMult *= enterSpring;
          tx += (1 - enterSpring) * 32;
        } else if (entryType === 'slide-right') {
          opacityMult *= enterSpring;
          tx -= (1 - enterSpring) * 32;
        } else if (entryType === 'draw') {
          opacityMult *= Math.min(1, localF / 4);
        }

        const phase = (frame * speed) / 18 + idx * 0.7;
        if (loopType === 'float') {
          ty += Math.sin(phase) * amp;
        } else if (loopType === 'wave') {
          tx += Math.cos(phase * 0.8) * (amp * 0.6);
          ty += Math.sin(phase) * amp;
        } else if (loopType === 'rotate') {
          rot += frame * 1.15 * speed;
        } else if (loopType === 'pendulum') {
          rot += Math.sin(phase) * amp;
        } else if (loopType === 'pulse' || loopType === 'breathe') {
          scl *= 1 + Math.sin(phase) * (amp / 100);
        } else if (loopType === 'orbit') {
          const rad = numOr(anim.orbitRadius, 46);
          const ang = numOr(anim.startAngle, idx * 1.4) + frame * 0.045 * speed;
          tx += Math.cos(ang) * rad;
          ty += Math.sin(ang) * rad;
        } else if (loopType === 'tick') {
          rot += Math.floor((frame * speed) / 15) * 15;
        }

        const originX = numOr(shape.cx ?? (shape.x !== undefined && shape.width ? shape.x + shape.width / 2 : shape.x), 400);
        const originY = numOr(shape.cy ?? (shape.y !== undefined && shape.height ? shape.y + shape.height / 2 : shape.y), 250);

        const fillRaw = rewriteGradRef(resolveVectorColor(shape.fill, colorCtx, shape.kind === 'line' || shape.kind === 'polyline' ? 'none' : 'none'));
        const strokeRaw = rewriteGradRef(
          resolveVectorColor(
            shape.stroke,
            colorCtx,
            shape.fill && shape.fill !== 'none' ? 'none' : textColor
          )
        );

        const filterEffects: string[] = [];
        if (shape.shadow) {
          const sh = typeof shape.shadow === 'object' ? shape.shadow : {};
          filterEffects.push(
            `drop-shadow(${numOr(sh.dx, 0)}px ${numOr(sh.dy, 14)}px ${numOr(sh.blur, 14)}px rgba(0,0,0,${numOr(sh.opacity, isLight ? 0.22 : 0.48)}))`
          );
        }
        if (shape.glow) {
          const gl = typeof shape.glow === 'object' ? shape.glow : {};
          const glColor = resolveVectorColor(gl.color, colorCtx, accentColor);
          filterEffects.push(`drop-shadow(0px 0px ${numOr(gl.blur, 14)}px ${glColor})`);
        }

        const dashProps: Record<string, unknown> = {};
        if (entryType === 'draw' && loopType !== 'dash-flow') {
          dashProps.pathLength = 1;
          dashProps.strokeDasharray = '1';
          dashProps.strokeDashoffset = Math.max(0, 1 - drawProgress);
        } else if (loopType === 'dash-flow') {
          dashProps.strokeDasharray = shape.strokeDasharray || '14 10';
          dashProps.strokeDashoffset = -(frame * 2.4 * speed);
        } else if (shape.strokeDasharray) {
          dashProps.strokeDasharray = shape.strokeDasharray;
        }

        const groupTransform = `translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) translate(${originX}, ${originY}) rotate(${rot.toFixed(2)}) scale(${scl.toFixed(3)}) translate(${-originX}, ${-originY})`;

        const commonProps = {
          fill: fillRaw,
          stroke: strokeRaw,
          strokeWidth: numOr(shape.strokeWidth, strokeRaw && strokeRaw !== 'none' ? 2.5 : 0),
          strokeLinecap: shape.strokeLinecap || 'round',
          opacity: opacityMult,
          ...dashProps,
        };

        return (
          <g key={idx} transform={groupTransform} style={filterEffects.length ? { filter: filterEffects.join(' ') } : undefined}>
            {shape.kind === 'circle' && (
              <circle cx={numOr(shape.cx, 400)} cy={numOr(shape.cy, 250)} r={Math.max(1, numOr(shape.r, 40))} {...commonProps} />
            )}
            {shape.kind === 'ellipse' && (
              <ellipse
                cx={numOr(shape.cx, 400)}
                cy={numOr(shape.cy, 250)}
                rx={Math.max(1, numOr(shape.rx, 60))}
                ry={Math.max(1, numOr(shape.ry, 32))}
                {...commonProps}
              />
            )}
            {shape.kind === 'rect' && (
              <rect
                x={numOr(shape.x, 300)}
                y={numOr(shape.y, 180)}
                width={Math.max(1, numOr(shape.width, 160))}
                height={Math.max(1, numOr(shape.height, 100))}
                rx={numOr(shape.rx, 14)}
                {...commonProps}
              />
            )}
            {shape.kind === 'line' && (
              <line
                x1={numOr(shape.x1, 200)}
                y1={numOr(shape.y1, 250)}
                x2={numOr(shape.x2, 600)}
                y2={numOr(shape.y2, 250)}
                {...commonProps}
              />
            )}
            {shape.kind === 'path' && shape.d && <path d={shape.d} {...commonProps} />}
            {shape.kind === 'polygon' && shape.points && <polygon points={shape.points} {...commonProps} />}
            {shape.kind === 'polyline' && shape.points && <polyline points={shape.points} {...commonProps} />}
            {shape.kind === 'text' && shape.text && (
              <text
                x={numOr(shape.x ?? shape.cx, 400)}
                y={numOr(shape.y ?? shape.cy, 250)}
                fontSize={numOr(shape.fontSize, 26)}
                fontWeight={numOr(shape.fontWeight, 700)}
                textAnchor={shape.textAnchor || 'middle'}
                fill={fillRaw && fillRaw !== 'none' ? fillRaw : textColor}
                opacity={opacityMult}
                fontFamily="Inter, system-ui, sans-serif"
              >
                {shape.text}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

/**
 * Bespoke Vector Canvas Scene — renders arbitrary top/bottom kinetic framing + AI-authored procedural SVG scene.
 */
const VectorCanvasDisplay: React.FC<{
  topText?: string;
  bottomText?: string;
  highlightWord?: string;
  typographyStyle?: 'blur-cascade' | 'clean-fade' | 'tracking-settle';
  shapes?: VectorShape[];
  defs?: VectorDef[];
  viewBox?: string;
  backdropGlow?: { color?: string; radius?: number; cx?: number; cy?: number; intensity?: number };
  textColor: string;
  accentColor: string;
  secondaryColor: string;
  isLight: boolean;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({
  topText,
  bottomText,
  highlightWord,
  typographyStyle = 'blur-cascade',
  shapes = [],
  defs = [],
  viewBox = '0 0 800 460',
  backdropGlow,
  textColor,
  accentColor,
  secondaryColor,
  isLight,
  isPortrait,
  frame,
  fps,
}) => {
  const glowColor = resolveVectorColor(backdropGlow?.color, { accentColor, secondaryColor, textColor, isLight }, accentColor);
  const svgW = isPortrait ? 860 : 1240;
  const svgH = isPortrait ? 640 : 540;

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isPortrait ? 34 : 26,
        width: '100%',
        maxWidth: isPortrait ? 940 : 1540,
      }}
    >
      {backdropGlow && (
        <div
          style={{
            position: 'absolute',
            left: `${backdropGlow.cx ?? 50}%`,
            top: `${backdropGlow.cy ?? 50}%`,
            width: numOr(backdropGlow.radius, isPortrait ? 580 : 720),
            height: numOr(backdropGlow.radius, isPortrait ? 580 : 720),
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: `radial-gradient(circle, ${glowColor} 0%, transparent 68%)`,
            opacity: numOr(backdropGlow.intensity, isLight ? 0.16 : 0.28),
            filter: 'blur(36px)',
            pointerEvents: 'none',
          }}
        />
      )}

      {topText && (
        <div style={{ maxWidth: isPortrait ? 880 : 1260, textAlign: 'center', zIndex: 2 }}>
          {renderKineticWords(topText, {
            highlightWord,
            revealStyle: typographyStyle,
            frame,
            fps,
            textColor,
            accentColor,
            fontSize: isPortrait ? 48 : 56,
            fontWeight: 600,
          })}
        </div>
      )}

      <div style={{ zIndex: 2, width: '100%', display: 'flex', justifyContent: 'center' }}>
        <ProceduralVectorScene
          shapes={shapes}
          defs={defs}
          viewBox={viewBox}
          width={svgW}
          height={svgH}
          textColor={textColor}
          accentColor={accentColor}
          secondaryColor={secondaryColor}
          isLight={isLight}
          frame={frame}
          fps={fps}
        />
      </div>

      {bottomText && (
        <div style={{ maxWidth: isPortrait ? 880 : 1260, textAlign: 'center', zIndex: 2 }}>
          {renderKineticWords(bottomText, {
            highlightWord,
            revealStyle: typographyStyle,
            frame: Math.max(0, frame - 8),
            fps,
            textColor,
            accentColor,
            fontSize: isPortrait ? 44 : 52,
            fontWeight: 700,
          })}
        </div>
      )}
    </div>
  );
};

/**
 * Freeform Motion Stage Display — composes arbitrary custom UI, telemetry, typing inputs,
 * device frames, typography, and embedded procedural vectors per scene. Zero canned templates.
 */
const MotionStageDisplay: React.FC<{
  arrangement?: 'center-stack' | 'split-horizontal' | 'split-vertical' | 'bento-custom' | 'floating-angled';
  deviceFrame?: 'none' | 'phone' | 'browser' | 'tablet';
  tilt3d?: { rotateX?: number; rotateY?: number; rotateZ?: number };
  layers?: MotionLayer[];
  sceneImageUrl?: string;
  textColor: string;
  accentColor: string;
  secondaryColor: string;
  isLight: boolean;
  isPortrait: boolean;
  frame: number;
  fps: number;
}> = ({
  arrangement = 'center-stack',
  deviceFrame = 'none',
  tilt3d,
  layers = [],
  sceneImageUrl,
  textColor,
  accentColor,
  secondaryColor,
  isLight,
  isPortrait,
  frame,
  fps,
}) => {
  const stageEnter = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const colorCtx = { accentColor, secondaryColor, textColor, isLight };

  const renderLayer = (layer: MotionLayer, idx: number): React.ReactNode => {
    if (!layer || !layer.kind) return null;
    const delay = numOr(layer.delayFrames, idx * 4);
    const localF = Math.max(0, frame - delay);
    const s = spring({ frame: localF, fps, config: { damping: 16, stiffness: 135 } });
    const layerAccent = resolveVectorColor(layer.accentColor, colorCtx, accentColor);
    const motion = layer.enterMotion || 'spring-up';

    let animTransform = `translateY(${(1 - s) * 24}px)`;
    let animFilter = 'none';
    if (motion === 'blur-in') {
      const b = (1 - s) * 10;
      animFilter = b > 0.25 ? `blur(${b.toFixed(1)}px)` : 'none';
      animTransform = `scale(${0.95 + s * 0.05})`;
    } else if (motion === 'scale-pop') {
      animTransform = `scale(${0.86 + s * 0.14})`;
    } else if (motion === 'slide-left') {
      animTransform = `translateX(${(1 - s) * 40}px)`;
    } else if (motion === 'slide-right') {
      animTransform = `translateX(${(s - 1) * 40}px)`;
    } else if (motion === 'fade') {
      animTransform = 'none';
    }
    if (layer.tiltDeg) {
      animTransform += ` rotate(${layer.tiltDeg}deg)`;
    }

    const baseCardBg = isLight ? 'rgba(255,255,255,0.82)' : 'rgba(15, 20, 32, 0.78)';
    const baseBorder = isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.16)';
    const wrapStyle: React.CSSProperties = {
      opacity: s,
      transform: animTransform,
      filter: animFilter,
      width: layer.width || (arrangement === 'bento-custom' ? '100%' : undefined),
      gridColumn: layer.colSpan ? `span ${layer.colSpan}` : undefined,
      boxSizing: 'border-box',
    };

    switch (layer.kind) {
      case 'headline': {
        const sizeMap = {
          xl: isPortrait ? 66 : 84,
          lg: isPortrait ? 52 : 64,
          md: isPortrait ? 38 : 44,
          sm: isPortrait ? 28 : 32,
        };
        const fSize = sizeMap[layer.size || 'lg'] || sizeMap.lg;
        const justify = layer.align === 'left' ? 'flex-start' : layer.align === 'right' ? 'flex-end' : 'center';
        return (
          <div key={idx} style={{ ...wrapStyle, textAlign: layer.align || 'center', maxWidth: isPortrait ? 900 : 1320 }}>
            {layer.kicker && (
              <div
                style={{
                  fontSize: isPortrait ? 20 : 21,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: layerAccent,
                  marginBottom: 12,
                }}
              >
                {layer.kicker}
              </div>
            )}
            {layer.text &&
              renderKineticWords(layer.text, {
                highlightWord: layer.highlightWord,
                revealStyle: layer.revealStyle || 'blur-cascade',
                frame: localF,
                fps,
                textColor,
                accentColor: layerAccent,
                fontSize: fSize,
                fontWeight: layer.size === 'xl' ? 700 : 600,
                italic: layer.italic,
                justify,
              })}
            {layer.subtext && (
              <div style={{ marginTop: 14, fontSize: isPortrait ? 24 : 26, color: textColor, opacity: 0.74, lineHeight: 1.38 }}>
                {layer.subtext}
              </div>
            )}
          </div>
        );
      }

      case 'glass-panel':
        return (
          <div
            key={idx}
            style={{
              ...wrapStyle,
              background: baseCardBg,
              border: `1.5px solid ${layer.glow ? `${layerAccent}66` : baseBorder}`,
              boxShadow: layer.glow
                ? `0 22px 60px rgba(0,0,0,${isLight ? 0.1 : 0.45}), 0 0 28px ${layerAccent}26`
                : `0 18px 48px rgba(0,0,0,${isLight ? 0.08 : 0.4})`,
              backdropFilter: 'blur(20px)',
              borderRadius: 28,
              padding: isPortrait ? '24px 28px' : '26px 32px',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              textAlign: 'left',
              minWidth: isPortrait ? 320 : 360,
            }}
          >
            {(layer.badge || layer.title) && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                {layer.title && (
                  <div style={{ fontSize: isPortrait ? 26 : 28, fontWeight: 700, color: textColor, letterSpacing: '-0.02em' }}>
                    {layer.title}
                  </div>
                )}
                {layer.badge && (
                  <span
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      background: `${layerAccent}22`,
                      color: layerAccent,
                      fontSize: 15,
                      fontWeight: 700,
                    }}
                  >
                    {layer.badge}
                  </span>
                )}
              </div>
            )}
            {layer.caption && (
              <div style={{ fontSize: isPortrait ? 20 : 21, color: textColor, opacity: 0.74, lineHeight: 1.4 }}>{layer.caption}</div>
            )}
            {Array.isArray(layer.shapes) && layer.shapes.length > 0 && (
              <ProceduralVectorScene
                shapes={layer.shapes}
                defs={layer.defs}
                viewBox={layer.viewBox || '0 0 400 220'}
                width="100%"
                height={layer.vectorHeight || 190}
                textColor={textColor}
                accentColor={layerAccent}
                secondaryColor={secondaryColor}
                isLight={isLight}
                frame={localF}
                fps={fps}
              />
            )}
            {Array.isArray(layer.layers) && layer.layers.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {layer.layers.map((child, cIdx) => renderLayer(child, cIdx))}
              </div>
            )}
          </div>
        );

      case 'stat-bar': {
        const target = Math.max(0, Math.min(100, numOr(layer.targetPercent, 78)));
        const fill = interpolate(localF, [0, 28], [8, target], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        const variant = layer.styleVariant || 'pill-slider';
        if (variant === 'big-kpi') {
          return (
            <div
              key={idx}
              style={{
                ...wrapStyle,
                padding: '24px 32px',
                borderRadius: 26,
                background: baseCardBg,
                border: `1.5px solid ${baseBorder}`,
                backdropFilter: 'blur(18px)',
                textAlign: 'left',
              }}
            >
              {layer.label && (
                <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: textColor, opacity: 0.65 }}>
                  {layer.label}
                </div>
              )}
              <div style={{ fontSize: isPortrait ? 52 : 62, fontWeight: 800, color: layerAccent, lineHeight: 1.1, marginTop: 8 }}>
                {layer.valueText || `${Math.round(fill)}%`}
              </div>
            </div>
          );
        }
        return (
          <div
            key={idx}
            style={{
              ...wrapStyle,
              width: layer.width || (isPortrait ? 540 : 560),
              maxWidth: '100%',
              padding: '22px 28px',
              borderRadius: 32,
              background: baseCardBg,
              border: `1.5px solid ${layerAccent}48`,
              backdropFilter: 'blur(20px)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              textAlign: 'left',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 23, fontWeight: 700, color: textColor }}>{layer.label || 'Progress'}</span>
              <span style={{ fontSize: 22, fontWeight: 700, color: layerAccent }}>{layer.valueText || `${Math.round(fill)}%`}</span>
            </div>
            <div style={{ width: '100%', height: 14, borderRadius: 999, background: isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.14)', overflow: 'hidden', padding: 2 }}>
              <div style={{ width: `${fill}%`, height: '100%', borderRadius: 999, background: layerAccent }} />
            </div>
          </div>
        );
      }

      case 'list-item':
        return (
          <div
            key={idx}
            style={{
              ...wrapStyle,
              width: layer.width || (isPortrait ? 560 : 580),
              maxWidth: '100%',
              padding: '18px 24px',
              borderRadius: 22,
              background: layer.activeHighlight ? `${layerAccent}22` : baseCardBg,
              border: `1.5px solid ${layer.activeHighlight ? layerAccent : baseBorder}`,
              boxShadow: layer.activeHighlight ? `0 0 24px ${layerAccent}33` : 'none',
              backdropFilter: 'blur(18px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              textAlign: 'left',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, minWidth: 0 }}>
              <div style={{ width: 12, height: 12, borderRadius: '50%', background: layerAccent, boxShadow: `0 0 12px ${layerAccent}`, flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: textColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {layer.title || layer.text}
                </div>
                {layer.subtitle && (
                  <div style={{ fontSize: 17, color: textColor, opacity: 0.68, marginTop: 3 }}>{layer.subtitle}</div>
                )}
              </div>
            </div>
            {(layer.meta || layer.badge) && (
              <span style={{ fontSize: 16, fontWeight: 700, color: layerAccent, flexShrink: 0 }}>{layer.badge || layer.meta}</span>
            )}
          </div>
        );

      case 'typing-bar': {
        const fullText = layer.text || layer.placeholder || '';
        const typedLen = Math.min(fullText.length, Math.max(0, Math.floor(localF * 0.9)));
        const typedStr = fullText.slice(0, typedLen);
        return (
          <div
            key={idx}
            style={{
              ...wrapStyle,
              width: layer.width || (isPortrait ? 600 : 720),
              maxWidth: '100%',
              borderRadius: 999,
              padding: '20px 30px',
              background: isLight ? 'rgba(255,255,255,0.94)' : 'rgba(20, 24, 34, 0.9)',
              border: `1.5px solid ${layerAccent}55`,
              boxShadow: `0 18px 50px rgba(0,0,0,${isLight ? 0.1 : 0.5})`,
              backdropFilter: 'blur(20px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
              <div style={{ width: 14, height: 14, borderRadius: '50%', background: layerAccent, flexShrink: 0 }} />
              <span style={{ fontSize: isPortrait ? 24 : 28, fontWeight: 500, color: textColor, whiteSpace: 'nowrap', overflow: 'hidden' }}>
                {typedStr}
                <span style={{ opacity: Math.floor(localF / 8) % 2 === 0 ? 1 : 0, color: layerAccent }}>|</span>
              </span>
            </div>
            {layer.badge && (
              <span style={{ fontSize: 16, fontWeight: 700, padding: '6px 14px', borderRadius: 999, background: layerAccent, color: '#fff', flexShrink: 0 }}>
                {layer.badge}
              </span>
            )}
          </div>
        );
      }

      case 'sparkline': {
        const pts = Array.isArray(layer.points) && layer.points.length >= 2 ? layer.points : [18, 28, 24, 42, 38, 64, 58, 86];
        const minP = Math.min(...pts);
        const maxP = Math.max(...pts, minP + 1);
        const coords = pts.map((v, i) => {
          const px = 20 + (i / (pts.length - 1)) * 360;
          const py = 120 - ((v - minP) / (maxP - minP)) * 96;
          return `${px.toFixed(1)},${py.toFixed(1)}`;
        });
        const linePath = `M ${coords.join(' L ')}`;
        const drawProg = interpolate(localF, [0, 28], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        const lastCoord = coords[coords.length - 1].split(',').map(Number);

        return (
          <div
            key={idx}
            style={{
              ...wrapStyle,
              padding: '22px 26px',
              borderRadius: 26,
              background: baseCardBg,
              border: `1.5px solid ${baseBorder}`,
              backdropFilter: 'blur(18px)',
              width: layer.width || (isPortrait ? 520 : 540),
              maxWidth: '100%',
            }}
          >
            {(layer.label || layer.valueText) && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 19, fontWeight: 700, color: textColor, opacity: 0.78 }}>{layer.label || ''}</span>
                <span style={{ fontSize: 22, fontWeight: 800, color: layerAccent }}>{layer.valueText || ''}</span>
              </div>
            )}
            <svg viewBox="0 0 400 140" width="100%" height={130}>
              <path
                d={linePath}
                fill="none"
                stroke={layerAccent}
                strokeWidth="4"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - drawProg}
              />
              {drawProg > 0.9 && (
                <circle cx={lastCoord[0]} cy={lastCoord[1]} r={7 + Math.sin(localF / 5) * 2} fill={layerAccent} />
              )}
            </svg>
          </div>
        );
      }

      case 'equalizer': {
        const count = Math.min(28, Math.max(5, numOr(layer.barCount, 14)));
        const maxH = numOr(layer.barHeight, 72);
        return (
          <div key={idx} style={{ ...wrapStyle, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: maxH + 16 }}>
            {Array.from({ length: count }).map((_, bIdx) => {
              const centerDist = Math.abs(bIdx - (count - 1) / 2) / ((count - 1) / 2 || 1);
              const amp = Math.max(0.2, 1 - centerDist * 0.6);
              const h = 12 + Math.abs(Math.sin(localF * 0.28 + bIdx * 0.72)) * maxH * amp;
              return (
                <div
                  key={bIdx}
                  style={{
                    width: 8,
                    height: h,
                    borderRadius: 999,
                    background: bIdx % 2 === 0 ? layerAccent : textColor,
                    opacity: 0.88,
                  }}
                />
              );
            })}
          </div>
        );
      }

      case 'halo-orb': {
        const oSize = numOr(layer.orbSize, isPortrait ? 190 : 210);
        const pulse = 1 + Math.sin(localF / 12) * 0.06;
        return (
          <div key={idx} style={{ ...wrapStyle, position: 'relative', width: oSize, height: oSize, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div
              style={{
                position: 'absolute',
                width: oSize * 1.35 * pulse,
                height: oSize * 1.35 * pulse,
                borderRadius: '50%',
                border: `1.5px solid ${layerAccent}44`,
              }}
            />
            <div
              style={{
                width: oSize,
                height: oSize,
                borderRadius: '50%',
                background: `radial-gradient(circle at 36% 32%, #ffffff 0%, ${layerAccent} 48%, #090b10 100%)`,
                boxShadow: `0 0 ${Math.round(oSize * 0.35)}px ${layerAccent}aa`,
                transform: `scale(${0.94 + pulse * 0.06})`,
              }}
            />
          </div>
        );
      }

      case 'inline-vector':
        return (
          <div key={idx} style={{ ...wrapStyle, width: layer.width || '100%', display: 'flex', justifyContent: 'center' }}>
            <ProceduralVectorScene
              shapes={layer.shapes || []}
              defs={layer.defs}
              viewBox={layer.viewBox || '0 0 600 360'}
              width={layer.width || (isPortrait ? 720 : 640)}
              height={layer.vectorHeight || (isPortrait ? 400 : 340)}
              textColor={textColor}
              accentColor={layerAccent}
              secondaryColor={secondaryColor}
              isLight={isLight}
              frame={localF}
              fps={fps}
            />
          </div>
        );

      case 'media-card': {
        const imgSrc = layer.imageUrl || sceneImageUrl;
        if (!imgSrc) return null;
        const slowZoom = 1 + Math.min(0.08, localF * 0.0012);
        return (
          <div
            key={idx}
            style={{
              ...wrapStyle,
              position: 'relative',
              width: layer.width || (isPortrait ? 640 : 620),
              maxWidth: '100%',
              borderRadius: layer.rounded ?? 28,
              overflow: 'hidden',
              background: isLight ? '#ffffff' : '#0f172a',
              border: `1.5px solid ${layer.glow ? `${layerAccent}66` : baseBorder}`,
              boxShadow: `0 28px 72px rgba(0,0,0,${isLight ? 0.16 : 0.55})`,
            }}
          >
            <Img
              src={imgSrc}
              style={{
                width: '100%',
                height: isPortrait ? 380 : 360,
                objectFit: 'cover',
                transform: `scale(${slowZoom.toFixed(3)})`,
                display: 'block',
              }}
            />
            {(layer.badge || layer.caption) && (
              <div
                style={{
                  position: 'absolute',
                  left: 18,
                  right: 18,
                  bottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                {layer.caption && (
                  <span
                    style={{
                      padding: '6px 14px',
                      borderRadius: 999,
                      background: 'rgba(9, 11, 16, 0.72)',
                      backdropFilter: 'blur(10px)',
                      color: '#ffffff',
                      fontSize: 16,
                      fontWeight: 600,
                    }}
                  >
                    {layer.caption}
                  </span>
                )}
                {layer.badge && (
                  <span
                    style={{
                      padding: '6px 14px',
                      borderRadius: 999,
                      background: layerAccent,
                      color: '#ffffff',
                      fontSize: 15,
                      fontWeight: 700,
                    }}
                  >
                    {layer.badge}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      }

      default:
        return null;
    }
  };

  const isHorizontalSplit = arrangement === 'split-horizontal' && !isPortrait;
  const isBento = arrangement === 'bento-custom';

  const effectiveLayers: MotionLayer[] = React.useMemo(() => {
    if (!sceneImageUrl) return layers;
    const hasMediaCard = layers.some((l) => l?.kind === 'media-card' || l?.imageUrl);
    if (hasMediaCard) return layers;
    return [{ kind: 'media-card', imageUrl: sceneImageUrl }, ...layers];
  }, [layers, sceneImageUrl]);

  const contentNode = (
    <div
      style={{
        display: isBento ? 'grid' : 'flex',
        ...(isBento
          ? {
              gridTemplateColumns: isPortrait ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
              gap: isPortrait ? 20 : 24,
              width: '100%',
            }
          : {
              flexDirection: isHorizontalSplit ? 'row' : 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: isPortrait ? 26 : isHorizontalSplit ? 48 : 28,
              width: '100%',
            }),
      }}
    >
      {effectiveLayers.map((layer, idx) => renderLayer(layer, idx))}
    </div>
  );

  const perspectiveTransform = tilt3d
    ? `perspective(1400px) rotateX(${numOr(tilt3d.rotateX, 0) * stageEnter}deg) rotateY(${numOr(tilt3d.rotateY, 0) * stageEnter}deg) rotateZ(${numOr(tilt3d.rotateZ, 0) * stageEnter}deg) scale(${0.92 + stageEnter * 0.08})`
    : `scale(${0.96 + stageEnter * 0.04})`;

  if (deviceFrame === 'phone') {
    return (
      <div
        style={{
          width: isPortrait ? 520 : 410,
          padding: 16,
          borderRadius: 54,
          background: isLight ? 'linear-gradient(155deg, #e2e8f0, #94a3b8)' : 'linear-gradient(155deg, #334155, #090b10)',
          boxShadow: '0 40px 100px rgba(0,0,0,0.45)',
          transform: perspectiveTransform,
          opacity: stageEnter,
        }}
      >
        <div
          style={{
            borderRadius: 42,
            background: isLight ? '#f8fafc' : '#0b0e14',
            padding: '28px 20px 32px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 18,
          }}
        >
          <div style={{ width: 110, height: 22, borderRadius: 999, background: isLight ? '#0f172a' : '#000000' }} />
          {contentNode}
        </div>
      </div>
    );
  }

  if (deviceFrame === 'browser') {
    return (
      <div
        style={{
          width: isPortrait ? 880 : 1240,
          maxWidth: '100%',
          borderRadius: 28,
          overflow: 'hidden',
          background: isLight ? 'rgba(255,255,255,0.92)' : 'rgba(13, 17, 26, 0.92)',
          border: `1.5px solid ${isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.18)'}`,
          boxShadow: '0 36px 96px rgba(0,0,0,0.35)',
          transform: perspectiveTransform,
          opacity: stageEnter,
        }}
      >
        <div style={{ padding: '16px 24px', borderBottom: `1px solid ${isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.1)'}`, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ef4444' }} />
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#f59e0b' }} />
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#10b981' }} />
        </div>
        <div style={{ padding: isPortrait ? 28 : 42 }}>{contentNode}</div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        maxWidth: isPortrait ? 920 : 1440,
        transform: perspectiveTransform,
        opacity: stageEnter,
      }}
    >
      {contentNode}
    </div>
  );
};

function renderElement(
  el: VisualElement,
  sceneLocalFrame: number,
  fps: number,
  isPortrait: boolean,
  colors: { light: boolean; textColor: string; accentColor: string; secondaryColor: string },
  sceneImageUrl?: string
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
    case 'vector-canvas':
      return (
        <VectorCanvasDisplay
          topText={el.topText || el.kicker}
          bottomText={el.bottomText || el.subcontent}
          highlightWord={el.highlightWord}
          typographyStyle={el.typographyStyle}
          shapes={el.shapes || []}
          defs={el.defs}
          viewBox={el.viewBox}
          backdropGlow={el.backdropGlow}
          textColor={colors.textColor}
          accentColor={elementAccent}
          secondaryColor={colors.secondaryColor}
          isLight={colors.light}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'motion-stage':
      return (
        <MotionStageDisplay
          arrangement={el.arrangement}
          deviceFrame={el.deviceFrame}
          tilt3d={el.tilt3d}
          layers={el.layers || []}
          sceneImageUrl={sceneImageUrl}
          textColor={colors.textColor}
          accentColor={elementAccent}
          secondaryColor={colors.secondaryColor}
          isLight={colors.light}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'kinetic-focus':
      return (
        <KineticFocusDisplay
          content={el.content}
          highlightWord={el.highlightWord}
          subcontent={el.subcontent}
          textColor={colors.textColor}
          accentColor={elementAccent}
          isLight={colors.light}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'vector-metaphor':
      return (
        <VectorMetaphorDisplay
          topText={el.topText || el.kicker}
          bottomText={el.bottomText || el.subcontent || el.content}
          metaphor={el.metaphor}
          iconKind={el.iconKind}
          textColor={colors.textColor}
          accentColor={elementAccent}
          isLight={colors.light}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'notification-stack':
      return (
        <NotificationStackDisplay
          notifications={el.notifications}
          content={el.content}
          accentColor={elementAccent}
          isLight={colors.light}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'orb-waveform':
      return (
        <OrbWaveformDisplay
          content={el.content}
          highlightWord={el.highlightWord}
          accentColor={elementAccent}
          textColor={colors.textColor}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'glass-app-card':
      return (
        <GlassAppCardDisplay
          variant={el.variant === 'stat-pill' ? 'stat-pill' : 'menu'}
          content={el.content}
          kicker={el.kicker}
          items={el.items}
          progressPercent={el.progressPercent}
          accentColor={elementAccent}
          isLight={colors.light}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'media-window':
      return (
        <MediaWindowDisplay
          variant={el.variant === 'search' ? 'search' : 'player'}
          content={el.content}
          subcontent={el.subcontent}
          accentColor={elementAccent}
          isLight={colors.light}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'bento-grid':
      return (
        <BentoGridDisplay
          cards={el.cards || []}
          accentColor={elementAccent}
          isLight={colors.light}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'word-cascade': {
      const wordList = el.words && el.words.length > 0 ? el.words : (el.content || '').split(/\s+/).filter(Boolean);
      return (
        <WordCascadeDisplay
          words={wordList}
          highlightWord={el.highlightWord}
          staggerStyle={el.staggerStyle}
          frame={localFrame}
          fps={fps}
          textColor={colors.textColor}
          accentColor={elementAccent}
          isPortrait={isPortrait}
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
          isPortrait={isPortrait}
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
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'bubble-cluster':
      return (
        <BubbleClusterDisplay
          bubbles={el.bubbles || []}
          accentColor={elementAccent}
          isPortrait={isPortrait}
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
          imageUrl={el.imageUrl}
          align={el.align}
          textColor={colors.textColor}
          accentColor={elementAccent}
          secondaryColor={colors.secondaryColor}
          isPortrait={isPortrait}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'character-spotlight':
      return (
        <CharacterSpotlightDisplay
          imageUrl={el.imageUrl}
          artwork={el.artwork}
          characterName={el.characterName}
          content={el.content}
          accentColor={elementAccent}
          textColor={colors.textColor}
          frame={localFrame}
          fps={fps}
        />
      );

    case 'svg-illustration':
      return (
        <div style={combinedStyle}>
          {el.imageUrl ? (
            <Img src={el.imageUrl} style={{ width: 420, height: 420, borderRadius: 28, objectFit: 'cover' }} />
          ) : (
            <MotionArtwork
              kind={el.artwork || 'abstract-waves'}
              frame={localFrame}
              fps={fps}
              accentColor={elementAccent}
              secondaryColor={colors.secondaryColor}
              inkColor={colors.textColor}
              size={420}
            />
          )}
        </div>
      );

    case 'hero-statement': {
      const isSoftWord = el.styleVariant === 'soft-fade-word';
      return (
        <div style={{ maxWidth: isPortrait ? 900 : 1450, textAlign: 'center', ...combinedStyle }}>
          <div
            style={{
              fontSize: isSoftWord ? (isPortrait ? 102 : 136) : isPortrait ? 58 : 78,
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
            <div style={{ fontSize: isPortrait ? 26 : 32, fontWeight: 500, color: colors.textColor, opacity: 0.82, marginTop: 18 }}>
              {el.subcontent}
            </div>
          )}
        </div>
      );
    }

    case 'kinetic-title':
      return (
        <div style={{ maxWidth: isPortrait ? 900 : 1400, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', ...combinedStyle }}>
          <h1 style={{ margin: 0, fontSize: isPortrait ? 66 : 88, fontWeight: 900, lineHeight: 1.06, letterSpacing: '-0.03em', color: colors.textColor }}>
            {el.content}
          </h1>
          <div style={{ width: 120, height: 6, borderRadius: 999, backgroundColor: elementAccent, marginTop: 22, marginBottom: 18 }} />
          {el.subcontent && (
            <p style={{ margin: 0, fontSize: isPortrait ? 26 : 32, fontWeight: 500, color: colors.textColor, opacity: 0.8, maxWidth: 1060, lineHeight: 1.35 }}>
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
          isPortrait={isPortrait}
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
                fontSize: isPortrait ? 24 : 28,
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
          <div style={{ fontSize: 120, fontWeight: 900, lineHeight: 1, color: elementAccent }}>{el.content}</div>
          {el.subcontent && <div style={{ fontSize: 32, fontWeight: 700, marginTop: 12, color: colors.textColor }}>{el.subcontent}</div>}
        </div>
      );

    case 'text':
    default:
      return <div style={{ fontSize: 44, fontWeight: 700, color: colors.textColor, ...combinedStyle }}>{el.content}</div>;
  }
}

type PenExplainerStage = NonNullable<FreeformScene['remotionVisual']>['stage'];

const PenExplainerVisual: React.FC<{
  stage: PenExplainerStage;
  heading: string;
  narrationCue: string;
  cameraMotion?: NonNullable<FreeformScene['decorations']>['cameraMotion'];
  localFrame: number;
  sceneDuration: number;
  fps: number;
  isPortrait: boolean;
  isOutgoingTransition: boolean;
}> = ({ stage, heading, narrationCue, cameraMotion = 'push', localFrame, sceneDuration, fps, isPortrait, isOutgoingTransition }) => {
  const progress = Math.max(0, Math.min(1, localFrame / Math.max(1, sceneDuration)));
  const entrance = spring({
    frame: Math.max(0, localFrame - 2),
    fps,
    config: { damping: 18, stiffness: 75 },
  });
  const separation = spring({
    frame: Math.max(0, localFrame - 3),
    fps,
    durationInFrames: Math.max(1, Math.floor(sceneDuration * 0.55)),
    config: { damping: 17, stiffness: 65 },
  });
  const spread = interpolate(separation, [0, 1], [0, 110], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const inkDraw = interpolate(progress, [0.12, 0.86], [760, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const writingLineDraw = interpolate(progress, [0.12, 0.86], [820, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const stageOrder: PenExplainerStage[] = ['overview', 'exploded', 'tip', 'ink-flow', 'writing'];
  const stageNumber = stageOrder.indexOf(stage) + 1;
  const writingT = progress;
  const cubicPoint = (t: number, p0: number, p1: number, p2: number, p3: number) =>
    (1 - t) ** 3 * p0 +
    3 * (1 - t) ** 2 * t * p1 +
    3 * (1 - t) * t ** 2 * p2 +
    t ** 3 * p3;
  const writingTipX = cubicPoint(writingT, 284, 450, 710, 900);
  const writingTipY = cubicPoint(writingT, 309, 420, 210, 330);
  const ballHighlightX = 823 + Math.cos(localFrame / 3) * 10;
  const inkParticleX = 255 + progress * 635;
  const parts =
    stage === 'overview'
      ? ['BARREL', 'INK REFILL', 'CLIP', 'WRITING TIP']
      : stage === 'exploded'
        ? ['BARREL', 'INK REFILL', 'POCKET CLIP', 'CLICK BUTTON', 'GRIP', 'TIP + BALL']
        : stage === 'tip'
          ? ['METAL TIP', 'ROLLING BALL', 'INK']
          : stage === 'ink-flow'
            ? ['INK RESERVOIR', 'FLOW CHANNEL', 'ROLLING BALL']
            : ['PEN', 'PAPER', 'INK LINE'];
  let diagramTransform = 'scale(1)';
  if (cameraMotion === 'push' || cameraMotion === 'slow-zoom-in') {
    diagramTransform = `scale(${1 + progress * 0.07})`;
  } else if (cameraMotion === 'pull' || cameraMotion === 'slow-zoom-out') {
    diagramTransform = `scale(${1.07 - progress * 0.07})`;
  } else if (cameraMotion === 'pan-left') {
    diagramTransform = `translateX(${20 - progress * 40}px)`;
  } else if (cameraMotion === 'pan-right') {
    diagramTransform = `translateX(${-20 + progress * 40}px)`;
  } else if (cameraMotion === 'drift' || cameraMotion === 'gentle-drift') {
    diagramTransform = `translate(${Math.sin(progress * Math.PI) * 12}px, ${Math.cos(progress * Math.PI) * -8}px)`;
  }
  const activePartIndex =
    stage === 'exploded'
      ? Math.min(parts.length - 1, Math.floor(progress * parts.length))
      : stage === 'tip'
        ? 1
        : stage === 'ink-flow'
          ? 1
          : 0;
  const callout = (text: string, x: number, y: number, targetX: number, targetY: number, delay = 0) => {
    if (isOutgoingTransition) return null;
    const reveal = interpolate(progress, [delay, delay + 0.2], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const lineLength = Math.hypot(targetX - x, targetY - (y + 8));
    return (
      <g key={text} opacity={reveal}>
        <path
          d={`M${x} ${y + 8} L${targetX} ${targetY}`}
          fill="none"
          stroke="#7dd3fc"
          strokeWidth="2"
          strokeDasharray={lineLength}
          strokeDashoffset={lineLength * (1 - reveal)}
        />
        <circle cx={targetX} cy={targetY} r={5 + Math.sin(localFrame / 5) * 1.2} fill="#7dd3fc" />
        <text x={x} y={y} fill="#e0f2fe" fontSize="20" fontWeight="700" letterSpacing="2">
          {text}
        </text>
      </g>
    );
  };

  const penAssembly = (exploded: boolean) => (
    <g transform={`translate(0 ${Math.sin(progress * Math.PI) * -5})`}>
      {exploded && (
        <line
          x1="155"
          y1="248"
          x2="1090"
          y2="248"
          stroke="#64748b"
          strokeWidth="2"
          strokeDasharray="9 13"
          opacity="0.55"
        />
      )}
      <g transform={`translate(${exploded ? -spread * 1.2 : 0} 0)`}>
        <path d="M402 222 L290 247 L402 274 Z" fill="url(#pen-metal)" stroke="#cbd5e1" strokeWidth="3" />
        <circle cx="291" cy="248" r="9" fill="#0f172a" stroke="#e0f2fe" strokeWidth="3" />
        <path d="M291 257 C274 278 273 291 291 303 C309 291 308 278 291 257Z" fill="#38bdf8" opacity={0.75 + progress * 0.2} />
      </g>
      <g transform={`translate(${exploded ? -spread * 0.35 : 0} 0)`}>
        <rect x="398" y="221" width="72" height="54" rx="8" fill="#172554" stroke="#60a5fa" strokeWidth="3" />
      </g>
      <g transform={`translate(${exploded ? spread * 0.42 : 0} 0)`}>
        <rect
          x="466"
          y="214"
          width="452"
          height="68"
          rx="28"
          fill="url(#pen-barrel)"
          fillOpacity={exploded ? 1 : 0.86}
          stroke="#60a5fa"
          strokeWidth="3"
        />
        {!exploded && (
          <rect x="516" y="237" width="325" height="22" rx="11" fill="#38bdf8" opacity="0.72" />
        )}
      </g>
      <g transform={`translate(${exploded ? spread * 0.78 : 0} ${exploded ? -spread * 0.58 : 0})`}>
        <path d="M770 216 C797 151 882 149 918 218 L897 222 C866 184 820 185 797 224Z" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="3" />
      </g>
      <g transform={`translate(${exploded ? spread * 1.17 : 0} 0)`}>
        <path d="M898 221 L966 228 L966 268 L898 277Z" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="3" />
      </g>
      {exploded && (
        <g transform={`translate(0 ${spread * 0.85})`}>
          <rect x="390" y="318" width="500" height="34" rx="17" fill="#dbeafe" stroke="#93c5fd" strokeWidth="3" />
          <rect x="416" y="328" width="425" height="14" rx="7" fill="#38bdf8" opacity="0.9" />
          <path d="M390 335 L370 335" stroke="#f8fafc" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
    </g>
  );

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(ellipse at 50% 42%, #172554 0%, #0b1220 62%, #070b13 100%)',
        color: '#f8fafc',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: isPortrait ? '70px 48px 80px' : '48px 82px 48px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: entrance,
          transform: `translateY(${(1 - entrance) * 22}px)`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: isOutgoingTransition ? 0 : 1 }}>
          <span style={{ color: '#7dd3fc', fontSize: isPortrait ? 19 : 17, fontWeight: 800, letterSpacing: '0.2em' }}>
            OBJECT LAB · BALLPOINT PEN
          </span>
          <span style={{ color: '#64748b', fontSize: isPortrait ? 18 : 15, fontWeight: 700 }}>
            {String(stageNumber).padStart(2, '0')} / 05 · TECHNICAL BREAKDOWN
          </span>
        </div>
        <div style={{ display: 'flex', gap: 7, marginTop: 16, opacity: isOutgoingTransition ? 0 : 1 }}>
          {stageOrder.map((stageName, index) => (
            <div
              key={stageName}
              style={{
                height: 3,
                flex: 1,
                borderRadius: 3,
                background: index < stageNumber ? '#38bdf8' : 'rgba(148,163,184,0.22)',
              }}
            />
          ))}
        </div>

        <div
          style={{
            color: '#f8fafc',
            fontSize: isPortrait ? 38 : 34,
            lineHeight: 1.1,
            fontWeight: 900,
            letterSpacing: '-0.03em',
            marginTop: 16,
            opacity: isOutgoingTransition ? 0 : 1,
          }}
        >
          {heading}
        </div>

        <div
          style={{
            display: 'flex',
            flex: 1,
            minHeight: 0,
            flexDirection: isPortrait ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: isPortrait ? 20 : 54,
            transform: diagramTransform,
          }}
        >
          <svg
            viewBox="0 0 1200 620"
            style={{
              width: isPortrait ? '100%' : '76%',
              height: isPortrait ? '72%' : '100%',
              maxHeight: '100%',
              overflow: 'visible',
            }}
          >
            <defs>
              <linearGradient id="pen-barrel" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#2563eb" />
                <stop offset="0.52" stopColor="#172554" />
                <stop offset="1" stopColor="#0f172a" />
              </linearGradient>
              <linearGradient id="pen-metal" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#64748b" />
                <stop offset="0.45" stopColor="#f8fafc" />
                <stop offset="1" stopColor="#94a3b8" />
              </linearGradient>
              <radialGradient id="pen-glow">
                <stop offset="0" stopColor="#38bdf8" stopOpacity="0.2" />
                <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="pen-ball-polish" cx="30%" cy="28%">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="0.28" stopColor="#cbd5e1" />
                <stop offset="0.75" stopColor="#64748b" />
                <stop offset="1" stopColor="#0f172a" />
              </radialGradient>
            </defs>
            <circle cx="600" cy="285" r="270" fill="url(#pen-glow)" />

            {(stage === 'overview' || stage === 'exploded') && (
              <>
                {penAssembly(stage === 'exploded')}
                {stage === 'overview' ? (
                  <>
                    {callout('WRITING TIP', 112, 145, 322, 245, 0)}
                    {callout('BARREL', 550, 152, 642, 214, 0.12)}
                    {callout('CLIP', 896, 120, 858, 174, 0.24)}
                    {callout('REFILL INSIDE', 668, 428, 690, 278, 0.36)}
                  </>
                ) : (
                  <>
                    {callout('TIP + BALL', 74, 158, 291 - spread * 1.2, 247, 0.18)}
                    {callout('GRIP SECTION', 310, 185, 434 - spread * 0.35, 247, 0.28)}
                    {callout('BARREL SHELL', 548, 145, 692 + spread * 0.42, 215, 0.38)}
                    {callout('POCKET CLIP', 846, 60, 844 + spread * 0.78, 151 - spread * 0.58, 0.48)}
                    {callout('CLICK BUTTON', 954, 195, 932 + spread * 1.17, 248, 0.58)}
                    {callout('INK REFILL', 455, 478, 640, 335 + spread * 0.85, 0.68)}
                  </>
                )}
              </>
            )}

            {stage === 'tip' && (
              <>
                <circle cx="600" cy="300" r={218 + Math.sin(localFrame / 8) * 5} fill="#0f1b33" stroke="#1e3a8a" strokeWidth="3" />
                <circle cx="823" cy="300" r="88" fill="none" stroke="#38bdf8" strokeOpacity="0.24" strokeWidth="2" strokeDasharray="5 9" />
                <path d="M230 240 L700 260 L800 300 L700 340 L230 360Z" fill="url(#pen-metal)" stroke="#e2e8f0" strokeWidth="4" />
                <path d="M680 260 L820 275 L820 325 L680 340Z" fill="#334155" stroke="#cbd5e1" strokeWidth="3" />
                <circle cx="823" cy="300" r="30" fill="#0f172a" stroke="#f8fafc" strokeWidth="6" />
                <circle cx="823" cy="300" r="24" fill="url(#pen-ball-polish)" />
                <ellipse cx={ballHighlightX} cy="289" rx="4" ry="8" fill="#fff" opacity="0.8" />
                <path d={`M${823 + Math.cos(localFrame / 5) * 39} ${300 + Math.sin(localFrame / 5) * 39} A39 39 0 0 1 823 261`} fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
                <path d={`M823 329 C804 ${345 + progress * 32} 804 ${365 + progress * 32} 823 ${376 + progress * 32} C842 ${365 + progress * 32} 842 ${345 + progress * 32} 823 329Z`} fill="#38bdf8" opacity={0.85 - progress * 0.3} />
                {callout('ROLLING BALL', 820, 178, 823, 265, 0.12)}
                {callout('METAL TIP', 362, 425, 575, 347, 0.28)}
                {callout('INK FILM', 890, 444, 826, 382, 0.44)}
              </>
            )}

            {stage === 'ink-flow' && (
              <>
                <rect x="205" y="242" width="780" height="74" rx="37" fill="#dbeafe" fillOpacity="0.12" stroke="#bfdbfe" strokeWidth="5" />
                <rect x="236" y="263" width="700" height="32" rx="16" fill="#1e293b" />
                <path d="M255 279 H890" fill="none" stroke="#38bdf8" strokeWidth="18" strokeLinecap="round" strokeDasharray="760" strokeDashoffset={inkDraw} />
                <circle cx={inkParticleX} cy="279" r="14" fill="#7dd3fc" opacity="0.32" />
                <circle cx={inkParticleX} cy="279" r="6" fill="#f0f9ff" />
                <circle cx={inkParticleX - 56} cy="279" r="4" fill="#7dd3fc" opacity="0.8" />
                <path d="M915 265 L940 279 L915 293Z" fill="#bae6fd" opacity={0.45 + Math.sin(localFrame / 4) * 0.3} />
                <path d="M985 244 L1080 279 L985 314Z" fill="url(#pen-metal)" stroke="#e2e8f0" strokeWidth="4" />
                <circle cx="1080" cy="279" r="8" fill="#0f172a" stroke="#f8fafc" strokeWidth="3" />
                <path d="M255 370 H895" stroke="#334155" strokeWidth="2" strokeDasharray="8 12" />
                {callout('INK RESERVOIR', 330, 182, 475, 242, 0.12)}
                {callout('FLOW CHANNEL', 665, 420, inkParticleX, 293, 0.3)}
                {callout('ROLLING BALL', 920, 180, 1080, 270, 0.48)}
              </>
            )}

            {stage === 'writing' && (
              <>
                <rect x="160" y="365" width="900" height="150" rx="12" fill="#f8fafc" />
                <path d="M210 420 H1010 M210 465 H1010" stroke="#dbeafe" strokeWidth="3" />
                <path
                  d="M284 309 C450 420 710 210 900 330"
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray="820"
                  strokeDashoffset={writingLineDraw}
                />
                <g transform={`translate(${writingTipX - 284} ${writingTipY - 300})`}>
                  <path d="M382 195 L918 315 L884 376 L348 256Z" fill="url(#pen-barrel)" stroke="#60a5fa" strokeWidth="4" />
                  <path d="M348 256 L284 300 L366 308Z" fill="url(#pen-metal)" stroke="#e2e8f0" strokeWidth="3" />
                  <circle cx="284" cy="300" r="9" fill="url(#pen-ball-polish)" stroke="#0f172a" strokeWidth="2" />
                  <circle cx="284" cy="300" r="19" fill="none" stroke="#38bdf8" strokeOpacity={0.25 + Math.sin(localFrame / 4) * 0.15} strokeWidth="3" />
                </g>
                <circle cx={writingTipX} cy={writingTipY + 9} r="5" fill="#2563eb" />
                {!isOutgoingTransition && (
                  <text x="610" y="486" textAnchor="middle" fill="#1e3a8a" fontSize="20" fontWeight="800" letterSpacing="2">
                    INK ON PAPER
                  </text>
                )}
              </>
            )}
          </svg>

          <div
            style={{
              width: isPortrait ? '100%' : '24%',
              display: 'flex',
              flexDirection: isPortrait ? 'row' : 'column',
              flexWrap: isPortrait ? 'wrap' : 'nowrap',
              gap: 12,
              justifyContent: 'center',
              opacity: isOutgoingTransition ? 0 : 1,
            }}
          >
            {parts.map((part, index) => {
              const isActive = index === activePartIndex;
              const cardEntrance = spring({
                frame: Math.max(0, localFrame - index * 3),
                fps,
                config: { damping: 16, stiffness: 120 },
              });
              return (
                <div
                  key={part}
                  style={{
                    flex: isPortrait ? '1 1 38%' : undefined,
                    border: `1px solid ${isActive ? 'rgba(56,189,248,0.72)' : 'rgba(125,211,252,0.2)'}`,
                    borderLeft: `4px solid ${isActive ? '#38bdf8' : '#334155'}`,
                    borderRadius: 10,
                    padding: isPortrait ? '12px 14px' : '14px 16px',
                    background: isActive ? 'rgba(14,116,144,0.38)' : 'rgba(15,23,42,0.72)',
                    color: isActive ? '#e0f2fe' : '#cbd5e1',
                    fontSize: isPortrait ? 17 : 15,
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    opacity: cardEntrance,
                    transform: `translateY(${(1 - cardEntrance) * 12}px)`,
                    boxShadow: isActive ? '0 0 24px rgba(56,189,248,0.14)' : 'none',
                  }}
                >
                  {part}
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            borderLeft: '5px solid #38bdf8',
            padding: '10px 0 10px 20px',
            maxWidth: isPortrait ? '100%' : '78%',
            color: '#f8fafc',
            fontSize: isPortrait ? 27 : 29,
            lineHeight: 1.28,
            fontWeight: 700,
            textShadow: '0 2px 12px rgba(0,0,0,0.6)',
            opacity: isOutgoingTransition ? 0 : 1,
          }}
        >
          {narrationCue}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Single Scene Layer Renderer: Handles both Motion Graphics compositions AND Full-Bleed Story Mode animated frames!
 */
const SceneLayer: React.FC<{
  scene: FreeformScene;
  localFrame: number;
  sceneStartFrame: number;
  sceneDuration: number;
  fps: number;
  isPortrait: boolean;
  isOutgoingTransition?: boolean;
  templateStyle: 'motion-graphics' | 'story-mode';
  fallbackAccent: string;
  fontFamily?: string;
}> = ({
  scene,
  localFrame,
  sceneStartFrame,
  sceneDuration,
  fps,
  isPortrait,
  isOutgoingTransition = false,
  templateStyle,
  fallbackAccent,
  fontFamily,
}) => {
  const useUnifiedMotionStyle =
    templateStyle === 'motion-graphics' &&
    Boolean(scene.imageUrl || scene.remotionVisual?.type === 'pen-explainer');
  const colors = getSceneColors(scene, fallbackAccent, useUnifiedMotionStyle);
  const pattern = scene.canvas?.pattern || 'none';
  const requestedFallbackArtwork = scene.canvas?.backdropArtwork || 'abstract-waves';
  const storyFallbackArtwork = [
    'character-story',
    'story-window-light',
    'story-companions',
    'story-close-emotion',
    'story-twilight-horizon',
  ].includes(requestedFallbackArtwork)
    ? 'abstract-waves'
    : requestedFallbackArtwork;
  const cameraType = scene.decorations?.cameraMotion || (templateStyle === 'story-mode' ? 'slow-zoom-in' : 'push');
  const progress = Math.min(1, Math.max(0, localFrame / Math.max(1, sceneDuration)));
  const labelReveal = spring({ frame: localFrame, fps, config: { damping: 18, stiffness: 150 } });

  if (scene.remotionVisual?.type === 'pen-explainer') {
    return (
      <PenExplainerVisual
        stage={scene.remotionVisual.stage}
        heading={scene.remotionVisual.heading}
        narrationCue={scene.narrationCue || ''}
        cameraMotion={scene.decorations?.cameraMotion}
        localFrame={localFrame}
        sceneDuration={sceneDuration}
        fps={fps}
        isPortrait={isPortrait}
        isOutgoingTransition={isOutgoingTransition}
      />
    );
  }

  let cameraTransform = 'scale(1)';
  if (cameraType === 'push' || cameraType === 'slow-zoom-in') {
    cameraTransform = `scale(${1 + progress * 0.16})`;
  } else if (cameraType === 'pull' || cameraType === 'slow-zoom-out') {
    cameraTransform = `scale(${1.16 - progress * 0.16})`;
  } else if (cameraType === 'pan-left') {
    cameraTransform = `scale(1.12) translateX(${42 - progress * 84}px)`;
  } else if (cameraType === 'pan-right') {
    cameraTransform = `scale(1.12) translateX(${-42 + progress * 84}px)`;
  } else if (cameraType === 'drift' || cameraType === 'gentle-drift') {
    cameraTransform = `scale(1.08) translate(${Math.sin(progress * Math.PI) * 18}px, ${Math.cos(progress * Math.PI) * -12}px)`;
  }

  // Story scenes use generated keyframes or clips, with a non-character fallback if generation is unavailable.
  if (templateStyle === 'story-mode' || scene.layout === 'story-frame') {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: '#050609',
          fontFamily: fontFamily || 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          overflow: 'hidden',
        }}
      >
        {!isOutgoingTransition && scene.videoUrl ? (
          <Sequence from={sceneStartFrame} durationInFrames={sceneDuration} layout="none">
            <AbsoluteFill>
              <OffthreadVideo
                src={scene.videoUrl}
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            </AbsoluteFill>
          </Sequence>
        ) : scene.imageUrl ? (
          <AbsoluteFill style={{ transform: cameraTransform }}>
            <Img
              src={scene.imageUrl}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
          </AbsoluteFill>
        ) : (
          /* Full-bleed atmospheric animated fallback if AI generation was skipped/exhausted */
          <AbsoluteFill
            style={{
              background: scene.canvas?.background || 'radial-gradient(circle at 50% 40%, #1e293b 0%, #05070d 100%)',
              transform: cameraTransform,
            }}
          >
            <MotionArtwork
              kind={storyFallbackArtwork}
              frame={localFrame}
              fps={fps}
              accentColor={colors.accentColor}
              secondaryColor={colors.secondaryColor}
              inkColor="#f8fafc"
              size={isPortrait ? 1920 : 1920}
            />
          </AbsoluteFill>
        )}

        {/* Cinematic Lighting Vignette + Soft Lower-Third Shadow for crisp narrative captions */}
        <AbsoluteFill
          style={{
            background:
              'linear-gradient(to bottom, rgba(0,0,0,0.22) 0%, transparent 25%, transparent 62%, rgba(0,0,0,0.68) 100%)',
            pointerEvents: 'none',
          }}
        />
      </AbsoluteFill>
    );
  }

  // MOTION GRAPHICS LAYER
  const layout = scene.layout || 'centered';
  const isLeftAligned = !isPortrait && (layout === 'bubble-stage' || layout === 'editorial-offset' || layout === 'split-left');
  const renderedElements: VisualElement[] = scene.elements || [];
  const showFullBleedImageFallback = Boolean(scene.imageUrl && renderedElements.length === 0);

  return (
    <AbsoluteFill
      style={{
        background: colors.bg,
        color: colors.textColor,
        fontFamily: fontFamily || 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {showFullBleedImageFallback && scene.imageUrl && (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <AbsoluteFill style={{ transform: cameraTransform }}>
            <Img
              src={scene.imageUrl}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              background: 'linear-gradient(180deg, rgba(5,10,20,0.16), rgba(5,10,20,0.04) 42%, rgba(5,10,20,0.48))',
            }}
          />
        </AbsoluteFill>
      )}

      {!showFullBleedImageFallback && (scene.canvas?.backdropArtwork || scene.canvas?.mode === 'blur-backdrop') && (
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

      {(pattern === 'minimal-grid' || scene.canvas?.mode === 'drafting-grid') && (
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(to right, ${colors.light ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'} 1px, transparent 1px), linear-gradient(to bottom, ${colors.light ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'} 1px, transparent 1px)`,
            backgroundSize: `${scene.canvas?.gridSize || 84}px ${scene.canvas?.gridSize || 84}px`,
            pointerEvents: 'none',
          }}
        />
      )}
      {(scene.canvas?.haloRings || scene.canvas?.mode === 'studio-light') && (
        <AbsoluteFill
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <svg
            width={isPortrait ? 920 : 1260}
            height={isPortrait ? 920 : 760}
            viewBox="0 0 800 800"
            style={{ opacity: colors.light ? 0.36 : 0.16, transform: `scale(${1 + Math.sin(localFrame / 22) * 0.035})` }}
          >
            <circle cx="400" cy="400" r="190" fill="none" stroke={colors.light ? '#94a3b8' : '#ffffff'} strokeWidth="1.2" opacity="0.55" />
            <circle cx="400" cy="400" r="290" fill="none" stroke={colors.light ? '#94a3b8' : '#ffffff'} strokeWidth="1" opacity="0.38" />
            <circle cx="400" cy="400" r="380" fill="none" stroke={colors.light ? '#94a3b8' : '#ffffff'} strokeWidth="0.8" opacity="0.22" />
          </svg>
        </AbsoluteFill>
      )}
      {scene.canvas?.mode === 'obsidian-glow' && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 48%, ${colors.accentColor}26 0%, transparent 62%)`,
            pointerEvents: 'none',
          }}
        />
      )}
      {Array.isArray(scene.canvas?.ambientOrbs) && scene.canvas.ambientOrbs.map((orb, oIdx) => {
        const orbColor = orb?.color || (oIdx % 2 === 0 ? colors.accentColor : colors.secondaryColor);
        const radius = orb?.radius || (isPortrait ? 460 : 560);
        return (
          <div
            key={oIdx}
            style={{
              position: 'absolute',
              left: `${orb?.x ?? 50}%`,
              top: `${orb?.y ?? 50}%`,
              width: radius,
              height: radius,
              transform: 'translate(-50%, -50%)',
              borderRadius: '50%',
              background: `radial-gradient(circle, ${orbColor} 0%, transparent 70%)`,
              opacity: orb?.opacity ?? (colors.light ? 0.12 : 0.24),
              filter: 'blur(42px)',
              pointerEvents: 'none',
            }}
          />
        );
      })}
      {pattern === 'subtle-dots' && (
        <AbsoluteFill
          style={{
            backgroundImage: `radial-gradient(${colors.light ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.12)'} 1.5px, transparent 1.5px)`,
            backgroundSize: '36px 36px',
            pointerEvents: 'none',
          }}
        />
      )}

      {scene.visualLabel && !isOutgoingTransition && showFullBleedImageFallback && (
        <div
          style={{
            position: 'absolute',
            top: isPortrait ? '7%' : 48,
            left: isPortrait ? 36 : 64,
            zIndex: 20,
            maxWidth: isPortrait ? '76%' : '48%',
            padding: '12px 20px 14px',
            overflow: 'hidden',
            color: '#fff',
            background: 'rgba(7, 12, 22, 0.78)',
            border: `1px solid ${colors.accentColor}88`,
            borderLeft: `5px solid ${colors.accentColor}`,
            borderRadius: 8,
            boxShadow: '0 12px 36px rgba(0, 0, 0, 0.32)',
            backdropFilter: 'blur(10px)',
            opacity: labelReveal,
            transform: `translateX(${(1 - labelReveal) * -28}px)`,
            fontSize: isPortrait ? 24 : 20,
            fontWeight: 800,
            letterSpacing: '0.08em',
            lineHeight: 1.2,
            textTransform: 'uppercase',
          }}
        >
          {scene.visualLabel}
          <div
            style={{
              position: 'absolute',
              left: 0,
              bottom: 0,
              width: `${progress * 100}%`,
              height: 3,
              background: colors.accentColor,
            }}
          />
        </div>
      )}

      <AbsoluteFill
        style={{
          transform: cameraTransform,
          display: 'flex',
          flexDirection: layout === 'split-stage' && !isPortrait ? 'row' : 'column',
          alignItems: isLeftAligned ? 'flex-start' : 'center',
          justifyContent: 'center',
          textAlign: isLeftAligned ? 'left' : 'center',
          padding: isPortrait ? '90px 60px 180px 60px' : layout === 'card-wave' ? '50px 90px 135px 90px' : '70px 110px 110px 110px',
          gap: layout === 'card-wave' ? 30 : 24,
          ...scene.containerStyle,
        }}
      >
        {renderedElements.map((el, idx) => (
          <React.Fragment key={idx}>
            {renderElement(el, localFrame, fps, isPortrait, colors, scene.imageUrl)}
          </React.Fragment>
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * Story Mode Warm Conversational Subtitles (Matches the reference video's warm gold/amber narrative captions!)
 */
const StoryModeSubtitles: React.FC<{
  text: string;
  frame: number;
  durationInFrames: number;
  isPortrait: boolean;
}> = ({ text, frame, durationInFrames, isPortrait }) => {
  if (!text || text.trim().length === 0) return null;

  const words = React.useMemo(() => text.trim().split(/\s+/).filter(Boolean), [text]);
  if (words.length === 0) return null;

  const phrases = React.useMemo(() => {
    const list: string[] = [];
    const chunkSize = isPortrait ? 5 : 7;
    for (let i = 0; i < words.length; i += chunkSize) {
      list.push(words.slice(i, i + chunkSize).join(' '));
    }
    return list;
  }, [words, isPortrait]);

  const progressRatio = Math.max(0, Math.min(0.999, frame / Math.max(1, durationInFrames)));
  const phraseIdx = Math.min(phrases.length - 1, Math.floor(progressRatio * phrases.length));
  const currentPhrase = phrases[phraseIdx] || '';

  return (
    <div
      style={{
        position: 'absolute',
        bottom: isPortrait ? '13%' : '8%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '86%',
        maxWidth: 1100,
        textAlign: 'center',
        pointerEvents: 'none',
        zIndex: 45,
      }}
    >
      <span
        style={{
          fontSize: isPortrait ? 46 : 42,
          fontWeight: 800,
          lineHeight: 1.28,
          color: '#fde047',
          textShadow: '0 4px 16px rgba(0,0,0,0.95), 0 2px 6px rgba(0,0,0,0.98)',
          letterSpacing: '-0.01em',
        }}
      >
        {currentPhrase}
      </span>
    </div>
  );
};

/**
 * Motion Graphics Kinetic Subtitles (Contrast-aware for white, vibrant, and dark scenes)
 */
const DynamicKineticSubtitles: React.FC<{
  text: string;
  frame: number;
  durationInFrames: number;
  accentColor: string;
  isLightScene: boolean;
  isPortrait: boolean;
}> = ({ text, frame, durationInFrames, accentColor, isLightScene, isPortrait }) => {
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
        bottom: isPortrait ? 90 : 38,
        left: '50%',
        transform: 'translateX(-50%)',
        maxWidth: isPortrait ? 920 : 1480,
        width: '90%',
        textAlign: 'center',
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '10px 18px', flexWrap: 'wrap' }}>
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
                fontSize: isPortrait ? 34 : 38,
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
  templateStyle = 'motion-graphics',
  audioFile,
  audioVolume = 0.65,
  subtitles,
  globalStyle,
  colorPalette,
  scenes = defaultFreeformProps.scenes,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const isPortrait = height > width;
  const palette = colorPalette && colorPalette.length > 0 ? colorPalette : PALETTE_FALLBACK;
  const globalAccent = globalStyle?.primaryColor || palette[0];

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
  const prevScene = activeIndex > 0 ? safeScenes[activeIndex - 1] : null;
  const prevWindow = activeIndex > 0 ? sceneWindows[activeIndex - 1] : null;
  const activeSceneUsesUnifiedStyle =
    templateStyle === 'motion-graphics' &&
    Boolean(activeScene.imageUrl || activeScene.remotionVisual?.type === 'pen-explainer');
  const activeColors = getSceneColors(activeScene, globalAccent, activeSceneUsesUnifiedStyle);
  const defaultTransType: TransitionType = 'cross-dissolve';
  const transDur = Math.min(activeScene.transition?.durationFrames || 16, Math.floor(currentWindow.duration / 2));
  const isTransitioning = Boolean(prevScene && sceneLocalFrame < transDur);
  const tRaw = isTransitioning ? sceneLocalFrame / Math.max(1, transDur) : 1;
  const tEased = isTransitioning ? 1 - Math.pow(1 - tRaw, 3) : 1;
  const useContinuousTransition =
    templateStyle === 'motion-graphics' &&
    Boolean(
      (activeScene.imageUrl && prevScene?.imageUrl) ||
      (activeScene.remotionVisual?.type === 'pen-explainer' &&
        prevScene?.remotionVisual?.type === 'pen-explainer')
    );
  const tType: TransitionType = useContinuousTransition
    ? 'cross-dissolve'
    : activeScene.transition?.type || defaultTransType;
  const tColor = activeScene.transition?.color || activeColors.accentColor;

  let outgoingStyle: React.CSSProperties = {};
  let incomingStyle: React.CSSProperties = {};
  let transitionOverlay: React.ReactNode = null;

  if (isTransitioning) {
    switch (tType) {
      case 'curtain-wipe-left': {
        const revealLeftPct = Math.round((1 - tEased) * 100);
        incomingStyle = { clipPath: `inset(0 0 0 ${revealLeftPct}%)` };
        transitionOverlay = (
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${(1 - tEased) * 100}%`,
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
        transitionOverlay = (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 35 }}>
            <polygon points={`0,${Math.max(-15, topEdge - 10)} 50,${Math.max(-15, topTip - 10)} 100,${Math.max(-15, topEdge - 10)} 100,${topEdge} 50,${topTip} 0,${topEdge}`} fill={tColor} />
            <polygon points={`0,${botEdge} 50,${botTip} 100,${botEdge} 100,${Math.min(115, botEdge + 10)} 50,${Math.min(115, botTip + 10)} 0,${Math.min(115, botEdge + 10)}`} fill={tColor} />
          </svg>
        );
        break;
      }

      case 'circle-iris':
        incomingStyle = { clipPath: `circle(${Math.round(tEased * 145)}% at 50% 50%)` };
        break;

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

      case 'fade-black':
        outgoingStyle = { opacity: tRaw < 0.5 ? 1 - tRaw * 2 : 0 };
        incomingStyle = { opacity: tRaw >= 0.5 ? (tRaw - 0.5) * 2 : 0 };
        break;

      case 'cross-dissolve':
        outgoingStyle = { opacity: 1 - tRaw };
        incomingStyle = { opacity: tRaw };
        break;

      default:
        incomingStyle = { opacity: tRaw };
        break;
    }
  }

  return (
    <AbsoluteFill
      style={{
        overflow: 'hidden',
        backgroundColor: templateStyle === 'story-mode' ? '#050609' : activeColors.bg,
        fontFamily: globalStyle?.fontFamily || 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {isTransitioning && prevScene && prevWindow && (
        <AbsoluteFill style={outgoingStyle}>
          <SceneLayer
            scene={prevScene}
            localFrame={prevWindow.duration - 1}
            sceneStartFrame={prevWindow.start}
            sceneDuration={prevWindow.duration}
            fps={fps}
            isPortrait={isPortrait}
            isOutgoingTransition={true}
            templateStyle={templateStyle}
            fallbackAccent={globalAccent}
            fontFamily={globalStyle?.fontFamily}
          />
        </AbsoluteFill>
      )}

      <AbsoluteFill style={incomingStyle}>
        <SceneLayer
          scene={activeScene}
          localFrame={sceneLocalFrame}
          sceneStartFrame={currentWindow.start}
          sceneDuration={currentWindow.duration}
          fps={fps}
          isPortrait={isPortrait}
          isOutgoingTransition={false}
          templateStyle={templateStyle}
          fallbackAccent={globalAccent}
          fontFamily={globalStyle?.fontFamily}
        />
      </AbsoluteFill>

      {transitionOverlay}

      {subtitles && !activeScene.hideCaptions && (() => {
        if (templateStyle === 'story-mode') {
          return (
            <StoryModeSubtitles
              text={activeScene.narrationCue !== undefined ? activeScene.narrationCue : subtitles}
              frame={activeScene.narrationCue !== undefined ? sceneLocalFrame : frame}
              durationInFrames={activeScene.narrationCue !== undefined ? currentWindow.duration : durationInFrames}
              isPortrait={isPortrait}
            />
          );
        }
        // Skip bottom duplicate subtitles if the scene itself already animates the spoken phrase cleanly!
        const hasNativeTextHero = (activeScene.elements || []).some((el) => {
          if (el.hideSubtitles) return true;
          if (['kinetic-focus', 'vector-metaphor', 'word-cascade', 'kinetic-contrast'].includes(el.type)) return true;
          if (el.type === 'vector-canvas' && (el.topText || el.bottomText)) return true;
          if (el.type === 'motion-stage' && Array.isArray(el.layers)) {
            return el.layers.some(
              (l) => l.kind === 'headline' && (l.size === 'xl' || l.size === 'lg' || (l.text || '').split(/\s+/).length >= 3)
            );
          }
          return false;
        });
        if (hasNativeTextHero) return null;
        return (
          <DynamicKineticSubtitles
            text={activeScene.narrationCue !== undefined ? activeScene.narrationCue : subtitles}
            frame={activeScene.narrationCue !== undefined ? sceneLocalFrame : frame}
            durationInFrames={activeScene.narrationCue !== undefined ? currentWindow.duration : durationInFrames}
            accentColor={activeColors.accentColor}
            isLightScene={activeColors.light}
            isPortrait={isPortrait}
          />
        );
      })()}

      {audioFile && <Audio src={staticFile(audioFile)} volume={audioVolume} />}
    </AbsoluteFill>
  );
};
