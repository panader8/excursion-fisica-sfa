import Phaser from 'phaser';
import { PHYSICS, SCENE_KEYS, VIRTUAL_HEIGHT } from '../core/config';
import { sfx } from '../core/audio';
import { burstParticles, type DynamicLightHandle } from '../core/lighting';
import { overlay, type WorldLabelHandle } from '../ui/overlay';
import { BaseRoomScene } from './BaseRoomScene';

const WORLD_WIDTH = 540;
const LEFT_FLOOR_Y = 144;
const EXIT_LEDGE_Y = 98; // High exit ledge on right -> requires bouncing off the right antinode!
const STRING_LEFT = 128;
const STRING_RIGHT = 388;
const STRING_Y = 140;
const BEAM_X = (STRING_LEFT + STRING_RIGHT) / 2; // 258 (exact midpoint 1/2 of string!)
const BEAM_BOTTOM_Y = 104; // Low hazard beam hanging right over string midpoint!
const EXIT_LEDGE_LEFT = 412;
const GATE_X = 486;
const DIAL_X = 78;

const MODES = [1, 2, 3]; // 1 Hz (1 panza -> antinode at 1/2 hits beam!), 2 Hz (2 panzas -> NODE at 1/2 safe, antinode at 3/4 launches to exit!), 3 Hz (3 panzas -> antinode at 1/2 hits beam!)

export class Room24StandingWaveScene extends BaseRoomScene {
  private modeIdx = 0; // Starts at f = 1 Hz (1 panza)
  private oscTime = 0;
  private bounceCooldown = 0;
  private gateOpen = false;

  private stringGfx!: Phaser.GameObjects.Graphics;
  private dialLabel!: WorldLabelHandle;
  private gateDoor!: Phaser.GameObjects.Image;
  private gateBody!: Phaser.Physics.Arcade.StaticBody;
  private gateLight!: DynamicLightHandle;

  constructor() {
    super(SCENE_KEYS.ROOM_2_4);
  }

  public create(): void {
    this.modeIdx = 0;
    this.oscTime = 0;
    this.bounceCooldown = 0;
    this.gateOpen = false;

    this.initRoomBase({
      roomId: '2.4',
      worldWidth: WORLD_WIDTH,
      gravityY: PHYSICS.EARTH_GRAVITY,
      bgColor: '#1b223c',
      player: { x: 26, y: LEFT_FLOOR_Y - 12 }
    });

    this.drawAcousticLabBackground();

    // BAND 3: Left starting floor, taut standing-wave string collider over pit, and high right exit terrace
    this.addSolidPlatform(0, LEFT_FLOOR_Y, STRING_LEFT, VIRTUAL_HEIGHT - LEFT_FLOOR_Y, 0x3b445e, 0x8f9bb8, 0xe2e8f0, false);
    this.addSolidPlatform(EXIT_LEDGE_LEFT, EXIT_LEDGE_Y, WORLD_WIDTH - EXIT_LEDGE_LEFT, VIRTUAL_HEIGHT - EXIT_LEDGE_Y, 0x3b445e, 0x8f9bb8, 0xf8fafc, false);

    // Walkable standing-wave string collider spanning the pit (nodes = calm ground, antinodes = high trampoline!)
    const stringCol = this.add.rectangle((STRING_LEFT + STRING_RIGHT) / 2, STRING_Y + 4, STRING_RIGHT - STRING_LEFT, 8, 0x000000, 0).setDepth(13);
    this.physics.add.existing(stringCol, true);
    const sBody = stringCol.body as Phaser.Physics.Arcade.StaticBody;
    sBody.checkCollision.down = false;
    sBody.checkCollision.left = false;
    sBody.checkCollision.right = false;
    sBody.checkCollision.up = true;
    this.physics.add.collider(this.player.sprite, stringCol);

    // Fixed anchor posts at both ends of the string
    const posts = this.add.graphics().setDepth(12);
    for (const px of [STRING_LEFT, STRING_RIGHT]) {
      posts.fillStyle(0x0f172a, 1).fillRect(px - 4, STRING_Y - 14, 8, VIRTUAL_HEIGHT - (STRING_Y - 14));
      posts.fillStyle(0x64748b, 1).fillRect(px - 2, STRING_Y - 12, 4, VIRTUAL_HEIGHT - (STRING_Y - 12));
    }

    // Low ceiling hazard beam hanging directly over string midpoint (x = 258, 1/2 of string!)
    // If an ANTINODE is under the beam (1 Hz or 3 Hz), bouncing hits the red hazard beam!
    // If a NODE is under the beam (2 Hz), the student walks calmly underneath with zero bounce!
    const beam = this.add.graphics().setDepth(15);
    beam.fillStyle(0x0f172a, 1).fillRect(BEAM_X - 24, 0, 48, BEAM_BOTTOM_Y);
    beam.fillStyle(0x334155, 1).fillRect(BEAM_X - 22, 0, 44, BEAM_BOTTOM_Y - 8);
    // Hazard yellow/red caution stripe along bottom of low beam
    beam.fillStyle(0xef4444, 1).fillRect(BEAM_X - 22, BEAM_BOTTOM_Y - 8, 44, 6);
    beam.fillStyle(0xfacc15, 1);
    for (let sx = BEAM_X - 20; sx < BEAM_X + 18; sx += 10) {
      beam.fillRect(sx, BEAM_BOTTOM_Y - 8, 5, 6);
    }

    // Frequency dial console on left
    const dial = this.add.graphics().setDepth(12);
    dial.fillStyle(0x0f172a, 1).fillRect(DIAL_X - 13, LEFT_FLOOR_Y - 22, 26, 22);
    dial.fillStyle(0x334155, 1).fillRect(DIAL_X - 11, LEFT_FLOOR_Y - 20, 22, 18);
    dial.fillStyle(0x38bdf8, 1).fillRect(DIAL_X - 8, LEFT_FLOOR_Y - 14, 16, 7);
    dial.fillStyle(0xe0f2fe, 0.85).fillRect(DIAL_X - 6, LEFT_FLOOR_Y - 12, 5, 2);

    this.dialLabel = overlay.createWorldLabel('f = 1 Hz', DIAL_X, LEFT_FLOOR_Y - 34, 'crate');
    this.dialLabel.setOnClick(() => this.cycleMode());
    this.add
      .rectangle(DIAL_X, LEFT_FLOOR_Y - 14, 44, 34, 0x000000, 0)
      .setDepth(28)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleMode());

    this.stringGfx = this.add.graphics().setDepth(16);

    // Framed Exit Gate on high right terrace (opens automatically once player bounces up onto terrace!)
    this.add.image(GATE_X, EXIT_LEDGE_Y - 27, 'exit_gate_frame').setDepth(15);
    this.gateDoor = this.add.image(GATE_X, EXIT_LEDGE_Y - 21, 'exit_gate_door').setDepth(14);
    this.physics.add.existing(this.gateDoor, true);
    this.gateBody = this.gateDoor.body as Phaser.Physics.Arcade.StaticBody;
    this.physics.add.collider(this.player.sprite, this.gateDoor);
    this.gateLight = this.lighting.addLight({
      x: GATE_X,
      y: EXIT_LEDGE_Y - 49,
      color: 0xef4444,
      radius: 26,
      alpha: 0.34
    });
    this.addAnchoredLabel('SALIDA', 514, EXIT_LEDGE_Y - 24, 'dim');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart());
  }

  private drawAcousticLabBackground(): void {
    const bg = this.add.graphics().setDepth(0).setScrollFactor(0.25);
    bg.fillStyle(0x181f38, 1).fillRect(-40, 0, WORLD_WIDTH + 120, VIRTUAL_HEIGHT);
    for (let px = 16; px < WORLD_WIDTH + 60; px += 52) {
      bg.fillStyle(0x232d52, 0.85).fillRect(px, 24, 42, 92);
      bg.lineStyle(1, 0x344478, 0.6).strokeRect(px, 24, 42, 92);
    }
  }

  private cycleMode(): void {
    if (this.roomDone) return;
    this.modeIdx = (this.modeIdx + 1) % MODES.length;
    sfx.switchClick();
    burstParticles(this, DIAL_X, LEFT_FLOOR_Y - 14, 0x38bdf8, 8, 16);
  }

  public update(time: number, delta: number): void {
    if (!this.handleCommonUpdate(time, delta)) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.focusGfx.clear();
    if (this.bounceCooldown > 0) this.bounceCooldown -= dt;

    const px = this.player.sprite.x;
    const py = this.player.sprite.y;
    const nearDial = Math.abs(px - DIAL_X) < 30 && Math.abs(py - LEFT_FLOOR_Y) < 28;
    if (this.player.input.consumeUsePressed() && nearDial) {
      this.cycleMode();
    }

    const modeN = MODES[this.modeIdx]; // 1, 2 or 3 panzas
    const span = STRING_RIGHT - STRING_LEFT;
    const pBody = this.player.sprite.body as Phaser.Physics.Arcade.Body;

    // --- PLAYABLE STANDING WAVE PHYSICS: Nodes = calm walkable ground, Antinodes = high trampoline! ---
    if (
      px > STRING_LEFT + 6 &&
      px < STRING_RIGHT - 6 &&
      pBody.blocked.down &&
      Math.abs(py + 8 - STRING_Y) < 12 &&
      this.bounceCooldown <= 0
    ) {
      const u = (px - STRING_LEFT) / span;
      const localVibration = Math.abs(Math.sin(modeN * Math.PI * u));
      // Near an antinode (vibration > 0.58) -> launches player like a trampoline!
      // Near a node (vibration <= 0.58) -> completely calm, walkable ground!
      if (localVibration > 0.58) {
        this.bounceCooldown = 0.28;
        const launchVy = -(175 + localVibration * 92); // up to -267 at peak antinode -> easily reaches EXIT_LEDGE_Y!
        pBody.setVelocityY(launchVy);
        sfx.jump();
        burstParticles(this, px, STRING_Y - 2, 0x38bdf8, 10, 20);
      }
    }

    // Hazard check: hitting the low ceiling beam resets player cleanly to start of room!
    if (Math.abs(px - BEAM_X) < 24 && py - 8 < BEAM_BOTTOM_Y) {
      sfx.overload();
      this.shakeMicro(0.007, 150);
      burstParticles(this, px, BEAM_BOTTOM_Y, 0xef4444, 16, 24);
      this.player.sprite.setPosition(30, LEFT_FLOOR_Y - 14);
      pBody.setVelocity(0, 0);
    }

    // Pit rescue
    if (py > VIRTUAL_HEIGHT - 8) {
      sfx.drop();
      this.player.sprite.setPosition(30, LEFT_FLOOR_Y - 14);
      pBody.setVelocity(0, 0);
    }

    // Draw live standing wave string + envelope + orange Nodes!
    this.oscTime += dt;
    const maxAmpPx = 15;
    const cosT = Math.cos(this.oscTime * modeN * 4.2);

    this.stringGfx.clear();
    // Envelope curves
    for (const sign of [-1, 1]) {
      this.stringGfx.lineStyle(1.2, modeN === 2 ? 0x34d399 : 0x38bdf8, 0.35);
      this.stringGfx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const u = i / 64;
        const x = STRING_LEFT + u * span;
        const y = STRING_Y - sign * Math.sin(modeN * Math.PI * u) * maxAmpPx;
        if (i === 0) this.stringGfx.moveTo(x, y);
        else this.stringGfx.lineTo(x, y);
      }
      this.stringGfx.strokePath();
    }

    // Vibrating main string
    this.stringGfx.lineStyle(3, modeN === 2 ? 0x6ee7b7 : 0xfef08a, 1);
    this.stringGfx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const u = i / 64;
      const x = STRING_LEFT + u * span;
      const y = STRING_Y - Math.sin(modeN * Math.PI * u) * maxAmpPx * cosT;
      if (i === 0) this.stringGfx.moveTo(x, y);
      else this.stringGfx.lineTo(x, y);
    }
    this.stringGfx.strokePath();

    // Crisp orange NODES (completely stationary safe spots!)
    for (let k = 0; k <= modeN; k++) {
      const nx = STRING_LEFT + (k / modeN) * span;
      this.stringGfx.fillStyle(0x0f172a, 1).fillCircle(nx, STRING_Y, 5);
      this.stringGfx.fillStyle(0xf97316, 1).fillCircle(nx, STRING_Y, 3.2);
    }

    // Open Exit Gate once player successfully bounces onto elevated right terrace!
    const onExitTerrace = px >= EXIT_LEDGE_LEFT + 6 && py <= EXIT_LEDGE_Y + 4;
    if (!this.gateOpen && onExitTerrace) {
      this.gateOpen = true;
      sfx.switchClick();
      burstParticles(this, GATE_X, EXIT_LEDGE_Y - 24, 0x10b981, 18, 22);
      this.tweens.add({
        targets: this.gateDoor,
        scaleY: 0.12,
        y: EXIT_LEDGE_Y - 40,
        duration: 360,
        ease: 'Quad.easeOut'
      });
      this.gateBody.enable = false;
      this.gateLight.setColor(0x10b981);
    }

    const cam = this.cameras.main;
    this.dialLabel.setText(`f = ${modeN} Hz`);
    this.dialLabel.setWorldPos(DIAL_X, LEFT_FLOOR_Y - 34, cam);
    this.dialLabel.setVariant(nearDial ? 'active' : 'crate');
    this.dialLabel.setFocused(nearDial);
    if (nearDial) this.drawFocusBracket(DIAL_X, LEFT_FLOOR_Y - 12, 28, 24, 0x38bdf8);

    this.hud.setTechBoard([
      { text: `f = ${modeN} Hz`, tone: 'accent' },
      { text: `Antinodos (trampolín): ${modeN}`, tone: 'vector' },
      { text: `Nodos (quietos): ${modeN + 1}`, tone: modeN === 2 ? 'ok' : 'accent' },
      { text: 'Naranja = Nodo quieto', tone: 'dim' }
    ]);

    if (!this.roomDone && this.gateOpen && px >= 496) {
      this.finishRoom();
    }
  }
}
