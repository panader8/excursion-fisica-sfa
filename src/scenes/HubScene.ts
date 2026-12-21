import Phaser from 'phaser';
import {
  SCENE_KEYS,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  getSceneForRoom,
  type RoomId
} from '../core/config';
import { DynamicLightingSystem, type DynamicLightHandle } from '../core/lighting';
import { overlay } from '../ui/overlay';

interface CloudSpec {
  gfx: Phaser.GameObjects.Graphics;
  speed: number;
}

export class HubScene extends Phaser.Scene {
  private lighting!: DynamicLightingSystem;
  private bus!: Phaser.GameObjects.Image;
  private antennaLight!: DynamicLightHandle;
  private riverGfx!: Phaser.GameObjects.Graphics;
  private clouds: CloudSpec[] = [];

  constructor() {
    super(SCENE_KEYS.HUB);
  }

  public create(): void {
    this.cameras.main.setBackgroundColor('#7eb8da');
    this.clouds = [];
    this.lighting = new DynamicLightingSystem(this);

    try {
      if (window.location.search) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    } catch {
      // Ignore history restrictions.
    }

    const g = this.add.graphics().setDepth(1);
    // BAND 1: Soft desaturated atmospheric Rosario afternoon sky (low contrast, recedes cleanly)
    g.fillStyle(0x7eb8da, 1).fillRect(0, 0, VIRTUAL_WIDTH, 26);
    g.fillStyle(0x9bcce6, 1).fillRect(0, 26, VIRTUAL_WIDTH, 26);
    g.fillStyle(0xbeddeb, 1).fillRect(0, 52, VIRTUAL_WIDTH, 22);
    g.fillStyle(0xe6e4d5, 1).fillRect(0, 74, VIRTUAL_WIDTH, 18);

    // Soft warm sun glow
    g.fillStyle(0xfdf7d4, 1).fillCircle(274, 24, 11);
    g.fillStyle(0xffffff, 0.95).fillCircle(274, 24, 7);
    this.lighting.addLight({
      x: 274,
      y: 24,
      color: 0xfef3c7,
      radius: 52,
      alpha: 0.25,
      flicker: 0.03,
      depth: 3
    });

    // Soft low-contrast clouds (no outlines)
    const cloudDefs = [
      { x: 32, y: 18, w: 30, speed: 4 },
      { x: 132, y: 12, w: 38, speed: 2.8 },
      { x: 222, y: 28, w: 26, speed: 3.6 }
    ];
    for (const c of cloudDefs) {
      const cg = this.add.graphics().setDepth(2);
      cg.fillStyle(0xf5f9fc, 0.9);
      cg.fillRect(0, 4, c.w, 6);
      cg.fillRect(5, 1, c.w - 10, 4);
      cg.setPosition(c.x, c.y);
      this.clouds.push({ gfx: cg, speed: c.speed });
    }

    // BAND 1/2: Desaturated cool Rosario skyline (aerial perspective, no dark outlines)
    g.fillStyle(0x8aa4bd, 1);
    const buildings: Array<[number, number, number, number]> = [
      [0, 68, 24, 24],
      [24, 58, 20, 34],
      [44, 65, 18, 27],
      [62, 54, 22, 38],
      [84, 70, 22, 22],
      [112, 62, 20, 30],
      [132, 56, 24, 36],
      [212, 60, 22, 32],
      [234, 68, 26, 24],
      [260, 58, 26, 34],
      [286, 66, 34, 26]
    ];
    for (const [x, y, w, h] of buildings) {
      g.fillRect(x, y, w, h);
      g.fillStyle(0x9fb6cc, 1).fillRect(x + w - 3, y, 3, h);
      g.fillStyle(0x8aa4bd, 1);
    }

    // Monumento a la Bandera in muted warm limestone
    g.fillStyle(0xdce5ef, 1).fillRect(178, 32, 10, 60);
    g.fillStyle(0xf1f5f9, 1).fillRect(185, 32, 3, 60);
    g.fillStyle(0xc5d3e3, 1).fillRect(176, 29, 14, 4);
    g.fillStyle(0xd1dce8, 1).fillRect(172, 72, 22, 20);
    // Subtle Argentine flag
    g.fillStyle(0x5bb8e6, 1).fillRect(183, 24, 9, 1.5);
    g.fillStyle(0xffffff, 1).fillRect(183, 25.5, 9, 1.5);
    g.fillStyle(0x5bb8e6, 1).fillRect(183, 27, 9, 1.5);
    g.fillStyle(0x64748b, 1).fillRect(182, 22, 1, 8);

    // BAND 2: Calm cerulean Paraná river
    this.riverGfx = this.add.graphics().setDepth(4);

    // BAND 3: Playable/foreground Costanera boardwalk & asphalt road
    const road = this.add.graphics().setDepth(6);
    road.fillStyle(0xcbd5e1, 1).fillRect(0, 105, VIRTUAL_WIDTH, 9);
    road.fillStyle(0x94a3b8, 1).fillRect(0, 114, VIRTUAL_WIDTH, 2);
    // Guardrail posts
    road.fillStyle(0x637891, 1);
    for (let rx = 10; rx < VIRTUAL_WIDTH; rx += 22) {
      road.fillRect(rx, 99, 2, 6);
    }
    road.fillRect(0, 101, VIRTUAL_WIDTH, 1);
    // Muted Costanera park greenery (Band 2)
    road.fillStyle(0x4c8f73, 1);
    road.fillCircle(20, 102, 7);
    road.fillCircle(30, 103, 5);
    road.fillCircle(298, 102, 8);
    road.fillStyle(0x63a688, 1);
    road.fillCircle(19, 100, 4);
    road.fillCircle(297, 100, 5);

    // Road body (clean dark slate band where Hub panel anchors cleanly)
    road.fillStyle(0x37455c, 1).fillRect(0, 116, VIRTUAL_WIDTH, 64);
    road.fillStyle(0xe2e8f0, 0.72);
    for (let x = 6; x < VIRTUAL_WIDTH; x += 22) {
      road.fillRect(x, 126, 12, 2);
    }

    // Bus Stop "K" Sign
    road.fillStyle(0x475569, 1).fillRect(88, 76, 2, 30);
    road.fillStyle(0x0f172a, 1).fillRect(81, 67, 16, 12);
    road.fillStyle(0xf59e0b, 1).fillRect(82, 68, 14, 10);
    road.fillStyle(0x0f172a, 1).fillRect(84, 70, 10, 6);
    road.fillStyle(0xfef08a, 1).fillRect(86, 71, 2, 4);
    road.fillRect(89, 72, 2, 2);
    road.fillRect(91, 71, 2, 1.5);
    road.fillRect(91, 73.5, 2, 1.5);

    // Overhead trolleybus catenary wires & support masts (classic Rosario Línea K detail!)
    const catenary = this.add.graphics().setDepth(9);
    catenary.fillStyle(0x475569, 0.85);
    for (const mx of [48, 286]) {
      catenary.fillRect(mx, 58, 2, 50);
      catenary.fillRect(mx - 6, 62, 14, 1.5);
    }
    catenary.lineStyle(1, 0x334155, 0.8);
    catenary.lineBetween(0, 64, VIRTUAL_WIDTH, 64);
    catenary.lineStyle(1, 0x475569, 0.65);
    catenary.lineBetween(0, 66, VIRTUAL_WIDTH, 66);

    // BAND 4: Hero Línea K Electric Trolleybus (Movi Rosario) + chunky Student with contact shadows
    this.add.ellipse(178, 114, 92, 6, 0x0f172a, 0.35).setDepth(10);
    this.bus = this.add.image(178, 89, 'bus_k').setDepth(12);
    this.antennaLight = this.lighting.addLight({
      x: 146,
      y: 64,
      color: 0xfef08a,
      radius: 16,
      alpha: 0.32,
      flicker: 0.14,
      flickerSpeed: 0.012,
      depth: 14
    });

    this.add.ellipse(106, 110, 14, 4, 0x0f172a, 0.34).setDepth(10);
    this.add.image(106, 99, 'player_idle_0').setDepth(12);

    overlay.mountHub((roomId: RoomId) => {
      this.scene.start(getSceneForRoom(roomId));
    });

    this.events.once('shutdown', () => {
      this.lighting.destroy();
      overlay.clearAll();
    });
  }

  public update(time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const bob = Math.sin(time * 0.011) * 0.45;
    this.bus.y = 89 + bob;
    this.antennaLight.setPosition(146, 64);

    for (const c of this.clouds) {
      c.gfx.x += c.speed * dt;
      if (c.gfx.x > VIRTUAL_WIDTH + 16) c.gfx.x = -46;
    }

    // Calm cerulean Paraná river (Band 2 — never competes with foreground)
    this.riverGfx.clear();
    this.riverGfx.fillStyle(0x4698c4, 1).fillRect(0, 92, VIRTUAL_WIDTH, 13);
    this.riverGfx.fillStyle(0x5eaed6, 1).fillRect(0, 92, VIRTUAL_WIDTH, 4);

    for (let i = 0; i < 14; i++) {
      const rx = ((i * 25 + time * 0.01) % (VIRTUAL_WIDTH - 12)) + 6;
      const ry = 94 + (i % 3) * 3;
      this.riverGfx.fillStyle(0xe8f4fb, 0.55);
      this.riverGfx.fillRect(rx, ry, 8 + (i % 3) * 3, 1);
    }

    this.lighting.update(time);
  }
}
