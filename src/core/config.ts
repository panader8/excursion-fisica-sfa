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
    title: 'Las Hamacas del Parque',
    topic: 'Péndulo, Período (T) y Frecuencia (f)',
    radioIntro:
      '«La compuerta del Parque Independencia se abre cada 2 s (f = 0,5 Hz). Ajustá la hamaca, subite a ella y saltá al andén en sincronía.»',
    bookletSection: 'Unidad 2 · Vibraciones, Péndulo, Período y Frecuencia',
    bookletHint:
      'Repasá el Desafío 1 y el Ejemplo resuelto 1: la masa (35 kg vs 70 kg) NO cambia el período, solo el largo de la cadena (f = 1/T).',
    lawTitle: 'La masa no apura la hamaca: manda el largo de la cadena',
    lawText:
      'Aunque cambiaste la carga de 35 kg a 70 kg, la hamaca tardó exactamente lo mismo en ir y volver. Para sincronizarte con la compuerta de 0,5 Hz necesitabas un período T = 2 s, y eso solo se logró eligiendo el largo correcto de la cadena.',
    lawTakeaway:
      'En un péndulo o hamaca el período T depende del largo del hilo/cadena, nunca de la masa. Y frecuencia y período son inversos: f = 1/T.',
    nextRoom: '2.2'
  },
  {
    id: '2.2',
    unit: 2,
    sceneKey: SCENE_KEYS.ROOM_2_2,
    shortTitle: 'Sala 2.2',
    title: 'Las Olas de la Rambla',
    topic: 'Energía sin materia, Amplitud (A) y v = λ · f',
    radioIntro:
      '«Las olas viajan a v = 6 m/s pero las boyas no avanzan: solo suben y bajan. Ajustá f y A para saltar de boya en boya hasta el muelle alto.»',
    bookletSection: 'Unidad 2 · Anatomía de una onda y Rapidez (v = λ · f)',
    bookletHint:
      'Las boyas están separadas 3 m. Con v = 6 m/s constante, buscá qué frecuencia da λ = 3 m para que suban juntas, y subí la amplitud A para llegar al muelle alto.',
    lawTitle: 'La ola lleva energía, no arrastra la boya',
    lawText:
      'Comprobaste en vivo que las boyas solo suben y bajan en su lugar sin viajar hacia la orilla. Al elegir f = 2 Hz lograste λ = 3 m (por v = λ · f) para que todas suban a la vez, y con mayor amplitud A alcanzaste la altura del muelle sin cambiar la rapidez del agua.',
    lawTakeaway:
      'Una onda transporta energía, no materia. En un mismo medio v es constante: subir f acorta λ, y la amplitud A cambia la altura, no la velocidad.',
    nextRoom: '2.3'
  },
  {
    id: '2.3',
    unit: 2,
    sceneKey: SCENE_KEYS.ROOM_2_3,
    shortTitle: 'Sala 2.3',
    title: 'La Soga de Pulsos',
    topic: 'Interferencia Constructiva y Destructiva',
    radioIntro:
      '«Primero anulá los pulsos de +6 cm que te empujan hacia atrás (0 cm). Después sumá un pulso a +4 cm para catapultarte hasta la salida alta.»',
    bookletSection: 'Unidad 2 · Principio de superposición e Interferencia',
    bookletHint:
      'Cresta + valle igual se anulan (interferencia destructiva). Cresta + cresta se suman y duplican la altura (interferencia constructiva).',
    lawTitle: 'Cuando dos ondas se cruzan, sus alturas se suman',
    lawText:
      'Para frenar los pulsos de +6 cm lanzaste un pulso opuesto de -6 cm (interferencia destructiva: se aplanaron a 0 cm y luego siguieron intactos). Al final sumaste +4 cm a otra cresta de +4 cm para lograr +8 cm y catapultarte hasta la repisa.',
    lawTakeaway:
      'En la superposición, crestas iguales se refuerzan (constructiva) y cresta con valle igual se anulan (destructiva).',
    nextRoom: '2.4'
  },
  {
    id: '2.4',
    unit: 2,
    sceneKey: SCENE_KEYS.ROOM_2_4,
    shortTitle: 'Sala 2.4',
    title: 'La Cuerda Estacionaria',
    topic: 'Ondas Estacionarias: Nodos y Antinodos',
    radioIntro:
      '«En la cuerda vibrante los NODOS son suelo quieto y los ANTINODOS te lanzan como trampolín. Elegí la frecuencia para cruzar bajo las vigas y saltar a la salida.»',
    bookletSection: 'Unidad 2 · Reflexión y Ondas Estacionarias',
    bookletHint:
      'Buscá el modo armónico que coloca un NODO (punto quieto) justo debajo de las vigas centrales y un ANTINODO (panza) delante de la repisa alta.',
    lawTitle: 'Puntos quietos y trampolines en la misma cuerda',
    lawText:
      'Con 2 panzas (f = 2 Hz), el nodo central quedó justo debajo de las vigas bajas permitiéndote pasar sin rebotar, mientras que el antinodo derecho te impulsó al máximo hasta la plataforma de salida.',
    lawTakeaway:
      'En una onda estacionaria los nodos permanecen quietos (interferencia destructiva) y los antinodos vibran al máximo (interferencia constructiva).'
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
