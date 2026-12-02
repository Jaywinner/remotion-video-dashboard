import React from 'react';
import { Composition } from 'remotion';
import {
  FreeformVideoCanvas,
  FreeformVideoProps,
  defaultFreeformProps,
} from './FreeformVideoCanvas';
import { DevJourneyPost, DevJourneyProps } from './DevJourneyPost';
import { SimpleSlide, SimpleSlideProps } from './SimpleSlide';
import { DynamicStoryPost, defaultDynamicProps } from './DynamicStoryPost';

const FPS = 30;

const defaultProps: DevJourneyProps = {
  headline: 'Building an Agentic Video Pipeline with Remotion',
  subtext: 'Turning raw developer voice dumps into polished 16:9 motion graphics automatically.',
  codeSnippet: `const video = await renderDevJourneyVideo({\n  headline: script.headline,\n  mood: 'winning',\n  durationSeconds: 15,\n});`,
  mood: 'winning',
  bgColor: '#0a0a0a',
  bullets: [
    'Capture raw voice or text notes in Life of Jay',
    'Gemini structures the narrative, bullets, and code snippet',
    'Remotion renders a 16:9 MP4 ready for YouTube or social',
  ],
  keyInsight: 'Automate the editing grind so you can stay focused on shipping.',
  cta: 'Follow the Life of Jay build log.',
  projectName: 'Life of Jay',
  durationSeconds: 15,
};

const simpleDefaultProps: SimpleSlideProps = {
  title: 'Quick Overview',
  bullets: ['Point one', 'Point two', 'Point three'],
  durationSeconds: 12,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* 1. Fully Unconstrained Freeform Video Canvas - Any layout, any visual element */}
      <Composition
        id="FreeformCanvas"
        component={FreeformVideoCanvas}
        durationInFrames={15 * FPS}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={defaultFreeformProps}
        calculateMetadata={({ props }) => {
          const seconds = Math.max(4, Math.min(1800, Number(props.durationSeconds) || 15));
          const isPortrait = props.aspectRatio === '9:16';
          return {
            durationInFrames: Math.round(seconds * FPS),
            width: isPortrait ? 1080 : 1920,
            height: isPortrait ? 1920 : 1080,
          };
        }}
      />

      {/* 2. Structured Multi-Scene Dynamic Story */}
      <Composition
        id="DynamicStory"
        component={DynamicStoryPost}
        durationInFrames={16 * FPS}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={defaultDynamicProps}
        calculateMetadata={({ props }) => {
          const seconds = Math.max(5, Math.min(120, Number(props.durationSeconds) || 16));
          return { durationInFrames: Math.round(seconds * FPS) };
        }}
      />

      {/* 3. Dev Journey Theme */}
      <Composition
        id="DevJourneyPost"
        component={DevJourneyPost}
        durationInFrames={15 * FPS}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={defaultProps}
        calculateMetadata={({ props }) => {
          const seconds = Math.max(5, Math.min(120, Number(props.durationSeconds) || 15));
          return { durationInFrames: Math.round(seconds * FPS) };
        }}
      />

      {/* 4. Simple Clean Slide */}
      <Composition
        id="SimpleSlide"
        component={SimpleSlide}
        durationInFrames={12 * FPS}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={simpleDefaultProps}
        calculateMetadata={({ props }) => {
          const seconds = Math.max(5, Math.min(120, Number(props.durationSeconds) || 12));
          return { durationInFrames: Math.round(seconds * FPS) };
        }}
      />
    </>
  );
};
