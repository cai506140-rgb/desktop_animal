import tail from '../../assets/coco-pet/tail.png';
import body from '../../assets/coco-pet/body.png';
import bellyFluff from '../../assets/coco-pet/belly-fluff.png';
import face from '../../assets/coco-pet/face.png';
import whiskers from '../../assets/coco-pet/whiskers.png';
import paws from '../../assets/coco-pet/paws.png';
import blush from '../../assets/coco-pet/blush.png';
import eyesHappy from '../../assets/coco-pet/eyes-happy.png';
import eyesSleepy from '../../assets/coco-pet/eyes-sleepy.png';
import heart from '../../assets/coco-pet/heart.png';
import motionLines from '../../assets/coco-pet/motion-lines.png';
import zzz from '../../assets/coco-pet/zzz.png';

export type CocoAction =
  | 'idle'
  | 'hover'
  | 'pet'
  | 'happy'
  | 'jump'
  | 'stretch'
  | 'sleepy'
  | 'dragging'
  | 'drop';

export interface CocoLayer {
  id: string;
  src: string;
  visible: 'always' | CocoAction[];
}

const sources: Record<string, string> = {
  tail,
  body,
  'belly-fluff': bellyFluff,
  face,
  whiskers,
  paws,
  blush,
  'eyes-happy': eyesHappy,
  'eyes-sleepy': eyesSleepy,
  heart,
  'motion-lines': motionLines,
  zzz,
};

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
];

export const cocoLayers: CocoLayer[] = [
  { id: 'tail', src: sources.tail, visible: 'always' },
  { id: 'body', src: sources.body, visible: 'always' },
  { id: 'belly-fluff', src: sources['belly-fluff'], visible: 'always' },
  { id: 'face', src: sources.face, visible: 'always' },
  { id: 'whiskers', src: sources.whiskers, visible: 'always' },
  { id: 'paws', src: sources.paws, visible: 'always' },
  { id: 'blush', src: sources.blush, visible: ['pet', 'happy', 'drop'] },
  { id: 'eyes-happy', src: sources['eyes-happy'], visible: ['pet', 'happy'] },
  { id: 'eyes-sleepy', src: sources['eyes-sleepy'], visible: ['sleepy'] },
  { id: 'heart', src: sources.heart, visible: ['happy'] },
  { id: 'motion-lines', src: sources['motion-lines'], visible: ['jump', 'dragging', 'drop'] },
  { id: 'zzz', src: sources.zzz, visible: ['sleepy'] },
];
