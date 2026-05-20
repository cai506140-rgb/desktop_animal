import poseFront from '../../assets/coco-pet/pose-front.png';
import poseLoaf from '../../assets/coco-pet/pose-loaf.png';
import poseBelly from '../../assets/coco-pet/pose-belly.png';
import poseSide from '../../assets/coco-pet/pose-side.png';
import poseCrouch from '../../assets/coco-pet/pose-crouch.png';
import idleVideo from '../../assets/coco-pet/motion/idle.webm';
import hoverVideo from '../../assets/coco-pet/motion/hover.webm';
import petVideo from '../../assets/coco-pet/motion/pet.webm';
import happyVideo from '../../assets/coco-pet/motion/happy.webm';
import jumpVideo from '../../assets/coco-pet/motion/jump.webm';
import stretchVideo from '../../assets/coco-pet/motion/stretch.webm';
import sleepyVideo from '../../assets/coco-pet/motion/sleepy.webm';
import draggingVideo from '../../assets/coco-pet/motion/dragging.webm';
import dropVideo from '../../assets/coco-pet/motion/drop.webm';
import rollVideo from '../../assets/coco-pet/motion/roll.webm';
import focusVideo from '../../assets/coco-pet/motion/focus.webm';
import playVideo from '../../assets/coco-pet/motion/play.webm';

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

export interface CocoLayer {
  id: string;
  src: string;
  visible: 'always' | CocoAction[];
}

export interface CocoMotionAsset {
  state: CocoAction;
  video: string;
  fallback: string;
  loop: boolean;
}

export const cocoActions: CocoAction[] = [
  'idle',
  'hover',
  'pet',
  'happy',
  'jump',
  'stretch',
  'sleepy',
  'dragging',
  'drop',
  'roll',
  'focus',
  'play',
];

export const cocoMotionAssets: Record<CocoAction, CocoMotionAsset> = {
  idle: { state: 'idle', video: idleVideo, fallback: poseFront, loop: true },
  hover: { state: 'hover', video: hoverVideo, fallback: poseFront, loop: false },
  pet: { state: 'pet', video: petVideo, fallback: poseFront, loop: false },
  happy: { state: 'happy', video: happyVideo, fallback: poseFront, loop: false },
  jump: { state: 'jump', video: jumpVideo, fallback: poseCrouch, loop: false },
  stretch: { state: 'stretch', video: stretchVideo, fallback: poseSide, loop: false },
  sleepy: { state: 'sleepy', video: sleepyVideo, fallback: poseLoaf, loop: false },
  dragging: { state: 'dragging', video: draggingVideo, fallback: poseFront, loop: true },
  drop: { state: 'drop', video: dropVideo, fallback: poseFront, loop: false },
  roll: { state: 'roll', video: rollVideo, fallback: poseBelly, loop: false },
  focus: { state: 'focus', video: focusVideo, fallback: poseFront, loop: false },
  play: { state: 'play', video: playVideo, fallback: poseCrouch, loop: false },
};
