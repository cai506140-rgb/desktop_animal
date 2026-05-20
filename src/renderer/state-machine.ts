import type { CocoAction } from './coco-assets';

export type AnimationState = CocoAction;

export interface AnimationDef {
  state: AnimationState;
  durationMs: number;
  cooldownMs: number;
  weight: number; // for random selection
}

export const ANIMATIONS: Record<AnimationState, AnimationDef> = {
  idle:    { state: 'idle',    durationMs: 0,     cooldownMs: 0,     weight: 0 },
  hover:   { state: 'hover',   durationMs: 700,   cooldownMs: 1200,  weight: 0 },
  pet:     { state: 'pet',     durationMs: 900,   cooldownMs: 700,   weight: 0 },
  happy:   { state: 'happy',   durationMs: 1300,  cooldownMs: 1800,  weight: 0 },
  jump:    { state: 'jump',    durationMs: 700,   cooldownMs: 8000,  weight: 3 },
  stretch: { state: 'stretch', durationMs: 1500,  cooldownMs: 15000, weight: 2 },
  sleepy:  { state: 'sleepy',  durationMs: 3200,  cooldownMs: 10000, weight: 1 },
  dragging:{ state: 'dragging',durationMs: 0,     cooldownMs: 0,     weight: 0 },
  drop:    { state: 'drop',    durationMs: 650,   cooldownMs: 600,   weight: 0 },
  roll:    { state: 'roll',    durationMs: 1600,  cooldownMs: 12000, weight: 2 },
  focus:   { state: 'focus',   durationMs: 1800,  cooldownMs: 9000,  weight: 2 },
  play:    { state: 'play',    durationMs: 1400,  cooldownMs: 9000,  weight: 2 },
};

export const RANDOM_ACTIONS: AnimationState[] = ['jump', 'play', 'focus', 'sleepy', 'roll'];

export class StateMachine {
  private current: AnimationState = 'idle';
  private locked = false;
  private cooldowns: Map<AnimationState, number> = new Map();
  private endTimerId: ReturnType<typeof setTimeout> | null = null;
  private randomTimerId: ReturnType<typeof setTimeout> | null = null;
  private onStateChange: ((state: AnimationState) => void) | null = null;

  constructor(onStateChange?: (state: AnimationState) => void) {
    this.onStateChange = onStateChange ?? null;
  }

  get state(): AnimationState {
    return this.current;
  }

  setOnStateChange(fn: (state: AnimationState) => void) {
    this.onStateChange = fn;
  }

  request(state: AnimationState): boolean {
    const def = ANIMATIONS[state];

    if (this.locked) return false;
    if (this.current === state && state !== 'idle') return false;

    const now = Date.now();
    const lastUsed = this.cooldowns.get(state) ?? 0;
    if (def.cooldownMs > 0 && now - lastUsed < def.cooldownMs) return false;

    if (state === 'dragging') {
      this.transitionTo(state);
      return true;
    }

    if (state === 'drop' && this.current === 'dragging') {
      this.transitionTo(state);
      return true;
    }

    if (state === 'hover' && this.current !== 'idle') return false;
    if (state !== 'hover' && state !== 'idle' && this.current === 'hover') return false;

    this.transitionTo(state);
    return true;
  }

  private transitionTo(state: AnimationState) {
    const def = ANIMATIONS[state];
    this.current = state;
    this.cooldowns.set(state, Date.now());

    if (this.onStateChange) this.onStateChange(state);

    if (state !== 'idle' && def.durationMs > 0) {
      this.locked = true;
      if (this.endTimerId) clearTimeout(this.endTimerId);
      this.endTimerId = setTimeout(() => {
        this.locked = false;
        this.transitionTo('idle');
      }, def.durationMs);
    }
  }

  scheduleRandom(minDelay: number, maxDelay: number) {
    const delay = minDelay + Math.random() * (maxDelay - minDelay);
    if (this.randomTimerId) clearTimeout(this.randomTimerId);
    this.randomTimerId = setTimeout(() => {
      if (this.locked || this.current !== 'idle') {
        this.scheduleRandom(minDelay, maxDelay);
        return;
      }
      this.playRandomAction();
    }, delay);
  }

  private playRandomAction() {
    // Weighted random selection
    const available = RANDOM_ACTIONS.filter((a) => {
      const def = ANIMATIONS[a];
      const lastUsed = this.cooldowns.get(a) ?? 0;
      return Date.now() - lastUsed >= def.cooldownMs;
    });

    if (available.length === 0) {
      this.scheduleRandom(5000, 15000);
      return;
    }

    const totalWeight = available.reduce((sum, a) => sum + ANIMATIONS[a].weight, 0);
    let r = Math.random() * totalWeight;
    for (const a of available) {
      r -= ANIMATIONS[a].weight;
      if (r <= 0) {
        this.request(a);
        break;
      }
    }

    // Schedule next after current animation ends
    const currentDef = ANIMATIONS[this.current];
    const wait = currentDef.durationMs || 3000;
    setTimeout(() => this.scheduleRandom(5000, 15000), wait);
  }

  reset() {
    if (this.endTimerId) clearTimeout(this.endTimerId);
    if (this.randomTimerId) clearTimeout(this.randomTimerId);
    this.current = 'idle';
    this.locked = false;
    this.cooldowns.clear();
    if (this.onStateChange) this.onStateChange('idle');
  }

  pause() {
    if (this.endTimerId) clearTimeout(this.endTimerId);
    if (this.randomTimerId) clearTimeout(this.randomTimerId);
    this.locked = true;
  }

  resume() {
    this.locked = false;
    this.transitionTo('idle');
  }
}
