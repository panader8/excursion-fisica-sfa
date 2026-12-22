import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

interface SwingDef {
  id: number;
  labelText: string;
  lengthM: number;
  periodS: number; // T = 2 * sqrt(L)
  freqHz: number;  // f = 1 / T
  x: number;
  visualPx: number;
  arcRad: number;
  label: WorldLabelHandle;
}

interface BackpackItem {
  id: 'light' | 'heavy';
  labelText: string;
  massKg: number;
  homeX: number;
  homeY: number;
  location: 'ground' | 'held' | 'npc';
  gfx: Phaser.GameObjects.Graphics;
  shadow: Phaser.GameObjects.Ellipse;
  label: WorldLabelHandle;
}

const WORLD_WIDTH = 560;
const FLOOR_Y = 148;
const BAR_Y = 46; // Safely below top HUD + techBoard (y < 44)
const GATE_X = 498;
const INITIAL_SWING_IDX = 2; // Starts on L = 1,00 m (T = 2,0 s, f = 0,50 Hz)
const TARGET_SWING_IDX = 0;  // Target: L = 0,25 m (T = 1,0 s, f = 1,00 Hz -> twice as fast!)

const SWING_SPECS = [
  { labelText: 'L = 0,25 m', lengthM: 0.25, periodS: 1.0, freqHz: 1.0, x: 196, visualPx: 26, arcRad: 0.42 },
  { labelText: 'L = 0,50 m', lengthM: 0.50, periodS: Math.SQRT2, freqHz: 1 / Math.SQRT2, x: 264, visualPx: 44, arcRad: 0.40 },
  { labelText: 'L = 1,00 m', lengthM: 1.00, periodS: 2.0, freqHz: 0.5, x: 332, visualPx: 64, arcRad: 0.36 },
  { labelText: 'L = 2,25 m', lengthM: 2.25, periodS: 3.0, freqHz: 1 / 3, x: 400, visualPx: 86, arcRad: 0.30 }
];

export class Room21PendulumScene extends BaseRoomScene {
  private swings: SwingDef[] = [];
  private backpacks: BackpackItem[] = [];
  private heldPack: BackpackItem | null = null;
  private npcPack: BackpackItem | null = null;

  private activeSwingIdx = INITIAL_SWING_IDX;
  private npcTargetIdx: number | null = null;
  private npcWalkX = SWING_SPECS[INITIAL_SWING_IDX].x;
  private npcState: 'swinging' | 'walking' = 'swinging';
  private phaseRad = 0;
  private targetCycleCount = 0;
  private prevSin = 0;
  private packFlashTimer = 0;

  private swingGfx!: Phaser.GameObjects.Graphics;
  private npcGfx!: Phaser.GameObjects.Graphics;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;
  private gateOpen = false;

  constructor() {
    super(SCENE_KEYS.ROOM_2_1);
  }

  public create(): void {
    this.swings = [];
    this.backpacks = [];
    this.heldPack = null;
    this.npcPack = null;
    this.activeSwingIdx = INITIAL_SWING_IDX;
    this.npcTargetIdx = null;
    this.npcWalkX = SWING_SPECS[INITIAL_SWING_IDX].x;
    this.npcState = 'swinging';
    this.phaseRad = 0;
    this.targetCycleCount = 0;
    this.prevSin = 0;
    this.packFlashTimer = 0;
    this.gateOpen = false;

    this.initRoomBase({
      roomId: '2.1',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#78bfe6',
      player: { x: 26, y: FLOOR_Y - 12 }
    });

    this.drawParqueIndependenciaBackground();

    // BAND 3: Flat sunlit grass & stone park walkway
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x4b6b46, 0x7ea863, 0xc7e5a8, false);

    // Subtle stone path strip underneath the 4 swings
    const pathGfx = this.add.graphics().setDepth(9);
    pathGfx.fillStyle(0x94a3b8, 0.35).fillRect(156, FLOOR_Y, 286, 6);
    pathGfx.fillStyle(0x3a5436, 0.55);
    for (let sx = 40; sx < WORLD_WIDTH; sx += 44) {
      pathGfx.fillRect(sx, FLOOR_Y + 6, 1, VIRTUAL_HEIGHT - FLOOR_Y - 6);
    }

    // Common park swing set frame (single long top crossbar + angled A-frame side legs)
    const frame = this.add.graphics().setDepth(10);
    const frameLeft = 166;
    const frameRight = 430;
    frame.lineStyle(5, 0x0f172a, 1);
    frame.lineBetween(frameLeft - 14, FLOOR_Y, frameLeft, BAR_Y);
    frame.lineBetween(frameRight + 14, FLOOR_Y, frameRight, BAR_Y);
    frame.lineBetween(frameLeft - 4, BAR_Y, frameRight + 4, BAR_Y);
    frame.lineStyle(2.5, 0x94a3b8, 1);
    frame.lineBetween(frameLeft - 14, FLOOR_Y, frameLeft, BAR_Y);
    frame.lineBetween(frameRight + 14, FLOOR_Y, frameRight, BAR_Y);
    frame.lineBetween(frameLeft - 4, BAR_Y, frameRight + 4, BAR_Y);
    // Support strut in the middle for sturdy playground feel
    frame.lineStyle(3, 0x0f172a, 0.9).lineBetween(298, FLOOR_Y, 298, BAR_Y);
    frame.lineStyle(1.5, 0x64748b, 0.9).lineBetween(298, FLOOR_Y, 298, BAR_Y);

    // Create the 4 simple park swings with raw L labels ONLY (zero spoilers!)
    SWING_SPECS.forEach((spec, idx) => {
      const label = overlay.createWorldLabel(spec.labelText, spec.x, FLOOR_Y + 13, 'crate');
      const swing: SwingDef = {
        id: idx,
        ...spec,
        label
      };
      label.setOnClick(() => this.onInteractSwing(idx));
      this.add
        .rectangle(spec.x, BAR_Y + spec.visualPx / 2 + 12, 46, Math.max(44, spec.visualPx + 28), 0x000000, 0)
        .setDepth(27)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.onInteractSwing(idx));
      this.swings.push(swing);
    });

    // Dynamic graphics layers for swings & the swinging NPC
    this.swingGfx = this.add.graphics().setDepth(14);
    this.npcGfx = this.add.graphics().setDepth(16);

    // 2 STRICTLY NEUTRAL IDENTICAL BACKPACKS placed right next to spawn so the player tries them FIRST!
    const packDefs: Array<{ id: 'light' | 'heavy'; label: string; massKg: number; x: number }> = [
      { id: 'light', label: '2 kg', massKg: 2, x: 76 },
      { id: 'heavy', label: '12 kg', massKg: 12, x: 124 }
    ];
    for (const d of packDefs) {
      const homeY = FLOOR_Y - 8;
      const shadow = this.add.ellipse(d.x, FLOOR_Y, 16, 4, 0x0f172a, 0.3).setDepth(15);
      const gfx = this.add.graphics().setDepth(17);
      this.drawNeutralBackpack(gfx, 0, 0);
      gfx.setPosition(d.x, homeY);
      const label = overlay.createWorldLabel(d.label, d.x, FLOOR_Y - 26, 'crate');
      const item: BackpackItem = {
        id: d.id,
        labelText: d.label,
        massKg: d.massKg,
        homeX: d.x,
        homeY,
        location: 'ground',
        gfx,
        shadow,
        label
      };
      label.setOnClick(() => this.onInteractBackpack(item));
      this.add
        .rectangle(d.x, homeY, 28, 28, 0x000000, 0)
        .setDepth(28)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.onInteractBackpack(item));
      this.backpacks.push(item);
    }

    // Framed Park Exit Gate on far right (opens after NPC completes 2 fast swings on L = 0,25 m!)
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
    this.addAnchoredLabel('SALIDA', 530, FLOOR_Y - 24, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawNeutralBackpack(g: Phaser.GameObjects.Graphics, cx: number, cy: number): void {
    // Strictly identical pixel-art school backpack for both 2 kg and 12 kg (Golden Rule!)
    g.clear();
    g.fillStyle(0x0f172a, 1).fillRect(cx - 7, cy - 7, 14, 15);
    g.fillStyle(0xd97706, 1).fillRect(cx - 6, cy - 6, 12, 13);
    g.fillStyle(0xf59e0b, 1).fillRect(cx - 5, cy - 5, 10, 5);
    // Front pocket & metal clasp
    g.fillStyle(0xb45309, 1).fillRect(cx - 4, cy + 1, 8, 5);
    g.fillStyle(0xfef08a, 1).fillRect(cx - 1, cy, 2, 2);
    // Top handle loop
    g.fillStyle(0x0f172a, 1).fillRect(cx - 3, cy - 9, 6, 2);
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

    // BAND 2: Parque Independencia + El Rosedal pergola, rose bushes & vintage lamp posts
    const park = this.add.graphics().setDepth(2).setScrollFactor(0.45);
    park.fillStyle(0x4b8057, 0.85).fillEllipse(120, 142, 280, 52);
    park.fillStyle(0x3f704c, 0.85).fillEllipse(370, 140, 320, 56);
    for (const tx of [28, 92, 204, 308, 412, 492]) {
      park.fillStyle(0x366444, 0.92).fillCircle(tx, 96, 22);
      park.fillStyle(0x4d875c, 0.92).fillCircle(tx + 12, 100, 17);
      park.fillStyle(0x63a372, 0.92).fillCircle(tx - 10, 102, 14);
    }

    const pergX = 112;
    const pergW = 224;
    park.fillStyle(0xf8fafc, 0.96).fillRect(pergX, 84, pergW, 6);
    park.fillStyle(0xcbd5e1, 0.94).fillRect(pergX + 3, 90, pergW - 6, 3);
    for (let px = pergX + 10; px < pergX + pergW; px += 28) {
      park.fillStyle(0xf1f5f9, 0.96).fillRect(px, 90, 5, 44);
      park.fillStyle(0x94a3b8, 0.85).fillRect(px + 3, 90, 2, 44);
    }
    park.fillStyle(0x285c39, 0.95).fillRect(pergX - 10, 120, pergW + 20, 16);
    for (let rx = pergX - 4; rx < pergX + pergW + 4; rx += 10) {
      park.fillStyle(0xe11d48, 1).fillRect(rx, 122 + (rx % 5), 3, 3);
      park.fillStyle(0xfb7185, 1).fillRect(rx + 4, 126 - (rx % 4), 3, 3);
      park.fillStyle(0xfef08a, 1).fillRect(rx + 2, 130, 2, 2);
    }
    for (const lx of [58, 348, 468]) {
      park.fillStyle(0x1e293b, 0.9).fillRect(lx, 98, 2, 38);
      park.fillStyle(0xfef08a, 0.95).fillRect(lx - 2, 94, 6, 5);
    }
  }

  private onInteractBackpack(item: BackpackItem): void {
    if (this.roomDone) return;
    if (this.heldPack === item) {
      // Drop backpack on ground
      item.location = 'ground';
      item.gfx.setPosition(this.player.sprite.x, FLOOR_Y - 8);
      this.heldPack = null;
      sfx.drop();
      return;
    }
    if (item.location === 'ground') {
      if (this.heldPack) {
        this.heldPack.location = 'ground';
        this.heldPack.gfx.setPosition(this.heldPack.homeX, this.heldPack.homeY);
      }
      item.location = 'held';
      this.heldPack = item;
      sfx.pickup();
      burstParticles(this, item.gfx.x, item.gfx.y, 0xfbbf24, 6, 14);
    } else if (item.location === 'npc' && !this.heldPack) {
      // Take backpack back off NPC
      item.location = 'held';
      this.npcPack = null;
      this.heldPack = item;
      sfx.pickup();
    }
  }

  private giveHeldPackToNpc(): void {
    if (!this.heldPack) return;
    if (this.npcPack) {
      // Return previous backpack cleanly to its starting spot
      this.npcPack.location = 'ground';
      this.npcPack.gfx.setPosition(this.npcPack.homeX, this.npcPack.homeY);
    }
    const p = this.heldPack;
    p.location = 'npc';
    this.npcPack = p;
    this.heldPack = null;
    this.packFlashTimer = 2.0;
    sfx.switchClick();
    burstParticles(this, this.npcWalkX, FLOOR_Y - 22, 0xfbbf24, 10, 18);
  }

  private onInteractSwing(idx: number): void {
    if (this.roomDone) return;
    // If holding a backpack, tapping the active swing hands it to the NPC!
    if (this.heldPack) {
      if (idx === this.activeSwingIdx) {
        this.giveHeldPackToNpc();
      } else {
        // Still allow switching swing and placing backpack onto NPC right after
        this.activeSwingIdx = idx;
        this.npcTargetIdx = idx;
        this.npcState = 'walking';
        this.targetCycleCount = 0;
        this.giveHeldPackToNpc();
      }
      return;
    }

    if (idx === this.activeSwingIdx) {
      return;
    }

    // Move NPC cleanly over to the selected swing
    this.npcTargetIdx = idx;
    this.npcState = 'walking';
    this.targetCycleCount = 0;
    this.phaseRad = 0;
    this.prevSin = 0;
    sfx.switchClick();
    burstParticles(this, this.swings[idx].x, BAR_Y + this.swings[idx].visualPx, 0x38bdf8, 8, 16);
  }

  private drawNpc(x: number, feetY: number, wearingPack: boolean, seated: boolean): void {
    const g = this.npcGfx;
    g.clear();
    // Optional backpack behind NPC torso (same neutral design!)
    if (wearingPack) {
      g.fillStyle(0x0f172a, 1).fillRect(x - 10, feetY - (seated ? 16 : 16), 7, 10);
      g.fillStyle(0xd97706, 1).fillRect(x - 9, feetY - (seated ? 15 : 15), 5, 8);
    }
    // Simple classmate sprite (green park hoodie to stand out cleanly from blue player!)
    const topY = feetY - (seated ? 18 : 20);
    // Head
    g.fillStyle(0x0f172a, 1).fillRect(x - 5, topY, 10, 9);
    g.fillStyle(0x475569, 1).fillRect(x - 4, topY + 1, 8, 3);
    g.fillStyle(0xf3c6a5, 1).fillRect(x - 4, topY + 4, 8, 4);
    g.fillStyle(0x0f172a, 1).fillRect(x + 1, topY + 5, 1, 1);
    // Green hoodie body
    g.fillStyle(0x0f172a, 1).fillRect(x - 5, topY + 9, 10, 7);
    g.fillStyle(0x16a34a, 1).fillRect(x - 4, topY + 10, 8, 5);
    // Legs
    g.fillStyle(0x1e293b, 1);
    if (seated) {
      g.fillRect(x - 2, feetY - 3, 7, 3);
    } else {
      g.fillRect(x - 3, feetY - 4, 3, 4);
      g.fillRect(x + 1, feetY - 4, 3, 4);
    }
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();
    if (this.packFlashTimer > 0) this.packFlashTimer -= dt;

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;

    // Determine single nearest interactable focus (backpack first if on ground, then swings!)
    let focusedPack: BackpackItem | null = null;
    if (!this.heldPack) {
      let bestD = 30;
      for (const b of this.backpacks) {
        if (b.location !== 'ground') continue;
        const d = Phaser.Math.Distance.Between(px, py - 10, b.gfx.x, b.gfx.y);
        if (d < bestD) {
          bestD = d;
          focusedPack = b;
        }
      }
    }

    let focusedSwingIdx: number | null = null;
    if (!focusedPack) {
      let bestD = 34;
      for (const s of this.swings) {
        const d = Math.abs(px - s.x);
        if (d < bestD && Math.abs(py - FLOOR_Y) < 40) {
          bestD = d;
          focusedSwingIdx = s.id;
        }
      }
    }

    if (this.player.input.consumeUsePressed()) {
      if (this.heldPack) {
        if (focusedSwingIdx !== null) {
          this.onInteractSwing(focusedSwingIdx);
        } else {
          // Drop backpack neatly where standing
          this.onInteractBackpack(this.heldPack);
        }
      } else if (focusedPack) {
        this.onInteractBackpack(focusedPack);
      } else if (focusedSwingIdx !== null) {
        this.onInteractSwing(focusedSwingIdx);
      }
    }

    // Update NPC walking or swinging motion (period depends ONLY on chain length L, NEVER on backpack!)
    const curSwing = this.swings[this.activeSwingIdx];
    if (this.npcState === 'walking' && this.npcTargetIdx !== null) {
      const targetSwing = this.swings[this.npcTargetIdx];
      const diff = targetSwing.x - this.npcWalkX;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), 130 * dt);
      this.npcWalkX += step;
      if (Math.abs(targetSwing.x - this.npcWalkX) < 2) {
        this.activeSwingIdx = this.npcTargetIdx;
        this.npcTargetIdx = null;
        this.npcWalkX = targetSwing.x;
        this.npcState = 'swinging';
        this.phaseRad = 0;
        this.prevSin = 0;
      }
    } else {
      const omega = (Math.PI * 2) / curSwing.periodS;
      this.phaseRad += omega * dt;
      const sVal = Math.sin(this.phaseRad);
      // Count completed full cycles on the target swing (L = 0,25 m -> T = 1,0 s, f = 1,00 Hz)
      if (!this.gateOpen && this.activeSwingIdx === TARGET_SWING_IDX) {
        if (this.prevSin < 0 && sVal >= 0) {
          this.targetCycleCount++;
          burstParticles(this, curSwing.x, BAR_Y + curSwing.visualPx, 0x34d399, 10, 18);
          if (this.targetCycleCount >= 2) {
            this.gateOpen = true;
            sfx.switchClick();
            this.shakeMicro(0.005, 110);
            burstParticles(this, GATE_X, FLOOR_Y - 24, 0x10b981, 20, 24);
            this.tweens.add({
              targets: this.gateDoor,
              scaleY: 0.12,
              y: FLOOR_Y - 40,
              duration: 400,
              ease: 'Quad.easeOut'
            });
            this.gateBody.enable = false;
            this.gateLight.setColor(0x10b981);
            this.panCameraBriefly(GATE_X, 900);
          }
        }
      }
      this.prevSin = sVal;
    }

    // Draw all 4 swings + seated/walking NPC
    this.swingGfx.clear();
    const cam = this.cameras.main;

    for (const s of this.swings) {
      const isNpcHere = this.npcState === 'swinging' && s.id === this.activeSwingIdx;
      const theta = isNpcHere
        ? Math.sin(this.phaseRad) * s.arcRad
        : Math.sin(time * 0.0012 + s.id) * 0.04; // Subtle idle breeze on empty swings

      const seatX = s.x + Math.sin(theta) * s.visualPx;
      const seatY = BAR_Y + Math.cos(theta) * s.visualPx;

      // Twin swing chains
      const chainCol = isNpcHere && this.gateOpen && s.id === TARGET_SWING_IDX ? 0x34d399 : 0xe2e8f0;
      this.swingGfx.lineStyle(2.5, 0x0f172a, 0.95);
      this.swingGfx.lineBetween(s.x - 8, BAR_Y, seatX - 9, seatY);
      this.swingGfx.lineBetween(s.x + 8, BAR_Y, seatX + 9, seatY);
      this.swingGfx.lineStyle(1.2, chainCol, 1);
      this.swingGfx.lineBetween(s.x - 8, BAR_Y, seatX - 9, seatY);
      this.swingGfx.lineBetween(s.x + 8, BAR_Y, seatX + 9, seatY);

      // Wooden seat
      this.swingGfx.fillStyle(0x0f172a, 1).fillRect(seatX - 12, seatY - 2, 24, 5);
      this.swingGfx.fillStyle(isNpcHere ? 0xd97706 : 0x78350f, 1).fillRect(seatX - 11, seatY - 1, 22, 3);

      if (isNpcHere) {
        this.drawNpc(seatX, seatY - 1, Boolean(this.npcPack), true);
      }

      // Sync raw L label right below/beside each swing seat (100% clear of top techBoard & bottom touch buttons!)
      const isFoc = focusedSwingIdx === s.id;
      const labelY = s.id === 3 ? BAR_Y + 62 : BAR_Y + s.visualPx + 14;
      s.label.setWorldPos(s.x, labelY, cam);
      s.label.setVariant(isFoc ? 'active' : isNpcHere ? 'vector' : 'crate');
      s.label.setFocused(isFoc);
      if (isFoc) {
        this.drawFocusBracket(s.x, BAR_Y + s.visualPx, 28, 22, 0x38bdf8);
      }
    }

    if (this.npcState === 'walking') {
      this.drawNpc(this.npcWalkX, FLOOR_Y, Boolean(this.npcPack), false);
    }

    // Sync backpacks (ground or held by player; hidden on ground when worn by NPC)
    for (const b of this.backpacks) {
      if (b.location === 'npc') {
        b.gfx.setVisible(false);
        b.shadow.setVisible(false);
        b.label.setVisible(false);
      } else if (b.location === 'held') {
        const anchor = this.player.carryAnchor;
        b.gfx.setVisible(true);
        b.gfx.setPosition(anchor.x, anchor.y + 4);
        b.shadow.setVisible(false);
        b.label.setVisible(true);
        b.label.setWorldPos(anchor.x, anchor.y - 16, cam);
        b.label.setVariant('active');
        b.label.setFocused(false);
      } else {
        const isFoc = focusedPack === b;
        b.gfx.setVisible(true);
        b.shadow.setVisible(true);
        b.shadow.setPosition(b.gfx.x, FLOOR_Y);
        b.label.setVisible(true);
        b.label.setWorldPos(b.gfx.x, FLOOR_Y - 26, cam);
        b.label.setVariant(isFoc ? 'active' : 'crate');
        b.label.setFocused(isFoc);
        if (isFoc) this.drawFocusBracket(b.gfx.x, b.gfx.y, 18, 18, 0xfbbf24);
      }
    }

    // Luminous causal cable from target swing post -> exit gate
    this.drawCausalCable(
      [
        [430, FLOOR_Y + 4],
        [GATE_X, FLOOR_Y + 4],
        [GATE_X, FLOOR_Y - 2]
      ],
      this.gateOpen
    );

    // ZERO-SPOILER TechBoard: raw reference baseline + live measured values of current swing & backpack mass
    const fmtT = curSwing.periodS.toFixed(1).replace('.', ',');
    const fmtF = curSwing.freqHz.toFixed(2).replace('.', ',');
    this.hud.setTechBoard([
      { text: 'Inicio: T = 2,0 s · f = 0,50 Hz', tone: 'dim' },
      { text: `Actual: T = ${fmtT} s · f = ${fmtF} Hz`, tone: this.gateOpen ? 'ok' : 'accent' },
      {
        text: this.npcPack
          ? `Mochila NPC: ${this.npcPack.massKg} kg`
          : 'Mochila NPC: ninguna',
        tone: this.packFlashTimer > 0 ? 'vector' : 'dim'
      }
    ]);

    if (!this.roomDone && this.gateOpen && px >= 508) {
      this.finishRoom();
    }
  }
}
