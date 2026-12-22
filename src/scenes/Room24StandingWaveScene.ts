import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

const WORLD_WIDTH = 720;
const FLOOR_Y = 144;
const LEDGE_Y = 92; // 52 px above STRING_Y=144 -> unreachable from flat floor (max jump 40.3 px), reachable from antinode peak (144 - 22 = 122 -> gap 30 px)!
const STRING_Y = 144;
const MAX_AMP_PX = 22;
const BEAM_BOTTOM_Y = 114; // 30 px above STRING_Y -> leaves 10 px clearance above 20 px tall student at a NODE, hits head at an ANTINODE!

// Cuerda 1 (span = 192 px): low solid beam at u = 1/2 (x = 208)
const PEG1_X = 76;
const STRING1_LEFT = 112;
const STRING1_RIGHT = 304;
const BEAM1_X = STRING1_LEFT + (STRING1_RIGHT - STRING1_LEFT) * 0.5; // 208

// Repisa intermedia de descanso (oneWay, y = 92)
const MID_LEDGE_LEFT = 306;
const MID_LEDGE_RIGHT = 412;
const PEG2_X = 368;

// Cuerda 2 (span = 192 px): low solid beam at u = 1/3 (x = 480)
const STRING2_LEFT = 416;
const STRING2_RIGHT = 608;
const BEAM2_X = STRING2_LEFT + Math.round((STRING2_RIGHT - STRING2_LEFT) / 3); // 480

// Salida abierta (y = 92)
const EXIT_LEDGE_LEFT = 612;

const MODES1 = [1, 2, 3]; // Only 2 panzas puts a node at u = 1/2 and lifts at u = 3/4!
const MODES2 = [1, 2, 3, 4]; // Starts at 2 panzas (hits beam at u = 1/3); only 3 panzas puts a node at u = 1/3 and lifts at u = 5/6!

export class Room24StandingWaveScene extends BaseRoomScene {
  private mode1Idx = 0; // Starts at 1 panza
  private mode2Idx = 1; // Starts at 2 panzas
  private oscTime = 0;
  private checkpointX = 28;
  private checkpointY = FLOOR_Y - 12;

  private stringGfx!: Phaser.GameObjects.Graphics;
  private pegsGfx!: Phaser.GameObjects.Graphics;
  private riderCol!: Phaser.GameObjects.Rectangle;
  private riderBody!: Phaser.Physics.Arcade.StaticBody;
  private peg1Label!: WorldLabelHandle;
  private peg2Label!: WorldLabelHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_4);
  }

  public create(): void {
    this.mode1Idx = 0;
    this.mode2Idx = 1;
    this.oscTime = 0;
    this.checkpointX = 28;
    this.checkpointY = FLOOR_Y - 12;

    this.initRoomBase({
      roomId: '2.4',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#241819',
      player: { x: 28, y: FLOOR_Y - 12 }
    });

    this.drawTheaterStageBackground();

    // BAND 3: Left start floor, Mid resting ledge (oneWay y=92), and Open Right Exit ledge (y=92)
    this.addSolidPlatform(0, FLOOR_Y, STRING1_LEFT, VIRTUAL_HEIGHT - FLOOR_Y, 0x4f3428, 0x8f6046, 0xd4a373, false);
    this.addSolidPlatform(MID_LEDGE_LEFT, LEDGE_Y, MID_LEDGE_RIGHT - MID_LEDGE_LEFT, 10, 0x4f3428, 0x8f6046, 0xe8c39e, true);
    this.addSolidPlatform(EXIT_LEDGE_LEFT, LEDGE_Y, WORLD_WIDTH - EXIT_LEDGE_LEFT, VIRTUAL_HEIGHT - LEDGE_Y, 0x4f3428, 0x8f6046, 0xf8fafc, false);

    // Two SOLID low hanging stage beams: Beam 1 at u=1/2 of String 1, Beam 2 at u=1/3 of String 2!
    this.addSolidPlatform(BEAM1_X - 14, 0, 28, BEAM_BOTTOM_Y, 0x2b1e22, 0x5c3d42, 0x8f6066, false);
    this.addSolidPlatform(BEAM2_X - 14, 0, 28, BEAM_BOTTOM_Y, 0x2b1e22, 0x5c3d42, 0x8f6066, false);

    // Subtle hazard paint along bottom edge of each low stage beam + Open exit flag on far right
    const stageDec = this.add.graphics().setDepth(11);
    for (const bx of [BEAM1_X, BEAM2_X]) {
      stageDec.fillStyle(0xd97706, 0.92).fillRect(bx - 14, BEAM_BOTTOM_Y - 4, 28, 4);
      stageDec.fillStyle(0x0f172a, 0.85);
      for (let sx = bx - 12; sx < bx + 12; sx += 8) {
        stageDec.fillRect(sx, BEAM_BOTTOM_Y - 4, 4, 4);
      }
    }
    // Fixed wooden anchor posts for both strings
    for (const sx of [STRING1_LEFT, STRING1_RIGHT, STRING2_LEFT, STRING2_RIGHT]) {
      stageDec.fillStyle(0x0f172a, 1).fillRect(sx - 3, STRING_Y - 8, 6, VIRTUAL_HEIGHT - (STRING_Y - 8));
      stageDec.fillStyle(0x7c533b, 1).fillRect(sx - 2, STRING_Y - 7, 4, VIRTUAL_HEIGHT - (STRING_Y - 7));
    }
    // Open theater exit flag on right ledge
    stageDec.fillStyle(0x0f172a, 1).fillRect(674, LEDGE_Y - 34, 3, 34);
    stageDec.fillStyle(0x10b981, 1).fillTriangle(677, LEDGE_Y - 34, 694, LEDGE_Y - 27, 677, LEDGE_Y - 20);
    stageDec.fillStyle(0xd1fae5, 1).fillRect(678, LEDGE_Y - 29, 6, 2);

    // Dynamic follower collider that tracks the player's exact live string height y(x, t)!
    this.riderCol = this.add.rectangle(STRING1_LEFT + 20, STRING_Y + 4, 24, 8, 0x000000, 0).setDepth(13);
    this.physics.add.existing(this.riderCol, true);
    this.riderBody = this.riderCol.body as Phaser.Physics.Arcade.StaticBody;
    this.riderBody.checkCollision.down = false;
    this.riderBody.checkCollision.left = false;
    this.riderBody.checkCollision.right = false;
    this.riderBody.checkCollision.up = true;
    this.physics.add.collider(this.player.sprite, this.riderCol);

    this.pegsGfx = this.add.graphics().setDepth(13);
    this.stringGfx = this.add.graphics().setDepth(16);

    // Thematic Guitar/Violin Tuning Peg 1 (left floor)
    this.peg1Label = overlay.createWorldLabel('Clavija 1: 1 panza', PEG1_X, FLOOR_Y - 36, 'crate');
    this.peg1Label.setOnClick(() => this.cycleMode1());
    this.add
      .rectangle(PEG1_X, FLOOR_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleMode1());

    // Thematic Guitar/Violin Tuning Peg 2 (mid resting ledge)
    this.peg2Label = overlay.createWorldLabel('Clavija 2: 2 panzas', PEG2_X, LEDGE_Y - 36, 'crate');
    this.peg2Label.setOnClick(() => this.cycleMode2());
    this.add
      .rectangle(PEG2_X, LEDGE_Y - 14, 42, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleMode2());

    this.addAnchoredLabel('SALIDA', 684, LEDGE_Y - 44, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawTheaterStageBackground(): void {
    // BAND 1 & 2: Warm wooden theater stage with acoustic paneling, velvet side curtains & warm spotlights (bridge to Unit 3!)
    const bg = this.add.graphics().setDepth(0).setScrollFactor(0.3);
    bg.fillStyle(0x211618, 1).fillRect(-40, 0, WORLD_WIDTH + 120, VIRTUAL_HEIGHT);
    // Warm carved wood acoustic wall panels
    for (let px = 12; px < WORLD_WIDTH + 80; px += 56) {
      bg.fillStyle(0x3a241e, 0.9).fillRect(px, 24, 46, 120);
      bg.fillStyle(0x4d3027, 0.7).fillRect(px + 4, 28, 38, 112);
      bg.lineStyle(1, 0x6e4738, 0.45).strokeRect(px + 4, 28, 38, 112);
    }
    // Velvet crimson theater valance curtains along top
    const curtains = this.add.graphics().setDepth(3).setScrollFactor(0.5);
    curtains.fillStyle(0x7f1d1d, 0.92).fillRect(-20, 0, WORLD_WIDTH + 80, 18);
    curtains.fillStyle(0x991b1b, 0.9).fillRect(-20, 14, WORLD_WIDTH + 80, 4);
    curtains.fillStyle(0xfacc15, 0.85).fillRect(-20, 18, WORLD_WIDTH + 80, 2);

    // Warm overhead theater spotlights casting golden cones onto the stage
    const lights = this.add.graphics().setDepth(4);
    for (const lx of [84, 256, 368, 540, 668]) {
      lights.fillStyle(0x0f172a, 1).fillRect(lx - 5, 18, 10, 6);
      lights.fillStyle(0xfef08a, 0.95).fillRect(lx - 3, 24, 6, 2);
      lights.fillStyle(0xf59e0b, 0.08).fillTriangle(lx - 4, 26, lx + 4, 26, lx + 36, VIRTUAL_HEIGHT);
      lights.fillStyle(0xf59e0b, 0.08).fillTriangle(lx - 4, 26, lx + 4, 26, lx - 36, VIRTUAL_HEIGHT);
    }
  }

  private drawTuningPeg(x: number, baseY: number, modeN: number, accent: number): void {
    this.pegsGfx.fillStyle(0x0f172a, 1).fillRect(x - 5, baseY - 22, 10, 22);
    this.pegsGfx.fillStyle(0x7c533b, 1).fillRect(x - 3, baseY - 20, 6, 20);
    // Rotating brass tuning key handle (angle reflects current harmonic mode!)
    const ang = (modeN - 1) * 0.78;
    const cx = x;
    const cy = baseY - 18;
    this.pegsGfx.lineStyle(4, 0x0f172a, 1);
    this.pegsGfx.lineBetween(cx - Math.cos(ang) * 9, cy - Math.sin(ang) * 9, cx + Math.cos(ang) * 9, cy + Math.sin(ang) * 9);
    this.pegsGfx.lineStyle(2, accent, 1);
    this.pegsGfx.lineBetween(cx - Math.cos(ang) * 8, cy - Math.sin(ang) * 8, cx + Math.cos(ang) * 8, cy + Math.sin(ang) * 8);
    this.pegsGfx.fillStyle(0xfef08a, 1).fillCircle(cx, cy, 3);
  }

  private cycleMode1(): void {
    if (this.roomDone) return;
    this.mode1Idx = (this.mode1Idx + 1) % MODES1.length;
    sfx.switchClick();
    burstParticles(this, PEG1_X, FLOOR_Y - 18, 0xfbbf24, 8, 16);
  }

  private cycleMode2(): void {
    if (this.roomDone) return;
    this.mode2Idx = (this.mode2Idx + 1) % MODES2.length;
    sfx.switchClick();
    burstParticles(this, PEG2_X, LEDGE_Y - 18, 0x38bdf8, 8, 16);
  }

  private stringHeightAt(x: number, xL: number, xR: number, modeN: number): number {
    const u = Phaser.Math.Clamp((x - xL) / (xR - xL), 0, 1);
    // Smooth, readable oscillation speed so player can ride peaks comfortably!
    const cosT = Math.cos(this.oscTime * (1.8 + modeN * 0.45));
    return STRING_Y - Math.sin(modeN * Math.PI * u) * MAX_AMP_PX * cosT;
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    // Save mid-ledge checkpoint once player reaches the resting ledge!
    if (px >= MID_LEDGE_LEFT + 8 && px <= MID_LEDGE_RIGHT - 8 && py <= LEDGE_Y + 4) {
      this.checkpointX = MID_LEDGE_LEFT + 28;
      this.checkpointY = LEDGE_Y - 12;
    }

    const nearPeg1 = Math.abs(px - PEG1_X) < 28 && Math.abs(py - FLOOR_Y) < 24;
    const nearPeg2 = !nearPeg1 && Math.abs(px - PEG2_X) < 28 && Math.abs(py - LEDGE_Y) < 24;

    if (this.player.input.consumeUsePressed()) {
      if (nearPeg1) this.cycleMode1();
      else if (nearPeg2) this.cycleMode2();
    }

    const mode1 = MODES1[this.mode1Idx];
    const mode2 = MODES2[this.mode2Idx];
    this.oscTime += dt;

    // --- LIVE VIBRATING STRING WALKING PHYSICS (NO invisible flat floor, NO artificial trampoline!) ---
    const overStr1 = px >= STRING1_LEFT - 2 && px <= STRING1_RIGHT + 2;
    const overStr2 = px >= STRING2_LEFT - 2 && px <= STRING2_RIGHT + 2;
    const pBody = this.player.sprite.body as Phaser.Physics.Arcade.Body;

    if (overStr1 || overStr2) {
      const sy = overStr1
        ? this.stringHeightAt(px, STRING1_LEFT, STRING1_RIGHT, mode1)
        : this.stringHeightAt(px, STRING2_LEFT, STRING2_RIGHT, mode2);

      // Keep the small follower platform aligned with exact instantaneous string height y(x, t)!
      this.riderBody.enable = true;
      this.riderCol.setPosition(px, sy + 4);
      this.riderBody.updateFromGameObject();

      // If player feet are resting on the vibrating string, smoothly follow y(x, t) up & down!
      if (pBody.velocity.y >= -8 && py >= sy - 5 && py <= sy + 12) {
        this.player.sprite.y = sy;
      }

      // Check real head collision against low solid stage beams (student height ≈ 20 px, feet at py)
      const hitBeam1 = overStr1 && Math.abs(px - BEAM1_X) < 18 && py - 20 < BEAM_BOTTOM_Y;
      const hitBeam2 = overStr2 && Math.abs(px - BEAM2_X) < 18 && py - 20 < BEAM_BOTTOM_Y;
      if (hitBeam1 || hitBeam2) {
        sfx.overload();
        this.shakeMicro(0.006, 130);
        burstParticles(this, px, BEAM_BOTTOM_Y, 0xef4444, 14, 22);
        this.player.sprite.setPosition(this.checkpointX, this.checkpointY);
        pBody.setVelocity(0, 0);
      }
    } else {
      this.riderBody.enable = false;
    }

    // Pit rescue to latest checkpoint
    if (py > VIRTUAL_HEIGHT - 6) {
      sfx.drop();
      this.player.sprite.setPosition(this.checkpointX, this.checkpointY);
      pBody.setVelocity(0, 0);
    }

    // Draw thematic tuning pegs
    this.pegsGfx.clear();
    this.drawTuningPeg(PEG1_X, FLOOR_Y, mode1, 0xfbbf24);
    this.drawTuningPeg(PEG2_X, LEDGE_Y, mode2, 0x38bdf8);

    // Draw BOTH standing-wave strings (ONLY semi-transparent envelope + live vibrating string, NO orange node dots!)
    this.stringGfx.clear();
    const drawStandingString = (xL: number, xR: number, modeN: number) => {
      const span = xR - xL;
      // Soft semi-transparent envelope showing amplitude profile
      for (const sign of [-1, 1]) {
        this.stringGfx.lineStyle(1.2, 0x7dd3fc, 0.34);
        this.stringGfx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const u = i / 64;
          const x = xL + u * span;
          const y = STRING_Y - sign * Math.sin(modeN * Math.PI * u) * MAX_AMP_PX;
          if (i === 0) this.stringGfx.moveTo(x, y);
          else this.stringGfx.lineTo(x, y);
        }
        this.stringGfx.strokePath();
      }
      // Live vibrating golden theater string
      this.stringGfx.lineStyle(3, 0xfef08a, 1);
      this.stringGfx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const u = i / 64;
        const x = xL + u * span;
        const y = this.stringHeightAt(x, xL, xR, modeN);
        if (i === 0) this.stringGfx.moveTo(x, y);
        else this.stringGfx.lineTo(x, y);
      }
      this.stringGfx.strokePath();
    };

    drawStandingString(STRING1_LEFT, STRING1_RIGHT, mode1);
    drawStandingString(STRING2_LEFT, STRING2_RIGHT, mode2);

    // Sync tuning peg labels
    const cam = this.cameras.main;
    const plural = (n: number) => (n === 1 ? '1 panza' : `${n} panzas`);

    this.peg1Label.setText(`Clavija 1: ${plural(mode1)}`);
    this.peg1Label.setWorldPos(PEG1_X, FLOOR_Y - 36, cam);
    this.peg1Label.setVariant(nearPeg1 ? 'active' : 'crate');
    this.peg1Label.setFocused(nearPeg1);
    if (nearPeg1) this.drawFocusBracket(PEG1_X, FLOOR_Y - 14, 26, 26, 0xfbbf24);

    this.peg2Label.setText(`Clavija 2: ${plural(mode2)}`);
    this.peg2Label.setWorldPos(PEG2_X, LEDGE_Y - 36, cam);
    this.peg2Label.setVariant(nearPeg2 ? 'active' : 'crate');
    this.peg2Label.setFocused(nearPeg2);
    if (nearPeg2) this.drawFocusBracket(PEG2_X, LEDGE_Y - 14, 26, 26, 0x38bdf8);

    // ZERO-SPOILER TechBoard: only raw string mode settings!
    this.hud.setTechBoard([
      { text: `Cuerda 1: ${plural(mode1)}`, tone: 'accent' },
      { text: `Cuerda 2: ${plural(mode2)}`, tone: 'vector' }
    ]);

    // Open exit ledge: physically reaching the exit flag wins!
    if (!this.roomDone && px >= 666 && py <= LEDGE_Y + 4) {
      this.finishRoom();
    }
  }
}
