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
  hitsBell: boolean;
}

interface ParkCrate {
  id: '35' | '70';
  labelText: string;
  massKg: number;
  homeX: number;
  homeY: number;
  location: 'ground' | 'held' | 'plate';
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  label: WorldLabelHandle;
}

const WORLD_WIDTH = 560;
const LEFT_FLOOR_Y = 144;
const RIGHT_FLOOR_Y = 134;
// 180 px wide lake: impossible to jump across (max flat jump ≈ 77 px)!
const POND_LEFT = 176;
const POND_RIGHT = 356;
const PIVOT_X = 266;
const PIVOT_Y = 30;
const PULLEY_X = 158;
const BELL_X = 332;
const BELL_Y = 104;
const CLOCK_X = 382;
const PLATE_X = 434;
const GATE_X = 504;
const CRATE_SIZE = 24;

// 3 physical chain lengths:
// - 0,25 m (T=1s): short & high, cannot reach piers or bell
// - 1,00 m (T=2s): reaches both piers and strikes bell every 2.0s (matches 0.5 Hz park clock!)
// - 2,25 m (T=3s, initial): reaches piers & bell, but clock needle drains in 2.0s before next strike!
const CHAIN_OPTIONS: ChainOption[] = [
  { label: '0,25 m', lengthM: 0.25, periodS: 1.0, visualPx: 46, arcRad: 0.36, hitsBell: false },
  { label: '1,00 m', lengthM: 1.0, periodS: 2.0, visualPx: 88, arcRad: 0.68, hitsBell: true },
  { label: '2,25 m', lengthM: 2.25, periodS: 3.0, visualPx: 94, arcRad: 0.64, hitsBell: true }
];

export class Room21PendulumScene extends BaseRoomScene {
  private chainIdx = 2; // Initial: 2,25 m (T = 3,0 s -> too slow for 2,0 s clock!)
  private phaseRad = 0;
  private prevTheta = 0;
  private prevSeatX = PIVOT_X;
  private prevSeatY = PIVOT_Y + 94;

  // Park Clock state: drains in 2.0 s (0.5 Hz); 2 consecutive bell strikes keep clock locked open!
  private clockCharge = 0; // 0..1 (drains at 1 / 2.08 s^-1 for tiny human-friendly margin)
  private consecutiveHits = 0;
  private bellFlash = 0;
  private clockSynced = false;

  private crates: ParkCrate[] = [];
  private heldCrate: ParkCrate | null = null;
  private plateCrate: ParkCrate | null = null;

  private swingGfx!: Phaser.GameObjects.Graphics;
  private clockGfx!: Phaser.GameObjects.Graphics;
  private seatCollider!: Phaser.GameObjects.Rectangle;
  private seatBody!: Phaser.Physics.Arcade.StaticBody;
  private pulleyLabel!: WorldLabelHandle;

  private plateSprite!: Phaser.GameObjects.Image;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;
  private gateOpen = false;

  constructor() {
    super(SCENE_KEYS.ROOM_2_1);
  }

  public create(): void {
    this.chainIdx = 2;
    this.phaseRad = 0;
    this.prevTheta = 0;
    this.clockCharge = 0;
    this.consecutiveHits = 0;
    this.bellFlash = 0;
    this.clockSynced = false;
    this.crates = [];
    this.heldCrate = null;
    this.plateCrate = null;
    this.gateOpen = false;

    this.initRoomBase({
      roomId: '2.1',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#78bfe6',
      player: { x: 24, y: LEFT_FLOOR_Y - 12 }
    });

    this.drawParqueIndependenciaBackground();

    // BAND 3: Park stone/grass paths flanking the 180 px pond
    this.addSolidPlatform(0, LEFT_FLOOR_Y, POND_LEFT, VIRTUAL_HEIGHT - LEFT_FLOOR_Y, 0x4b6b46, 0x7ea863, 0xc7e5a8, false);
    this.addSolidPlatform(POND_RIGHT, RIGHT_FLOOR_Y, WORLD_WIDTH - POND_RIGHT, VIRTUAL_HEIGHT - RIGHT_FLOOR_Y, 0x4b6b46, 0x7ea863, 0xc7e5a8, false);

    // Stone pier edges + wooden pilings + shimmering pond water
    const pond = this.add.graphics().setDepth(9);
    pond.fillStyle(0x0c6b85, 0.9).fillRect(POND_LEFT, 152, POND_RIGHT - POND_LEFT, VIRTUAL_HEIGHT - 152);
    pond.fillStyle(0x38bdf8, 0.35).fillRect(POND_LEFT, 152, POND_RIGHT - POND_LEFT, 5);
    pond.fillStyle(0xbae6fd, 0.75).fillRect(POND_LEFT, 152, POND_RIGHT - POND_LEFT, 2);
    // Subtle water reflections
    pond.fillStyle(0x7dd3fc, 0.35);
    for (const [rx, ry, rw] of [
      [194, 160, 26],
      [246, 166, 34],
      [302, 159, 28],
      [218, 172, 22]
    ]) {
      pond.fillRect(rx, ry, rw, 2);
    }
    // Weathered stone retaining walls at pond borders
    pond.fillStyle(0x334155, 1).fillRect(POND_LEFT - 6, LEFT_FLOOR_Y + 4, 6, VIRTUAL_HEIGHT - LEFT_FLOOR_Y - 4);
    pond.fillStyle(0x334155, 1).fillRect(POND_RIGHT, RIGHT_FLOOR_Y + 4, 6, VIRTUAL_HEIGHT - RIGHT_FLOOR_Y - 4);

    // Ornate iron park swing gantry spanning the 180 px lake
    const frame = this.add.graphics().setDepth(11);
    frame.lineStyle(4, 0x0f172a, 1);
    frame.lineBetween(POND_LEFT - 18, LEFT_FLOOR_Y, PIVOT_X - 54, PIVOT_Y);
    frame.lineBetween(POND_RIGHT + 14, RIGHT_FLOOR_Y, PIVOT_X + 54, PIVOT_Y);
    frame.lineBetween(PIVOT_X - 56, PIVOT_Y, PIVOT_X + 56, PIVOT_Y);
    frame.lineStyle(2, 0x64748b, 1);
    frame.lineBetween(POND_LEFT - 18, LEFT_FLOOR_Y, PIVOT_X - 54, PIVOT_Y);
    frame.lineBetween(POND_RIGHT + 14, RIGHT_FLOOR_Y, PIVOT_X + 54, PIVOT_Y);
    frame.lineBetween(PIVOT_X - 56, PIVOT_Y, PIVOT_X + 56, PIVOT_Y);
    frame.fillStyle(0xfacc15, 1).fillCircle(PIVOT_X, PIVOT_Y, 4);

    // Thematic Pulley & Chain Hook mounted on left gantry leg (replaces generic gray console!)
    const pulley = this.add.graphics().setDepth(12);
    pulley.fillStyle(0x0f172a, 1).fillRect(PULLEY_X - 5, LEFT_FLOOR_Y - 28, 10, 28);
    pulley.fillStyle(0x475569, 1).fillRect(PULLEY_X - 3, LEFT_FLOOR_Y - 26, 6, 26);
    // Brass pulley wheel + rope to top pivot
    pulley.lineStyle(1.5, 0xd99b52, 0.9).lineBetween(PULLEY_X, LEFT_FLOOR_Y - 22, PIVOT_X - 10, PIVOT_Y + 2);
    pulley.fillStyle(0x0f172a, 1).fillCircle(PULLEY_X, LEFT_FLOOR_Y - 22, 8);
    pulley.fillStyle(0xd97706, 1).fillCircle(PULLEY_X, LEFT_FLOOR_Y - 22, 6);
    pulley.fillStyle(0xfef08a, 1).fillCircle(PULLEY_X, LEFT_FLOOR_Y - 22, 2);
    // Cleat / hook pins
    pulley.fillStyle(0x94a3b8, 1).fillRect(PULLEY_X - 7, LEFT_FLOOR_Y - 10, 14, 3);

    this.pulleyLabel = overlay.createWorldLabel('Polea: 2,25 m', PULLEY_X, LEFT_FLOOR_Y - 38, 'crate');
    this.pulleyLabel.setOnClick(() => this.cycleChain());
    this.add
      .rectangle(PULLEY_X, LEFT_FLOOR_Y - 16, 36, 36, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleChain());

    // Rideable swing platform (46x8 one-way platform)
    this.prevSeatX = PIVOT_X;
    this.prevSeatY = PIVOT_Y + CHAIN_OPTIONS[this.chainIdx].visualPx;
    this.seatCollider = this.add.rectangle(this.prevSeatX, this.prevSeatY, 46, 8, 0x000000, 0).setDepth(14);
    this.physics.add.existing(this.seatCollider, true);
    this.seatBody = this.seatCollider.body as Phaser.Physics.Arcade.StaticBody;
    this.seatBody.checkCollision.down = false;
    this.seatBody.checkCollision.left = false;
    this.seatBody.checkCollision.right = false;
    this.seatBody.checkCollision.up = true;
    this.physics.add.collider(this.player.sprite, this.seatCollider);

    this.swingGfx = this.add.graphics().setDepth(16);
    this.clockGfx = this.add.graphics().setDepth(14);

    // 70 kg Pressure Plate on right terrace entrance (proves mass doesn't change pendulum period!)
    this.plateSprite = this.add.image(PLATE_X, RIGHT_FLOOR_Y - 5, 'switch_off').setDepth(13);
    this.addAnchoredLabel('Placa: 70 kg', PLATE_X, RIGHT_FLOOR_Y - 22, 'dim');
    this.add
      .rectangle(PLATE_X, RIGHT_FLOOR_Y - 14, 48, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.interactPlate());

    // 2 Strictly Neutral Identical Loadable Crates (35 kg and 70 kg — Golden Rule!)
    const crateDefs: Array<{ id: '35' | '70'; label: string; massKg: number; x: number; yOff: number }> = [
      { id: '35', label: '35 kg', massKg: 35, x: 56, yOff: -22 },
      { id: '70', label: '70 kg', massKg: 70, x: 108, yOff: -22 }
    ];
    for (const d of crateDefs) {
      const homeY = LEFT_FLOOR_Y - CRATE_SIZE / 2;
      const shadow = this.add.ellipse(d.x, LEFT_FLOOR_Y, 22, 4, 0x0f172a, 0.32).setDepth(15);
      const sprite = this.add
        .image(d.x, homeY, 'neutral_crate')
        .setDepth(17)
        .setInteractive({ useHandCursor: true });
      const label = overlay.createWorldLabel(d.label, d.x, homeY + d.yOff, 'crate');
      const crate: ParkCrate = {
        id: d.id,
        labelText: d.label,
        massKg: d.massKg,
        homeX: d.x,
        homeY,
        location: 'ground',
        sprite,
        shadow,
        label
      };
      sprite.on('pointerdown', () => this.interactCrate(crate));
      label.setOnClick(() => this.interactCrate(crate));
      this.crates.push(crate);
    }

    // Framed Park Exit Gate on far right (opens when BOTH Park Clock synced AND 70 kg plate pressed!)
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
    this.addAnchoredLabel('SALIDA', 534, RIGHT_FLOOR_Y - 24, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawParqueIndependenciaBackground(): void {
    // BAND 1: Rosario morning sky gradient + sun + layered clouds
    const sky = this.add.graphics().setDepth(0).setScrollFactor(0.15);
    const bands = [0x4c93c9, 0x64a9da, 0x80bfe7, 0xa2d4f2, 0xc7e6fa];
    bands.forEach((c, i) => sky.fillStyle(c, 1).fillRect(-40, i * 24, WORLD_WIDTH + 120, 26));
    sky.fillStyle(0xfef08a, 0.32).fillCircle(390, 26, 20);
    sky.fillStyle(0xfef9c3, 1).fillCircle(390, 26, 11);
    sky.fillStyle(0xffffff, 0.88);
    for (const [cx, cy, cw] of [
      [40, 24, 36],
      [168, 18, 44],
      [294, 30, 32],
      [446, 22, 40]
    ]) {
      sky.fillRect(cx, cy, cw, 6);
      sky.fillRect(cx + 6, cy - 4, cw - 12, 5);
    }

    // BAND 2: Lush Parque Independencia + Iconic El Rosedal pergola, rose bushes & vintage lamp posts
    const park = this.add.graphics().setDepth(2).setScrollFactor(0.45);
    // Rolling park hills
    park.fillStyle(0x4b8057, 0.85).fillEllipse(120, 140, 280, 52);
    park.fillStyle(0x3f704c, 0.85).fillEllipse(370, 138, 320, 56);
    // Canopy trees
    for (const tx of [28, 92, 204, 308, 412, 492]) {
      park.fillStyle(0x366444, 0.92).fillCircle(tx, 94, 22);
      park.fillStyle(0x4d875c, 0.92).fillCircle(tx + 12, 98, 17);
      park.fillStyle(0x63a372, 0.92).fillCircle(tx - 10, 100, 14);
    }

    // El Rosedal white pergola with arched openings
    const pergX = 104;
    const pergW = 216;
    park.fillStyle(0xf8fafc, 0.96).fillRect(pergX, 82, pergW, 6);
    park.fillStyle(0xcbd5e1, 0.94).fillRect(pergX + 3, 88, pergW - 6, 3);
    for (let px = pergX + 10; px < pergX + pergW; px += 28) {
      park.fillStyle(0xf1f5f9, 0.96).fillRect(px, 88, 5, 44);
      park.fillStyle(0x94a3b8, 0.85).fillRect(px + 3, 88, 2, 44);
    }
    // Rose hedges in crimson, magenta & cream
    park.fillStyle(0x285c39, 0.95).fillRect(pergX - 10, 118, pergW + 20, 16);
    for (let rx = pergX - 4; rx < pergX + pergW + 4; rx += 10) {
      park.fillStyle(0xe11d48, 1).fillRect(rx, 120 + (rx % 5), 3, 3);
      park.fillStyle(0xfb7185, 1).fillRect(rx + 4, 124 - (rx % 4), 3, 3);
      park.fillStyle(0xfef08a, 1).fillRect(rx + 2, 128, 2, 2);
    }
    // Classic Parque Independencia iron lamp posts
    for (const lx of [58, 344, 466]) {
      park.fillStyle(0x1e293b, 0.9).fillRect(lx, 96, 2, 38);
      park.fillStyle(0xfef08a, 0.95).fillRect(lx - 2, 92, 6, 5);
    }
  }

  private cycleChain(): void {
    if (this.roomDone) return;
    this.chainIdx = (this.chainIdx + 1) % CHAIN_OPTIONS.length;
    this.consecutiveHits = 0;
    this.clockCharge = 0;
    this.clockSynced = false;
    sfx.switchClick();
    burstParticles(this, PULLEY_X, LEFT_FLOOR_Y - 22, 0x38bdf8, 8, 16);
  }

  private interactCrate(crate: ParkCrate): void {
    if (this.roomDone) return;
    if (this.heldCrate === crate) {
      // Drop or place on pressure plate if near it
      if (Math.abs(this.player.sprite.x - PLATE_X) < 34 && Math.abs(this.player.sprite.y - RIGHT_FLOOR_Y) < 22) {
        this.placeHeldOnPlate();
      } else {
        crate.location = 'ground';
        const floorY = this.player.sprite.x >= POND_RIGHT ? RIGHT_FLOOR_Y : LEFT_FLOOR_Y;
        if (this.player.sprite.x > POND_LEFT - 4 && this.player.sprite.x < POND_RIGHT + 4) {
          // Dropped over pond -> splash and rescue back to left pier!
          sfx.splash();
          crate.sprite.setPosition(crate.homeX, crate.homeY);
        } else {
          crate.sprite.setPosition(this.player.sprite.x, floorY - CRATE_SIZE / 2);
        }
        this.heldCrate = null;
        sfx.drop();
      }
      return;
    }

    if (this.heldCrate) return;
    if (crate.location === 'plate') {
      this.plateCrate = null;
      this.plateSprite.setTexture('switch_off');
    }
    crate.location = 'held';
    this.heldCrate = crate;
    sfx.pickup();
  }

  private placeHeldOnPlate(): void {
    if (!this.heldCrate) return;
    if (this.plateCrate) {
      // Swap existing crate back to left pier
      this.plateCrate.location = 'ground';
      this.plateCrate.sprite.setPosition(this.plateCrate.homeX, this.plateCrate.homeY);
    }
    const c = this.heldCrate;
    c.location = 'plate';
    c.sprite.setPosition(PLATE_X, RIGHT_FLOOR_Y - 8 - CRATE_SIZE / 2);
    this.plateCrate = c;
    this.heldCrate = null;
    sfx.switchClick();
    if (c.massKg === 70) {
      this.plateSprite.setTexture('switch_on');
      burstParticles(this, PLATE_X, RIGHT_FLOOR_Y - 10, 0x10b981, 14, 20);
    } else {
      this.plateSprite.setTexture('switch_off');
      sfx.overload();
    }
  }

  private interactPlate(): void {
    if (this.roomDone) return;
    if (this.heldCrate) {
      this.placeHeldOnPlate();
    } else if (this.plateCrate) {
      this.interactCrate(this.plateCrate);
    }
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    if (this.bellFlash > 0) this.bellFlash -= dt;

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const nearPulley = Math.abs(px - PULLEY_X) < 28 && Math.abs(py - LEFT_FLOOR_Y) < 24;
    const nearPlate = Math.abs(px - PLATE_X) < 34 && Math.abs(py - RIGHT_FLOOR_Y) < 24;

    let focusedCrate: ParkCrate | null = null;
    if (!this.heldCrate && !nearPulley) {
      let bestD = 32;
      for (const c of this.crates) {
        const d = Phaser.Math.Distance.Between(px, py - 10, c.sprite.x, c.sprite.y);
        if (d < bestD) {
          bestD = d;
          focusedCrate = c;
        }
      }
    }

    if (this.player.input.consumeUsePressed()) {
      if (this.heldCrate) {
        if (nearPlate) this.placeHeldOnPlate();
        else this.interactCrate(this.heldCrate);
      } else if (nearPulley) {
        this.cycleChain();
      } else if (focusedCrate) {
        this.interactCrate(focusedCrate);
      }
    }

    // Pond rescue for player (and carried crate returns cleanly to left pier!)
    if (this.player.sprite.y > VIRTUAL_HEIGHT - 6) {
      sfx.splash();
      this.player.sprite.setPosition(28, LEFT_FLOOR_Y - 12);
      (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      if (this.heldCrate) {
        this.heldCrate.location = 'ground';
        this.heldCrate.sprite.setPosition(this.heldCrate.homeX, this.heldCrate.homeY);
        this.heldCrate = null;
      }
    }

    const opt = CHAIN_OPTIONS[this.chainIdx];
    const omega = (Math.PI * 2) / opt.periodS;
    this.phaseRad += omega * dt;
    const theta = Math.sin(this.phaseRad) * opt.arcRad;

    // Detect right-peak bell strike when chain reaches right bell!
    if (opt.hitsBell && this.prevTheta < opt.arcRad * 0.94 && theta >= opt.arcRad * 0.94) {
      this.bellFlash = 0.35;
      if (this.clockCharge > 0) {
        this.consecutiveHits++;
        if (this.consecutiveHits >= 2 && !this.clockSynced) {
          this.clockSynced = true;
          sfx.switchClick();
          burstParticles(this, CLOCK_X, RIGHT_FLOOR_Y - 38, 0x10b981, 16, 22);
        }
      } else {
        this.consecutiveHits = 1;
      }
      this.clockCharge = 1.0;
      sfx.switchClick();
      burstParticles(this, BELL_X, BELL_Y, 0xfacc15, 8, 16);
    }
    this.prevTheta = theta;

    // Park Clock drains in 2.0 s (0.5 Hz -> small 0.08s grace so exact T=2.0s always catches next hit!)
    if (!this.clockSynced && this.clockCharge > 0) {
      this.clockCharge = Math.max(0, this.clockCharge - dt / 2.08);
      if (this.clockCharge === 0) {
        this.consecutiveHits = 0;
      }
    }

    // Rideable swing platform position & FIXED foot-origin (sprite.y IS feet!)
    const seatX = PIVOT_X + Math.sin(theta) * opt.visualPx;
    const seatY = PIVOT_Y + Math.cos(theta) * opt.visualPx;
    const dx = seatX - this.prevSeatX;
    const dy = seatY - this.prevSeatY;
    const pBody = this.player.sprite.body as Phaser.Physics.Arcade.Body;
    const standingOnSeat =
      pBody.blocked.down &&
      Math.abs(this.player.sprite.x - this.prevSeatX) <= 26 &&
      Math.abs(this.player.sprite.y - (this.prevSeatY - 4)) <= 10;

    if (standingOnSeat) {
      this.player.sprite.x += dx;
      this.player.sprite.y += dy;
    }

    this.seatCollider.setPosition(seatX, seatY);
    this.seatBody.updateFromGameObject();
    this.prevSeatX = seatX;
    this.prevSeatY = seatY;

    // Draw swing chains + wooden seat + physical brass bell at BELL_X
    this.swingGfx.clear();
    const chainCol = this.clockSynced ? 0x34d399 : 0xe2e8f0;
    this.swingGfx.lineStyle(2.5, 0x0f172a, 0.95);
    this.swingGfx.lineBetween(PIVOT_X - 10, PIVOT_Y, seatX - 15, seatY - 2);
    this.swingGfx.lineBetween(PIVOT_X + 10, PIVOT_Y, seatX + 15, seatY - 2);
    this.swingGfx.lineStyle(1.2, chainCol, 1);
    this.swingGfx.lineBetween(PIVOT_X - 10, PIVOT_Y, seatX - 15, seatY - 2);
    this.swingGfx.lineBetween(PIVOT_X + 10, PIVOT_Y, seatX + 15, seatY - 2);

    this.swingGfx.fillStyle(0x0f172a, 1).fillRect(seatX - 23, seatY - 4, 46, 8);
    this.swingGfx.fillStyle(this.clockSynced ? 0x10b981 : 0xd97706, 1).fillRect(seatX - 21, seatY - 3, 42, 6);
    this.swingGfx.fillStyle(0xfef3c7, 0.85).fillRect(seatX - 20, seatY - 3, 40, 2);

    // Physical brass bell striker mounted at right edge of swing arc
    this.swingGfx.fillStyle(0x0f172a, 1).fillRect(BELL_X + 4, BELL_Y - 2, 24, 4);
    this.swingGfx.fillStyle(0x64748b, 1).fillRect(BELL_X + 5, BELL_Y - 1, 22, 2);
    this.swingGfx.fillStyle(0x0f172a, 1).fillCircle(BELL_X, BELL_Y, 7);
    this.swingGfx.fillStyle(this.bellFlash > 0 ? 0xfef08a : 0xd97706, 1).fillCircle(BELL_X, BELL_Y, 5);

    // Draw visible Park Clock tower at CLOCK_X with draining 2.0 s needle/bar!
    this.clockGfx.clear();
    const cy = RIGHT_FLOOR_Y - 42;
    this.clockGfx.fillStyle(0x0f172a, 1).fillRect(CLOCK_X - 4, cy + 12, 8, RIGHT_FLOOR_Y - (cy + 12));
    this.clockGfx.fillStyle(0x475569, 1).fillRect(CLOCK_X - 2, cy + 12, 4, RIGHT_FLOOR_Y - (cy + 12));
    // Clock dial housing
    this.clockGfx.fillStyle(0x0f172a, 1).fillCircle(CLOCK_X, cy, 16);
    this.clockGfx.fillStyle(this.clockSynced ? 0x10b981 : 0xf8fafc, 1).fillCircle(CLOCK_X, cy, 13);
    // Draining needle showing remaining 2.0 s window
    const charge = this.clockSynced ? 1 : this.clockCharge;
    const angle = -Math.PI / 2 + (1 - charge) * Math.PI * 2;
    this.clockGfx.lineStyle(2, this.clockSynced ? 0x064e3b : 0xdc2626, 1);
    this.clockGfx.lineBetween(CLOCK_X, cy, CLOCK_X + Math.cos(angle) * 10, cy + Math.sin(angle) * 10);
    // Vertical 2.0s charge bar right below clock face
    this.clockGfx.fillStyle(0x0f172a, 1).fillRect(CLOCK_X - 14, cy + 17, 28, 6);
    this.clockGfx.fillStyle(this.clockSynced ? 0x10b981 : charge > 0 ? 0xf59e0b : 0x334155, 1);
    this.clockGfx.fillRect(CLOCK_X - 13, cy + 18, Math.round(26 * charge), 4);

    // Sync crates
    const cam = this.cameras.main;
    for (const c of this.crates) {
      if (c.location === 'held') {
        const anchor = this.player.carryAnchor;
        c.sprite.setPosition(anchor.x, anchor.y);
        c.shadow.setVisible(false);
        c.label.setWorldPos(c.sprite.x, c.sprite.y - 20, cam);
        c.label.setVariant('active');
        c.label.setFocused(false);
      } else {
        const isFoc = focusedCrate === c;
        c.shadow.setVisible(true);
        c.shadow.setPosition(c.sprite.x, c.sprite.y + CRATE_SIZE / 2);
        c.label.setWorldPos(c.sprite.x, c.sprite.y - 22, cam);
        c.label.setVariant(c.location === 'plate' && c.massKg === 70 ? 'ok' : isFoc ? 'active' : 'crate');
        c.label.setFocused(isFoc);
        if (isFoc) this.drawFocusBracket(c.sprite.x, c.sprite.y, CRATE_SIZE, CRATE_SIZE, 0x38bdf8);
      }
    }

    // Sync pulley label
    this.pulleyLabel.setText(`Polea: ${opt.label}`);
    this.pulleyLabel.setWorldPos(PULLEY_X, LEFT_FLOOR_Y - 38, cam);
    this.pulleyLabel.setVariant(nearPulley ? 'active' : 'crate');
    this.pulleyLabel.setFocused(nearPulley);
    if (nearPulley) this.drawFocusBracket(PULLEY_X, LEFT_FLOOR_Y - 16, 28, 30, 0x38bdf8);

    // Open gate only when BOTH clock is synced AND 70 kg crate sits on plate!
    const plateOk = this.plateCrate?.massKg === 70;
    this.drawCausalCable(
      [
        [CLOCK_X, RIGHT_FLOOR_Y + 4],
        [GATE_X - 5, RIGHT_FLOOR_Y + 4],
        [GATE_X - 5, RIGHT_FLOOR_Y - 2]
      ],
      this.clockSynced
    );
    this.drawCausalCable(
      [
        [PLATE_X, RIGHT_FLOOR_Y + 9],
        [GATE_X + 5, RIGHT_FLOOR_Y + 9],
        [GATE_X + 5, RIGHT_FLOOR_Y - 2]
      ],
      plateOk
    );

    if (this.clockSynced && plateOk && !this.gateOpen) {
      this.gateOpen = true;
      sfx.switchClick();
      this.shakeMicro(0.005, 110);
      burstParticles(this, GATE_X, RIGHT_FLOOR_Y - 24, 0x10b981, 20, 24);
      this.tweens.add({
        targets: this.gateDoor,
        scaleY: 0.12,
        y: RIGHT_FLOOR_Y - 40,
        duration: 400,
        ease: 'Quad.easeOut'
      });
      this.gateBody.enable = false;
      this.gateLight.setColor(0x10b981);
    }

    // ZERO-SPOILER TechBoard: only fixed environment data & raw player selection!
    this.hud.setTechBoard([
      { text: 'Reloj del Parque: 0,5 Hz (descarga 2,0 s)', tone: this.clockSynced ? 'ok' : 'accent' },
      { text: `Cadena: ${opt.label}`, tone: 'dim' },
      { text: 'Placa andén: 70 kg', tone: plateOk ? 'ok' : 'dim' }
    ]);

    if (!this.roomDone && this.gateOpen && px >= 514) {
      this.finishRoom();
    }
  }
}
