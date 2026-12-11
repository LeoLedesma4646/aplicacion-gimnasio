import { EXERCISES } from './catalog.mjs';
import { dateKey, displayWeight } from './model.mjs';
import { t } from './i18n.mjs';
import { routineLabel } from './routine-names.mjs';

const nodes = (element, tag) => [...element.getElementsByTagNameNS('*', tag)];
const first = (element, tag) => nodes(element, tag)[0]?.textContent.trim();
// Average heart rate from the watch's samples, rounded; null when the file has none.
const average = values => { const valid = values.filter(value => value >= 30 && value <= 230); return valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : null; };

function modeFor(value) {
  const sport = (value || '').toLowerCase();
  if (/run|carr/.test(sport)) return 'run';
  if (/bik|cycl|ride|cicl/.test(sport)) return 'bike';
  if (/walk|camin/.test(sport)) return 'walk';
  if (/tennis|tenis/.test(sport)) return 'tennis';
  if (/swim|nataci/.test(sport)) return 'swim';
  if (/hik|sender|trek/.test(sport)) return 'hike';
  if (/surf/.test(sport)) return 'surf';
  if (/yoga/.test(sport)) return 'yoga';
  if (/row|remo/.test(sport)) return 'rowing';
  if (/ski|esqu/.test(sport)) return 'ski';
  return 'other';
}

function segmentDistance(previous, point) {
  const latitude = Number(point.getAttribute('lat'));
  const longitude = Number(point.getAttribute('lon'));
  const previousLat = Number(previous.getAttribute('lat'));
  const previousLon = Number(previous.getAttribute('lon'));
  const toRadians = Math.PI / 180;
  const angle = Math.sin((latitude - previousLat) * toRadians / 2) ** 2
    + Math.cos(latitude * toRadians) * Math.cos(previousLat * toRadians) * Math.sin((longitude - previousLon) * toRadians / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, angle))));
}

function fromTcx(xml) {
  const activities = nodes(xml, 'Activity');
  if (activities.length !== 1) throw Error('Exporta una sola actividad por archivo.');
  const [activity] = activities;
  const laps = nodes(activity, 'Lap');
  const sum = tag => laps.reduce((total, lap) => total + (Number(first(lap, tag)) || 0), 0);
  return { mode: modeFor(activity.getAttribute('Sport')), startedAt: Date.parse(first(activity, 'Id') || laps[0]?.getAttribute('StartTime')),
    seconds: sum('TotalTimeSeconds'), meters: sum('DistanceMeters'),
    heartRate: average(nodes(activity, 'Trackpoint').map(point => Number(first(point, 'Value') ?? NaN))) };
}

function fromGpx(xml) {
  const tracks = nodes(xml, 'trk');
  if (tracks.length !== 1) throw Error('El archivo debe contener una sola actividad con hora de inicio y fin.');
  const [track] = tracks;
  const times = [];
  const beats = [];
  let meters = 0;
  for (const segment of nodes(track, 'trkseg')) {
    let previous = null;
    for (const point of nodes(segment, 'trkpt')) {
      const time = Date.parse(first(point, 'time'));
      if (Number.isFinite(time)) times.push(time);
      const hr = Number(first(point, 'hr'));
      if (Number.isFinite(hr)) beats.push(hr);
      if (previous) meters += segmentDistance(previous, point);
      previous = point;
    }
  }
  const startedAt = times[0];
  return { mode: modeFor(first(track, 'type')), startedAt, seconds: (times.at(-1) - startedAt) / 1000, meters, heartRate: average(beats) };
}

export async function readActivityFile(file, source) {
  if (file.size > 15 * 1024 * 1024) throw Error('El archivo supera los 15 MB. Exporta una sola actividad.');
  const content = await file.text();
  const xml = new DOMParser().parseFromString(content, 'application/xml');
  const root = xml.documentElement.localName;
  if (root !== 'TrainingCenterDatabase' && root !== 'gpx') throw Error('Selecciona un archivo de actividad TCX o GPX válido.');
  const summary = root === 'gpx' ? fromGpx(xml) : fromTcx(xml);
  if (!Number.isFinite(summary.startedAt) || !Number.isFinite(summary.seconds) || summary.seconds <= 0) {
    throw Error('El archivo debe incluir la fecha y la duración del entrenamiento.');
  }
  const minutes = Math.max(1, Math.round(summary.seconds)) / 60;
  if (minutes > 600) throw Error('El prototipo admite actividades de hasta 600 minutos.');
  const km = Math.round(summary.meters / 10) / 100;
  if (Number.isFinite(km) && km > 1000) throw Error('La distancia del archivo supera el rango del prototipo.');
  const fingerprint = new TextEncoder().encode([summary.startedAt, summary.seconds, Math.round(summary.meters)].join('|'));
  const digest = await crypto.subtle.digest('SHA-256', fingerprint);
  const externalId = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return { source, externalId, mode: summary.mode, startedAt: summary.startedAt, minutes,
    date: dateKey(new Date(summary.startedAt)), distance: Number.isFinite(km) && km > 0 ? km : null, heartRate: summary.heartRate ?? null };
}

export function duplicateActivity(existing, candidate) {
  return existing.some(({ data }) => {
    if (data.kind !== 'cardio' || !data.source) return false;
    if (data.externalId === candidate.externalId) return true;
    if (data.date !== candidate.date || data.mode !== candidate.mode || Math.abs(data.startedAt - candidate.startedAt) > 3 * 60000) return false;
    const closeTime = Math.abs(data.minutes - candidate.minutes) <= Math.max(3, candidate.minutes * 0.08);
    const closeDistance = !data.distance || !candidate.distance || Math.abs(data.distance - candidate.distance) <= Math.max(0.2, candidate.distance * 0.08);
    return closeTime && closeDistance;
  });
}

export function stravaSummary(session, sets, units, includeDetails) {
  const activeSets = sets.filter(({ data }) => !data.warmup);
  const lines = [routineLabel(session.data.title),`${session.data.minutes ? `${session.data.minutes} min · ` : ''}${t('{n} series de trabajo', { n: activeSets.length })}`];
  for (const entry of session.data.entries) {
    const completed = activeSets.filter(({ data }) => data.entryId === entry.id);
    if (!completed.length) continue;
    const detail = includeDetails ? completed.map(({ data }) => `${displayWeight(data.weight, units)} ${units} × ${data.reps}${EXERCISES[data.exerciseId]?.timed ? ' s' : ''}`).join(', ')
      : t(completed.length === 1 ? '{n} serie' : '{n} series', { n: completed.length });
    lines.push(`${t(EXERCISES[entry.exerciseId]?.name ?? entry.exerciseId)}: ${detail}`);
  }
  return lines.join('\n');
}
