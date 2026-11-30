import React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export type Mood = 'grinding' | 'winning' | 'learning' | 'real-talk';

export interface DevJourneyProps {
  headline: string;
  subtext: string;
  codeSnippet?: string | null;
  mood?: Mood;
  bgColor?: string;
  bullets?: string[];
  keyInsight?: string;
  cta?: string;
  projectName?: string;
  durationSeconds?: number;
}

const MOOD_THEME: Record<Mood, { accent: string; glow: string; label: string }> = {
  grinding: {
    accent: '#f97316',
    glow: 'rgba(249, 115, 22, 0.28)',
    label: 'GRINDING',
  },
  winning: {
    accent: '#10b981',
    glow: 'rgba(16, 185, 129, 0.28)',
    label: 'SHIPPED',
  },
  learning: {
    accent: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.28)',
    label: 'LEARNING',
  },
  'real-talk': {
    accent: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.28)',
    label: 'REAL TALK',
  },
};

function computeSceneWindow(
  index: number,
  totalScenes: number,
  totalFrames: number
): { start: number; end: number } {
  const slice = Math.floor(totalFrames / totalScenes);
  const start = index * slice;
  const end = index === totalScenes - 1 ? totalFrames : (index + 1) * slice;
  return { start, end };
}

function sceneOpacity(frame: number, start: number, end: number, fadeFrames = 12): number {
  if (frame < start || frame > end) return 0;
  const fadeIn = interpolate(frame, [start, start + fadeFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(frame, [end - fadeFrames, end], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return Math.min(fadeIn, fadeOut);
}

export const DevJourneyPost: React.FC<DevJourneyProps> = ({
  headline,
  subtext,
  codeSnippet = null,
  mood = 'grinding',
  bgColor = '#0a0a0a',
  bullets = [],
  keyInsight,
  cta = 'Follow the build journey.',
  projectName = 'Life of Jay',
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const theme = MOOD_THEME[mood] ?? MOOD_THEME.grinding;
  const hasInsights = Boolean((bullets && bullets.length > 0) || keyInsight);
  const hasCode = Boolean(codeSnippet && codeSnippet.trim().length > 0);

  const scenes: Array<'intro' | 'insights' | 'code' | 'outro'> = ['intro'];
  if (hasInsights) scenes.push('insights');
  if (hasCode) scenes.push('code');
  scenes.push('outro');

  const windows = scenes.map((_, idx) =>
    computeSceneWindow(idx, scenes.length, durationInFrames)
  );

  const progress = interpolate(frame, [0, durationInFrames - 1], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const driftX = Math.sin(frame / 45) * 40;
  const driftY = Math.cos(frame / 55) * 30;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: bgColor,
        color: '#f8fafc',
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* Ambient mood glow */}
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.glow} 0%, transparent 65%)`,
          top: -260 + driftY,
          right: -180 + driftX,
          filter: 'blur(30px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 700,
          height: 700,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.glow} 0%, transparent 70%)`,
          bottom: -260 - driftY,
          left: -160 - driftX,
          filter: 'blur(40px)',
          opacity: 0.7,
        }}
      />

      {/* Top Bar */}
      <div
        style={{
          position: 'absolute',
          top: 56,
          left: 88,
          right: 88,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 20px',
              borderRadius: 999,
              backgroundColor: 'rgba(255,255,255,0.06)',
              border: `1px solid ${theme.accent}`,
              color: theme.accent,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.12em',
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                backgroundColor: theme.accent,
              }}
            />
            {theme.label}
          </span>
          <span
            style={{
              fontSize: 22,
              color: 'rgba(248, 250, 252, 0.65)',
              fontWeight: 500,
            }}
          >
            {projectName}
          </span>
        </div>

        <span
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontSize: 20,
            color: 'rgba(248, 250, 252, 0.45)',
            letterSpacing: '0.08em',
          }}
        >
          DEV LOG // {String(Math.floor(frame / fps)).padStart(2, '0')}s
        </span>
      </div>

      {/* Scene 1: Intro */}
      {(() => {
        const idx = scenes.indexOf('intro');
        const { start, end } = windows[idx];
        const opacity = sceneOpacity(frame, start, end);
        const enter = spring({ frame: frame - start, fps, config: { damping: 16, stiffness: 120 } });
        const translateY = interpolate(enter, [0, 1], [48, 0]);

        return (
          <AbsoluteFill
            style={{
              opacity,
              transform: `translateY(${translateY}px)`,
              justifyContent: 'center',
              padding: '0 110px',
            }}
          >
            <div style={{ maxWidth: 1520 }}>
              <h1
                style={{
                  fontSize: headline.length > 60 ? 78 : 96,
                  lineHeight: 1.06,
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  margin: 0,
                  marginBottom: 32,
                  color: '#ffffff',
                }}
              >
                {headline}
              </h1>
              {subtext && (
                <p
                  style={{
                    fontSize: 38,
                    lineHeight: 1.4,
                    color: 'rgba(248, 250, 252, 0.78)',
                    margin: 0,
                    maxWidth: 1280,
                    fontWeight: 400,
                  }}
                >
                  {subtext}
                </p>
              )}
            </div>
            {/* Background Soundtrack */}
      <Audio src={staticFile('audio/ambient-beat.wav')} volume={0.65} />
    </AbsoluteFill>
        );
      })()}

      {/* Scene 2: Insights / Bullets */}
      {hasInsights &&
        (() => {
          const idx = scenes.indexOf('insights');
          const { start, end } = windows[idx];
          const opacity = sceneOpacity(frame, start, end);

          return (
            <AbsoluteFill
              style={{
                opacity,
                justifyContent: 'center',
                padding: '0 110px',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 1560 }}>
                {keyInsight && (
                  <div
                    style={{
                      padding: '28px 36px',
                      borderRadius: 20,
                      backgroundColor: 'rgba(255,255,255,0.05)',
                      borderLeft: `6px solid ${theme.accent}`,
                      fontSize: 36,
                      fontWeight: 600,
                      lineHeight: 1.35,
                      color: '#ffffff',
                    }}
                  >
                    {keyInsight}
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  {(bullets || []).slice(0, 4).map((bullet, bIdx) => {
                    const itemSpring = spring({
                      frame: Math.max(0, frame - start - bIdx * 10),
                      fps,
                      config: { damping: 16, stiffness: 130 },
                    });
                    const slideX = interpolate(itemSpring, [0, 1], [-40, 0]);
                    return (
                      <div
                        key={bIdx}
                        style={{
                          opacity: itemSpring,
                          transform: `translateX(${slideX}px)`,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 24,
                          padding: '22px 30px',
                          borderRadius: 16,
                          backgroundColor: 'rgba(255,255,255,0.04)',
                          border: '1px solid rgba(255,255,255,0.08)',
                        }}
                      >
                        <span
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 12,
                            backgroundColor: theme.glow,
                            border: `1px solid ${theme.accent}`,
                            color: theme.accent,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 22,
                            fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          {bIdx + 1}
                        </span>
                        <span style={{ fontSize: 32, lineHeight: 1.35, color: '#e2e8f0' }}>
                          {bullet}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              {/* Background Soundtrack */}
      <Audio src={staticFile('audio/ambient-beat.wav')} volume={0.65} />
    </AbsoluteFill>
          );
        })()}

      {/* Scene 3: Code Snippet */}
      {hasCode &&
        (() => {
          const idx = scenes.indexOf('code');
          const { start, end } = windows[idx];
          const opacity = sceneOpacity(frame, start, end);
          const cardScale = spring({
            frame: frame - start,
            fps,
            config: { damping: 16, stiffness: 120 },
          });
          const lines = (codeSnippet || '').split('\n').slice(0, 14);

          return (
            <AbsoluteFill
              style={{
                opacity,
                justifyContent: 'center',
                alignItems: 'center',
                padding: '0 110px',
              }}
            >
              <div
                style={{
                  width: '100%',
                  maxWidth: 1500,
                  transform: `scale(${interpolate(cardScale, [0, 1], [0.94, 1])})`,
                  borderRadius: 24,
                  backgroundColor: '#111318',
                  border: '1px solid rgba(255,255,255,0.12)',
                  boxShadow: '0 32px 90px rgba(0,0,0,0.6)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '18px 26px',
                    backgroundColor: 'rgba(255,255,255,0.04)',
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  <span style={{ width: 14, height: 14, borderRadius: '50%', backgroundColor: '#ef4444' }} />
                  <span style={{ width: 14, height: 14, borderRadius: '50%', backgroundColor: '#eab308' }} />
                  <span style={{ width: 14, height: 14, borderRadius: '50%', backgroundColor: '#22c55e' }} />
                  <span
                    style={{
                      marginLeft: 14,
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      fontSize: 20,
                      color: 'rgba(255,255,255,0.5)',
                    }}
                  >
                    snippet.ts
                  </span>
                </div>
                <pre
                  style={{
                    margin: 0,
                    padding: '34px 40px',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    fontSize: 28,
                    lineHeight: 1.55,
                    color: '#e2e8f0',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {lines.map((line, lIdx) => {
                    const lineOpacity = interpolate(
                      frame,
                      [start + lIdx * 4, start + lIdx * 4 + 8],
                      [0, 1],
                      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
                    );
                    return (
                      <div key={lIdx} style={{ opacity: lineOpacity }}>
                        <span style={{ color: 'rgba(255,255,255,0.28)', marginRight: 24 }}>
                          {String(lIdx + 1).padStart(2, ' ')}
                        </span>
                        {line}
                      </div>
                    );
                  })}
                </pre>
              </div>
              {/* Background Soundtrack */}
      <Audio src={staticFile('audio/ambient-beat.wav')} volume={0.65} />
    </AbsoluteFill>
          );
        })()}

      {/* Scene 4: Outro */}
      {(() => {
        const idx = scenes.indexOf('outro');
        const { start, end } = windows[idx];
        const opacity = sceneOpacity(frame, start, end);
        const pop = spring({ frame: frame - start, fps, config: { damping: 14, stiffness: 120 } });

        return (
          <AbsoluteFill
            style={{
              opacity,
              justifyContent: 'center',
              alignItems: 'center',
              padding: '0 120px',
              textAlign: 'center',
            }}
          >
            <div style={{ transform: `scale(${interpolate(pop, [0, 1], [0.92, 1])})` }}>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  letterSpacing: '0.18em',
                  color: theme.accent,
                  marginBottom: 24,
                  textTransform: 'uppercase',
                }}
              >
                {projectName}
              </div>
              <h2
                style={{
                  fontSize: 72,
                  fontWeight: 800,
                  lineHeight: 1.15,
                  letterSpacing: '-0.025em',
                  margin: 0,
                  maxWidth: 1300,
                  color: '#ffffff',
                }}
              >
                {cta}
              </h2>
            </div>
          </AbsoluteFill>
        );
      })()}

      {/* Bottom Progress Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 8,
          backgroundColor: 'rgba(255,255,255,0.08)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progress}%`,
            backgroundColor: theme.accent,
          }}
        />
      </div>
      {/* Background Soundtrack */}
      <Audio src={staticFile('audio/ambient-beat.wav')} volume={0.65} />
    </AbsoluteFill>
  );
};
