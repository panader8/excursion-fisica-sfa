import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

const WORLD_WIDTH = 520;
const FLOOR_Y = 148;
const DIAL_X = 78;
const STRING_LEFT = 128;
const STRING_RIGHT = 388;
const STRING_Y = 84;
const STRING_LEN_M = 6; // L = 6 m, v = 12 m/s -> fundamental f1 = 1 Hz (1 panza), f2 = 2 Hz (2 panzas), f3 = 3 Hz (3 panzas)!
const TARGET_MODE = 3; // 3 antinodes (panzas), 4 nodes
const GATE_X = 468;

const MODES = [1, 2, 3, 4]; // Harmonic modes n = 1..4 (f = 1..4 Hz)

export class Room24StandingWaveScene extends BaseRoomScene {
  private modeIdx = 0; // Starts at n = 1 (1 panza / 2 nodos)
  private oscTime = 0;
  private holdTimer = 0;
  private unlocked = false;
  private gateOpen = false;

  private stringGfx!: Phaser.GameObjects.Graphics;
  private dialLabel!: WorldLabelHandle;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_4);
  }

  public create(): void {
    this.modeIdx = 0;
    this.oscTime = 0;
    this.holdTimer = 0;
    this.unlocked = false;
    this.gateOpen = false;

    this.initRoomBase({
      roomId: '2.4',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#1b223c',
      player: { x: 28, y: FLOOR_Y - 12 }
    });

    this.drawAcousticLabBackground();

    // BAND 3: Acoustic lab floor
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x3b445e, 0x8f9bb8, 0xe2e8f0, false);

    // Two fixed steel anchor posts holding the taut standing-wave string
    const posts = this.add.graphics().setDepth(12);
    for (const px of [STRING_LEFT, STRING_RIGHT]) {
      posts.fillStyle(0x0f172a, 1).fillRect(px - 5, STRING_Y - 26, 10, FLOOR_Y - (STRING_Y - 26));
      posts.fillStyle(0x64748b, 1).fillRect(px - 3, STRING_Y - 24, 6, FLOOR_Y - (STRING_Y - 24));
      posts.fillStyle(0xf97316, 1).fillCircle(px, STRING_Y, 4); // Fixed end node clamp
    }

    // Frequency generator dial console on left
    const dial = this.add.graphics().setDepth(12);
    dial.fillStyle(0x0f172a, 1).fillRect(DIAL_X - 14, FLOOR_Y - 24, 28, 24);
    dial.fillStyle(0x334155, 1).fillRect(DIAL_X - 12, FLOOR_Y - 22, 24, 20);
    dial.fillStyle(0x38bdf8, 1).fillRect(DIAL_X - 8, FLOOR_Y - 16, 16, 8);
    dial.fillStyle(0xe0f2fe, 0.85).fillRect(DIAL_X - 6, FLOOR_Y - 14, 6, 2);

    this.dialLabel = overlay.createWorldLabel('Frecuencia: 1 Hz', DIAL_X, FLOOR_Y - 36, 'crate');
    this.dialLabel.setOnClick(() => this.cycleMode());
    this.add
      .rectangle(DIAL_X, FLOOR_Y - 14, 46, 36, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleMode());

    // Live standing wave renderer
    this.stringGfx = this.add.graphics().setDepth(16);

    // Framed Exit Gate on right
    this.add.image(GATE_X, FLOOR_Y - 27, 'exit_gate_frame').setDepth(15);
    this.gateDoor = this.add.image(GATE_X, FLOOR_Y - 21, 'exit_gate_door').setDepth(14);
    this.physics.add.existing(this.gateDoor, true);
    this.gateBody = this.gateDoor.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.gateDoor);
    this.gateLight = this.lighting.addLight({
      x: GATE_X,
      y: FLOOR_Y - 49,
      color: 0xef4444,
      radius: 26,
      alpha: 0.34
    });
    this.addAnchoredLabel('SALIDA', 498, FLOOR_Y - 24, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawAcousticLabBackground(): void {
    const bg = this.add.graphics().setDepth(0).setScrollFactor(0.25);
    bg.fillStyle(0x181f38, 1).fillRect(-40, 0, WORLD_WIDTH + 120, VIRTUAL_HEIGHT);
    // Acoustic foam wall panels
    for (let px = 16; px < WORLD_WIDTH + 60; px += 52) {
      bg.fillStyle(0x232d52, 0.85).fillRect(px, 24, 42, 92);
      bg.lineStyle(1, 0x344478, 0.6).strokeRect(px, 24, 42, 92);
    }
  }

  private cycleMode(): void {
    if (this.roomDone || this.unlocked) return;
    this.modeIdx = (this.modeIdx + 1) % MODES.length;
    this.holdTimer = 0;
    sfx.switchClick();
    burstParticles(this, DIAL_X, FLOOR_Y - 14, 0x38bdf8, 8, 16);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    const px = this.player.sprite.x;
    const nearDial = !this.unlocked && Math.abs(px - DIAL_X) < 32;
    if (this.player.input.consumeUsePressed() && nearDial) {
      this.cycleMode();
    }

    const modeN = MODES[this.modeIdx]; // 1..4 panzas (f = 1..4 Hz)
    const nodesCount = modeN + 1;
    const isTarget = modeN === TARGET_MODE;

    this.oscTime += dt;
    const span = STRING_RIGHT - STRING_LEFT;
    const maxAmpPx = 22;
    const cosT = Math.cos(this.oscTime * modeN * 3.8);

    this.stringGfx.clear();

    // Dashed centerline (equilibrium axis)
    this.stringGfx.lineStyle(1, 0x94a3b8, 0.35);
    for (let x = STRING_LEFT; x < STRING_RIGHT; x += 8) {
      this.stringGfx.lineBetween(x, STRING_Y, Math.min(STRING_RIGHT, x + 4), STRING_Y);
    }

    // 3 Target Antinode Sensors placed at 1/6, 3/6, 5/6 of the string (matching 3-panza mode!)
    const sensorFracs = [1 / 6, 3 / 6, 5 / 6];
    for (const frac of sensorFracs) {
      const sx = STRING_LEFT + frac * span;
      const sy = STRING_Y - maxAmpPx - 4;
      const ampAtSensor = Math.abs(Math.sin(modeN * Math.PI * frac));
      const hit = ampAtSensor > 0.92;
      this.stringGfx.fillStyle(0x0f172a, 1).fillRect(sx - 8, sy - 4, 16, 7);
      this.stringGfx.fillStyle(hit || this.unlocked ? 0x10b981 : 0xef4444, 1).fillRect(sx - 6, sy - 3, 12, 5);
    }

    // Standing wave envelope (subtle ghost curves showing the "panzas")
    for (const sign of [-1, 1]) {
      this.stringGfx.lineStyle(1.2, isTarget || this.unlocked ? 0x34d399 : 0x38bdf8, 0.38);
      this.stringGfx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const u = i / 64;
        const x = STRING_LEFT + u * span;
        const y = STRING_Y - sign * Math.sin(modeN * Math.PI * u) * maxAmpPx;
        if (i === 0) this.stringGfx.moveTo(x, y);
        else this.stringGfx.lineTo(x, y);
      }
      this.stringGfx.strokePath();
    }

    // Live vibrating main string
    this.stringGfx.lineStyle(3, isTarget || this.unlocked ? 0x6ee7b7 : 0xfef08a, 1);
    this.stringGfx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const u = i / 64;
      const x = STRING_LEFT + u * span;
      const y = STRING_Y - Math.sin(modeN * Math.PI * u) * maxAmpPx * cosT;
      if (i === 0) this.stringGfx.moveTo(x, y);
      else this.stringGfx.lineTo(x, y);
    }
    this.stringGfx.strokePath();

    // Crisp orange markers on EVERY NODE (completely stationary points!)
    for (let k = 0; k <= modeN; k++) {
      const nx = STRING_LEFT + (k / modeN) * span;
      this.stringGfx.fillStyle(0x0f172a, 1).fillCircle(nx, STRING_Y, 5);
      this.stringGfx.fillStyle(0xf97316, 1).fillCircle(nx, STRING_Y, 3.2);
    }

    // Causal cable from right anchor post -> exit gate
    this.drawCausalCable(
      [
        [STRING_RIGHT, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y - 2]
      ],
      this.unlocked
    );

    if (!this.unlocked && isTarget) {
      this.holdTimer += dt;
      if (this.holdTimer >= 0.75) {
        this.unlocked = true;
        sfx.switchClick();
        this.shakeMicro(0.005, 110);
        for (const frac of sensorFracs) {
          burstParticles(this, STRING_LEFT + frac * span, STRING_Y - maxAmpPx, 0x10b981, 12, 22);
        }
        this.panCameraBriefly(GATE_X, 900);

        if (!this.gateOpen) {
          this.gateOpen = true;
          this.tweens.add({
            targets: this.gateDoor,
            scaleY: 0.12,
            y: FLOOR_Y - 40,
            duration: 420,
            ease: 'Quad.easeOut'
          });
          this.gateBody.enable = false;
          this.gateLight.setColor(0x10b981);
        }
      }
    }

    const cam = this.cameras.main;
    this.dialLabel.setText(`f = ${modeN} Hz`);
    this.dialLabel.setWorldPos(DIAL_X, FLOOR_Y - 36, cam);
    this.dialLabel.setVariant(this.unlocked ? 'ok' : nearDial ? 'active' : 'crate');
    this.dialLabel.setFocused(nearDial);
    if (nearDial) this.drawFocusBracket(DIAL_X, FLOOR_Y - 12, 30, 26, 0x38bdf8);

    this.hud.setTechBoard([
      { text: `Cuerda: L = ${STRING_LEN_M} m`, tone: 'dim' },
      { text: `f = ${modeN} Hz`, tone: isTarget ? 'ok' : 'accent' },
      {
        text: `Antinodos (panzas): ${modeN}${isTarget ? ' ✓' : ' (Meta: 3)'}`,
        tone: isTarget ? 'ok' : 'vector'
      },
      { text: `Nodos quietos: ${nodesCount}`, tone: isTarget ? 'ok' : 'accent' }
    ]);

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 478) {
      this.finishRoom();
    }
  }
}
