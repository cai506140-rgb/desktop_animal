import React, { CSSProperties } from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export type CocoAction =
  | 'idle'
  | 'hover'
  | 'pet'
  | 'happy'
  | 'jump'
  | 'stretch'
  | 'sleepy'
  | 'dragging'
  | 'drop'
  | 'roll'
  | 'focus'
  | 'play';

export type CocoActionSpec = {
  id: CocoAction;
  compositionId: string;
  durationInFrames: number;
};

export const COCO_ACTION_SPECS: CocoActionSpec[] = [
  { id: 'idle', compositionId: 'CocoIdle', durationInFrames: 123 },
  { id: 'hover', compositionId: 'CocoHover', durationInFrames: 21 },
  { id: 'pet', compositionId: 'CocoPet', durationInFrames: 27 },
  { id: 'happy', compositionId: 'CocoHappy', durationInFrames: 39 },
  { id: 'jump', compositionId: 'CocoJump', durationInFrames: 21 },
  { id: 'stretch', compositionId: 'CocoStretch', durationInFrames: 45 },
  { id: 'sleepy', compositionId: 'CocoSleepy', durationInFrames: 96 },
  { id: 'dragging', compositionId: 'CocoDragging', durationInFrames: 36 },
  { id: 'drop', compositionId: 'CocoDrop', durationInFrames: 20 },
  { id: 'roll', compositionId: 'CocoRoll', durationInFrames: 48 },
  { id: 'focus', compositionId: 'CocoFocus', durationInFrames: 54 },
  { id: 'play', compositionId: 'CocoPlay', durationInFrames: 42 },
];

export type CocoMotionProps = {
  action: CocoAction;
};

type Pose = 'front' | 'loaf' | 'belly' | 'side' | 'back' | 'crouch';

type Transform = {
  x?: number;
  y?: number;
  scaleX?: number;
  scaleY?: number;
  rotate?: number;
  opacity?: number;
};

const poseFiles: Record<Pose, string> = {
  front: 'pose-front.png',
  loaf: 'pose-loaf.png',
  belly: 'pose-belly.png',
  side: 'pose-side.png',
  back: 'pose-back.png',
  crouch: 'pose-crouch.png',
};

const clamp = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const bounce = Easing.bezier(0.18, 0.9, 0.25, 1.2);

const key = (
  frame: number,
  input: number[],
  output: number[],
  easing: ((input: number) => number) | undefined = ease,
) => interpolate(frame, input, output, { ...clamp, easing });

const cycle = (frame: number, duration: number) => frame % duration;

const poseStyle = (t: Transform = {}): CSSProperties => ({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  opacity: t.opacity ?? 1,
  transformOrigin: '50% 78%',
  transform: `translate(${t.x ?? 0}px, ${t.y ?? 0}px) rotate(${t.rotate ?? 0}deg) scale(${t.scaleX ?? 1}, ${t.scaleY ?? 1})`,
  filter: 'drop-shadow(0 2px 2px rgba(66, 45, 31, 0.08))',
});

const effectStyle = (t: Transform = {}): CSSProperties => ({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  opacity: t.opacity ?? 1,
  transformOrigin: '50% 50%',
  transform: `translate(${t.x ?? 0}px, ${t.y ?? 0}px) rotate(${t.rotate ?? 0}deg) scale(${t.scaleX ?? 1}, ${t.scaleY ?? t.scaleX ?? 1})`,
});

const PoseImg = ({ pose, style }: { pose: Pose; style?: CSSProperties }) => (
  <Img src={staticFile(poseFiles[pose])} style={{ ...poseStyle(), ...style }} />
);

const EffectImg = ({ file, style }: { file: string; style?: CSSProperties }) => (
  <Img src={staticFile(file)} style={{ ...effectStyle(), ...style }} />
);

const poseFade = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, start + 3, end - 3, end], [0, 1, 1, 0], clamp);

export const CocoMotion = ({ action }: CocoMotionProps) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  if (action === 'idle') {
    const f = cycle(frame, durationInFrames);
    const y = key(f, [0, 62, 122], [0, 3, 0], Easing.inOut(Easing.sin));
    const scaleX = key(f, [0, 62, 122], [1, 1.018, 1], Easing.inOut(Easing.sin));
    const scaleY = key(f, [0, 62, 122], [1, 0.99, 1], Easing.inOut(Easing.sin));
    return <PoseImg pose="front" style={poseStyle({ y, scaleX, scaleY })} />;
  }

  if (action === 'hover') {
    return (
      <PoseImg
        pose="front"
        style={poseStyle({
          y: key(frame, [0, 7, 14, 20], [0, -9, -4, 0]),
          scaleX: key(frame, [0, 7, 20], [1, 1.035, 1]),
          scaleY: key(frame, [0, 7, 20], [1, 1.035, 1]),
          rotate: key(frame, [0, 7, 14, 20], [0, -2, 1.3, 0]),
        })}
      />
    );
  }

  if (action === 'pet') {
    const heartOpacity = interpolate(frame, [0, 8, 26], [0, 1, 0], clamp);
    return (
      <>
        <PoseImg
          pose="front"
          style={poseStyle({
            y: key(frame, [0, 6, 13, 20, 26], [0, 8, -5, 3, 0], bounce),
            scaleX: key(frame, [0, 6, 13, 20, 26], [1, 1.08, 0.98, 1.04, 1], bounce),
            scaleY: key(frame, [0, 6, 13, 20, 26], [1, 0.92, 1.04, 0.97, 1], bounce),
            rotate: key(frame, [0, 13, 20, 26], [0, -1, 1, 0], bounce),
          })}
        />
        <EffectImg
          file="heart.png"
          style={effectStyle({
            y: key(frame, [0, 26], [6, -18]),
            scaleX: key(frame, [0, 26], [0.65, 1]),
            opacity: heartOpacity,
          })}
        />
      </>
    );
  }

  if (action === 'happy') {
    return (
      <>
        <PoseImg
          pose="front"
          style={poseStyle({
            y: key(frame, [0, 8, 16, 26, 38], [0, -16, -5, -12, 0], bounce),
            scaleX: key(frame, [0, 8, 16, 26, 38], [1, 1.08, 0.97, 1.05, 1], bounce),
            scaleY: key(frame, [0, 8, 16, 26, 38], [1, 0.96, 1.05, 0.98, 1], bounce),
            rotate: key(frame, [0, 8, 16, 26, 38], [0, -3, 3, -1, 0], bounce),
          })}
        />
        <EffectImg
          file="heart.png"
          style={effectStyle({
            y: key(frame, [0, 38], [8, -30]),
            scaleX: key(frame, [0, 38], [0.6, 1.16]),
            opacity: interpolate(frame, [0, 7, 38], [0, 1, 0], clamp),
          })}
        />
      </>
    );
  }

  if (action === 'jump') {
    const frontOpacity = interpolate(frame, [0, 6, 8, 20], [0, 0, 1, 1], clamp);
    return (
      <>
        <PoseImg
          pose="crouch"
          style={poseStyle({
            y: key(frame, [0, 4, 8], [0, 4, -12], bounce),
            scaleX: key(frame, [0, 4, 8], [1, 1.12, 0.96], bounce),
            scaleY: key(frame, [0, 4, 8], [1, 0.84, 1.08], bounce),
            opacity: 1 - frontOpacity,
          })}
        />
        <PoseImg
          pose="front"
          style={poseStyle({
            y: key(frame, [0, 10, 16, 19, 20], [0, -46, -8, 3, 0], bounce),
            scaleX: key(frame, [0, 10, 19, 20], [1, 0.96, 1.1, 1], bounce),
            scaleY: key(frame, [0, 10, 19, 20], [1, 1.08, 0.9, 1], bounce),
            opacity: frontOpacity,
          })}
        />
        <EffectImg
          file="motion-lines.png"
          style={effectStyle({
            y: key(frame, [0, 20], [5, -16]),
            scaleX: key(frame, [0, 20], [0.85, 1.05]),
            opacity: interpolate(frame, [0, 5, 15, 20], [0, 0.9, 0.9, 0], clamp),
          })}
        />
      </>
    );
  }

  if (action === 'stretch') {
    const sideOpacity = poseFade(frame, 0, 44);
    return (
      <>
        <PoseImg pose="front" style={poseStyle({ opacity: 1 - sideOpacity * 0.85 })} />
        <PoseImg
          pose="side"
          style={poseStyle({
            y: key(frame, [0, 10, 22, 35, 44], [2, 7, -4, 2, 0], bounce),
            x: key(frame, [0, 22, 44], [0, -4, 0], bounce),
            scaleX: key(frame, [0, 10, 22, 35, 44], [1, 1.18, 0.9, 1.08, 1], bounce),
            scaleY: key(frame, [0, 10, 22, 35, 44], [1, 0.82, 1.14, 0.94, 1], bounce),
            rotate: key(frame, [0, 10, 22, 35, 44], [0, -2, 2, -1, 0], bounce),
            opacity: sideOpacity,
          })}
        />
      </>
    );
  }

  if (action === 'sleepy') {
    return (
      <>
        <PoseImg
          pose="loaf"
          style={poseStyle({
            y: key(frame, [0, 27, 60, 82, 95], [0, 7, 8, 4, 0], Easing.inOut(Easing.sin)),
            scaleX: key(frame, [0, 27, 60, 95], [1, 0.96, 0.95, 1], Easing.inOut(Easing.sin)),
            scaleY: key(frame, [0, 27, 60, 95], [1, 0.94, 0.93, 1], Easing.inOut(Easing.sin)),
            rotate: key(frame, [0, 27, 60, 82, 95], [0, -5, 4, -1, 0], Easing.inOut(Easing.sin)),
          })}
        />
        <EffectImg
          file="zzz.png"
          style={effectStyle({
            y: key(frame, [0, 95], [12, -24]),
            scaleX: key(frame, [0, 95], [0.8, 1.06]),
            opacity: interpolate(frame, [0, 24, 62, 95], [0, 1, 1, 0], clamp),
          })}
        />
      </>
    );
  }

  if (action === 'dragging') {
    const f = cycle(frame, 36);
    return (
      <PoseImg
        pose="front"
        style={poseStyle({
          rotate: key(f, [0, 9, 18, 27, 35], [-4, 1, 4, -1, -4], Easing.inOut(Easing.sin)),
          scaleX: key(f, [0, 9, 18, 27, 35], [1.03, 0.98, 0.97, 1.02, 1.03], Easing.inOut(Easing.sin)),
          scaleY: key(f, [0, 9, 18, 27, 35], [0.97, 1.02, 1.03, 0.98, 0.97], Easing.inOut(Easing.sin)),
        })}
      />
    );
  }

  if (action === 'drop') {
    return (
      <PoseImg
        pose="front"
        style={poseStyle({
          y: key(frame, [0, 8, 14, 19], [-22, 9, -4, 0], bounce),
          scaleX: key(frame, [0, 8, 14, 19], [0.94, 1.12, 0.98, 1], bounce),
          scaleY: key(frame, [0, 8, 14, 19], [1.08, 0.87, 1.04, 1], bounce),
        })}
      />
    );
  }

  if (action === 'roll') {
    const bellyOpacity = poseFade(frame, 4, 44);
    return (
      <>
        <PoseImg pose="front" style={poseStyle({ opacity: 1 - bellyOpacity })} />
        <PoseImg
          pose="belly"
          style={poseStyle({
            y: key(frame, [0, 10, 22, 34, 47], [0, 8, 12, 6, 0], bounce),
            rotate: key(frame, [0, 10, 22, 34, 47], [0, -18, -72, -18, 0], bounce),
            scaleX: key(frame, [0, 10, 22, 34, 47], [1, 1.04, 0.96, 1.04, 1], bounce),
            scaleY: key(frame, [0, 10, 22, 34, 47], [1, 0.96, 1.04, 0.96, 1], bounce),
            opacity: bellyOpacity,
          })}
        />
      </>
    );
  }

  if (action === 'focus') {
    return (
      <PoseImg
        pose="front"
        style={poseStyle({
          y: key(frame, [0, 12, 26, 41, 53], [0, -4, -6, -3, 0], Easing.inOut(Easing.sin)),
          scaleX: key(frame, [0, 12, 26, 41, 53], [1, 1.04, 1.06, 1.035, 1], Easing.inOut(Easing.sin)),
          scaleY: key(frame, [0, 12, 26, 41, 53], [1, 1.04, 1.06, 1.035, 1], Easing.inOut(Easing.sin)),
          rotate: key(frame, [0, 12, 26, 53], [0, -1, 1, 0], Easing.inOut(Easing.sin)),
        })}
      />
    );
  }

  return (
    <>
      <PoseImg
        pose="crouch"
        style={poseStyle({
          y: key(frame, [0, 8, 20, 31, 41], [0, 5, -30, 4, 0], bounce),
          x: key(frame, [0, 8, 20, 31, 41], [0, -4, 15, 2, 0], bounce),
          rotate: key(frame, [0, 8, 20, 31, 41], [0, -4, 7, -3, 0], bounce),
          scaleX: key(frame, [0, 8, 20, 31, 41], [1, 1.12, 0.96, 1.1, 1], bounce),
          scaleY: key(frame, [0, 8, 20, 31, 41], [1, 0.86, 1.06, 0.9, 1], bounce),
        })}
      />
      <EffectImg
        file="motion-lines.png"
        style={effectStyle({
          y: key(frame, [0, 41], [5, -18]),
          x: key(frame, [0, 41], [-4, 12]),
          rotate: key(frame, [0, 41], [-8, 8]),
          scaleX: key(frame, [0, 41], [0.8, 1.08]),
          opacity: interpolate(frame, [0, 7, 29, 41], [0, 0.9, 0.75, 0], clamp),
        })}
      />
    </>
  );
};

export const CocoMotionCanvas = ({ children }: { children: React.ReactNode }) => (
  <AbsoluteFill style={{ backgroundColor: 'transparent' }}>{children}</AbsoluteFill>
);
