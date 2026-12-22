export const VIRTUAL_WIDTH = 320;
export const VIRTUAL_HEIGHT = 180;

export const PHYSICS = {
  /** Earth gravity tuned for 320x180 (max flat jump height ≈ 40.3 px, max horizontal jump ≈ 77 px) */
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
    title: 'Las 4 Hamacas del Parque',
    topic: 'Péndulo, Período (T), Frecuencia (f) e Isocronismo',
    radioIntro:
      '«Tu compañero se está hamacando en la hamaca de 1,00 m. Cambialo de hamaca para que se hamacque el doble de rápido (T a la mitad, f al doble) y abrir la salida.»',
    bookletSection: 'Unidad 2 · Vibraciones, Péndulo, Período y Frecuencia',
    bookletHint:
      'Repasá el isocronismo del péndulo (la masa NO cambia el período) y que reducir el largo a la mitad NO duplica la frecuencia.',
    lawTitle: 'La masa no cambia el ritmo: para ir al doble de rápido necesitás 1/4 de largo',
    lawText:
      'Aunque le diste la mochila más pesada o la más liviana, el ritmo de la hamaca no cambió ni un poco (isocronismo). Y para duplicar la frecuencia (de 0,50 Hz a 1,00 Hz, bajando el período de 2 s a 1 s) no alcanzó con la mitad de la cadena: hizo falta acortarla a 1/4 (de 1,00 m a 0,25 m).',
    lawTakeaway:
      'En una hamaca o péndulo la masa no altera el período T, y frecuencia y período son inversos: f = 1/T. Para ir el doble de rápido hace falta un cuarto del largo.',
    nextRoom: '2.2'
  },
  {
    id: '2.2',
    unit: 2,
    sceneKey: SCENE_KEYS.ROOM_2_2,
    shortTitle: 'Sala 2.2',
    title: 'La Balsa de la Rambla',
    topic: 'Energía sin materia, Amplitud (A) y v = λ · f',
    radioIntro:
      '«La balsa apoya sobre dos flotadores separados 3 m y el agua viaja a v = 6 m/s. Ajustá las paletas (f) y el martillo (A) para cruzar nivelado hasta el muelle alto.»',
    bookletSection: 'Unidad 2 · Anatomía de una onda y Rapidez (v = λ · f)',
    bookletHint:
      'Usá v = λ · f con v = 6 m/s constante para que la longitud de onda coincida con los 3 m entre flotadores, y ajustá la amplitud A para ganar altura.',
    lawTitle: 'Misma rapidez en el agua: frecuencia cambia λ y amplitud cambia la altura',
    lawText:
      'Solo con f = 2 Hz obtuviste λ = 3 m para que ambos flotadores subieran al unísono sin inclinar la balsa. Al subir la amplitud a 1,5 m la ola ganó altura y energía para llegar al muelle, mientras la pelota en la orilla demostró que la onda no arrastra materia.',
    lawTakeaway:
      'Una onda transporta energía, no materia. En un mismo medio v es constante (v = λ · f), y la amplitud A controla la energía y la altura, nunca la rapidez.',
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
      '«Dos tramos de pulsos bloquean el galpón: anulá la cresta de +6 cm para pasar bajo el techo, y luego cruzá dos pulsos en el centro para catapultarte a la salida.»',
    bookletSection: 'Unidad 2 · Principio de superposición e Interferencia',
    bookletHint:
      'Cresta + valle igual se anulan en el cruce (interferencia destructiva). Cresta + cresta se suman en el instante exacto en que se superponen (interferencia constructiva).',
    lawTitle: 'Al cruzarse, los pulsos se suman… y luego siguen intactos',
    lawText:
      'Con un pulso opuesto de -6 cm aplanaste la cresta de +6 cm a 0 cm justo al cruzarse (interferencia destructiva). En el segundo tramo, al sumar +4 cm con +4 cm en el instante exacto del cruce duplicaste la altura a +8 cm para catapultarte.',
    lawTakeaway:
      'Por superposición, dos pulsos se refuerzan (interferencia constructiva) o se anulan (destructiva) durante el cruce, y después continúan viajando sin deformarse.',
    nextRoom: '2.4'
  },
  {
    id: '2.4',
    unit: 2,
    sceneKey: SCENE_KEYS.ROOM_2_4,
    shortTitle: 'Sala 2.4',
    title: 'El Escenario de Cuerdas',
    topic: 'Ondas Estacionarias: Nodos y Antinodos',
    radioIntro:
      '«Ajustá las clavijas de cada cuerda para pasar sin golpear las vigas bajas y aprovechar el punto de máxima vibración para saltar a las repisas.»',
    bookletSection: 'Unidad 2 · Reflexión y Ondas Estacionarias',
    bookletHint:
      'En una onda estacionaria los nodos quedan quietos y los antinodos vibran al máximo. Ubicá un nodo debajo de cada viga baja.',
    lawTitle: 'Nodos quietos para pasar, antinodos vibrantes para subir',
    lawText:
      'Con 2 panzas en la primera cuerda quedó un nodo quieto justo a la mitad (u = 1/2) bajo la viga, y con 3 panzas en la segunda quedó un nodo en u = 1/3. Mientras tanto, los antinodos te elevaron hasta las repisas.',
    lawTakeaway:
      'En una onda estacionaria los nodos no se mueven (interferencia destructiva) y los antinodos alcanzan la máxima amplitud (constructiva).'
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
