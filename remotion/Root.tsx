import React from 'react';
import { Composition } from 'remotion';
import { CocoMotion, COCO_ACTION_SPECS } from './src/CocoMotion';

export const CocoMotionRoot = () => {
  return (
    <>
      {COCO_ACTION_SPECS.map((spec) => (
        <Composition
          key={spec.id}
          id={spec.compositionId}
          component={CocoMotion}
          durationInFrames={spec.durationInFrames}
          fps={30}
          width={280}
          height={280}
          defaultProps={{ action: spec.id }}
          defaultCodec="vp9"
          defaultVideoImageFormat="png"
          defaultPixelFormat="yuva420p"
        />
      ))}
    </>
  );
};
