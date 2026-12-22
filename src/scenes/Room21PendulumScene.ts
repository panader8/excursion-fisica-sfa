import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

interface LengthOption {
  label: string;
  lengthM: number;
  periodS: number;
  visualPx: number;
}

const WORLD_WIDTH = 520;
const FLOOR_Y = 148;
const PIVOT_X = 248;
const PIVOT_Y = 38;
const MASS_CONSOLE_X = 118;
const LEN_CONSOLE_X = 356;
const GATE_X = 468;

// Exact pendulum period scaling: T = 2 * sqrt(L) (for g ≈ pi^2 ≈ 9.87 m/s²)
const LENGTH_OPTIONS: LengthOption[] = [
  { label: '0,25 m', lengthM: 0.25, periodS: 1.0, visualPx: 36 },
  { label: '1,00 m', lengthM: 1.0, periodS: 2.0, visualPx: 58 },
  { label: '2,25 m', lengthM: 2.25, periodS: 3.0, visualPx: 78 },
  { label: '4,00 m', lengthM: 4.0, periodS: 4.0, visualPx: 94 }
];

const MASS_OPTIONS_G = [50, 500];

export class Room21PendulumScene extends BaseRoomScene {
  private massIdx = 0;
  private lengthIdx = 2; // Starts slow at L = 2,25 m (T = 3 s, f = 0,33 Hz)
  private phaseRad = 0;
  private syncTimer = 0;
  private unlocked = false;
  private gateOpen = false;
  private massHintFlash = 0;

  private pendulumGfx!: Phaser.GameObjects.Graphics;
  private gearGfx!: Phaser.GameObjects.Graphics;
  private massLabel!: WorldLabelHandle;
  private lenLabel!: WorldLabelHandle;

  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_1);
  }

  public create(): void {
    this.massIdx = 0;
    this.lengthIdx = 2;
    this.phaseRad = 0;
    this.syncTimer = 0;
    this.unlocked = false;
    this.gateOpen = false;
    this.massHintFlash = 0;

    this.initRoomBase({
      roomId: '2.1',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#261f33',
      player: { x: 32, y: FLOOR_Y - 12 }
    });

    this.drawWorkshopBackground();

    // BAND 3: Warm wooden clockmaker workshop floor
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x5c3d2e, 0x9c6b4e, 0xd4a373, false);

    // Subtle floor planks
    const planks = this.add.graphics().setDepth(10);
    planks.fillStyle(0x3f281d, 0.65);
    for (let px = 28; px < WORLD_WIDTH; px += 34) {
      planks.fillRect(px, FLOOR_Y + 5, 1, VIRTUAL_HEIGHT - FLOOR_Y - 5);
    }

    // Animated background clock gears & live pendulum graphics
    this.gearGfx = this.add.graphics().setDepth(5);
    this.pendulumGfx = this.add.graphics().setDepth(16);

    // Console 1: Mass selector (50 g vs 500 g — Golden Rule decoy: visually identical bob, T never changes!)
    this.drawConsoleSprite(MASS_CONSOLE_X, FLOOR_Y, 0xf59e0b);
    this.massLabel = overlay.createWorldLabel('Cambiar pesa: 50 g', MASS_CONSOLE_X, FLOOR_Y - 34, 'crate');
    this.massLabel.setOnClick(() => this.cycleMass());
    const massZone = this.add
      .rectangle(MASS_CONSOLE_X, FLOOR_Y - 16, 46, 36, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true });
    massZone.on('pointerdown', () => this.cycleMass());

    // Console 2: String length pulley regulator (L = 0,25 m .. 4,00 m)
    this.drawConsoleSprite(LEN_CONSOLE_X, FLOOR_Y, 0x38bdf8);
    this.lenLabel = overlay.createWorldLabel('Largo hilo: 2,25 m', LEN_CONSOLE_X, FLOOR_Y - 34, 'crate');
    this.lenLabel.setOnClick(() => this.cycleLength());
    const lenZone = this.add
      .rectangle(LEN_CONSOLE_X, FLOOR_Y - 16, 46, 36, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true });
    lenZone.on('pointerdown', () => this.cycleLength());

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

  private drawWorkshopBackground(): void {
    const bg = this.add.graphics().setDepth(0).setScrollFactor(0.25);
    bg.fillStyle(0x231b30, 1).fillRect(-40, 0, WORLD_WIDTH + 120, VIRTUAL_HEIGHT);
    bg.fillStyle(0x2f2440, 1).fillRect(-40, 20, WORLD_WIDTH + 120, 128);
    // Tall arched clockmaker windows letting in soft twilight blue light
    for (const wx of [62, 180, 316, 434]) {
      bg.fillStyle(0x161122, 1).fillRect(wx - 2, 26, 36, 76);
      bg.fillStyle(0x3b4d78, 0.75).fillRect(wx, 28, 32, 72);
      bg.fillStyle(0x6482b8, 0.35).fillRect(wx + 4, 32, 10, 64);
      bg.fillStyle(0x161122, 1).fillRect(wx + 15, 28, 2, 72);
      bg.fillStyle(0x161122, 1).fillRect(wx, 62, 32, 2);
    }

    // Grandfather clock wooden tower housing behind the pendulum
    const clock = this.add.graphics().setDepth(4);
    clock.fillStyle(0x0f172a, 1).fillRect(PIVOT_X - 42, 14, 84, FLOOR_Y - 14);
    clock.fillStyle(0x4a2f22, 1).fillRect(PIVOT_X - 40, 16, 80, FLOOR_Y - 16);
    clock.fillStyle(0x2a1b14, 1).fillRect(PIVOT_X - 32, 36, 64, FLOOR_Y - 40);
    // Clock dial bezel at top
    clock.fillStyle(0xd97706, 1).fillCircle(PIVOT_X, 26, 14);
    clock.fillStyle(0xfef3c7, 1).fillCircle(PIVOT_X, 26, 11);
    clock.fillStyle(0x0f172a, 1).fillRect(PIVOT_X - 1, 18, 2, 9);
    clock.fillStyle(0x0f172a, 1).fillRect(PIVOT_X, 25, 6, 2);
    // Pivot brass bracket
    clock.fillStyle(0xfbbf24, 1).fillRect(PIVOT_X - 8, PIVOT_Y - 3, 16, 5);
  }

  private drawConsoleSprite(x: number, floorY: number, accentColor: number): void {
    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x0f172a, 1).fillRect(x - 14, floorY - 22, 28, 22);
    g.fillStyle(0x334155, 1).fillRect(x - 12, floorY - 20, 24, 18);
    g.fillStyle(0x64748b, 1).fillRect(x - 11, floorY - 19, 22, 3);
    g.fillStyle(accentColor, 1).fillRect(x - 8, floorY - 13, 16, 6);
    g.fillStyle(0xffffff, 0.7).fillRect(x - 7, floorY - 12, 6, 2);
  }

  private cycleMass(): void {
    if (this.roomDone || this.unlocked) return;
    this.massIdx = (this.massIdx + 1) % MASS_OPTIONS_G.length;
    this.massHintFlash = 2.6;
    sfx.switchClick();
    burstParticles(this, MASS_CONSOLE_X, FLOOR_Y - 14, 0xfbbf24, 8, 16);
  }

  private cycleLength(): void {
    if (this.roomDone || this.unlocked) return;
    this.lengthIdx = (this.lengthIdx + 1) % LENGTH_OPTIONS.length;
    this.syncTimer = 0;
    sfx.switchClick();
    burstParticles(this, LEN_CONSOLE_X, FLOOR_Y - 14, 0x38bdf8, 8, 16);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    if (this.massHintFlash > 0) this.massHintFlash -= dt;

    const px = this.player.sprite.x;
    const nearMass = !this.unlocked && Math.abs(px - MASS_CONSOLE_X) < 30;
    const nearLen = !this.unlocked && !nearMass && Math.abs(px - LEN_CONSOLE_X) < 30;

    if (this.player.input.consumeUsePressed()) {
      if (nearMass) this.cycleMass();
      else if (nearLen) this.cycleLength();
    }

    const opt = LENGTH_OPTIONS[this.lengthIdx];
    const massG = MASS_OPTIONS_G[this.massIdx];
    const freqHz = 1 / opt.periodS;
    const isTarget = Math.abs(freqHz - 0.5) < 0.01;

    // Advance true harmonic oscillation angle based ONLY on period T (mass has ZERO effect!)
    const omega = (Math.PI * 2) / opt.periodS;
    this.phaseRad += omega * dt;
    const maxAngle = 0.42;
    const theta = Math.sin(this.phaseRad) * maxAngle;

    const bobX = PIVOT_X + Math.sin(theta) * opt.visualPx;
    const bobY = PIVOT_Y + Math.cos(theta) * opt.visualPx;

    // Draw slowly turning brass gear inside clock tower
    this.gearGfx.clear();
    const gx = PIVOT_X;
    const gy = PIVOT_Y + 34;
    this.gearGfx.lineStyle(2, 0x78562b, 0.55);
    this.gearGfx.strokeCircle(gx, gy, 16);
    for (let i = 0; i < 8; i++) {
      const a = this.phaseRad * 0.25 + (i * Math.PI) / 4;
      this.gearGfx.lineBetween(gx + Math.cos(a) * 14, gy + Math.sin(a) * 14, gx + Math.cos(a) * 20, gy + Math.sin(a) * 20);
    }

    // Draw pendulum string & strictly neutral identical bob (same size whether 50 g or 500 g!)
    this.pendulumGfx.clear();
    // Equilibrium dashed centerline
    this.pendulumGfx.lineStyle(1, 0x94a3b8, 0.35);
    for (let y = PIVOT_Y + 6; y < FLOOR_Y - 12; y += 6) {
      this.pendulumGfx.lineBetween(PIVOT_X, y, PIVOT_X, y + 3);
    }
    // Pendulum rod
    const rodColor = this.unlocked || isTarget ? 0x34d399 : 0xe2e8f0;
    this.pendulumGfx.lineStyle(3, 0x0f172a, 0.95).lineBetween(PIVOT_X, PIVOT_Y, bobX, bobY);
    this.pendulumGfx.lineStyle(1.5, rodColor, 1).lineBetween(PIVOT_X, PIVOT_Y, bobX, bobY);
    // Neutral brass bob (strictly identical size for 50 g and 500 g!)
    this.pendulumGfx.fillStyle(0x0f172a, 1).fillCircle(bobX, bobY, 8);
    this.pendulumGfx.fillStyle(isTarget || this.unlocked ? 0x10b981 : 0xf59e0b, 1).fillCircle(bobX, bobY, 6);
    this.pendulumGfx.fillStyle(0xfef3c7, 0.9).fillCircle(bobX - 2, bobY - 2, 2);

    // Sync labels & proximity focus
    const cam = this.cameras.main;
    this.massLabel.setText(`Pesa: ${massG} g`);
    this.massLabel.setWorldPos(MASS_CONSOLE_X, FLOOR_Y - 34, cam);
    this.massLabel.setVariant(nearMass ? 'active' : 'crate');
    this.massLabel.setFocused(nearMass);
    if (nearMass) this.drawFocusBracket(MASS_CONSOLE_X, FLOOR_Y - 12, 30, 26, 0xfbbf24);

    this.lenLabel.setText(`Hilo: ${opt.label}`);
    this.lenLabel.setWorldPos(LEN_CONSOLE_X, FLOOR_Y - 34, cam);
    this.lenLabel.setVariant(nearLen ? 'active' : 'crate');
    this.lenLabel.setFocused(nearLen);
    if (nearLen) this.drawFocusBracket(LEN_CONSOLE_X, FLOOR_Y - 12, 30, 26, 0x38bdf8);

    // Causal cable from clock base -> right exit gate
    this.drawCausalCable(
      [
        [PIVOT_X + 36, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y - 2]
      ],
      this.unlocked
    );

    // Unlock gate once tuned to f = 0,5 Hz (T = 2,0 s) for 0.8s
    if (!this.unlocked && isTarget) {
      this.syncTimer += dt;
      if (this.syncTimer >= 0.8) {
        this.unlocked = true;
        sfx.switchClick();
        this.shakeMicro(0.005, 110);
        burstParticles(this, PIVOT_X, PIVOT_Y + 46, 0x10b981, 20, 24);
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

    const fmtPeriod = opt.periodS.toFixed(1).replace('.', ',');
    const fmtFreq = freqHz.toFixed(2).replace('.', ',');
    this.hud.setTechBoard([
      { text: 'Meta: f = 0,50 Hz', tone: this.unlocked ? 'ok' : 'accent' },
      {
        text: this.massHintFlash > 0 ? `Pesa: ${massG} g (¡T no cambió!)` : `Pesa: ${massG} g`,
        tone: this.massHintFlash > 0 ? 'vector' : 'dim'
      },
      { text: `Hilo: ${opt.label}`, tone: 'accent' },
      { text: `T = ${fmtPeriod} s`, tone: isTarget ? 'ok' : 'vector' },
      { text: `f = ${fmtFreq} Hz${this.unlocked ? ' ✓' : ''}`, tone: isTarget ? 'ok' : 'warn' }
    ]);

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 478) {
      this.finishRoom();
    }
  }
}
