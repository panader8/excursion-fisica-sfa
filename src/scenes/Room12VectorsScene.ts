import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

type AllyState = 'waiting' | 'following' | 'left' | 'right';

interface TugAlly {
  id: string;
  labelText: string;
  forceN: number;
  homeX: number;
  homeY: number;
  yOff: number;
  state: AllyState;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  label: WorldLabelHandle;
}

const WORLD_WIDTH = 560;
const FLOOR_Y = 148;
const ROPE_Y = FLOOR_Y - 12;

// Both sides start with 1 fixed base NPC pulling with identical 150 N -> rope starts taut at 0 N!
const BASE_FORCE_N = 150;
const TARGET_NET_N = 100;
const SNAP_THRESHOLD_N = 200; // |netN| >= 200 N snaps the rope and resets the tug-of-war!

const LEFT_ZONE_X = 96;
const BASE_LEFT_X = 128;
const CENTER_X = 186;
const GOAL_X = 228;
const BASE_RIGHT_X = 244;
const RIGHT_ZONE_X = 274;
const GATE_X = 514;

export class Room12VectorsScene extends BaseRoomScene {
  private allies: TugAlly[] = [];
  private followingAlly: TugAlly | null = null;
  private knotX = CENTER_X;
  private knotVx = 0;

  private ropeGfx!: Phaser.GameObjects.Graphics;
  private baseLeftNpc!: Phaser.GameObjects.Image;
  private baseRightNpc!: Phaser.GameObjects.Image;
  private leftZoneLabel!: WorldLabelHandle;
  private rightZoneLabel!: WorldLabelHandle;

  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;

  private winDone = false;
  private gateOpen = false;
  private snapStrainTimer = 0;
  private snapBrokenTimer = 0;
  private snapSfxPlayed = false;

  constructor() {
    super(SCENE_KEYS.ROOM_1_2);
  }

  public create(): void {
    this.allies = [];
    this.followingAlly = null;
    this.knotX = CENTER_X;
    this.knotVx = 0;
    this.winDone = false;
    this.gateOpen = false;
    this.snapStrainTimer = 0;
    this.snapBrokenTimer = 0;
    this.snapSfxPlayed = false;

    // Player spawns on the far LEFT so the whole rope + both base NPCs are visible immediately,
    // and the intro pan sweeps cleanly across the entire schoolyard to the right exit gate!
    this.initRoomBase({
      roomId: '1.2',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#8ec5e8',
      player: { x: 26, y: FLOOR_Y - 12 }
    });

    this.drawSchoolyardBackground();

    // BAND 3: Bright sunlit schoolyard patio tiles
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x94a3b8, 0xe2e8f0, 0xf8fafc, false);

    // Patio tile seams + painted tug-of-war court lines
    const court = this.add.graphics().setDepth(10);
    court.fillStyle(0x64748b, 0.45);
    for (let tx = 24; tx < WORLD_WIDTH; tx += 28) {
      court.fillRect(tx, FLOOR_Y + 5, 1, VIRTUAL_HEIGHT - FLOOR_Y - 5);
    }
    // Team drop zone pads painted subtly on patio floor (Left <- vs Right ->)
    court.fillStyle(0xf43f5e, 0.22).fillRect(LEFT_ZONE_X - 24, FLOOR_Y + 1, 48, 4);
    court.fillStyle(0x0284c7, 0.22).fillRect(RIGHT_ZONE_X - 24, FLOOR_Y + 1, 48, 4);
    // Crisp painted court markers: Center (0 N) & Right Goal (100 N ->)
    court.fillStyle(0xf8fafc, 1).fillRect(CENTER_X - 1, FLOOR_Y, 2, 12);
    court.fillStyle(0x10b981, 1).fillRect(GOAL_X - 1, FLOOR_Y, 3, 12);

    // Green victory pennant pole at GOAL_X
    court.fillStyle(0x0f172a, 1).fillRect(GOAL_X - 1, FLOOR_Y - 26, 2, 26);
    court.fillStyle(0x10b981, 1).fillTriangle(GOAL_X + 1, FLOOR_Y - 26, GOAL_X + 14, FLOOR_Y - 21, GOAL_X + 1, FLOOR_Y - 16);
    court.fillStyle(0xd1fae5, 1).fillRect(GOAL_X + 2, FLOOR_Y - 23, 5, 2);

    // 1 Fixed Base NPC on EACH side (both 150 N -> rope starts taut & balanced at 0 N!)
    this.add.ellipse(BASE_LEFT_X, FLOOR_Y, 16, 4, 0x0f172a, 0.28).setDepth(15);
    this.baseLeftNpc = this.add.image(BASE_LEFT_X, FLOOR_Y - 12, 'tug_rival').setDepth(17);

    this.add.ellipse(BASE_RIGHT_X, FLOOR_Y, 16, 4, 0x0f172a, 0.28).setDepth(15);
    this.baseRightNpc = this.add.image(BASE_RIGHT_X, FLOOR_Y - 12, 'tug_ally_pull').setDepth(17);

    // Clickable drop zones for Left & Right sides of the rope
    const leftDropRect = this.add
      .rectangle(LEFT_ZONE_X, FLOOR_Y - 16, 56, 40, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true });
    leftDropRect.on('pointerdown', () => {
      if (this.followingAlly) this.assignFollowingToSide('left');
    });
    const rightDropRect = this.add
      .rectangle(RIGHT_ZONE_X, FLOOR_Y - 16, 56, 40, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true });
    rightDropRect.on('pointerdown', () => {
      if (this.followingAlly) this.assignFollowingToSide('right');
    });

    // Subtle drop-zone labels (only highlighted when escorting a classmate!)
    this.leftZoneLabel = overlay.createWorldLabel('← Lado IZQ', LEFT_ZONE_X, FLOOR_Y - 34, 'dim');
    this.rightZoneLabel = overlay.createWorldLabel('Lado DER →', RIGHT_ZONE_X, FLOOR_Y - 34, 'dim');
    this.leftZoneLabel.setOnClick(() => {
      if (this.followingAlly) this.assignFollowingToSide('left');
    });
    this.rightZoneLabel.setOnClick(() => {
      if (this.followingAlly) this.assignFollowingToSide('right');
    });

    // Braided tug-of-war rope + center bandana knot
    this.ropeGfx = this.add.graphics().setDepth(19);

    // Framed Schoolyard Exit Gate on far right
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
    this.addAnchoredLabel('SALIDA', 540, FLOOR_Y - 24, 'dim');

    // BAND 4: 5 STRICTLY NEUTRAL IDENTICAL CLASSMATES
    // Multiple valid winning solutions for +100 N -> (no trivial single 100 N shortcut!):
    //   1) 0,08 kN + 20 N on Right  (= +100 N)
    //   2) 150 N on Right + 50 N on Left (= +100 N)
    //   3) 0,18 kN on Right + 0,08 kN on Left (= +100 N)
    //   4) 150 N + 50 N on Right & 0,08 kN + 20 N on Left (= +100 N)
    // And stacking >= 200 N net difference (e.g. 150 + 50 on same side, or 180 + 80) SNAPS the rope!
    const defs: Array<{ id: string; label: string; forceN: number; x: number; yOff: number }> = [
      { id: '1', label: '150 N', forceN: 150, x: 314, yOff: -22 },
      { id: '2', label: '50 N', forceN: 50, x: 350, yOff: -40 },
      { id: '3', label: '0,18 kN', forceN: 180, x: 386, yOff: -22 },
      { id: '4', label: '0,08 kN', forceN: 80, x: 424, yOff: -40 },
      { id: '5', label: '20 N', forceN: 20, x: 460, yOff: -22 }
    ];

    for (const d of defs) {
      const homeY = FLOOR_Y - 12;
      const shadow = this.add.ellipse(d.x, FLOOR_Y, 16, 4, 0x0f172a, 0.28).setDepth(15);
      const sprite = this.add
        .image(d.x, homeY, 'tug_ally_idle')
        .setDepth(18)
        .setInteractive({ useHandCursor: true });
      const label = overlay.createWorldLabel(d.label, d.x, homeY + d.yOff, 'crate');

      const ally: TugAlly = {
        id: d.id,
        labelText: d.label,
        forceN: d.forceN,
        homeX: d.x,
        homeY,
        yOff: d.yOff,
        state: 'waiting',
        sprite,
        shadow,
        label
      };
      sprite.on('pointerdown', () => this.interactWithAlly(ally));
      label.setOnClick(() => this.interactWithAlly(ally));
      this.allies.push(ally);
    }

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawSchoolyardBackground(): void {
    // BAND 1: Bright Rosario morning sky gradient + sun + soft clouds
    const sky = this.add.graphics().setDepth(0).setScrollFactor(0.15);
    const skyBands = [0x589fd2, 0x6fb2df, 0x89c4ea, 0xa5d5f3, 0xc3e5f9];
    skyBands.forEach((col, i) => {
      sky.fillStyle(col, 1).fillRect(-40, i * 24, WORLD_WIDTH + 120, 26);
    });
    sky.fillStyle(0xfef08a, 0.35).fillCircle(340, 32, 22);
    sky.fillStyle(0xfef9c3, 1).fillCircle(340, 32, 12);
    sky.fillStyle(0xffffff, 0.86);
    for (const [cx, cy, cw] of [
      [56, 30, 34],
      [176, 22, 42],
      [272, 36, 30],
      [392, 26, 38]
    ]) {
      sky.fillRect(cx, cy, cw, 6);
      sky.fillRect(cx + 6, cy - 4, cw - 12, 5);
    }

    // BAND 2: Schoolyard trees, SFA brick facade with arched windows, and Argentine flagpole
    const mid = this.add.graphics().setDepth(2).setScrollFactor(0.5);
    for (const tx of [36, 152, 296, 430]) {
      mid.fillStyle(0x4d7c5f, 0.85).fillCircle(tx, 92, 20);
      mid.fillStyle(0x5e9471, 0.85).fillCircle(tx + 12, 96, 16);
      mid.fillStyle(0x6ea880, 0.85).fillCircle(tx - 10, 98, 14);
    }

    mid.fillStyle(0xa96252, 0.92).fillRect(58, 76, 256, 74);
    mid.fillStyle(0x945243, 0.92).fillRect(58, 76, 256, 6);
    mid.fillStyle(0xe2e8f0, 0.95).fillRect(54, 72, 264, 5);
    for (let wx = 74; wx <= 284; wx += 34) {
      mid.fillStyle(0xf1f5f9, 0.95).fillRect(wx - 2, 90, 20, 28);
      mid.fillStyle(0x93c5fd, 0.85).fillRect(wx, 92, 16, 24);
      mid.fillStyle(0xe0f2fe, 0.85).fillRect(wx + 2, 94, 5, 10);
      mid.fillStyle(0xf1f5f9, 0.95).fillRect(wx + 7, 92, 2, 24);
      mid.fillStyle(0xf1f5f9, 0.95).fillRect(wx, 103, 16, 2);
    }
    mid.fillStyle(0xcbd5e1, 0.92).fillRect(-20, 118, WORLD_WIDTH + 80, 32);
    mid.fillStyle(0x94a3b8, 0.92).fillRect(-20, 118, WORLD_WIDTH + 80, 3);

    const mastX = 352;
    mid.fillStyle(0x64748b, 1).fillRect(mastX, 54, 2, 94);
    mid.fillStyle(0xfef08a, 1).fillRect(mastX - 1, 52, 4, 3);
    mid.fillStyle(0x38bdf8, 1).fillRect(mastX + 2, 56, 24, 4);
    mid.fillStyle(0xffffff, 1).fillRect(mastX + 2, 60, 24, 4);
    mid.fillStyle(0x38bdf8, 1).fillRect(mastX + 2, 64, 24, 4);
    mid.fillStyle(0xfacc15, 1).fillRect(mastX + 12, 61, 4, 2);
  }

  private getSideForces(): { leftN: number; rightN: number; netN: number } {
    const leftExtra = this.allies.reduce((s, a) => s + (a.state === 'left' ? a.forceN : 0), 0);
    const rightExtra = this.allies.reduce((s, a) => s + (a.state === 'right' ? a.forceN : 0), 0);
    const leftN = BASE_FORCE_N + leftExtra;
    const rightN = BASE_FORCE_N + rightExtra;
    return { leftN, rightN, netN: rightN - leftN };
  }

  private findFocusedAlly(maxDist = 34): TugAlly | null {
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    let best: TugAlly | null = null;
    let bestD = maxDist;
    for (const a of this.allies) {
      if (a.state === 'following') continue;
      const d = Phaser.Math.Distance.Between(px, py, a.sprite.x, a.sprite.y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  private getFocusedDropSide(): 'left' | 'right' | null {
    if (!this.followingAlly) return null;
    const px = this.player.sprite.x;
    if (Math.abs(px - LEFT_ZONE_X) < 42) return 'left';
    if (Math.abs(px - RIGHT_ZONE_X) < 42) return 'right';
    return null;
  }

  private assignFollowingToSide(side: 'left' | 'right'): void {
    if (!this.followingAlly || this.winDone || this.snapBrokenTimer > 0) return;
    const ally = this.followingAlly;
    ally.state = side;
    ally.sprite.setTexture(side === 'left' ? 'tug_rival' : 'tug_ally_pull');
    this.followingAlly = null;
    sfx.switchClick();
    burstParticles(this, ally.sprite.x, ally.sprite.y - 2, side === 'left' ? 0xf43f5e : 0x38bdf8, 8, 16);
  }

  private interactWithAlly(ally: TugAlly): void {
    if (this.roomDone || this.winDone || this.snapBrokenTimer > 0) return;

    if (ally.state === 'left' || ally.state === 'right') {
      // Step off the rope and return to waiting spot
      ally.state = 'waiting';
      ally.sprite.setTexture('tug_ally_idle');
      sfx.switchClick();
      burstParticles(this, ally.sprite.x, ally.sprite.y - 2, 0x94a3b8, 6, 14);
      return;
    }

    if (ally.state === 'waiting') {
      // If already escorting someone else, send previous back to waiting
      if (this.followingAlly) {
        this.followingAlly.state = 'waiting';
        this.followingAlly.sprite.setTexture('tug_ally_idle');
      }
      ally.state = 'following';
      this.followingAlly = ally;
      sfx.pickup();
      burstParticles(this, ally.sprite.x, ally.sprite.y - 4, 0x38bdf8, 8, 16);
    }
  }

  private resetTugAfterSnap(): void {
    this.followingAlly = null;
    for (const a of this.allies) {
      a.state = 'waiting';
      a.sprite.setTexture('tug_ally_idle');
      a.sprite.setPosition(a.homeX, a.homeY);
    }
    this.knotX = CENTER_X;
    this.knotVx = 0;
    this.snapStrainTimer = 0;
    this.snapBrokenTimer = 0;
    this.snapSfxPlayed = false;
    burstParticles(this, CENTER_X, ROPE_Y, 0xf8fafc, 12, 18);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    const focusedDropSide = this.roomDone || this.winDone || this.snapBrokenTimer > 0 ? null : this.getFocusedDropSide();
    const focusedAlly =
      this.roomDone || this.winDone || this.snapBrokenTimer > 0 || focusedDropSide
        ? null
        : this.findFocusedAlly(34);

    if (this.player.input.consumeUsePressed()) {
      if (focusedDropSide && this.followingAlly) {
        this.assignFollowingToSide(focusedDropSide);
      } else if (focusedAlly) {
        this.interactWithAlly(focusedAlly);
      } else if (this.followingAlly) {
        // Drop/cancel following cleanly if pressed away from rope zones
        this.followingAlly.state = 'waiting';
        this.followingAlly.sprite.setTexture('tug_ally_idle');
        this.followingAlly = null;
        sfx.drop();
      }
    }

    const { leftN, rightN, netN } = this.getSideForces();
    const isSnapOverload = !this.winDone && Math.abs(netN) >= SNAP_THRESHOLD_N;

    // Rope snap countdown & automatic reset (like falling in water in Room 1.1!)
    if (this.snapBrokenTimer > 0) {
      this.snapBrokenTimer -= dt;
      if (this.snapBrokenTimer <= 0) {
        this.resetTugAfterSnap();
      }
    } else if (isSnapOverload) {
      this.snapStrainTimer += dt;
      if (!this.snapSfxPlayed) {
        this.snapSfxPlayed = true;
        sfx.overload();
        this.shakeMicro(0.005, 140);
      }
      if (Math.random() < 0.35) {
        burstParticles(this, this.knotX, ROPE_Y, 0xef4444, 3, 14);
      }
      if (this.snapStrainTimer >= 0.85) {
        // ¡CRACK! The rope snaps and resets the tug-of-war!
        this.snapBrokenTimer = 0.9;
        sfx.overload();
        this.shakeMicro(0.011, 240);
        burstParticles(this, this.knotX, ROPE_Y, 0xef4444, 24, 32);
        burstParticles(this, this.knotX, ROPE_Y, 0xfde68a, 14, 26);
      }
    } else {
      this.snapStrainTimer = 0;
      this.snapSfxPlayed = false;
    }

    // Target knot X along the patio court
    let targetKnotX = CENTER_X;
    if (this.winDone) {
      targetKnotX = GOAL_X + 10;
    } else if (netN === 0) {
      targetKnotX = CENTER_X;
    } else {
      targetKnotX = Phaser.Math.Clamp(CENTER_X + (netN / TARGET_NET_N) * (GOAL_X - CENTER_X), 144, GOAL_X + 12);
    }

    const springAcc = (targetKnotX - this.knotX) * 26 - this.knotVx * 8;
    this.knotVx += springAcc * dt;
    this.knotX = Phaser.Math.Clamp(this.knotX + this.knotVx * dt, 142, GOAL_X + 14);

    // Base NPCs shift subtly with rope tension
    const shift = (this.knotX - CENTER_X) * 0.14;
    this.baseLeftNpc.setPosition(BASE_LEFT_X + shift, FLOOR_Y - 12);
    this.baseRightNpc.setPosition(BASE_RIGHT_X + shift, FLOOR_Y - 12);

    // Sync all 5 classmates
    const cam = this.cameras.main;
    let leftSlot = 0;
    let rightSlot = 0;

    for (const a of this.allies) {
      if (a.state === 'following') {
        // Walks cleanly right behind the student
        const followX = this.player.sprite.x - this.player.facing * 18;
        const fx = Phaser.Math.Linear(a.sprite.x, followX, Math.min(1, dt * 12));
        a.sprite.setPosition(fx, FLOOR_Y - 12);
        a.shadow.setPosition(fx, FLOOR_Y);
        a.label.setVisible(true);
        a.label.setWorldPos(fx, FLOOR_Y - 34, cam);
        a.label.setVariant('active');
        a.label.setFocused(false);
      } else if (a.state === 'left') {
        const ax = Math.max(48, this.baseLeftNpc.x - 20 - leftSlot * 18);
        a.sprite.setPosition(ax, FLOOR_Y - 12);
        a.shadow.setPosition(ax, FLOOR_Y);
        a.label.setVisible(false);
        a.label.setFocused(false);
        if (focusedAlly === a) {
          this.drawFocusBracket(ax, FLOOR_Y - 12, 20, 26, 0xfbbf24);
        }
        leftSlot++;
      } else if (a.state === 'right') {
        const ax = Math.min(308, this.baseRightNpc.x + 20 + rightSlot * 18);
        a.sprite.setPosition(ax, FLOOR_Y - 12);
        a.shadow.setPosition(ax, FLOOR_Y);
        a.label.setVisible(false);
        a.label.setFocused(false);
        if (focusedAlly === a) {
          this.drawFocusBracket(ax, FLOOR_Y - 12, 20, 26, 0xfbbf24);
        }
        rightSlot++;
      } else {
        a.sprite.setPosition(a.homeX, a.homeY);
        a.shadow.setPosition(a.homeX, FLOOR_Y);
        const isFocused = focusedAlly === a;
        if (isFocused) {
          this.drawFocusBracket(a.homeX, a.homeY, 20, 26, 0x38bdf8);
        }
        a.label.setVisible(true);
        a.label.setWorldPos(a.homeX, a.homeY + a.yOff, cam);
        a.label.setVariant(isFocused ? 'active' : 'crate');
        a.label.setFocused(isFocused);
      }
    }

    // Drop zone labels only appear when escorting a classmate so playfield stays ultra clean!
    const showDropZones = Boolean(this.followingAlly) && !this.winDone && this.snapBrokenTimer <= 0;
    this.leftZoneLabel.setVisible(showDropZones);
    this.rightZoneLabel.setVisible(showDropZones);
    if (showDropZones) {
      this.leftZoneLabel.setWorldPos(LEFT_ZONE_X, FLOOR_Y - 36, cam);
      this.leftZoneLabel.setVariant(focusedDropSide === 'left' ? 'active' : 'warn');
      this.leftZoneLabel.setFocused(focusedDropSide === 'left');

      this.rightZoneLabel.setWorldPos(RIGHT_ZONE_X, FLOOR_Y - 36, cam);
      this.rightZoneLabel.setVariant(focusedDropSide === 'right' ? 'active' : 'accent');
      this.rightZoneLabel.setFocused(focusedDropSide === 'right');

      if (focusedDropSide === 'left') {
        this.drawFocusBracket(LEFT_ZONE_X, FLOOR_Y - 12, 44, 28, 0xf43f5e);
      } else if (focusedDropSide === 'right') {
        this.drawFocusBracket(RIGHT_ZONE_X, FLOOR_Y - 12, 44, 28, 0x38bdf8);
      }
    }

    // Draw braided tug-of-war rope (or snapped halves during break reset!)
    const ropeStartX = leftSlot > 0 ? Math.max(42, this.baseLeftNpc.x - 20 - (leftSlot - 1) * 18 - 8) : this.baseLeftNpc.x - 8;
    const ropeEndX = rightSlot > 0 ? Math.min(314, this.baseRightNpc.x + 20 + (rightSlot - 1) * 18 + 8) : this.baseRightNpc.x + 8;

    this.ropeGfx.clear();
    if (this.snapBrokenTimer > 0) {
      // Snapped rope recoiling to both sides!
      const gap = 16 + (0.9 - this.snapBrokenTimer) * 28;
      this.ropeGfx.lineStyle(4, 0x0f172a, 0.95);
      this.ropeGfx.lineBetween(ropeStartX, ROPE_Y, Math.max(ropeStartX + 4, this.knotX - gap), ROPE_Y + 6);
      this.ropeGfx.lineBetween(Math.min(ropeEndX - 4, this.knotX + gap), ROPE_Y + 6, ropeEndX, ROPE_Y);
      this.ropeGfx.lineStyle(2, 0xef4444, 1);
      this.ropeGfx.lineBetween(ropeStartX, ROPE_Y, Math.max(ropeStartX + 4, this.knotX - gap), ROPE_Y + 6);
      this.ropeGfx.lineBetween(Math.min(ropeEndX - 4, this.knotX + gap), ROPE_Y + 6, ropeEndX, ROPE_Y);
    } else {
      const vibY = isSnapOverload ? Math.sin(this.time.now * 0.09) * 2.5 : 0;
      const ropeMain = isSnapOverload ? 0xef4444 : this.winDone ? 0x34d399 : 0xd99b52;
      const ropeHi = isSnapOverload ? 0xfecaca : this.winDone ? 0xd1fae5 : 0xfde68a;

      this.ropeGfx.lineStyle(5, 0x0f172a, 0.95);
      this.ropeGfx.lineBetween(ropeStartX, ROPE_Y + vibY, ropeEndX, ROPE_Y - vibY);
      this.ropeGfx.lineStyle(3, ropeMain, 1);
      this.ropeGfx.lineBetween(ropeStartX, ROPE_Y + vibY, ropeEndX, ROPE_Y - vibY);
      this.ropeGfx.lineStyle(1, ropeHi, 0.85);
      this.ropeGfx.lineBetween(ropeStartX, ROPE_Y - 1 + vibY, ropeEndX, ROPE_Y - 1 - vibY);

      // Center bandana knot
      const kx = Math.round(this.knotX);
      const ky = Math.round(ROPE_Y);
      const knotCol = this.winDone ? 0x10b981 : isSnapOverload ? 0xef4444 : netN === 0 ? 0x38bdf8 : 0xf59e0b;
      this.ropeGfx.fillStyle(0x0f172a, 1).fillRect(kx - 4, ky - 4, 8, 8);
      this.ropeGfx.fillStyle(knotCol, 1).fillRect(kx - 3, ky - 3, 6, 6);
      this.ropeGfx.fillStyle(0x0f172a, 1).fillTriangle(kx - 4, ky + 4, kx + 4, ky + 4, kx, ky + 13);
      this.ropeGfx.fillStyle(knotCol, 1).fillTriangle(kx - 3, ky + 4, kx + 3, ky + 4, kx, ky + 11);
    }

    // Causal cable from green victory line to exit gate
    this.drawCausalCable(
      [
        [GOAL_X, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y - 2]
      ],
      this.winDone
    );

    // Win check: exact +100 N -> crosses the green goal line!
    if (!this.winDone && this.snapBrokenTimer <= 0 && netN === TARGET_NET_N && this.knotX >= GOAL_X - 2) {
      this.winDone = true;
      sfx.switchClick();
      this.shakeMicro(0.006, 120);
      burstParticles(this, GOAL_X, ROPE_Y, 0x10b981, 22, 26);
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

    // Unified Technical Instrument Board: Izq + Der = Resultado | Meta / Alerta de ruptura
    const resultText =
      this.snapBrokenTimer > 0
        ? '¡SOGA ROTA! Reiniciando...'
        : netN === 0
          ? '0 N (empate)'
          : netN > 0
            ? `${netN} N →${this.winDone ? ' ✓' : ''}`
            : `${Math.abs(netN)} N ←`;
    const resultTone =
      this.snapBrokenTimer > 0 || isSnapOverload
        ? 'warn'
        : this.winDone || netN === TARGET_NET_N
          ? 'ok'
          : netN === 0
            ? 'accent'
            : 'vector';

    const statusChip = this.followingAlly
      ? { text: `Llevando ${this.followingAlly.labelText} → dejalo en IZQ o DER`, tone: 'vector' as const }
      : this.winDone
        ? { text: 'Meta: 100 N → ✓', tone: 'ok' as const }
        : this.snapBrokenTimer > 0 || isSnapOverload
          ? { text: `¡Demasiada tensión! (≥ ${SNAP_THRESHOLD_N} N rompe la soga)`, tone: 'warn' as const }
          : netN > TARGET_NET_N
            ? { text: 'Te pasaste de 100 N → compensá en IZQ', tone: 'vector' as const }
            : { text: 'Meta: 100 N →', tone: 'accent' as const };

    this.hud.setTechBoard([
      { text: `Izq: ← ${leftN} N`, tone: 'warn' },
      { text: '+', tone: 'op' },
      { text: `Der: ${rightN} N →`, tone: 'accent' },
      { text: '=', tone: 'op' },
      { text: resultText, tone: resultTone },
      statusChip
    ]);

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 522) {
      this.finishRoom();
    }
  }
}
