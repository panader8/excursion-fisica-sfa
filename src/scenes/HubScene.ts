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
  private sparkLight!: DynamicLightHandle;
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
    // BAND 1: Soft atmospheric Rosario afternoon sky (desaturated pastel, no outlines)
    g.fillStyle(0x7eb8da, 1).fillRect(0, 0, VIRTUAL_WIDTH, 26);
    g.fillStyle(0x9bcce6, 1).fillRect(0, 26, VIRTUAL_WIDTH, 26);
    g.fillStyle(0xbeddeb, 1).fillRect(0, 52, VIRTUAL_WIDTH, 24);
    g.fillStyle(0xe6e4d5, 1).fillRect(0, 76, VIRTUAL_WIDTH, 24);

    // Warm sun high on far right
    g.fillStyle(0xfdf7d4, 1).fillCircle(292, 20, 10);
    g.fillStyle(0xffffff, 0.92).fillCircle(292, 20, 6);
    this.lighting.addLight({
      x: 292,
      y: 20,
      color: 0xfef3c7,
      radius: 46,
      alpha: 0.24,
      flicker: 0.03,
      depth: 2
    });

    // Soft drifting clouds
    const cloudDefs = [
      { x: 24, y: 14, w: 28, speed: 3.6 },
      { x: 118, y: 10, w: 36, speed: 2.6 },
      { x: 214, y: 18, w: 26, speed: 3.2 }
    ];
    for (const c of cloudDefs) {
      const cg = this.add.graphics().setDepth(2);
      cg.fillStyle(0xf5f9fc, 0.88);
      cg.fillRect(0, 4, c.w, 5);
      cg.fillRect(5, 1, c.w - 10, 4);
      cg.setPosition(c.x, c.y);
      this.clouds.push({ gfx: cg, speed: c.speed });
    }

    // Subtle distant urban silhouette (Band 1)
    g.fillStyle(0xa7bdd1, 0.65);
    g.fillRect(0, 74, 320, 24);
    g.fillRect(52, 62, 18, 36);
    g.fillRect(148, 66, 16, 32);
    g.fillRect(218, 64, 14, 34);

    // =========================================================================
    // BAND 2: FOUR ICONIC ROSARIO LANDMARKS (clearly visible above/beside bus)
    // =========================================================================
    const lm = this.add.graphics().setDepth(4);

    // 1. LA FAVORITA (Far Left: x = 6..56) — French Beaux-Arts facade + cylindrical drum + majolica dome & lantern
    // Main cream stone building
    lm.fillStyle(0xdcd4c6, 1).fillRect(8, 56, 44, 42);
    lm.fillStyle(0xebe5da, 1).fillRect(22, 54, 18, 44); // curved corner ochava
    // Horizontal classical cornices
    lm.fillStyle(0xc5bba8, 1);
    lm.fillRect(7, 56, 46, 2);
    lm.fillRect(7, 68, 46, 1.5);
    lm.fillRect(7, 81, 46, 2);
    // Rhythmic tall Parisian windows
    lm.fillStyle(0x6d849c, 0.85);
    for (const wx of [11, 17, 39, 45]) {
      lm.fillRect(wx, 60, 3, 6);
      lm.fillRect(wx, 72, 3, 7);
    }
    // Corner arch & glass entrance marquee
    lm.fillStyle(0x889eb5, 0.9).fillRect(27, 61, 8, 7);
    lm.fillStyle(0xb08d57, 1).fillRect(21, 82, 20, 3); // bronze marquee
    // Cylindrical drum + iconic rounded dome + colorful majolica band + lantern spire
    lm.fillStyle(0xe5dfd2, 1).fillRect(24, 44, 14, 10);
    lm.fillStyle(0x6d849c, 0.8).fillRect(27, 46, 2, 5);
    lm.fillRect(31, 46, 2, 5);
    lm.fillRect(35, 46, 2, 5);
    // Rounded dome
    lm.fillStyle(0x6c8094, 1);
    lm.fillRect(25, 39, 12, 5);
    lm.fillRect(27, 36, 8, 4);
    lm.fillRect(29, 34, 4, 3);
    // Colorful majolica ring ("La Favorita" nod)
    lm.fillStyle(0xd97706, 0.9).fillRect(25, 41, 4, 2);
    lm.fillStyle(0x0284c7, 0.9).fillRect(29, 41, 4, 2);
    lm.fillStyle(0xeab308, 0.9).fillRect(33, 41, 4, 2);
    // Slender lantern & finial
    lm.fillStyle(0xebe5da, 1).fillRect(30, 30, 2, 4);
    lm.fillStyle(0x6c8094, 1).fillRect(30.5, 27, 1, 3);

    // 2. EL ROSEDAL — Parque Independencia (Center-Left: x = 60..146)
    // Lush park tree canopy behind pergola
    lm.fillStyle(0x528f73, 1);
    lm.fillCircle(72, 74, 12);
    lm.fillCircle(88, 70, 14);
    lm.fillCircle(106, 72, 12);
    lm.fillCircle(132, 74, 13);
    lm.fillStyle(0x6baa8b, 1);
    lm.fillCircle(70, 71, 7);
    lm.fillCircle(86, 67, 8);
    lm.fillCircle(130, 71, 8);
    // Classical white pergola / colonnade (Ruinas Griegas & Rosedal arches)
    lm.fillStyle(0xeaf0f5, 1);
    lm.fillRect(68, 75, 44, 2); // pergola top beam
    for (let cx = 70; cx <= 108; cx += 9) {
      lm.fillRect(cx, 77, 2, 15);
    }
    // Colorful rose bushes along parterres (pink, coral, yellow, white)
    const roseColors = [0xf472b6, 0xfb7185, 0xfef08a, 0xfda4af, 0xf472b6];
    for (let i = 0; i < 14; i++) {
      lm.fillStyle(0x3f7a5e, 1).fillRect(64 + i * 5, 89, 5, 7);
      lm.fillStyle(roseColors[i % roseColors.length], 1).fillRect(65 + i * 5, 88 + (i % 2), 2, 2);
    }
    // Arched pedestrian bridge over a glimpse of El Laguito
    lm.fillStyle(0x67b3d9, 0.9).fillRect(114, 92, 28, 5);
    lm.fillStyle(0xe5ebf0, 1);
    lm.fillRect(116, 86, 24, 2);
    lm.fillRect(119, 84, 18, 2);
    lm.fillRect(117, 88, 2, 5);
    lm.fillRect(137, 88, 2, 5);

    // 3. MONUMENTO NACIONAL A LA BANDERA (Center-Right: x = 160..216)
    // Stepped civic plaza & propileo colonnade base
    lm.fillStyle(0xd5cec0, 1).fillRect(164, 82, 48, 16);
    lm.fillStyle(0xece7dc, 1).fillRect(168, 74, 40, 10);
    // Propileo vertical columns
    lm.fillStyle(0xbdb4a3, 1);
    for (let px = 171; px <= 203; px += 6) {
      lm.fillRect(px, 76, 2, 8);
    }
    // Iconic 70m travertine prow tower soaring cleanly above the bus
    lm.fillStyle(0xeae4d8, 1).fillRect(181, 28, 13, 52);
    lm.fillStyle(0xffffff, 1).fillRect(190, 28, 4, 52); // sunlit eastern face
    lm.fillStyle(0xc8bfae, 1).fillRect(181, 28, 3, 52); // shaded western bevel
    lm.fillStyle(0xd5cec0, 1).fillRect(178, 25, 19, 4); // tower crown
    // Prow sculpture relief detail
    lm.fillStyle(0xd5cec0, 1).fillRect(174, 62, 7, 16);
    // Argentine flag waving at the summit
    lm.fillStyle(0x64748b, 1).fillRect(187, 15, 1, 10);
    lm.fillStyle(0x38bdf8, 1).fillRect(188, 16, 11, 2);
    lm.fillStyle(0xffffff, 1).fillRect(188, 18, 11, 2);
    lm.fillStyle(0x38bdf8, 1).fillRect(188, 20, 11, 2);

    // 4. PLAZA SANTOS DUMONT — Barrancas de Alberdi (Far Right: x = 224..320)
    // Elevated green river bluff (barranca)
    lm.fillStyle(0x4c8769, 1);
    lm.fillRect(228, 82, 92, 16);
    lm.fillRect(236, 76, 84, 8);
    lm.fillStyle(0x5ea17e, 1).fillRect(236, 76, 84, 3);
    // Tall mature plátanos & eucalyptus trees behind the brick arcades
    lm.fillStyle(0x3f7559, 1);
    lm.fillCircle(244, 52, 14);
    lm.fillCircle(268, 48, 15);
    lm.fillCircle(298, 52, 14);
    lm.fillStyle(0x579474, 1);
    lm.fillCircle(242, 49, 8);
    lm.fillCircle(266, 45, 9);
    lm.fillCircle(296, 49, 8);
    // Iconic EXPOSED-BRICK SEMICIRCULAR ARCADES (arcadas de ladrillo visto!)
    lm.fillStyle(0xb5654d, 1).fillRect(236, 59, 76, 18); // brick wall body
    lm.fillStyle(0xc97b63, 1).fillRect(235, 58, 78, 2); // brick top coping
    // Semicircular open window arches looking through the arcade!
    for (let ax = 240; ax <= 296; ax += 14) {
      // Sky/foliage visible through each arch
      lm.fillStyle(0x9bcce6, 1);
      lm.fillRect(ax + 1, 63, 8, 13);
      lm.fillRect(ax + 2, 61, 6, 3);
      // Warm brick inner arch trim
      lm.fillStyle(0x8c4734, 1);
      lm.fillRect(ax, 63, 1, 13);
      lm.fillRect(ax + 9, 63, 1, 13);
    }
    // Vintage globe streetlamps of Alberdi
    for (const lx of [232, 314]) {
      lm.fillStyle(0x334155, 1).fillRect(lx, 62, 1.5, 16);
      lm.fillStyle(0xfef3c7, 1).fillCircle(lx + 0.5, 61, 2);
    }

    // =========================================================================
    // BAND 3: COSTANERA PROMENADE & AVENUE (Midground strip y = 96..115)
    // =========================================================================
    const street = this.add.graphics().setDepth(6);
    // Narrow clean Costanera avenue in front of the landmarks
    street.fillStyle(0x475569, 1).fillRect(0, 96, VIRTUAL_WIDTH, 13);
    street.fillStyle(0xe2e8f0, 0.55);
    for (let x = 6; x < VIRTUAL_WIDTH; x += 22) {
      street.fillRect(x, 102, 11, 1.5);
    }
    // Sunlit riverside boardwalk / seawall separating avenue from the Paraná river
    street.fillStyle(0xdbe4ef, 1).fillRect(0, 109, VIRTUAL_WIDTH, 5);
    street.fillStyle(0x94a3b8, 1).fillRect(0, 114, VIRTUAL_WIDTH, 4);
    street.fillStyle(0x64748b, 1);
    for (let rx = 8; rx < VIRTUAL_WIDTH; rx += 20) {
      street.fillRect(rx, 105, 1.5, 5);
    }
    street.fillRect(0, 106, VIRTUAL_WIDTH, 1);

    // Overhead trolleybus catenary wires (subtle so landmarks shine through!)
    const catenary = this.add.graphics().setDepth(8);
    catenary.fillStyle(0x475569, 0.7);
    for (const mx of [58, 224]) {
      catenary.fillRect(mx, 67, 1.5, 30);
      catenary.fillRect(mx - 4, 69, 10, 1);
    }
    catenary.lineStyle(1, 0x334155, 0.55);
    catenary.lineBetween(0, 70, VIRTUAL_WIDTH, 70);
    catenary.lineStyle(1, 0x475569, 0.45);
    catenary.lineBetween(0, 72, VIRTUAL_WIDTH, 72);

    // Bus Stop "K" Sign
    street.fillStyle(0x334155, 1).fillRect(86, 82, 1.5, 25);
    street.fillStyle(0x0f172a, 1).fillRect(80, 75, 13, 9);
    street.fillStyle(0x0ea5e9, 1).fillRect(81, 76, 11, 7);
    street.fillStyle(0xfef08a, 1).fillRect(84, 77, 1.5, 5);
    street.fillRect(86, 79, 1.5, 1.5);
    street.fillRect(87.5, 77, 1.5, 1.5);
    street.fillRect(87.5, 80.5, 1.5, 1.5);

    // BAND 4: Línea K Movi Electric Trolleybus (compact 0.76 scale so ALL 4 landmarks remain clearly visible!)
    this.add.ellipse(152, 107, 74, 5, 0x0f172a, 0.34).setDepth(10);
    this.bus = this.add.image(152, 88, 'bus_k').setScale(0.76).setDepth(12);
    this.sparkLight = this.lighting.addLight({
      x: 128,
      y: 70,
      color: 0xfef08a,
      radius: 14,
      alpha: 0.3,
      flicker: 0.14,
      flickerSpeed: 0.012,
      depth: 13
    });

    // Student standing at the Costanera stop beside the Línea K
    this.add.ellipse(98, 107, 12, 3.5, 0x0f172a, 0.34).setDepth(10);
    this.add.image(98, 97, 'player_idle_0').setScale(0.9).setDepth(12);

    // =========================================================================
    // FOREGROUND (In front of camera, y = 118..180): EL RÍO PARANÁ!
    // =========================================================================
    this.riverGfx = this.add.graphics().setDepth(14);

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
    const bob = Math.sin(time * 0.011) * 0.4;
    this.bus.y = 88 + bob;
    this.sparkLight.setPosition(128, 70);

    for (const c of this.clouds) {
      c.gfx.x += c.speed * dt;
      if (c.gfx.x > VIRTUAL_WIDTH + 16) c.gfx.x = -46;
    }

    // Foreground Río Paraná passing right in front of the camera (geographically true to Rosario!)
    this.riverGfx.clear();
    this.riverGfx.fillStyle(0x2c82b5, 1).fillRect(0, 118, VIRTUAL_WIDTH, 16);
    this.riverGfx.fillStyle(0x1f6999, 1).fillRect(0, 134, VIRTUAL_WIDTH, 22);
    this.riverGfx.fillStyle(0x164e75, 1).fillRect(0, 156, VIRTUAL_WIDTH, 24);
    // Crisp shoreline foam along seawall
    this.riverGfx.fillStyle(0xdbeefe, 0.72).fillRect(0, 118, VIRTUAL_WIDTH, 2);

    // Subtle shimmering reflections of Monumento, La Favorita, Santos Dumont & Línea K
    const refl = [
      { x: 30, w: 18, color: 0xebe5da },
      { x: 152, w: 32, color: 0x38bdf8 },
      { x: 188, w: 16, color: 0xf8fafc },
      { x: 274, w: 26, color: 0xc97b63 }
    ];
    for (const r of refl) {
      for (let row = 0; row < 3; row++) {
        const shift = Math.sin(time * 0.004 + row * 1.5 + r.x * 0.05) * 3;
        this.riverGfx.fillStyle(r.color, 0.24 - row * 0.05);
        this.riverGfx.fillRect(r.x - r.w / 2 + shift, 122 + row * 5, r.w - row * 3, 1.5);
      }
    }

    // Animated sunlit water ripples across the foreground river
    for (let i = 0; i < 18; i++) {
      const rx = ((i * 23 + time * 0.014) % (VIRTUAL_WIDTH - 14)) + 7;
      const ry = 123 + (i % 6) * 8;
      const w = 9 + (i % 3) * 5;
      this.riverGfx.fillStyle(i % 4 === 0 ? 0xfef3c7 : 0xdbeefe, 0.45);
      this.riverGfx.fillRect(rx, ry, w, 1);
    }

    this.lighting.update(time);
  }
}
