export const MUSCLES = {
  chest: 'Pecho', shoulders: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps',
  forearms: 'Antebrazos', abs: 'Abdominales', obliques: 'Oblicuos',
  quads: 'Cuádriceps', adductors: 'Aductores', abductors: 'Abductores', calves: 'Pantorrillas',
  traps: 'Trapecios', back: 'Espalda', lumbar: 'Zona lumbar',
  glutes: 'Glúteos', hamstrings: 'Isquiotibiales',
};

export const EQUIPMENT = {
  bar: 'Barra', dumbbell: 'Mancuernas', machine: 'Máquinas',
  cable: 'Polea', body: 'Peso corporal',
};

export const GOALS = {
  muscle: {
    label: 'Ganar músculo', copy: 'Reparte el trabajo y progresa en los grupos que quieres desarrollar.',
    ranges: [8, 12], sets: 3, cardio: 0,
  },
  hybrid: {
    label: 'Atleta híbrido', copy: 'Combina sesiones de fuerza y bloques de resistencia.',
    ranges: [6, 10], sets: 3, cardio: 20,
  },
  athletic: {
    label: 'Mejorar el atleticismo', copy: 'Prioriza fuerza, potencia o acondicionamiento.',
    ranges: [5, 8], sets: 3, cardio: 15,
  },
  weight: {
    label: 'Bajar de peso', copy: 'Organiza el trabajo de fuerza y la actividad aeróbica de la semana.',
    ranges: [8, 12], sets: 2, cardio: 20,
  },
  recomp: {
    label: 'Recomposición corporal', copy: 'Da continuidad al entrenamiento de fuerza y al progreso por ejercicio.',
    ranges: [8, 12], sets: 3, cardio: 15,
  },
};

const entries = [
  ['bench', 'Press de banca', 'bar', 'push', ['chest'], ['triceps', 'shoulders'], 2.5],
  ['incline', 'Press inclinado con mancuernas', 'dumbbell', 'push', ['chest'], ['triceps', 'shoulders'], 1],
  ['chest-machine', 'Press de pecho en máquina', 'machine', 'push', ['chest'], ['triceps', 'shoulders'], 5],
  ['push-up', 'Flexiones', 'body', 'push', ['chest'], ['triceps', 'shoulders', 'abs'], 0],
  ['shoulder-press', 'Press de hombros', 'dumbbell', 'push', ['shoulders'], ['triceps', 'traps'], 1],
  ['lateral-raise', 'Elevaciones laterales', 'dumbbell', 'accessory', ['shoulders'], ['traps'], 1],
  ['triceps', 'Extensión de tríceps en polea', 'cable', 'accessory', ['triceps'], [], 2.5],
  ['lat-pull', 'Jalón al pecho', 'cable', 'pull', ['back'], ['biceps', 'forearms'], 5],
  ['row', 'Remo sentado', 'cable', 'pull', ['back'], ['traps', 'biceps', 'forearms'], 5],
  ['db-row', 'Remo con mancuerna', 'dumbbell', 'pull', ['back'], ['traps', 'biceps', 'forearms'], 1],
  ['pull-up', 'Dominadas', 'body', 'pull', ['back'], ['biceps', 'forearms'], 0],
  ['curl', 'Curl de bíceps', 'dumbbell', 'accessory', ['biceps'], ['forearms'], 1],
  ['face-pull', 'Face pull', 'cable', 'pull', ['shoulders', 'traps'], ['back'], 2.5],
  ['shrug', 'Encogimientos con mancuernas', 'dumbbell', 'accessory', ['traps'], ['forearms'], 1],
  ['squat', 'Sentadilla con barra', 'bar', 'squat', ['quads', 'glutes'], ['adductors', 'lumbar'], 2.5],
  ['goblet', 'Sentadilla goblet', 'dumbbell', 'squat', ['quads', 'glutes'], ['adductors', 'abs'], 2],
  ['leg-press', 'Prensa de piernas', 'machine', 'squat', ['quads', 'glutes'], ['adductors'], 5],
  ['leg-extension', 'Extensión de piernas', 'machine', 'accessory', ['quads'], [], 5],
  ['romanian', 'Peso muerto rumano', 'bar', 'hinge', ['hamstrings', 'glutes'], ['lumbar', 'forearms'], 2.5],
  ['db-romanian', 'Peso muerto rumano con mancuernas', 'dumbbell', 'hinge', ['hamstrings', 'glutes'], ['lumbar', 'forearms'], 1],
  ['leg-curl', 'Curl femoral', 'machine', 'hinge', ['hamstrings'], ['calves'], 5],
  ['hip-thrust', 'Hip thrust', 'bar', 'hinge', ['glutes'], ['hamstrings'], 2.5],
  ['lunge', 'Zancadas con mancuernas', 'dumbbell', 'squat', ['quads', 'glutes'], ['adductors'], 1],
  ['split-squat', 'Sentadilla dividida', 'body', 'squat', ['quads', 'glutes'], ['adductors'], 0],
  ['bridge', 'Puente de glúteos', 'body', 'hinge', ['glutes'], ['hamstrings'], 0],
  ['back-extension', 'Extensión de espalda en banco a 45°', 'body', 'hinge', ['hamstrings', 'glutes'], ['lumbar'], 0],
  ['adduction', 'Aducción de cadera', 'machine', 'accessory', ['adductors'], [], 5],
  ['hip-abduction', 'Abducción de cadera en máquina', 'machine', 'accessory', ['glutes'], ['abductors'], 5],
  ['calf', 'Elevación de talones', 'machine', 'accessory', ['calves'], [], 5],
  ['calf-body', 'Elevación de talones de pie', 'body', 'accessory', ['calves'], [], 0],
  ['crunch', 'Crunch abdominal', 'body', 'core', ['abs'], ['obliques'], 0],
  ['wood-chop', 'Rotación de tronco en polea', 'cable', 'core', ['obliques'], ['abs'], 2.5],
];

const routineVariants = [
  ['leg-press-45', 'Prensa inclinada a 45°', 'machine', 'squat', ['quads', 'glutes'], ['adductors'], 5],
  ['chest-supported-row', 'Remo con apoyo de pecho', 'dumbbell', 'pull', ['back'], ['traps', 'biceps'], 1],
  ['pec-deck', 'Aperturas en pec deck', 'machine', 'accessory', ['chest'], [], 2.5],
  ['overhead-cable-triceps', 'Extensión de tríceps sobre la cabeza en polea', 'cable', 'accessory', ['triceps'], [], 2.5],
  ['knee-raise', 'Elevación de rodillas', 'body', 'core', ['abs'], [], 0],
  ['reverse-pec-deck', 'Pec deck inverso', 'machine', 'pull', ['shoulders'], ['back', 'traps'], 2.5],
  ['preacher-curl', 'Curl predicador', 'dumbbell', 'accessory', ['biceps'], ['forearms'], 1],
  ['seated-leg-curl', 'Curl femoral sentado', 'machine', 'hinge', ['hamstrings'], [], 2.5],
  ['straight-knee-calf', 'Elevación de talones con rodillas extendidas', 'machine', 'accessory', ['calves'], [], 5],
  ['seated-calf', 'Elevación de talones sentado', 'machine', 'accessory', ['calves'], [], 5],
  ['low-incline-machine', 'Press de pecho en máquina con inclinación baja', 'machine', 'push', ['chest'], ['shoulders', 'triceps'], 2.5],
  ['low-step-up', 'Subida a cajón bajo con apoyo', 'body', 'squat', ['quads', 'glutes'], ['adductors', 'calves'], 0],
  ['smith-split-squat', 'Sentadilla dividida con apoyo en Smith', 'machine', 'squat', ['quads', 'glutes'], ['adductors'], 2.5],
  ['hammer-curl', 'Curl martillo con mancuernas', 'dumbbell', 'accessory', ['biceps'], ['forearms'], 1],
  ['single-cable-lateral', 'Elevación lateral unilateral en polea', 'cable', 'accessory', ['shoulders'], ['traps'], 1.25],
  ['rope-pushdown', 'Extensión de tríceps con cuerda', 'cable', 'accessory', ['triceps'], [], 2.5],
  ['pallof-press', 'Press Pallof', 'cable', 'core', ['obliques'], ['abs'], 2.5],
  ['weighted-plank', 'Plancha con peso', 'body', 'core', ['abs'], ['obliques'], 2.5],
  ['pogo-jump', 'Saltitos en el sitio (pogo)', 'body', 'plyo', ['calves'], [], 0],
];

export const EXERCISES = Object.fromEntries(entries.map(([id, name, equipment, pattern, primary, secondary, step]) => [
  id, { id, name, equipment, pattern, primary, secondary, step },
]));

for (const [id, name, equipment, pattern, primary, secondary, step] of routineVariants) {
  EXERCISES[id] = { id, name, equipment, pattern, primary, secondary, step, manualOnly: true };
}

// The saved set's integer value represents seconds for timed variants.
EXERCISES['weighted-plank'].timed = true;

// Popular activities appear first (in this order); the rest go below in alphabetical order, and
// "Otro deporte" is always last. Adding a key here also requires it in firestore.rules (sport()).
export const CARDIO_POPULAR = ['run', 'walk', 'bike', 'swim', 'football', 'basketball', 'volleyball', 'tennis', 'padel', 'pingpong', 'surf', 'hike', 'yoga'];
export const CARDIO = {
  run: 'Corrida', bike: 'Bicicleta', walk: 'Caminata', swim: 'Natación', tennis: 'Tenis', football: 'Fútbol',
  volleyball: 'Vóley', basketball: 'Básquet', padel: 'Pádel', hike: 'Senderismo', yoga: 'Yoga',
  pingpong: 'Tenis de mesa', surf: 'Surf',
  martial: 'Artes marciales', athletics: 'Atletismo', badminton: 'Bádminton', dance: 'Baile', baseball: 'Béisbol',
  bowling: 'Bolos', boxing: 'Boxeo', climbing: 'Escalada', ski: 'Esquí', fronton: 'Frontón', golf: 'Golf',
  handball: 'Handball', kayak: 'Kayak', skating: 'Patinaje', pilates: 'Pilates', rowing: 'Remo', rugby: 'Rugby',
  skateboard: 'Skateboarding', squash: 'Squash',
  other: 'Otro deporte',
};

// Realistic limits per activity: longest plausible distance in one session (km) and the fastest
// plausible pace (minutes per km). They block typos like 5555555 km or a 30-second marathon.
export const CARDIO_LIMITS = {
  run: { km: 100, pace: 2.5 }, walk: { km: 60, pace: 5 }, hike: { km: 80, pace: 5 }, bike: { km: 400, pace: 0.75 },
  swim: { km: 30, pace: 8 }, rowing: { km: 100, pace: 2 }, kayak: { km: 100, pace: 2 }, skating: { km: 200, pace: 1 },
  ski: { km: 100, pace: 0.5 }, default: { km: 50, pace: 0 },
};
export const cardioLimit = mode => CARDIO_LIMITS[mode] ?? CARDIO_LIMITS.default;

export const ATHLETIC = { strength: 'Fuerza', power: 'Potencia', conditioning: 'Acondicionamiento' };
