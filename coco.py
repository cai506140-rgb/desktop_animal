#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Coco Desktop Pet - Q-style kitten desktop companion."""
import json
import math
import random
import sys
import time
from pathlib import Path

from PySide6.QtCore import QPoint, QTimer, Qt
from PySide6.QtGui import QColor, QBrush, QPainter, QPixmap
from PySide6.QtWidgets import QApplication, QLabel, QMenu, QWidget

ASSETS_DIR = Path(__file__).parent / "assets" / "coco-pet"
MANIFEST_PATH = ASSETS_DIR / "manifest.json"
SETTINGS_PATH = Path(__file__).parent / "coco_settings.json"
CANVAS_SIZE = 280

ANIM_STATES = {
    "idle": {"duration": 0, "cooldown": 0, "weight": 0},
    "hover": {"duration": 700, "cooldown": 1200, "weight": 0},
    "pet": {"duration": 900, "cooldown": 700, "weight": 0},
    "happy": {"duration": 1300, "cooldown": 1800, "weight": 0},
    "jump": {"duration": 700, "cooldown": 8000, "weight": 3},
    "stretch": {"duration": 1500, "cooldown": 15000, "weight": 2},
    "sleepy": {"duration": 3200, "cooldown": 10000, "weight": 1},
    "dragging": {"duration": 0, "cooldown": 0, "weight": 0},
    "drop": {"duration": 650, "cooldown": 600, "weight": 0},
    "roll": {"duration": 1600, "cooldown": 12000, "weight": 2},
    "focus": {"duration": 1800, "cooldown": 9000, "weight": 2},
    "play": {"duration": 1400, "cooldown": 9000, "weight": 2},
}

RANDOM_ACTIONS = ["jump", "play", "focus", "sleepy", "roll"]

DEFAULT_SETTINGS = {
    "scale": 1.0,
    "always_on_top": True,
    "animation_enabled": True,
    "idle_animation_frequency": 5,
    "last_position": None,
}


def clamp(value, lo=0.0, hi=1.0):
    return max(lo, min(hi, value))


def ease_sine(t):
    return math.sin(clamp(t) * math.pi)


class CocoPet(QWidget):
    def __init__(self):
        super().__init__()
        self.settings = self._load_settings()
        self.manifest = self._load_manifest()
        self.layers = self._load_layers()
        self.current_state = "idle"
        self.state_started = time.time()
        self.locked = False
        self.cooldowns = {}

        self.pointer_down = False
        self.dragging = False
        self.press_global = QPoint()
        self.press_window = QPoint()
        self.last_double_click_at = 0.0

        self._random_action_timer = None
        self._state_done_timer = None
        self._frame_timer = QTimer(self)
        self._frame_timer.timeout.connect(self._render)
        self._frame_timer.start(33)

        self._init_ui()
        self._apply_scale()
        self._restore_position()
        self.show()

        if self.settings["animation_enabled"]:
            self._schedule_random_action()

    def _load_manifest(self):
        try:
            return json.loads(MANIFEST_PATH.read_text("utf-8"))
        except Exception:
            return {
                "layers": [
                    {"id": "pose-front", "path": "pose-front.png", "visible": "always"},
                    {"id": "heart", "path": "heart.png", "visible": ["happy", "pet"]},
                    {"id": "motion-lines", "path": "motion-lines.png", "visible": ["jump", "dragging", "drop", "play"]},
                    {"id": "zzz", "path": "zzz.png", "visible": ["sleepy"]},
                ]
            }

    def _load_layers(self):
        loaded = []
        for layer in self.manifest.get("layers", []):
            pixmap = QPixmap(str(ASSETS_DIR / layer["path"]))
            if not pixmap.isNull():
                loaded.append({**layer, "pixmap": pixmap})
        if not loaded:
            raise RuntimeError(f"No Coco pet layers found in {ASSETS_DIR}")
        return loaded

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

    def request_state(self, state, force=False):
        if state not in ANIM_STATES:
            return False
        if not self.settings["animation_enabled"] and not force:
            return False
        if force:
            self.locked = False
            self._stop_state_timer()
        if self.locked and state not in ("dragging", "drop"):
            return False
        if self.current_state == state and state not in ("idle", "dragging"):
            return False

        info = ANIM_STATES[state]
        last = self.cooldowns.get(state, 0)
        if not force and info["cooldown"] and time.time() * 1000 - last < info["cooldown"]:
            return False

        if state == "hover" and self.current_state != "idle":
            return False
        if state not in ("hover", "idle", "dragging", "drop") and self.current_state == "hover":
            return False

        self._transition_to(state)
        return True

    def _transition_to(self, state):
        self.current_state = state
        self.state_started = time.time()
        self.cooldowns[state] = time.time() * 1000
        self._stop_state_timer()

        duration = ANIM_STATES[state]["duration"]
        if state != "idle" and duration > 0:
            self.locked = True
            self._state_done_timer = QTimer(self)
            self._state_done_timer.setSingleShot(True)
            self._state_done_timer.timeout.connect(self._on_state_done)
            self._state_done_timer.start(duration)
        else:
            self.locked = False
        self._render()

    def _stop_state_timer(self):
        if self._state_done_timer:
            self._state_done_timer.stop()
            self._state_done_timer = None

    def _on_state_done(self):
        self.locked = False
        if self.current_state != "idle":
            self._transition_to("idle")

    def _render(self):
        base = max(self.width(), 1)
        scale = base / CANVAS_SIZE
        canvas = QPixmap(base, base)
        canvas.fill(Qt.GlobalColor.transparent)

        painter = QPainter(canvas)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        painter.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
        painter.scale(scale, scale)

        elapsed_ms = (time.time() - self.state_started) * 1000
        duration = max(ANIM_STATES[self.current_state]["duration"], 1)
        progress = clamp(elapsed_ms / duration)

        self._draw_shadow(painter)
        for layer in self.layers:
            if self._layer_visible(layer, self.current_state):
                self._draw_layer(painter, layer, progress)

        painter.end()
        self.label.setPixmap(canvas)
        self.label.setGeometry(0, 0, base, base)

    def _layer_visible(self, layer, state):
        visible = layer.get("visible", "always")
        return visible == "always" or state in visible

    def _draw_shadow(self, painter):
        state = self.current_state
        sx, opacity = 1.0, 0.24
        if state in ("jump", "play"):
            sx, opacity = 0.62, 0.14
        elif state in ("hover", "focus"):
            sx, opacity = 0.90, 0.18
        elif state in ("pet", "drop"):
            sx, opacity = 1.12, 0.30
        elif state == "roll":
            pulse = math.sin(time.time() * 8)
            sx = 1.0 + pulse * 0.10
            opacity = 0.22 + abs(pulse) * 0.08

        painter.save()
        painter.setOpacity(opacity)
        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(QBrush(QColor(0, 0, 0, 255)))
        painter.translate(140, 246)
        painter.scale(sx, 1)
        painter.drawEllipse(-70, -10, 140, 20)
        painter.restore()

    def _draw_layer(self, painter, layer, progress):
        tx, ty, sx, sy, rot, opacity = self._transform_for(layer["id"], progress)

        painter.save()
        painter.setOpacity(opacity)
        painter.translate(140 + tx, 140 + ty)
        painter.rotate(rot)
        painter.scale(sx, sy)
        painter.translate(-140, -140)
        painter.drawPixmap(0, 0, layer["pixmap"])
        painter.restore()

    def _transform_for(self, layer_id, progress):
        state = self.current_state
        now = time.time()
        idle = math.sin(now * 1.5)
        tx, ty, sx, sy, rot, opacity = 0.0, idle * 1.8, 1.0, 1.0, 0.0, 1.0

        if state == "idle":
            sy = 1.0 + idle * 0.012

        elif state == "hover":
            e = ease_sine(progress)
            ty -= 9 * e
            sx += 0.035 * e
            sy += 0.015 * e
            rot = math.sin(progress * math.pi * 2) * 1.5

        elif state == "pet":
            e = ease_sine(progress)
            ty += 8 * e
            sx += 0.08 * e
            sy -= 0.08 * e
            if layer_id == "heart":
                ty -= 18 * progress
                sx = sy = 0.65 + 0.35 * e
                opacity = max(0, 1 - progress)

        elif state == "happy":
            e = ease_sine(progress)
            ty -= 14 * e
            sx += 0.08 * e
            sy -= 0.02 * e
            rot = math.sin(progress * math.pi * 3) * 3.5
            if layer_id == "heart":
                ty -= 30 * progress
                sx = sy = 0.6 + 0.56 * e
                opacity = max(0, 1 - progress * 0.85)

        elif state == "jump":
            e = ease_sine(progress)
            if progress < 0.15:
                sx = 1.12
                sy = 0.84
                ty += 3
            else:
                ty -= 46 * e
                sx = 0.96 + 0.06 * (1 - e)
                sy = 1.08 - 0.08 * (1 - e)
            if layer_id == "motion-lines":
                opacity = e

        elif state == "stretch":
            e = ease_sine(progress)
            ty += 3 * e
            sx += 0.16 * e
            sy -= 0.12 * e
            rot = math.sin(progress * math.pi * 2) * 2.5

        elif state == "sleepy":
            e = ease_sine(progress)
            ty += 8 * e
            rot = math.sin(progress * math.pi * 2.2) * 5
            sx -= 0.04 * e
            sy -= 0.06 * e
            if layer_id == "zzz":
                ty -= 24 * progress
                sx = sy = 0.8 + 0.26 * progress
                opacity = e

        elif state == "dragging":
            rot = math.sin(now * 15) * 4.5
            sx = 1.03 + math.sin(now * 11) * 0.02
            sy = 0.97 - math.sin(now * 11) * 0.02

        elif state == "drop":
            e = ease_sine(progress)
            ty += 9 * e
            sx += 0.12 * e
            sy -= 0.13 * e
            if layer_id == "motion-lines":
                opacity = e

        elif state == "roll":
            e = ease_sine(progress)
            ty += 10 * e
            rot = math.sin(progress * math.pi) * -72
            sx += 0.05 * e
            sy -= 0.04 * e

        elif state == "focus":
            e = ease_sine(progress)
            ty -= 6 * e
            sx += 0.06 * e
            sy += 0.02 * e
            rot = math.sin(progress * math.pi * 2) * 1.5

        elif state == "play":
            e = ease_sine(progress)
            if progress < 0.22:
                sx += 0.12 * e
                sy -= 0.12 * e
                ty += 5 * e
                rot = -4 * e
            else:
                ty -= 30 * e
                tx += 14 * e
                sx -= 0.04 * e
                sy += 0.06 * e
                rot = 7 * e
            if layer_id == "motion-lines":
                opacity = e

        return tx, ty, sx, sy, rot, opacity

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
        for action in RANDOM_ACTIONS:
            info = ANIM_STATES[action]
            last = self.cooldowns.get(action, 0)
            if time.time() * 1000 - last >= info["cooldown"]:
                available.append(action)

        if available:
            total = sum(ANIM_STATES[a]["weight"] for a in available)
            pick = random.random() * total
            for action in available:
                pick -= ANIM_STATES[action]["weight"]
                if pick <= 0:
                    self.request_state(action)
                    break

        duration = ANIM_STATES.get(self.current_state, {}).get("duration", 1200)
        QTimer.singleShot(duration + 500, self._schedule_random_action)

    def mousePressEvent(self, event):
        if event.button() == Qt.MouseButton.RightButton:
            self._show_context_menu(event.globalPosition().toPoint())
            return
        if event.button() == Qt.MouseButton.LeftButton:
            self.pointer_down = True
            self.dragging = False
            self.press_global = event.globalPosition().toPoint()
            self.press_window = self.pos()
            self.setCursor(Qt.CursorShape.ClosedHandCursor)

    def mouseMoveEvent(self, event):
        if not self.pointer_down:
            return
        current = event.globalPosition().toPoint()
        delta = current - self.press_global
        if not self.dragging and (abs(delta.x()) + abs(delta.y())) > 4:
            self.dragging = True
            self.request_state("dragging", force=True)
        if self.dragging:
            self.move(self.press_window + delta)

    def mouseReleaseEvent(self, event):
        if event.button() != Qt.MouseButton.LeftButton or not self.pointer_down:
            return
        self.pointer_down = False
        self.setCursor(Qt.CursorShape.OpenHandCursor)
        if self.dragging:
            self.dragging = False
            self._save_position()
            self.request_state("drop", force=True)
        elif time.time() - self.last_double_click_at > 0.25:
            self.request_state("pet")

    def mouseDoubleClickEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            self.last_double_click_at = time.time()
            self.request_state("happy", force=True)

    def enterEvent(self, event):
        self.request_state("hover")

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

        menu.addAction("放大", self._scale_up)
        menu.addAction("缩小", self._scale_down)
        menu.addSeparator()

        anim_label = "暂停动作" if self.settings["animation_enabled"] else "恢复动作"
        menu.addAction(anim_label, self._toggle_animation)

        top_label = "取消置顶" if self.settings["always_on_top"] else "置顶"
        menu.addAction(top_label, self._toggle_top)
        menu.addSeparator()

        test_menu = menu.addMenu("动作测试")
        for label, state in [
            ("摸摸", "pet"),
            ("开心", "happy"),
            ("跳起", "jump"),
            ("玩耍", "play"),
            ("盯着看", "focus"),
            ("翻滚", "roll"),
            ("睡觉", "sleepy"),
            ("落地", "drop"),
        ]:
            test_menu.addAction(label, lambda checked=False, s=state: self.request_state(s, force=True))

        menu.addSeparator()
        menu.addAction("退出", QApplication.quit)
        menu.exec(pos)

    def _scale_up(self):
        self.settings["scale"] = min(self.settings["scale"] + 0.1, 2.0)
        self._apply_scale()
        self._save_settings()

    def _scale_down(self):
        self.settings["scale"] = max(self.settings["scale"] - 0.1, 0.4)
        self._apply_scale()
        self._save_settings()

    def _apply_scale(self):
        size = int(CANVAS_SIZE * self.settings["scale"])
        self.setFixedSize(size, size)
        self.label.setGeometry(0, 0, size, size)
        self._render()

    def _toggle_animation(self):
        enabled = not self.settings["animation_enabled"]
        self.settings["animation_enabled"] = enabled
        if enabled:
            self.locked = False
            self._transition_to("idle")
            self._schedule_random_action()
        else:
            if self._random_action_timer:
                self._random_action_timer.stop()
            self._stop_state_timer()
            self.locked = False
            self._transition_to("idle")
        self._save_settings()

    def _toggle_top(self):
        self.settings["always_on_top"] = not self.settings["always_on_top"]
        self.setWindowFlag(Qt.WindowType.WindowStaysOnTopHint, self.settings["always_on_top"])
        self.show()
        self._save_settings()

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
            SETTINGS_PATH.write_text(json.dumps(self.settings, indent=2, ensure_ascii=False), "utf-8")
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
    pet.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
