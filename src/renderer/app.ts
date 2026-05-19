import { StateMachine, AnimationState } from './state-machine';
import type { Settings } from '../preload/index';
import img0 from '../../assets/微信图片_20260519233435_148_10.jpg';
import img1 from '../../assets/微信图片_20260519233504_149_10.jpg';
import img2 from '../../assets/微信图片_20260519233505_150_10.jpg';
import img3 from '../../assets/微信图片_20260519233505_151_10.jpg';
import img4 from '../../assets/微信图片_20260519233506_152_10.jpg';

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
  private img!: HTMLImageElement;
  private shadow!: HTMLElement;
  private contextMenu!: HTMLElement;
  private stateMachine!: StateMachine;

  private settings: Settings = {
    scale: 1,
    alwaysOnTop: true,
    animationEnabled: true,
    idleAnimationFrequency: 5,
    lastWindowPosition: null,
  };

  // Drag state
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private winStartX = 0;
  private winStartY = 0;

  private readonly images = [img0, img1, img2, img3, img4];
  private currentImageIndex = 0;
  private idleSwapTimer: ReturnType<typeof setInterval> | null = null;

  async init() {
    this.container = document.getElementById('coco-container')!;
    this.img = document.getElementById('coco-img') as HTMLImageElement;
    this.shadow = document.getElementById('coco-shadow')!;
    this.contextMenu = document.getElementById('context-menu')!;

    this.settings = await window.cocoAPI.getSettings();

    this.img.src = this.images[0];

    this.stateMachine = new StateMachine((state) => this.applyState(state));

    this.bindEvents();
    this.startIdleSwap();
    this.scheduleRandomActions();
  }

  private bindEvents() {
    // Hover
    this.container.addEventListener('mouseenter', () => {
      if (!this.settings.animationEnabled) return;
      this.stateMachine.request('hover');
    });

    this.container.addEventListener('mouseleave', () => {
      // State machine will auto-return to idle after hover duration
    });

    // Drag via mousedown/mousemove
    this.container.addEventListener('mousedown', (e) => {
      if (e.button === 2) return; // right click
      this.dragging = true;
      this.dragStartX = e.screenX;
      this.dragStartY = e.screenY;
      this.winStartX = window.screenX;
      this.winStartY = window.screenY;
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.dragging) return;
      const dx = e.screenX - this.dragStartX;
      const dy = e.screenY - this.dragStartY;
      window.moveTo(this.winStartX + dx, this.winStartY + dy);
    });

    document.addEventListener('mouseup', () => {
      if (this.dragging) {
        this.dragging = false;
        window.cocoAPI.saveWindowPosition();
      }
    });

    // Context menu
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
      if (action) this.handleMenuAction(action);
      this.contextMenu.classList.add('hidden');
    });
  }

  private showContextMenu(x: number, y: number) {
    const menu = this.contextMenu;
    menu.classList.remove('hidden');
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';

    // Update toggle labels
    const animItem = menu.querySelector('[data-action="toggle-animation"]')!;
    animItem.textContent = this.settings.animationEnabled ? '暂停动作 ⏸' : '恢复动作 ▶️';

    const topItem = menu.querySelector('[data-action="toggle-top"]')!;
    topItem.textContent = this.settings.alwaysOnTop ? '取消置顶 🔽' : '置顶 🔝';

    // Keep menu on screen
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
      menu.style.left = (x - rect.width) + 'px';
    }
    if (rect.bottom > window.innerHeight) {
      menu.style.top = (y - rect.height) + 'px';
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
          this.startIdleSwap();
          this.scheduleRandomActions();
        } else {
          this.stateMachine.pause();
          this.stopIdleSwap();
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
    // Update CSS class
    this.container.className = 'coco ' + state;

    // Randomly swap image on idle transitions for variety
    if (state === 'idle') {
      this.randomizeImage();
    }

    // Shadow adjustment per state
    if (state === 'jump') {
      this.shadow.style.transform = 'translateX(-50%) scale(0.6)';
      this.shadow.style.opacity = '0.3';
    } else if (state === 'stretch') {
      this.shadow.style.transform = 'translateX(-50%) scale(1.1)';
      this.shadow.style.opacity = '0.5';
    } else {
      this.shadow.style.transform = 'translateX(-50%) scale(1)';
      this.shadow.style.opacity = '1';
    }
  }

  private randomizeImage() {
    // Pick a random different image
    let idx: number;
    do {
      idx = Math.floor(Math.random() * this.images.length);
    } while (idx === this.currentImageIndex && this.images.length > 1);
    this.currentImageIndex = idx;
    this.img.src = this.images[idx];
  }

  private startIdleSwap() {
    this.stopIdleSwap();
    this.idleSwapTimer = setInterval(() => {
      if (this.stateMachine.state === 'idle') {
        this.randomizeImage();
      }
    }, 8000);
  }

  private stopIdleSwap() {
    if (this.idleSwapTimer) {
      clearInterval(this.idleSwapTimer);
      this.idleSwapTimer = null;
    }
  }

  private scheduleRandomActions() {
    if (!this.settings.animationEnabled) return;
    // Frequency maps to min delay: higher freq = shorter min delay
    const freq = this.settings.idleAnimationFrequency;
    const minDelay = Math.max(15000 - freq * 1500, 3000);
    const maxDelay = minDelay + 20000;
    this.stateMachine.scheduleRandom(minDelay, maxDelay);
  }
}
