import poseFront from '../../assets/coco-pet/pose-front.png';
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
  | 'drop'
  | 'roll'
  | 'focus'
  | 'play';

export interface CocoLayer {
  id: string;
  src: string;
  visible: 'always' | CocoAction[];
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

export const cocoLayers: CocoLayer[] = [
  { id: 'pose-front', src: poseFront, visible: 'always' },
  { id: 'heart', src: heart, visible: ['happy', 'pet'] },
  { id: 'motion-lines', src: motionLines, visible: ['jump', 'dragging', 'drop', 'play'] },
  { id: 'zzz', src: zzz, visible: ['sleepy'] },
];
