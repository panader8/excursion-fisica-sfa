import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

const WORLD_WIDTH = 540;
const DOCK_Y = 132;
const WATER_LEFT = 176;
const WATER_RIGHT = 384;
const WATER_SURFACE_Y = 144;

// Constant wave speed in the Paraná channel: v = 6 m/s (30 px = 1 m -> 180 px/s)
const WAVE_SPEED_MS = 6;
const PX_PER_METER = 30;
const FREQ_OPTIONS = [1, 2, 3, 4]; // Hz -> λ = 6 m, 3 m, 2 m, 1,5 m
const AMP_OPTIONS = [0.5, 1.0, 1.5]; // m (visual 6px, 12px, 18px)

const FREQ_CONSOLE_X = 76;
const AMP_CONSOLE_X = 138;
// Two buoys separated by EXACTLY 3 m (90 px) -> rise in phase to crests when λ = 3 m (f = 2 Hz)!
const BUOY1_X = 228;
const BUOY2_X = BUOY1_X + 3 * PX_PER_METER; // 318
const SENSOR_Y = WATER_SURFACE_Y - 18; // Reached only when A = 1,5 m!
const GATE_X = 486;

export class Room22WavesScene extends BaseRoomScene {
  private freqIdx = 0; // Starts at f = 1 Hz (λ = 6 m)
  private ampIdx = 0; // Starts at A = 0,5 m
  private waveTime = 0;
  private holdOkTimer = 0;
  private unlocked = false;
  private gateOpen = false;

  private waveGfx!: Phaser.GameObjects.Graphics;
  private bridgeSprite!: Phaser.GameObjects.Rectangle;
  private bridgeBody!: Phaser.Physics.Arcade.StaticBody;
  private freqLabel!: WorldLabelHandle;
  private ampLabel!: WorldLabelHandle;

  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_2);
  }

  public create(): void {
    this.freqIdx = 0;
    this.ampIdx = 0;
    this.waveTime = 0;
    this.holdOkTimer = 0;
    this.unlocked = false;
    this.gateOpen = false;

    this.initRoomBase({
      roomId: '2.2',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#7ebde3',
      player: { x: 26, y: DOCK_Y - 12 }
    });

    this.drawRamblaBackground();

    // BAND 3: Left & Right Rambla Catalunya piers
    this.addSolidPlatform(0, DOCK_Y, WATER_LEFT, VIRTUAL_HEIGHT - DOCK_Y, 0x3b4d63, 0x7c93b0, 0xcbd5e1, false);
    this.addSolidPlatform(WATER_RIGHT, DOCK_Y, WORLD_WIDTH - WATER_RIGHT, VIRTUAL_HEIGHT - DOCK_Y, 0x3b4d63, 0x7c93b0, 0xcbd5e1, false);

    // Retractable dock bridge across the channel (deploys when waves sync both buoys!)
    this.bridgeSprite = this.add
      .rectangle((WATER_LEFT + WATER_RIGHT) / 2, DOCK_Y + 4, WATER_RIGHT - WATER_LEFT, 8, 0x10b981, 0)
      .setDepth(14);
    this.physics.add.existing(this.bridgeSprite, true);
    this.bridgeBody = this.bridgeSprite.body as Phaser.Physics.Arcade.StaticBody;
    this.bridgeBody.enable = false;
    this.physics.add.collider(this.player.sprite, this.bridgeSprite);

    // Live animated water wave + buoys + vertical guide poles graphics
    this.waveGfx = this.add.graphics().setDepth(15);

    // Console 1: Frequency dial (changes λ while v = 6 m/s stays constant!)
    this.drawDialConsole(FREQ_CONSOLE_X, DOCK_Y, 0x38bdf8);
    this.freqLabel = overlay.createWorldLabel('Frecuencia: 1 Hz', FREQ_CONSOLE_X, DOCK_Y - 34, 'crate');
    this.freqLabel.setOnClick(() => this.cycleFreq());
    this.add
      .rectangle(FREQ_CONSOLE_X, DOCK_Y - 14, 44, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleFreq());

    // Console 2: Amplitude dial (changes height/energy A without changing wave speed!)
    this.drawDialConsole(AMP_CONSOLE_X, DOCK_Y, 0xf59e0b);
    this.ampLabel = overlay.createWorldLabel('Amplitud: 0,5 m', AMP_CONSOLE_X, DOCK_Y - 50, 'crate');
    this.ampLabel.setOnClick(() => this.cycleAmp());
    this.add
      .rectangle(AMP_CONSOLE_X, DOCK_Y - 14, 44, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleAmp());

    // Reference distance marker between the two buoys (3 m)
    this.addAnchoredLabel('Separación: 3 m', (BUOY1_X + BUOY2_X) / 2, SENSOR_Y - 18, 'dim');

    // Framed Exit Gate on right pier
    this.add.image(GATE_X, DOCK_Y - 27, 'exit_gate_frame').setDepth(15);
    this.gateDoor = this.add.image(GATE_X, DOCK_Y - 21, 'exit_gate_door').setDepth(14);
    this.physics.add.existing(this.gateDoor, true);
    this.gateBody = this.gateDoor.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.gateDoor);
    this.gateLight = this.lighting.addLight({
      x: GATE_X,
      y: DOCK_Y - 49,
      color: 0xef4444,
      radius: 26,
      alpha: 0.34
    });
    this.addAnchoredLabel('SALIDA', 514, DOCK_Y - 24, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawRamblaBackground(): void {
    const sky = this.add.graphics().setDepth(0).setScrollFactor(0.15);
    const bands = [0x4c96cc, 0x67acdb, 0x85c1e8, 0xa8d6f3, 0xcbe8fa];
    bands.forEach((c, i) => sky.fillStyle(c, 1).fillRect(-40, i * 24, WORLD_WIDTH + 120, 26));
    sky.fillStyle(0xfef9c3, 1).fillCircle(360, 30, 12);
    sky.fillStyle(0xffffff, 0.85);
    for (const [cx, cy, cw] of [
      [48, 28, 36],
      [182, 20, 44],
      [296, 34, 32],
      [424, 24, 38]
    ]) {
      sky.fillRect(cx, cy, cw, 6);
      sky.fillRect(cx + 6, cy - 4, cw - 12, 5);
    }

    // Paraná green islands on horizon
    const islands = this.add.graphics().setDepth(2).setScrollFactor(0.45);
    islands.fillStyle(0x4a7c59, 0.85).fillRect(40, 108, 120, 20);
    islands.fillStyle(0x5b926b, 0.85).fillEllipse(100, 108, 130, 16);
    islands.fillStyle(0x4a7c59, 0.85).fillRect(240, 110, 180, 20);
    islands.fillStyle(0x639e74, 0.85).fillEllipse(330, 110, 190, 16);
  }

  private drawDialConsole(x: number, dockY: number, accent: number): void {
    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x0f172a, 1).fillRect(x - 13, dockY - 22, 26, 22);
    g.fillStyle(0x334155, 1).fillRect(x - 11, dockY - 20, 22, 18);
    g.fillStyle(accent, 1).fillRect(x - 8, dockY - 14, 16, 7);
    g.fillStyle(0xf8fafc, 0.8).fillRect(x - 6, dockY - 12, 5, 2);
  }

  private cycleFreq(): void {
    if (this.roomDone || this.unlocked) return;
    this.freqIdx = (this.freqIdx + 1) % FREQ_OPTIONS.length;
    this.holdOkTimer = 0;
    sfx.switchClick();
    burstParticles(this, FREQ_CONSOLE_X, DOCK_Y - 14, 0x38bdf8, 8, 16);
  }

  private cycleAmp(): void {
    if (this.roomDone || this.unlocked) return;
    this.ampIdx = (this.ampIdx + 1) % AMP_OPTIONS.length;
    this.holdOkTimer = 0;
    sfx.switchClick();
    burstParticles(this, AMP_CONSOLE_X, DOCK_Y - 14, 0xfbbf24, 8, 16);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();

    const px = this.player.sprite.x;
    const nearFreq = !this.unlocked && Math.abs(px - FREQ_CONSOLE_X) < 28;
    const nearAmp = !this.unlocked && !nearFreq && Math.abs(px - AMP_CONSOLE_X) < 28;

    if (this.player.input.consumeUsePressed()) {
      if (nearFreq) this.cycleFreq();
      else if (nearAmp) this.cycleAmp();
    }

    // Rescue if player falls in water before bridge deploys
    if (this.player.sprite.y > VIRTUAL_HEIGHT - 8) {
      sfx.splash();
      this.player.sprite.setPosition(34, DOCK_Y - 14);
      (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }

    const freqHz = FREQ_OPTIONS[this.freqIdx];
    const ampM = AMP_OPTIONS[this.ampIdx];
    const lambdaM = WAVE_SPEED_MS / freqHz; // v = λ · f -> λ = v / f
    const lambdaPx = lambdaM * PX_PER_METER;
    const ampPx = ampM * 12; // 0.5m -> 6px, 1.0m -> 12px, 1.5m -> 18px

    this.waveTime += dt;
    const k = (Math.PI * 2) / lambdaPx;
    const omega = Math.PI * 2 * freqHz;

    const waveY = (x: number) => WATER_SURFACE_Y - Math.sin(k * (x - WATER_LEFT) - omega * this.waveTime) * ampPx;

    // Draw live sinusoidal river wave + vertical guide posts + floating buoys + upper crest sensors!
    this.waveGfx.clear();
    // Deep water fill under sine wave
    this.waveGfx.fillStyle(0x0e7490, 0.82);
    this.waveGfx.beginPath();
    this.waveGfx.moveTo(WATER_LEFT, VIRTUAL_HEIGHT);
    for (let x = WATER_LEFT; x <= WATER_RIGHT; x += 4) {
      this.waveGfx.lineTo(x, waveY(x));
    }
    this.waveGfx.lineTo(WATER_RIGHT, VIRTUAL_HEIGHT);
    this.waveGfx.closePath();
    this.waveGfx.fillPath();

    // Bright foam crest line
    this.waveGfx.lineStyle(2, 0xbae6fd, 0.95);
    this.waveGfx.beginPath();
    for (let x = WATER_LEFT; x <= WATER_RIGHT; x += 4) {
      const y = waveY(x);
      if (x === WATER_LEFT) this.waveGfx.moveTo(x, y);
      else this.waveGfx.lineTo(x, y);
    }
    this.waveGfx.strokePath();

    // Draw 2 vertical buoy rails (showing buoys ONLY move up & down, never sideways!)
    const b1Y = waveY(BUOY1_X);
    const b2Y = waveY(BUOY2_X);
    const b1Hit = b1Y <= SENSOR_Y + 3;
    const b2Hit = b2Y <= SENSOR_Y + 3;
    const bothSynced = Math.abs(lambdaM - 3) < 0.05 && Math.abs(ampM - 1.5) < 0.05;

    for (const [bx, by, hit] of [
      [BUOY1_X, b1Y, b1Hit],
      [BUOY2_X, b2Y, b2Hit]
    ] as Array<[number, number, boolean]>) {
      // Fixed vertical guide post
      this.waveGfx.lineStyle(2, 0x475569, 0.75).lineBetween(bx, SENSOR_Y - 4, bx, VIRTUAL_HEIGHT);
      // Upper crest sensor pad
      this.waveGfx.fillStyle(0x0f172a, 1).fillRect(bx - 9, SENSOR_Y - 7, 18, 6);
      this.waveGfx.fillStyle(hit || this.unlocked ? 0x10b981 : 0xef4444, 1).fillRect(bx - 7, SENSOR_Y - 6, 14, 4);
      // Floating buoy (cork/orange-white bob moving strictly vertically!)
      this.waveGfx.fillStyle(0x0f172a, 1).fillCircle(bx, by, 7);
      this.waveGfx.fillStyle(0xf97316, 1).fillCircle(bx, by, 5);
      this.waveGfx.fillStyle(0xffffff, 1).fillRect(bx - 4, by - 1, 8, 2);
    }

    // Deployable green bridge visuals once unlocked
    if (this.unlocked) {
      this.waveGfx.fillStyle(0x0f172a, 1).fillRect(WATER_LEFT, DOCK_Y, WATER_RIGHT - WATER_LEFT, 8);
      this.waveGfx.fillStyle(0x10b981, 1).fillRect(WATER_LEFT + 1, DOCK_Y + 1, WATER_RIGHT - WATER_LEFT - 2, 5);
      this.waveGfx.fillStyle(0xd1fae5, 1).fillRect(WATER_LEFT + 2, DOCK_Y + 1, WATER_RIGHT - WATER_LEFT - 4, 1);
    }

    // Causal cable from right canal edge to exit gate
    this.drawCausalCable(
      [
        [WATER_RIGHT, DOCK_Y + 8],
        [GATE_X, DOCK_Y + 8],
        [GATE_X, DOCK_Y - 2]
      ],
      this.unlocked
    );

    if (!this.unlocked && bothSynced && b1Hit && b2Hit) {
      this.holdOkTimer += dt;
      if (this.holdOkTimer >= 0.08) {
        this.unlocked = true;
        this.bridgeBody.enable = true;
        sfx.switchClick();
        this.shakeMicro(0.005, 120);
        burstParticles(this, BUOY1_X, SENSOR_Y, 0x10b981, 14, 22);
        burstParticles(this, BUOY2_X, SENSOR_Y, 0x10b981, 14, 22);
        this.panCameraBriefly(GATE_X, 900);

        if (!this.gateOpen) {
          this.gateOpen = true;
          this.tweens.add({
            targets: this.gateDoor,
            scaleY: 0.12,
            y: DOCK_Y - 40,
            duration: 420,
            ease: 'Quad.easeOut'
          });
          this.gateBody.enable = false;
          this.gateLight.setColor(0x10b981);
        }
      }
    }

    // Sync world console labels
    const cam = this.cameras.main;
    const fmtAmp = ampM.toFixed(1).replace('.', ',');
    const fmtLambda = Number.isInteger(lambdaM) ? `${lambdaM}` : lambdaM.toFixed(1).replace('.', ',');

    this.freqLabel.setText(`f = ${freqHz} Hz`);
    this.freqLabel.setWorldPos(FREQ_CONSOLE_X, DOCK_Y - 34, cam);
    this.freqLabel.setVariant(nearFreq ? 'active' : 'crate');
    this.freqLabel.setFocused(nearFreq);
    if (nearFreq) this.drawFocusBracket(FREQ_CONSOLE_X, DOCK_Y - 12, 28, 24, 0x38bdf8);

    this.ampLabel.setText(`A = ${fmtAmp} m`);
    this.ampLabel.setWorldPos(AMP_CONSOLE_X, DOCK_Y - 50, cam);
    this.ampLabel.setVariant(nearAmp ? 'active' : 'crate');
    this.ampLabel.setFocused(nearAmp);
    if (nearAmp) this.drawFocusBracket(AMP_CONSOLE_X, DOCK_Y - 12, 28, 24, 0xfbbf24);

    this.hud.setTechBoard([
      { text: 'Agua: v = 6 m/s (cte.)', tone: 'dim' },
      { text: `f = ${freqHz} Hz`, tone: 'accent' },
      {
        text: `λ = ${fmtLambda} m${Math.abs(lambdaM - 3) < 0.05 ? ' ✓' : ' (Meta: 3 m)'}`,
        tone: Math.abs(lambdaM - 3) < 0.05 ? 'ok' : 'vector'
      },
      {
        text: `A = ${fmtAmp} m${Math.abs(ampM - 1.5) < 0.05 ? ' ✓' : ' (Meta: 1,5 m)'}`,
        tone: Math.abs(ampM - 1.5) < 0.05 ? 'ok' : 'accent'
      }
    ]);

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 496) {
      this.finishRoom();
    }
  }
}
