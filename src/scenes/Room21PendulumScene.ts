import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

interface ChainOption {
  label: string;
  lengthM: number;
  periodS: number;
  visualPx: number;
  arcRad: number;
}

const WORLD_WIDTH = 540;
const LEFT_FLOOR_Y = 144;
const RIGHT_FLOOR_Y = 128;
const POND_LEFT = 178;
const POND_RIGHT = 362;
const PIVOT_X = 270;
const PIVOT_Y = 42;
const MASS_POST_X = 72;
const CHAIN_POST_X = 136;
const GATE_X = 482;

// Exact pendulum period scaling: T = 2 * sqrt(L)
// Visual length tuned so L = 1,00 m (T = 2,0 s, f = 0,50 Hz) swings right between left dock & right platform!
const CHAIN_OPTIONS: ChainOption[] = [
  { label: '0,25 m', lengthM: 0.25, periodS: 1.0, visualPx: 42, arcRad: 0.34 },
  { label: '1,00 m', lengthM: 1.0, periodS: 2.0, visualPx: 82, arcRad: 0.56 },
  { label: '2,25 m', lengthM: 2.25, periodS: 3.0, visualPx: 92, arcRad: 0.50 },
  { label: '4,00 m', lengthM: 4.0, periodS: 4.0, visualPx: 98, arcRad: 0.44 }
];

const MASS_OPTIONS_KG = [35, 70]; // Direct nod to Booklet Desafío 1 (35 kg vs 70 kg on swings!)

export class Room21PendulumScene extends BaseRoomScene {
  private massIdx = 0;
  private chainIdx = 2; // Starts slow at L = 2,25 m (T = 3,0 s)
  private phaseRad = 0;
  private gateCycleTimer = 0;
  private massHintFlash = 0;
  private prevSeatX = PIVOT_X;
  private prevSeatY = PIVOT_Y + 82;

  private swingGfx!: Phaser.GameObjects.Graphics;
  private seatCollider!: Phaser.GameObjects.Rectangle;
  private seatBody!: Phaser.Physics.Arcade.StaticBody;
  private massLabel!: WorldLabelHandle;
  private chainLabel!: WorldLabelHandle;

  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;
  private gateIsOpenNow = false;
  private syncedForever = false;

  constructor() {
    super(SCENE_KEYS.ROOM_2_1);
  }

  public create(): void {
    this.massIdx = 0;
    this.chainIdx = 2;
    this.phaseRad = 0;
    this.gateCycleTimer = 0;
    this.massHintFlash = 0;
    this.gateIsOpenNow = false;
    this.syncedForever = false;

    this.initRoomBase({
      roomId: '2.1',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#7ec4ea',
      player: { x: 26, y: LEFT_FLOOR_Y - 12 }
    });

    this.drawParqueIndependenciaBackground();

    // BAND 3: Left park path & slightly elevated right park terrace over the pond
    this.addSolidPlatform(0, LEFT_FLOOR_Y, POND_LEFT, VIRTUAL_HEIGHT - LEFT_FLOOR_Y, 0x5d7a52, 0x86b06b, 0xc7e5a8, false);
    this.addSolidPlatform(POND_RIGHT, RIGHT_FLOOR_Y, WORLD_WIDTH - POND_RIGHT, VIRTUAL_HEIGHT - RIGHT_FLOOR_Y, 0x5d7a52, 0x86b06b, 0xc7e5a8, false);

    // Park pond water between left & right paths
    const pond = this.add.graphics().setDepth(9);
    pond.fillStyle(0x0e7490, 0.85).fillRect(POND_LEFT, 152, POND_RIGHT - POND_LEFT, VIRTUAL_HEIGHT - 152);
    pond.fillStyle(0x7dd3fc, 0.7).fillRect(POND_LEFT, 152, POND_RIGHT - POND_LEFT, 2);

    // Park Swing A-Frame metal gantry spanning over the pond
    const frame = this.add.graphics().setDepth(11);
    frame.lineStyle(4, 0x0f172a, 1);
    frame.lineBetween(POND_LEFT - 8, LEFT_FLOOR_Y, PIVOT_X - 42, PIVOT_Y);
    frame.lineBetween(POND_RIGHT + 8, RIGHT_FLOOR_Y, PIVOT_X + 42, PIVOT_Y);
    frame.lineBetween(PIVOT_X - 44, PIVOT_Y, PIVOT_X + 44, PIVOT_Y);
    frame.lineStyle(2, 0x94a3b8, 1);
    frame.lineBetween(POND_LEFT - 8, LEFT_FLOOR_Y, PIVOT_X - 42, PIVOT_Y);
    frame.lineBetween(POND_RIGHT + 8, RIGHT_FLOOR_Y, PIVOT_X + 42, PIVOT_Y);
    frame.lineBetween(PIVOT_X - 44, PIVOT_Y, PIVOT_X + 44, PIVOT_Y);
    frame.fillStyle(0xfacc15, 1).fillCircle(PIVOT_X, PIVOT_Y, 4);

    // Rideable swing seat platform (generous 44x8 one-way platform so platforming feels super friendly!)
    this.prevSeatX = PIVOT_X;
    this.prevSeatY = PIVOT_Y + CHAIN_OPTIONS[this.chainIdx].visualPx;
    this.seatCollider = this.add.rectangle(this.prevSeatX, this.prevSeatY, 44, 8, 0x000000, 0).setDepth(14);
    this.physics.add.existing(this.seatCollider, true);
    this.seatBody = this.seatCollider.body as Phaser.Physics.Arcade.StaticBody;
    this.seatBody.checkCollision.down = false;
    this.seatBody.checkCollision.left = false;
    this.seatBody.checkCollision.right = false;
    this.seatBody.checkCollision.up = true;
    this.physics.add.collider(this.player.sprite, this.seatCollider);

    this.swingGfx = this.add.graphics().setDepth(16);

    // Interactive Park Post 1: Decoy Mass/Backpack selector (35 kg vs 70 kg — Desafío 1!)
    this.drawParkPost(MASS_POST_X, LEFT_FLOOR_Y, 0xf59e0b);
    this.massLabel = overlay.createWorldLabel('Peso: 35 kg', MASS_POST_X, LEFT_FLOOR_Y - 34, 'crate');
    this.massLabel.setOnClick(() => this.cycleMass());
    this.add
      .rectangle(MASS_POST_X, LEFT_FLOOR_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleMass());

    // Interactive Park Post 2: Swing Chain Length selector (L = 0,25 m .. 4,00 m)
    this.drawParkPost(CHAIN_POST_X, LEFT_FLOOR_Y, 0x38bdf8);
    this.chainLabel = overlay.createWorldLabel('Cadena: 2,25 m', CHAIN_POST_X, LEFT_FLOOR_Y - 50, 'crate');
    this.chainLabel.setOnClick(() => this.cycleChain());
    this.add
      .rectangle(CHAIN_POST_X, LEFT_FLOOR_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleChain());

    // Rhythmic Exit Gate on right park terrace (pulses open every 2,0 s = 0,5 Hz; stays open once you reach terrace in sync!)
    this.add.image(GATE_X, RIGHT_FLOOR_Y - 27, 'exit_gate_frame').setDepth(15);
    this.gateDoor = this.add.image(GATE_X, RIGHT_FLOOR_Y - 21, 'exit_gate_door').setDepth(14);
    this.physics.add.existing(this.gateDoor, true);
    this.gateBody = this.gateDoor.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.gateDoor);
    this.gateLight = this.lighting.addLight({
      x: GATE_X,
      y: RIGHT_FLOOR_Y - 49,
      color: 0xef4444,
      radius: 26,
      alpha: 0.34
    });
    this.addAnchoredLabel('SALIDA', 512, RIGHT_FLOOR_Y - 24, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawParqueIndependenciaBackground(): void {
    // BAND 1: Bright Rosario morning sky + sun + fluffy clouds
    const sky = this.add.graphics().setDepth(0).setScrollFactor(0.15);
    const bands = [0x5099cf, 0x69aedc, 0x86c3e9, 0xa8d6f3, 0xcbe8fa];
    bands.forEach((c, i) => sky.fillStyle(c, 1).fillRect(-40, i * 24, WORLD_WIDTH + 120, 26));
    sky.fillStyle(0xfef08a, 0.35).fillCircle(360, 28, 20);
    sky.fillStyle(0xfef9c3, 1).fillCircle(360, 28, 11);
    sky.fillStyle(0xffffff, 0.86);
    for (const [cx, cy, cw] of [
      [44, 26, 36],
      [176, 18, 42],
      [290, 32, 30],
      [420, 22, 38]
    ]) {
      sky.fillRect(cx, cy, cw, 6);
      sky.fillRect(cx + 6, cy - 4, cw - 12, 5);
    }

    // BAND 2: El Rosedal del Parque Independencia (white pergola arches + pink/magenta rose bushes + lush trees!)
    const park = this.add.graphics().setDepth(2).setScrollFactor(0.45);
    // Lush park trees behind El Rosedal
    for (const tx of [36, 108, 198, 284, 372, 456]) {
      park.fillStyle(0x3f734e, 0.88).fillCircle(tx, 96, 22);
      park.fillStyle(0x528f61, 0.88).fillCircle(tx + 12, 102, 17);
      park.fillStyle(0x66a874, 0.88).fillCircle(tx - 10, 104, 15);
    }

    // Iconic white pergola of El Rosedal
    const pergX = 112;
    const pergW = 196;
    park.fillStyle(0xf8fafc, 0.94).fillRect(pergX, 86, pergW, 5); // top beam
    park.fillStyle(0xe2e8f0, 0.94).fillRect(pergX + 4, 91, pergW - 8, 3);
    for (let px = pergX + 10; px < pergX + pergW; px += 28) {
      park.fillStyle(0xf1f5f9, 0.95).fillRect(px, 91, 5, 42);
      park.fillStyle(0xcbd5e1, 0.9).fillRect(px + 3, 91, 2, 42);
    }
    // Climbing rose bushes in magenta, pink & white along El Rosedal!
    park.fillStyle(0x2f6b41, 0.95).fillRect(pergX - 8, 120, pergW + 16, 16);
    for (let rx = pergX; rx < pergX + pergW; rx += 12) {
      park.fillStyle(0xf43f5e, 1).fillRect(rx, 122 + (rx % 5), 3, 3);
      park.fillStyle(0xfb7185, 1).fillRect(rx + 5, 125 - (rx % 4), 3, 3);
      park.fillStyle(0xfef08a, 1).fillRect(rx + 2, 129, 2, 2);
    }
    // Rose fountain / statue silhouette in center of Rosedal
    park.fillStyle(0xe2e8f0, 0.92).fillRect(356, 114, 34, 18);
    park.fillStyle(0x7dd3fc, 0.85).fillRect(360, 112, 26, 4);
    park.fillStyle(0xf8fafc, 0.95).fillRect(370, 98, 6, 16);
  }

  private drawParkPost(x: number, floorY: number, accent: number): void {
    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x0f172a, 1).fillRect(x - 13, floorY - 22, 26, 22);
    g.fillStyle(0x334155, 1).fillRect(x - 11, floorY - 20, 22, 18);
    g.fillStyle(accent, 1).fillRect(x - 8, floorY - 14, 16, 7);
    g.fillStyle(0xffffff, 0.8).fillRect(x - 6, floorY - 12, 5, 2);
  }

  private cycleMass(): void {
    if (this.roomDone) return;
    this.massIdx = (this.massIdx + 1) % MASS_OPTIONS_KG.length;
    this.massHintFlash = 2.6;
    sfx.switchClick();
    burstParticles(this, MASS_POST_X, LEFT_FLOOR_Y - 14, 0xfbbf24, 8, 16);
  }

  private cycleChain(): void {
    if (this.roomDone) return;
    this.chainIdx = (this.chainIdx + 1) % CHAIN_OPTIONS.length;
    sfx.switchClick();
    burstParticles(this, CHAIN_POST_X, LEFT_FLOOR_Y - 14, 0x38bdf8, 8, 16);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    if (this.massHintFlash > 0) this.massHintFlash -= dt;

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const nearMass = Math.abs(px - MASS_POST_X) < 28 && Math.abs(py - LEFT_FLOOR_Y) < 28;
    const nearChain = !nearMass && Math.abs(px - CHAIN_POST_X) < 28 && Math.abs(py - LEFT_FLOOR_Y) < 28;

    if (this.player.input.consumeUsePressed()) {
      if (nearMass) this.cycleMass();
      else if (nearChain) this.cycleChain();
    }

    // Friendly instant pond rescue if player misses jump
    if (this.player.sprite.y > VIRTUAL_HEIGHT - 8) {
      sfx.splash();
      this.player.sprite.setPosition(34, LEFT_FLOOR_Y - 14);
      (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }

    const opt = CHAIN_OPTIONS[this.chainIdx];
    const massKg = MASS_OPTIONS_KG[this.massIdx];
    const freqHz = 1 / opt.periodS;
    const isTarget = Math.abs(freqHz - 0.5) < 0.01;

    // Harmonic swing motion (depends ONLY on chain length L -> period T, NEVER on mass!)
    const omega = (Math.PI * 2) / opt.periodS;
    this.phaseRad += omega * dt;
    const theta = Math.sin(this.phaseRad) * opt.arcRad;

    const seatX = PIVOT_X + Math.sin(theta) * opt.visualPx;
    const seatY = PIVOT_Y + Math.cos(theta) * opt.visualPx;

    // Move the rideable swing platform & carry player smoothly when standing on it!
    const dx = seatX - this.prevSeatX;
    const dy = seatY - this.prevSeatY;
    const pBody = this.player.sprite.body as Phaser.Physics.Arcade.Body;
    const standingOnSeat =
      pBody.blocked.down &&
      Math.abs(this.player.sprite.x - this.prevSeatX) <= 26 &&
      Math.abs(this.player.sprite.y + 8 - this.prevSeatY) <= 12;

    if (standingOnSeat) {
      this.player.sprite.x += dx;
      this.player.sprite.y += dy;
    }

    this.seatCollider.setPosition(seatX, seatY);
    this.seatBody.updateFromGameObject();
    this.prevSeatX = seatX;
    this.prevSeatY = seatY;

    // Rhythmic park gate: opens every 2.0 s (0.5 Hz) when synced (or stays open once you land on right terrace while synced!)
    this.gateCycleTimer = (this.gateCycleTimer + dt) % 2.0;
    const onRightTerrace = this.player.sprite.x >= POND_RIGHT + 4 && this.player.sprite.y <= RIGHT_FLOOR_Y + 4;
    if (isTarget && onRightTerrace && !this.syncedForever) {
      this.syncedForever = true;
      sfx.switchClick();
      burstParticles(this, GATE_X, RIGHT_FLOOR_Y - 24, 0x10b981, 18, 22);
    }

    const shouldBeOpen = this.syncedForever || (isTarget && this.gateCycleTimer < 1.35);
    if (shouldBeOpen !== this.gateIsOpenNow) {
      this.gateIsOpenNow = shouldBeOpen;
      this.gateBody.enable = !shouldBeOpen;
      this.gateLight.setColor(shouldBeOpen ? 0x10b981 : 0xef4444);
      this.tweens.add({
        targets: this.gateDoor,
        scaleY: shouldBeOpen ? 0.12 : 1,
        y: shouldBeOpen ? RIGHT_FLOOR_Y - 40 : RIGHT_FLOOR_Y - 21,
        duration: 240,
        ease: 'Quad.easeOut'
      });
    }

    // Draw swing chains + wooden platform seat
    this.swingGfx.clear();
    const chainCol = isTarget ? 0x34d399 : 0xe2e8f0;
    this.swingGfx.lineStyle(2.5, 0x0f172a, 0.95);
    this.swingGfx.lineBetween(PIVOT_X - 10, PIVOT_Y, seatX - 14, seatY - 2);
    this.swingGfx.lineBetween(PIVOT_X + 10, PIVOT_Y, seatX + 14, seatY - 2);
    this.swingGfx.lineStyle(1.2, chainCol, 1);
    this.swingGfx.lineBetween(PIVOT_X - 10, PIVOT_Y, seatX - 14, seatY - 2);
    this.swingGfx.lineBetween(PIVOT_X + 10, PIVOT_Y, seatX + 14, seatY - 2);

    // Wooden swing platform seat (44x8)
    this.swingGfx.fillStyle(0x0f172a, 1).fillRect(seatX - 22, seatY - 4, 44, 8);
    this.swingGfx.fillStyle(isTarget ? 0x10b981 : 0xd97706, 1).fillRect(seatX - 20, seatY - 3, 40, 6);
    this.swingGfx.fillStyle(0xfef3c7, 0.85).fillRect(seatX - 19, seatY - 3, 38, 2);

    // Causal cable along right terrace to exit gate
    this.drawCausalCable(
      [
        [POND_RIGHT + 6, RIGHT_FLOOR_Y + 6],
        [GATE_X, RIGHT_FLOOR_Y + 6],
        [GATE_X, RIGHT_FLOOR_Y - 2]
      ],
      this.gateIsOpenNow
    );

    // Sync world labels
    const cam = this.cameras.main;
    this.massLabel.setText(`Carga: ${massKg} kg`);
    this.massLabel.setWorldPos(MASS_POST_X, LEFT_FLOOR_Y - 34, cam);
    this.massLabel.setVariant(nearMass ? 'active' : 'crate');
    this.massLabel.setFocused(nearMass);
    if (nearMass) this.drawFocusBracket(MASS_POST_X, LEFT_FLOOR_Y - 12, 28, 24, 0xfbbf24);

    this.chainLabel.setText(`Cadena: ${opt.label}`);
    this.chainLabel.setWorldPos(CHAIN_POST_X, LEFT_FLOOR_Y - 50, cam);
    this.chainLabel.setVariant(nearChain ? 'active' : 'crate');
    this.chainLabel.setFocused(nearChain);
    if (nearChain) this.drawFocusBracket(CHAIN_POST_X, LEFT_FLOOR_Y - 12, 28, 24, 0x38bdf8);

    const fmtT = opt.periodS.toFixed(1).replace('.', ',');
    const fmtF = freqHz.toFixed(2).replace('.', ',');
    this.hud.setTechBoard([
      { text: 'Compuerta: f = 0,50 Hz', tone: isTarget ? 'ok' : 'accent' },
      {
        text: this.massHintFlash > 0 ? `Carga: ${massKg} kg (¡T no cambió!)` : `Carga: ${massKg} kg`,
        tone: this.massHintFlash > 0 ? 'vector' : 'dim'
      },
      { text: `Cadena: ${opt.label}`, tone: 'accent' },
      { text: `T = ${fmtT} s`, tone: isTarget ? 'ok' : 'vector' },
      { text: `f = ${fmtF} Hz${isTarget ? ' ✓ ¡Subite!' : ''}`, tone: isTarget ? 'ok' : 'warn' }
    ]);

    if (!this.roomDone && this.gateIsOpenNow && this.player.sprite.x >= 492) {
      this.finishRoom();
    }
  }
}
