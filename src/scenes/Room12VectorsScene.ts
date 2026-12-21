import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

interface ForceCapsule {
  id: '1' | '2' | '3';
  labelText: string;
  forceN: number;
  attached: boolean;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  label: WorldLabelHandle;
  homeX: number;
  homeY: number;
}

const WORLD_WIDTH = 520;
const FLOOR_Y = 148; // 32px foundation below — clears mobile thumb zones cleanly!
const LEDGE_Y = 122; // 26 px step from floor (max jump 40.3px)
const RAIL_Y = 110;
const CART_TOP_Y = 100; // 22 px step from left ledge
const BALCONY_Y = 72; // 28 px step from centered carriage (50px from ledge -> unreachable without FR = 0 N!)
const MOTOR_FORCE_LEFT_N = 200;
const SENSOR_X = 420;
const GATE_X = 462;

export class Room12VectorsScene extends BaseRoomScene {
  private capsules: ForceCapsule[] = [];
  private cartX = 136;
  private cartVx = 0;

  private cartSprite!: Phaser.GameObjects.Image;
  private cartTop!: Phaser.GameObjects.Rectangle;
  private cartTopBody!: Phaser.Physics.Arcade.StaticBody;
  private vecGfx!: Phaser.GameObjects.Graphics;

  private frLabel!: WorldLabelHandle;
  private phase1Label!: WorldLabelHandle;
  private phase2Label!: WorldLabelHandle;
  private upperSwitch!: Phaser.GameObjects.Image;
  private sensorSprite!: Phaser.GameObjects.Image;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;

  private phase1Light!: DynamicLightHandle;
  private phase2Light!: DynamicLightHandle;
  private gateLight!: DynamicLightHandle;

  private phase1Done = false;
  private phase2Done = false;
  private gateOpen = false;
  private overloadCooldown = 0;
  private overloadFlashTimer = 0;

  constructor() {
    super(SCENE_KEYS.ROOM_1_2);
  }

  public create(): void {
    this.capsules = [];
    this.cartX = 136;
    this.cartVx = 0;
    this.phase1Done = false;
    this.phase2Done = false;
    this.gateOpen = false;
    this.overloadCooldown = 0;
    this.overloadFlashTimer = 0;

    this.initRoomBase({
      roomId: '1.2',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#c9d6e4',
      player: { x: 40, y: FLOOR_Y - 12, visorColor: 0x38bdf8 }
    });

    this.drawParallaxBackground();

    // BAND 3: High-contrast industrial floor + one-way jump-through step ledge & upper balcony
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x37455c, 0x94a3b8, 0xe2e8f0, false);
    this.addSolidPlatform(156, LEDGE_Y, 60, 8, 0x475569, 0x94a3b8, 0xf1f5f9, true);
    this.addSolidPlatform(226, BALCONY_Y, 88, 8, 0x475569, 0x94a3b8, 0xf1f5f9, true);

    // Steel rail track
    this.add.rectangle(242, RAIL_Y + 3, 356, 4, 0x475569).setDepth(7);
    this.add.rectangle(242, RAIL_Y + 1, 356, 1, 0xf8fafc).setDepth(7);

    // Fixed left electric winch motor pulling LEFT with 200 N (label cleanly above motor, never over student!)
    this.add.image(44, RAIL_Y - 4, 'winch_motor').setDepth(11);
    this.addAnchoredLabel('Motor: ← 200 N', 48, RAIL_Y - 28, 'warn');

    // Wheeled moving carriage on rail + rideable one-way top collider
    this.cartSprite = this.add.image(this.cartX, RAIL_Y - 3, 'rail_carriage').setDepth(12);
    this.cartTop = this.add.rectangle(this.cartX, CART_TOP_Y, 52, 5, 0x000000, 0).setDepth(13);
    this.physics.add.existing(this.cartTop, true);
    this.cartTopBody = this.cartTop.body as Phaser.Physics.Arcade.StaticBody;
    this.cartTopBody.checkCollision.down = false;
    this.cartTopBody.checkCollision.left = false;
    this.cartTopBody.checkCollision.right = false;
    this.cartTopBody.checkCollision.up = true;
    this.physics.add.collider(this.player.sprite, this.cartTop);

    // Mechanical Phase 1 switch on upper balcony (requires FR = 0 N)
    this.upperSwitch = this.add.image(270, BALCONY_Y - 5, 'switch_off').setDepth(12);
    this.phase1Light = this.lighting.addLight({
      x: 270,
      y: BALCONY_Y - 8,
      color: 0xef4444,
      radius: 26,
      alpha: 0.34
    });
    this.phase1Label = this.addAnchoredLabel('Fase 1: equilibrio (0 N)', 270, 54, 'accent');

    // Spring-loaded Force Impact Sensor on right end of rail (requires exact FR = 100 N →)
    this.sensorSprite = this.add.image(SENSOR_X, RAIL_Y - 3, 'sensor_idle').setDepth(12);
    this.phase2Light = this.lighting.addLight({
      x: SENSOR_X,
      y: RAIL_Y - 4,
      color: 0xef4444,
      radius: 28,
      alpha: 0.36
    });
    this.phase2Label = this.addAnchoredLabel('Fase 2: 100 N →', 416, 62, 'accent');

    // Framed Industrial Exit Gate on right main floor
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
    this.addAnchoredLabel('SALIDA', 494, FLOOR_Y - 24, 'dim');

    // Dynamic resultant readout & luminous scaled vector arrows
    this.frLabel = overlay.createWorldLabel('FR = 200 N ←', this.cartX, RAIL_Y - 34, 'vector');
    this.vecGfx = this.add.graphics().setDepth(26);

    // BAND 4: 3 STRICTLY NEUTRAL IDENTICAL 26x16 CAPSULES (prefix trap: 0,18 kN = 180 N)
    const defs: Array<{ id: '1' | '2' | '3'; label: string; forceN: number; x: number }> = [
      { id: '1', label: '→ 120 N', forceN: 120, x: 116 },
      { id: '2', label: '→ 80 N', forceN: 80, x: 248 },
      { id: '3', label: '→ 0,18 kN', forceN: 180, x: 372 }
    ];

    for (const d of defs) {
      const homeY = FLOOR_Y - 8;
      const shadow = this.add.ellipse(d.x, FLOOR_Y, 24, 4, 0x0f172a, 0.32).setDepth(15);
      const sprite = this.add
        .image(d.x, homeY, 'neutral_capsule')
        .setDepth(18)
        .setInteractive({ useHandCursor: true });
      const label = overlay.createWorldLabel(d.label, d.x, homeY - 19, 'crate');
      const cap: ForceCapsule = {
        id: d.id,
        labelText: d.label,
        forceN: d.forceN,
        attached: false,
        sprite,
        shadow,
        label,
        homeX: d.x,
        homeY
      };
      sprite.on('pointerdown', () => {
        if (!this.roomDone) this.toggleCapsule(cap);
      });
      label.setOnClick(() => {
        if (!this.roomDone) this.toggleCapsule(cap);
      });
      this.capsules.push(cap);
    }
  }

  private drawParallaxBackground(): void {
    // BAND 1: Soft desaturated cool warehouse wall & skylights (scrollFactor 0.2)
    const bg = this.add.graphics().setDepth(1).setScrollFactor(0.2);
    bg.fillStyle(0xc9d6e4, 1).fillRect(-20, 0, 420, 92);
    bg.fillStyle(0xd7e0ea, 1).fillRect(-20, 92, 420, 88);

    for (const sx of [96, 224, 344]) {
      bg.fillStyle(0xeef6fc, 1).fillRect(sx - 24, 8, 48, 16);
      this.lighting.addLight({
        x: sx,
        y: 24,
        color: 0xfef9c3,
        radius: 66,
        alpha: 0.14,
        shape: 'cone',
        depth: 2
      });
    }

    // BAND 2: Muted cool steel girders & trusses (scrollFactor 0.5, no dark outlines)
    const mid = this.add.graphics().setDepth(3).setScrollFactor(0.5);
    mid.fillStyle(0xa9bacd, 1);
    for (const px of [70, 210, 350, 460]) {
      mid.fillRect(px - 5, 0, 10, FLOOR_Y);
    }
    mid.fillStyle(0x9cb0c5, 1).fillRect(-20, 32, 560, 4);
    mid.lineStyle(1, 0xb2c2d4, 0.9);
    for (let x = -20; x < 540; x += 20) {
      mid.lineBetween(x, 32, x + 20, 18);
      mid.lineBetween(x + 20, 32, x, 18);
    }
  }

  private toggleCapsule(cap: ForceCapsule): void {
    cap.attached = !cap.attached;
    sfx.couple();
    burstParticles(this, cap.sprite.x, cap.sprite.y, 0xf59e0b, 8, 14);
  }

  private getCoupledRightForceN(): number {
    let sum = 0;
    for (const c of this.capsules) {
      if (c.attached) sum += c.forceN;
    }
    return sum;
  }

  private drawScaledArrow(
    x0: number,
    y0: number,
    lengthSigned: number,
    color: number,
    thickness: number
  ): void {
    if (Math.abs(lengthSigned) < 4) return;
    const dir = Math.sign(lengthSigned);
    const x1 = x0 + lengthSigned;
    this.vecGfx.lineStyle(thickness + 2, 0x0f172a, 0.85);
    this.vecGfx.lineBetween(x0, y0, x1, y0);
    this.vecGfx.lineStyle(thickness, color, 1);
    this.vecGfx.lineBetween(x0, y0, x1, y0);
    this.vecGfx.fillStyle(color, 1);
    const head = thickness >= 3 ? 6 : 5;
    this.vecGfx.fillTriangle(
      x1,
      y0,
      x1 - dir * head,
      y0 - head * 0.65,
      x1 - dir * head,
      y0 + head * 0.65
    );
  }

  private findFocusedCapsule(maxDist = 38): ForceCapsule | null {
    let best: ForceCapsule | null = null;
    let bestScore = Infinity;
    for (const c of this.capsules) {
      const dx = c.sprite.x - this.player.sprite.x;
      const dy = c.sprite.y - this.player.centerY;
      const d = Math.hypot(dx, dy);
      if (d > maxDist) continue;
      const inFront = dx * this.player.facing >= -4;
      const score = d - (inFront ? 14 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta, 50) / 1000;
    const cam = this.cameras.main;
    this.overloadCooldown = Math.max(0, this.overloadCooldown - delta);
    this.overloadFlashTimer = Math.max(0, this.overloadFlashTimer - delta);

    const focusedCapsule = this.roomDone ? null : this.findFocusedCapsule(38);
    if (!this.roomDone && this.player.input.consumeUsePressed() && focusedCapsule) {
      this.toggleCapsule(focusedCapsule);
    }

    const rightForceN = this.getCoupledRightForceN();
    const netN = rightForceN - MOTOR_FORCE_LEFT_N;

    if (netN === 0) {
      this.cartX = Phaser.Math.Linear(this.cartX, 270, Math.min(1, dt * 4.5));
      this.cartVx = 0;
    } else {
      this.cartVx = Phaser.Math.Clamp(netN * 0.72, -135, 135);
      this.cartX = Phaser.Math.Clamp(this.cartX + this.cartVx * dt, 122, 386);
    }

    const isOverload = netN > 100 && this.cartX >= 382;
    if (isOverload && this.overloadCooldown <= 0) {
      this.overloadCooldown = 900;
      this.overloadFlashTimer = 650;
      this.cartX -= 10;
      sfx.overload();
      this.shakeMicro(0.009, 140);
      burstParticles(this, SENSOR_X - 6, RAIL_Y - 3, 0xef4444, 16, 22);
    }

    this.cartSprite.setPosition(this.cartX, RAIL_Y - 3);
    this.cartTop.setPosition(this.cartX, CART_TOP_Y);
    this.cartTopBody.updateFromGameObject();

    // Luminous causal cables from Phase 1 switch & Phase 2 sensor to right exit gate
    this.drawCausalCable(
      [
        [270, BALCONY_Y + 4],
        [462, BALCONY_Y + 4],
        [GATE_X, FLOOR_Y - 44]
      ],
      this.phase1Done
    );
    this.drawCausalCable(
      [
        [SENSOR_X + 7, RAIL_Y - 2],
        [GATE_X - 4, RAIL_Y - 2],
        [GATE_X - 4, FLOOR_Y - 44]
      ],
      this.phase2Done
    );

    // Sync capsules & single-target focus bracket
    let slot = 0;
    const attachedCount = this.capsules.filter((cap) => cap.attached).length;
    for (const c of this.capsules) {
      if (c.attached) {
        c.sprite.setPosition(this.cartX - 18 + slot * 18, RAIL_Y + 2);
        c.shadow.setVisible(false);
        // Spread attached labels horizontally so they never stack over the student below!
        const spreadX =
          attachedCount === 1
            ? this.cartX
            : this.cartX + (slot - (attachedCount - 1) / 2) * 44;
        c.label.setWorldPos(spreadX, RAIL_Y + 17, cam);
        c.label.setVariant('active');
        const isFocusedAttached = focusedCapsule === c;
        c.label.setFocused(isFocusedAttached);
        if (isFocusedAttached) {
          this.drawFocusBracket(c.sprite.x, c.sprite.y, 26, 16, 0xfbbf24);
        }
        slot++;
      } else {
        c.sprite.setPosition(c.homeX, c.homeY);
        c.shadow.setVisible(true);
        c.shadow.setPosition(c.homeX, FLOOR_Y);
        const isFocused = focusedCapsule === c;
        if (isFocused) {
          this.drawFocusBracket(c.homeX, c.homeY, 26, 16, 0x38bdf8);
        }
        c.label.setWorldPos(c.homeX, c.homeY - 19, cam);
        c.label.setVariant(isFocused ? 'active' : 'crate');
        c.label.setFocused(isFocused);
      }
    }

    // Scaled vector arrows (0.21 px/N)
    const pxPerN = 0.21;
    this.vecGfx.clear();
    this.vecGfx.lineStyle(2, 0x334155, 0.85);
    this.vecGfx.lineBetween(61, RAIL_Y - 2, this.cartX - 24, RAIL_Y - 2);

    this.drawScaledArrow(this.cartX - 24, RAIL_Y - 8, -MOTOR_FORCE_LEFT_N * pxPerN, 0xef4444, 2);

    if (rightForceN > 0) {
      const maxRight = Math.max(12, WORLD_WIDTH - 12 - (this.cartX + 24));
      this.drawScaledArrow(
        this.cartX + 24,
        RAIL_Y - 8,
        Math.min(rightForceN * pxPerN, maxRight),
        0x0284c7,
        2
      );
    }

    const resY = RAIL_Y - 22;
    if (netN === 0) {
      this.vecGfx.fillStyle(0x10b981, 1).fillCircle(this.cartX, resY, 4);
      this.vecGfx.lineStyle(1.5, 0x0f172a, 0.9).strokeCircle(this.cartX, resY, 6);
    } else {
      const resColor =
        isOverload || this.overloadFlashTimer > 0
          ? 0xef4444
          : this.phase1Done && netN === 100
            ? 0x10b981
            : 0xf59e0b;
      const rawLen = netN * pxPerN;
      const clampedLen =
        rawLen > 0
          ? Math.min(rawLen, WORLD_WIDTH - 14 - this.cartX)
          : Math.max(rawLen, -(this.cartX - 14));
      this.drawScaledArrow(this.cartX, resY, clampedLen, resColor, 3);
    }

    const frText =
      netN === 0
        ? 'FR = 0 N (equilibrio)'
        : netN > 0
          ? `FR = ${netN} N →`
          : `FR = ${Math.abs(netN)} N ←`;
    this.frLabel.setText(frText);
    // Keep FR readout cleanly above balcony when centered, and above carriage otherwise
    const frY = Math.abs(this.cartX - 270) < 56 ? 38 : RAIL_Y - 36;
    this.frLabel.setWorldPos(this.cartX, frY, cam);
    this.frLabel.setVariant(
      isOverload || this.overloadFlashTimer > 0
        ? 'warn'
        : netN === 0 || (this.phase1Done && netN === 100)
          ? 'ok'
          : 'vector'
    );

    const onUpperSwitch =
      Math.abs(this.player.sprite.x - this.upperSwitch.x) < 22 &&
      Math.abs(this.player.sprite.y - BALCONY_Y) < 16;
    if (!this.phase1Done && netN === 0 && onUpperSwitch) {
      this.phase1Done = true;
      this.upperSwitch.setTexture('switch_on');
      this.phase1Light.setColor(0x10b981);
      this.phase1Label.setText('✓ Fase 1 OK (FR = 0 N)');
      this.phase1Label.setVariant('ok');
      sfx.switchClick();
      this.shakeMicro(0.004, 90);
      burstParticles(this, 270, BALCONY_Y - 6, 0x10b981, 16, 22);
    }

    if (!this.phase2Done) {
      if (this.overloadFlashTimer > 0) {
        this.sensorSprite.setTexture('sensor_warn');
        this.phase2Light.setColor(0xef4444);
        this.phase2Label.setText(`¡Sobrecarga! ${netN} N > 100 N`);
        this.phase2Label.setVariant('warn');
      } else {
        this.sensorSprite.setTexture('sensor_idle');
        this.phase2Light.setColor(0xef4444);
        this.phase2Label.setText('Fase 2: 100 N →');
        this.phase2Label.setVariant('accent');
      }
    }

    if (this.phase1Done && !this.phase2Done && netN === 100 && this.cartX >= 376) {
      this.phase2Done = true;
      this.sensorSprite.setTexture('sensor_ok');
      this.phase2Light.setColor(0x10b981);
      this.phase2Label.setText('✓ Fase 2 OK (100 N →)');
      this.phase2Label.setVariant('ok');
      sfx.switchClick();
      this.shakeMicro(0.006, 120);
      burstParticles(this, SENSOR_X, RAIL_Y - 3, 0x10b981, 18, 24);
      this.panCameraBriefly(GATE_X, 850);

      if (!this.gateOpen) {
        this.gateOpen = true;
        this.tweens.add({
          targets: this.gateDoor,
          scaleY: 0.12,
          y: FLOOR_Y - 40,
          duration: 400,
          ease: 'Quad.easeOut'
        });
        this.gateBody.enable = false;
        this.gateLight.setColor(0x10b981);
      }
    }

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 476) {
      this.finishRoom();
    }
  }
}
