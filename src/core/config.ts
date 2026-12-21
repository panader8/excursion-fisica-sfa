export const VIRTUAL_WIDTH = 320;
export const VIRTUAL_HEIGHT = 180;

export const PHYSICS = {
  /** Earth gravity tuned for 320x180 (max jump height ≈ 36 px, max horizontal jump ≈ 71 px) */
  EARTH_GRAVITY: 420,
  /** Moon gravity tuned for 320x180 (max lunar jump height ≈ 66 px) */
  MOON_GRAVITY: 120,
  /** SI constants aligned with Unit 1 booklet */
  G_EARTH_SI: 9.8,
  G_MOON_SI: 1.6,
  WATER_DENSITY_G_CM3: 1.0,
  /** Generous mobile-first platformer tuning */
  PLAYER_SPEED: 88,
  PLAYER_ACCEL: 820,
  PLAYER_DECEL: 1020,
  PLAYER_JUMP_EARTH: -184,
  PLAYER_JUMP_MOON: -130,
  COYOTE_TIME_MS: 125,
  JUMP_BUFFER_MS: 135
} as const;

export type RoomId = '1.1' | '1.2' | '1.3';

export interface RoomMeta {
  id: RoomId;
  sceneKey: string;
  shortTitle: string;
  title: string;
  topic: string;
  radioIntro: string;
  bookletSection: string;
  bookletHint: string;
  lawTitle: string;
  lawText: string;
  nextRoom?: RoomId;
}

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  HUB: 'HubScene',
  ROOM_1_1: 'Room11DensityScene',
  ROOM_1_2: 'Room12VectorsScene',
  ROOM_1_3: 'Room13MoonScene'
} as const;

export const UNIT1_ROOMS: RoomMeta[] = [
  {
    id: '1.1',
    sceneKey: SCENE_KEYS.ROOM_1_1,
    shortTitle: 'Sala 1.1',
    title: 'El Muelle del Paraná',
    topic: 'Densidad y conversión de unidades',
    radioIntro:
      '«El canal es de agua dulce. Activá el interruptor del fondo y cruzá hacia la compuerta usando las cajas.»',
    bookletSection: 'Unidad 1 · Densidad y Factores de conversión',
    bookletHint:
      'Repasá cómo convertir g/cm³ ↔ kg/m³ (1 g/cm³ = 1000 kg/m³) y compará cada caja con la densidad del agua dulce.',
    lawTitle: 'Densidad (ρ = m / V)',
    lawText:
      '800 kg/m³ = 0,8 g/cm³ < 1,0 g/cm³ (flota como balsa); 1,2 g/cm³ y 2700 kg/m³ superan al agua y se hunden.',
    nextRoom: '1.2'
  },
  {
    id: '1.2',
    sceneKey: SCENE_KEYS.ROOM_1_2,
    shortTitle: 'Sala 1.2',
    title: 'La Cinchada de Vectores',
    topic: 'Fuerzas colineales y prefijo kilo-',
    radioIntro:
      '«El motor tira con ← 200 N. Acoplá cápsulas para equilibrar (0 N) y subir al interruptor; luego lográ 100 N → exactos.»',
    bookletSection: 'Unidad 1 · Prefijos del SI y Vectores colineales',
    bookletHint:
      'Repasá el prefijo kilo- (k = ×1000) y la suma/resta de fuerzas en la misma recta: igual sentido se suman, opuestos se restan.',
    lawTitle: 'Fuerzas colineales y prefijo kilo-',
    lawText:
      '0,18 kN = 180 N. Frente a ← 200 N: 120 + 80 = 200 N (equilibrio, FR = 0 N) y 120 + 180 − 200 = 100 N →.',
    nextRoom: '1.3'
  },
  {
    id: '1.3',
    sceneKey: SCENE_KEYS.ROOM_1_3,
    shortTitle: 'Sala 1.3',
    title: 'Parada Express en la Luna',
    topic: 'Masa vs. Peso (gravedad 1/6)',
    radioIntro:
      '«Gravedad lunar: 1/6 de la Tierra. Equilibrá la balanza (50 kg) y cargá el dinamómetro hasta 80 N para volver.»',
    bookletSection: 'Unidad 1 · Masa y peso (Tierra vs. Luna)',
    bookletHint:
      'Repasá la figura de Masa vs. Peso (1 kg = 1000 g): la masa no cambia en la Luna, pero el peso en N baja a 1/6.',
    lawTitle: 'Masa (kg) vs. Peso (N)',
    lawText:
      'La masa es constante (50.000 g = 50 kg en la balanza). En la Luna el peso baja a 1/6: 50 kg × 1,6 m/s² = 80 N.'
  }
];

export interface TourStopMeta {
  unit: number;
  title: string;
  setting: string;
  unlocked: boolean;
}

export const TOUR_STOPS: TourStopMeta[] = [
  { unit: 1, title: 'Magnitudes y Unidades', setting: 'Costanera + Luna', unlocked: true },
  { unit: 2, title: 'Vibraciones y Ondas', setting: 'Taller de Relojería', unlocked: false },
  { unit: 3, title: 'Sonido y Música', setting: 'Teatro El Círculo', unlocked: false },
  { unit: 4, title: 'Ondas Electromagnéticas', setting: 'Estación Orbital', unlocked: false },
  { unit: 5, title: 'Luz y Color', setting: 'Atardecer Paraná', unlocked: false },
  { unit: 6, title: 'Óptica Geométrica', setting: 'Laboratorio Óptico', unlocked: false },
  { unit: 7, title: 'Interferencia y Difracción', setting: 'Cámara de Rendijas', unlocked: false },
  { unit: 8, title: 'El Átomo', setting: 'Paisaje Subatómico', unlocked: false },
  { unit: 9, title: 'La Tabla Periódica', setting: 'Torre de Elementos', unlocked: false },
  { unit: 10, title: 'Sistemas Materiales', setting: 'Laboratorio SFA', unlocked: false }
];

export function getRoomMeta(id: RoomId): RoomMeta {
  const found = UNIT1_ROOMS.find((room) => room.id === id);
  if (!found) {
    throw new Error(`Unknown room id: ${id}`);
  }
  return found;
}

export function getSceneForRoom(id: RoomId): string {
  return getRoomMeta(id).sceneKey;
}

export function parseQrTarget(search: string): RoomId | null {
  const params = new URLSearchParams(search);
  const sala = params.get('sala')?.trim();
  if (sala === '1.1' || sala === '1.2' || sala === '1.3') {
    return sala;
  }
  const unidad = params.get('unidad')?.trim();
  if (unidad === '1') {
    return '1.1';
  }
  return null;
}
