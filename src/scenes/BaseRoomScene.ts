import Phaser from 'phaser';
import {
  SCENE_KEYS,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  getRoomMeta,
  getSceneForRoom,
  type RoomId,
  type RoomMeta
} from '../core/config';
import { sfx } from '../core/audio';
import { progress } from '../core/progress';
import { DynamicLightingSystem, burstParticles } from '../core/lighting';
import { PlayerController, type PlayerOptions } from '../core/player';
import {
  overlay,
  type LabelVariant,
  type RoomHudHandle,
  type WorldLabelHandle
} from '../ui/overlay';

export interface RoomInitConfig {
  roomId: RoomId;
  worldWidth: number;
  gravityY: number;
  bgColor: string;
  player: PlayerOptions;
}

interface AnchoredLabel {
  handle: WorldLabelHandle;
  worldX: number;
  worldY: number;
}

/**
 * Shared base class for all scrolling 320x180 rooms:
 * - Smooth horizontal look-ahead camera with integer pixel snapping
 * - Cause-and-effect foreshadow pan when opening off-screen gates
 * - Camera-synced DOM world labels
 * - Band-3 layered platforms, causal conduit cables, and single-target focus brackets
 */
export abstract class BaseRoomScene extends Phaser.Scene {
  protected roomMeta!: RoomMeta;
  protected worldWidth = VIRTUAL_WIDTH;
  protected lighting!: DynamicLightingSystem;
  protected platforms!: Phaser.Physics.Arcade.StaticGroup;
  protected player!: PlayerController;
  protected hud!: RoomHudHandle;
  protected focusGfx!: Phaser.GameObjects.Graphics;
  protected cableGfx!: Phaser.GameObjects.Graphics;
  protected roomDone = false;

  private camFloatX = 0;
  private panActive = false;
  private panElapsedMs = 0;
  private panStartCamX = 0;
  private panEndCamX = 0;
  private panStartFocusX = 0;
  private panTargetWorldX = 0;
  private panOutMs = 700;
  private panHoldMs = 1100;
  private panBackMs = 650;
  private introPanActive = false;
  private introPanElapsedMs = 0;
  private introStartX = 0;
  private introEndX = 0;
  private introStartFocusX = 0;
  private anchoredLabels: AnchoredLabel[] = [];

  private stageEl: HTMLElement | null = null;
  private stageFrameEl: HTMLElement | null = null;
  private portraitPanX = 0;

  protected initRoomBase(cfg: RoomInitConfig): void {
    this.roomDone = false;
    this.worldWidth = cfg.worldWidth;
    this.panActive = false;
    this.panElapsedMs = 0;
    this.anchoredLabels = [];
    this.roomMeta = getRoomMeta(cfg.roomId);
    this.stageEl = document.getElementById('stage');
    this.stageFrameEl = document.getElementById('stage-frame');
    this.portraitPanX = 0;

    // Keep browser URL in sync with active room so page refresh stays on current room
    try {
      const nextUrl = `${window.location.pathname}?unidad=${this.roomMeta.unit}&sala=${cfg.roomId}`;
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history restrictions in sandboxed iframes.
    }

    this.physics.world.setBounds(0, 0, cfg.worldWidth, VIRTUAL_HEIGHT);
    this.physics.world.gravity.y = cfg.gravityY;
    this.cameras.main.setBackgroundColor(cfg.bgColor);
    this.cameras.main.setBounds(0, 0, cfg.worldWidth, VIRTUAL_HEIGHT);

    this.lighting = new DynamicLightingSystem(this);
    this.platforms = this.physics.add.staticGroup();
    this.cableGfx = this.add.graphics().setDepth(11);
    this.focusGfx = this.add.graphics().setDepth(28);
    this.player = new PlayerController(this, this.lighting, cfg.player);
    this.physics.add.collider(this.player.sprite, this.platforms);

    // Initialize camera centered cleanly around spawn; start establishing pan once Handy is dismissed
    const maxScroll = Math.max(0, cfg.worldWidth - VIRTUAL_WIDTH);
    this.camFloatX = Phaser.Math.Clamp(
      cfg.player.x + 28 - VIRTUAL_WIDTH / 2,
      0,
      maxScroll
    );
    this.cameras.main.scrollX = Math.round(this.camFloatX);
    this.introStartX = this.camFloatX;
    this.introEndX = maxScroll;
    this.introStartFocusX = cfg.player.x + 20;
    this.introPanActive = false;
    this.introPanElapsedMs = 0;
    this.applyPortraitPanForFocus(this.introStartFocusX, true);

    this.hud = overlay.mountRoomHud(this.roomMeta, this.player.input, {
      onHub: () => this.scene.start(SCENE_KEYS.HUB),
      onReset: () => this.scene.restart(),
      onRadioDismiss: () => {
        if (maxScroll > 20 || this.isPortraitZoomed()) {
          this.introPanActive = true;
          this.introPanElapsedMs = 0;
        }
      }
    });

    this.events.once('shutdown', () => {
      this.player.input.clearTouch();
      this.lighting.destroy();
      overlay.clearAll();
      this.anchoredLabels = [];
      if (this.stageEl) this.stageEl.style.transform = '';
    });
  }

  /**
   * Registers a static world-space DOM label that automatically scrolls with the camera.
   */
  protected addAnchoredLabel(
    text: string,
    worldX: number,
    worldY: number,
    variant: LabelVariant = 'dim'
  ): WorldLabelHandle {
    const handle = overlay.createWorldLabel(text, worldX, worldY, variant);
    this.anchoredLabels.push({ handle, worldX, worldY });
    handle.setWorldPos(worldX, worldY, this.cameras.main);
    return handle;
  }

  /**
   * Band-3 Playable Platform with clean Value Separation:
   * solid body + bright sunlit cap + crisp 1px dark structural edge below cap.
   */
  protected addSolidPlatform(
    x: number,
    y: number,
    w: number,
    h: number,
    fillColor: number,
    topEdgeColor: number,
    highlightColor = 0xf8fafc,
    oneWay = false
  ): Phaser.GameObjects.Rectangle {
    const bodyRect = this.add
      .rectangle(x + w / 2, y + h / 2, w, h, fillColor)
      .setDepth(8);
    this.physics.add.existing(bodyRect, true);
    this.platforms.add(bodyRect);

    if (oneWay) {
      const body = bodyRect.body as Phaser.Physics.Arcade.StaticBody;
      body.checkCollision.down = false;
      body.checkCollision.left = false;
      body.checkCollision.right = false;
      body.checkCollision.up = true;
    }

    // Subtle dark structural rim separating top cap from vertical face
    this.add.rectangle(x + w / 2, y + 4.5, w, 1, 0x0f172a, 0.55).setDepth(9);
    this.add.rectangle(x + w / 2, y + 2, w, 4, topEdgeColor).setDepth(9);
    this.add.rectangle(x + w / 2, y + 0.5, w, 1, highlightColor).setDepth(10);
    return bodyRect;
  }

  private isPortraitZoomed(): boolean {
    if (!this.stageEl || !this.stageFrameEl) return false;
    return this.stageEl.clientWidth > this.stageFrameEl.clientWidth + 2;
  }

  private computePortraitPan(focusWorldX: number, camScrollX: number): number | null {
    if (!this.stageEl || !this.stageFrameEl) return null;
    const frameW = this.stageFrameEl.clientWidth;
    const stageW = this.stageEl.clientWidth;
    if (stageW <= frameW + 2) return null;
    const minPan = frameW - stageW;
    const focusScreenPx = ((focusWorldX - camScrollX) / VIRTUAL_WIDTH) * stageW;
    return Phaser.Math.Clamp(frameW / 2 - focusScreenPx, minPan, 0);
  }

  private applyPortraitPanForFocus(focusWorldX: number, instant: boolean, dt = 0): void {
    if (!this.stageEl || !this.stageFrameEl) return;
    const targetPan = this.computePortraitPan(focusWorldX, this.cameras.main.scrollX);
    if (targetPan !== null) {
      this.portraitPanX = instant
        ? targetPan
        : Phaser.Math.Linear(this.portraitPanX, targetPan, Math.min(1, dt * 6));
      this.stageEl.style.transform = `translate3d(${Math.round(this.portraitPanX)}px, 0, 0)`;
    } else if (this.stageEl.style.transform) {
      this.portraitPanX = 0;
      this.stageEl.style.transform = '';
    }
  }

  /**
   * Smoothly pans the camera to show an off-screen cause-and-effect payoff (e.g. gate opening),
   * holding clearly on the target before returning to the player.
   */
  protected panCameraBriefly(targetWorldX: number, durationMs = 1100): void {
    const maxScroll = Math.max(0, this.worldWidth - VIRTUAL_WIDTH);
    if (maxScroll <= 4 && !this.isPortraitZoomed()) return;
    this.introPanActive = false;
    this.panActive = true;
    this.panElapsedMs = 0;
    this.panStartCamX = this.camFloatX;
    this.panEndCamX = Phaser.Math.Clamp(targetWorldX - VIRTUAL_WIDTH / 2, 0, maxScroll);
    this.panStartFocusX = this.player.sprite.x + this.player.facing * 20;
    this.panTargetWorldX = targetWorldX;
    this.panOutMs = 700;
    this.panHoldMs = Math.max(durationMs, 1100);
    this.panBackMs = 650;
  }

  protected shakeMicro(intensity = 0.006, durationMs = 110): void {
    this.cameras.main.shake(durationMs, intensity);
  }

  protected handleCommonUpdate(time: number, delta: number): boolean {
    if (this.player.input.consumeResetPressed()) {
      sfx.switchClick();
      this.scene.restart();
      return false;
    }

    this.player.update(delta, this.roomDone);

    // Smooth establishing pan to exit gate on room start (immediately skippable on any input)
    const dt = Math.min(delta, 50) / 1000;
    const maxScroll = Math.max(0, this.worldWidth - VIRTUAL_WIDTH);
    const liveFocusX = this.player.sprite.x + this.player.facing * 20;
    const liveCamTargetX = Phaser.Math.Clamp(
      this.player.sprite.x + this.player.facing * 26 - VIRTUAL_WIDTH / 2,
      0,
      maxScroll
    );
    let introProg: number | null = null;
    let panFocusX: number | null = null;

    if (this.introPanActive) {
      const playerInteracted =
        this.player.input.axisX !== 0 ||
        this.player.input.jumpHeld;
      if (playerInteracted) {
        this.introPanActive = false;
      } else {
        this.introPanElapsedMs += Math.min(delta, 50);
        const holdStart = 320;
        const panOutDur = 1150;
        const holdEnd = 650;
        const panBackDur = 900;
        const t = this.introPanElapsedMs;

        if (t < holdStart) {
          introProg = 0;
        } else if (t < holdStart + panOutDur) {
          const p = (t - holdStart) / panOutDur;
          introProg = 0.5 - 0.5 * Math.cos(p * Math.PI);
        } else if (t < holdStart + panOutDur + holdEnd) {
          introProg = 1;
        } else if (t < holdStart + panOutDur + holdEnd + panBackDur) {
          const p = (t - holdStart - panOutDur - holdEnd) / panBackDur;
          introProg = 1 - (0.5 - 0.5 * Math.cos(p * Math.PI));
        } else {
          introProg = 0;
          this.introPanActive = false;
        }
        this.camFloatX = Phaser.Math.Linear(this.introStartX, this.introEndX, introProg);
      }
    }

    if (!this.introPanActive) {
      if (this.panActive) {
        this.panElapsedMs += Math.min(delta, 50);
        const t = this.panElapsedMs;
        if (t < this.panOutMs) {
          const p = t / this.panOutMs;
          const eased = 0.5 - 0.5 * Math.cos(p * Math.PI);
          this.camFloatX = Phaser.Math.Linear(this.panStartCamX, this.panEndCamX, eased);
          panFocusX = Phaser.Math.Linear(this.panStartFocusX, this.panTargetWorldX, eased);
        } else if (t < this.panOutMs + this.panHoldMs) {
          this.camFloatX = this.panEndCamX;
          panFocusX = this.panTargetWorldX;
        } else if (t < this.panOutMs + this.panHoldMs + this.panBackMs) {
          const p = (t - this.panOutMs - this.panHoldMs) / this.panBackMs;
          const eased = 0.5 - 0.5 * Math.cos(p * Math.PI);
          this.camFloatX = Phaser.Math.Linear(this.panEndCamX, liveCamTargetX, eased);
          panFocusX = Phaser.Math.Linear(this.panTargetWorldX, liveFocusX, eased);
        } else {
          this.camFloatX = liveCamTargetX;
          panFocusX = liveFocusX;
          this.panActive = false;
        }
      } else {
        this.camFloatX = Phaser.Math.Linear(this.camFloatX, liveCamTargetX, Math.min(1, dt * 5.2));
      }
    }
    this.cameras.main.scrollX = Math.round(this.camFloatX);

    // Portrait mobile zoom-pan: when #stage is wider than #stage-frame (50dvh zoomed 16:9),
    // smoothly translate #stage horizontally to keep player, intro pan, or gate pan cleanly centered!
    if (introProg !== null) {
      if (this.stageEl && this.stageFrameEl) {
        const frameW = this.stageFrameEl.clientWidth;
        const stageW = this.stageEl.clientWidth;
        if (stageW > frameW + 2) {
          const minPan = frameW - stageW;
          const startPan = this.computePortraitPan(this.introStartFocusX, Math.round(this.introStartX)) ?? 0;
          this.portraitPanX = Phaser.Math.Linear(startPan, minPan, introProg);
          this.stageEl.style.transform = `translate3d(${Math.round(this.portraitPanX)}px, 0, 0)`;
        } else if (this.stageEl.style.transform) {
          this.portraitPanX = 0;
          this.stageEl.style.transform = '';
        }
      }
    } else if (panFocusX !== null) {
      this.applyPortraitPanForFocus(panFocusX, true);
    } else {
      this.applyPortraitPanForFocus(liveFocusX, false, dt);
    }

    // Keep all static world labels projected cleanly through the scrolling camera
    for (const item of this.anchoredLabels) {
      item.handle.setWorldPos(item.worldX, item.worldY, this.cameras.main);
    }

    this.lighting.update(time);
    this.focusGfx.clear();
    this.cableGfx.clear();
    return true;
  }

  /**
   * Draws a clear physical cause-and-effect conduit cable linking a mechanism to a gate.
   */
  protected drawCausalCable(points: Array<[number, number]>, active: boolean): void {
    if (points.length < 2) return;
    const drawPath = () => {
      this.cableGfx.beginPath();
      this.cableGfx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) {
        this.cableGfx.lineTo(points[i][0], points[i][1]);
      }
      this.cableGfx.strokePath();
    };
    // Dark structural casing
    this.cableGfx.lineStyle(4, 0x0f172a, 0.85);
    drawPath();
    // Functional accent core: coral red (locked) -> emerald green (active)
    this.cableGfx.lineStyle(2, active ? 0x10b981 : 0xef4444, active ? 1 : 0.78);
    drawPath();
  }

  /**
   * Draws a crisp pixel-art corner bracket around the single object
   * that pressing USAR / E will act on right now.
   */
  protected drawFocusBracket(
    x: number,
    y: number,
    w: number,
    h: number,
    color = 0x38bdf8
  ): void {
    const hw = w / 2 + 3;
    const hh = h / 2 + 3;
    const arm = 5;
    const left = Math.round(x - hw);
    const right = Math.round(x + hw);
    const top = Math.round(y - hh);
    const bottom = Math.round(y + hh);

    this.focusGfx.lineStyle(3, 0x0f172a, 0.9);
    this.strokeCorners(left, right, top, bottom, arm);
    this.focusGfx.lineStyle(1.5, color, 1);
    this.strokeCorners(left, right, top, bottom, arm);
  }

  private strokeCorners(
    left: number,
    right: number,
    top: number,
    bottom: number,
    arm: number
  ): void {
    this.focusGfx.lineBetween(left, top, left + arm, top);
    this.focusGfx.lineBetween(left, top, left, top + arm);
    this.focusGfx.lineBetween(right, top, right - arm, top);
    this.focusGfx.lineBetween(right, top, right, top + arm);
    this.focusGfx.lineBetween(left, bottom, left + arm, bottom);
    this.focusGfx.lineBetween(left, bottom, left, bottom - arm);
    this.focusGfx.lineBetween(right, bottom, right - arm, bottom);
    this.focusGfx.lineBetween(right, bottom, right, bottom - arm);
  }

  protected finishRoom(): void {
    if (this.roomDone) return;
    this.roomDone = true;
    progress.markRoomCompleted(this.roomMeta.id);
    sfx.success();
    burstParticles(
      this,
      this.player.sprite.x,
      this.player.centerY,
      0x34d399,
      24,
      32,
      46
    );
    const nextRoom = this.roomMeta.nextRoom;
    this.hud.showComplete(
      nextRoom ? () => this.scene.start(getSceneForRoom(nextRoom)) : undefined,
      () => this.scene.restart()
    );
  }
}
