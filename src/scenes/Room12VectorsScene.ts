import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

interface TugAlly {
  id: '1' | '2' | '3';
  labelText: string;
  forceN: number;
  homeX: number;
  homeY: number;
  pulling: boolean;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  label: WorldLabelHandle;
}

const WORLD_WIDTH = 520;
const FLOOR_Y = 148;
const ROPE_Y = FLOOR_Y - 12;
const LEFT_TEAM_N = 200;
const TARGET_NET_N = 100;
const CENTER_X = 192;
const GOAL_X = 248;
const LOSE_X = 138;
const GATE_X = 468;

export class Room12VectorsScene extends BaseRoomScene {
  private allies: TugAlly[] = [];
  private knotX = LOSE_X;
  private knotVx = 0;

  private ropeGfx!: Phaser.GameObjects.Graphics;
  private rivals: Phaser.GameObjects.Image[] = [];
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;

  private winDone = false;
  private gateOpen = false;
  private overloadFlashTimer = 0;
  private overloadSfxCooldown = 0;

  constructor() {
    super(SCENE_KEYS.ROOM_1_2);
  }

  public create(): void {
    this.allies = [];
    this.rivals = [];
    this.knotX = LOSE_X;
    this.knotVx = 0;
    this.winDone = false;
    this.gateOpen = false;
    this.overloadFlashTimer = 0;
    this.overloadSfxCooldown = 0;

    this.initRoomBase({
      roomId: '1.2',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#8ec5e8',
      player: { x: 288, y: FLOOR_Y - 12 }
    });

    this.drawSchoolyardBackground();

    // BAND 3: Bright sunlit schoolyard patio tiles
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x94a3b8, 0xe2e8f0, 0xf8fafc, false);

    // Patio tile seams + painted tug-of-war court lines (Left Lose, Center 0 N, Right Goal 100 N)
    const court = this.add.graphics().setDepth(10);
    court.fillStyle(0x64748b, 0.45);
    for (let tx = 24; tx < WORLD_WIDTH; tx += 28) {
      court.fillRect(tx, FLOOR_Y + 5, 1, VIRTUAL_HEIGHT - FLOOR_Y - 5);
    }
    // Subtle colored ground zones on patio floor
    court.fillStyle(0xef4444, 0.22).fillRect(72, FLOOR_Y + 1, LOSE_X - 72, 4);
    court.fillStyle(0x10b981, 0.28).fillRect(GOAL_X, FLOOR_Y + 1, 36, 4);
    // Crisp painted court lines
    court.fillStyle(0xef4444, 0.95).fillRect(LOSE_X - 1, FLOOR_Y, 2, 10);
    court.fillStyle(0xf8fafc, 1).fillRect(CENTER_X - 1, FLOOR_Y, 2, 12);
    court.fillStyle(0x10b981, 1).fillRect(GOAL_X - 1, FLOOR_Y, 3, 12);

    // Small green victory pennant pole right at GOAL_X so target line is unmistakable
    court.fillStyle(0x0f172a, 1).fillRect(GOAL_X - 1, FLOOR_Y - 26, 2, 26);
    court.fillStyle(0x10b981, 1).fillTriangle(GOAL_X + 1, FLOOR_Y - 26, GOAL_X + 14, FLOOR_Y - 21, GOAL_X + 1, FLOOR_Y - 16);
    court.fillStyle(0xd1fae5, 1).fillRect(GOAL_X + 2, FLOOR_Y - 23, 5, 2);

    // Left rival team (2 classmates pulling LEFT with combined 200 N, faithful to Booklet Example 4)
    for (const rx of [82, 104]) {
      this.add.ellipse(rx, FLOOR_Y, 16, 4, 0x0f172a, 0.28).setDepth(15);
      const rival = this.add.image(rx, FLOOR_Y - 12, 'tug_rival').setDepth(17);
      this.rivals.push(rival);
    }

    // Braided tug-of-war rope + center bandana knot
    this.ropeGfx = this.add.graphics().setDepth(19);

    // Framed Schoolyard Exit Gate on right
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

    // BAND 4: 3 STRICTLY NEUTRAL IDENTICAL CLASSMATES (prefix trap: 0,18 kN = 180 N)
    const defs: Array<{ id: '1' | '2' | '3'; label: string; forceN: number; x: number }> = [
      { id: '1', label: '→ 120 N', forceN: 120, x: 326 },
      { id: '2', label: '→ 80 N', forceN: 80, x: 374 },
      { id: '3', label: '→ 0,18 kN', forceN: 180, x: 422 }
    ];

    for (const d of defs) {
      const homeY = FLOOR_Y - 12;
      const shadow = this.add.ellipse(d.x, FLOOR_Y, 16, 4, 0x0f172a, 0.28).setDepth(15);
      const sprite = this.add
        .image(d.x, homeY, 'tug_ally_idle')
        .setDepth(18)
        .setInteractive({ useHandCursor: true });
      const label = overlay.createWorldLabel(d.label, d.x, homeY - 22, 'crate');

      const ally: TugAlly = {
        id: d.id,
        labelText: d.label,
        forceN: d.forceN,
        homeX: d.x,
        homeY,
        pulling: false,
        sprite,
        shadow,
        label
      };
      sprite.on('pointerdown', () => this.toggleAlly(ally));
      label.setOnClick(() => this.toggleAlly(ally));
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
    // Sun
    sky.fillStyle(0xfef08a, 0.35).fillCircle(320, 32, 22);
    sky.fillStyle(0xfef9c3, 1).fillCircle(320, 32, 12);
    // Fluffy pixel clouds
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

    // BAND 2: Schoolyard trees, SFA brick school building with arches, and Argentine flagpole
    const mid = this.add.graphics().setDepth(2).setScrollFactor(0.5);
    // Distant leafy trees behind patio wall
    for (const tx of [36, 152, 286, 412]) {
      mid.fillStyle(0x4d7c5f, 0.85).fillCircle(tx, 92, 20);
      mid.fillStyle(0x5e9471, 0.85).fillCircle(tx + 12, 96, 16);
      mid.fillStyle(0x6ea880, 0.85).fillCircle(tx - 10, 98, 14);
    }

    // Classic Rosario school brick facade with cream cornice & tall arched windows
    mid.fillStyle(0xa96252, 0.92).fillRect(58, 76, 250, 74);
    mid.fillStyle(0x945243, 0.92).fillRect(58, 76, 250, 6);
    mid.fillStyle(0xe2e8f0, 0.95).fillRect(54, 72, 258, 5); // cream roof cornice
    // Arched classroom windows
    for (let wx = 74; wx <= 278; wx += 34) {
      mid.fillStyle(0xf1f5f9, 0.95).fillRect(wx - 2, 90, 20, 28);
      mid.fillStyle(0x93c5fd, 0.85).fillRect(wx, 92, 16, 24);
      mid.fillStyle(0xe0f2fe, 0.85).fillRect(wx + 2, 94, 5, 10);
      mid.fillStyle(0xf1f5f9, 0.95).fillRect(wx + 7, 92, 2, 24);
      mid.fillStyle(0xf1f5f9, 0.95).fillRect(wx, 103, 16, 2);
    }
    // Lower courtyard perimeter wall extending to right
    mid.fillStyle(0xcbd5e1, 0.92).fillRect(-20, 118, WORLD_WIDTH + 80, 32);
    mid.fillStyle(0x94a3b8, 0.92).fillRect(-20, 118, WORLD_WIDTH + 80, 3);

    // Schoolyard flagpole with Argentine flag!
    const mastX = 342;
    mid.fillStyle(0x64748b, 1).fillRect(mastX, 54, 2, 94);
    mid.fillStyle(0xfef08a, 1).fillRect(mastX - 1, 52, 4, 3);
    mid.fillStyle(0x38bdf8, 1).fillRect(mastX + 2, 56, 24, 4);
    mid.fillStyle(0xffffff, 1).fillRect(mastX + 2, 60, 24, 4);
    mid.fillStyle(0x38bdf8, 1).fillRect(mastX + 2, 64, 24, 4);
    mid.fillStyle(0xfacc15, 1).fillRect(mastX + 12, 61, 4, 2); // Sol de Mayo
  }

  private getRightForceN(): number {
    return this.allies.reduce((sum, a) => sum + (a.pulling ? a.forceN : 0), 0);
  }

  private findFocusedAlly(maxDist = 42): TugAlly | null {
    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    let best: TugAlly | null = null;
    let bestD = maxDist;
    for (const a of this.allies) {
      const d = Phaser.Math.Distance.Between(px, py, a.sprite.x, a.sprite.y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  private toggleAlly(ally: TugAlly): void {
    if (this.roomDone || this.winDone) return;
    ally.pulling = !ally.pulling;
    ally.sprite.setTexture(ally.pulling ? 'tug_ally_pull' : 'tug_ally_idle');
    sfx.switchClick();
    burstParticles(this, ally.sprite.x, ally.sprite.y - 2, ally.pulling ? 0x38bdf8 : 0x94a3b8, 8, 16);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    if (this.overloadSfxCooldown > 0) this.overloadSfxCooldown -= dt;
    if (this.overloadFlashTimer > 0) this.overloadFlashTimer -= dt;

    const focusedAlly = this.roomDone || this.winDone ? null : this.findFocusedAlly(42);
    if (this.player.input.consumeUsePressed() && focusedAlly) {
      this.toggleAlly(focusedAlly);
    }

    const rightN = this.getRightForceN();
    const netN = rightN - LEFT_TEAM_N;
    const isOverload = netN > TARGET_NET_N;

    // Target knot X along the patio court based on net force
    let targetKnotX = CENTER_X;
    if (this.winDone) {
      targetKnotX = GOAL_X + 12;
    } else if (netN === 0) {
      targetKnotX = CENTER_X;
    } else if (netN < 0) {
      targetKnotX = Phaser.Math.Clamp(CENTER_X + netN * 0.27, LOSE_X, CENTER_X);
    } else if (isOverload) {
      // Straining wildly right before the goal line — rope shakes and warns!
      targetKnotX = GOAL_X - 8;
      this.overloadFlashTimer = 0.25;
      if (this.overloadSfxCooldown <= 0) {
        this.overloadSfxCooldown = 1.1;
        sfx.overload();
        this.shakeMicro(0.005, 110);
        burstParticles(this, this.knotX, ROPE_Y, 0xef4444, 8, 16);
      }
    } else {
      targetKnotX = Phaser.Math.Clamp(CENTER_X + (netN / TARGET_NET_N) * (GOAL_X - CENTER_X + 10), CENTER_X, GOAL_X + 10);
    }

    // Smooth damped tug physics for the rope knot
    const springAcc = (targetKnotX - this.knotX) * 28 - this.knotVx * 8;
    this.knotVx += springAcc * dt;
    this.knotX = Phaser.Math.Clamp(this.knotX + this.knotVx * dt, LOSE_X - 4, GOAL_X + 14);

    // Position left rivals gently shifting with the rope
    const shift = (this.knotX - CENTER_X) * 0.16;
    this.rivals[0].setPosition(82 + shift, FLOOR_Y - 12);
    this.rivals[1].setPosition(104 + shift, FLOOR_Y - 12);

    // Sync allies (either pulling on the right side of the rope or waiting along the patio)
    const cam = this.cameras.main;
    let pullSlot = 0;
    for (const a of this.allies) {
      if (a.pulling) {
        const ax = Math.min(344, this.knotX + 34 + pullSlot * 22);
        a.sprite.setPosition(ax, FLOOR_Y - 12);
        a.shadow.setPosition(ax, FLOOR_Y);
        // Hide label while pulling so it never blocks the protagonist (shown in top Tech Board!)
        a.label.setVisible(false);
        a.label.setFocused(false);
        if (focusedAlly === a) {
          this.drawFocusBracket(ax, FLOOR_Y - 12, 20, 26, 0xfbbf24);
        }
        pullSlot++;
      } else {
        a.sprite.setPosition(a.homeX, a.homeY);
        a.shadow.setPosition(a.homeX, FLOOR_Y);
        const isFocused = focusedAlly === a;
        if (isFocused) {
          this.drawFocusBracket(a.homeX, a.homeY, 20, 26, 0x38bdf8);
        }
        a.label.setVisible(true);
        a.label.setWorldPos(a.homeX, a.homeY - 22, cam);
        a.label.setVariant(isFocused ? 'active' : 'crate');
        a.label.setFocused(isFocused);
      }
    }

    // Draw braided tug-of-war rope + center marker bandana (NO floating vector arrows!)
    const ropeStartX = this.rivals[0].x - 6;
    const ropeEndX = pullSlot > 0 ? Math.min(352, this.knotX + 34 + (pullSlot - 1) * 22 + 8) : this.knotX + 34;
    const vibY = isOverload ? Math.sin(this.time.now * 0.08) * 2.2 : 0;

    this.ropeGfx.clear();
    // Dark outline + warm hemp rope body (turns strained red on overload)
    const ropeMain = isOverload ? 0xef4444 : this.winDone ? 0x34d399 : 0xd99b52;
    const ropeHi = isOverload ? 0xfecaca : this.winDone ? 0xd1fae5 : 0xfde68a;
    this.ropeGfx.lineStyle(5, 0x0f172a, 0.95);
    this.ropeGfx.lineBetween(ropeStartX, ROPE_Y + vibY, ropeEndX, ROPE_Y - vibY);
    this.ropeGfx.lineStyle(3, ropeMain, 1);
    this.ropeGfx.lineBetween(ropeStartX, ROPE_Y + vibY, ropeEndX, ROPE_Y - vibY);
    this.ropeGfx.lineStyle(1, ropeHi, 0.85);
    this.ropeGfx.lineBetween(ropeStartX, ROPE_Y - 1 + vibY, ropeEndX, ROPE_Y - 1 - vibY);

    // Center marker bandana tied on the rope at knotX
    const kx = Math.round(this.knotX);
    const ky = Math.round(ROPE_Y);
    const knotCol = this.winDone ? 0x10b981 : isOverload ? 0xef4444 : netN === 0 ? 0x38bdf8 : 0xf59e0b;
    this.ropeGfx.fillStyle(0x0f172a, 1).fillRect(kx - 4, ky - 4, 8, 8);
    this.ropeGfx.fillStyle(knotCol, 1).fillRect(kx - 3, ky - 3, 6, 6);
    // Hanging bandana ribbon below knot
    this.ropeGfx.fillStyle(0x0f172a, 1).fillTriangle(kx - 4, ky + 4, kx + 4, ky + 4, kx, ky + 13);
    this.ropeGfx.fillStyle(knotCol, 1).fillTriangle(kx - 3, ky + 4, kx + 3, ky + 4, kx, ky + 11);

    // Luminous causal cable from green victory line -> right exit gate
    this.drawCausalCable(
      [
        [GOAL_X, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y - 2]
      ],
      this.winDone
    );

    // Win check: exact 100 N → crosses the green victory line without breaking the rope!
    if (!this.winDone && netN === TARGET_NET_N && this.knotX >= GOAL_X + 2) {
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

    // Unified Technical Instrument Board: Equipo Izq + Tu Equipo = Resultado | Meta
    const pullingList = this.allies.filter((a) => a.pulling).map((a) => `${a.forceN} N`);
    const resultText =
      netN === 0
        ? '0 N (empate)'
        : netN > 0
          ? `${netN} N →${this.winDone ? ' ✓' : ''}`
          : `${Math.abs(netN)} N ←`;
    const resultTone =
      isOverload || this.overloadFlashTimer > 0
        ? 'warn'
        : this.winDone || netN === TARGET_NET_N
          ? 'ok'
          : netN === 0
            ? 'accent'
            : 'vector';

    this.hud.setTechBoard([
      { text: 'Equipo Izq: ← 200 N', tone: 'warn' },
      { text: '+', tone: 'op' },
      {
        text: pullingList.length > 0 ? `Tu Equipo: ${pullingList.join(' + ')} →` : 'Tu Equipo: 0 N',
        tone: pullingList.length > 0 ? 'accent' : 'dim'
      },
      { text: '=', tone: 'op' },
      { text: resultText, tone: resultTone },
      {
        text: this.winDone
          ? 'Meta: 100 N → ✓'
          : isOverload
            ? `¡Rompe la soga! (${netN} N > 100 N)`
            : 'Meta: 100 N →',
        tone: this.winDone ? 'ok' : isOverload ? 'warn' : 'accent'
      }
    ]);

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 478) {
      this.finishRoom();
    }
  }
}
