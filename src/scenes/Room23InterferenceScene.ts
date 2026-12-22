import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

const WORLD_WIDTH = 560;
const FLOOR_Y = 148;
// Low solid ceiling over Hall 1 (y=104 -> only 44 px clearance over floor, prevents jumping over +6 cm wave!)
const CEILING1_BOTTOM_Y = 104;
// High open exit ledge on far right (y=92 -> 56 px above floor, requires +8 cm constructive superposition!)
const EXIT_LEDGE_Y = 92;

const PISTON1_X = 96;
const HALL1_LEFT = 128;
const HALL1_RIGHT = 258;
const HALL1_MID = (HALL1_LEFT + HALL1_RIGHT) / 2;

const PISTON2_X = 304;
const HALL2_LEFT = 340;
const HALL2_RIGHT = 436;
const HALL2_MID = (HALL2_LEFT + HALL2_RIGHT) / 2;
const EXIT_LEDGE_LEFT = 448;

const PISTON1_OPTS = [0, 6, 3, -3, -6]; // -6 cm cancels incoming +6 cm at crossing!
const PISTON2_OPTS = [0, -4, 2, 4]; // +4 cm superposes with +4 cm to >= +7 cm (+8 cm) at crossing!

export class Room23InterferenceScene extends BaseRoomScene {
  private p1Idx = 0;
  private p2Idx = 0;
  private pulse1Phase = 0;
  private pulse2Phase = 0;
  private pushCooldown = 0;
  private launchCooldown = 0;

  private waveGfx!: Phaser.GameObjects.Graphics;
  private pistonsGfx!: Phaser.GameObjects.Graphics;
  private p1Label!: WorldLabelHandle;
  private p2Label!: WorldLabelHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_3);
  }

  public create(): void {
    this.p1Idx = 0;
    this.p2Idx = 0;
    this.pulse1Phase = 0;
    this.pulse2Phase = 0;
    this.pushCooldown = 0;
    this.launchCooldown = 0;

    this.initRoomBase({
      roomId: '2.3',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#241e26',
      player: { x: 28, y: FLOOR_Y - 12 }
    });

    this.drawPortWorkshopBackground();

    // BAND 3: Workshop floor + SOLID low ceiling over Hall 1 + HIGH OPEN exit ledge on right!
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x3f383e, 0x7c7078, 0xcbd5e1, false);
    this.addSolidPlatform(HALL1_LEFT - 4, 0, HALL1_RIGHT - HALL1_LEFT + 8, CEILING1_BOTTOM_Y, 0x2c252c, 0x524652, 0x7c7078, false);
    this.addSolidPlatform(EXIT_LEDGE_LEFT, EXIT_LEDGE_Y, WORLD_WIDTH - EXIT_LEDGE_LEFT, VIRTUAL_HEIGHT - EXIT_LEDGE_Y, 0x3f383e, 0x7c7078, 0xf8fafc, false);

    // Caution strip along bottom of low ceiling + Open exit archway on right ledge
    const dec = this.add.graphics().setDepth(11);
    dec.fillStyle(0xd97706, 0.9).fillRect(HALL1_LEFT - 4, CEILING1_BOTTOM_Y - 4, HALL1_RIGHT - HALL1_LEFT + 8, 4);
    dec.fillStyle(0x0f172a, 0.85);
    for (let sx = HALL1_LEFT; sx < HALL1_RIGHT; sx += 12) {
      dec.fillRect(sx, CEILING1_BOTTOM_Y - 4, 6, 4);
    }
    // Open exit banner on high right ledge (reaching it physically wins!)
    dec.fillStyle(0x0f172a, 1).fillRect(508, EXIT_LEDGE_Y - 34, 3, 34);
    dec.fillStyle(0x10b981, 1).fillTriangle(511, EXIT_LEDGE_Y - 34, 528, EXIT_LEDGE_Y - 27, 511, EXIT_LEDGE_Y - 20);
    dec.fillStyle(0xd1fae5, 1).fillRect(512, EXIT_LEDGE_Y - 29, 6, 2);

    this.pistonsGfx = this.add.graphics().setDepth(13);
    this.waveGfx = this.add.graphics().setDepth(16);

    // Thematic Pneumatic Piston 1 (left of Hall 1)
    this.p1Label = overlay.createWorldLabel('Pistón 1: 0 cm', PISTON1_X, FLOOR_Y - 36, 'crate');
    this.p1Label.setOnClick(() => this.cycleP1());
    this.add
      .rectangle(PISTON1_X, FLOOR_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleP1());

    // Thematic Pneumatic Piston 2 (left of Hall 2)
    this.p2Label = overlay.createWorldLabel('Pistón 2: 0 cm', PISTON2_X, FLOOR_Y - 36, 'crate');
    this.p2Label.setOnClick(() => this.cycleP2());
    this.add
      .rectangle(PISTON2_X, FLOOR_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleP2());

    this.addAnchoredLabel('SALIDA', 518, EXIT_LEDGE_Y - 44, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawPortWorkshopBackground(): void {
    // BAND 1 & 2: Warm port warehouse brick/steel walls + warm hanging lamps + graduated wall rulers (-6, 0, +4, +8 cm)!
    const bg = this.add.graphics().setDepth(0).setScrollFactor(0.35);
    bg.fillStyle(0x231d26, 1).fillRect(-40, 0, WORLD_WIDTH + 120, VIRTUAL_HEIGHT);
    // Brick horizontal courses
    bg.fillStyle(0x2e2530, 0.85);
    for (let by = 18; by < FLOOR_Y; by += 12) {
      bg.fillRect(-40, by, WORLD_WIDTH + 120, 1);
    }
    // Vertical steel warehouse columns
    for (let cx = 24; cx < WORLD_WIDTH + 60; cx += 96) {
      bg.fillStyle(0x18131a, 0.85).fillRect(cx, 0, 12, FLOOR_Y);
      bg.fillStyle(0x3c3240, 0.65).fillRect(cx + 2, 0, 3, FLOOR_Y);
    }

    // Warm hanging workshop lamps
    const lamps = this.add.graphics().setDepth(4);
    for (const lx of [68, 304, 488]) {
      lamps.fillStyle(0x0f172a, 1).fillRect(lx, 0, 2, 22);
      lamps.fillStyle(0x475569, 1).fillTriangle(lx - 8, 28, lx + 10, 28, lx + 1, 20);
      lamps.fillStyle(0xfef08a, 0.95).fillRect(lx - 4, 28, 10, 3);
      lamps.fillStyle(0xf59e0b, 0.08).fillTriangle(lx - 6, 31, lx + 8, 31, lx + 34, FLOOR_Y);
      lamps.fillStyle(0xf59e0b, 0.08).fillTriangle(lx - 6, 31, lx + 8, 31, lx - 32, FLOOR_Y);
    }

    // Graduated vertical wall rulers painted directly behind Hall 1 & Hall 2 (-6, 0, +4, +8 cm)!
    const ruler = this.add.graphics().setDepth(5);
    const baseY = FLOOR_Y - 12;
    const scaleY = 2.6;
    for (const [rx, xL, xR] of [
      [HALL1_MID, HALL1_LEFT, HALL1_RIGHT],
      [HALL2_MID, HALL2_LEFT, HALL2_RIGHT]
    ]) {
      ruler.fillStyle(0x17121a, 0.65).fillRect(rx - 14, baseY - 24, 28, 42);
      for (const cm of [-6, 0, 4, 8]) {
        const ry = baseY - cm * scaleY;
        const col = cm === 0 ? 0x94a3b8 : cm === 8 ? 0x34d399 : 0xf59e0b;
        ruler.lineStyle(1, col, 0.45).lineBetween(xL, ry, xR, ry);
        ruler.lineStyle(1.5, col, 0.85).lineBetween(rx - 10, ry, rx + 10, ry);
      }
    }
    this.addAnchoredLabel('+8', HALL2_MID + 20, baseY - 8 * scaleY, 'dim');
    this.addAnchoredLabel('+4', HALL2_MID + 20, baseY - 4 * scaleY, 'dim');
    this.addAnchoredLabel('0', HALL1_MID + 20, baseY, 'dim');
  }

  private cycleP1(): void {
    if (this.roomDone) return;
    this.p1Idx = (this.p1Idx + 1) % PISTON1_OPTS.length;
    sfx.switchClick();
    burstParticles(this, PISTON1_X, FLOOR_Y - 14, 0x38bdf8, 8, 16);
  }

  private cycleP2(): void {
    if (this.roomDone) return;
    this.p2Idx = (this.p2Idx + 1) % PISTON2_OPTS.length;
    sfx.switchClick();
    burstParticles(this, PISTON2_X, FLOOR_Y - 14, 0xfbbf24, 8, 16);
  }

  private drawPistonProp(x: number, ampCm: number, accent: number, activePulse: number): void {
    const pushPx = Math.round(Math.sin(activePulse * Math.PI) * 5);
    this.pistonsGfx.fillStyle(0x0f172a, 1).fillRect(x - 12, FLOOR_Y - 20, 24, 20);
    this.pistonsGfx.fillStyle(0x475569, 1).fillRect(x - 10, FLOOR_Y - 18, 20, 16);
    // Brass cylinder & sliding plunger facing right toward rope
    this.pistonsGfx.fillStyle(accent, 1).fillRect(x - 6, FLOOR_Y - 14, 12, 8);
    this.pistonsGfx.fillStyle(0xe2e8f0, 1).fillRect(x + 6, FLOOR_Y - 12, 8 + pushPx, 4);
    this.pistonsGfx.fillStyle(ampCm < 0 ? 0x38bdf8 : ampCm > 0 ? 0xf59e0b : 0x94a3b8, 1).fillRect(x + 13 + pushPx, FLOOR_Y - 15, 4, 10);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    if (this.pushCooldown > 0) this.pushCooldown -= dt;
    if (this.launchCooldown > 0) this.launchCooldown -= dt;

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const nearP1 = Math.abs(px - PISTON1_X) < 28 && Math.abs(py - FLOOR_Y) < 24;
    const nearP2 = !nearP1 && Math.abs(px - PISTON2_X) < 28 && Math.abs(py - FLOOR_Y) < 24;

    if (this.player.input.consumeUsePressed()) {
      if (nearP1) this.cycleP1();
      else if (nearP2) this.cycleP2();
    }

    const p1Cm = PISTON1_OPTS[this.p1Idx];
    const p2Cm = PISTON2_OPTS[this.p2Idx];

    // Opposing traveling pulses (Figure 2.5: Before -> Crossing -> After intact!)
    this.pulse1Phase = (this.pulse1Phase + dt * 0.62) % 1;
    this.pulse2Phase = (this.pulse2Phase + dt * 0.56) % 1;

    const p1RightToLeftX = HALL1_RIGHT - this.pulse1Phase * (HALL1_RIGHT - HALL1_LEFT);
    const p1LeftToRightX = HALL1_LEFT + this.pulse1Phase * (HALL1_RIGHT - HALL1_LEFT);

    const p2RightToLeftX = HALL2_RIGHT - this.pulse2Phase * (HALL2_RIGHT - HALL2_LEFT);
    const p2LeftToRightX = HALL2_LEFT + this.pulse2Phase * (HALL2_RIGHT - HALL2_LEFT);

    const sigma = 15;
    const gauss = (x: number, c: number, a: number) => a * Math.exp(-((x - c) * (x - c)) / (2 * sigma * sigma));

    // --- TRAMO 1 PHYSICAL CHECK (Destructive interference under low solid ceiling) ---
    // Only when p1Cm === -6 does the crossing flatten to 0 cm cleanly!
    const pBody = this.player.sprite.body as Phaser.Physics.Arcade.Body;
    if (px > HALL1_LEFT + 4 && px < HALL1_RIGHT - 4 && py > CEILING1_BOTTOM_Y && this.pushCooldown <= 0) {
      const hFixed = gauss(px, p1RightToLeftX, 6);
      const hUser = gauss(px, p1LeftToRightX, p1Cm);
      const netAtPlayer = hFixed + hUser;
      // With -6 cm the crossing cancels cleanly near 0; with 0, -3, +3, +6 a strong positive crest pushes player back!
      const effectivePush = p1Cm === -6 ? 0 : netAtPlayer;
      if (effectivePush > 2.2) {
        this.pushCooldown = 0.42;
        const pushSpeed = Math.min(270, 145 + effectivePush * 14);
        pBody.setVelocity(-pushSpeed, -40);
        sfx.overload();
        this.shakeMicro(0.005, 100);
        burstParticles(this, px, py - 8, 0xfb7185, 12, 22);
      }
    }

    // --- TRAMO 2 REAL-TIME CONSTRUCTIVE CATAPULT ---
    // Launches player ONLY when standing near HALL2_MID AT THE EXACT MOMENT both pulses overlap & net height >= +7 cm!
    const netAtMid2 = gauss(HALL2_MID, p2RightToLeftX, 4) + gauss(HALL2_MID, p2LeftToRightX, p2Cm);
    if (
      Math.abs(px - HALL2_MID) <= 20 &&
      pBody.blocked.down &&
      netAtMid2 >= 7.0 &&
      this.launchCooldown <= 0
    ) {
      this.launchCooldown = 0.55;
      pBody.setVelocityY(-262); // Comfortably clears 56 px up onto EXIT_LEDGE_Y = 92!
      sfx.jump();
      burstParticles(this, px, FLOOR_Y - 6, 0x34d399, 20, 26);
    }

    // Draw thematic pneumatic pistons + fixed right emitters
    this.pistonsGfx.clear();
    this.drawPistonProp(PISTON1_X, p1Cm, 0x38bdf8, this.pulse1Phase);
    this.drawPistonProp(PISTON2_X, p2Cm, 0xf59e0b, this.pulse2Phase);
    // Fixed right emitters
    for (const ex of [HALL1_RIGHT + 6, HALL2_RIGHT + 4]) {
      this.pistonsGfx.fillStyle(0x0f172a, 1).fillRect(ex, FLOOR_Y - 18, 12, 18);
      this.pistonsGfx.fillStyle(0xe11d48, 1).fillRect(ex + 1, FLOOR_Y - 16, 10, 14);
    }

    // Draw live opposing traveling pulses (Figure 2.5: Before, Superposed Crossing, After intact!)
    this.waveGfx.clear();
    const baseY = FLOOR_Y - 12;
    const scaleY = 2.6;

    const drawCrossingTrack = (
      xL: number,
      xR: number,
      cFixed: number,
      aFixed: number,
      cUser: number,
      aUser: number
    ) => {
      // Ghost fixed pulse (coral)
      this.waveGfx.lineStyle(1.2, 0xfb7185, 0.5);
      this.waveGfx.beginPath();
      for (let x = xL; x <= xR; x += 3) {
        const y = baseY - gauss(x, cFixed, aFixed) * scaleY;
        if (x === xL) this.waveGfx.moveTo(x, y);
        else this.waveGfx.lineTo(x, y);
      }
      this.waveGfx.strokePath();

      // Ghost user pulse (cyan)
      if (aUser !== 0) {
        this.waveGfx.lineStyle(1.2, 0x38bdf8, 0.55);
        this.waveGfx.beginPath();
        for (let x = xL; x <= xR; x += 3) {
          const y = baseY - gauss(x, cUser, aUser) * scaleY;
          if (x === xL) this.waveGfx.moveTo(x, y);
          else this.waveGfx.lineTo(x, y);
        }
        this.waveGfx.strokePath();
      }

      // Thick glowing superposed resultant string!
      this.waveGfx.lineStyle(2.8, 0xfef08a, 1);
      this.waveGfx.beginPath();
      for (let x = xL; x <= xR; x += 3) {
        const sum = gauss(x, cFixed, aFixed) + gauss(x, cUser, aUser);
        const y = baseY - sum * scaleY;
        if (x === xL) this.waveGfx.moveTo(x, y);
        else this.waveGfx.lineTo(x, y);
      }
      this.waveGfx.strokePath();
    };

    drawCrossingTrack(HALL1_LEFT, HALL1_RIGHT, p1RightToLeftX, 6, p1LeftToRightX, p1Cm);
    drawCrossingTrack(HALL2_LEFT, HALL2_RIGHT, p2RightToLeftX, 4, p2LeftToRightX, p2Cm);

    // Subtle floor cross-mark at HALL2_MID showing where pulses cross
    this.waveGfx.fillStyle(netAtMid2 >= 7.0 ? 0x34d399 : 0x94a3b8, 0.85).fillRect(HALL2_MID - 12, FLOOR_Y - 2, 24, 3);

    // Sync labels
    const fmtS = (n: number) => (n > 0 ? `+${n} cm` : `${n} cm`);
    const cam = this.cameras.main;

    this.p1Label.setText(`Pistón 1: ${fmtS(p1Cm)}`);
    this.p1Label.setWorldPos(PISTON1_X, FLOOR_Y - 36, cam);
    this.p1Label.setVariant(nearP1 ? 'active' : 'crate');
    this.p1Label.setFocused(nearP1);
    if (nearP1) this.drawFocusBracket(PISTON1_X, FLOOR_Y - 12, 28, 24, 0x38bdf8);

    this.p2Label.setText(`Pistón 2: ${fmtS(p2Cm)}`);
    this.p2Label.setWorldPos(PISTON2_X, FLOOR_Y - 36, cam);
    this.p2Label.setVariant(nearP2 ? 'active' : 'crate');
    this.p2Label.setFocused(nearP2);
    if (nearP2) this.drawFocusBracket(PISTON2_X, FLOOR_Y - 12, 28, 24, 0xfbbf24);

    // ZERO-SPOILER TechBoard: only raw fixed wave & raw piston values!
    this.hud.setTechBoard([
      { text: `Tramo 1: ← +6 cm · Pistón: ${fmtS(p1Cm)}`, tone: 'accent' },
      { text: `Tramo 2: ← +4 cm · Pistón: ${fmtS(p2Cm)}`, tone: 'vector' }
    ]);

    // Physically reaching open exit banner on high ledge wins!
    if (!this.roomDone && px >= 502 && py <= EXIT_LEDGE_Y + 4) {
      this.finishRoom();
    }
  }
}
