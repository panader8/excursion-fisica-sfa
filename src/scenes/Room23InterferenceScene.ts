import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

const WORLD_WIDTH = 360;
const FLOOR_Y = 148;

// Big high-contrast oscilloscope screen mounted inside the Línea K bus
const SCREEN_X = 176;
const SCREEN_Y = 74;
const SCREEN_W = 152;
const SCREEN_H = 52;

// Two thematic rotary knobs on the bus interior console (step of 2 cm: -6 .. +6 cm)
const KNOB_DOWN_X = 124;
const KNOB_UP_X = 228;
const KNOB_Y = FLOOR_Y - 22;
const MIN_CM = -6;
const MAX_CM = 6;
const STEP_CM = 2;

const DOOR_X = 326;

export class Room23InterferenceScene extends BaseRoomScene {
  private phase: 1 | 2 = 1; // 1 = neutralize +6 cm attack -> 0 cm, 2 = amplify +4 cm signal -> +8 cm
  private emitCm = 0;
  private holdTimer = 0;
  private waveTime = 0;
  private gateOpen = false;
  private busFlashTimer = 0;

  private screenGfx!: Phaser.GameObjects.Graphics;
  private knobsGfx!: Phaser.GameObjects.Graphics;
  private windowSkyGfx!: Phaser.GameObjects.Graphics;
  private downLabel!: WorldLabelHandle;
  private upLabel!: WorldLabelHandle;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_3);
  }

  public create(): void {
    this.phase = 1;
    this.emitCm = 0;
    this.holdTimer = 0;
    this.waveTime = 0;
    this.gateOpen = false;
    this.busFlashTimer = 0;

    this.initRoomBase({
      roomId: '2.3',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#0c3554',
      player: { x: 46, y: FLOOR_Y - 12 }
    });

    this.windowSkyGfx = this.add.graphics().setDepth(1);
    this.drawBusInterior();

    // BAND 3: Non-slip bus aisle floor
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x334155, 0x64748b, 0xcbd5e1, false);

    this.screenGfx = this.add.graphics().setDepth(12);
    this.knobsGfx = this.add.graphics().setDepth(13);

    // Interactive Rotary Knob: Bajar (-2 cm)
    this.downLabel = overlay.createWorldLabel('Bajar (−)', KNOB_DOWN_X, KNOB_Y - 22, 'crate');
    this.downLabel.setOnClick(() => this.adjustEmit(-STEP_CM));
    this.add
      .rectangle(KNOB_DOWN_X, KNOB_Y + 4, 42, 40, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.adjustEmit(-STEP_CM));

    // Interactive Rotary Knob: Subir (+2 cm)
    this.upLabel = overlay.createWorldLabel('Subir (+)', KNOB_UP_X, KNOB_Y - 22, 'crate');
    this.upLabel.setOnClick(() => this.adjustEmit(STEP_CM));
    this.add
      .rectangle(KNOB_UP_X, KNOB_Y + 4, 42, 40, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.adjustEmit(STEP_CM));

    // Front Bus Door (Exit Gate) on right
    this.add.image(DOOR_X, FLOOR_Y - 27, 'exit_gate_frame').setDepth(15);
    this.gateDoor = this.add.image(DOOR_X, FLOOR_Y - 21, 'exit_gate_door').setDepth(14);
    this.physics.add.existing(this.gateDoor, true);
    this.gateBody = this.gateDoor.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.gateDoor);
    this.gateLight = this.lighting.addLight({
      x: DOOR_X,
      y: FLOOR_Y - 49,
      color: 0xef4444,
      radius: 26,
      alpha: 0.34
    });
    this.addAnchoredLabel('SALIDA', DOOR_X - 4, FLOOR_Y - 62, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawBusInterior(): void {
    // BAND 2: Interior walls of Movi Rosario Línea K (celeste + cream/white trim + panoramic windows)
    const wall = this.add.graphics().setDepth(3);
    // Upper ceiling cove & handrail bar
    wall.fillStyle(0x0b2540, 1).fillRect(0, 0, WORLD_WIDTH, 32);
    wall.fillStyle(0xe2e8f0, 1).fillRect(0, 32, WORLD_WIDTH, 8);
    // Horizontal grab rail & hanging straps
    wall.fillStyle(0xfacc15, 0.95).fillRect(10, 42, WORLD_WIDTH - 20, 2);
    for (const hx of [48, 86, 266, 300]) {
      wall.fillStyle(0x0f172a, 1).fillRect(hx, 44, 2, 12);
      wall.fillStyle(0xfacc15, 1).fillRect(hx - 2, 55, 6, 4);
    }

    // Window pillar frames (transparent windows let passing Rosario sky show behind!)
    wall.fillStyle(0x0284c7, 0.92).fillRect(0, 108, WORLD_WIDTH, 40);
    wall.fillStyle(0x7dd3fc, 0.9).fillRect(0, 108, WORLD_WIDTH, 4);
    for (const px of [0, 88, 256, 344]) {
      wall.fillStyle(0xe2e8f0, 0.96).fillRect(px, 38, 16, 72);
      wall.fillStyle(0x94a3b8, 0.8).fillRect(px + 14, 38, 2, 72);
    }

    // Iconic Movi Rosario blue seats on far left & right
    const seats = this.add.graphics().setDepth(5);
    for (const sx of [26, 56, 274]) {
      seats.fillStyle(0x0f172a, 1).fillRect(sx - 10, FLOOR_Y - 26, 18, 26);
      seats.fillStyle(0x0369a1, 1).fillRect(sx - 8, FLOOR_Y - 24, 14, 16);
      seats.fillStyle(0x0284c7, 1).fillRect(sx - 7, FLOOR_Y - 23, 12, 4);
      seats.fillStyle(0x334155, 1).fillRect(sx - 10, FLOOR_Y - 8, 18, 8);
    }

    // Central steel control panel bezel holding the big oscilloscope screen
    const bezel = this.add.graphics().setDepth(6);
    bezel.fillStyle(0x0f172a, 1).fillRect(SCREEN_X - SCREEN_W / 2 - 6, SCREEN_Y - SCREEN_H / 2 - 6, SCREEN_W + 12, SCREEN_H + 12);
    bezel.fillStyle(0x334155, 1).fillRect(SCREEN_X - SCREEN_W / 2 - 4, SCREEN_Y - SCREEN_H / 2 - 4, SCREEN_W + 8, SCREEN_H + 8);
    // Floor console stands for the two rotary knobs
    for (const kx of [KNOB_DOWN_X, KNOB_UP_X]) {
      bezel.fillStyle(0x0f172a, 1).fillRect(kx - 16, KNOB_Y - 12, 32, FLOOR_Y - (KNOB_Y - 12));
      bezel.fillStyle(0x1e293b, 1).fillRect(kx - 14, KNOB_Y - 10, 28, FLOOR_Y - (KNOB_Y - 10));
    }
  }

  private adjustEmit(deltaCm: number): void {
    if (this.roomDone || this.gateOpen) return;
    const next = Phaser.Math.Clamp(this.emitCm + deltaCm, MIN_CM, MAX_CM);
    if (next === this.emitCm) {
      sfx.overload();
      return;
    }
    this.emitCm = next;
    this.holdTimer = 0;
    sfx.switchClick();
    const kx = deltaCm < 0 ? KNOB_DOWN_X : KNOB_UP_X;
    burstParticles(this, kx, KNOB_Y, deltaCm < 0 ? 0x38bdf8 : 0xfbbf24, 6, 14);
  }

  private drawKnob(x: number, y: number, color: number, isDown: boolean): void {
    const g = this.knobsGfx;
    // Outer metal dial housing
    g.fillStyle(0x0f172a, 1).fillCircle(x, y, 12);
    g.fillStyle(0x475569, 1).fillCircle(x, y, 10);
    g.fillStyle(color, 1).fillCircle(x, y, 7);
    // Rotating pointer needle reflecting current emitted value (-6..+6 cm)
    const t = (this.emitCm - MIN_CM) / (MAX_CM - MIN_CM); // 0..1
    const ang = -Math.PI * 1.2 + t * Math.PI * 1.4;
    g.lineStyle(2, 0x0f172a, 1).lineBetween(x, y, x + Math.cos(ang) * 9, y + Math.sin(ang) * 9);
    // Minus or Plus symbol carved on top ring
    g.fillStyle(0xffffff, 0.95).fillRect(x - 3, y - 1, 6, 2);
    if (!isDown) {
      g.fillRect(x - 1, y - 3, 2, 6);
    }
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();
    this.waveTime += dt;
    if (this.busFlashTimer > 0) this.busFlashTimer -= dt;

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const nearDown = !this.gateOpen && Math.abs(px - KNOB_DOWN_X) < 28 && Math.abs(py - FLOOR_Y) < 28;
    const nearUp = !this.gateOpen && !nearDown && Math.abs(px - KNOB_UP_X) < 28 && Math.abs(py - FLOOR_Y) < 28;

    if (this.player.input.consumeUsePressed()) {
      if (nearDown) this.adjustEmit(-STEP_CM);
      else if (nearUp) this.adjustEmit(STEP_CM);
    }

    // Passing twilight Rosario sky visible through the bus windows
    this.windowSkyGfx.clear();
    this.windowSkyGfx.fillStyle(0x1b4d78, 1).fillRect(0, 38, WORLD_WIDTH, 70);
    this.windowSkyGfx.fillStyle(0x286fa3, 0.7).fillRect(0, 74, WORLD_WIDTH, 34);
    // Scrolling distant city silhouette & streetlights
    const scrollOff = (this.waveTime * 28) % 90;
    this.windowSkyGfx.fillStyle(0x0f2d47, 0.9);
    for (let x = -90; x < WORLD_WIDTH + 90; x += 90) {
      const bx = x - scrollOff;
      this.windowSkyGfx.fillRect(bx, 82, 26, 26);
      this.windowSkyGfx.fillRect(bx + 34, 72, 22, 36);
      this.windowSkyGfx.fillStyle(0xfef08a, 0.85).fillRect(bx + 68, 62, 3, 4);
      this.windowSkyGfx.fillStyle(0x0f2d47, 0.9);
    }

    // Wave physics for active phase
    const incomingCm = this.phase === 1 ? 6 : 4;
    const targetResultCm = this.phase === 1 ? 0 : 8;
    const netCm = incomingCm + this.emitCm;
    const isMatched = !this.gateOpen && netCm === targetResultCm;

    if (isMatched) {
      this.holdTimer += dt;
      if (this.holdTimer >= 0.85) {
        this.holdTimer = 0;
        if (this.phase === 1) {
          // Phase 1 cleared! Switch screen to Phase 2 signal wave (+4 cm -> target +8 cm)
          this.phase = 2;
          this.emitCm = 0;
          this.busFlashTimer = 0.45;
          sfx.switchClick();
          this.shakeMicro(0.004, 100);
          burstParticles(this, SCREEN_X, SCREEN_Y, 0x34d399, 20, 26);
        } else {
          // Phase 2 cleared! Open front bus door to continue the trip!
          this.gateOpen = true;
          sfx.switchClick();
          this.shakeMicro(0.005, 110);
          burstParticles(this, DOOR_X, FLOOR_Y - 24, 0x10b981, 20, 24);
          this.tweens.add({
            targets: this.gateDoor,
            scaleY: 0.12,
            y: FLOOR_Y - 40,
            duration: 400,
            ease: 'Quad.easeOut'
          });
          this.gateBody.enable = false;
          this.gateLight.setColor(0x10b981);
          this.panCameraBriefly(DOOR_X, 1750);
        }
      }
    } else {
      this.holdTimer = 0;
    }

    // Subtle chassis shake during Phase 1 when attack wave is NOT neutralized!
    if (this.phase === 1 && Math.abs(netCm) > 0 && Math.random() < 0.03) {
      this.cameras.main.shake(60, Math.min(0.003, Math.abs(netCm) * 0.00035));
    }

    // Render big high-contrast oscilloscope screen inside bus
    const g = this.screenGfx;
    g.clear();
    const sLeft = SCREEN_X - SCREEN_W / 2;
    const sTop = SCREEN_Y - SCREEN_H / 2;
    const sRight = SCREEN_X + SCREEN_W / 2;
    const midY = SCREEN_Y + 4;
    const scaleY = 2.4;

    // CRT background + subtle oscilloscope grid
    g.fillStyle(this.busFlashTimer > 0 ? 0x0b3d2e : 0x071324, 1).fillRect(sLeft, sTop, SCREEN_W, SCREEN_H);
    g.lineStyle(1, 0x163256, 0.75);
    for (let gx = sLeft + 19; gx < sRight; gx += 19) {
      g.lineBetween(gx, sTop, gx, sTop + SCREEN_H);
    }
    g.lineStyle(1, 0x475569, 0.85).lineBetween(sLeft, midY, sRight, midY);

    // Target line for current phase (0 cm in Phase 1, +8 cm in Phase 2)
    const targetY = midY - targetResultCm * scaleY;
    g.lineStyle(1.5, this.gateOpen ? 0x34d399 : 0xfacc15, 0.85);
    for (let x = sLeft + 2; x < sRight - 2; x += 8) {
      g.lineBetween(x, targetY, Math.min(sRight - 2, x + 4), targetY);
    }

    // Draw wave helper across the oscilloscope
    const drawWave = (ampCm: number, color: number, width: number, alpha: number) => {
      g.lineStyle(width, color, alpha);
      g.beginPath();
      for (let x = sLeft + 2; x <= sRight - 2; x += 2) {
        const u = (x - sLeft) / SCREEN_W;
        const y = midY - Math.sin(u * Math.PI * 4 - this.waveTime * 5.2) * ampCm * scaleY;
        if (x === sLeft + 2) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();
    };

    // Incoming wave (coral in Phase 1 attack, soft cyan in Phase 2 signal)
    drawWave(incomingCm, this.phase === 1 ? 0xfb7185 : 0x38bdf8, 1.4, 0.65);
    // Player emitted wave (amber)
    if (this.emitCm !== 0) {
      drawWave(this.emitCm, 0xfbbf24, 1.4, 0.6);
    }
    // Thick glowing resultant wave!
    drawWave(netCm, isMatched || this.gateOpen ? 0x34d399 : 0xfef08a, 2.8, 1);

    // Progress lock bar along bottom of screen when holding exact match
    if (isMatched || this.gateOpen) {
      const pct = this.gateOpen ? 1 : Math.min(1, this.holdTimer / 0.85);
      g.fillStyle(0x34d399, 1).fillRect(sLeft + 2, sTop + SCREEN_H - 4, Math.round((SCREEN_W - 4) * pct), 3);
    }

    // Draw rotary knobs
    this.knobsGfx.clear();
    this.drawKnob(KNOB_DOWN_X, KNOB_Y, 0x38bdf8, true);
    this.drawKnob(KNOB_UP_X, KNOB_Y, 0xfbbf24, false);

    // Sync world knob labels
    const cam = this.cameras.main;
    this.downLabel.setWorldPos(KNOB_DOWN_X, KNOB_Y - 22, cam);
    this.downLabel.setVariant(nearDown ? 'active' : 'crate');
    this.downLabel.setFocused(nearDown);
    if (nearDown) this.drawFocusBracket(KNOB_DOWN_X, KNOB_Y, 28, 28, 0x38bdf8);

    this.upLabel.setWorldPos(KNOB_UP_X, KNOB_Y - 22, cam);
    this.upLabel.setVariant(nearUp ? 'active' : 'crate');
    this.upLabel.setFocused(nearUp);
    if (nearUp) this.drawFocusBracket(KNOB_UP_X, KNOB_Y, 28, 28, 0xfbbf24);

    // ZERO-SPOILER TechBoard: only raw phase context & raw chosen emitted wave value!
    const fmtS = (n: number) => (n > 0 ? `+${n} cm` : `${n} cm`);
    this.hud.setTechBoard([
      {
        text: this.phase === 1 ? 'Ataque: +6 cm (meta: 0 cm)' : 'Señal: +4 cm (meta: +8 cm)',
        tone: this.phase === 1 ? 'warn' : 'accent'
      },
      { text: `Emitida: ${fmtS(this.emitCm)}`, tone: 'vector' }
    ]);

    if (!this.roomDone && this.gateOpen && px >= DOOR_X - 4) {
      this.finishRoom();
    }
  }
}
