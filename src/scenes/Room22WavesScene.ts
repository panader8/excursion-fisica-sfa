import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

interface BuoyPlatform {
  x: number;
  y: number;
  prevY: number;
  collider: Phaser.GameObjects.Rectangle;
  body: Phaser.Physics.Arcade.StaticBody;
}

const WORLD_WIDTH = 540;
const LEFT_DOCK_Y = 142;
const RIGHT_DOCK_Y = 116; // 26 px higher than left dock -> requires A = 1,5 m crests to jump onto!
const WATER_LEFT = 172;
const WATER_RIGHT = 388;
const WATER_SURFACE_Y = 148;

// Constant wave speed in Paraná channel: v = 6 m/s (18 px = 1 m -> 3 m = 54 px!)
const WAVE_SPEED_MS = 6;
const PX_PER_METER = 18;
const FREQ_OPTIONS = [1, 2, 3, 4]; // Hz -> λ = 6 m, 3 m, 2 m, 1,5 m
const AMP_OPTIONS = [0.5, 1.0, 1.5]; // m -> visual 5 px, 11 px, 18 px

const FREQ_CONSOLE_X = 72;
const AMP_CONSOLE_X = 134;
// 3 rideable buoys spaced EXACTLY 3 m (54 px) apart -> move vertically ONLY (energy without matter!)
const BUOY_XS = [216, 270, 324];
const GATE_X = 484;

export class Room22WavesScene extends BaseRoomScene {
  private freqIdx = 0; // Starts at f = 1 Hz (λ = 6 m, buoys out of phase)
  private ampIdx = 0; // Starts at A = 0,5 m (too low to reach elevated right pier)
  private waveTime = 0;

  private buoys: BuoyPlatform[] = [];
  private waveGfx!: Phaser.GameObjects.Graphics;
  private freqLabel!: WorldLabelHandle;
  private ampLabel!: WorldLabelHandle;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;
  private gateOpen = false;

  constructor() {
    super(SCENE_KEYS.ROOM_2_2);
  }

  public create(): void {
    this.freqIdx = 0;
    this.ampIdx = 0;
    this.waveTime = 0;
    this.buoys = [];
    this.gateOpen = false;

    this.initRoomBase({
      roomId: '2.2',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#7ebde3',
      player: { x: 26, y: LEFT_DOCK_Y - 12 }
    });

    this.drawRamblaBackground();

    // BAND 3: Left pier (low) & Right pier (elevated so you MUST use wave crests to climb!)
    this.addSolidPlatform(0, LEFT_DOCK_Y, WATER_LEFT, VIRTUAL_HEIGHT - LEFT_DOCK_Y, 0x3b4d63, 0x7c93b0, 0xcbd5e1, false);
    this.addSolidPlatform(WATER_RIGHT, RIGHT_DOCK_Y, WORLD_WIDTH - WATER_RIGHT, VIRTUAL_HEIGHT - RIGHT_DOCK_Y, 0x3b4d63, 0x7c93b0, 0xcbd5e1, false);

    // Create 3 rideable floating buoy platforms (32x8 one-way platforms moving strictly up & down!)
    for (const bx of BUOY_XS) {
      const col = this.add.rectangle(bx, WATER_SURFACE_Y, 32, 8, 0x000000, 0).setDepth(14);
      this.physics.add.existing(col, true);
      const body = col.body as Phaser.Physics.Arcade.StaticBody;
      body.checkCollision.down = false;
      body.checkCollision.left = false;
      body.checkCollision.right = false;
      body.checkCollision.up = true;
      this.physics.add.collider(this.player.sprite, col);
      this.buoys.push({ x: bx, y: WATER_SURFACE_Y, prevY: WATER_SURFACE_Y, collider: col, body });
    }

    this.waveGfx = this.add.graphics().setDepth(15);

    // Console 1: Frequency dial (f -> λ = v / f)
    this.drawDialConsole(FREQ_CONSOLE_X, LEFT_DOCK_Y, 0x38bdf8);
    this.freqLabel = overlay.createWorldLabel('f = 1 Hz', FREQ_CONSOLE_X, LEFT_DOCK_Y - 34, 'crate');
    this.freqLabel.setOnClick(() => this.cycleFreq());
    this.add
      .rectangle(FREQ_CONSOLE_X, LEFT_DOCK_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleFreq());

    // Console 2: Amplitude dial (A -> height/energy without changing v!)
    this.drawDialConsole(AMP_CONSOLE_X, LEFT_DOCK_Y, 0xf59e0b);
    this.ampLabel = overlay.createWorldLabel('A = 0,5 m', AMP_CONSOLE_X, LEFT_DOCK_Y - 50, 'crate');
    this.ampLabel.setOnClick(() => this.cycleAmp());
    this.add
      .rectangle(AMP_CONSOLE_X, LEFT_DOCK_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleAmp());

    // Subtle distance cue between buoys (3 m)
    this.addAnchoredLabel('Boyas cada 3 m', 270, 92, 'dim');

    // Openable Exit Gate on elevated right pier (opens automatically once player reaches the right pier!)
    this.add.image(GATE_X, RIGHT_DOCK_Y - 27, 'exit_gate_frame').setDepth(15);
    this.gateDoor = this.add.image(GATE_X, RIGHT_DOCK_Y - 21, 'exit_gate_door').setDepth(14);
    this.physics.add.existing(this.gateDoor, true);
    this.gateBody = this.gateDoor.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.gateDoor);
    this.gateLight = this.lighting.addLight({
      x: GATE_X,
      y: RIGHT_DOCK_Y - 49,
      color: 0xef4444,
      radius: 26,
      alpha: 0.34
    });
    this.addAnchoredLabel('SALIDA', 514, RIGHT_DOCK_Y - 24, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawRamblaBackground(): void {
    const sky = this.add.graphics().setDepth(0).setScrollFactor(0.15);
    const bands = [0x4c96cc, 0x67acdb, 0x85c1e8, 0xa8d6f3, 0xcbe8fa];
    bands.forEach((c, i) => sky.fillStyle(c, 1).fillRect(-40, i * 24, WORLD_WIDTH + 120, 26));
    sky.fillStyle(0xfef9c3, 1).fillCircle(360, 28, 12);
    sky.fillStyle(0xffffff, 0.85);
    for (const [cx, cy, cw] of [
      [48, 28, 36],
      [182, 20, 44],
      [296, 34, 32],
      [424, 24, 38]
    ]) {
      sky.fillRect(cx, cy, cw, 6);
      sky.fillRect(cx + 6, cy - 4, cw - 12, 5);
    }

    const islands = this.add.graphics().setDepth(2).setScrollFactor(0.45);
    islands.fillStyle(0x4a7c59, 0.85).fillRect(40, 114, 120, 20);
    islands.fillStyle(0x5b926b, 0.85).fillEllipse(100, 114, 130, 16);
    islands.fillStyle(0x4a7c59, 0.85).fillRect(240, 116, 180, 20);
    islands.fillStyle(0x639e74, 0.85).fillEllipse(330, 116, 190, 16);
  }

  private drawDialConsole(x: number, dockY: number, accent: number): void {
    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x0f172a, 1).fillRect(x - 13, dockY - 22, 26, 22);
    g.fillStyle(0x334155, 1).fillRect(x - 11, dockY - 20, 22, 18);
    g.fillStyle(accent, 1).fillRect(x - 8, dockY - 14, 16, 7);
    g.fillStyle(0xf8fafc, 0.8).fillRect(x - 6, dockY - 12, 5, 2);
  }

  private cycleFreq(): void {
    if (this.roomDone) return;
    this.freqIdx = (this.freqIdx + 1) % FREQ_OPTIONS.length;
    sfx.switchClick();
    burstParticles(this, FREQ_CONSOLE_X, LEFT_DOCK_Y - 14, 0x38bdf8, 8, 16);
  }

  private cycleAmp(): void {
    if (this.roomDone) return;
    this.ampIdx = (this.ampIdx + 1) % AMP_OPTIONS.length;
    sfx.switchClick();
    burstParticles(this, AMP_CONSOLE_X, LEFT_DOCK_Y - 14, 0xfbbf24, 8, 16);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const nearFreq = Math.abs(px - FREQ_CONSOLE_X) < 28 && Math.abs(py - LEFT_DOCK_Y) < 28;
    const nearAmp = !nearFreq && Math.abs(px - AMP_CONSOLE_X) < 28 && Math.abs(py - LEFT_DOCK_Y) < 28;

    if (this.player.input.consumeUsePressed()) {
      if (nearFreq) this.cycleFreq();
      else if (nearAmp) this.cycleAmp();
    }

    // Friendly instant water rescue
    if (this.player.sprite.y > VIRTUAL_HEIGHT - 8) {
      sfx.splash();
      this.player.sprite.setPosition(34, LEFT_DOCK_Y - 14);
      (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }

    const freqHz = FREQ_OPTIONS[this.freqIdx];
    const ampM = AMP_OPTIONS[this.ampIdx];
    const lambdaM = WAVE_SPEED_MS / freqHz;
    const lambdaPx = lambdaM * PX_PER_METER;
    const ampPx = ampM === 0.5 ? 5 : ampM === 1.0 ? 11 : 18;

    // Gentle visually readable wave time (so player can comfortably jump buoy-to-buoy!)
    this.waveTime += dt * 0.55;
    const k = (Math.PI * 2) / lambdaPx;
    const omega = Math.PI * 2 * freqHz;

    const waveY = (x: number) => WATER_SURFACE_Y - Math.sin(k * (x - BUOY_XS[0]) - omega * this.waveTime) * ampPx;

    // Update each floating buoy platform (strictly vertical oscillation, never pushed sideways!)
    const pBody = this.player.sprite.body as Phaser.Physics.Arcade.Body;
    for (const b of this.buoys) {
      b.y = waveY(b.x);
      const dy = b.y - b.prevY;
      const standing =
        pBody.blocked.down &&
        Math.abs(this.player.sprite.x - b.x) <= 20 &&
        Math.abs(this.player.sprite.y + 8 - b.prevY) <= 12;
      if (standing) {
        this.player.sprite.y += dy;
      }
      b.collider.setPosition(b.x, b.y);
      b.body.updateFromGameObject();
      b.prevY = b.y;
    }

    // Draw live sinusoidal river water & 3 floating buoy platforms
    this.waveGfx.clear();
    this.waveGfx.fillStyle(0x0e7490, 0.84);
    this.waveGfx.beginPath();
    this.waveGfx.moveTo(WATER_LEFT, VIRTUAL_HEIGHT);
    for (let x = WATER_LEFT; x <= WATER_RIGHT; x += 4) {
      this.waveGfx.lineTo(x, waveY(x));
    }
    this.waveGfx.lineTo(WATER_RIGHT, VIRTUAL_HEIGHT);
    this.waveGfx.closePath();
    this.waveGfx.fillPath();

    this.waveGfx.lineStyle(2, 0xbae6fd, 0.95);
    this.waveGfx.beginPath();
    for (let x = WATER_LEFT; x <= WATER_RIGHT; x += 4) {
      const y = waveY(x);
      if (x === WATER_LEFT) this.waveGfx.moveTo(x, y);
      else this.waveGfx.lineTo(x, y);
    }
    this.waveGfx.strokePath();

    const inSync = Math.abs(lambdaM - 3) < 0.05;
    for (const b of this.buoys) {
      // Vertical anchor chain proving buoy never drifts horizontally!
      this.waveGfx.lineStyle(1.5, 0x94a3b8, 0.55).lineBetween(b.x, b.y + 4, b.x, VIRTUAL_HEIGHT);
      // Wide friendly orange/white buoy raft platform (32x8)
      this.waveGfx.fillStyle(0x0f172a, 1).fillRect(b.x - 16, b.y - 4, 32, 8);
      this.waveGfx.fillStyle(inSync && ampM >= 1.5 ? 0x10b981 : 0xf97316, 1).fillRect(b.x - 15, b.y - 3, 30, 6);
      this.waveGfx.fillStyle(0xffffff, 0.92).fillRect(b.x - 14, b.y - 3, 28, 2);
    }

    // Open right exit gate once player successfully platforms across onto the elevated right pier!
    const onRightPier = this.player.sprite.x >= WATER_RIGHT + 6 && this.player.sprite.y <= RIGHT_DOCK_Y + 4;
    if (!this.gateOpen && onRightPier) {
      this.gateOpen = true;
      sfx.switchClick();
      burstParticles(this, GATE_X, RIGHT_DOCK_Y - 24, 0x10b981, 18, 22);
      this.tweens.add({
        targets: this.gateDoor,
        scaleY: 0.12,
        y: RIGHT_DOCK_Y - 40,
        duration: 360,
        ease: 'Quad.easeOut'
      });
      this.gateBody.enable = false;
      this.gateLight.setColor(0x10b981);
    }

    this.drawCausalCable(
      [
        [WATER_RIGHT + 6, RIGHT_DOCK_Y + 6],
        [GATE_X, RIGHT_DOCK_Y + 6],
        [GATE_X, RIGHT_DOCK_Y - 2]
      ],
      this.gateOpen
    );

    const cam = this.cameras.main;
    const fmtAmp = ampM.toFixed(1).replace('.', ',');
    const fmtLambda = Number.isInteger(lambdaM) ? `${lambdaM}` : lambdaM.toFixed(1).replace('.', ',');

    this.freqLabel.setText(`f = ${freqHz} Hz`);
    this.freqLabel.setWorldPos(FREQ_CONSOLE_X, LEFT_DOCK_Y - 34, cam);
    this.freqLabel.setVariant(nearFreq ? 'active' : 'crate');
    this.freqLabel.setFocused(nearFreq);
    if (nearFreq) this.drawFocusBracket(FREQ_CONSOLE_X, LEFT_DOCK_Y - 12, 28, 24, 0x38bdf8);

    this.ampLabel.setText(`A = ${fmtAmp} m`);
    this.ampLabel.setWorldPos(AMP_CONSOLE_X, LEFT_DOCK_Y - 50, cam);
    this.ampLabel.setVariant(nearAmp ? 'active' : 'crate');
    this.ampLabel.setFocused(nearAmp);
    if (nearAmp) this.drawFocusBracket(AMP_CONSOLE_X, LEFT_DOCK_Y - 12, 28, 24, 0xfbbf24);

    this.hud.setTechBoard([
      { text: 'Agua: v = 6 m/s (cte.)', tone: 'dim' },
      { text: `f = ${freqHz} Hz`, tone: 'accent' },
      { text: `λ = ${fmtLambda} m${inSync ? ' ✓' : ''}`, tone: inSync ? 'ok' : 'vector' },
      { text: `A = ${fmtAmp} m${ampM >= 1.5 ? ' ✓' : ''}`, tone: ampM >= 1.5 ? 'ok' : 'accent' }
    ]);

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 494) {
      this.finishRoom();
    }
  }
}
