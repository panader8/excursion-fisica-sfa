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

export type RoomId = '1.1' | '1.2' | '1.3' | '2.1' | '2.2' | '2.3' | '2.4';

export const ALL_ROOM_IDS: readonly RoomId[] = ['1.1', '1.2', '1.3', '2.1', '2.2', '2.3', '2.4'];

export interface RoomMeta {
  id: RoomId;
  unit: number;
  sceneKey: string;
  shortTitle: string;
  title: string;
  topic: string;
  radioIntro: string;
  bookletSection: string;
  bookletHint: string;
  lawTitle: string;
  lawText: string;
  lawTakeaway: string;
  nextRoom?: RoomId;
}

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  HUB: 'HubScene',
  ROOM_1_1: 'Room11DensityScene',
  ROOM_1_2: 'Room12VectorsScene',
  ROOM_1_3: 'Room13MoonScene',
  ROOM_2_1: 'Room21PendulumScene',
  ROOM_2_2: 'Room22WavesScene',
  ROOM_2_3: 'Room23InterferenceScene',
  ROOM_2_4: 'Room24StandingWaveScene'
} as const;

export const UNIT1_ROOMS: RoomMeta[] = [
  {
    id: '1.1',
    unit: 1,
    sceneKey: SCENE_KEYS.ROOM_1_1,
    shortTitle: 'Sala 1.1',
    title: 'El Muelle del Paraná',
    topic: 'Densidad y conversión de unidades',
    radioIntro:
      '«El canal es de agua dulce. Activá el interruptor del fondo y cruzá hacia la compuerta usando las cajas.»',
    bookletSection: 'Unidad 1 · Densidad y Factores de conversión',
    bookletHint:
      'Repasá cómo convertir g/cm³ ↔ kg/m³ (1 g/cm³ = 1000 kg/m³) y compará cada caja con la densidad del agua dulce.',
    lawTitle: 'No importa solo el número: ¡mirá la unidad!',
    lawText:
      'Aunque todas las cajas parecían iguales, la que decía 800 no era la más densa: estaba medida en otra unidad y en realidad era más liviana que el agua del Paraná, por eso flotó y te sirvió de balsa.',
    lawTakeaway:
      'Para comparar dos materiales en Física, primero hay que pasarlos a la misma unidad. Un número grande puede engañar si no leés lo que dice al lado.',
    nextRoom: '1.2'
  },
  {
    id: '1.2',
    unit: 1,
    sceneKey: SCENE_KEYS.ROOM_1_2,
    shortTitle: 'Sala 1.2',
    title: 'La Cinchada del Patio',
    topic: 'Fuerzas colineales y prefijo kilo-',
    radioIntro:
      '«La soga arranca empatada (150 N de cada lado). Llevá compañeros al lado izquierdo o derecho para ganar con exactamente 100 N → sin romper la soga.»',
    bookletSection: 'Unidad 1 · Prefijos del SI y Vectores colineales',
    bookletHint:
      'Repasá el prefijo kilo- (k = ×1000) y el Ejemplo resuelto 4 (la cinchada): fuerzas del mismo sentido se suman y sentidos opuestos se restan.',
    lawTitle: 'En una fuerza importa cuánto tirás… y hacia dónde',
    lawText:
      'En la cinchada podés llegar al mismo resultado de varias maneras: sumando fuerzas del mismo lado o compensando con fuerzas opuestas del otro. Si acumulás demasiada diferencia de golpe, la soga no aguanta y se corta.',
    lawTakeaway:
      'Ojo con los prefijos como “kilo” (kN): esconden un ×1000 adentro. Una fuerza que parece chiquita escrita en kilonewtons puede ser la más grande de todas.',
    nextRoom: '1.3'
  },
  {
    id: '1.3',
    unit: 1,
    sceneKey: SCENE_KEYS.ROOM_1_3,
    shortTitle: 'Sala 1.3',
    title: 'Parada Express en la Luna',
    topic: 'Masa vs. Peso (gravedad 1/6)',
    radioIntro:
      '«Gravedad lunar: 1/6 de la Tierra. Equilibrá la balanza (50 kg) y cargá el dinamómetro hasta 80 N para volver.»',
    bookletSection: 'Unidad 1 · Masa y peso (Tierra vs. Luna)',
    bookletHint:
      'Repasá la figura de Masa vs. Peso (1 kg = 1000 g): la masa no cambia en la Luna, pero el peso en N baja a 1/6.',
    lawTitle: 'Tu masa viaja con vos; tu peso depende del lugar',
    lawText:
      'Aunque en la Luna todo se sienta más liviano y saltes más alto, tu cuerpo y las cajas siguen teniendo la misma cantidad de materia: por eso la balanza siguió equilibrada con las cajas de 50 kg (y 50.000 g). Lo que cayó muchísimo fue la fuerza con la que la Luna tira hacia abajo.',
    lawTakeaway:
      'Masa y peso no son lo mismo: la masa no cambia nunca, pero el peso sí cambia según la gravedad del planeta o satélite donde estés.'
  }
];

export const UNIT2_ROOMS: RoomMeta[] = [
  {
    id: '2.1',
    unit: 2,
    sceneKey: SCENE_KEYS.ROOM_2_1,
    shortTitle: 'Sala 2.1',
    title: 'El Taller del Relojero',
    topic: 'Péndulo, Período (T) y Frecuencia (f)',
    radioIntro:
      '«El reloj antiguo se atrasa. Necesita oscilar exactamente a f = 0,5 Hz para abrir el taller. Probá cambiar la pesa o el largo del hilo.»',
    bookletSection: 'Unidad 2 · Vibraciones, Péndulo, Período y Frecuencia',
    bookletHint:
      'Repasá el isocronismo del péndulo (la masa NO cambia el período) y la relación inversa f = 1/T.',
    lawTitle: 'La masa no apura al péndulo: manda el largo del hilo',
    lawText:
      'Aunque colgaste una pesa diez veces más pesada (500 g en vez de 50 g), el péndulo tardó exactamente lo mismo en ir y volver. Para lograr f = 0,5 Hz necesitabas un período de T = 2 s, y eso solo se consigue ajustando el largo del hilo.',
    lawTakeaway:
      'En un péndulo simple el período T depende del largo del hilo, nunca de la masa. Y frecuencia y período son inversos: f = 1/T.',
    nextRoom: '2.2'
  },
  {
    id: '2.2',
    unit: 2,
    sceneKey: SCENE_KEYS.ROOM_2_2,
    shortTitle: 'Sala 2.2',
    title: 'Las Olas de la Rambla',
    topic: 'Amplitud (A), Longitud de onda (λ) y v = λ · f',
    radioIntro:
      '«Las olas viajan siempre a v = 6 m/s. Ajustá frecuencia y amplitud para que las dos boyas (separadas 3 m) suban juntas hasta los sensores.»',
    bookletSection: 'Unidad 2 · Anatomía de una onda y Rapidez (v = λ · f)',
    bookletHint:
      'Si v = 6 m/s es constante y querés λ = 3 m, usá v = λ · f para hallar f. Recordá que la amplitud cambia la altura, no la rapidez.',
    lawTitle: 'La ola lleva energía, no arrastra la boya',
    lawText:
      'Las boyas subieron y bajaron en el mismo lugar sin viajar a la costa. Al subir la frecuencia f a 2 Hz acortaste la longitud de onda a λ = 3 m (porque v = λ · f = 6 m/s es fija en el agua), y al subir la amplitud A diste la altura justa para tocar los sensores.',
    lawTakeaway:
      'En un mismo medio la rapidez v no cambia: si subís f, se acorta λ. La amplitud A controla la energía y altura, nunca la velocidad.',
    nextRoom: '2.3'
  },
  {
    id: '2.3',
    unit: 2,
    sceneKey: SCENE_KEYS.ROOM_2_3,
    shortTitle: 'Sala 2.3',
    title: 'Cruce de Pulsos',
    topic: 'Interferencia Constructiva y Destructiva',
    radioIntro:
      '«Dos barreras de ondas bloquean el laboratorio: primero anulá la onda de +6 cm (0 cm) para bajar la barrera; luego reforzá +4 cm hasta +8 cm.»',
    bookletSection: 'Unidad 2 · Principio de superposición e Interferencia',
    bookletHint:
      'Cresta + valle igual se anulan (interferencia destructiva). Cresta + cresta se suman (interferencia constructiva).',
    lawTitle: 'Cuando dos ondas se cruzan, sus alturas se suman',
    lawText:
      'Para apagar la barrera de +6 cm necesitaste un pulso opuesto de -6 cm (interferencia destructiva, como los auriculares con cancelación de ruido). Luego sumaste +4 cm a otra cresta de +4 cm para duplicar la altura hasta +8 cm (interferencia constructiva).',
    lawTakeaway:
      'En la superposición, crestas iguales se refuerzan (constructiva) y cresta con valle igual se cancelan (destructiva).',
    nextRoom: '2.4'
  },
  {
    id: '2.4',
    unit: 2,
    sceneKey: SCENE_KEYS.ROOM_2_4,
    shortTitle: 'Sala 2.4',
    title: 'La Cuerda Estacionaria',
    topic: 'Reflexión, Ondas Estacionarias: Nodos y Antinodos',
    radioIntro:
      '«Sintonizá la frecuencia de la cuerda fija para formar exactamente 3 panzas (antinodos) que toquen los 3 sensores a la vez.»',
    bookletSection: 'Unidad 2 · Reflexión y Ondas Estacionarias',
    bookletHint:
      'Al duplicar o triplicar la frecuencia fundamental aparecen 2 o 3 panzas (antinodos) separadas por puntos quietos llamados nodos.',
    lawTitle: 'Puntos que vibran al máximo y puntos quietos en la misma cuerda',
    lawText:
      'Al rebotar la onda en los extremos fijos, la onda que va y la que vuelve interfieren creando una onda estacionaria. Al triplicar la frecuencia inicial (3 Hz) aparecieron 3 antinodos de vibración máxima y 4 nodos completamente quietos.',
    lawTakeaway:
      'En una onda estacionaria los nodos nunca se mueven (interferencia destructiva) y los antinodos vibran al máximo (constructiva).'
  }
];

export const ALL_ROOMS: RoomMeta[] = [...UNIT1_ROOMS, ...UNIT2_ROOMS];

export function getRoomsForUnit(unit: number): RoomMeta[] {
  return ALL_ROOMS.filter((room) => room.unit === unit);
}

export interface TourStopMeta {
  unit: number;
  title: string;
  setting: string;
  unlocked: boolean;
}

export const TOUR_STOPS: TourStopMeta[] = [
  { unit: 1, title: 'Magnitudes y Unidades', setting: 'Costanera + Patio + Luna', unlocked: true },
  { unit: 2, title: 'Vibraciones y Ondas', setting: 'Relojería + Rambla + Lab', unlocked: true },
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
  const found = ALL_ROOMS.find((room) => room.id === id);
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
  if (sala && (ALL_ROOM_IDS as readonly string[]).includes(sala)) {
    return sala as RoomId;
  }
  const unidad = params.get('unidad')?.trim();
  if (unidad === '1') return '1.1';
  if (unidad === '2') return '2.1';
  return null;
}
