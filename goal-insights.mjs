import { EXERCISES } from './catalog.mjs';
import { addDays, monday, sessionSets } from './model.mjs';

// What matters for each goal, measured from what the person already logs. Targets are general
// training guidance (e.g. 10–20 weekly sets per muscle for growth, 150–300 active minutes a week
// for health and weight loss); they orient, they don't prescribe.

function weekData(model, today) {
  const start = monday(today);
  const sessions = model.sessions.filter(({ data }) => data.date >= start && data.date <= today);
  const gym = sessions.filter(({ data }) => data.kind === 'gym');
  const sets = gym.flatMap(session => sessionSets(model, session.id).filter(set => !set.data.warmup));
  const gymDays = new Set(gym.filter(session => sessionSets(model, session.id).some(set => !set.data.warmup)).map(({ data }) => data.date)).size;
  const cardio = sessions.filter(({ data }) => data.kind === 'cardio' && data.endedAt);
  const cardioMinutes = cardio.reduce((total, { data }) => total + (data.minutes || 0), 0);
  const gymMinutes = gym.filter(({ data }) => data.endedAt).reduce((total, { data }) => total + (data.minutes || 0), 0);
  const runs = cardio.filter(({ data }) => data.mode === 'run').length;
  const perMuscle = {};
  for (const set of sets) for (const muscle of EXERCISES[set.data.exerciseId]?.primary ?? []) perMuscle[muscle] = (perMuscle[muscle] ?? 0) + 1;
  const plyo = sets.filter(set => EXERCISES[set.data.exerciseId]?.pattern === 'plyo').length;
  return { sets: sets.length, gymDays, cardioMinutes, gymMinutes, runs, perMuscle, plyo };
}

// Change over roughly the last four weeks for a body measurement (kg or cm).
export function measurementChange(model, key, today, days = 28) {
  const points = model.measurements.filter(record => record.data[key] != null && record.data.date <= today).map(record => record.data);
  if (points.length < 2) return null;
  const latest = points.at(-1);
  const since = addDays(latest.date, -days);
  const base = [...points].reverse().find(point => point.date <= since) ?? points[0];
  if (base === latest) return null;
  return Math.round((latest[key] - base[key]) * 10) / 10;
}

export function goalInsights(model, today) {
  const goal = model.profile.goal;
  const week = weekData(model, today);
  const targetDays = model.profile.days?.length || 3;
  const runGoal = model.profile.setup?.runGoal ?? model.profile.onboarding?.runs ?? 0;
  const activeMinutes = Math.round(week.cardioMinutes + week.gymMinutes);
  const days = { label: 'Días de gimnasio', value: week.gymDays, target: targetDays };
  const weight = measurementChange(model, 'weight', today);
  const waist = measurementChange(model, 'waist', today);
  const signed = value => value == null ? null : `${value > 0 ? '+' : ''}${value}`;
  const muscles = Object.values(week.perMuscle).filter(count => count >= 10).length;
  const byGoal = {
    muscle: {
      items: [days, { label: 'Series de trabajo', value: week.sets }, { label: 'Músculos con 10+ series', value: muscles }],
      tip: 'Para ganar músculo, apunta a 10–20 series por grupo a la semana y sube la carga cuando llegues al tope del rango.',
    },
    hybrid: {
      items: [days, { label: 'Corridas', value: week.runs, target: runGoal || null }, { label: 'Minutos de cardio', value: Math.round(week.cardioMinutes) }],
      tip: 'Deja al menos 24 horas entre la sesión de piernas y tu corrida más exigente.',
    },
    athletic: {
      items: [days, { label: 'Series explosivas', value: week.plyo }, { label: 'Minutos de deporte', value: Math.round(week.cardioMinutes) }],
      tip: 'Haz lo explosivo al inicio de la sesión, cuando estás descansado, y con pocas repeticiones de calidad.',
    },
    weight: {
      items: [{ label: 'Minutos activos', value: activeMinutes, target: 150 }, days, { label: 'Peso en 4 semanas', value: signed(weight), unit: 'kg', empty: 'Registra tu peso' }],
      tip: 'La fuerza ayuda a conservar músculo mientras bajas de peso. Suma entre 150 y 300 minutos de actividad a la semana.',
    },
    recomp: {
      items: [days, { label: 'Cintura en 4 semanas', value: signed(waist), unit: 'cm', empty: 'Registra tu cintura' }, { label: 'Peso en 4 semanas', value: signed(weight), unit: 'kg', empty: 'Registra tu peso' }],
      tip: 'En recomposición el peso cambia poco: mira la cintura y que tus cargas sigan subiendo.',
    },
  };
  return { goal, ...(byGoal[goal] ?? byGoal.muscle) };
}

// Body mass index from height (cm) and the latest weight (kg), with the WHO adult categories.
export const BMI_BANDS = [
  { max: 18.5, key: 'under', label: 'Bajo peso', color: '#3b82f6' },
  { max: 25, key: 'normal', label: 'Peso adecuado', color: '#16a34a' },
  { max: 30, key: 'over', label: 'Sobrepeso', color: '#f59e0b' },
  { max: Infinity, key: 'obese', label: 'Obesidad', color: '#dc2626' },
];

export function bmi(heightCm, weightKg) {
  if (!(heightCm >= 100 && heightCm <= 250) || !(weightKg > 0)) return null;
  const value = Math.round(weightKg / (heightCm / 100) ** 2 * 10) / 10;
  return { value, band: BMI_BANDS.find(band => value < band.max) };
}
