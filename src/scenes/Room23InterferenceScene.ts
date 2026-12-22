import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

const WORLD_WIDTH = 560;
const FLOOR_Y = 148;
const EXIT_LEDGE_Y = 98; // 50 px higher than FLOOR_Y -> impossible with normal jump (~36 px), requires +8 cm constructive catapult!

// Tramo 1: Destructive interference hallway (incoming +6 cm pulses push player back until cancelled to 0 cm!)
const EMITTER1_X = 94;
const HALL1_LEFT = 128;
const HALL1_RIGHT = 252;

// Tramo 2: Constructive interference catapult (+4 cm base + +4 cm user = +8 cm super-crest launches player up to EXIT_LEDGE_Y!)
const EMITTER2_X = 312;
const HALL2_LEFT = 342;
const HALL2_RIGHT = 434;
const EXIT_LEDGE_LEFT = 446;
const GATE_X = 508;

const EM1_OPTS = [0, 6, -3, -6]; // -6 cm cancels +6 cm to 0 cm!
const EM2_OPTS = [0, -4, 2, 4]; // +4 cm boosts +4 cm to +8 cm catapult!

export class Room23InterferenceScene extends BaseRoomScene {
  private em1Idx = 0;
  private em2Idx = 0;
  private pulse1Phase = 0; // 0..1 repeating pulse wave across Hall 1
  private pulse2Phase = 0; // 0..1 repeating crossing pulses in Hall 2
  private pushCooldown = 0;
  private launchCooldown = 0;
  private gateOpen = false;

  private waveGfx!: Phaser.GameObjects.Graphics;
  private em1Label!: WorldLabelHandle;
  private em2Label!: WorldLabelHandle;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_3);
  }

  public create(): void {
    this.em1Idx = 0;
    this.em2Idx = 0;
    this.pulse1Phase = 0;
    this.pulse2Phase = 0;
    this.pushCooldown = 0;
    this.launchCooldown = 0;
    this.gateOpen = false;

    this.initRoomBase({
      roomId: '2.3',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#142038',
      player: { x: 28, y: FLOOR_Y - 12 }
    });

    this.drawLabBackground();

    // BAND 3: Main lab floor + elevated exit platform on far right (requires constructive catapult!)
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x334155, 0x94a3b8, 0xe2e8f0, false);
    this.addSolidPlatform(EXIT_LEDGE_LEFT, EXIT_LEDGE_Y, WORLD_WIDTH - EXIT_LEDGE_LEFT, 10, 0x334155, 0x94a3b8, 0xf8fafc, true);

    this.waveGfx = this.add.graphics().setDepth(16);

    // Emitter 1 (Tramo 1: choose counter-pulse to cancel +6 cm wave that pushes player back!)
    this.drawEmitterConsole(EMITTER1_X, FLOOR_Y, 0x38bdf8);
    this.em1Label = overlay.createWorldLabel('Pulso 1: 0 cm', EMITTER1_X, FLOOR_Y - 34, 'crate');
    this.em1Label.setOnClick(() => this.cycleEm1());
    this.add
      .rectangle(EMITTER1_X, FLOOR_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleEm1());

    // Emitter 2 (Tramo 2: choose boost-pulse to double +4 cm -> +8 cm catapult!)
    this.drawEmitterConsole(EMITTER2_X, FLOOR_Y, 0xf59e0b);
    this.em2Label = overlay.createWorldLabel('Pulso 2: 0 cm', EMITTER2_X, FLOOR_Y - 34, 'crate');
    this.em2Label.setOnClick(() => this.cycleEm2());
    this.add
      .rectangle(EMITTER2_X, FLOOR_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleEm2());

    // Framed Exit Gate on the elevated platform (opens automatically once player catapults up!)
    this.add.image(GATE_X, EXIT_LEDGE_Y - 27, 'exit_gate_frame').setDepth(15);
    this.gateDoor = this.add.image(GATE_X, EXIT_LEDGE_Y - 21, 'exit_gate_door').setDepth(14);
    this.physics.add.existing(this.gateDoor, true);
    this.gateBody = this.gateDoor.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.gateDoor);
    this.gateLight = this.lighting.addLight({
      x: GATE_X,
      y: EXIT_LEDGE_Y - 49,
      color: 0xef4444,
      radius: 26,
      alpha: 0.34
    });
    this.addAnchoredLabel('SALIDA', 536, EXIT_LEDGE_Y - 24, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawLabBackground(): void {
    const bg = this.add.graphics().setDepth(0).setScrollFactor(0.3);
    bg.fillStyle(0x132038, 1).fillRect(-40, 0, WORLD_WIDTH + 120, VIRTUAL_HEIGHT);
    bg.lineStyle(1, 0x1e355a, 0.55);
    for (let gx = 0; gx < WORLD_WIDTH + 80; gx += 24) {
      bg.lineBetween(gx, 0, gx, FLOOR_Y);
    }
    for (let gy = 20; gy < FLOOR_Y; gy += 24) {
      bg.lineBetween(-40, gy, WORLD_WIDTH + 80, gy);
    }
    // Floor guide markers for Wave Zone 1 & Catapult Zone 2
    const zones = this.add.graphics().setDepth(9);
    zones.fillStyle(0xfb7185, 0.14).fillRect(HALL1_LEFT, FLOOR_Y - 34, HALL1_RIGHT - HALL1_LEFT, 34);
    zones.fillStyle(0x38bdf8, 0.14).fillRect(HALL2_LEFT, FLOOR_Y - 34, HALL2_RIGHT - HALL2_LEFT, 34);
  }

  private drawEmitterConsole(x: number, floorY: number, accent: number): void {
    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x0f172a, 1).fillRect(x - 13, floorY - 22, 26, 22);
    g.fillStyle(0x334155, 1).fillRect(x - 11, floorY - 20, 22, 18);
    g.fillStyle(accent, 1).fillRect(x - 8, floorY - 14, 16, 7);
    g.fillStyle(0xffffff, 0.75).fillRect(x - 6, floorY - 12, 5, 2);
  }

  private cycleEm1(): void {
    if (this.roomDone) return;
    this.em1Idx = (this.em1Idx + 1) % EM1_OPTS.length;
    sfx.switchClick();
    burstParticles(this, EMITTER1_X, FLOOR_Y - 14, 0x38bdf8, 8, 16);
  }

  private cycleEm2(): void {
    if (this.roomDone) return;
    this.em2Idx = (this.em2Idx + 1) % EM2_OPTS.length;
    sfx.switchClick();
    burstParticles(this, EMITTER2_X, FLOOR_Y - 14, 0xfbbf24, 8, 16);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    if (this.pushCooldown > 0) this.pushCooldown -= dt;
    if (this.launchCooldown > 0) this.launchCooldown -= dt;

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const nearEm1 = Math.abs(px - EMITTER1_X) < 28 && Math.abs(py - FLOOR_Y) < 28;
    const nearEm2 = !nearEm1 && Math.abs(px - EMITTER2_X) < 28 && Math.abs(py - FLOOR_Y) < 28;

    if (this.player.input.consumeUsePressed()) {
      if (nearEm1) this.cycleEm1();
      else if (nearEm2) this.cycleEm2();
    }

    const em1 = EM1_OPTS[this.em1Idx];
    const em2 = EM2_OPTS[this.em2Idx];
    const net1 = 6 + em1; // 0 cm = cancelled cleanly!
    const net2 = 4 + em2; // +8 cm = double crest catapult!

    this.pulse1Phase = (this.pulse1Phase + dt * 0.72) % 1;
    this.pulse2Phase = (this.pulse2Phase + dt * 0.65) % 1;

    // --- PHYSICAL CONSEQUENCE 1: Incoming pulse in Hall 1 pushes player back unless cancelled to 0 cm! ---
    const p1Center = HALL1_RIGHT - this.pulse1Phase * (HALL1_RIGHT - HALL1_LEFT);
    const pBody = this.player.sprite.body as Phaser.Physics.Arcade.Body;
    if (
      net1 !== 0 &&
      px > HALL1_LEFT + 6 &&
      px < HALL1_RIGHT - 4 &&
      py > FLOOR_Y - 36 &&
      Math.abs(px - p1Center) < 16 &&
      this.pushCooldown <= 0
    ) {
      this.pushCooldown = 0.45;
      const knockSpeed = Math.min(260, 145 + Math.abs(net1) * 10);
      pBody.setVelocity(-knockSpeed, -90);
      sfx.overload();
      this.shakeMicro(0.005, 100);
      burstParticles(this, px, py - 4, 0xfb7185, 12, 22);
    }

    // --- PHYSICAL CONSEQUENCE 2: Crossing crests in Hall 2 catapult player upward (only +8 cm reaches EXIT_LEDGE_Y!) ---
    const hall2Mid = (HALL2_LEFT + HALL2_RIGHT) / 2;
    if (
      net2 > 0 &&
      px >= HALL2_LEFT + 6 &&
      px <= HALL2_RIGHT - 6 &&
      pBody.blocked.down &&
      this.launchCooldown <= 0
    ) {
      this.launchCooldown = 0.55;
      // +4 cm -> weak hop (-145), +6 cm -> medium (-190), +8 cm -> super constructive catapult (-256 -> clears 50px easily!)
      const launchVy = net2 >= 8 ? -258 : net2 >= 6 ? -185 : -135;
      pBody.setVelocityY(launchVy);
      sfx.jump();
      burstParticles(this, px, FLOOR_Y - 4, net2 >= 8 ? 0x34d399 : 0xfbbf24, net2 >= 8 ? 18 : 8, 22);
    }

    // --- DRAW LIVE TRAVELING PULSES (Before / Crossing / After!) ---
    this.waveGfx.clear();
    const baseY = FLOOR_Y - 6;

    // Hall 1 traveling wave
    const drawGaussianWave = (
      xLeft: number,
      xRight: number,
      cA: number,
      ampA: number,
      cB: number,
      ampB: number,
      solved: boolean
    ) => {
      const sigma = 14;
      const scaleY = 2.6;
      const gauss = (x: number, c: number, a: number) => a * Math.exp(-((x - c) * (x - c)) / (2 * sigma * sigma));

      // Ghost incoming pulse A (coral) & user pulse B (cyan)
      this.waveGfx.lineStyle(1.2, 0xfb7185, 0.45);
      this.waveGfx.beginPath();
      for (let x = xLeft; x <= xRight; x += 3) {
        const y = baseY - gauss(x, cA, ampA) * scaleY;
        if (x === xLeft) this.waveGfx.moveTo(x, y);
        else this.waveGfx.lineTo(x, y);
      }
      this.waveGfx.strokePath();

      if (ampB !== 0) {
        this.waveGfx.lineStyle(1.2, 0x38bdf8, 0.5);
        this.waveGfx.beginPath();
        for (let x = xLeft; x <= xRight; x += 3) {
          const y = baseY - gauss(x, cB, ampB) * scaleY;
          if (x === xLeft) this.waveGfx.moveTo(x, y);
          else this.waveGfx.lineTo(x, y);
        }
        this.waveGfx.strokePath();
      }

      // Thick glowing superposed resultant wave!
      this.waveGfx.lineStyle(3, solved ? 0x34d399 : 0xfef08a, 1);
      this.waveGfx.beginPath();
      for (let x = xLeft; x <= xRight; x += 3) {
        const sum = gauss(x, cA, ampA) + gauss(x, cB, ampB);
        const y = baseY - sum * scaleY;
        if (x === xLeft) this.waveGfx.moveTo(x, y);
        else this.waveGfx.lineTo(x, y);
      }
      this.waveGfx.strokePath();
    };

    // Hall 1: Both pulses travel together across the hallway when emitted so cancellation is 100% continuous & clear!
    drawGaussianWave(HALL1_LEFT, HALL1_RIGHT, p1Center, 6, p1Center, em1, net1 === 0);

    // Hall 2: Two opposing pulses travel toward hall2Mid, superimpose into +8 cm super-crest, and pass through intact!
    const p2LeftX = HALL2_LEFT + this.pulse2Phase * (HALL2_RIGHT - HALL2_LEFT);
    const p2RightX = HALL2_RIGHT - this.pulse2Phase * (HALL2_RIGHT - HALL2_LEFT);
    drawGaussianWave(HALL2_LEFT, HALL2_RIGHT, p2RightX, 4, p2LeftX, em2, net2 === 8);

    // Subtle catapult launch target marker at hall2Mid
    this.waveGfx.fillStyle(net2 >= 8 ? 0x34d399 : 0x64748b, 0.85).fillRect(hall2Mid - 12, FLOOR_Y - 2, 24, 3);

    // Open Exit Gate once player catapults onto elevated exit ledge!
    const onExitLedge = px >= EXIT_LEDGE_LEFT + 4 && py <= EXIT_LEDGE_Y + 4;
    if (!this.gateOpen && onExitLedge) {
      this.gateOpen = true;
      sfx.switchClick();
      burstParticles(this, GATE_X, EXIT_LEDGE_Y - 24, 0x10b981, 18, 22);
      this.tweens.add({
        targets: this.gateDoor,
        scaleY: 0.12,
        y: EXIT_LEDGE_Y - 40,
        duration: 360,
        ease: 'Quad.easeOut'
      });
      this.gateBody.enable = false;
      this.gateLight.setColor(0x10b981);
    }

    const fmtS = (n: number) => (n > 0 ? `+${n} cm` : `${n} cm`);
    const cam = this.cameras.main;

    this.em1Label.setText(`Pulso 1: ${fmtS(em1)}`);
    this.em1Label.setWorldPos(EMITTER1_X, FLOOR_Y - 34, cam);
    this.em1Label.setVariant(net1 === 0 ? 'ok' : nearEm1 ? 'active' : 'crate');
    this.em1Label.setFocused(nearEm1);
    if (nearEm1) this.drawFocusBracket(EMITTER1_X, FLOOR_Y - 12, 28, 24, 0x38bdf8);

    this.em2Label.setText(`Pulso 2: ${fmtS(em2)}`);
    this.em2Label.setWorldPos(EMITTER2_X, FLOOR_Y - 34, cam);
    this.em2Label.setVariant(net2 === 8 ? 'ok' : nearEm2 ? 'active' : 'crate');
    this.em2Label.setFocused(nearEm2);
    if (nearEm2) this.drawFocusBracket(EMITTER2_X, FLOOR_Y - 12, 28, 24, 0xfbbf24);

    this.hud.setTechBoard([
      {
        text: `Tramo 1: +6 + (${fmtS(em1)}) = ${fmtS(net1)}${net1 === 0 ? ' ✓ (Anulada)' : ''}`,
        tone: net1 === 0 ? 'ok' : 'warn'
      },
      {
        text: `Tramo 2: +4 + (${fmtS(em2)}) = ${fmtS(net2)}${net2 === 8 ? ' ✓ (Catapulta)' : ''}`,
        tone: net2 === 8 ? 'ok' : 'accent'
      }
    ]);

    if (!this.roomDone && this.gateOpen && px >= 518) {
      this.finishRoom();
    }
  }
}
