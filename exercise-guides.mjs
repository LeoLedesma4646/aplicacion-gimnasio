const cues = {
  bench: ['Apoya bien los pies. Baja la barra hacia el pecho con control y vuelve a empujar.', 'Plant your feet. Lower the bar toward your chest with control, then press it back up.'],
  incline: ['Con la espalda apoyada, baja las mancuernas a los lados del pecho y empuja hacia arriba.', 'Keep your back supported. Lower the dumbbells beside your chest, then press up.'],
  'chest-machine': ['Ajusta el asiento para que las asas queden a la altura del pecho. Empuja y vuelve con control.', 'Set the seat so the handles line up with your chest. Press forward and return with control.'],
  'push-up': ['Mantén el cuerpo alineado. Baja el pecho entre las manos y empuja el suelo.', 'Keep your body aligned. Lower your chest between your hands, then push the floor away.'],
  'shoulder-press': ['Empuja las mancuernas desde los hombros y bájalas sin arquear la espalda.', 'Press the dumbbells from shoulder height, then lower without arching your back.'],
  'lateral-raise': ['Con los codos algo flexionados, eleva los brazos a los lados hasta la altura de los hombros.', 'With softly bent elbows, lift your arms out to shoulder height.'],
  triceps: ['Mantén los codos cerca del cuerpo y extiéndelos para bajar la barra de la polea.', 'Keep your elbows by your ribs and straighten them to move the cable bar down.'],
  'lat-pull': ['Lleva la barra hacia la parte alta del pecho, con los codos hacia abajo y el tronco estable.', 'Pull the bar toward your upper chest with your elbows driving down and your torso steady.'],
  row: ['Lleva el agarre hacia el abdomen. Mantén el tronco quieto y extiende los brazos con control.', 'Pull the handle toward your abdomen. Keep your torso steady as you reach forward again.'],
  'db-row': ['Apóyate en el banco y lleva la mancuerna hacia la cadera con el torso estable.', 'Brace on the bench and pull the dumbbell toward your hip with a steady torso.'],
  'pull-up': ['Desde los brazos extendidos, lleva el pecho hacia la barra y baja sin balancearte.', 'From straight arms, pull your chest toward the bar and lower without swinging.'],
  curl: ['Mantén los codos junto al cuerpo. Sube y baja las mancuernas sin balancear el torso.', 'Keep your elbows near your sides. Raise and lower the dumbbells without swinging.'],
  'face-pull': ['Tira de la cuerda hacia el rostro y separa las manos al final, con el tronco estable.', 'Pull the rope toward your face and separate your hands at the end, keeping your torso still.'],
  shrug: ['Con los brazos a los lados, eleva los hombros hacia las orejas y baja despacio.', 'With your arms by your sides, raise your shoulders toward your ears and lower slowly.'],
  squat: ['Con los pies firmes, flexiona caderas y rodillas. Sube empujando el suelo.', 'With your feet planted, bend your hips and knees. Stand by pushing the floor away.'],
  goblet: ['Sujeta la mancuerna frente al pecho y baja en sentadilla manteniendo los pies firmes.', 'Hold the dumbbell at your chest and squat while keeping your feet planted.'],
  'leg-press': ['Mantén espalda y caderas apoyadas. Baja la plataforma con control y empuja sin bloquear las rodillas.', 'Keep your back and hips supported. Lower the platform with control and press without locking your knees.'],
  'leg-extension': ['Alinea las rodillas con el eje de la máquina. Extiéndelas y baja el rodillo con control.', 'Line your knees up with the machine pivot. Straighten them and lower the pad with control.'],
  romanian: ['Lleva la cadera atrás con las rodillas algo flexionadas y la barra cerca de las piernas.', 'Push your hips back with softly bent knees and keep the bar close to your legs.'],
  'db-romanian': ['Lleva la cadera atrás con las mancuernas cerca de los muslos. Vuelve a erguirte con control.', 'Push your hips back with the dumbbells close to your thighs, then stand with control.'],
  'leg-curl': ['Alinea las rodillas con el eje de la máquina. Flexiónalas para acercar los talones y vuelve despacio.', 'Line your knees up with the pivot. Curl your heels in, then return slowly.'],
  'hip-thrust': ['Apoya la parte alta de la espalda en el banco y eleva la cadera sin arquear la zona lumbar.', 'Rest your upper back on the bench and lift your hips without arching your lower back.'],
  lunge: ['Da un paso hacia delante, baja con control y empuja con el pie delantero para volver.', 'Step forward, lower with control and push through the front foot to return.'],
  'split-squat': ['Mantén los pies en el mismo sitio. Dobla ambas rodillas para bajar y sube con el pie delantero firme.', 'Keep both feet in place. Bend both knees to lower and stand with the front foot planted.'],
  bridge: ['Con los pies apoyados, eleva la cadera hasta alinear hombros, caderas y rodillas.', 'With your feet planted, lift your hips until your shoulders, hips and knees line up.'],
  adduction: ['Junta los muslos con la pelvis apoyada y abre de nuevo despacio.', 'Bring your thighs together with your pelvis supported, then open slowly.'],
  calf: ['Apoya la parte delantera del pie. Eleva y baja los talones con un movimiento controlado de tobillos.', 'Support the balls of your feet and raise and lower your heels with controlled ankle movement.'],
  'calf-body': ['Eleva los talones sin rebotar. Usa un apoyo estable si necesitas equilibrio.', 'Raise your heels without bouncing. Use a steady support for balance if needed.'],
  crunch: ['Acerca las costillas a la pelvis y despega los omóplatos sin tirar del cuello.', 'Move your ribs toward your pelvis and lift the shoulder blades without pulling your neck.'],
  'wood-chop': ['De lado a la polea, lleva el agarre en diagonal con un giro controlado del cuerpo.', 'Standing sideways to the cable, sweep the handle diagonally with a controlled body turn.'],
  'chest-supported-row': ['Mantén el pecho en el banco y lleva los codos hacia atrás al subir las mancuernas.', 'Keep your chest on the bench and draw your elbows back as you lift the dumbbells.'],
  'pec-deck': ['Ajusta el asiento a la altura de los hombros. Junta los brazos delante del pecho y abre despacio.', 'Set the seat so the handles line up with your shoulders. Bring your arms together, then open slowly.'],
  'overhead-cable-triceps': ['Mira en dirección opuesta a la polea y extiende los codos sin mover mucho los brazos.', 'Face away from the cable and straighten your elbows with your upper arms steady.'],
  'knee-raise': ['Con los antebrazos apoyados, lleva las rodillas hacia el tronco sin balancearte.', 'With your forearms supported, bring your knees toward your torso without swinging.'],
  'reverse-pec-deck': ['Con el pecho apoyado, abre los brazos a los lados y vuelve sin encoger los hombros.', 'With your chest supported, open your arms to the sides and return without shrugging.'],
  'preacher-curl': ['Apoya el brazo sobre el banco y flexiona el codo. Baja la mancuerna con control.', 'Support your upper arm on the pad, curl the dumbbell and lower with control.'],
  'seated-leg-curl': ['Alinea las rodillas con el eje. Lleva los talones hacia abajo y atrás sin despegarte del respaldo.', 'Line your knees up with the pivot. Pull your heels down and back while staying against the backrest.'],
  'seated-calf': ['Con las rodillas flexionadas y los antepiés en la plataforma, eleva y baja los talones.', 'With bent knees and the balls of your feet supported, raise and lower your heels.'],
  'low-incline-machine': ['Alinea las asas con el pecho alto. Empuja y vuelve con la espalda apoyada.', 'Line the handles up with your upper chest. Press and return with your back supported.'],
  'low-step-up': ['Pon todo el pie sobre un cajón bajo. Usa el apoyo para equilibrarte y sube con la pierna del cajón.', 'Place your whole foot on a low step. Hold the rail for balance and drive through the leg on the step.'],
  'smith-split-squat': ['Fija la posición de los pies. Baja flexionando ambas rodillas y sube con el talón delantero apoyado.', 'Keep your feet in place. Bend both knees to lower and rise with your front heel planted.'],
  'hammer-curl': ['Con las palmas enfrentadas, sube las mancuernas sin adelantar los codos.', 'Keep your palms facing each other and curl without moving your elbows forward.'],
  'single-cable-lateral': ['Con la polea abajo, eleva el brazo hacia el costado con el codo un poco flexionado.', 'From a low pulley, raise your arm out to the side with a slight bend in the elbow.'],
  'rope-pushdown': ['Mantén los codos pegados al cuerpo y extiéndelos para bajar la cuerda con las palmas enfrentadas.', 'Keep your elbows at your sides and extend them to move the rope down with your palms facing in.'],
  'pallof-press': ['Ponte de lado a la polea. Empuja el agarre al frente sin girar el tronco y vuelve al pecho.', 'Stand sideways to the cable. Press the handle forward without rotating, then return to your chest.'],
  'weighted-plank': ['Apoya los antebrazos con los codos bajo los hombros y mantén el cuerpo alineado durante el tiempo previsto.', 'Place your forearms down with elbows under your shoulders and hold your body in a straight line.'],
  'hip-abduction': ['Siéntate en la máquina con la espalda apoyada y las almohadillas por fuera de las rodillas. Abre las piernas hacia los lados hasta donde puedas sin despegar la cadera del asiento, mantén un segundo y vuelve despacio sin dejar caer el peso. Si la máquina está ocupada, haz caminata lateral con una minibanda sobre las rodillas.', 'Sit in the machine with your back supported and the pads on the outside of your knees. Push your legs out to the sides as far as you can without lifting your hips, hold for a second and return slowly without letting the weight drop. If the machine is busy, do lateral band walks with a mini band above your knees.'],
  'back-extension': ['Ajusta el banco para que la almohadilla quede justo debajo de la cadera, de modo que puedas doblarte por ella. Cruza los brazos sobre el pecho. Baja el tronco doblándote por la cadera con la espalda recta, hasta sentir estiramiento en la parte de atrás de los muslos. Sube apretando los glúteos hasta que el cuerpo quede en línea recta, sin arquear la espalda baja. Primero sin peso; cuando hagas 12 repeticiones con facilidad, sostén un disco contra el pecho.', 'Set the pad just below your hips so you can bend at the hips. Cross your arms over your chest. Lower your torso by hinging at the hips with a flat back until you feel a stretch in the back of your thighs. Rise by squeezing your glutes until your body forms a straight line, without arching your lower back. Start with no weight; once 12 reps feel easy, hold a plate against your chest.'],
  'pogo-jump': ['Basta con el espacio de un tapete. Ponte de pie con los pies a lo ancho de la cadera y los brazos relajados. Salta en el sitio a unos 5–10 cm del suelo, impulsándote solo con los tobillos y con las rodillas casi rectas. Cae sobre la parte delantera del pie y vuelve a saltar enseguida, como si el suelo quemara. Cuenta un salto cada vez que aterrizas. Si pierdes el ritmo o los talones se hunden, para y descansa. Si el gimnasio está lleno, puedes hacerlos al empezar tu próxima corrida, después de calentar.', 'All you need is the space of a mat. Stand with your feet hip-width apart and your arms relaxed. Hop in place about 5–10 cm off the floor, driving only from your ankles with your knees nearly straight. Land on the balls of your feet and bounce straight back up, as if the floor were hot. Count one rep each time you land. Stop and rest if you lose the rhythm or your heels sink. If the gym is crowded, do them at the start of your next run, after warming up.'],
};

// Exercises that have a written cue but no photos yet.
const textOnly = new Set(['pogo-jump', 'hip-abduction', 'back-extension']);
const combined =new Set(['low-step-up', 'smith-split-squat', 'split-squat']);
const photos = new Set(['triceps', 'rope-pushdown']);
const wide = new Set(['bench', 'push-up', 'leg-curl', 'bridge', 'crunch']);

export function exerciseGuide(id, locale) {
  const base = './assets/exercise-guides/';
  const asset = id === 'straight-knee-calf' ? 'calf' : id;
  const cue = cues[id] ?? cues[id === 'leg-press-45' ? 'leg-press' : asset];
  const extension = photos.has(asset) ? 'jpg' : 'webp';
  const single = id === 'weighted-plank' || combined.has(id);
  return {
    images: textOnly.has(id) ? [] : single ?[`${base}${asset}.webp`] : ['start', 'end'].map(frame => `${base}${asset}-${frame}.${extension}`),
    combined: combined.has(id),
    wide: wide.has(id),
    cue: cue?.[locale.startsWith('es') ? 0 : 1],
  };
}
