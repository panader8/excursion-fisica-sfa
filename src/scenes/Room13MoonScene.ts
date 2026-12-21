import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

interface MassCrate {
  id: '1' | '2' | '3';
  labelText: string;
  massKg: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  label: WorldLabelHandle;
  location: 'floor' | 'held' | 'balance' | 'dynamometer';
  homeX: number;
  homeY: number;
}

const WORLD_WIDTH = 520;
const FLOOR_Y = 148;
const LEDGE_X = 96;
const LEDGE_Y = 96; // 52 px high — effortless lunar low-gravity jump (~66 px max)
const BALANCE_X = 248;
const BALANCE_Y = 114;
const DYNO_X = 368;
const DYNO_TOP_Y = 54;
const GATE_X = 456;

export class Room13MoonScene extends BaseRoomScene {
  private crates: MassCrate[] = [];
  private heldCrate: MassCrate | null = null;
  private balanceCrate: MassCrate | null = null;
  private dynoCrate: MassCrate | null = null;

  private beamGfx!: Phaser.GameObjects.Graphics;
  private springGfx!: Phaser.GameObjects.Graphics;
  private balanceLabel!: WorldLabelHandle;
  private dynoLabel!: WorldLabelHandle;
  private balanceLight!: DynamicLightHandle;
  private dynoLight!: DynamicLightHandle;

  private gateRect!: Phaser.GameObjects.Rectangle;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;
  private gateOpen = false;
  private pannedToGateOnce = false;

  private balanceAngle = -0.25;
  private dynoStretchCur = 0;
  private dynoStretchVel = 0;
  private wasBalanceOk = false;
  private wasDynoOk = false;

  constructor() {
    super(SCENE_KEYS.ROOM_1_3);
  }

  public create(): void {
    this.crates = [];
    this.heldCrate = null;
    this.balanceCrate = null;
    this.dynoCrate = null;
    this.gateOpen = false;
    this.pannedToGateOnce = false;
    this.balanceAngle = -0.25;
    this.dynoStretchCur = 0;
    this.dynoStretchVel = 0;
    this.wasBalanceOk = false;
    this.wasDynoOk = false;

    this.initRoomBase({
      roomId: '1.3',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.MOON_GRAVITY,
      bgColor: '#101930',
      player: { x: 26, y: FLOOR_Y - 12, lunar: true, visorColor: 0xfbbf24 }
    });

    this.drawParallaxBackground();

    // BAND 3: Bright sunlit lunar regolith ground & one-way elevated ledge
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x7e8da6, 0xcbd5e1, 0xf8fafc, false);
    this.addSolidPlatform(LEDGE_X - 40, LEDGE_Y, 80, 9, 0x8c9bb3, 0xe2e8f0, 0xffffff, true);

    // Balance stand (Masa — invariant 50 kg counterweight)
    this.add.rectangle(BALANCE_X, BALANCE_Y + 17, 6, 34, 0xcbd5e1).setDepth(10).setStrokeStyle(1, 0x0f172a);
    this.add.rectangle(BALANCE_X, FLOOR_Y - 3, 42, 6, 0x64748b).setDepth(10);
    this.beamGfx = this.add.graphics().setDepth(14);
    this.balanceLight = this.lighting.addLight({
      x: BALANCE_X,
      y: BALANCE_Y - 8,
      color: 0xef4444,
      radius: 30,
      alpha: 0.34
    });
    this.balanceLabel = this.addAnchoredLabel('Balanza: 50 kg vs 0 kg', BALANCE_X, 74, 'accent');

    const balZone = this.add
      .rectangle(BALANCE_X + 28, BALANCE_Y + 2, 52, 48, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true });
    balZone.on('pointerdown', () => this.interactBalance());

    // Spring dynamometer (Peso — target 80 N in Moon gravity)
    this.add.rectangle(DYNO_X, DYNO_TOP_Y - 5, 52, 7, 0x94a3b8).setDepth(10).setStrokeStyle(1, 0x0f172a);
    this.springGfx = this.add.graphics().setDepth(14);
    this.dynoLight = this.lighting.addLight({
      x: DYNO_X,
      y: DYNO_TOP_Y + 30,
      color: 0xef4444,
      radius: 32,
      alpha: 0.34
    });
    this.dynoLabel = this.addAnchoredLabel('Dinamómetro: 0 N / 80 N', DYNO_X, DYNO_TOP_Y - 19, 'accent');

    const dynoZone = this.add
      .rectangle(DYNO_X, DYNO_TOP_Y + 38, 52, 68, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true });
    dynoZone.on('pointerdown', () => this.interactDynamometer());

    // Lunar gravity reference badge
    this.addAnchoredLabel('La Luna · g = 1,6 m/s² (1/6 gTierra)', 114, 34, 'dim');

    // Exit gate back to Excursion Bus
    this.gateRect = this.add.rectangle(GATE_X, FLOOR_Y - 22, 12, 44, 0x334155).setDepth(14);
    this.gateRect.setStrokeStyle(1, 0x0f172a);
    this.physics.add.existing(this.gateRect, true);
    this.gateBody = this.gateRect.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.gateRect);
    this.gateLight = this.lighting.addLight({
      x: GATE_X,
      y: FLOOR_Y - 46,
      color: 0xef4444,
      radius: 28,
      alpha: 0.38
    });
    this.addAnchoredLabel('COLECTIVO', 488, FLOOR_Y - 20, 'dim');

    // BAND 4: 3 STRICTLY NEUTRAL IDENTICAL 24x24 MASS CRATES
    const defs: Array<{ id: '1' | '2' | '3'; label: string; massKg: number; x: number; y: number }> = [
      { id: '1', label: 'm = 8 kg', massKg: 8, x: LEDGE_X, y: LEDGE_Y - 12 },
      { id: '2', label: 'm = 50 kg', massKg: 50, x: 68, y: FLOOR_Y - 12 },
      { id: '3', label: 'm = 50.000 g', massKg: 50, x: 152, y: FLOOR_Y - 12 }
    ];

    for (const d of defs) {
      const shadow = this.add.ellipse(d.x, d.y + 12, 22, 4, 0x0f172a, 0.34).setDepth(15);
      const sprite = this.add
        .image(d.x, d.y, 'neutral_crate')
        .setDepth(18)
        .setInteractive({ useHandCursor: true });
      const label = overlay.createWorldLabel(d.label, d.x, d.y - 22, 'crate');
      const crate: MassCrate = {
        id: d.id,
        labelText: d.label,
        massKg: d.massKg,
        sprite,
        shadow,
        label,
        location: 'floor',
        homeX: d.x,
        homeY: d.y
      };
      sprite.on('pointerdown', () => {
        if (!this.roomDone) this.handleCratePointer(crate);
      });
      this.crates.push(crate);
    }
  }

  private drawParallaxBackground(): void {
    // BAND 1: Deep cool space sky + soft stars + vibrant Earth (scrollFactor 0.15)
    const sky = this.add.graphics().setDepth(1).setScrollFactor(0.15);
    sky.fillStyle(0x101930, 1).fillRect(-20, 0, 420, 72);
    sky.fillStyle(0x172340, 1).fillRect(-20, 72, 420, 56);

    for (let i = 0; i < 48; i++) {
      sky.fillStyle(i % 5 === 0 ? 0xfef3c7 : 0xe2ecfa, Phaser.Math.FloatBetween(0.35, 0.9));
      sky.fillRect(
        Phaser.Math.Between(0, 380),
        Phaser.Math.Between(4, 118),
        i % 7 === 0 ? 2 : 1,
        i % 7 === 0 ? 2 : 1
      );
    }

    // Vibrant blue-and-green Earth
    sky.fillStyle(0x2563eb, 1).fillCircle(268, 36, 17);
    sky.fillStyle(0x38bdf8, 0.92).fillCircle(265, 33, 14);
    sky.fillStyle(0x22c55e, 0.78);
    sky.fillEllipse(263, 31, 11, 6);
    sky.fillEllipse(272, 41, 8, 9);
    sky.fillStyle(0xf0f9ff, 0.6);
    sky.fillEllipse(260, 27, 12, 3);

    // BAND 2: Muted desaturated lunar horizon hills (scrollFactor 0.45, no outlines)
    const mid = this.add.graphics().setDepth(3).setScrollFactor(0.45);
    mid.fillStyle(0x384763, 1).fillRect(-20, 118, 520, 34);
    mid.fillStyle(0x475878, 1);
    mid.fillEllipse(68, 126, 62, 14);
    mid.fillEllipse(196, 130, 82, 16);
    mid.fillEllipse(344, 124, 70, 14);
  }

  private handleCratePointer(crate: MassCrate): void {
    if (this.heldCrate === crate) {
      this.dropHeld();
      return;
    }
    const d = Phaser.Math.Distance.Between(
      this.player.sprite.x,
      this.player.centerY,
      crate.sprite.x,
      crate.sprite.y
    );
    if (d > 56) return;
    if (crate.location === 'balance' && !this.heldCrate) {
      this.balanceCrate = null;
      this.pickUp(crate);
      return;
    }
    if (crate.location === 'dynamometer' && !this.heldCrate) {
      this.dynoCrate = null;
      this.pickUp(crate);
      return;
    }
    if (!this.heldCrate) {
      this.pickUp(crate);
    }
  }

  private pickUp(crate: MassCrate): void {
    this.heldCrate = crate;
    this.player.carrying = true;
    crate.location = 'held';
    sfx.pickup();
  }

  private dropHeld(): void {
    if (!this.heldCrate) return;
    const c = this.heldCrate;
    this.heldCrate = null;
    this.player.carrying = false;
    c.location = 'floor';
    const onLedge =
      this.player.sprite.y <= LEDGE_Y + 8 &&
      this.player.sprite.x >= LEDGE_X - 40 &&
      this.player.sprite.x <= LEDGE_X + 40;
    c.sprite.setPosition(
      Phaser.Math.Clamp(this.player.sprite.x + this.player.facing * 15, 18, 434),
      onLedge ? LEDGE_Y - 12 : FLOOR_Y - 12
    );
    sfx.drop();
  }

  private interactBalance(): void {
    if (this.roomDone) return;
    if (this.heldCrate) {
      if (this.balanceCrate) {
        this.balanceCrate.location = 'floor';
        this.balanceCrate.sprite.setPosition(this.balanceCrate.homeX, this.balanceCrate.homeY);
      }
      this.balanceCrate = this.heldCrate;
      this.balanceCrate.location = 'balance';
      this.heldCrate = null;
      this.player.carrying = false;
      sfx.drop();
      return;
    }
    if (this.balanceCrate) {
      const c = this.balanceCrate;
      this.balanceCrate = null;
      this.pickUp(c);
    }
  }

  private interactDynamometer(): void {
    if (this.roomDone) return;
    if (this.heldCrate) {
      if (this.dynoCrate) {
        this.dynoCrate.location = 'floor';
        this.dynoCrate.sprite.setPosition(this.dynoCrate.homeX, this.dynoCrate.homeY);
      }
      this.dynoCrate = this.heldCrate;
      this.dynoCrate.location = 'dynamometer';
      this.heldCrate = null;
      this.player.carrying = false;
      this.dynoStretchVel += 60; // tactile spring impulse
      sfx.drop();
      return;
    }
    if (this.dynoCrate) {
      const c = this.dynoCrate;
      this.dynoCrate = null;
      this.dynoStretchVel -= 40;
      this.pickUp(c);
    }
  }

  private isNearBalance(): boolean {
    return (
      Math.abs(this.player.sprite.x - (BALANCE_X + 24)) < 44 &&
      Math.abs(this.player.centerY - (BALANCE_Y + 14)) < 44
    );
  }

  private isNearDynamometer(): boolean {
    return (
      Math.abs(this.player.sprite.x - DYNO_X) < 48 &&
      Math.abs(this.player.centerY - (DYNO_TOP_Y + 56)) < 68
    );
  }

  private findFocusedCrate(maxDist = 36): MassCrate | null {
    if (this.heldCrate) return null;
    let best: MassCrate | null = null;
    let bestScore = Infinity;
    for (const c of this.crates) {
      if (c.location !== 'floor') continue;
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

  private tryContextUse(): void {
    if (this.isNearBalance() && (this.heldCrate || this.balanceCrate)) {
      this.interactBalance();
      return;
    }
    if (this.isNearDynamometer() && (this.heldCrate || this.dynoCrate)) {
      this.interactDynamometer();
      return;
    }
    if (this.heldCrate) {
      this.dropHeld();
      return;
    }
    const best = this.findFocusedCrate(36);
    if (best) {
      this.pickUp(best);
    }
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta, 50) / 1000;
    const cam = this.cameras.main;

    if (!this.roomDone && this.player.input.consumeUsePressed()) {
      this.tryContextUse();
    }

    // Balance physics (compares MASS — invariant on the Moon!)
    const leftMass = 50;
    const rightMass = this.balanceCrate ? this.balanceCrate.massKg : 0;
    const targetAngle = rightMass === leftMass ? 0 : rightMass > leftMass ? 0.24 : -0.24;
    this.balanceAngle = Phaser.Math.Linear(this.balanceAngle, targetAngle, Math.min(1, dt * 8));

    const arm = 28;
    const lx = BALANCE_X - Math.cos(this.balanceAngle) * arm;
    const ly = BALANCE_Y - Math.sin(this.balanceAngle) * arm;
    const rx = BALANCE_X + Math.cos(this.balanceAngle) * arm;
    const ry = BALANCE_Y + Math.sin(this.balanceAngle) * arm;

    this.beamGfx.clear();
    this.beamGfx.lineStyle(5, 0x0f172a, 0.85).lineBetween(lx, ly, rx, ry);
    this.beamGfx.lineStyle(3, 0xf1f5f9, 1).lineBetween(lx, ly, rx, ry);
    // Left fixed 50 kg counterweight pan
    this.beamGfx.fillStyle(0xcbd5e1, 1).fillRect(lx - 11, ly + 7, 22, 4);
    this.beamGfx.lineStyle(1, 0xe2e8f0, 0.9);
    this.beamGfx.lineBetween(lx, ly, lx - 9, ly + 7);
    this.beamGfx.lineBetween(lx, ly, lx + 9, ly + 7);
    this.beamGfx.fillStyle(0x475569, 1).fillRect(lx - 7, ly - 4, 14, 11);
    // Right test pan
    this.beamGfx.fillStyle(0xcbd5e1, 1).fillRect(rx - 11, ry + 7, 22, 4);
    this.beamGfx.lineStyle(1, 0xe2e8f0, 0.9);
    this.beamGfx.lineBetween(rx, ry, rx - 9, ry + 7);
    this.beamGfx.lineBetween(rx, ry, rx + 9, ry + 7);

    const balanceOk = rightMass === 50;
    if (balanceOk && !this.wasBalanceOk) {
      sfx.switchClick();
      this.shakeMicro(0.004, 80);
      burstParticles(this, BALANCE_X, BALANCE_Y - 6, 0x10b981, 12, 18);
    }
    this.wasBalanceOk = balanceOk;

    this.balanceLight.setColor(balanceOk ? 0x10b981 : 0xef4444);
    this.balanceLabel.setText(
      balanceOk ? '✓ Balanza: 50 kg = 50 kg' : `Balanza: 50 kg vs ${rightMass} kg`
    );
    this.balanceLabel.setVariant(balanceOk ? 'ok' : 'accent');

    // Dynamometer physics with damped harmonic spring bounce!
    const dynoWeightN = this.dynoCrate ? this.dynoCrate.massKg * PHYSICS.G_MOON_SI : 0;
    const targetStretch = Math.min(40, dynoWeightN * 0.44);
    const springK = 140;
    const damping = 12;
    const accel = (targetStretch - this.dynoStretchCur) * springK - this.dynoStretchVel * damping;
    this.dynoStretchVel += accel * dt;
    this.dynoStretchCur = Math.max(0, this.dynoStretchCur + this.dynoStretchVel * dt);
    const hookY = DYNO_TOP_Y + 12 + this.dynoStretchCur;

    this.springGfx.clear();
    this.springGfx.fillStyle(0x334155, 1).fillRect(DYNO_X - 8, DYNO_TOP_Y, 16, 12);
    this.springGfx.lineStyle(2, Math.abs(dynoWeightN - 80) < 0.5 ? 0x10b981 : 0xfbbf24, 1);
    const coils = 7;
    this.springGfx.beginPath();
    this.springGfx.moveTo(DYNO_X, DYNO_TOP_Y + 10);
    for (let i = 1; i <= coils; i++) {
      const cy = DYNO_TOP_Y + 10 + ((hookY - (DYNO_TOP_Y + 10)) * i) / coils;
      const cx = DYNO_X + (i % 2 === 0 ? -5 : 5);
      this.springGfx.lineTo(i === coils ? DYNO_X : cx, cy);
    }
    this.springGfx.strokePath();

    // Calibration target mark at 80 N
    const markY = DYNO_TOP_Y + 12 + 80 * 0.44;
    this.springGfx.lineStyle(1.5, 0x10b981, 0.95);
    this.springGfx.lineBetween(DYNO_X - 22, markY, DYNO_X + 22, markY);

    const dynoOk = Math.abs(dynoWeightN - 80) < 0.5;
    if (dynoOk && !this.wasDynoOk) {
      sfx.switchClick();
      this.shakeMicro(0.004, 80);
      burstParticles(this, DYNO_X, hookY, 0x10b981, 12, 18);
    }
    this.wasDynoOk = dynoOk;

    this.dynoLight.setColor(dynoOk ? 0x10b981 : dynoWeightN > 0 ? 0xfbbf24 : 0xef4444);
    const formattedN = Number.isInteger(dynoWeightN)
      ? `${dynoWeightN}`
      : dynoWeightN.toFixed(1).replace('.', ',');
    this.dynoLabel.setText(
      dynoOk ? '✓ Dinamómetro: 80 N' : `Dinamómetro: ${formattedN} N / 80 N`
    );
    this.dynoLabel.setVariant(dynoOk ? 'ok' : dynoWeightN > 0 ? 'warn' : 'accent');

    // Luminous causal cables from both instruments to the Colectivo exit gate
    this.drawCausalCable(
      [
        [BALANCE_X + 18, FLOOR_Y + 4],
        [GATE_X - 4, FLOOR_Y + 4],
        [GATE_X - 4, FLOOR_Y - 2]
      ],
      balanceOk
    );
    this.drawCausalCable(
      [
        [DYNO_X + 24, DYNO_TOP_Y - 5],
        [GATE_X, DYNO_TOP_Y - 5],
        [GATE_X, FLOOR_Y - 44]
      ],
      dynoOk
    );

    const balanceFocused =
      !this.roomDone && this.isNearBalance() && Boolean(this.heldCrate || this.balanceCrate);
    const dynoFocused =
      !this.roomDone &&
      !balanceFocused &&
      this.isNearDynamometer() &&
      Boolean(this.heldCrate || this.dynoCrate);
    const focusedCrate =
      !this.roomDone && !balanceFocused && !dynoFocused ? this.findFocusedCrate(36) : null;

    if (balanceFocused) {
      this.drawFocusBracket(rx, ry - 4, 26, 26, 0xfbbf24);
    } else if (dynoFocused) {
      this.drawFocusBracket(DYNO_X, hookY + 12, 26, 26, 0xfbbf24);
    }

    for (const c of this.crates) {
      if (c.location === 'held') {
        const anchor = this.player.carryAnchor;
        c.sprite.setPosition(anchor.x, anchor.y);
        c.shadow.setVisible(false);
        c.label.setVariant('active');
        c.label.setWorldPos(c.sprite.x, c.sprite.y - 20, cam);
      } else if (c.location === 'balance') {
        c.sprite.setPosition(rx, ry - 5);
        c.shadow.setVisible(false);
        c.label.setVariant(balanceOk ? 'ok' : 'crate');
        c.label.setWorldPos(rx, ry - 24, cam);
      } else if (c.location === 'dynamometer') {
        c.sprite.setPosition(DYNO_X, hookY + 12);
        c.shadow.setVisible(false);
        c.label.setVariant(dynoOk ? 'ok' : 'warn');
        c.label.setWorldPos(DYNO_X, hookY + 30, cam);
      } else {
        c.shadow.setVisible(true);
        c.shadow.setPosition(c.sprite.x, c.sprite.y + 12);
        const isFocused = focusedCrate === c;
        if (isFocused) {
          this.drawFocusBracket(c.sprite.x, c.sprite.y, 24, 24, 0x38bdf8);
        }
        c.label.setWorldPos(c.sprite.x, c.sprite.y - 22, cam);
        c.label.setVariant(isFocused ? 'active' : 'crate');
      }
    }

    if (balanceOk && dynoOk && !this.gateOpen) {
      this.gateOpen = true;
      this.tweens.add({ targets: this.gateRect, y: FLOOR_Y - 66, duration: 420, ease: 'Quad.easeOut' });
      this.gateBody.enable = false;
      this.gateLight.setColor(0x10b981);
      sfx.switchClick();
      this.shakeMicro(0.006, 120);
      burstParticles(this, GATE_X, FLOOR_Y - 24, 0x10b981, 18, 24);
      if (!this.pannedToGateOnce) {
        this.pannedToGateOnce = true;
        this.panCameraBriefly(GATE_X, 950);
      }
    } else if (!(balanceOk && dynoOk) && this.gateOpen) {
      this.gateOpen = false;
      this.tweens.add({ targets: this.gateRect, y: FLOOR_Y - 22, duration: 300 });
      this.gateBody.enable = true;
      this.gateLight.setColor(0xef4444);
    }

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 472) {
      this.finishRoom();
    }
  }
}
