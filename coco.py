#!/usr/bin/env python3
"""Coco Desktop Pet - A cute desktop companion."""
import sys
import json
import os
import random
import time
from pathlib import Path

from PySide6.QtCore import (
    Qt, QPoint, QTimer, QPropertyAnimation, QEasingCurve, QRect, QSize
)
from PySide6.QtGui import (
    QPixmap, QPainter, QBitmap, QAction, QColor, QBrush, QPen, QRegion
)
from PySide6.QtWidgets import QApplication, QWidget, QLabel, QMenu

ASSETS_DIR = Path(__file__).parent / "assets"
SETTINGS_PATH = Path(__file__).parent / "coco_settings.json"

IMAGES = sorted(ASSETS_DIR.glob("*.jpg"))
if not IMAGES:
    IMAGES = sorted(ASSETS_DIR.glob("*.png"))
if not IMAGES:
    print("No images found in assets directory!")
    sys.exit(1)

ANIM_STATES = {
    "idle":    {"duration": 0,    "cooldown": 0,     "weight": 0},
    "hover":   {"duration": 600,  "cooldown": 2000,  "weight": 0},
    "jump":    {"duration": 700,  "cooldown": 8000,  "weight": 3},
    "stretch": {"duration": 1500, "cooldown": 15000, "weight": 2},
    "sleepy":  {"duration": 3000, "cooldown": 10000, "weight": 1},
}

DEFAULT_SETTINGS = {
    "scale": 1.0,
    "always_on_top": True,
    "animation_enabled": True,
    "idle_animation_frequency": 5,
    "last_position": None,
}


class CocoPet(QWidget):
    def __init__(self):
        super().__init__()
        self.settings = self._load_settings()
        self.current_state = "idle"
        self.locked = False
        self.cooldowns = {}
        self.dragging = False
        self.drag_offset = QPoint()
        self.current_image_idx = 0
        self._idle_swap_timer = None
        self._random_action_timer = None

        self._init_ui()
        self._load_image()
        self._apply_scale()
        self._restore_position()
        self.show()

        if self.settings["animation_enabled"]:
            self._start_idle_swap()
            self._schedule_random_action()

    # --- UI Setup ---

    def _init_ui(self):
        self.setWindowTitle("Coco")
        self._update_window_flags()
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating)
        self.setMouseTracking(True)
        self.setCursor(Qt.CursorShape.OpenHandCursor)

        self.label = QLabel(self)
        self.label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.label.setAttribute(Qt.WidgetAttribute.WA_TransparentForMouseEvents)

    def _update_window_flags(self):
        flags = (
            Qt.WindowType.FramelessWindowHint |
            Qt.WindowType.Tool |
            Qt.WindowType.NoDropShadowWindowHint
        )
        if self.settings["always_on_top"]:
            flags |= Qt.WindowType.WindowStaysOnTopHint
        self.setWindowFlags(flags)

    # --- Image Loading & Masking ---

    def _load_image(self, idx=None):
        if idx is None:
            idx = self.current_image_idx
        else:
            self.current_image_idx = idx

        if idx >= len(IMAGES):
            return

        base = self.width() or 280
        img_size = int(base * 0.8)
        pixmap = QPixmap(str(IMAGES[idx]))
        pixmap = pixmap.scaled(
            img_size, img_size,
            Qt.AspectRatioMode.KeepAspectRatio,
            Qt.TransformationMode.SmoothTransformation
        )

        # Elliptical soft mask for a pet cutout look
        masked = QPixmap(pixmap.size())
        masked.fill(Qt.GlobalColor.transparent)
        p = QPainter(masked)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)

        cx = pixmap.width() // 2
        cy = int(pixmap.height() * 0.42)
        rx = int(pixmap.width() * 0.46)
        ry = int(pixmap.height() * 0.44)
        region = QRegion(cx - rx, cy - ry, rx * 2, ry * 2, QRegion.RegionType.Ellipse)
        p.setClipRegion(region)
        p.drawPixmap(0, 0, pixmap)
        p.end()

        self.masked_pixmap = masked
        self._render_full()

    def _render_full(self):
        """Render the full window pixmap: shadow + masked image."""
        base = self.width()
        pm = QPixmap(base, base)
        pm.fill(Qt.GlobalColor.transparent)
        p = QPainter(pm)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)

        # Shadow
        shadow_h = int(base * 0.1)
        shadow_y = base - shadow_h - int(base * 0.02)
        shadow_w = int(base * 0.5)
        shadow_x = (base - shadow_w) // 2
        for r in range(shadow_h, 0, -1):
            alpha = int(60 * r / shadow_h)
            p.setPen(Qt.PenStyle.NoPen)
            p.setBrush(QBrush(QColor(0, 0, 0, alpha)))
            p.drawEllipse(QPoint(base // 2, shadow_y + shadow_h // 2),
                          shadow_w // 2, r)

        # Masked image
        mx = (base - self.masked_pixmap.width()) // 2
        my = (base - self.masked_pixmap.height()) // 2
        p.drawPixmap(mx, my, self.masked_pixmap)
        p.end()

        self.label.setPixmap(pm)
        self.label.setGeometry(0, 0, base, base)

    # --- State Machine ---

    def request_state(self, state):
        if self.locked:
            return False
        if state != "idle" and self.current_state == state:
            return False

        info = ANIM_STATES.get(state, {})
        cooldown = info.get("cooldown", 0)
        if cooldown > 0:
            last = self.cooldowns.get(state, 0)
            if time.time() * 1000 - last < cooldown:
                return False

        if state == "hover" and self.current_state != "idle":
            return False
        if state not in ("hover", "idle") and self.current_state == "hover":
            return False

        self._transition_to(state)
        return True

    def _transition_to(self, state):
        info = ANIM_STATES.get(state, {})
        self.cooldowns[state] = time.time() * 1000

        if hasattr(self, 'anim') and self.anim:
            self.anim.stop()

        self._apply_state(state)

        duration = info.get("duration", 0)
        if state != "idle" and duration > 0:
            self.locked = True
            QTimer.singleShot(duration, self._on_anim_done)

    def _on_anim_done(self):
        self.locked = False
        if self.current_state != "idle":
            self._transition_to("idle")

    # --- Animation States ---

    def _apply_state(self, state):
        self.current_state = state

        if state == "idle":
            self._randomize_image()
            self._anim_breath()
        elif state == "hover":
            self._anim_hover()
        elif state == "jump":
            self._anim_jump()
        elif state == "stretch":
            self._anim_stretch()
        elif state == "sleepy":
            self._anim_sleepy()

    def _anim_breath(self):
        self.anim = QPropertyAnimation(self.label, b"geometry")
        self.anim.setDuration(4000)
        self.anim.setLoopCount(-1)
        geo = self.label.geometry()
        s = max(int(self.width() * 0.008), 1)
        self.anim.setKeyValueAt(0, geo)
        self.anim.setKeyValueAt(0.25, geo.adjusted(-s, -s, s * 2, s * 2))
        self.anim.setKeyValueAt(0.5, geo)
        self.anim.setKeyValueAt(0.75, geo.adjusted(s, s, -(s * 2), -(s * 2)))
        self.anim.setKeyValueAt(1, geo)
        self.anim.setEasingCurve(QEasingCurve.Type.InOutSine)
        self.anim.start()

    def _anim_hover(self):
        self.anim = QPropertyAnimation(self.label, b"geometry")
        self.anim.setDuration(600)
        geo = self.label.geometry()
        s = int(self.width() * 0.05)
        self.anim.setKeyValueAt(0, geo)
        self.anim.setKeyValueAt(0.2, geo.adjusted(-s, -s, s * 2, s * 2))
        self.anim.setKeyValueAt(0.4, geo.adjusted(s // 2, s // 2, -(s), -(s)))
        self.anim.setKeyValueAt(0.6, geo.adjusted(-s // 2, -s // 2, s, s))
        self.anim.setKeyValueAt(0.8, geo.adjusted(s // 4, s // 4, -(s // 2), -(s // 2)))
        self.anim.setKeyValueAt(1, geo)
        self.anim.setEasingCurve(QEasingCurve.Type.OutElastic)
        self.anim.start()

    def _anim_jump(self):
        w = self
        self.anim = QPropertyAnimation(w, b"pos")
        self.anim.setDuration(700)
        pos = w.pos()
        self.anim.setKeyValueAt(0, pos)
        self.anim.setKeyValueAt(0.25, pos + QPoint(0, -30))
        self.anim.setKeyValueAt(0.55, pos + QPoint(0, -45))
        self.anim.setKeyValueAt(0.75, pos + QPoint(0, -15))
        self.anim.setKeyValueAt(1, pos)
        self.anim.setEasingCurve(QEasingCurve.Type.OutBounce)
        self.anim.start()

    def _anim_stretch(self):
        geo = self.label.geometry()
        w, h = geo.width(), geo.height()
        sw = int(w * 0.08)
        sh = int(h * 0.06)

        self.anim = QPropertyAnimation(self.label, b"geometry")
        self.anim.setDuration(1500)
        self.anim.setKeyValueAt(0, geo)
        self.anim.setKeyValueAt(0.2, QRect(
            geo.x() - sw, geo.y(), w + sw * 2, h - sh))
        self.anim.setKeyValueAt(0.45, QRect(
            geo.x(), geo.y() - sh, w, h + sh * 2))
        self.anim.setKeyValueAt(0.7, QRect(
            geo.x() - sw // 2, geo.y(), w + sw, h - sh // 2))
        self.anim.setKeyValueAt(1, geo)
        self.anim.setEasingCurve(QEasingCurve.Type.InOutBack)
        self.anim.start()

    def _anim_sleepy(self):
        self.anim = QPropertyAnimation(self.label, b"geometry")
        self.anim.setDuration(3000)
        geo = self.label.geometry()
        s = 8
        self.anim.setKeyValueAt(0, geo)
        self.anim.setKeyValueAt(0.3, geo.translated(s, s // 2))
        self.anim.setKeyValueAt(0.6, geo.translated(-s, s // 2))
        self.anim.setKeyValueAt(1, geo)
        self.anim.setEasingCurve(QEasingCurve.Type.InOutSine)
        self.anim.start()

    def _randomize_image(self):
        if len(IMAGES) <= 1:
            return
        idx = random.randrange(len(IMAGES))
        if idx != self.current_image_idx:
            self._load_image(idx)

    # --- Random Action Scheduling ---

    def _start_idle_swap(self):
        if self._idle_swap_timer:
            self._idle_swap_timer.stop()
        self._idle_swap_timer = QTimer(self)
        self._idle_swap_timer.timeout.connect(self._on_idle_swap)
        self._idle_swap_timer.start(8000)

    def _on_idle_swap(self):
        if self.current_state == "idle":
            self._randomize_image()

    def _schedule_random_action(self):
        if not self.settings["animation_enabled"]:
            return
        freq = self.settings["idle_animation_frequency"]
        min_delay = max(15000 - freq * 1500, 3000)
        max_delay = min_delay + 20000
        delay = random.randint(min_delay, max_delay)
        if self._random_action_timer:
            self._random_action_timer.stop()
        self._random_action_timer = QTimer(self)
        self._random_action_timer.setSingleShot(True)
        self._random_action_timer.timeout.connect(self._play_random_action)
        self._random_action_timer.start(delay)

    def _play_random_action(self):
        if self.locked or self.current_state != "idle":
            self._schedule_random_action()
            return

        available = []
        for a in ["jump", "stretch", "sleepy"]:
            info = ANIM_STATES[a]
            last = self.cooldowns.get(a, 0)
            if time.time() * 1000 - last >= info["cooldown"]:
                available.append(a)

        if not available:
            self._schedule_random_action()
            return

        total_w = sum(ANIM_STATES[a]["weight"] for a in available)
        r = random.random() * total_w
        for a in available:
            r -= ANIM_STATES[a]["weight"]
            if r <= 0:
                self.request_state(a)
                break

        duration = ANIM_STATES.get(self.current_state, {}).get("duration", 3000)
        QTimer.singleShot(duration + 500, self._schedule_random_action)

    # --- Mouse Events ---

    def mousePressEvent(self, event):
        if event.button() == Qt.MouseButton.RightButton:
            self._show_context_menu(event.globalPosition().toPoint())
            return
        if event.button() == Qt.MouseButton.LeftButton:
            self.dragging = True
            self.drag_offset = event.globalPosition().toPoint() - self.frameGeometry().topLeft()
            self.setCursor(Qt.CursorShape.ClosedHandCursor)

    def mouseMoveEvent(self, event):
        if self.dragging:
            new_pos = event.globalPosition().toPoint() - self.drag_offset
            self.move(new_pos)

    def mouseReleaseEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton and self.dragging:
            self.dragging = False
            self.setCursor(Qt.CursorShape.OpenHandCursor)
            self._save_position()

    def enterEvent(self, event):
        if self.settings["animation_enabled"]:
            self.request_state("hover")

    # --- Context Menu ---

    def _show_context_menu(self, pos):
        menu = QMenu(self)
        menu.setStyleSheet("""
            QMenu {
                background-color: rgba(35, 35, 35, 0.94);
                border: 1px solid rgba(255,255,255,0.08);
                border-radius: 8px;
                padding: 4px 0;
                color: #eee;
                font-size: 12px;
            }
            QMenu::item {
                padding: 6px 16px;
                margin: 0 4px;
                border-radius: 4px;
            }
            QMenu::item:selected {
                background-color: rgba(255, 255, 255, 0.15);
            }
            QMenu::separator {
                height: 1px;
                background: rgba(255, 255, 255, 0.08);
                margin: 4px 12px;
            }
        """)

        menu.addAction("放大 🔍", self._scale_up)
        menu.addAction("缩小 🔎", self._scale_down)
        menu.addSeparator()

        anim_label = "暂停动作 ⏸" if self.settings["animation_enabled"] else "恢复动作 ▶️"
        menu.addAction(anim_label, self._toggle_animation)

        top_label = "取消置顶 🔽" if self.settings["always_on_top"] else "置顶 🔝"
        menu.addAction(top_label, self._toggle_top)
        menu.addSeparator()
        menu.addAction("退出 ❌", QApplication.quit)

        menu.exec(pos)

    def _scale_up(self):
        s = min(self.settings["scale"] + 0.1, 2.0)
        self.settings["scale"] = s
        self._apply_scale()
        self._save_settings()

    def _scale_down(self):
        s = max(self.settings["scale"] - 0.1, 0.4)
        self.settings["scale"] = s
        self._apply_scale()
        self._save_settings()

    def _apply_scale(self):
        s = self.settings["scale"]
        size = int(280 * s)
        self.setFixedSize(size, size)
        self.label.setGeometry(0, 0, size, size)
        self._load_image()
        self._render_full()

    def _toggle_animation(self):
        enabled = not self.settings["animation_enabled"]
        self.settings["animation_enabled"] = enabled
        if enabled:
            self.locked = False
            self._transition_to("idle")
            self._start_idle_swap()
            self._schedule_random_action()
        else:
            if self._idle_swap_timer:
                self._idle_swap_timer.stop()
            if self._random_action_timer:
                self._random_action_timer.stop()
            if hasattr(self, 'anim') and self.anim:
                self.anim.stop()
        self._save_settings()

    def _toggle_top(self):
        self.settings["always_on_top"] = not self.settings["always_on_top"]
        self.setWindowFlag(Qt.WindowType.WindowStaysOnTopHint, self.settings["always_on_top"])
        self.show()
        self._save_settings()

    # --- Settings Persistence ---

    def _load_settings(self):
        try:
            if SETTINGS_PATH.exists():
                data = json.loads(SETTINGS_PATH.read_text("utf-8"))
                return {**DEFAULT_SETTINGS, **data}
        except Exception:
            pass
        return {**DEFAULT_SETTINGS}

    def _save_settings(self):
        try:
            SETTINGS_PATH.write_text(
                json.dumps(self.settings, indent=2, ensure_ascii=False), "utf-8")
        except Exception:
            pass

    def _save_position(self):
        self.settings["last_position"] = {"x": self.x(), "y": self.y()}
        self._save_settings()

    def _restore_position(self):
        pos = self.settings.get("last_position")
        if pos and pos.get("x") is not None:
            self.move(pos["x"], pos["y"])
        else:
            screen = QApplication.primaryScreen().availableGeometry()
            self.move(screen.width() - 300, screen.height() - 300)


def main():
    app = QApplication(sys.argv)
    app.setQuitOnLastWindowClosed(False)
    pet = CocoPet()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
