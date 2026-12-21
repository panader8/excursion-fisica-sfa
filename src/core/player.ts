import Phaser from 'phaser';
import { PHYSICS } from './config';
import { sfx } from './audio';
import { InputController } from './input';
import {
  burstParticles,
  type DynamicLightHandle,
  type DynamicLightingSystem
} from './lighting';

export interface PlayerOptions {
  x: number;
  y: number;
  lunar?: boolean;
  visorColor?: number;
}

/**
 * Mobile-first platformer controller with Game Feel polish:
 * - Chunky 20x23 silhouette (~12.8% of 180px height)
 * - Grounded contact shadow for effortless jump landing estimation
 * - Volume-preserving squash & stretch on jump & landing
 * - Coyote time + jump buffering + strictly uniform carry speed (zero mass/density leaks)
 */
export class PlayerController {
  public readonly sprite: Phaser.Physics.Arcade.Sprite;
  public readonly input: InputController;
  public readonly lunar: boolean;
  public facing: 1 | -1 = 1;
  public carrying = false;

  private readonly jumpVelocity: number;
  private readonly texPrefix: string;
  private readonly visorLight: DynamicLightHandle;
  private readonly shadow: Phaser.GameObjects.Ellipse;

  private coyoteMs = 0;
  private jumpBufferMs = 0;
  private wasGrounded = false;
  private animMs = 0;
  private stepMs = 0;
  private scaleXCur = 1;
  private scaleYCur = 1;

  constructor(
    scene: Phaser.Scene,
    lighting: DynamicLightingSystem,
    options: PlayerOptions
  ) {
    this.lunar = Boolean(options.lunar);
    this.texPrefix = this.lunar ? 'player_moon_' : 'player_';
    this.jumpVelocity = this.lunar ? PHYSICS.PLAYER_JUMP_MOON : PHYSICS.PLAYER_JUMP_EARTH;
    this.input = new InputController(scene);

    this.shadow = scene.add
      .ellipse(options.x, options.y + 11, 14, 4, 0x0f172a, 0.36)
      .setDepth(19);

    this.sprite = scene.physics.add.sprite(options.x, options.y, `${this.texPrefix}idle_0`);
    this.sprite.setDepth(20);
    this.sprite.setOrigin(0.5, 1);
    this.sprite.setPosition(options.x, options.y + 11);
    this.sprite.setCollideWorldBounds(true);

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(12, 20);
    body.setOffset(4, 3);

    this.visorLight = lighting.addLight({
      x: options.x,
      y: options.y - 4,
      color: options.visorColor ?? (this.lunar ? 0xfbbf24 : 0x38bdf8),
      radius: 22,
      alpha: 0.22,
      flicker: 0.04,
      depth: 21
    });
  }

  public update(dtMs: number, locked = false): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    const dt = Math.min(dtMs, 50) / 1000;
    const grounded = body.blocked.down || body.touching.down;

    if (grounded && !this.wasGrounded && body.velocity.y >= 0) {
      sfx.land(this.lunar);
      // Squash on landing (elastic Game Feel)
      this.scaleXCur = 1.22;
      this.scaleYCur = 0.8;
      burstParticles(
        this.sprite.scene,
        this.sprite.x,
        this.sprite.y - 1,
        this.lunar ? 0xe2e8f0 : 0xfef3c7,
        6,
        11,
        24
      );
    }

    if (grounded) {
      this.coyoteMs = PHYSICS.COYOTE_TIME_MS;
    } else {
      this.coyoteMs = Math.max(0, this.coyoteMs - dtMs);
    }

    if (!locked && this.input.consumeJumpPressed()) {
      this.jumpBufferMs = PHYSICS.JUMP_BUFFER_MS;
    } else {
      this.jumpBufferMs = Math.max(0, this.jumpBufferMs - dtMs);
    }

    const axis = locked ? 0 : this.input.axisX;
    const blockedRight = body.blocked.right || body.touching.right;
    const blockedLeft = body.blocked.left || body.touching.left;
    const pushingIntoWall = (axis > 0 && blockedRight) || (axis < 0 && blockedLeft);

    if (pushingIntoWall) {
      // Zero wall penetration/separation vibration when pressed against solid walls or gates
      body.setVelocityX(0);
    } else {
      const targetVx = axis * PHYSICS.PLAYER_SPEED;
      const accel = axis !== 0 ? PHYSICS.PLAYER_ACCEL : PHYSICS.PLAYER_DECEL;
      const diff = targetVx - body.velocity.x;
      const maxStep = accel * dt;
      const nextVx =
        Math.abs(diff) <= maxStep ? targetVx : body.velocity.x + Math.sign(diff) * maxStep;
      body.setVelocityX(nextVx);
    }

    if (axis !== 0) {
      this.facing = axis > 0 ? 1 : -1;
      this.sprite.setFlipX(this.facing < 0);
    }

    if (!locked && this.jumpBufferMs > 0 && this.coyoteMs > 0) {
      body.setVelocityY(this.jumpVelocity);
      this.jumpBufferMs = 0;
      this.coyoteMs = 0;
      // Stretch on jump takeoff
      this.scaleXCur = 0.82;
      this.scaleYCur = 1.2;
      sfx.jump(this.lunar);
      burstParticles(
        this.sprite.scene,
        this.sprite.x,
        this.sprite.y - 1,
        this.lunar ? 0xf1f5f9 : 0xfde68a,
        6,
        12,
        24
      );
    }

    // Consistent full jump height on every tap (no punishing short-hop cut on mobile glass!)
    // Spring squash & stretch smoothly back to 1.0
    const spring = Math.min(1, dt * 16);
    this.scaleXCur = Phaser.Math.Linear(this.scaleXCur, 1, spring);
    this.scaleYCur = Phaser.Math.Linear(this.scaleYCur, 1, spring);
    this.sprite.setScale(this.scaleXCur, this.scaleYCur);

    // Procedural animation frames
    this.animMs += dtMs;
    if (!grounded) {
      this.sprite.setTexture(
        this.carrying ? `${this.texPrefix}carry_1` : `${this.texPrefix}jump`
      );
    } else if (!pushingIntoWall && Math.abs(body.velocity.x) > 10) {
      const frame = Math.floor(this.animMs / 110) % 2;
      if (this.carrying) {
        this.sprite.setTexture(
          frame === 0 ? `${this.texPrefix}carry_0` : `${this.texPrefix}carry_1`
        );
      } else {
        this.sprite.setTexture(
          frame === 0 ? `${this.texPrefix}walk_0` : `${this.texPrefix}walk_1`
        );
      }
      this.stepMs += dtMs;
      if (this.stepMs > (this.lunar ? 340 : 225)) {
        this.stepMs = 0;
        sfx.step(this.lunar);
        burstParticles(
          this.sprite.scene,
          this.sprite.x,
          this.sprite.y - 1,
          0xe2e8f0,
          2,
          6,
          24
        );
      }
    } else {
      const frame = Math.floor(this.animMs / 420) % 2;
      if (this.carrying) {
        this.sprite.setTexture(`${this.texPrefix}carry_0`);
      } else {
        this.sprite.setTexture(
          frame === 0 ? `${this.texPrefix}idle_0` : `${this.texPrefix}idle_1`
        );
      }
      this.stepMs = 170;
    }

    // Grounded contact shadow tracks feet cleanly
    this.shadow.setPosition(this.sprite.x, this.sprite.y);
    this.shadow.setAlpha(grounded ? 0.36 : 0.14);
    this.shadow.setScale(grounded ? 1 : 0.72, 1);

    this.visorLight.setPosition(this.sprite.x + this.facing * 5, this.sprite.y - 15);
    this.wasGrounded = grounded;
  }

  public get centerY(): number {
    return this.sprite.y - 11;
  }

  public get carryAnchor(): { x: number; y: number } {
    return {
      x: this.sprite.x + this.facing * 15,
      y: this.sprite.y - 16
    };
  }
}
