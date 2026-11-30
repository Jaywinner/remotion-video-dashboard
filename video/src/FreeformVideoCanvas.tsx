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

export type AnimationType =
  | 'fade'
  | 'slide-up'
  | 'slide-left'
  | 'slide-right'
  | 'scale'
  | 'pop'
  | 'spin'
  | 'flip'
  | 'shuffle'
  | 'wave'
  | 'bounce'
  | 'none';

export interface VisualElement {
  type:
    | 'text'
    | 'badge'
    | 'card'
    | 'shape'
    | 'code'
    | 'metric'
    | 'divider'
    | 'raw-html'
    | 'kinetic-title'
    | 'audio-visualizer'
    | 'quote-card'
    | 'metric-grid'
    | 'story-bullets';
  content?: string;
  subcontent?: string;
  items?: string[];
  metrics?: Array<{ label: string; value: string }>;
  quoteAuthor?: string;
  accentColor?: string;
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
  layout?: 'kinetic-hero' | 'split-stage' | 'visualizer-stage' | 'quote-card' | 'metric-grid' | 'centered';
  sceneDescription?: string;
  background?: {
    type?: 'gradient' | 'mesh' | 'solid' | 'grid' | 'particles';
    css?: string;
    colors?: string[];
    particleType?: 'circles' | 'squares' | 'lines' | 'organic' | 'none';
  };
  decorations?: {
    glowColor?: string;
    glowPosition?: 'top-right' | 'center' | 'bottom-left' | 'orbit';
    gridOpacity?: number;
    showVisualizer?: boolean;
    cameraMotion?: 'push' | 'drift' | 'static';
  };
  characterConcept?: {
    type?: 'abstract-shape' | 'tech-icon' | 'character-portrait' | 'gradient-shape' | 'none';
    description?: string;
    style?: 'minimalist' | 'detailed' | 'retro' | 'futuristic' | 'abstract';
    color?: string;
    animation?: AnimationType;
  };
  overlayEffects?: Array<'glow' | 'neon' | 'gradient' | 'particle-trail' | 'shadow' | 'none'>;
  containerStyle?: React.CSSProperties;
  elements: VisualElement[];
}

export interface FreeformVideoProps {
  durationSeconds?: number;
  audioFile?: string;
  audioVolume?: number;
  subtitles?: string;
  showSubtitlesOverlay?: boolean;
  chapterTitle?: string;
  showChapterBadge?: boolean;
  showProgressBar?: boolean;
  globalStyle?: {
    fontFamily?: string;
    primaryColor?: string;
  };
  colorPalette?: string[];
  transitions?: Array<{
    fromScene?: number;
    toScene?: number;
    effect?:
      | 'cross-fade'
      | 'push-left'
      | 'push-right'
      | 'dissolve'
      | 'slide-up'
      | 'slide-left'
      | 'rotate'
      | 'spin'
      | 'particle-burst'
      | 'typewriter'
      | 'none';
    durationFrames?: number;
    easing?: string;
  }>;
  animationStyles?: Array<{
    sceneIndex?: number;
    enterAnimation?: AnimationType;
    exitAnimation?: AnimationType;
    transitionEffect?: string;
    durationRatio?: number;
  }>;
  characterDescriptions?: Array<{
    sceneIndex?: number;
    characterType?: string;
    description?: string;
    style?: string;
    color?: string;
  }>;
  scenes: FreeformScene[];
}

export const defaultFreeformProps: FreeformVideoProps = {
  durationSeconds: 15,
  audioFile: 'audio/ambient-beat.wav',
  audioVolume: 0.65,
  scenes: [
    {
      layout: 'kinetic-hero',
      background: {
        css: 'radial-gradient(circle at 60% 30%, rgba(56,189,248,0.28) 0%, transparent 60%), radial-gradient(circle at 20% 80%, rgba(168,85,247,0.2) 0%, transparent 50%), #07080d',
        particleType: 'circles',
      },
      decorations: { glowColor: '#38bdf8', gridOpacity: 0.6, showVisualizer: true, cameraMotion: 'push' },
      elements: [
        {
          type: 'kinetic-title',
          content: 'Unconstrained Visual Production',
          subcontent: 'Cinematic typography, dynamic audio frequency bars, and glassmorphic cards.',
          accentColor: '#38bdf8',
          animation: { type: 'slide-up', delayFrames: 4 },
        },
        {
          type: 'audio-visualizer',
          accentColor: '#38bdf8',
          animation: { type: 'fade', delayFrames: 8 },
        },
      ],
    },
  ],
};

/**
 * 28-Bar Glowing Neon Audio Frequency Visualizer
 */
const AudioVisualizerBarChart: React.FC<{
  frame: number;
  fps: number;
  accentColor: string;
  style?: React.CSSProperties;
}> = ({ frame, fps, accentColor, style }) => {
  const barCount = 32;
  const bars = Array.from({ length: barCount }, (_, i) => {
    // Dynamic organic frequency bounce
    const wave1 = Math.abs(Math.sin(frame * 0.22 + i * 0.45));
    const wave2 = Math.abs(Math.cos(frame * 0.14 - i * 0.35));
    const wave3 = Math.abs(Math.sin(frame * 0.08 + i * 0.8));
    const rawHeight = 12 + (wave1 * 0.5 + wave2 * 0.3 + wave3 * 0.2) * 85;
    const height = Math.max(10, Math.min(100, rawHeight));
    return height;
  });

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: 8,
        height: 120,
        padding: '10px 24px',
        background: 'rgba(10, 15, 26, 0.45)',
        backdropFilter: 'blur(12px)',
        borderRadius: 20,
        border: '1px solid rgba(255,255,255,0.08)',
        boxShadow: `0 10px 30px rgba(0,0,0,0.4), 0 0 20px ${accentColor}22`,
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
            boxShadow: `0 0 10px ${accentColor}88`,
            transition: 'height 0.05s ease-out',
          }}
        />
      ))}
    </div>
  );
};

/**
 * High-Impact Kinetic Headline
 */
const KineticTitleDisplay: React.FC<{
  content?: string;
  subcontent?: string;
  accentColor: string;
  style?: React.CSSProperties;
}> = ({ content = '', subcontent = '', accentColor, style }) => {
  return (
    <div
      style={{
        maxWidth: 1400,
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        ...style,
      }}
    >
      <h1
        style={{
          margin: 0,
          fontSize: 84,
          fontWeight: 900,
          lineHeight: 1.08,
          letterSpacing: '-0.03em',
          background: `linear-gradient(135deg, #ffffff 40%, ${accentColor} 100%)`,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          filter: `drop-shadow(0 6px 20px ${accentColor}44)`,
        }}
      >
        {content}
      </h1>
      <div
        style={{
          width: 140,
          height: 5,
          borderRadius: 999,
          background: `linear-gradient(90deg, ${accentColor}, transparent)`,
          marginTop: 20,
          marginBottom: 16,
        }}
      />
      {subcontent && (
        <p
          style={{
            margin: 0,
            fontSize: 32,
            fontWeight: 500,
            color: 'rgba(255, 255, 255, 0.85)',
            lineHeight: 1.35,
            maxWidth: 1100,
            letterSpacing: '-0.01em',
          }}
        >
          {subcontent}
        </p>
      )}
    </div>
  );
};

/**
 * Glassmorphic Floating Quote Card
 */
const QuoteCardDisplay: React.FC<{
  quote?: string;
  author?: string;
  accentColor: string;
  style?: React.CSSProperties;
}> = ({ quote = '', author = '', accentColor, style }) => {
  return (
    <div
      style={{
        maxWidth: 1250,
        width: '88%',
        background: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(24px)',
        borderRadius: 28,
        border: `1.5px solid ${accentColor}55`,
        padding: '50px 60px',
        boxShadow: `0 20px 60px rgba(0, 0, 0, 0.6), 0 0 40px ${accentColor}22`,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
        ...style,
      }}
    >
      {/* Neon Quote Symbol Badge */}
      <div
        style={{
          position: 'absolute',
          top: -24,
          left: 50,
          width: 52,
          height: 52,
          borderRadius: '50%',
          backgroundColor: accentColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#07080d',
          fontSize: 36,
          fontWeight: 900,
          boxShadow: `0 6px 20px ${accentColor}88`,
        }}
      >
        “
      </div>

      <p
        style={{
          margin: 0,
          fontSize: 44,
          fontWeight: 700,
          fontStyle: 'italic',
          color: '#f8fafc',
          lineHeight: 1.3,
          letterSpacing: '-0.01em',
        }}
      >
        "{quote}"
      </p>

      {author && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 32,
              height: 3,
              backgroundColor: accentColor,
              borderRadius: 2,
            }}
          />
          <span
            style={{
              fontSize: 24,
              fontWeight: 800,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: accentColor,
            }}
          >
            {author}
          </span>
        </div>
      )}
    </div>
  );
};

/**
 * Metric Grid KPI Display
 */
const MetricGridDisplay: React.FC<{
  metrics?: Array<{ label: string; value: string }>;
  accentColor: string;
  style?: React.CSSProperties;
}> = ({ metrics = [], accentColor, style }) => {
  if (!metrics || metrics.length === 0) return null;

  return (
    <div
      style={{
        display: 'flex',
        gap: 32,
        justifyContent: 'center',
        flexWrap: 'wrap',
        maxWidth: 1300,
        ...style,
      }}
    >
      {metrics.map((m, idx) => (
        <div
          key={idx}
          style={{
            flex: '1 1 280px',
            maxWidth: 380,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(16px)',
            border: '1.5px solid rgba(255,255,255,0.1)',
            borderRadius: 24,
            padding: '36px 28px',
            textAlign: 'center',
            boxShadow: '0 12px 35px rgba(0,0,0,0.4)',
          }}
        >
          <div
            style={{
              fontSize: 68,
              fontWeight: 900,
              lineHeight: 1.05,
              background: `linear-gradient(135deg, #ffffff 40%, ${accentColor} 100%)`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginBottom: 12,
            }}
          >
            {m.value}
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: 'rgba(255,255,255,0.75)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
            }}
          >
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
  accentColor: string
) {
  const anim = el.animation || { type: 'slide-up', delayFrames: 0 };
  const localFrame = Math.max(0, sceneLocalFrame - (anim.delayFrames || 0));

  let opacity = 1;
  let transform = '';

  if (anim.type === 'slide-up') {
    const s = spring({
      frame: localFrame,
      fps,
      config: { damping: anim.damping || 15, stiffness: anim.stiffness || 120 },
    });
    opacity = s;
    transform = `translateY(${(1 - s) * 40}px)`;
  } else if (anim.type === 'slide-left') {
    const s = spring({
      frame: localFrame,
      fps,
      config: { damping: anim.damping || 15, stiffness: anim.stiffness || 120 },
    });
    opacity = s;
    transform = `translateX(${(1 - s) * 60}px)`;
  } else if (anim.type === 'slide-right') {
    const s = spring({
      frame: localFrame,
      fps,
      config: { damping: anim.damping || 15, stiffness: anim.stiffness || 120 },
    });
    opacity = s;
    transform = `translateX(${(s - 1) * 60}px)`;
  } else if (anim.type === 'pop' || anim.type === 'scale') {
    const s = spring({
      frame: localFrame,
      fps,
      config: { damping: anim.damping || 12, stiffness: anim.stiffness || 160 },
    });
    opacity = s;
    transform = `scale(${0.8 + s * 0.2})`;
  } else if (anim.type === 'spin') {
    const s = spring({
      frame: localFrame,
      fps,
      config: { damping: anim.damping || 15, stiffness: anim.stiffness || 180 },
    });
    opacity = s;
    transform = `rotate(${s * 360}deg) scale(${0.8 + s * 0.2})`;
  } else if (anim.type === 'flip') {
    const s = spring({
      frame: localFrame,
      fps,
      config: { damping: anim.damping || 18, stiffness: anim.stiffness || 200 },
    });
    opacity = s;
    transform = `perspective(1000px) rotateY(${(1 - s) * 180}deg) scale(${0.9 + s * 0.1})`;
  } else if (anim.type === 'fade') {
    opacity = interpolate(localFrame, [0, 10], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  }

  const combinedStyle: React.CSSProperties = {
    ...el.style,
    opacity,
    transform: `${transform} ${el.style?.transform || ''}`.trim(),
  };

  switch (el.type) {
    case 'kinetic-title':
      return (
        <KineticTitleDisplay
          content={el.content}
          subcontent={el.subcontent}
          accentColor={el.accentColor || accentColor}
          style={combinedStyle}
        />
      );

    case 'audio-visualizer':
      return (
        <AudioVisualizerBarChart
          frame={localFrame}
          fps={fps}
          accentColor={el.accentColor || accentColor}
          style={combinedStyle}
        />
      );

    case 'quote-card':
      return (
        <QuoteCardDisplay
          quote={el.content}
          author={el.quoteAuthor || el.subcontent}
          accentColor={el.accentColor || accentColor}
          style={combinedStyle}
        />
      );

    case 'metric-grid':
      return (
        <MetricGridDisplay
          metrics={el.metrics}
          accentColor={el.accentColor || accentColor}
          style={combinedStyle}
        />
      );

    case 'story-bullets':
      return (
        <div
          style={{
            ...combinedStyle,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            maxWidth: 1000,
          }}
        >
          {(el.items || []).map((item, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                fontSize: 26,
                fontWeight: 600,
                color: '#f8fafc',
                background: 'rgba(255,255,255,0.04)',
                padding: '14px 22px',
                borderRadius: 14,
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  transform: 'rotate(45deg)',
                  backgroundColor: accentColor,
                  boxShadow: `0 0 10px ${accentColor}`,
                }}
              />
              {item}
            </div>
          ))}
        </div>
      );

    case 'card':
      return (
        <div style={combinedStyle}>
          {el.content && <h3 style={{ margin: 0, fontSize: 36, fontWeight: 700 }}>{el.content}</h3>}
          {el.subcontent && (
            <p style={{ marginTop: 12, fontSize: 24, opacity: 0.8, margin: 0 }}>{el.subcontent}</p>
          )}
          {el.items && el.items.length > 0 && (
            <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {el.items.map((item, idx) => (
                <div key={idx} style={{ fontSize: 24, display: 'flex', gap: 12, alignItems: 'center' }}>
                  <span style={{ color: accentColor }}>•</span>
                  {item}
                </div>
              ))}
            </div>
          )}
        </div>
      );

    case 'metric':
      return (
        <div style={combinedStyle}>
          <div style={{ fontSize: 130, fontWeight: 900, lineHeight: 1 }}>{el.content}</div>
          {el.subcontent && (
            <div style={{ fontSize: 32, fontWeight: 700, marginTop: 12, opacity: 0.9 }}>
              {el.subcontent}
            </div>
          )}
        </div>
      );

    case 'badge':
      // Eliminate corporate presentation pill badges completely
      return null;

    case 'text':
    default:
      return <div style={combinedStyle}>{el.content}</div>;
  }
}

const PALETTE_FALLBACK = ['#38bdf8', '#a855f7', '#f43f5e', '#10b981', '#f59e0b'];

function seededRandom(seedInit: number) {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

const ParticleField: React.FC<{
  frame: number;
  fps: number;
  color: string;
  type?: 'circles' | 'squares' | 'lines' | 'organic' | 'none';
  density?: number;
}> = ({ frame, fps, color, type = 'circles', density = 36 }) => {
  const particles = React.useMemo(() => {
    const rnd = seededRandom(7919);
    return Array.from({ length: density }, () => ({
      x: rnd() * 100,
      y: rnd() * 100,
      size: 2 + rnd() * 12,
      speed: 0.15 + rnd() * 1.1,
      phase: rnd() * Math.PI * 2,
      opacity: 0.1 + rnd() * 0.45,
      rotation: rnd() * 360,
    }));
  }, [density]);

  if (!type || type === 'none') return null;

  const seconds = frame / fps;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {particles.map((p, i) => {
        const driftY = (((p.y - seconds * p.speed * 3) % 110) + 110) % 110;
        const driftX = p.x + Math.sin(seconds * p.speed + p.phase) * 2.5;
        const twinkle = 0.55 + 0.45 * Math.sin(seconds * 2 + p.phase);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${driftX}%`,
              top: `${driftY}%`,
              opacity: p.opacity * twinkle,
              backgroundColor: color,
              width: p.size,
              height: p.size,
              borderRadius: '50%',
              boxShadow: `0 0 ${p.size * 2}px ${color}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};


/**
 * Modern Kinetic Subtitle Engine:
 * - Streams dialogue dynamically across time in punchy 3-4 word phrases (NO full-text static dump!)
 * - Karaoke highlight on the active spoken word with neon text-shadow
 * - Frameless, immersive typography with zero PowerPoint/presentation boxes
 */
const DynamicKineticSubtitles: React.FC<{
  text: string;
  frame: number;
  durationInFrames: number;
  accentColor: string;
}> = ({ text, frame, durationInFrames, accentColor }) => {
  if (!text || text.trim().length === 0) return null;

  const words = React.useMemo(() => text.trim().split(/\s+/).filter(Boolean), [text]);
  if (words.length === 0) return null;

  // Group into dynamic phrases of 3 to 4 words
  const phrases = React.useMemo(() => {
    const list: string[][] = [];
    const chunkSize = 4;
    for (let i = 0; i < words.length; i += chunkSize) {
      list.push(words.slice(i, i + chunkSize));
    }
    return list;
  }, [words]);

  const totalPhrases = phrases.length;
  // Progress across full video duration
  const progressRatio = Math.max(0, Math.min(0.999, frame / Math.max(1, durationInFrames)));
  const phraseIndex = Math.min(totalPhrases - 1, Math.floor(progressRatio * totalPhrases));
  const activePhrase = phrases[phraseIndex] || phrases[0];

  // Which word in the active phrase is currently spoken
  const phraseProgress = (progressRatio * totalPhrases) % 1;
  const activeWordInPhrase = Math.floor(phraseProgress * activePhrase.length);

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 54,
        left: '50%',
        transform: 'translateX(-50%)',
        maxWidth: 1500,
        width: '92%',
        textAlign: 'center',
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        {activePhrase.map((word, wIdx) => {
          const isCurrent = wIdx === activeWordInPhrase;
          const isPast = wIdx < activeWordInPhrase;

          return (
            <span
              key={`${phraseIndex}-${wIdx}`}
              style={{
                fontSize: 48,
                fontWeight: 900,
                textTransform: 'uppercase',
                letterSpacing: '-0.01em',
                lineHeight: 1.15,
                color: isCurrent ? accentColor : isPast ? '#ffffff' : 'rgba(255, 255, 255, 0.4)',
                textShadow: isCurrent
                  ? `0 0 28px ${accentColor}, 0 4px 18px rgba(0,0,0,0.98)`
                  : '0 4px 16px rgba(0,0,0,0.95)',
                transform: isCurrent ? 'scale(1.1)' : 'scale(1.0)',
                display: 'inline-block',
                transition: 'transform 0.06s ease-out',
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

export const FreeformVideoCanvas: React.FC<FreeformVideoProps> = ({
  durationSeconds = 15,
  audioFile,
  audioVolume = 0.65,
  subtitles,
  showSubtitlesOverlay = false,
  chapterTitle,
  showChapterBadge = false,
  showProgressBar = false,
  globalStyle,
  colorPalette,
  transitions,
  animationStyles,
  scenes = defaultFreeformProps.scenes,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const palette = colorPalette && colorPalette.length > 0 ? colorPalette : PALETTE_FALLBACK;

  const totalScenes = Math.max(1, scenes.length);
  const ratios = scenes.map((s) => s.durationRatio || 1);
  const sumRatios = ratios.reduce((a, b) => a + b, 0);

  const sceneWindows = [];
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

  const currentWindow = sceneWindows[activeIndex] || sceneWindows[0];
  const activeScene = scenes[activeIndex] || scenes[0];
  const sceneLocalFrame = frame - currentWindow.start;

  const accentIndex = activeIndex % palette.length;
  const sceneAccent = palette[accentIndex] || globalStyle?.primaryColor || '#38bdf8';
  const glowColor = activeScene.decorations?.glowColor || sceneAccent;
  const gridOpacity = activeScene.decorations?.gridOpacity ?? 0.55;

  // Cinematic Camera Movement: Continuous subtle push-in eliminate static slide feel
  const cameraScale = 1.0 + (sceneLocalFrame / currentWindow.duration) * 0.05;

  // Scene entrance & exit transitions
  const enterProgress = interpolate(sceneLocalFrame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitProgress = interpolate(
    sceneLocalFrame,
    [currentWindow.duration - 8, currentWindow.duration],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const sceneOpacity = Math.min(enterProgress, exitProgress);

  const progressTotal = interpolate(frame, [0, durationInFrames - 1], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#06070a',
        backgroundImage: activeScene.background?.css || 'radial-gradient(circle at 50% 50%, #0d1322 0%, #050608 100%)',
        color: '#f8fafc',
        fontFamily:
          globalStyle?.fontFamily ||
          'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Background Grid Pattern */}
      {gridOpacity > 0 && (
        <AbsoluteFill
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
            backgroundSize: '80px 80px',
            opacity: gridOpacity,
          }}
        />
      )}

      {/* Floating Ambient Particles */}
      <ParticleField
        frame={frame}
        fps={fps}
        color={sceneAccent}
        type={activeScene.background?.particleType || 'circles'}
      />

      {/* Ambient Pulsing Chromatic Light Orbs */}
      <div
        style={{
          position: 'absolute',
          width: 850,
          height: 850,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${glowColor}33 0%, transparent 70%)`,
          top: -200 + Math.sin(frame / 35) * 45,
          right: -150 + Math.cos(frame / 45) * 55,
          filter: 'blur(55px)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 650,
          height: 650,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${sceneAccent}25 0%, transparent 70%)`,
          bottom: -150 + Math.cos(frame / 40) * 40,
          left: -120 + Math.sin(frame / 30) * 40,
          filter: 'blur(50px)',
          pointerEvents: 'none',
        }}
      />

      {/* Active Scene Elements with Dynamic AI Layout */}
      <AbsoluteFill
        style={{
          opacity: sceneOpacity,
          transform: `scale(${cameraScale})`,
          display: 'flex',
          flexDirection: activeScene.layout === 'split-stage' ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: activeScene.containerStyle?.padding || (activeScene.layout === 'split-stage' ? '60px 80px' : '50px 80px'),
          gap: activeScene.layout === 'split-stage' ? 48 : 24,
          ...activeScene.containerStyle,
        }}
      >
        {activeScene.elements.map((el, idx) => (
          <React.Fragment key={idx}>
            {renderElement(el, sceneLocalFrame, fps, sceneAccent)}
          </React.Fragment>
        ))}
      </AbsoluteFill>

      {/* Immersive Dynamic Kinetic Subtitles (Word-by-word streaming across time, NO static black box!) */}
      {subtitles && (
        <DynamicKineticSubtitles
          text={subtitles}
          frame={frame}
          durationInFrames={durationInFrames}
          accentColor={sceneAccent}
        />
      )}

      {/* Optional In-Canvas Audio fallback */}
      {audioFile && <Audio src={staticFile(audioFile)} volume={audioVolume} />}
    </AbsoluteFill>
  );
};
