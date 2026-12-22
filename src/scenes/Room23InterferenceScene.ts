import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

const WORLD_WIDTH = 520;
const FLOOR_Y = 148;

const EMITTER1_X = 116;
const ZONE1_CENTER_X = 186;
const BARRIER_X = 226;

const EMITTER2_X = 294;
const ZONE2_CENTER_X = 368;
const GATE_X = 468;

const EMITTER1_OPTS = [0, 6, 3, -3, -6]; // Target: -6 cm -> +6 + (-6) = 0 cm (destructive)
const EMITTER2_OPTS = [0, -4, 2, 4]; // Target: +4 cm -> +4 + (+4) = +8 cm (constructive)

export class Room23InterferenceScene extends BaseRoomScene {
  private em1Idx = 0;
  private em2Idx = 0;
  private wavePhase = 0;
  private zone1Cleared = false;
  private zone2Cleared = false;
  private gateOpen = false;

  private oscGfx!: Phaser.GameObjects.Graphics;
  private barrierRect!: Phaser.GameObjects.Rectangle;
  private barrierBody!: Phaser.Physics.Arcade.StaticBody;

  private em1Label!: WorldLabelHandle;
  private em2Label!: WorldLabelHandle;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_3);
  }

  public create(): void {
    this.em1Idx = 0;
    this.em2Idx = 0;
    this.wavePhase = 0;
    this.zone1Cleared = false;
    this.zone2Cleared = false;
    this.gateOpen = false;

    this.initRoomBase({
      roomId: '2.3',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#142038',
      player: { x: 30, y: FLOOR_Y - 12 }
    });

    this.drawLabBackground();

    // BAND 3: Crisp lab floor
    this.addSolidPlatform(0, FLOOR_Y, WORLD_WIDTH, VIRTUAL_HEIGHT - FLOOR_Y, 0x334155, 0x94a3b8, 0xe2e8f0, false);

    // Live oscilloscope wave superposition renderer
    this.oscGfx = this.add.graphics().setDepth(15);

    // Mid-lab wave barrier (blocks passage until Zone 1 achieves 0 cm destructive interference!)
    this.barrierRect = this.add
      .rectangle(BARRIER_X, FLOOR_Y - 34, 8, 68, 0xef4444, 0.78)
      .setDepth(16)
      .setStrokeStyle(1.5, 0xfecaca);
    this.physics.add.existing(this.barrierRect, true);
    this.barrierBody = this.barrierRect.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.barrierRect);

    // Emitter 1 console (Zone 1: cancel +6 cm -> 0 cm)
    this.drawEmitterBox(EMITTER1_X, FLOOR_Y, 0x38bdf8);
    this.em1Label = overlay.createWorldLabel('Pulso 1: 0 cm', EMITTER1_X, FLOOR_Y - 34, 'crate');
    this.em1Label.setOnClick(() => this.cycleEm1());
    this.add
      .rectangle(EMITTER1_X, FLOOR_Y - 14, 44, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleEm1());

    // Emitter 2 console (Zone 2: boost +4 cm -> +8 cm)
    this.drawEmitterBox(EMITTER2_X, FLOOR_Y, 0xf59e0b);
    this.em2Label = overlay.createWorldLabel('Pulso 2: 0 cm', EMITTER2_X, FLOOR_Y - 34, 'crate');
    this.em2Label.setOnClick(() => this.cycleEm2());
    this.add
      .rectangle(EMITTER2_X, FLOOR_Y - 14, 44, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleEm2());

    // Framed Exit Gate on right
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

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawLabBackground(): void {
    const bg = this.add.graphics().setDepth(0).setScrollFactor(0.3);
    bg.fillStyle(0x132038, 1).fillRect(-40, 0, WORLD_WIDTH + 120, VIRTUAL_HEIGHT);
    // Subtle oscilloscope lab grid
    bg.lineStyle(1, 0x1e355a, 0.55);
    for (let gx = 0; gx < WORLD_WIDTH + 80; gx += 24) {
      bg.lineBetween(gx, 0, gx, FLOOR_Y);
    }
    for (let gy = 20; gy < FLOOR_Y; gy += 24) {
      bg.lineBetween(-40, gy, WORLD_WIDTH + 80, gy);
    }

    // Two wall-mounted oscilloscope display screens behind Zone 1 & Zone 2
    const screens = this.add.graphics().setDepth(4);
    for (const sx of [ZONE1_CENTER_X, ZONE2_CENTER_X]) {
      screens.fillStyle(0x090f1d, 1).fillRect(sx - 44, 48, 88, 56);
      screens.lineStyle(2, 0x3b63ad, 0.9).strokeRect(sx - 44, 48, 88, 56);
      screens.lineStyle(1, 0x475569, 0.6).lineBetween(sx - 40, 76, sx + 40, 76);
    }
  }

  private drawEmitterBox(x: number, floorY: number, accent: number): void {
    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x0f172a, 1).fillRect(x - 13, floorY - 22, 26, 22);
    g.fillStyle(0x334155, 1).fillRect(x - 11, floorY - 20, 22, 18);
    g.fillStyle(accent, 1).fillRect(x - 8, floorY - 14, 16, 7);
    g.fillStyle(0xffffff, 0.75).fillRect(x - 6, floorY - 12, 5, 2);
  }

  private cycleEm1(): void {
    if (this.roomDone || this.zone1Cleared) return;
    this.em1Idx = (this.em1Idx + 1) % EMITTER1_OPTS.length;
    sfx.switchClick();
    burstParticles(this, EMITTER1_X, FLOOR_Y - 14, 0x38bdf8, 8, 16);
  }

  private cycleEm2(): void {
    if (this.roomDone || this.zone2Cleared || !this.zone1Cleared) return;
    this.em2Idx = (this.em2Idx + 1) % EMITTER2_OPTS.length;
    sfx.switchClick();
    burstParticles(this, EMITTER2_X, FLOOR_Y - 14, 0xfbbf24, 8, 16);
  }

  private drawOscPanel(
    cx: number,
    cy: number,
    baseAmpCm: number,
    userAmpCm: number,
    targetCm: number,
    solved: boolean
  ): void {
    const halfW = 38;
    const scaleY = 2.6; // 8 cm -> 20.8 px
    const resAmp = baseAmpCm + userAmpCm;

    // Target line indicator on oscilloscope (0 cm for Zone 1, +8 cm for Zone 2)
    const targetY = cy - targetCm * scaleY;
    this.oscGfx.lineStyle(1, solved ? 0x34d399 : 0xfacc15, 0.75);
    this.oscGfx.lineBetween(cx - halfW, targetY, cx + halfW, targetY);
    if (targetCm > 0) {
      // High sensor node at +8 cm crest
      this.oscGfx.fillStyle(0x0f172a, 1).fillRect(cx - 8, targetY - 5, 16, 6);
      this.oscGfx.fillStyle(solved ? 0x10b981 : 0xef4444, 1).fillRect(cx - 6, targetY - 4, 12, 4);
    }

    const drawSine = (amp: number, color: number, width: number, alpha: number) => {
      this.oscGfx.lineStyle(width, color, alpha);
      this.oscGfx.beginPath();
      for (let dx = -halfW; dx <= halfW; dx += 2) {
        const env = Math.cos((dx / halfW) * (Math.PI / 2));
        const val = Math.sin(((dx + halfW) / (halfW * 2)) * Math.PI * 2 - this.wavePhase) * amp * scaleY * Math.max(0.25, env);
        const y = cy - val;
        if (dx === -halfW) this.oscGfx.moveTo(cx + dx, y);
        else this.oscGfx.lineTo(cx + dx, y);
      }
      this.oscGfx.strokePath();
    };

    // Base incoming wave (soft coral) & user wave (soft cyan)
    drawSine(baseAmpCm, 0xfb7185, 1.2, 0.55);
    if (userAmpCm !== 0) {
      drawSine(userAmpCm, 0x38bdf8, 1.2, 0.65);
    }
    // Thick glowing resultant wave!
    drawSine(resAmp, solved ? 0x34d399 : 0xfef08a, 2.6, 1);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();
    this.wavePhase += dt * 4.5;

    const px = this.player.sprite.x;
    const nearEm1 = !this.zone1Cleared && Math.abs(px - EMITTER1_X) < 30;
    const nearEm2 = this.zone1Cleared && !this.zone2Cleared && Math.abs(px - EMITTER2_X) < 30;

    if (this.player.input.consumeUsePressed()) {
      if (nearEm1) this.cycleEm1();
      else if (nearEm2) this.cycleEm2();
    }

    const em1 = EMITTER1_OPTS[this.em1Idx];
    const em2 = EMITTER2_OPTS[this.em2Idx];
    const res1 = 6 + em1;
    const res2 = 4 + em2;

    if (!this.zone1Cleared && res1 === 0) {
      this.zone1Cleared = true;
      sfx.switchClick();
      this.shakeMicro(0.004, 90);
      burstParticles(this, BARRIER_X, FLOOR_Y - 30, 0x10b981, 18, 24);
      this.barrierBody.enable = false;
      this.tweens.add({
        targets: this.barrierRect,
        alpha: 0,
        scaleY: 0.1,
        duration: 320,
        ease: 'Quad.easeOut'
      });
    }

    if (this.zone1Cleared && !this.zone2Cleared && res2 === 8) {
      this.zone2Cleared = true;
      sfx.switchClick();
      this.shakeMicro(0.005, 110);
      burstParticles(this, ZONE2_CENTER_X, 56, 0x10b981, 20, 24);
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

    this.oscGfx.clear();
    this.drawOscPanel(ZONE1_CENTER_X, 76, 6, em1, 0, this.zone1Cleared);
    this.drawOscPanel(ZONE2_CENTER_X, 76, 4, em2, 8, this.zone2Cleared);

    // Causal cables
    this.drawCausalCable(
      [
        [ZONE1_CENTER_X, 104],
        [ZONE1_CENTER_X, FLOOR_Y + 6],
        [BARRIER_X, FLOOR_Y + 6]
      ],
      this.zone1Cleared
    );
    this.drawCausalCable(
      [
        [ZONE2_CENTER_X, 104],
        [ZONE2_CENTER_X, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y + 6],
        [GATE_X, FLOOR_Y - 2]
      ],
      this.zone2Cleared
    );

    const fmtSigned = (n: number) => (n > 0 ? `+${n} cm` : `${n} cm`);
    const cam = this.cameras.main;

    this.em1Label.setText(`Pulso 1: ${fmtSigned(em1)}`);
    this.em1Label.setWorldPos(EMITTER1_X, FLOOR_Y - 34, cam);
    this.em1Label.setVariant(this.zone1Cleared ? 'ok' : nearEm1 ? 'active' : 'crate');
    this.em1Label.setFocused(nearEm1);
    if (nearEm1) this.drawFocusBracket(EMITTER1_X, FLOOR_Y - 12, 28, 24, 0x38bdf8);

    this.em2Label.setText(`Pulso 2: ${fmtSigned(em2)}`);
    this.em2Label.setWorldPos(EMITTER2_X, FLOOR_Y - 34, cam);
    this.em2Label.setVariant(this.zone2Cleared ? 'ok' : nearEm2 ? 'active' : 'crate');
    this.em2Label.setFocused(nearEm2);
    if (nearEm2) this.drawFocusBracket(EMITTER2_X, FLOOR_Y - 12, 28, 24, 0xfbbf24);

    this.hud.setTechBoard([
      {
        text: `Zona 1: +6 + (${fmtSigned(em1)}) = ${fmtSigned(res1)}${this.zone1Cleared ? ' ✓' : ' (Meta: 0 cm)'}`,
        tone: this.zone1Cleared ? 'ok' : 'warn'
      },
      {
        text: `Zona 2: +4 + (${fmtSigned(em2)}) = ${fmtSigned(res2)}${this.zone2Cleared ? ' ✓' : ' (Meta: +8 cm)'}`,
        tone: this.zone2Cleared ? 'ok' : this.zone1Cleared ? 'accent' : 'dim'
      }
    ]);

    if (!this.roomDone && this.gateOpen && this.player.sprite.x >= 478) {
      this.finishRoom();
    }
  }
}
