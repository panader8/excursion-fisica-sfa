import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

interface DensityCrate {
  id: 'A' | 'B' | 'C';
  labelText: string;
  densityGcm3: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  label: WorldLabelHandle;
  collider: Phaser.GameObjects.Rectangle;
  colliderBody: Phaser.Physics.Arcade.StaticBody;
  vx: number;
  vy: number;
  state: 'dock' | 'held' | 'water';
  splashed: boolean;
  startX: number;
  startY: number;
}

const WORLD_WIDTH = 520;
const DOCK_Y = 114; // Leaves 66px below dock — keeps floor action comfortably above mobile thumb controls!
const WATER_LEFT = 208;
const WATER_RIGHT = 340; // 132 px wide — impossible to single-jump (~77 px max), easy 2 hops (~54 px each) via raft!
const WATER_SURFACE_Y = 122;
const WATER_FLOOR_Y = 154;
const CRATE_SIZE = 24;
const SWITCH_X = 274;
const WINCH_X = 194;
const GATE_X = 436;

export class Room11DensityScene extends BaseRoomScene {
  private crates: DensityCrate[] = [];
  private heldCrate: DensityCrate | null = null;
  private submergedSwitchPressed = false;
  private gateOpen = false;
  private pannedToGateOnce = false;

  private switchSprite!: Phaser.GameObjects.Image;
  private switchLight!: DynamicLightHandle;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;
  private winchSprite!: Phaser.GameObjects.Image;
  private winchLabel!: WorldLabelHandle;
  private waterGfx!: Phaser.GameObjects.Graphics;

  constructor() {
    super(SCENE_KEYS.ROOM_1_1);
  }

  public create(): void {
    this.crates = [];
    this.heldCrate = null;
    this.submergedSwitchPressed = false;
    this.gateOpen = false;
    this.pannedToGateOnce = false;

    this.initRoomBase({
      roomId: '1.1',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#7eb8da',
      player: { x: 20, y: DOCK_Y - 12, visorColor: 0x38bdf8 }
    });

    this.drawParallaxBackground();

    // BAND 3: Crisp Playable Piers & Canal Bed (strong Value Step from Band 1-2 background)
    this.addSolidPlatform(0, DOCK_Y, WATER_LEFT, VIRTUAL_HEIGHT - DOCK_Y, 0x3c4b62, 0xcbd5e1, 0xf8fafc);
    this.addSolidPlatform(
      WATER_RIGHT,
      DOCK_Y,
      WORLD_WIDTH - WATER_RIGHT,
      VIRTUAL_HEIGHT - DOCK_Y,
      0x3c4b62,
      0xcbd5e1,
      0xf8fafc
    );
    this.addSolidPlatform(
      WATER_LEFT,
      WATER_FLOOR_Y,
      WATER_RIGHT - WATER_LEFT,
      VIRTUAL_HEIGHT - WATER_FLOOR_Y,
      0x26354a,
      0x4e6480,
      0x7c93b0
    );

    // Pier concrete seams, timber pilings & iron mooring bollards (bitas) for rich waterfront readability
    const pierDec = this.add.graphics().setDepth(10);
    // Vertical stone/concrete seams & weathered horizontal water line on piers
    pierDec.fillStyle(0x2d3a4e, 0.7);
    for (let sx = 32; sx < WATER_LEFT; sx += 36) {
      pierDec.fillRect(sx, DOCK_Y + 5, 1, VIRTUAL_HEIGHT - DOCK_Y - 5);
    }
    for (let sx = WATER_RIGHT + 28; sx < WORLD_WIDTH; sx += 36) {
      pierDec.fillRect(sx, DOCK_Y + 5, 1, VIRTUAL_HEIGHT - DOCK_Y - 5);
    }
    // Weathered timber pilings along canal edges (extending all the way down to canal bed)
    const pilingH = VIRTUAL_HEIGHT - (DOCK_Y + 4);
    pierDec.fillStyle(0x3b2f28, 1);
    pierDec.fillRect(WATER_LEFT - 7, DOCK_Y + 4, 7, pilingH);
    pierDec.fillRect(WATER_RIGHT, DOCK_Y + 4, 7, pilingH);
    pierDec.fillStyle(0x57463c, 1);
    pierDec.fillRect(WATER_LEFT - 6, DOCK_Y + 4, 2, pilingH);
    pierDec.fillRect(WATER_RIGHT + 1, DOCK_Y + 4, 2, pilingH);
    // Iron mooring bollards (bitas) on pier edges
    for (const bx of [178, 356]) {
      pierDec.fillStyle(0x0f172a, 1);
      pierDec.fillRect(bx - 4, DOCK_Y - 6, 8, 6);
      pierDec.fillStyle(0x475569, 1);
      pierDec.fillRect(bx - 3, DOCK_Y - 5, 6, 5);
      pierDec.fillStyle(0x94a3b8, 1);
      pierDec.fillRect(bx - 4, DOCK_Y - 6, 8, 2);
    }

    // Mechanical submerged pressure plate at canal floor
    this.switchSprite = this.add
      .image(SWITCH_X, WATER_FLOOR_Y - 5, 'switch_off')
      .setDepth(14);
    this.switchLight = this.lighting.addLight({
      x: SWITCH_X,
      y: WATER_FLOOR_Y - 8,
      color: 0xef4444,
      radius: 34,
      alpha: 0.42,
      flicker: 0.08,
      depth: 25
    });

    // Framed Industrial Exit Gate on right pier (frame + rolling shutter door!)
    this.add.image(GATE_X, DOCK_Y - 27, 'exit_gate_frame').setDepth(15);
    this.gateDoor = this.add.image(GATE_X, DOCK_Y - 21, 'exit_gate_door').setDepth(14);
    this.physics.add.existing(this.gateDoor, true);
    this.gateBody = this.gateDoor.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.gateDoor);
    this.gateLight = this.lighting.addLight({
      x: GATE_X,
      y: DOCK_Y - 49,
      color: 0xef4444,
      radius: 28,
      alpha: 0.42,
      depth: 25
    });

    this.addAnchoredLabel('SALIDA', 476, DOCK_Y - 24, 'dim');
    this.hud.setTechBoard([
      { text: 'Agua dulce · ρ = 1,0 g/cm³', tone: 'accent' },
      { text: 'Compuerta: Cerrada (activar fondo)', tone: 'dim' }
    ]);

    // Dock Retrieval Winch (zero-softlock recovery)
    this.winchSprite = this.add
      .image(WINCH_X, DOCK_Y - 13, 'dock_winch')
      .setDepth(13)
      .setInteractive({ useHandCursor: true });
    this.winchLabel = overlay.createWorldLabel('↻ Recuperar', WINCH_X + 6, DOCK_Y - 46, 'dim');
    this.winchLabel.setVisible(false);
    this.winchLabel.setOnClick(() => {
      if (!this.roomDone) this.recallWaterCrates();
    });
    this.winchSprite.on('pointerdown', () => {
      if (!this.roomDone) this.recallWaterCrates();
    });

    // BAND 4: 3 STRICTLY NEUTRAL IDENTICAL 24x24 CRATES (54-56px apart for effortless selection!)
    const defs: Array<{ id: 'A' | 'B' | 'C'; label: string; rho: number; x: number; yOff: number }> = [
      { id: 'A', label: 'ρ = 1,2 g/cm³', rho: 1.2, x: 56, yOff: -22 },
      { id: 'B', label: 'ρ = 800 kg/m³', rho: 0.8, x: 112, yOff: -42 },
      { id: 'C', label: 'ρ = 2700 kg/m³', rho: 2.7, x: 166, yOff: -22 }
    ];

    for (const d of defs) {
      const startY = DOCK_Y - CRATE_SIZE / 2;
      const shadow = this.add
        .ellipse(d.x, DOCK_Y, 22, 4, 0x0f172a, 0.34)
        .setDepth(15);
      const sprite = this.add
        .image(d.x, startY, 'neutral_crate')
        .setDepth(16)
        .setInteractive({ useHandCursor: true });
      const label = overlay.createWorldLabel(d.label, d.x, startY + d.yOff, 'crate');

      const collider = this.add.rectangle(d.x, startY, CRATE_SIZE, CRATE_SIZE, 0x000000, 0);
      this.physics.add.existing(collider, true);
      const colliderBody = collider.body as Phaser.Physics.Arcade.StaticBody;
      // One-way top platform only (only active when crate is floating as a raft in water!)
      colliderBody.checkCollision.down = false;
      colliderBody.checkCollision.left = false;
      colliderBody.checkCollision.right = false;
      colliderBody.checkCollision.up = true;
      colliderBody.enable = false;
      this.physics.add.collider(this.player.sprite, collider);

      const crate: DensityCrate = {
        id: d.id,
        labelText: d.label,
        densityGcm3: d.rho,
        sprite,
        shadow,
        label,
        collider,
        colliderBody,
        vx: 0,
        vy: 0,
        state: 'dock',
        splashed: false,
        startX: d.x,
        startY
      };
      sprite.on('pointerdown', () => {
        if (!this.roomDone) this.handleCratePointer(crate);
      });
      this.crates.push(crate);
    }

    this.waterGfx = this.add.graphics().setDepth(22);
  }

  private drawParallaxBackground(): void {
    // BAND 1: Smooth multi-step atmospheric sky & layered fluffy clouds (scrollFactor 0.15)
    const sky = this.add.graphics().setDepth(1).setScrollFactor(0.15);
    const skyBands: Array<[number, number, number]> = [
      [0, 22, 0x76b2d6],
      [22, 22, 0x8cc3e2],
      [44, 22, 0xa5d3eb],
      [66, 22, 0xc2e0ec],
      [88, 22, 0xdce5df],
      [110, 18, 0xe8e4d3]
    ];
    for (const [sy, sh, col] of skyBands) {
      sky.fillStyle(col, 1).fillRect(-20, sy, 440, sh);
    }

    // Soft sun & layered organic clouds
    sky.fillStyle(0xfdf7d4, 1).fillCircle(292, 24, 12);
    sky.fillStyle(0xffffff, 0.92).fillCircle(292, 24, 8);
    const clouds = [
      [28, 16, 36],
      [142, 11, 44],
      [234, 26, 32]
    ];
    for (const [cx, cy, cw] of clouds) {
      sky.fillStyle(0xe2eef5, 0.75).fillRect(cx + 2, cy + 7, cw - 4, 3);
      sky.fillStyle(0xf7fbfe, 0.92).fillRect(cx, cy + 4, cw, 5);
      sky.fillRect(cx + 5, cy + 1, cw - 12, 4);
      sky.fillRect(cx + 10, cy - 1, cw - 22, 3);
    }

    // BAND 2: Midground Rosario-Victoria bridge silhouette (scrollFactor 0.45, cool muted blue-gray)
    const mid = this.add.graphics().setDepth(3).setScrollFactor(0.45);
    mid.fillStyle(0x88a2bc, 1);
    mid.fillRect(142, 62, 4, 56);
    mid.fillRect(236, 62, 4, 56);
    mid.fillRect(114, 92, 152, 3);
    mid.lineStyle(1, 0x9fb6cc, 0.9);
    mid.lineBetween(144, 64, 114, 92);
    mid.lineBetween(144, 64, 186, 92);
    mid.lineBetween(238, 64, 194, 92);
    mid.lineBetween(238, 64, 266, 92);

    // World-space Band 2 muted pier posts & pilings
    const dec = this.add.graphics().setDepth(5);
    dec.fillStyle(0x28364a, 1);
    dec.fillRect(WATER_LEFT - 8, DOCK_Y, 8, 48);
    dec.fillRect(WATER_RIGHT, DOCK_Y, 8, 48);
    for (const lx of [22, 372, 492]) {
      dec.fillStyle(0x637891, 1).fillRect(lx, DOCK_Y - 36, 2, 36);
      dec.fillStyle(0x7c93ad, 1).fillRect(lx - 2, DOCK_Y - 36, 7, 2);
      dec.fillStyle(0xfef3c7, 0.9).fillRect(lx + 3, DOCK_Y - 34, 3, 2);
    }
  }

  private handleCratePointer(crate: DensityCrate): void {
    if (
      crate.state === 'water' &&
      crate.densityGcm3 >= PHYSICS.WATER_DENSITY_G_CM3 &&
      !this.heldCrate &&
      Math.abs(crate.sprite.x - SWITCH_X) >= 36
    ) {
      this.resetCrateToDock(crate);
      sfx.winch();
      burstParticles(this, crate.sprite.x, crate.sprite.y, 0xe0f2fe, 10, 16);
      return;
    }
    this.tryInteract(crate);
  }

  private resetCrateToDock(crate: DensityCrate): void {
    crate.state = 'dock';
    crate.splashed = false;
    crate.vx = 0;
    crate.vy = 0;
    crate.sprite.setPosition(crate.startX, crate.startY);
  }

  private recallWaterCrates(): void {
    let recalled = false;
    for (const c of this.crates) {
      if (c.state === 'water') {
        this.resetCrateToDock(c);
        burstParticles(this, c.startX, c.startY, 0xe0f2fe, 8, 14);
        recalled = true;
      }
    }
    if (recalled) sfx.winch();
  }

  private findFocusedCrate(maxDist = 36): DensityCrate | null {
    if (this.heldCrate) return null;
    let best: DensityCrate | null = null;
    let bestScore = Infinity;
    for (const c of this.crates) {
      const dx = c.sprite.x - this.player.sprite.x;
      const dy = c.sprite.y - this.player.centerY;
      const d = Math.hypot(dx, dy);
      if (d > maxDist || Math.abs(dy) > 28) continue;
      const inFront = dx * this.player.facing >= -4;
      const score = d - (inFront ? 14 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  private isWinchFocused(): boolean {
    if (this.heldCrate) return false;
    const anyInWater = this.crates.some((c) => c.state === 'water');
    if (!anyInWater) return false;
    return (
      Phaser.Math.Distance.Between(
        this.player.sprite.x,
        this.player.centerY,
        WINCH_X,
        DOCK_Y - 13
      ) < 30
    );
  }

  private tryInteract(target?: DensityCrate): void {
    if (this.heldCrate) {
      const c = this.heldCrate;
      this.heldCrate = null;
      this.player.carrying = false;
      // Uniform crisp toss arc regardless of density — lands dead-center over canal/switch from pier edge!
      c.vx = this.player.facing * 104;
      c.vy = -88;
      const inCanalX = c.sprite.x >= WATER_LEFT && c.sprite.x <= WATER_RIGHT;
      c.state = inCanalX ? 'water' : 'dock';
      sfx.drop();
      return;
    }

    if (target) {
      const d = Phaser.Math.Distance.Between(
        this.player.sprite.x,
        this.player.centerY,
        target.sprite.x,
        target.sprite.y
      );
      if (d <= 48) {
        this.pickUpCrate(target);
      }
      return;
    }

    const focusedCrate = this.findFocusedCrate(36);
    if (focusedCrate) {
      this.pickUpCrate(focusedCrate);
      return;
    }

    if (this.isWinchFocused()) {
      this.recallWaterCrates();
    }
  }

  private pickUpCrate(crate: DensityCrate): void {
    this.heldCrate = crate;
    this.player.carrying = true;
    crate.state = 'held';
    crate.splashed = false;
    crate.vx = 0;
    crate.vy = 0;
    sfx.pickup();
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta, 50) / 1000;
    const cam = this.cameras.main;

    if (!this.roomDone && this.player.input.consumeUsePressed()) {
      this.tryInteract();
    }

    // Instant rescue if student falls into the canal
    if (
      this.player.sprite.y > WATER_SURFACE_Y + 14 &&
      this.player.sprite.x > WATER_LEFT &&
      this.player.sprite.x < WATER_RIGHT
    ) {
      sfx.splash();
      burstParticles(this, this.player.sprite.x, WATER_SURFACE_Y, 0xe0f2fe, 12, 18);
      this.player.sprite.setPosition(182, DOCK_Y - 2);
      (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }

    let switchDown = false;
    let anyInWater = false;
    const focusedCrate = this.roomDone ? null : this.findFocusedCrate(36);
    const winchFocused = !this.roomDone && !focusedCrate && this.isWinchFocused();

    for (const c of this.crates) {
      if (c.state === 'held') {
        const anchor = this.player.carryAnchor;
        c.sprite.setPosition(anchor.x, anchor.y);
        c.shadow.setVisible(false);
        c.colliderBody.enable = false;
        c.label.setVariant('active');
        c.label.setFocused(false);
        c.label.setWorldPos(c.sprite.x, c.sprite.y - 20, cam);
        continue;
      }

      c.vy += PHYSICS.EARTH_GRAVITY * dt;
      c.sprite.x = Phaser.Math.Clamp(c.sprite.x + c.vx * dt, 16, WORLD_WIDTH - 16);
      c.sprite.y += c.vy * dt;

      const inCanalX = c.sprite.x > WATER_LEFT + 6 && c.sprite.x < WATER_RIGHT - 6;

      if (inCanalX) {
        c.state = 'water';
        anyInWater = true;

        const atOrBelowSurface = c.sprite.y + CRATE_SIZE / 2 >= WATER_SURFACE_Y;
        if (!c.splashed && atOrBelowSurface) {
          c.splashed = true;
          sfx.splash();
          burstParticles(this, c.sprite.x, WATER_SURFACE_Y, 0xe0f2fe, 12, 18);
        }

        const floats = c.densityGcm3 < PHYSICS.WATER_DENSITY_G_CM3;
        if (atOrBelowSurface) {
          c.vx *= Math.pow(0.08, dt);
        } else {
          // Very light air drag while tossed so crates reach the center of the canal cleanly
          c.vx *= Math.pow(0.85, dt);
        }

        if (floats) {
          const restY = WATER_SURFACE_Y - 2;
          if (c.sprite.y >= restY) {
            c.sprite.y = Phaser.Math.Linear(c.sprite.y, restY, Math.min(1, dt * 9));
            c.vy = 0;
            // Gentle centering current keeps floating raft reachable from BOTH docks!
            if (c.sprite.x < SWITCH_X - 10) c.sprite.x += 24 * dt;
            if (c.sprite.x > SWITCH_X + 10) c.sprite.x -= 24 * dt;
          }
        } else {
          if (atOrBelowSurface) {
            c.vy = Math.min(c.vy, 44 + c.densityGcm3 * 12);
          }
          const floorTarget = WATER_FLOOR_Y - CRATE_SIZE / 2;
          if (c.sprite.y >= floorTarget) {
            c.sprite.y = floorTarget;
            c.vy = 0;
            c.vx = 0;
          }
          if (c.sprite.y >= floorTarget - 6 && Math.abs(c.sprite.x - SWITCH_X) < 42) {
            switchDown = true;
          }
        }
        c.sprite.x = Phaser.Math.Clamp(c.sprite.x, WATER_LEFT + 14, WATER_RIGHT - 14);
        c.shadow.setVisible(false);

        // Enable stable one-way raft platform ONLY for floating crates settled on water (zero jitter!)
        const isStableRaft = floats && c.sprite.y >= WATER_SURFACE_Y - 6;
        c.colliderBody.enable = isStableRaft;
        if (isStableRaft) {
          c.collider.setPosition(Math.round(c.sprite.x), WATER_SURFACE_Y - 2);
          c.colliderBody.updateFromGameObject();
        }
      } else {
        c.state = 'dock';
        c.colliderBody.enable = false;
        const floorTarget = DOCK_Y - CRATE_SIZE / 2;
        if (c.sprite.y >= floorTarget) {
          c.sprite.y = floorTarget;
          c.vy = 0;
          c.vx *= Math.pow(0.05, dt);
        } else {
          c.vx *= Math.pow(0.85, dt);
        }
        c.shadow.setVisible(true);
        c.shadow.setPosition(c.sprite.x, DOCK_Y);
      }

      const isSunken = c.state === 'water' && c.densityGcm3 >= PHYSICS.WATER_DENSITY_G_CM3;
      const isFocused = focusedCrate === c;
      if (isFocused) {
        this.drawFocusBracket(c.sprite.x, c.sprite.y, CRATE_SIZE, CRATE_SIZE, 0x38bdf8);
      }

      const yOffset = c.id === 'B' && c.state === 'dock' ? -40 : isSunken ? 18 : -22;
      c.label.setWorldPos(c.sprite.x, c.sprite.y + yOffset, cam);
      c.label.setVariant(
        isSunken && Math.abs(c.sprite.x - SWITCH_X) < 42
          ? 'ok'
          : isFocused
            ? 'active'
            : 'crate'
      );
      c.label.setFocused(isFocused);
    }

    if (winchFocused) {
      this.drawFocusBracket(WINCH_X, DOCK_Y - 13, 20, 26, 0xfbbf24);
    }
    this.winchLabel.setVisible(anyInWater && !this.roomDone);
    this.winchLabel.setWorldPos(WINCH_X + 6, DOCK_Y - 46, cam);
    this.winchLabel.setVariant(winchFocused ? 'active' : 'dim');
    this.winchLabel.setFocused(winchFocused);

    // Unified Technical Board update (Option C)
    this.hud.setTechBoard([
      { text: 'Agua dulce · ρ = 1,0 g/cm³', tone: 'accent' },
      {
        text: this.submergedSwitchPressed
          ? 'Compuerta: Abierta ✓'
          : 'Compuerta: Cerrada (activar fondo)',
        tone: this.submergedSwitchPressed ? 'ok' : 'dim'
      }
    ]);

    // Luminous causal conduit cable from submerged switch -> right canal wall -> exit gate
    this.drawCausalCable(
      [
        [SWITCH_X + 18, WATER_FLOOR_Y - 2],
        [WATER_RIGHT - 3, WATER_FLOOR_Y - 2],
        [WATER_RIGHT - 3, DOCK_Y + 6],
        [GATE_X, DOCK_Y + 6],
        [GATE_X, DOCK_Y - 2]
      ],
      this.submergedSwitchPressed
    );

    if (switchDown && !this.submergedSwitchPressed) {
      this.submergedSwitchPressed = true;
      sfx.switchClick();
      this.shakeMicro(0.005, 100);
      burstParticles(this, SWITCH_X, WATER_FLOOR_Y - 6, 0x10b981, 14, 20);
      if (!this.pannedToGateOnce) {
        this.pannedToGateOnce = true;
        this.panCameraBriefly(GATE_X, 950);
      }
    } else if (!switchDown && this.submergedSwitchPressed) {
      this.submergedSwitchPressed = false;
    }

    this.switchSprite.setTexture(this.submergedSwitchPressed ? 'switch_on' : 'switch_off');
    this.switchLight.setColor(this.submergedSwitchPressed ? 0x10b981 : 0xef4444);

    if (this.submergedSwitchPressed && !this.gateOpen) {
      this.gateOpen = true;
      // Door rolls cleanly up into its header housing (scales Y smoothly into top box!)
      this.tweens.add({
        targets: this.gateDoor,
        scaleY: 0.12,
        y: DOCK_Y - 40,
        duration: 420,
        ease: 'Quad.easeOut'
      });
      this.gateBody.enable = false;
      this.gateLight.setColor(0x10b981);
      sfx.switchClick();
    } else if (!this.submergedSwitchPressed && this.gateOpen) {
      this.gateOpen = false;
      this.tweens.add({
        targets: this.gateDoor,
        scaleY: 1,
        y: DOCK_Y - 21,
        duration: 300
      });
      this.gateBody.enable = true;
      this.gateLight.setColor(0xef4444);
    }

    // Translucent cool cerulean Paraná canal (Band 3)
    this.waterGfx.clear();
    this.waterGfx.fillStyle(0x1f8ac0, 0.36);
    this.waterGfx.fillRect(
      WATER_LEFT,
      WATER_SURFACE_Y,
      WATER_RIGHT - WATER_LEFT,
      WATER_FLOOR_Y - WATER_SURFACE_Y
    );
    for (let row = 0; row < 3; row++) {
      const ry = WATER_SURFACE_Y + 7 + row * 9;
      const shift = Math.sin(time * 0.004 + row * 1.4) * 4;
      this.waterGfx.fillStyle(0xe8f6fc, 0.42);
      this.waterGfx.fillRect(WATER_LEFT + 16 + shift, ry, 18, 1);
      this.waterGfx.fillRect(WATER_RIGHT - 38 - shift, ry, 16, 1);
    }
    this.waterGfx.fillStyle(0xf0f9ff, 0.88);
    for (let x = WATER_LEFT; x < WATER_RIGHT; x += 6) {
      const wy = WATER_SURFACE_Y + Math.sin(time * 0.005 + x * 0.14) * 1.2;
      this.waterGfx.fillRect(x, wy, 5, 2);
    }

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 452) {
      this.finishRoom();
    }
  }
}
