import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

const WORLD_WIDTH = 540;
const LEFT_DOCK_Y = 148;
const WATER_SURFACE_Y = 148;
// Elevated right pier 56 px above mean water -> impossible with normal 40.3 px flat jump!
const RIGHT_DOCK_Y = 92;
const WATER_LEFT = 178;
const WATER_RIGHT = 386;

// Constant water speed: v = 6 m/s (22 px = 1 m -> 3 m = 66 px between the two rigid raft floats!)
const WAVE_SPEED_MS = 6;
const PX_PER_METER = 22;
const FLOAT_SPAN_M = 3;
const FLOAT_A_X = 278;
const FLOAT_B_X = FLOAT_A_X + FLOAT_SPAN_M * PX_PER_METER; // 344 (raft right edge ≈ 352, ~34 px from right pier 386!)
const RAFT_CENTER_X = (FLOAT_A_X + FLOAT_B_X) / 2; // 311
const RAFT_WIDTH = 80;
const BALL_X = 212;

// Frequency options WITHOUT 4 Hz (so ONLY 2 Hz -> λ = 3 m keeps both floats in phase!)
const FREQ_OPTIONS = [1, 1.5, 2, 3];
// Amplitude options: 0.5m (5px -> peak 143, gap 51px), 1.0m (11px -> peak 137, gap 45px), 1.5m (22px -> peak 126, gap 34px!)
const AMP_OPTIONS: Array<{ m: number; label: string; px: number; dropH: number }> = [
  { m: 0.5, label: '0,5 m', px: 5, dropH: 10 },
  { m: 1.0, label: '1,0 m', px: 11, dropH: 18 },
  { m: 1.5, label: '1,5 m', px: 22, dropH: 28 }
];

const HAMMER_X = 88;
const PADDLE_X = 158;

export class Room22WavesScene extends BaseRoomScene {
  private freqIdx = 0; // Starts at 1 Hz (λ = 6 m -> raft tilts!)
  private ampIdx = 0; // Starts at 0,5 m (5 px -> too low for 92 px right pier!)
  private waveTime = 0;
  private prevRaftY = WATER_SURFACE_Y;
  private slipCooldown = 0;

  private waveGfx!: Phaser.GameObjects.Graphics;
  private propsGfx!: Phaser.GameObjects.Graphics;
  private raftCollider!: Phaser.GameObjects.Rectangle;
  private raftBody!: Phaser.Physics.Arcade.StaticBody;

  private paddleLabel!: WorldLabelHandle;
  private hammerLabel!: WorldLabelHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_2);
  }

  public create(): void {
    this.freqIdx = 0;
    this.ampIdx = 0;
    this.waveTime = 0;
    this.prevRaftY = WATER_SURFACE_Y;
    this.slipCooldown = 0;

    this.initRoomBase({
      roomId: '2.2',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#78bde4',
      player: { x: 26, y: LEFT_DOCK_Y - 12 }
    });

    this.drawRamblaBackground();

    // BAND 3: Left pier (y=148) & High Open Right Pier (y=92 — no artificial red gate!)
    this.addSolidPlatform(0, LEFT_DOCK_Y, WATER_LEFT, VIRTUAL_HEIGHT - LEFT_DOCK_Y, 0x3b4d63, 0x7c93b0, 0xcbd5e1, false);
    this.addSolidPlatform(WATER_RIGHT, RIGHT_DOCK_Y, WORLD_WIDTH - WATER_RIGHT, VIRTUAL_HEIGHT - RIGHT_DOCK_Y, 0x3b4d63, 0x7c93b0, 0xf8fafc, false);

    // Coastal pier details (wooden pilings, iron bollards & right pier finish flag)
    const pierDec = this.add.graphics().setDepth(10);
    pierDec.fillStyle(0x2d3a4e, 0.65);
    for (let sx = 32; sx < WATER_LEFT; sx += 36) {
      pierDec.fillRect(sx, LEFT_DOCK_Y + 5, 1, VIRTUAL_HEIGHT - LEFT_DOCK_Y - 5);
    }
    for (let sx = WATER_RIGHT + 28; sx < WORLD_WIDTH; sx += 36) {
      pierDec.fillRect(sx, RIGHT_DOCK_Y + 5, 1, VIRTUAL_HEIGHT - RIGHT_DOCK_Y - 5);
    }
    // Weathered timber pilings along water borders
    pierDec.fillStyle(0x3b2f28, 1);
    pierDec.fillRect(WATER_LEFT - 6, LEFT_DOCK_Y + 4, 6, VIRTUAL_HEIGHT - LEFT_DOCK_Y - 4);
    pierDec.fillRect(WATER_RIGHT, RIGHT_DOCK_Y + 4, 6, VIRTUAL_HEIGHT - RIGHT_DOCK_Y - 4);
    // Open coastal exit archway / flag on right pier (reaching it physically wins!)
    pierDec.fillStyle(0x0f172a, 1).fillRect(486, RIGHT_DOCK_Y - 34, 3, 34);
    pierDec.fillStyle(0x10b981, 1).fillTriangle(489, RIGHT_DOCK_Y - 34, 506, RIGHT_DOCK_Y - 27, 489, RIGHT_DOCK_Y - 20);
    pierDec.fillStyle(0xd1fae5, 1).fillRect(490, RIGHT_DOCK_Y - 29, 6, 2);

    // Rigid raft one-way collider (moves vertically with floats; disabled/slips player when tilted!)
    this.raftCollider = this.add.rectangle(RAFT_CENTER_X, WATER_SURFACE_Y, RAFT_WIDTH, 8, 0x000000, 0).setDepth(14);
    this.physics.add.existing(this.raftCollider, true);
    this.raftBody = this.raftCollider.body as Phaser.Physics.Arcade.StaticBody;
    this.raftBody.checkCollision.down = false;
    this.raftBody.checkCollision.left = false;
    this.raftBody.checkCollision.right = false;
    this.raftBody.checkCollision.up = true;
    this.physics.add.collider(this.player.sprite, this.raftCollider);

    this.propsGfx = this.add.graphics().setDepth(13);
    this.waveGfx = this.add.graphics().setDepth(15);

    // Prop 1: Wave Hammer / Piston (controls Amplitude A)
    this.hammerLabel = overlay.createWorldLabel('Martillo: 0,5 m', HAMMER_X, LEFT_DOCK_Y - 44, 'crate');
    this.hammerLabel.setOnClick(() => this.cycleAmp());
    this.add
      .rectangle(HAMMER_X, LEFT_DOCK_Y - 18, 42, 40, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleAmp());

    // Prop 2: Lateral Paddle Wheel Motor (controls Frequency f)
    this.paddleLabel = overlay.createWorldLabel('Paletas: 1 Hz', PADDLE_X, LEFT_DOCK_Y - 32, 'crate');
    this.paddleLabel.setOnClick(() => this.cycleFreq());
    this.add
      .rectangle(PADDLE_X, LEFT_DOCK_Y - 14, 38, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleFreq());

    this.addAnchoredLabel('SALIDA', 494, RIGHT_DOCK_Y - 44, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawRamblaBackground(): void {
    // BAND 1: Smooth Rosario river sky + sun + clouds
    const sky = this.add.graphics().setDepth(0).setScrollFactor(0.15);
    const bands = [0x4c96cc, 0x67acdb, 0x85c1e8, 0xa8d6f3, 0xcbe8fa];
    bands.forEach((c, i) => sky.fillStyle(c, 1).fillRect(-40, i * 26, WORLD_WIDTH + 120, 28));
    sky.fillStyle(0xfef08a, 0.35).fillCircle(365, 28, 20);
    sky.fillStyle(0xfef9c3, 1).fillCircle(365, 28, 11);
    sky.fillStyle(0xffffff, 0.86);
    for (const [cx, cy, cw] of [
      [42, 26, 36],
      [176, 18, 44],
      [294, 32, 32],
      [428, 22, 40]
    ]) {
      sky.fillRect(cx, cy, cw, 6);
      sky.fillRect(cx + 6, cy - 4, cw - 12, 5);
    }

    // BAND 2: Horizon water band + Paraná islands ANCHORED directly on the water horizon (y = 130)!
    const mid = this.add.graphics().setDepth(2).setScrollFactor(0.45);
    const horizonY = 130;
    // Distant river horizon strip below islands
    mid.fillStyle(0x5299bd, 0.72).fillRect(-40, horizonY, WORLD_WIDTH + 120, VIRTUAL_HEIGHT - horizonY);
    mid.fillStyle(0x9bd3eb, 0.45).fillRect(-40, horizonY, WORLD_WIDTH + 120, 2);

    // Islands seated solidly on horizonY (flat waterlines, layered treeline silhouettes, zero floating ellipses!)
    const drawIsland = (x: number, w: number, h: number) => {
      mid.fillStyle(0x3b6e4c, 0.92).fillRect(x, horizonY - 6, w, 6);
      mid.fillStyle(0x4b855c, 0.92);
      for (let tx = x + 6; tx < x + w - 6; tx += 14) {
        const r = 7 + ((tx * 7) % h);
        mid.fillCircle(tx, horizonY - 6, r);
      }
      // Sandbar waterline & soft reflection directly underneath
      mid.fillStyle(0xd6c79c, 0.75).fillRect(x + 2, horizonY - 1, w - 4, 2);
      mid.fillStyle(0x2d5940, 0.25).fillRect(x + 4, horizonY + 2, w - 8, 4);
    };
    drawIsland(16, 128, 7);
    drawIsland(202, 166, 8);
    drawIsland(412, 140, 6);

    // Rambla Catalunya coastal railings & warm lamp posts on left pier
    const coast = this.add.graphics().setDepth(6);
    coast.fillStyle(0x94a3b8, 0.75).fillRect(6, LEFT_DOCK_Y - 12, 126, 2);
    for (let rx = 10; rx <= 130; rx += 20) {
      coast.fillRect(rx, LEFT_DOCK_Y - 12, 2, 12);
    }
    for (const lx of [36, 444]) {
      const base = lx < 200 ? LEFT_DOCK_Y : RIGHT_DOCK_Y;
      coast.fillStyle(0x1e293b, 0.9).fillRect(lx, base - 36, 2, 36);
      coast.fillStyle(0xfef08a, 0.95).fillRect(lx - 2, base - 40, 6, 5);
    }
  }

  private cycleFreq(): void {
    if (this.roomDone) return;
    this.freqIdx = (this.freqIdx + 1) % FREQ_OPTIONS.length;
    sfx.switchClick();
    burstParticles(this, PADDLE_X, LEFT_DOCK_Y - 12, 0x38bdf8, 8, 16);
  }

  private cycleAmp(): void {
    if (this.roomDone) return;
    this.ampIdx = (this.ampIdx + 1) % AMP_OPTIONS.length;
    sfx.switchClick();
    burstParticles(this, HAMMER_X, LEFT_DOCK_Y - 16, 0xfbbf24, 8, 16);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();
    if (this.slipCooldown > 0) this.slipCooldown -= dt;

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const nearHammer = Math.abs(px - HAMMER_X) < 28 && Math.abs(py - LEFT_DOCK_Y) < 24;
    const nearPaddle = !nearHammer && Math.abs(px - PADDLE_X) < 26 && Math.abs(py - LEFT_DOCK_Y) < 24;

    if (this.player.input.consumeUsePressed()) {
      if (nearHammer) this.cycleAmp();
      else if (nearPaddle) this.cycleFreq();
    }

    // Friendly instant water rescue
    if (this.player.sprite.y > VIRTUAL_HEIGHT - 6) {
      sfx.splash();
      this.player.sprite.setPosition(30, LEFT_DOCK_Y - 12);
      (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }

    const freqHz = FREQ_OPTIONS[this.freqIdx];
    const ampOpt = AMP_OPTIONS[this.ampIdx];
    const lambdaM = WAVE_SPEED_MS / freqHz;
    const lambdaPx = lambdaM * PX_PER_METER;
    const ampPx = ampOpt.px;

    this.waveTime += dt * 0.5;
    const k = (Math.PI * 2) / lambdaPx;
    const omega = Math.PI * 2 * freqHz;
    const waveY = (x: number) => WATER_SURFACE_Y - Math.sin(k * (x - FLOAT_A_X) - omega * this.waveTime) * ampPx;

    // Rigid raft resting on 2 floats separated by 3 m (66 px)
    const yA = waveY(FLOAT_A_X);
    const yB = waveY(FLOAT_B_X);
    const raftY = (yA + yB) / 2;
    const tiltDiff = Math.abs(yA - yB);
    const isTilted = tiltDiff > 8;

    // Move raft collider & carry player using FIXED foot-origin (sprite.y = feet!)
    const pBody = this.player.sprite.body as Phaser.Physics.Arcade.Body;
    const dy = raftY - this.prevRaftY;
    const standingOnRaft =
      pBody.blocked.down &&
      Math.abs(this.player.sprite.x - RAFT_CENTER_X) <= RAFT_WIDTH / 2 + 2 &&
      Math.abs(this.player.sprite.y - (this.prevRaftY - 4)) <= 12;

    if (standingOnRaft) {
      if (isTilted && this.slipCooldown <= 0) {
        // Out-of-phase floats tilt the raft and slide the player right off into the water!
        this.slipCooldown = 0.4;
        const slideDir = yB > yA ? 1 : -1;
        pBody.setVelocity(slideDir * 135, -45);
        sfx.overload();
        burstParticles(this, px, py - 4, 0xfb7185, 8, 16);
      } else {
        this.player.sprite.y += dy;
      }
    }

    this.raftBody.enable = !isTilted;
    this.raftCollider.setPosition(RAFT_CENTER_X, raftY);
    this.raftBody.updateFromGameObject();
    this.prevRaftY = raftY;

    // Draw thematic interactive props (Hammer Piston + Paddle Wheel Motor)
    this.propsGfx.clear();
    // 1. Wave Hammer Piston (drops from height proportional to Amplitude A!)
    const hammerCycle = (Math.sin(this.waveTime * omega) + 1) * 0.5;
    const hammerY = LEFT_DOCK_Y - 12 - hammerCycle * ampOpt.dropH;
    this.propsGfx.fillStyle(0x0f172a, 1).fillRect(HAMMER_X - 11, LEFT_DOCK_Y - 38, 4, 38);
    this.propsGfx.fillStyle(0x64748b, 1).fillRect(HAMMER_X - 10, LEFT_DOCK_Y - 37, 2, 37);
    this.propsGfx.fillStyle(0x0f172a, 1).fillRect(HAMMER_X - 11, LEFT_DOCK_Y - 38, 22, 4);
    this.propsGfx.lineStyle(2, 0xcbd5e1, 1).lineBetween(HAMMER_X + 2, LEFT_DOCK_Y - 34, HAMMER_X + 2, hammerY);
    this.propsGfx.fillStyle(0x0f172a, 1).fillRect(HAMMER_X - 6, hammerY - 4, 16, 10);
    this.propsGfx.fillStyle(0xd97706, 1).fillRect(HAMMER_X - 5, hammerY - 3, 14, 8);
    this.propsGfx.fillStyle(0xfef08a, 1).fillRect(HAMMER_X - 4, hammerY - 3, 12, 2);

    // 2. Lateral Paddle Wheel Motor (spins faster with Frequency f!)
    this.propsGfx.fillStyle(0x0f172a, 1).fillRect(PADDLE_X - 10, LEFT_DOCK_Y - 16, 20, 16);
    this.propsGfx.fillStyle(0x0284c7, 1).fillRect(PADDLE_X - 9, LEFT_DOCK_Y - 15, 18, 14);
    const wheelX = WATER_LEFT + 6;
    const wheelY = WATER_SURFACE_Y - 2;
    this.propsGfx.lineStyle(2, 0x0f172a, 1).strokeCircle(wheelX, wheelY, 9);
    for (let i = 0; i < 4; i++) {
      const ang = this.waveTime * omega * 0.5 + (i * Math.PI) / 2;
      this.propsGfx.lineStyle(2, 0xf8fafc, 0.95);
      this.propsGfx.lineBetween(
        wheelX - Math.cos(ang) * 9,
        wheelY - Math.sin(ang) * 9,
        wheelX + Math.cos(ang) * 9,
        wheelY + Math.sin(ang) * 9
      );
    }

    // Draw live sinusoidal river water + beach ball on vertical guide + rigid 2-float raft!
    this.waveGfx.clear();
    this.waveGfx.fillStyle(0x0e7490, 0.86);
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

    // Decorative beach ball near left shore on subtle vertical dotted guide (energy without matter!)
    const ballY = waveY(BALL_X) - 3;
    this.waveGfx.lineStyle(1, 0xe2e8f0, 0.45);
    for (let gy = 112; gy < VIRTUAL_HEIGHT; gy += 6) {
      this.waveGfx.lineBetween(BALL_X, gy, BALL_X, gy + 3);
    }
    this.waveGfx.fillStyle(0x0f172a, 1).fillCircle(BALL_X, ballY, 6);
    this.waveGfx.fillStyle(0xfef08a, 1).fillCircle(BALL_X, ballY, 4.5);
    this.waveGfx.fillStyle(0xef4444, 1).fillRect(BALL_X - 2, ballY - 4, 4, 8);

    // Rigid raft deck connecting FLOAT_A_X and FLOAT_B_X (tilts visibly when floats are out of phase!)
    const raftDeckColor = isTilted ? 0xef4444 : 0xd97706;
    const raftTopColor = isTilted ? 0xfecaca : 0xfef3c7;
    // Two orange barrel floats at exact 3 m spacing
    for (const [fx, fy] of [
      [FLOAT_A_X, yA],
      [FLOAT_B_X, yB]
    ]) {
      this.waveGfx.fillStyle(0x0f172a, 1).fillCircle(fx, fy + 3, 6);
      this.waveGfx.fillStyle(0xf97316, 1).fillCircle(fx, fy + 3, 4.5);
      this.waveGfx.fillStyle(0xffffff, 0.9).fillRect(fx - 3, fy + 2, 6, 2);
    }
    // Rigid wooden plank spanning both floats (drawn from (FLOAT_A_X-7, yA) to (FLOAT_B_X+7, yB))
    this.waveGfx.lineStyle(7, 0x0f172a, 1).lineBetween(FLOAT_A_X - 7, yA - 2, FLOAT_B_X + 7, yB - 2);
    this.waveGfx.lineStyle(4, raftDeckColor, 1).lineBetween(FLOAT_A_X - 6, yA - 2, FLOAT_B_X + 6, yB - 2);
    this.waveGfx.lineStyle(1.5, raftTopColor, 0.9).lineBetween(FLOAT_A_X - 5, yA - 3.5, FLOAT_B_X + 5, yB - 3.5);

    // Sync world labels
    const cam = this.cameras.main;
    const fmtF = Number.isInteger(freqHz) ? `${freqHz}` : freqHz.toFixed(1).replace('.', ',');

    this.hammerLabel.setText(`Martillo: ${ampOpt.label}`);
    this.hammerLabel.setWorldPos(HAMMER_X, LEFT_DOCK_Y - 48, cam);
    this.hammerLabel.setVariant(nearHammer ? 'active' : 'crate');
    this.hammerLabel.setFocused(nearHammer);
    if (nearHammer) this.drawFocusBracket(HAMMER_X, LEFT_DOCK_Y - 18, 28, 34, 0xfbbf24);

    this.paddleLabel.setText(`Paletas: ${fmtF} Hz`);
    this.paddleLabel.setWorldPos(PADDLE_X, LEFT_DOCK_Y - 30, cam);
    this.paddleLabel.setVariant(nearPaddle ? 'active' : 'crate');
    this.paddleLabel.setFocused(nearPaddle);
    if (nearPaddle) this.drawFocusBracket(PADDLE_X, LEFT_DOCK_Y - 10, 26, 22, 0x38bdf8);

    // ZERO-SPOILER TechBoard: only fixed environment specs + raw chosen settings!
    this.hud.setTechBoard([
      { text: 'Agua: v = 6 m/s · Apoyos: 3 m', tone: 'dim' },
      { text: `Paletas: f = ${fmtF} Hz`, tone: 'accent' },
      { text: `Martillo: A = ${ampOpt.label}`, tone: 'vector' }
    ]);

    // Open right pier exit: physically reaching the flag wins directly!
    if (!this.roomDone && px >= 478 && py <= RIGHT_DOCK_Y + 4) {
      this.finishRoom();
    }
  }
}
