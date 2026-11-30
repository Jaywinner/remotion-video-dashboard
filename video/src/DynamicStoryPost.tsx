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

export type SceneLayout =
  | 'title-hero'
  | 'split-feature'
  | 'code-spotlight'
  | 'stat-callout'
  | 'bullet-cards'
  | 'quote-insight'
  | 'minimal-center'
  | 'outro-cta';

export interface DynamicScene {
  layout: SceneLayout;
  title?: string;
  subtitle?: string;
  badge?: string;
  bullets?: string[];
  code?: string;
  statNumber?: string;
  statLabel?: string;
  highlightText?: string;
  accentColor?: string;
  bgStyle?: 'dark-mesh' | 'clean-dark' | 'neon-grid' | 'warm-sunset' | 'deep-ocean';
}

export interface DynamicStoryProps {
  theme?: {
    primaryColor: string;
    secondaryColor: string;
    fontFamily?: string;
    bgStyle?: string;
  };
  audioFile?: string;
  audioVolume?: number;
  scenes: DynamicScene[];
  durationSeconds?: number;
}

export const defaultDynamicProps: DynamicStoryProps = {
  theme: {
    primaryColor: '#38bdf8',
    secondaryColor: '#f43f5e',
    bgStyle: 'neon-grid',
  },
  audioFile: 'audio/ambient-beat.wav',
  audioVolume: 0.6,
  durationSeconds: 16,
  scenes: [
    {
      layout: 'title-hero',
      badge: 'BREAKTHROUGH',
      title: 'Architecting Future Systems',
      subtitle: 'Where agentic intelligence meets real-time visual code execution.',
      accentColor: '#38bdf8',
    },
    {
      layout: 'bullet-cards',
      badge: 'CORE PILLARS',
      title: 'Built For Extreme Velocity',
      bullets: [
        'Dynamic composition layouts rendered frame-by-frame',
        'Procedural audio tone generation matched to narrative mood',
        'Direct prompt-to-video scene generation without rigid barriers',
      ],
      accentColor: '#10b981',
    },
    {
      layout: 'stat-callout',
      badge: 'IMPACT',
      statNumber: '10x',
      statLabel: 'Faster turnaround from concept to motion graphics',
      subtitle: 'Instant turnaround with high-impact visual design.',
      accentColor: '#f59e0b',
    },
    {
      layout: 'outro-cta',
      title: 'Start Building Today',
      subtitle: 'The only limit is your imagination.',
      highlightText: 'github.com/developer',
      accentColor: '#ec4899',
    },
  ],
};

function getBackgroundCSS(bgStyle: string = 'neon-grid', primary: string = '#38bdf8') {
  switch (bgStyle) {
    case 'warm-sunset':
      return 'radial-gradient(ellipse at 80% 20%, rgba(244,63,94,0.25) 0%, transparent 60%), radial-gradient(ellipse at 20% 80%, rgba(245,158,11,0.2) 0%, #0a0a0c 70%)';
    case 'deep-ocean':
      return 'radial-gradient(ellipse at 50% 10%, rgba(14,165,233,0.3) 0%, transparent 65%), radial-gradient(circle at 10% 90%, rgba(99,102,241,0.25) 0%, #060814 75%)';
    case 'dark-mesh':
      return 'radial-gradient(circle at 75% 30%, rgba(168,85,247,0.2) 0%, transparent 50%), radial-gradient(circle at 20% 70%, rgba(59,130,246,0.2) 0%, #09090b 80%)';
    case 'clean-dark':
      return '#090a0f';
    case 'neon-grid':
    default:
      return 'radial-gradient(circle at 50% 20%, rgba(56,189,248,0.22) 0%, transparent 55%), #08090d';
  }
}

export const DynamicStoryPost: React.FC<DynamicStoryProps> = ({
  theme = defaultDynamicProps.theme!,
  audioFile,
  audioVolume = 0.6,
  scenes = defaultDynamicProps.scenes,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const totalScenes = Math.max(1, scenes.length);
  const framesPerScene = Math.floor(durationInFrames / totalScenes);
  const currentSceneIndex = Math.min(totalScenes - 1, Math.floor(frame / framesPerScene));
  const activeScene = scenes[currentSceneIndex] || scenes[0];

  const sceneStartFrame = currentSceneIndex * framesPerScene;
  const sceneEndFrame =
    currentSceneIndex === totalScenes - 1 ? durationInFrames : (currentSceneIndex + 1) * framesPerScene;
  const sceneLocalFrame = frame - sceneStartFrame;
  const sceneLength = sceneEndFrame - sceneStartFrame;

  // Scene transition spring & crossfade
  const sceneEntrance = spring({
    frame: sceneLocalFrame,
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  const fadeIn = interpolate(sceneLocalFrame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(sceneLocalFrame, [sceneLength - 8, sceneLength], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const sceneOpacity = Math.min(fadeIn, fadeOut);

  const accent = activeScene.accentColor || theme.primaryColor || '#38bdf8';
  const bgStyle = activeScene.bgStyle || theme.bgStyle || 'neon-grid';

  const progressTotal = interpolate(frame, [0, durationInFrames - 1], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#07080c',
        backgroundImage: getBackgroundCSS(bgStyle, accent),
        color: '#f8fafc',
        fontFamily:
          theme.fontFamily ||
          'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Dynamic ambient grid overlay */}
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          opacity: 0.8,
        }}
      />

      {/* Pulsing glow orb driven by local scene frame */}
      <div
        style={{
          position: 'absolute',
          width: 800,
          height: 800,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accent}33 0%, transparent 68%)`,
          top: -200 + Math.sin(frame / 35) * 40,
          right: -150 + Math.cos(frame / 45) * 50,
          filter: 'blur(45px)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Header info */}
      <div
        style={{
          position: 'absolute',
          top: 50,
          left: 90,
          right: 90,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {activeScene.badge && (
            <span
              style={{
                padding: '8px 18px',
                borderRadius: 999,
                background: 'rgba(255,255,255,0.06)',
                border: `1.5px solid ${accent}`,
                color: accent,
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
              }}
            >
              {activeScene.badge}
            </span>
          )}
        </div>
        <div
          style={{
            fontSize: 20,
            color: 'rgba(255,255,255,0.5)',
            fontWeight: 600,
            letterSpacing: '0.05em',
          }}
        >
          {String(currentSceneIndex + 1).padStart(2, '0')} / {String(totalScenes).padStart(2, '0')}
        </div>
      </div>

      {/* Active Scene Content */}
      <AbsoluteFill
        style={{
          opacity: sceneOpacity,
          transform: `scale(${0.96 + sceneEntrance * 0.04}) translateY(${(1 - sceneEntrance) * 24}px)`,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '120px 100px 90px',
        }}
      >
        {activeScene.layout === 'title-hero' && (
          <div style={{ textAlign: 'center', maxWidth: 1400 }}>
            <h1
              style={{
                fontSize: 88,
                fontWeight: 900,
                lineHeight: 1.1,
                letterSpacing: '-0.03em',
                marginBottom: 28,
                background: `linear-gradient(135deg, #ffffff 40%, ${accent} 100%)`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              {activeScene.title}
            </h1>
            {activeScene.subtitle && (
              <p
                style={{
                  fontSize: 34,
                  lineHeight: 1.45,
                  color: 'rgba(248, 250, 252, 0.75)',
                  maxWidth: 1100,
                  margin: '0 auto',
                  fontWeight: 400,
                }}
              >
                {activeScene.subtitle}
              </p>
            )}
          </div>
        )}

        {activeScene.layout === 'bullet-cards' && (
          <div style={{ width: '100%', maxWidth: 1400 }}>
            {activeScene.title && (
              <h2
                style={{
                  fontSize: 56,
                  fontWeight: 800,
                  marginBottom: 44,
                  letterSpacing: '-0.02em',
                  color: '#ffffff',
                }}
              >
                {activeScene.title}
              </h2>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {(activeScene.bullets || []).map((bullet, idx) => {
                const itemDelay = idx * 6;
                const itemSpring = spring({
                  frame: Math.max(0, sceneLocalFrame - itemDelay),
                  fps,
                  config: { damping: 14, stiffness: 120 },
                });
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '24px 34px',
                      borderRadius: 18,
                      backgroundColor: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderLeft: `5px solid ${accent}`,
                      fontSize: 30,
                      fontWeight: 500,
                      color: 'rgba(255,255,255,0.92)',
                      transform: `translateX(${(1 - itemSpring) * 35}px)`,
                      opacity: itemSpring,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 20,
                    }}
                  >
                    <span style={{ color: accent, fontSize: 32, fontWeight: 700 }}>•</span>
                    {bullet}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeScene.layout === 'stat-callout' && (
          <div style={{ textAlign: 'center', maxWidth: 1200 }}>
            {activeScene.statNumber && (
              <div
                style={{
                  fontSize: 160,
                  fontWeight: 900,
                  letterSpacing: '-0.05em',
                  lineHeight: 1,
                  color: accent,
                  textShadow: `0 0 60px ${accent}66`,
                  marginBottom: 16,
                }}
              >
                {activeScene.statNumber}
              </div>
            )}
            {activeScene.statLabel && (
              <h3
                style={{
                  fontSize: 48,
                  fontWeight: 800,
                  marginBottom: 20,
                  color: '#ffffff',
                }}
              >
                {activeScene.statLabel}
              </h3>
            )}
            {activeScene.subtitle && (
              <p
                style={{
                  fontSize: 30,
                  color: 'rgba(255,255,255,0.7)',
                  maxWidth: 900,
                  margin: '0 auto',
                }}
              >
                {activeScene.subtitle}
              </p>
            )}
          </div>
        )}

        {activeScene.layout === 'code-spotlight' && (
          <div style={{ width: '100%', maxWidth: 1400 }}>
            {activeScene.title && (
              <h2 style={{ fontSize: 50, fontWeight: 800, marginBottom: 28 }}>
                {activeScene.title}
              </h2>
            )}
            <div
              style={{
                borderRadius: 20,
                backgroundColor: 'rgba(0,0,0,0.7)',
                border: `1.5px solid ${accent}55`,
                padding: '36px 44px',
                fontFamily: 'JetBrains Mono, Menlo, monospace',
                fontSize: 28,
                lineHeight: 1.55,
                color: '#e2e8f0',
                boxShadow: `0 20px 60px rgba(0,0,0,0.6)`,
              }}
            >
              <pre style={{ margin: 0 }}>
                <code>{activeScene.code || '// Custom logic'}</code>
              </pre>
            </div>
            {activeScene.subtitle && (
              <p style={{ marginTop: 22, fontSize: 26, color: 'rgba(255,255,255,0.7)' }}>
                {activeScene.subtitle}
              </p>
            )}
          </div>
        )}

        {activeScene.layout === 'quote-insight' && (
          <div
            style={{
              maxWidth: 1250,
              padding: '60px 70px',
              borderRadius: 24,
              backgroundColor: 'rgba(255,255,255,0.035)',
              border: `2px solid ${accent}44`,
              position: 'relative',
            }}
          >
            <div
              style={{
                fontSize: 46,
                fontWeight: 700,
                lineHeight: 1.35,
                color: '#ffffff',
                fontStyle: 'italic',
                marginBottom: 24,
              }}
            >
              “{activeScene.highlightText || activeScene.title}”
            </div>
            {activeScene.subtitle && (
              <div style={{ fontSize: 28, color: accent, fontWeight: 600 }}>
                — {activeScene.subtitle}
              </div>
            )}
          </div>
        )}

        {activeScene.layout === 'outro-cta' && (
          <div style={{ textAlign: 'center', maxWidth: 1200 }}>
            <h2
              style={{
                fontSize: 78,
                fontWeight: 900,
                marginBottom: 24,
                letterSpacing: '-0.02em',
                background: `linear-gradient(135deg, #ffffff 40%, ${accent} 100%)`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              {activeScene.title || 'Ready to Build?'}
            </h2>
            {activeScene.subtitle && (
              <p
                style={{
                  fontSize: 32,
                  color: 'rgba(255,255,255,0.8)',
                  marginBottom: 36,
                }}
              >
                {activeScene.subtitle}
              </p>
            )}
            {activeScene.highlightText && (
              <span
                style={{
                  display: 'inline-block',
                  padding: '16px 36px',
                  borderRadius: 14,
                  background: accent,
                  color: '#000000',
                  fontSize: 30,
                  fontWeight: 800,
                  letterSpacing: '0.02em',
                }}
              >
                {activeScene.highlightText}
              </span>
            )}
          </div>
        )}
      </AbsoluteFill>

      {/* Bottom universal progress indicator */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 10,
          backgroundColor: 'rgba(255,255,255,0.08)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progressTotal}%`,
            backgroundColor: accent,
          }}
        />
      </div>

      {/* Dynamic Audio track if requested */}
      {audioFile && <Audio src={staticFile(audioFile)} volume={audioVolume} />}
    </AbsoluteFill>
  );
};
