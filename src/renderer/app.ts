import { StateMachine, AnimationState } from './state-machine';
import { cocoActions, cocoMotionAssets } from './coco-assets';

interface Settings {
  scale: number;
  alwaysOnTop: boolean;
  animationEnabled: boolean;
  idleAnimationFrequency: number;
  lastWindowPosition: { x: number; y: number } | null;
}

declare global {
  interface Window {
    cocoAPI: {
      getSettings: () => Promise<Settings>;
      saveSettings: (s: Partial<Settings>) => Promise<Settings>;
      saveWindowPosition: () => Promise<void>;
      setWindowSize: (scale: number) => Promise<void>;
      toggleAlwaysOnTop: (onTop: boolean) => Promise<void>;
    };
  }
}

export class CocoApp {
  private container!: HTMLElement;
  private stage!: HTMLElement;
  private shadow!: HTMLElement;
  private contextMenu!: HTMLElement;
  private motionVideo!: HTMLVideoElement;
  private fallbackImage!: HTMLImageElement;
  private stateMachine!: StateMachine;
  private currentMotionState: AnimationState | null = null;

  private settings: Settings = {
    scale: 1,
    alwaysOnTop: true,
    animationEnabled: true,
    idleAnimationFrequency: 5,
    lastWindowPosition: null,
  };

  private pointerDown = false;
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private winStartX = 0;
  private winStartY = 0;

  async init() {
    this.container = document.getElementById('coco-container')!;
    this.stage = document.getElementById('coco-stage')!;
    this.shadow = document.getElementById('coco-shadow')!;
    this.contextMenu = document.getElementById('context-menu')!;

    this.settings = await window.cocoAPI.getSettings();

    this.renderLayers();
    this.stateMachine = new StateMachine((state) => this.applyState(state));

    this.bindEvents();
    this.scheduleRandomActions();
    this.applyState('idle');
  }

  private renderLayers() {
    this.stage.innerHTML = '';
    this.fallbackImage = document.createElement('img');
    this.fallbackImage.className = 'coco-fallback';
    this.fallbackImage.alt = '';
    this.fallbackImage.draggable = false;

    this.motionVideo = document.createElement('video');
    this.motionVideo.className = 'coco-motion';
    this.motionVideo.muted = true;
    this.motionVideo.playsInline = true;
    this.motionVideo.preload = 'auto';
    this.motionVideo.disablePictureInPicture = true;
    this.motionVideo.setAttribute('aria-hidden', 'true');

    this.motionVideo.addEventListener('canplay', () => {
      this.motionVideo.classList.add('is-ready');
    });

    this.motionVideo.addEventListener('error', () => {
      this.motionVideo.classList.remove('is-ready');
    });

    this.stage.appendChild(this.fallbackImage);
    this.stage.appendChild(this.motionVideo);
  }

  private bindEvents() {
    this.container.addEventListener('mouseenter', () => {
      this.requestAction('hover');
    });

    this.container.addEventListener('mousedown', (e) => {
      if (e.button === 2) return;
      this.pointerDown = true;
      this.dragging = false;
      this.dragStartX = e.screenX;
      this.dragStartY = e.screenY;
      this.winStartX = window.screenX;
      this.winStartY = window.screenY;
      e.preventDefault();
    });

    this.container.addEventListener('dblclick', (e) => {
      e.preventDefault();
      this.requestAction('happy');
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.pointerDown) return;
      const dx = e.screenX - this.dragStartX;
      const dy = e.screenY - this.dragStartY;
      if (!this.dragging && Math.hypot(dx, dy) > 4) {
        this.dragging = true;
        this.requestAction('dragging', true);
      }
      if (this.dragging) {
        window.moveTo(this.winStartX + dx, this.winStartY + dy);
      }
    });

    document.addEventListener('mouseup', () => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      if (this.dragging) {
        this.dragging = false;
        this.requestAction('drop', true);
        window.cocoAPI.saveWindowPosition();
      } else {
        this.requestAction('pet');
      }
    });

    this.container.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.showContextMenu(e.clientX, e.clientY);
    });

    document.addEventListener('click', () => {
      this.contextMenu.classList.add('hidden');
    });

    this.contextMenu.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const action = target.dataset.action;
      const testState = target.dataset.testState as AnimationState | undefined;
      if (testState) this.requestAction(testState, true);
      if (action) this.handleMenuAction(action);
      this.contextMenu.classList.add('hidden');
    });
  }

  private requestAction(state: AnimationState, force = false) {
    if (!this.settings.animationEnabled && !force) return false;
    if (force) {
      this.stateMachine.reset();
    }
    return this.stateMachine.request(state);
  }

  private showContextMenu(x: number, y: number) {
    this.updateMenuLabels();
    const menu = this.contextMenu;
    menu.classList.remove('hidden');
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';

    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
      menu.style.left = (x - rect.width) + 'px';
    }
    if (rect.bottom > window.innerHeight) {
      menu.style.top = (y - rect.height) + 'px';
    }
  }

  private updateMenuLabels() {
    const animItem = this.contextMenu.querySelector('[data-action="toggle-animation"]');
    if (animItem) {
      animItem.textContent = this.settings.animationEnabled ? '暂停动作' : '恢复动作';
    }

    const topItem = this.contextMenu.querySelector('[data-action="toggle-top"]');
    if (topItem) {
      topItem.textContent = this.settings.alwaysOnTop ? '取消置顶' : '置顶';
    }
  }

  private async handleMenuAction(action: string) {
    switch (action) {
      case 'scale-up': {
        const scale = Math.min(this.settings.scale + 0.1, 2.0);
        this.settings.scale = scale;
        await window.cocoAPI.setWindowSize(scale);
        await window.cocoAPI.saveSettings({ scale });
        break;
      }
      case 'scale-down': {
        const scale = Math.max(this.settings.scale - 0.1, 0.4);
        this.settings.scale = scale;
        await window.cocoAPI.setWindowSize(scale);
        await window.cocoAPI.saveSettings({ scale });
        break;
      }
      case 'toggle-animation': {
        const enabled = !this.settings.animationEnabled;
        this.settings.animationEnabled = enabled;
        if (enabled) {
          this.stateMachine.resume();
          this.scheduleRandomActions();
        } else {
          this.stateMachine.pause();
          this.applyState('idle');
        }
        await window.cocoAPI.saveSettings({ animationEnabled: enabled });
        break;
      }
      case 'toggle-top': {
        const onTop = !this.settings.alwaysOnTop;
        this.settings.alwaysOnTop = onTop;
        await window.cocoAPI.toggleAlwaysOnTop(onTop);
        break;
      }
      case 'quit': {
        window.close();
        break;
      }
    }
  }

  private applyState(state: AnimationState) {
    this.container.className = `coco ${state}`;
    this.stage.dataset.state = state;

    const asset = cocoMotionAssets[state];
    this.fallbackImage.src = asset.fallback;
    this.motionVideo.loop = asset.loop;

    if (this.currentMotionState !== state) {
      this.motionVideo.classList.remove('is-ready');
      this.motionVideo.src = asset.video;
      this.currentMotionState = state;
    }

    if (!this.settings.animationEnabled) {
      this.motionVideo.pause();
      this.motionVideo.classList.remove('is-ready');
      this.shadow.dataset.state = 'idle';
      return;
    }

    try {
      this.motionVideo.currentTime = 0;
    } catch {
      // Some decoders reject seeking until metadata is ready; playback still starts at the beginning after src changes.
    }

    const playPromise = this.motionVideo.play();
    if (playPromise) {
      playPromise.catch(() => {
        this.motionVideo.classList.remove('is-ready');
      });
    }

    this.shadow.dataset.state = state;
  }

  private scheduleRandomActions() {
    if (!this.settings.animationEnabled) return;
    const freq = this.settings.idleAnimationFrequency;
    const minDelay = Math.max(15000 - freq * 1500, 3000);
    const maxDelay = minDelay + 20000;
    this.stateMachine.scheduleRandom(minDelay, maxDelay);
  }
}

export { cocoActions };
