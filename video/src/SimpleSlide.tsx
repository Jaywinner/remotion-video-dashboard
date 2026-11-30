import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Audio } from 'remotion';

export interface SimpleSlideProps {
  title: string;
  bullets: string[];
  durationSeconds?: number;
  audioUrl?: string;
}

export const SimpleSlide: React.FC<SimpleSlideProps> = ({
  title = 'My Quick Slide',
  bullets = ['Bullet 1', 'Bullet 2', 'Bullet 3'],
  durationSeconds = 12,
  audioUrl,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, fps], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [durationInFrames - fps, durationInFrames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const opacity = Math.min(fadeIn, fadeOut);

  return (
    <AbsoluteFill style={{ backgroundColor: '#111', color: '#fff', fontFamily: 'Inter, sans-serif', justifyContent: 'center', alignItems: 'center', flexDirection: 'column', opacity }}>
      <h1 style={{ fontSize: 80, marginBottom: 40 }}>{title}</h1>
      <ul style={{ fontSize: 40, lineHeight: 1.4, listStyle: 'none', padding: 0 }}>
        {bullets.map((b, i) => (
          <li key={i}>• {b}</li>
        ))}
      </ul>
      {audioUrl && <Audio src={audioUrl} volume={0.8} />}
    </AbsoluteFill>
  );
};
