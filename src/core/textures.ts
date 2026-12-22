import Phaser from 'phaser';

function createPixelCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  tex.refresh();
}

/**
 * Chunky, expressive 20x23 student silhouette (~12.8% of 180px height!)
 * Band 4 Value Rules: 1px crisp dark structural outline + high-contrast warm backpack + cobalt jacket + glowing visor.
 */
function drawStudentSprite(
  ctx: CanvasRenderingContext2D,
  legStep: number,
  bobY: number,
  carrying: boolean,
  visorHex = '#38bdf8',
  lunarHelmet = false
): void {
  ctx.clearRect(0, 0, 20, 23);

  const b = bobY;

  // 1px dark structural outline silhouette pass
  ctx.fillStyle = '#0f172a';
  // Backpack outline
  ctx.fillRect(1, 9 + b, 6, 8);
  // Hair tuft & head outline (or space helmet dome outline on Moon)
  if (lunarHelmet) {
    ctx.fillRect(4, Math.max(0, b), 12, 10);
    ctx.fillRect(3, 2 + b, 14, 7);
  } else {
    ctx.fillRect(5, 1 + b, 9, 3);
    ctx.fillRect(12, 1 + b, 3, 3);
    ctx.fillRect(4, 3 + b, 4, 5);
    ctx.fillRect(5, 3 + b, 10, 7);
  }
  // Torso outline
  ctx.fillRect(5, 9 + b, 10, 8);
  // Legs outline
  const lY = 16 + Math.max(0, legStep);
  const rY = 16 + Math.max(0, -legStep);
  ctx.fillRect(5, lY, 4, 23 - lY);
  ctx.fillRect(11, rY, 4, 23 - rY);

  // Warm amber excursion backpack (advances visually — warm Band 4 accent!)
  ctx.fillStyle = '#d97706';
  ctx.fillRect(2, 10 + b, 4, 6);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(2, 10 + b, 3, 3);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(3, 10 + b, 1, 2);

  // Legs & crisp white sneakers
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(6, lY, 2, Math.max(1, 21 - lY));
  ctx.fillRect(12, rY, 2, Math.max(1, 21 - rY));
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(6, 21, 3, 1);
  ctx.fillRect(12, 21, 3, 1);

  // Cobalt school excursion jacket with crisp white stripe
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(6, 10 + b, 8, 6);
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(6, 10 + b, 4, 5);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(7, 11 + b, 6, 1);

  // Arms (clearly extended forward when carrying a crate)
  if (carrying) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(14, 9 + b, 6, 4);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(14, 10 + b, 4, 2);
    ctx.fillStyle = lunarHelmet ? '#e2e8f0' : '#f2cba0';
    ctx.fillRect(17, 10 + b, 2, 2);
  } else {
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(13, 12 + b, 2, 3);
  }

  // Minimalist warm face (visible both on Earth and inside clear lunar bubble helmet!)
  ctx.fillStyle = '#f2cba0';
  ctx.fillRect(8, 5 + b, 6, 4);
  ctx.fillStyle = '#d9aa7a';
  ctx.fillRect(8, 8 + b, 5, 1);
  ctx.fillRect(7, 6 + b, 1, 2);

  // Expressive chestnut pixel hair (crown + front bang tuft + back sweep)
  ctx.fillStyle = '#5c371e';
  ctx.fillRect(6, 2 + b, 7, 3);
  ctx.fillRect(11, 2 + b, 3, 2);
  ctx.fillRect(5, 4 + b, 3, 4);
  ctx.fillStyle = '#94613b';
  ctx.fillRect(7, 2 + b, 4, 1);
  ctx.fillRect(6, 3 + b, 2, 1);
  ctx.fillStyle = '#3d2312';
  ctx.fillRect(5, 6 + b, 2, 2);

  // Sleek glowing scientific visor / goggles
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(6, 5 + b, 3, 1);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(9, 4 + b, 6, 4);
  ctx.fillStyle = visorHex;
  ctx.fillRect(10, 5 + b, 4, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(12, 5 + b, 2, 1);

  // Transparent astronaut bubble helmet ONLY on the Moon!
  if (lunarHelmet) {
    const topY = Math.max(0, 1 + b);
    // Soft translucent glass dome tint over hair & face
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.fillRect(5, topY, 10, 8);
    ctx.fillRect(4, 2 + b, 12, 6);
    // Crisp light-cyan glass rim around dome
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(5, topY, 10, 1);
    ctx.fillRect(4, 2 + b, 1, 6);
    ctx.fillRect(15, 2 + b, 1, 6);
    // Bright white curved glass specular highlight
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, topY + 1, 3, 1);
    ctx.fillRect(5, topY + 2, 1, 2);
    // Metallic space-suit collar seal ring
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(5, 9 + b, 10, 2);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(6, 9 + b, 8, 1);
  }
}

export function generateProceduralTextures(scene: Phaser.Scene): void {
  // Earth frames (20x23 — expressive hair + cyan science goggles)
  createPixelCanvas(scene, 'player_idle_0', 20, 23, (c) => drawStudentSprite(c, 0, 0, false, '#38bdf8', false));
  createPixelCanvas(scene, 'player_idle_1', 20, 23, (c) => drawStudentSprite(c, 0, 1, false, '#38bdf8', false));
  createPixelCanvas(scene, 'player_walk_0', 20, 23, (c) => drawStudentSprite(c, 2, 0, false, '#38bdf8', false));
  createPixelCanvas(scene, 'player_walk_1', 20, 23, (c) => drawStudentSprite(c, -2, 1, false, '#38bdf8', false));
  createPixelCanvas(scene, 'player_jump', 20, 23, (c) => drawStudentSprite(c, 2, -1, false, '#38bdf8', false));
  createPixelCanvas(scene, 'player_carry_0', 20, 23, (c) => drawStudentSprite(c, 0, 0, true, '#38bdf8', false));
  createPixelCanvas(scene, 'player_carry_1', 20, 23, (c) => drawStudentSprite(c, 2, 1, true, '#38bdf8', false));

  // Moon frames (20x23 — clear astronaut bubble helmet over hair + gold lunar visor!)
  createPixelCanvas(scene, 'player_moon_idle_0', 20, 23, (c) => drawStudentSprite(c, 0, 0, false, '#fbbf24', true));
  createPixelCanvas(scene, 'player_moon_idle_1', 20, 23, (c) => drawStudentSprite(c, 0, 1, false, '#fbbf24', true));
  createPixelCanvas(scene, 'player_moon_walk_0', 20, 23, (c) => drawStudentSprite(c, 2, 0, false, '#fbbf24', true));
  createPixelCanvas(scene, 'player_moon_walk_1', 20, 23, (c) => drawStudentSprite(c, -2, 1, false, '#fbbf24', true));
  createPixelCanvas(scene, 'player_moon_jump', 20, 23, (c) => drawStudentSprite(c, 2, -1, false, '#fbbf24', true));
  createPixelCanvas(scene, 'player_moon_carry_0', 20, 23, (c) => drawStudentSprite(c, 0, 0, true, '#fbbf24', true));
  createPixelCanvas(scene, 'player_moon_carry_1', 20, 23, (c) => drawStudentSprite(c, 2, 1, true, '#fbbf24', true));

  // STRICTLY NEUTRAL IDENTICAL CRATE (24x24 — ~13.3% of 180px height!)
  // Band 4 Value Separation: bright ivory-slate scientific casing + crisp 1px #0f172a outline.
  // 100% identical across all density and mass crates — zero material clues!
  createPixelCanvas(scene, 'neutral_crate', 24, 24, (ctx) => {
    // 1px dark structural outline
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 24, 24);
    // Bright outer rim
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(1, 1, 22, 22);
    // Inner face
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(2, 2, 20, 20);
    // Top-left sunlit bevel & bottom-right shadow bevel
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(2, 2, 19, 1);
    ctx.fillRect(2, 2, 1, 19);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(2, 21, 20, 1);
    ctx.fillRect(21, 2, 1, 20);
    // Recessed neutral lab panel
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(4, 4, 16, 16);
    ctx.fillStyle = '#dbe4f0';
    ctx.fillRect(5, 5, 14, 14);
    // Central instrument calibration stripe
    ctx.fillStyle = '#334155';
    ctx.fillRect(4, 10, 16, 4);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(7, 11, 10, 2);
    // Four symmetrical rivets
    ctx.fillStyle = '#475569';
    ctx.fillRect(4, 4, 2, 2);
    ctx.fillRect(18, 4, 2, 2);
    ctx.fillRect(4, 18, 2, 2);
    ctx.fillRect(18, 18, 2, 2);
  });

  // STRICTLY NEUTRAL IDENTICAL FORCE CAPSULE (26x16)
  // High-contrast Band 4 ivory-slate module + 1px dark outline + amber coupler tip.
  createPixelCanvas(scene, 'neutral_capsule', 26, 16, (ctx) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(1, 0, 22, 16);
    ctx.fillRect(0, 1, 24, 14);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(2, 1, 20, 14);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(3, 3, 18, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 2, 17, 1);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(3, 13, 18, 1);
    // Neutral central coupler band
    ctx.fillStyle = '#334155';
    ctx.fillRect(8, 4, 8, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(10, 6, 4, 4);
    // Right-pointing directional coupler nozzle
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(22, 3, 4, 10);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(22, 4, 3, 8);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(23, 5, 2, 6);
  });

  // Dock retrieval winch (20x26)
  createPixelCanvas(scene, 'dock_winch', 20, 26, (ctx) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(3, 3, 5, 23);
    ctx.fillRect(3, 3, 13, 5);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(4, 4, 3, 22);
    ctx.fillRect(4, 4, 11, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(5, 5, 9, 1);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(1, 11, 9, 8);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(2, 12, 7, 6);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(3, 13, 3, 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(14, 7, 1, 7);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(13, 14, 3, 2);
    ctx.fillRect(15, 16, 2, 2);
  });

  // Industrial Exit Gate Archway Frame (24x54) — proper housing so door slides into header!
  createPixelCanvas(scene, 'exit_gate_frame', 24, 54, (ctx) => {
    // Top shutter housing box
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 24, 12);
    ctx.fillStyle = '#475569';
    ctx.fillRect(1, 1, 22, 10);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(2, 1, 20, 2);
    // Yellow/dark industrial safety hazard chevrons on header
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(2, 8, 4, 2);
    ctx.fillRect(10, 8, 4, 2);
    ctx.fillRect(18, 8, 4, 2);
    // Side vertical steel guide rails
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(1, 12, 4, 42);
    ctx.fillRect(19, 12, 4, 42);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(2, 12, 2, 41);
    ctx.fillRect(20, 12, 2, 41);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(2, 12, 1, 41);
    // Foot base plates
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 51, 6, 3);
    ctx.fillRect(18, 51, 6, 3);
  });

  // Ribbed Rolling Shutter Door (14x42) — sits cleanly inside exit_gate_frame!
  createPixelCanvas(scene, 'exit_gate_door', 14, 42, (ctx) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 14, 42);
    ctx.fillStyle = '#334155';
    ctx.fillRect(1, 1, 12, 40);
    // Horizontal corrugated shutter slats
    for (let y = 3; y < 40; y += 5) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(2, y, 10, 2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(2, y + 2, 10, 1);
    }
    // Center lock plate
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(5, 19, 4, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(6, 20, 2, 3);
  });

  // Mechanical Pressure Plate Switch (44x10) — off & pressed states
  const drawSwitch = (ctx: CanvasRenderingContext2D, active: boolean) => {
    // Steel base housing with bolts
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 5, 44, 5);
    ctx.fillStyle = '#475569';
    ctx.fillRect(1, 6, 42, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(2, 6, 2, 2);
    ctx.fillRect(40, 6, 2, 2);
    // Dual visible compression springs when unpressed
    if (!active) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(9, 4, 2, 2);
      ctx.fillRect(33, 4, 2, 2);
    }
    // Plunger pad
    const py = active ? 3 : 0;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4, py, 36, 5);
    ctx.fillStyle = active ? '#10b981' : '#ef4444';
    ctx.fillRect(5, py + 1, 34, 3);
    ctx.fillStyle = active ? '#a7f3d0' : '#fca5a5';
    ctx.fillRect(6, py + 1, 32, 1);
  };
  createPixelCanvas(scene, 'switch_off', 44, 10, (c) => drawSwitch(c, false));
  createPixelCanvas(scene, 'switch_on', 44, 10, (c) => drawSwitch(c, true));

  // Industrial Electric Winch Motor (38x30) — Room 1.2 Left Motor (← 200 N)
  createPixelCanvas(scene, 'winch_motor', 38, 30, (ctx) => {
    // Heavy bolted base plate
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(1, 24, 34, 6);
    ctx.fillStyle = '#475569';
    ctx.fillRect(2, 25, 32, 4);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(4, 26, 2, 2);
    ctx.fillRect(30, 26, 2, 2);
    // Ribbed motor body with cooling fins
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(2, 5, 24, 20);
    ctx.fillStyle = '#334155';
    ctx.fillRect(3, 6, 22, 18);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(4, 6, 20, 2);
    for (let y = 9; y <= 21; y += 3) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(5, y, 16, 1);
      ctx.fillStyle = '#475569';
      ctx.fillRect(5, y + 1, 16, 1);
    }
    // Top red power/tension indicator module
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(7, 1, 14, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(8, 2, 12, 3);
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(9, 2, 5, 1);
    // Cable drum & pulley wheel on right side
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(25, 8, 12, 16);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(26, 9, 10, 14);
    ctx.fillStyle = '#475569';
    ctx.fillRect(28, 11, 6, 10);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(30, 14, 2, 4); // axle hub
  });

  // Wheeled Rail Carriage (52x18) — Room 1.2 Moving Platform
  createPixelCanvas(scene, 'rail_carriage', 52, 18, (ctx) => {
    // Non-slip cyan rideable top deck
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 52, 6);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(1, 1, 50, 4);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(2, 1, 48, 1);
    // Steel trolley chassis with rivets
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(3, 5, 46, 9);
    ctx.fillStyle = '#475569';
    ctx.fillRect(4, 6, 44, 7);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(5, 7, 42, 1);
    ctx.fillStyle = '#cbd5e1';
    for (const rx of [7, 25, 43]) {
      ctx.fillRect(rx, 9, 2, 2);
    }
    // Two flanged rail wheels sitting on track
    for (const wx of [12, 40]) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 4, 12, 8, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(wx - 3, 13, 6, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(wx - 1, 14, 2, 2);
    }
  });

  // Force Impact Sensor Bumper (18x34) — Room 1.2 Phase 2 Target (100 N →)
  const drawForceSensor = (ctx: CanvasRenderingContext2D, state: 'idle' | 'ok' | 'warn') => {
    // Rubberized spring-loaded bumper pad on left side facing carriage
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 7, 5, 20);
    ctx.fillStyle = state === 'ok' ? '#10b981' : state === 'warn' ? '#ef4444' : '#f59e0b';
    ctx.fillRect(1, 8, 3, 18);
    // Spring shafts
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(5, 11, 2, 2);
    ctx.fillRect(5, 21, 2, 2);
    // Steel sensor housing
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(6, 2, 12, 30);
    ctx.fillStyle = '#334155';
    ctx.fillRect(7, 3, 10, 28);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(8, 3, 8, 2);
    // LED status meter window
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(9, 8, 6, 18);
    const ledCol = state === 'ok' ? '#34d399' : state === 'warn' ? '#fb7185' : '#475569';
    ctx.fillStyle = ledCol;
    ctx.fillRect(10, 10, 4, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 11, 2, 3);
  };
  createPixelCanvas(scene, 'sensor_idle', 18, 34, (c) => drawForceSensor(c, 'idle'));
  createPixelCanvas(scene, 'sensor_ok', 18, 34, (c) => drawForceSensor(c, 'ok'));
  createPixelCanvas(scene, 'sensor_warn', 18, 34, (c) => drawForceSensor(c, 'warn'));

  // Modern Rosario Línea K Electric Trolleybus — Movi Rosario (UNR/Inventu reconverted low-floor fleet, 108x52)
  // Signature celeste Movi livery + continuous dark panoramic glass + roof A/C pod + dual angled trolley poles (lanzas)
  createPixelCanvas(scene, 'bus_k', 108, 52, (ctx) => {
    // 1. Dual angled trolleybus poles ("lanzas") extending up-left from roof base to catenary wires (y=0..18)
    // Back pole
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(56, 17);
    ctx.lineTo(18, 2);
    ctx.stroke();
    // Front pole (brighter highlight)
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 17);
    ctx.lineTo(26, 2);
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(64, 17);
    ctx.lineTo(26, 2);
    ctx.stroke();
    // Contact shoes touching catenary wires
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(16, 0, 4, 3);
    ctx.fillRect(24, 0, 4, 3);

    // 2. Roof trolley base + modern low-floor A/C pod + science antenna
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(44, 14, 36, 6);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(45, 15, 34, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(46, 15, 32, 1);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(48, 17, 10, 2); // A/C vent
    // Trolley retriever box at rear
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(12, 17, 10, 3);

    // 3. Main modern low-floor chassis outline (1px #0f172a)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(6, 19, 98, 26);
    ctx.fillRect(102, 21, 3, 23); // sleek sloped front nose

    // 4. Institutional Movi Rosario CELESTE livery + crisp white upper roof band
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(7, 20, 95, 3); // white roof trim
    // Main Movi celeste body
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(7, 23, 96, 18);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(8, 33, 94, 4); // bright mid-body sheen
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(7, 38, 96, 3); // lower celeste shade
    // White diagonal Movi wave stripe accent along side
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(10, 34, 34, 2);
    ctx.fillRect(44, 33, 18, 2);
    // Dark charcoal lower bumper & skirt
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(7, 41, 97, 3);

    // 5. Continuous modern dark panoramic window band (characteristic of modern Movi fleet)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(9, 23, 93, 10);
    // Individual tinted glass panes with crisp sky reflections
    const panes = [11, 25, 39, 64, 78];
    for (const px of panes) {
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(px, 24, 12, 8);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(px + 1, 25, 10, 5);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(px + 1, 25, 3, 2);
    }

    // Middle & front low-floor wide double doors (glass down to floor!)
    for (const dx of [53, 91]) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(dx, 24, 9, 19);
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(dx + 1, 25, 3, 16);
      ctx.fillRect(dx + 5, 25, 3, 16);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(dx + 1, 25, 2, 7);
      ctx.fillRect(dx + 5, 25, 2, 7);
    }

    // 6. Front panoramic windshield + bright amber LED "K" destination display
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(99, 22, 5, 12);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(100, 24, 3, 8);
    // LED route box above windshield + pixel "K" on side display
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(93, 20, 9, 4);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(95, 21, 1, 2);
    ctx.fillRect(96, 21, 2, 1);
    ctx.fillRect(97, 22, 1, 1);
    ctx.fillRect(99, 21, 2, 2); // amber LED glow

    // Side "K" badge on celeste panel (unmistakable!)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(67, 34, 7, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(68, 35, 1, 4);
    ctx.fillRect(69, 36, 1, 2);
    ctx.fillRect(70, 35, 1, 1);
    ctx.fillRect(70, 38, 1, 1);
    ctx.fillRect(71, 35, 1, 1);
    ctx.fillRect(71, 38, 1, 1);

    // 7. Headlight, taillight & rear bumper
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(102, 37, 3, 3);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(6, 36, 2, 4);

    // 8. Low-floor wheels with wheel arches
    for (const wx of [25, 81]) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 6, 40, 14, 11);
      ctx.fillRect(wx - 7, 42, 16, 8);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(wx - 3, 43, 8, 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(wx - 1, 44, 4, 3);
      ctx.fillStyle = '#334155';
      ctx.fillRect(wx, 45, 2, 1);
    }
  });

  // Soft radial light cookie (128x128)
  createPixelCanvas(scene, 'light_radial', 128, 128, (ctx) => {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.52)');
    grad.addColorStop(0.68, 'rgba(255,255,255,0.14)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  });

  // Soft sunbeam / skylight cone (96x96)
  createPixelCanvas(scene, 'light_cone', 96, 96, (ctx) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(64, 0);
    ctx.lineTo(94, 96);
    ctx.lineTo(2, 96);
    ctx.closePath();
    ctx.clip();

    const grad = ctx.createLinearGradient(48, 0, 48, 96);
    grad.addColorStop(0, 'rgba(255,255,255,0.65)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 96, 96);
    ctx.restore();
  });

  // Tug-of-war classmate sprites (18x24) — strictly neutral identical build/height for Golden Rule!
  const drawTugStudent = (
    ctx: CanvasRenderingContext2D,
    shirtMain: string,
    shirtShade: string,
    pose: 'idle' | 'pull_right' | 'pull_left'
  ) => {
    const lean = pose === 'pull_right' ? 2 : pose === 'pull_left' ? -2 : 0;
    // Head & neutral dark cap/hair
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(5 + lean, 1, 8, 8);
    ctx.fillStyle = '#475569';
    ctx.fillRect(6 + lean, 2, 6, 3);
    ctx.fillStyle = '#f3c6a5';
    ctx.fillRect(6 + lean, 5, 6, 3);
    // Eyes
    ctx.fillStyle = '#0f172a';
    if (pose === 'pull_left') {
      ctx.fillRect(7 + lean, 6, 1, 1);
    } else if (pose === 'pull_right') {
      ctx.fillRect(10 + lean, 6, 1, 1);
    } else {
      ctx.fillRect(7, 6, 1, 1);
      ctx.fillRect(10, 6, 1, 1);
    }
    // Neutral PE jersey torso
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4 + lean, 9, 10, 8);
    ctx.fillStyle = shirtMain;
    ctx.fillRect(5 + lean, 10, 8, 6);
    ctx.fillStyle = shirtShade;
    ctx.fillRect(5 + lean, 14, 8, 2);
    // Arms gripping rope when pulling, or relaxed at sides when waiting
    ctx.fillStyle = '#0f172a';
    if (pose === 'pull_right') {
      ctx.fillRect(1, 11, 6, 3);
      ctx.fillStyle = '#f3c6a5';
      ctx.fillRect(2, 12, 4, 1);
    } else if (pose === 'pull_left') {
      ctx.fillRect(11, 11, 6, 3);
      ctx.fillStyle = '#f3c6a5';
      ctx.fillRect(12, 12, 4, 1);
    } else {
      ctx.fillRect(3, 10, 2, 6);
      ctx.fillRect(13, 10, 2, 6);
    }
    // Shorts / pants & braced sneakers
    ctx.fillStyle = '#0f172a';
    if (pose === 'pull_right') {
      ctx.fillRect(3, 17, 4, 6);
      ctx.fillRect(10, 17, 4, 6);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(4, 17, 2, 4);
      ctx.fillRect(11, 17, 2, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(3, 21, 4, 2);
      ctx.fillRect(10, 21, 4, 2);
    } else if (pose === 'pull_left') {
      ctx.fillRect(4, 17, 4, 6);
      ctx.fillRect(11, 17, 4, 6);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(5, 17, 2, 4);
      ctx.fillRect(12, 17, 2, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(4, 21, 4, 2);
      ctx.fillRect(11, 21, 4, 2);
    } else {
      ctx.fillRect(5, 17, 3, 6);
      ctx.fillRect(10, 17, 3, 6);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(6, 17, 2, 4);
      ctx.fillRect(10, 17, 2, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(5, 21, 3, 2);
      ctx.fillRect(10, 21, 3, 2);
    }
  };

  createPixelCanvas(scene, 'tug_rival', 18, 24, (ctx) => {
    drawTugStudent(ctx, '#e11d48', '#9f1239', 'pull_left');
  });
  createPixelCanvas(scene, 'tug_ally_idle', 18, 24, (ctx) => {
    drawTugStudent(ctx, '#64748b', '#475569', 'idle');
  });
  createPixelCanvas(scene, 'tug_ally_pull', 18, 24, (ctx) => {
    drawTugStudent(ctx, '#0284c7', '#0369a1', 'pull_right');
  });

  createPixelCanvas(scene, 'px_1', 1, 1, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1, 1);
  });
  createPixelCanvas(scene, 'px_2', 2, 2, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 2, 2);
  });
}
