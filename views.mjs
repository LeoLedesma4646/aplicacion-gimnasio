import { anatomy } from './anatomy.mjs';
import { CARDIO, CARDIO_POPULAR, EQUIPMENT, EXERCISES, GOALS, MUSCLES } from './catalog.mjs';
import { currentLocale, t } from './i18n.mjs';
import { exerciseGuide } from './exercise-guides.mjs';
import { routineLabel } from './routine-names.mjs';
import { activeMs, clock, idleMinutes, pauseState, restLeft } from './session-timer.mjs';
import { BMI_BANDS, bmi, goalInsights } from './goal-insights.mjs';
import {
  DAY_NAMES, FULL_BODY_DAYS, activityCalendar, addDays, athleticLabel, cardioLabel, dayIndex, displayWeight, exerciseHistory, formatDate, fullBodyRoutines,
  exertionLoad, exerciseTrends, monday, muscleWork, planSettings, progressPeriods, progression, quickExercises, sessionCompletion, sessionSets, settings,
  latestWeightReference, previousExerciseSessions, routineDay, seriesReference, weeklyRoutineCompletion,
} from './model.mjs';

const paths = {
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  history: '<path d="M12 8v5l3 2M3 12a9 9 0 1 1 2 5.7M3 17v-5h5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  user: '<circle cx="12" cy="8" r="3.3"/><path d="M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  dumbbell: '<path d="m5 14 5 5m-7-2 4 4m7-16 5 5m-2-7 4 4m-13 9 8-8"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  pencil: '<path d="M12 20h9m-4.5-16.5 4 4-11 11-5 1 1-5zM14 6l4 4"/>',
  tune: '<path d="M4 7h16M4 17h16"/><circle fill="currentColor" stroke="none" cx="9" cy="7" r="2.2"/><circle fill="currentColor" stroke="none" cx="15" cy="17" r="2.2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sync: '<path d="M20 7v5h-5M4 17v-5h5m10.6-1a8 8 0 0 0-13-5M4.4 13a8 8 0 0 0 13 5"/>',
  chart: '<path d="m3 17 6-6 4 4 7-9m-5 0h5v5"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  minus: '<path d="M5 12h14"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 10a4 4 0 0 1-1 8z"/><path d="m9.5 13.5 2 2 3.5-3.5"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 17.5h2"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4m0 3v.01"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1"/><path d="M16 4.5a3 3 0 0 1 0 6m2.5 3.7A5 5 0 0 1 21 19v1"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.5m-7.6 6.9 7.6 4.5"/>',
  flame: '<path d="M12 22c4 0 7-2.7 7-6.6 0-3.1-1.9-5.5-3.6-7.3.1 1.9-.6 3.4-2 4.1.3-3.6-1.7-6.9-4.4-9.2.2 3.2-1.4 5.3-2.9 7.2C4.9 11.9 5 13.3 5 15.4 5 19.3 8 22 12 22z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
};

export const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;

export const safe = value => String(value ?? '').replace(/[&<>"']/g, letter => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[letter]);
export const tx = (key, values) => safe(t(key, values));
const mark = value => value ? ' checked' : '';
const selected = value => value ? ' selected' : '';
export const option = (value, label, current) => `<option value="${safe(value)}"${selected(value === current)}>${safe(t(label))}</option>`;
export const count = (value, singular, plural = `${singular}s`) => t(`{n} ${value === 1 ? singular : plural}`, { n: formatNumber(value) });

export function button(label, action, options = {}) {
  const { variant = '', symbol = '', attrs = '', disabled = false, iconOnly = false } = options;
  return `<button type="button" class="btn ${variant}${iconOnly ? ' icon-only' : ''}" data-action="${action}"${iconOnly ? ` aria-label="${safe(t(label))}" title="${safe(t(label))}"` : ''}${disabled ? ' disabled' : ''} ${attrs}>${symbol ? icon(symbol) : ''}${iconOnly ? '' : safe(t(label))}</button>`;
}

export function nav(page) {
  return [['hoy', 'Hoy', 'home'], ['plan', 'Plan', 'calendar'], ['progreso', 'Mi progreso', 'chart'], ['historial', 'Historial', 'history'], ['comunidad', 'Comunidad', 'users']].map(([id, label, symbol]) => `
    <a class="nav-link" href="#${id}"${id === page || page === 'sesion' && id === 'hoy' || (page === 'rutina' || page === 'post') && id === 'comunidad' ? ' aria-current="page"' : ''}>${icon(symbol)}<span>${safe(t(label))}</span></a>`).join('');
}

export function chrome(page, user, sync, authPhase) {
  const name = user?.displayName?.split(' ')[0] || t('Mi cuenta');
  return {
    nav: nav(page),
    sidebar: `<button class="nav-link" type="button" data-action="account">${icon('user')}${user ? safe(name) : safe(t('Cuenta y acceso'))}</button>`,
    breadcrumb: `<span class="muted">${tx('Entrenamiento')}</span>${icon('chevron')}<span>${tx({ hoy: 'Hoy', plan: 'Plan semanal', progreso: 'Mi progreso', historial: 'Historial', sesion: 'Sesión en curso', comunidad: 'Comunidad', rutina: 'Comunidad', post: 'Comunidad' }[page])}</span>`,
    actions: `<button class="sync ${sync.tone}" type="button" data-action="sync" aria-label="${tx(sync.label)}" title="${tx(sync.label)}">${icon({ ok: 'cloud', error: 'alert' }[sync.tone] ?? 'phone')}<span class="sync-label">${tx(sync.label)}</span></button>
      ${user ? `<button class="btn outline icon-only" data-action="account" aria-label="${tx('Cuenta de {name}', { name })}"><span class="avatar">${safe(name[0])}</span></button>`
      : button('Entrar', 'google', { variant: 'outline', disabled: authPhase === 'starting' })}`,
  };
}

export function weekStrip(plan, today, selectedDate) {
  const start = monday(today);
  return `<div class="week-strip" aria-label="${tx('Semana actual')}">${plan.filter(day => day.date >= start && day.date < addDays(start, 7)).map(day => `
    <button type="button" class="week-day ${day.status === 'scheduled' ? 'planned' : day.status}${day.date === today ? ' now' : ''}" data-action="pick-day" data-date="${day.date}" aria-label="${safe(formatDate(day.date))}, ${tx(day.status === 'scheduled' ? 'Sesión programada' : day.title)}" aria-pressed="${day.date === selectedDate}">
      <span>${formatDate(day.date, { weekday: 'short' }).replace('.', '')}</span><strong>${Number(day.date.slice(-2))}</strong><span class="day-mark"></span>
    </button>`).join('')}</div>`;
}

function zonesFor(entries) {
  const zones = {};
  for (const { exerciseId: id, sets: series } of entries) {
    const exercise = EXERCISES[id];
    if (!exercise) continue;
    for (const [muscles, type] of [[exercise.primary, 'direct'], [exercise.secondary, 'secondary']]) {
      for (const muscle of muscles) {
        const item = zones[muscle] ??= { direct: 0, secondary: 0, exercises: {} };
        item[type] += series;
        const detail = item.exercises[id] ??= { direct: 0, secondary: 0 };
        detail[type] += series;
      }
    }
  }
  return zones;
}

function atlas(model, zones, state, { selected = '', selection, scope = 'main' } = {}) {
  return `<div class="figures">${[['front', 'Frente'], ['back', 'Espalda']].map(([view, label]) => {
    const active = selected && selection?.view === view;
    const labelState = active ? `style="--muscle-label-top: ${selection.top}%"` : 'hidden';
    return `<figure data-view="${view}">${anatomy(view, zones, active ? selected : '', state, model.profile.setup?.sex, scope)}<figcaption>${tx(label)}</figcaption>
      <span class="muscle-label" aria-hidden="true" ${labelState}>${active ? safe(muscleName(selected)) : ''}</span></figure>`;
  }).join('')}</div>
    <div class="legend"><span><i class="swatch ${state}"></i>${tx('Trabajo directo')}</span><span><i class="swatch ${state} secondary"></i>${tx('Trabajo secundario')}</span></div>`;
}

export function mapPanel({ model, plan, today, planDate, map }) {
  const planned = map.mode === 'planned';
  const day = map.range === 'today' ? plan.find(item => item.date === today && item.status === 'scheduled')
    : map.range === 'tomorrow' ? plan.find(item => item.date === addDays(today, 1) && item.status === 'scheduled')
      : map.range === 'date' ? plan.find(item => item.date === planDate && item.status === 'scheduled')
        : plan.find(item => item.status === 'scheduled' && item.date >= today);
  const workStart = map.range === 'week' ? monday(today) : map.range === 'date' ? planDate : today;
  const zones = planned ? zonesFor((day?.exerciseIds ?? []).filter(id => EXERCISES[id]).map(id =>
    ({ exerciseId: id, sets: planSettings(EXERCISES[id], model.profile, day).sets }))) : muscleWork(model, workStart, map.range === 'date' ? planDate : today);
  const state = planned ? 'planned' : 'worked';
  const zone = map.selected ? zones[map.selected] : null;
  const next = plan.find(item => item.status === 'scheduled' && item.date >= today);
  let detail = planned ? (day ? t('Previsto para el {date}.', { date: formatDate(day.date) })
    : next ? t('Descanso. La próxima sesión es el {date}.', { date: formatDate(next.date) }) : t('Elige un día en el plan para programar una sesión.'))
    : t(Object.keys(zones).length ? 'Toca un músculo para ver sus ejercicios y series.' : 'Las series de trabajo registradas aparecerán en el mapa.');
  if (map.selected && !zone) detail = t(planned ? 'Sin trabajo previsto para esta zona.' : 'Sin series de trabajo registradas en este periodo.');
  return `<section class="panel map-panel" aria-labelledby="map-title">
    <div class="panel-head"><div><h2 id="map-title">${safe(t('Mapa muscular'))}</h2><p class="small muted">${safe(t(planned ? 'Trabajo programado' : 'Trabajo registrado'))}</p></div></div>
    <div class="map-controls"><div class="segmented" aria-label="${tx('Vista muscular')}">
      <button type="button" data-action="map-mode" data-mode="worked" aria-pressed="${!planned}">${safe(t('Hecho'))}</button>
      <button type="button" data-action="map-mode" data-mode="planned" aria-pressed="${planned}">${safe(t('Plan'))}</button>
    </div><select class="map-date" id="map-range" aria-label="${tx('Periodo del mapa muscular')}">
      ${option('today', 'Hoy', map.range)}${planned ? option('tomorrow', 'Mañana', map.range) + option('next', 'Próxima sesión', map.range) : option('week', 'Esta semana', map.range)}${map.range === 'date' ? option('date', formatDate(planDate, { day: 'numeric', month: 'short' }), map.range) : ''}
    </select></div>
    ${atlas(model, zones, state, map)}
    <div class="map-detail" aria-live="polite">${map.selected ? `<h3>${safe(muscleName(map.selected))}</h3>` : ''}
      ${zone ? `<ul class="simple-list">${Object.entries(zone.exercises).map(([id, amount]) => `<li class="row small"><span>${tx(EXERCISES[id].name)}</span><span class="muted">${count(amount.direct || amount.secondary, amount.direct ? 'serie directa' : 'serie secundaria', amount.direct ? 'series directas' : 'series secundarias')}</span></li>`).join('')}</ul>` : `<p class="small muted">${safe(detail)}</p>`}
    </div></section>`;
}

function routineList(model) {
  return model.routines.length ? `<ul class="routine-list simple-list">${model.routines.map(routine => `<li class="row">
    <div><h3><button type="button" class="routine-link" data-action="routine-view" data-id="${routine.id}">${safe(routineLabel(routine.data.title))}</button></h3><p class="small muted">${count(routine.data.entries.length, 'ejercicio')}</p></div>
    ${button('Ver rutina', 'routine-view', { variant: 'soft', attrs: `data-id="${routine.id}"` })}
    </li>`).join('')}</ul>` : `<p class="empty">${tx('Guarda una sesión como rutina para repetirla con sus ejercicios y rangos.')}</p>`;
}

export function routinePreview(routine, model) {
  const entries = routine.data.entries.filter(entry => EXERCISES[entry.exerciseId]).map(entry =>
    ({ ...entry, target: entry.target ?? settings(EXERCISES[entry.exerciseId], model.profile) }));
  const attrs = `data-id="${routine.id}"`;
  const usual = usualMinutes(model, routine.data.title);
  const origin = routine.data.basedOn ? `<p class="small muted">${tx('Basada en la rutina de {name}', { name: routine.data.basedOn.owner })}</p>` : '';
  return `${origin}${usual ? `<p class="routine-duration">${icon('clock')}${tx('Suele tomarte {n} min', { n: usual })}</p>` : ''}
    ${atlas(model, zonesFor(entries.map(entry => ({ exerciseId: entry.exerciseId, sets: entry.target.sets }))), 'planned', { scope: 'routine' })}
    <ol class="simple-list">${entries.map(entry => `<li class="row"><div><strong>${tx(EXERCISES[entry.exerciseId].name)}</strong>
      ${entry.target.note ? `<p class="small muted">${safe(entry.target.note)}</p>` : ''}</div><span>${safe(targetText(entry.target, EXERCISES[entry.exerciseId]))}</span></li>`).join('')}</ol>
    <div class="dialog-actions routine-actions">${button('Iniciar sesión de rutina', 'routine-start', { symbol: 'dumbbell', attrs })}${button(routine.data.shared ? 'Editar publicación' : 'Publicar rutina', 'routine-publish', { variant: 'outline', symbol: 'share', attrs })}${routine.data.shared ? `<a class="btn outline" href="#rutina/${safe(routine.data.shared)}">${icon('users')}${tx('Ver publicación')}</a>` : ''}${button('Editar rutina', 'routine-edit', { variant: 'outline', attrs })}
    ${button('Eliminar rutina', 'remove-record', { variant: 'danger', attrs })}</div>`;
}

// Median of the last six finished sessions of this routine (or of its weekday under an older name).
function usualMinutes(model, title) {
  const day = routineDay(title);
  const done = model.sessions.filter(({ data }) => data.kind === 'gym' && data.endedAt && data.minutes >= 5
    && (data.title === title || day >= 0 && routineDay(data.title) === day)).slice(0, 6).map(({ data }) => data.minutes).sort((a, b) => a - b);
  return done.length >= 2 ? Math.round(done[Math.floor(done.length / 2)]) : null;
}

function targetText(target, exercise) {
  const range = target.min === target.max ? target.min : `${target.min}–${target.max}`;
  return `${target.sets} × ${range}${exercise.timed ? ` ${t('s')}` : ''}`;
}

// Bodyweight exercises logged without extra load read "Bodyweight" instead of "0 kg".
function loadText(data, units) {
  return !data.weight && EXERCISES[data.exerciseId]?.equipment === 'body' ? t('Peso corporal') : `${displayWeight(data.weight, units)} ${units}`;
}

function seriesValue(data, units) {
  return `${loadText(data, units)} × ${data.reps}${EXERCISES[data.exerciseId]?.timed ? ` ${t('s')}` : ''}`;
}

function setsSummary(sets, units) {
  const first = sets[0];
  return sets.every(set => set.weight === first.weight && set.reps === first.reps)
    ? `${sets.length} × ${first.reps}${EXERCISES[first.exerciseId]?.timed ? ` ${t('s')}` : ''} · ${loadText(first, units)}`
    : sets.map(set => seriesValue(set, units)).join(' / ');
}

// Progressive overload, quietly: one line above the first set with a "Use" link that fills the
// form. Only when the history supports a change (more load, more reps or less load).
function overloadHint(model, exercise, target, sessionId, units) {
  const goal = { ...settings(exercise, model.profile), ...target };
  const suggestion = progression(model, exercise, goal, sessionId);
  if (!suggestion || !['load', 'reps', 'reduce'].includes(suggestion.kind) || suggestion.weight == null) return '';
  if (readinessLight(model) && suggestion.kind !== 'reduce') return '';
  const weight = displayWeight(suggestion.weight, units);
  const text = {
    load: t('Hoy puedes subir a {weight} {unit} × {reps}', { weight: formatNumber(weight), unit: units, reps: suggestion.reps }),
    reps: t('Con {weight} {unit}, intenta {reps} repeticiones', { weight: formatNumber(weight), unit: units, reps: suggestion.reps }),
    reduce: t('Prueba {weight} {unit} para volver al rango', { weight: formatNumber(weight), unit: units }),
  }[suggestion.kind];
  return `<p class="overload-hint" title="${tx(suggestion.reason)}">${icon('chart')}<span>${safe(text)}</span>
    <button type="button" class="link-button" data-action="use-overload" data-weight="${weight}" data-reps="${suggestion.reps}">${tx('Usar')}</button></p>`;
}

const readinessLight = model => {
  const today = model.recovery[new Date().toISOString().slice(0, 10)];
  return today ? today.energy <= 1 || today.soreness >= 2 : false;
};

function seriesLogger({ model, current, today, exercise, entryId, target, sets, draft, quick = false, compact = false, blocked = false, warmup = '' }) {
  const units = model.profile.units;
  const position = sets.filter(item => !item.data.warmup).length + 1;
  const reference = latestWeightReference(model, exercise.id, current?.data.date ?? today);
  const earlierSessions = previousExerciseSessions(model, exercise.id, current, today);
  const history = reference ? earlierSessions.filter(({ session }) => session.data.date >= reference.date) : earlierSessions;
  const { latest, match, set } = seriesReference(history, position);
  const fallback = !latest ? sets.findLast(item => !item.data.warmup)?.data : null;
  const source = set ?? fallback;
  const initial = !latest && !source ? reference : null;
  const referenceWeight = initial ? displayWeight(initial.weight, units) : null;
  const weight = draft?.weight ?? (source ? displayWeight(source.weight, units) : referenceWeight ?? (exercise.equipment === 'body' && !exercise.timed ? 0 : ''));
  const reps = draft?.reps ?? source?.reps ?? target?.min ?? '';
  const previous = latest?.sets.at(-1);
  const uniformWeight = latest?.sets.every(item => item.weight === previous.weight);
  const earlier = match && match !== latest;
  const previousText = set ? t('Anterior · {set}', { set: seriesValue(set, units) })
    : latest ? t('Sin referencia para esta serie')
      : fallback ? t('Esta sesión · {set}', { set: seriesValue(fallback, units) })
        : initial ? t('WhatsApp · {weight} {unit}', { weight: formatNumber(referenceWeight), unit: units }) : t('Primera vez');
  const workTarget = target?.sets;
  const title = workTarget && position <= workTarget ? t('Serie {n} de {target}', { n: position, target: workTarget }) : t('Serie {n}', { n: position });
  const attrs = `data-exercise="${exercise.id}" data-current="${current?.id ?? ''}" data-date="${today}"`;
  const label = 'Registrar serie';
  const weightStep = Number(displayWeight(exercise.step || target?.step || 2.5, units)) || 1;
  const hint = position === 1 && !exercise.timed ? overloadHint(model, exercise, target, current?.id, units) : '';
  return `${hint}<div class="logger-meta">
    <div><strong>${safe(title)}</strong><span class="logger-reference">${safe(previousText)}${earlier ? ` · ${safe(formatDate(match.session.data.date, { day: 'numeric', month: 'short' }))}` : ''}</span>
      ${initial?.detail ? `<span class="logger-reference">${safe(initial.detail)}</span>` : ''}</div>
    <div class="logger-actions">${button('Ver técnica', 'exercise-guide', { variant: 'outline', attrs: `data-id="${exercise.id}"` })}
      ${button('Alternativas', 'exercise-alternatives', { variant: 'outline', symbol: 'sync', attrs: `data-id="${exercise.id}" data-entry="${entryId}" data-quick="${quick}"` })}
      ${button('Historial', 'exercise-history', { variant: 'outline', symbol: 'history', attrs })}</div></div>
    ${latest && !latest.sets[position - 1] ? `<div class="logger-carry row"><span>${safe(formatDate(latest.session.data.date, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${safe(setsSummary(latest.sets, units))}</span>
    ${uniformWeight ? button(t('Usar {weight} {unit}', { weight: displayWeight(previous.weight, units), unit: units }), 'use-history-weight', { variant: 'soft', attrs: `data-entry="${entryId}" data-weight="${displayWeight(previous.weight, units)}" data-quick="${quick}"` }) : ''}</div>` : ''}
    <form class="set-form logger-form${quick ? ' quick-form' : ''}" data-form="${quick ? 'quick-set' : 'set'}" data-entry="${entryId}" data-position="${position}" aria-label="${safe(quick ? t('Serie {n}', { n: position }) : title)}">
      <label class="field">${tx('Peso ({unit})', { unit: units })}<span class="stepper">${stepButton('weight', -weightStep, 'Quitar peso', 'minus')}<input name="weight" type="number" inputmode="decimal" min="0" max="${units === 'kg' ? 1000 : 2204.62}" step="any" value="${safe(weight)}" required>${stepButton('weight', weightStep, 'Sumar peso', 'plus')}</span></label>
      <label class="field">${tx(exercise.timed ? 'Segundos' : quick ? 'Repeticiones' : 'Reps')}<span class="stepper">${stepButton('reps', exercise.timed ? -5 : -1, exercise.timed ? 'Quitar 5 segundos' : 'Quitar una repetición', 'minus')}<input name="reps" type="number" inputmode="numeric" min="1" max="500" value="${safe(reps)}" required>${stepButton('reps', exercise.timed ? 5 : 1, exercise.timed ? 'Sumar 5 segundos' : 'Sumar una repetición', 'plus')}</span></label>
      <button class="btn" type="submit"${blocked ? ' disabled' : ''}>${icon('check')}${tx(label)}</button>${warmup}
    </form>`;
}

const QUICK_VISIBLE = 5;

function stepButton(field, delta, label, symbol) {
  return `<button type="button" class="step" data-action="step" data-field="${field}" data-delta="${delta}" aria-label="${tx(label)}" title="${tx(label)}">${icon(symbol)}</button>`;
}

function quickLog({ model, session, today, quickId, quickDraft, quickAll }) {
  const choices = quickExercises(model);
  if (quickId && !choices.includes(quickId)) choices.unshift(quickId);
  const current = session ?? model.sessions.find(record => record.data.kind === 'gym' && record.data.date === today);
  const sets = current ? sessionSets(model, current.id) : [];
  const blocked = session && session.data.date !== today;
  return `<section class="panel quick-panel" aria-labelledby="quick-title">
    <div class="panel-head"><h2 id="quick-title">${tx('Ejercicios frecuentes')}</h2>
      ${button('Elegir ejercicios frecuentes', 'frequent', { variant: 'outline', symbol: 'tune', iconOnly: true })}</div>
    ${button('Buscar ejercicio', 'quick-search', { variant: 'soft quick-search', symbol: 'search' })}
    ${blocked ? `<p class="week-note">${tx('Finaliza la sesión anterior para registrar series de hoy.')}</p>` : ''}
    ${choices.length ? `<ul class="quick-list">${choices.slice(0, quickAll ? choices.length : QUICK_VISIBLE).map(id => {
      const expanded = quickId === id;
      const entries = sets.filter(record => record.data.exerciseId === id);
      const units = model.profile.units;
      const work = entries.filter(item => !item.data.warmup);
      const recent = work.at(-1)?.data;
      const exercise = EXERCISES[id];
      const target = current?.data.entries.find(item => item.exerciseId === id)?.target
        ?? model.routines.flatMap(item => item.data.entries).find(item => item.exerciseId === id)?.target;
      return `<li class="quick-item"><div class="row"><div><strong>${safe(t(exercise.name))}</strong>${recent ? `<p class="small muted">${work.length} · ${safe(seriesValue(recent, units))}</p>` : ''}</div>
        ${button(expanded ? 'Cerrar' : 'Agregar serie', 'quick-pick', { variant: 'outline', symbol: expanded ? 'up' : 'plus', attrs: `data-id="${id}" aria-expanded="${expanded}"` })}</div>
        ${expanded ? `${seriesLogger({ model, current, today, exercise, entryId: id, sets: entries, draft: quickDraft, quick: true, blocked, target: exercise.timed ? target ?? settings(exercise, model.profile) : target })}${setRows(entries, units)}` : ''}</li>`;
    }).join('')}</ul>${choices.length > QUICK_VISIBLE ? button(quickAll ? 'Ver menos' : t('Ver todos ({n})', { n: choices.length }), 'quick-all', { variant: 'subtle quick-more', symbol: quickAll ? 'up' : 'down' }) : ''}` : ''}
  </section>`;
}

export const MEASUREMENTS = {
  weight: ['Peso corporal (kg)', 30, 250],
  waist: ['Cintura (cm)', 40, 200],
  hip: ['Cadera (cm)', 50, 200],
  chest: ['Pecho (cm)', 50, 200],
  arm: ['Brazo (cm)', 15, 70],
  thigh: ['Muslo (cm)', 25, 100],
  bodyFat: ['Grasa corporal (%)', 3, 60],
};

const formatNumber = value => new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 2 }).format(value);

// Alternatives that train the same muscles: shared primary muscles weigh most, then overlap with
// secondary ones; equipment the person has and that most gyms have comes first.
const COMMON_EQUIPMENT = { machine: 3, cable: 3, dumbbell: 3, body: 2, bar: 1 };
export function exerciseAlternatives(id, equipment = Object.keys(COMMON_EQUIPMENT), limit = 8) {
  const base = EXERCISES[id];
  if (!base) return [];
  const overlap = (a, b) => a.filter(muscle => b.includes(muscle)).length;
  return Object.values(EXERCISES).filter(item => item.id !== id && !item.timed === !base.timed)
    .map(item => {
      const primary = overlap(base.primary, item.primary);
      const score = primary * 4 + overlap(base.primary, item.secondary) + overlap(base.secondary, item.primary) + overlap(base.secondary, item.secondary) * 0.5
        - Math.abs(item.primary.length - base.primary.length) * 0.5 + (equipment.includes(item.equipment) ? 1 : -2) + (COMMON_EQUIPMENT[item.equipment] ?? 0) * 0.3
        + (item.pattern === base.pattern ? 1 : 0);
      return { item, primary, score };
    })
    .filter(({ primary }) => primary > 0)
    .sort((a, b) => b.score - a.score).slice(0, limit).map(({ item }) => item);
}

export function alternativesPanel(model, id, selectedId, attrs) {
  const base = EXERCISES[id];
  const options = exerciseAlternatives(id, model.profile.equipment);
  if (!options.length) return `<p class="empty">${tx('No encontramos alternativas para este ejercicio.')}</p>`;
  const chosen = options.find(item => item.id === selectedId) ?? options[0];
  const figure = (exercise, heading) => `<div class="alt-figure"><p class="small muted">${tx(heading)}</p><strong>${tx(exercise.name)}</strong>
    ${atlas(model, zonesFor([{ exerciseId: exercise.id, sets: 1 }]), 'worked', { scope: `alt-${exercise.id}` })}</div>`;
  return `<p class="small muted">${tx('Ejercicios que trabajan los mismos músculos, primero los de equipo más común.')}</p>
    <div class="alt-compare">${figure(base, 'Ahora')}${figure(chosen, 'Alternativa')}</div>
    <ul class="alt-list">${options.map(item => `<li><button type="button" class="alt-option" data-action="exercise-alternatives" data-id="${id}" data-pick="${item.id}" ${attrs} aria-pressed="${item === chosen}">
      <span><strong>${tx(item.name)}</strong><small>${tx(EQUIPMENT[item.equipment])} · ${safe(item.primary.map(muscle => muscleName(muscle)).join(', '))}</small></span>${item === chosen ? icon('check') : ''}</button></li>`).join('')}</ul>
    <div class="dialog-actions">${button('Usar esta alternativa', 'alternative-use', { symbol: 'sync', attrs: `data-id="${chosen.id}" data-from="${id}" ${attrs}` })}</div>`;
}

export function techniquePanel(exercise) {
  const { images, combined, wide, cue } = exerciseGuide(exercise.id, currentLocale());
  const poses = images.length > 1 ? ['Inicio', 'Final'] : [combined ? 'Inicio y final' : 'Posición'];
  return `<div class="technique-panel"><div class="technique-images${images.length === 1 ? ' single' : wide ? ' wide' : ''}">
    ${images.map((src, index) => `<figure><img src="${src}" alt="${tx(exercise.name)} · ${tx(poses[index])}" decoding="async">
      ${combined ? `<figcaption class="technique-pair"><span>${tx('Inicio')}</span><span>${tx('Final')}</span></figcaption>` : `<figcaption>${tx(poses[index])}</figcaption>`}</figure>`).join('')}</div>
    ${cue ? `<p>${safe(cue)}</p>` : ''}</div>`;
}

function weightChart(points) {
    const range = points.slice(-40);
    if (!range.length) return '';
    const last = range.at(-1);
    const dates = range.map(item => Date.parse(item.date));
    const values = range.map(item => item.weight);
    const min = Math.max(0, Math.min(...values) - .5);
    const max = Math.max(...values) + .5;
    const first = dates[0];
    const span = dates.at(-1) - first;
    const coordinates = values.map((value, index) => [span ? 43 + 262 * (dates[index] - first) / span : 174, 82 - 65 * (value - min) / (max - min)]);
    return `<svg class="weight-chart" viewBox="0 0 320 94" aria-hidden="true">
      <path d="M43 17h262M43 49.5h262M43 82h262" class="chart-grid"/>
      ${[[max, 17], [(min + max) / 2, 49.5], [min, 82]].map(([value, y]) =>
        `<text x="38" y="${y}" class="chart-label">${formatNumber(value)}</text>`).join('')}
      <polyline points="${coordinates.map(point => point.join(',')).join(' ')}" class="chart-line"/>
      ${coordinates.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" />`).join('')}</svg>
      <div class="chart-dates" dir="ltr"><span>${safe(formatDate(range[0].date, { day: 'numeric', month: 'short' }))}</span>${span ? `<span>${safe(formatDate(last.date, { day: 'numeric', month: 'short' }))}</span>` : ''}</div>`;
}

function trainingProgress(label, done, target) {
  return target ? `<progress max="${target}" value="${Math.min(target, done)}" aria-label="${safe(label)}"></progress>` : '';
}

function periodSession(model, session, open) {
  const { id, data } = session;
  const result = data.kind === 'gym' ? sessionCompletion(model, session) : null;
  const completion = result?.percent == null ? '' : `${formatNumber(result.percent)}%`;
  const summary = result ? (completion || t('Sin meta de series')) : activityDetails(data);
  return `<details class="progress-session" data-history="${id}"${open ? ' open' : ''}><summary><span>${titleOfSession(data)}</span><strong>${safe(summary)}</strong></summary>
    <div class="progress-session-body">${result ? `
      ${trainingProgress(t('Series de la sesión'), result.completed, result.target)}
      ${result.entries.length ? `<ul class="simple-list progress-exercises">${result.entries.map(entry => {
        const name = t(EXERCISES[entry.exerciseId]?.name ?? entry.exerciseId);
        const percent = entry.target ? Math.min(100, Math.round(entry.done * 100 / entry.target)) : null;
        const sets = entry.target ? t('{done} de {target} series', { done: entry.done, target: entry.target }) : count(entry.done, 'serie');
        return `<li><div class="row"><button type="button" class="routine-link" data-action="exercise-trend" data-id="${entry.exerciseId}">${safe(name)}</button>
          <span class="small muted">${safe(sets)}${percent === null ? '' : ` · ${formatNumber(percent)}%`}</span></div>
          ${trainingProgress(name, entry.done, entry.target)}
          ${!entry.done ? `<p class="small muted">${tx(data.endedAt ? 'Sin series de trabajo registradas' : 'Pendiente')}</p>` : ''}
          ${setRows(entry.sets, model.profile.units)}</li>`;
      }).join('')}</ul>` : `<p class="empty">${tx('Esta sesión todavía no tiene ejercicios.')}</p>`}
      ` : `<p>${safe(activityDetails(data))}</p>`}
      ${sessionHistoryActions(session)}
    </div></details>`;
}

function periodDetail(period, kind, view) {
  const { model, today, plan, openHistory } = view;
  return `<section class="panel period-detail" id="period-detail" tabindex="-1" aria-labelledby="period-title"><div class="panel-head"><h2 id="period-title">${tx(kind === 'week' ? 'Detalle de la semana' : 'Detalle del mes')}</h2>
    ${button('Cerrar detalle', 'close-period', { variant: 'outline', symbol: 'close', iconOnly: true })}</div>
    ${period.groups.map(group => {
      const dates = [];
      for (let day = group.from; day <= group.to; day = addDays(day, 1)) dates.push(day);
      const content = `<ul class="period-days">${dates.map(day => {
        const sessions = group.sessions.filter(record => record.data.date === day);
        const scheduled = plan.some(record => record.date === day && record.status === 'scheduled');
        const label = day === today ? t('Hoy') : formatDate(day, { weekday: 'long', day: 'numeric', month: 'short' });
        return `<li><h3>${safe(label)}</h3>
          ${sessions.length ? sessions.map(record => periodSession(model, record, openHistory.has(record.id))).join('') :
            `<p class="small muted">${tx(scheduled ? 'Sesión programada' : day > today ? 'Fecha próxima' : 'Sin actividad registrada')}</p>`}</li>`;
      }).join('')}</ul>`;
      if (kind === 'week') return content;
      const options = { day: 'numeric', month: 'short' };
      return `<details class="period-week"${group.from <= today && group.to >= today ? ' open' : ''}><summary>
        <span>${tx('Del {start} al {end}', { start: formatDate(group.from, options), end: formatDate(group.to, options) })}</span>
        <strong>${group.done}/${group.target} · ${tx('Visitas de gimnasio')}</strong></summary>${content}</details>`;
    }).join('')}</section>`;
}

export function exerciseTrend(trend, model) {
  const units = model.profile.units;
  const points = trend.points.map(point => ({ ...point, weight: displayWeight(point.weight, units) }));
  const zones = zonesFor([{ exerciseId: trend.id, sets: 1 }]);
  return `${atlas(model, zones, 'worked', { scope: 'trend' })}
    <p class="small muted">${safe(Object.keys(zones).map(id => t(`Músculo: ${MUSCLES[id]}`).replace(/^Músculo: /, '')).join(' · '))}</p>
    <h3>${tx('Carga máxima por día')} (${units})</h3>
    ${points.length ? `${weightChart(points)}
      <p class="small muted">${tx('Cada punto muestra la serie de trabajo con mayor carga del día. Compara también sus repeticiones.')}</p>
      <ul class="simple-list trend-values">${points.slice().reverse().map(point =>
        `<li class="row"><span>${safe(formatDate(point.date, { year: 'numeric', day: 'numeric', month: 'short' }))}</span>
          <strong>${formatNumber(point.weight)} ${units} × ${EXERCISES[trend.id].timed ? `${point.reps} ${t('s')}` : count(point.reps, 'repetición', 'repeticiones')}</strong></li>`).join('')}</ul>`
      : `<p class="empty">${tx('Registra una serie de trabajo para ver tu progreso en este ejercicio.')}</p>`}
    ${points.length ? `<h3 class="exercise-history-title">${tx('Historial')}</h3>${exerciseHistoryPanel(exerciseHistory(model, trend.id), model, { exercise: trend.id })}` : ''}`;
}

function calendarPanel(model, today, calendarOffset, calendarDate) {
  const { start, leading, days } = activityCalendar(model, today, calendarOffset);
  const gym = t('Gimnasio');
  const run = t('Corrida');
  const markers = day => [day.gym ? gym : '', day.run ? run : ''].filter(Boolean);
  const selected = days.find(day => day.date === calendarDate && (day.gym || day.run));
  return `<section class="panel activity-calendar" aria-labelledby="calendar-title">
    <div class="panel-head"><h2 id="calendar-title">${tx('Calendario de actividad')}</h2></div>
    <div class="calendar-month-nav">
      ${button('Mes anterior', 'calendar-month', { variant: 'outline', symbol: 'chevron', iconOnly: true, attrs: 'data-step="-1"' })}
      <strong aria-live="polite">${safe(formatDate(start, { month: 'long', year: 'numeric' }))}</strong>
      ${button('Mes siguiente', 'calendar-month', { variant: 'outline', symbol: 'chevron', iconOnly: true, attrs: 'data-step="1"', disabled: calendarOffset === 0 })}
    </div>
    <div class="calendar-grid">
      ${DAY_NAMES.map((name, index) => `<span class="calendar-weekday" title="${safe(weekdayName(index))}">${safe(formatDate(addDays(monday(start), index), { weekday: 'short' }))}</span>`).join('')}
      ${'<span aria-hidden="true"></span>'.repeat(leading)}
      ${days.map(day => {
        const current = day.date === today ? ' aria-current="date"' : '';
        if (!day.gym && !day.run) return `<span class="calendar-day"${current}>${formatNumber(day.day)}</span>`;
        const label = [formatDate(day.date), ...markers(day)].join(' · ');
        return `<button type="button" class="calendar-day" data-action="calendar-day" data-date="${day.date}" aria-label="${safe(label)}" aria-pressed="${day === selected}"${current}>
          ${formatNumber(day.day)}<span class="calendar-marks" aria-hidden="true">${day.gym ? '<i class="calendar-dot gym"></i>' : ''}${day.run ? '<i class="calendar-dot run"></i>' : ''}</span></button>`;
      }).join('')}
    </div>
    <div class="calendar-legend"><span><i class="calendar-dot gym"></i>${safe(gym)}</span><span><i class="calendar-dot run"></i>${safe(run)}</span></div>
    ${selected ? `<p class="calendar-detail" aria-live="polite"><strong>${safe(formatDate(selected.date))}</strong><span>${safe(markers(selected).join(' · '))}</span></p>` : ''}
  </section>`;
}

// "Your goal": three measures that matter for the chosen goal and one practical tip.
function goalPanel(model, today) {
  const { goal, items, tip } = goalInsights(model, today);
  return `<section class="panel goal-panel"><div class="panel-head"><div><p class="small muted">${tx('Tu objetivo')}</p><h2>${tx(GOALS[goal]?.label ?? 'Ganar músculo')}</h2></div>
    ${button('Cambiar objetivo', 'preferences', { variant: 'outline', symbol: 'tune' })}</div>
    <div class="goal-kpis">${items.map(item => {
      const missing = item.value == null;
      const value = missing ? '—' : `${typeof item.value === 'number' ? formatNumber(item.value) : item.value}${item.unit ? ` ${item.unit}` : ''}`;
      const reached = item.target && typeof item.value === 'number' && item.value >= item.target;
      return `<div class="goal-kpi${reached ? ' reached' : ''}"><span>${tx(item.label)}</span><strong>${safe(value)}${item.target ? `<small> / ${formatNumber(item.target)}</small>` : ''}</strong>${missing && item.empty ? `<small class="muted">${tx(item.empty)}</small>` : ''}</div>`;
    }).join('')}</div>
    <p class="goal-tip">${icon('bolt')}${tx(tip)}</p><p class="small muted">${tx('Esta semana')}</p></section>`;
}

// Estimated BMI as a traffic-light gauge from 15 to 40, with the value in the centre.
function bmiGauge(height, weight) {
  const result = bmi(height, weight);
  if (!result) return `<div class="bmi-empty"><p class="small muted">${tx('Agrega tu altura para ver tu IMC estimado.')}</p>${button('Agregar altura', 'profile', { variant: 'outline' })}</div>`;
  const [low, high, cx, cy, r] = [15, 40, 100, 100, 78];
  const point = value => {
    const angle = Math.PI * (1 - (Math.min(high, Math.max(low, value)) - low) / (high - low));
    return [cx + r * Math.cos(angle), cy - r * Math.sin(angle)];
  };
  let from = low;
  const arcs = BMI_BANDS.map(band => {
    const to = Math.min(high, band.max);
    const [x1, y1] = point(from);
    const [x2, y2] = point(to);
    from = to;
    return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${band.color}" class="bmi-arc${band === result.band ? ' active' : ''}"/>`;
  }).join('');
  const [nx, ny] = point(result.value);
  return `<figure class="bmi-gauge" aria-label="${tx('IMC estimado: {value}, {label}', { value: formatNumber(result.value), label: t(result.band.label) })}">
    <svg viewBox="0 0 200 112" aria-hidden="true">${arcs}<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="10" fill="${result.band.color}" class="bmi-marker"/>
      <text x="${cx}" y="${cy - 8}" class="bmi-value">${formatNumber(result.value)}</text></svg>
    <figcaption><strong style="color:${result.band.color}">${tx(result.band.label)}</strong><span>${tx('IMC estimado')}</span>
      <small>${tx('Orientativo: no distingue músculo de grasa.')}</small></figcaption></figure>`;
}

export function progressPage(view) {
  const { model, today, stats, progressPeriod, progressExercise, routineWeek, calendarOffset = 0, calendarDate = '' } = view;
  const periods = progressPeriods(model, stats, today);
  const weights = model.measurements.filter(record => record.data.weight != null).map(record => record.data);
  const last = weights.at(-1);
  const runGoal = model.profile.setup?.runGoal ?? model.profile.onboarding?.runs ?? 0;
  const trends = exerciseTrends(model);
  const currentWeek = monday(today);
  const weekStart = routineWeek || currentWeek;
  const weekEnd = addDays(weekStart, 6);
  const routines = weeklyRoutineCompletion(model, today, weekStart);
  const weekDate = { day: 'numeric', month: 'short' };
  const showYear = date => date.slice(0, 4) !== today.slice(0, 4) ? { ...weekDate, year: 'numeric' } : weekDate;
  const dateRange = tx('Del {start} al {end}', {
    start: formatDate(weekStart, showYear(weekStart)), end: formatDate(weekEnd, showYear(weekEnd)),
  });
  const recorded = trends.filter(item => item.count);
  const selected = recorded.find(item => item.id === progressExercise) ?? recorded[0];
  const units = model.profile.units;
  const loads = selected?.points.map(point => ({ ...point, weight: displayWeight(point.weight, units) })) ?? [];
  const latestLoad = loads.at(-1);
  return `<div class="heading"><div><h1>${safe(t('Mi progreso'))}</h1></div>${button('Idioma y perfil', 'profile', { variant: 'soft', symbol: 'user' })}</div>
    <section class="progress-cards" aria-label="${safe(t('Visitas de gimnasio'))}">
      ${[['week', 'Esta semana'], ['month', 'Este mes']].map(([key, heading]) => {
        const { done, target } = periods[key];
        return `<button type="button" class="panel period-card" data-action="progress-period" data-period="${key}" aria-expanded="${progressPeriod === key}"${progressPeriod === key ? ' aria-controls="period-detail"' : ''}>
          <span class="period-caption"><strong>${tx(heading)}</strong>${icon('chevron')}</span>
          <span class="progress-value"><b>${formatNumber(done)}</b> / ${formatNumber(target)}</span>
          <span class="small muted">${tx('Visitas de gimnasio')}</span>
          ${trainingProgress(t(heading), done, target)}
          ${key === 'week' ? `<span class="period-runs">${tx('Corridas')}: ${formatNumber(periods.week.runs)}${runGoal ? ` / ${formatNumber(runGoal)}` : ''}</span>
            ${trainingProgress(t('Corridas de la semana'), periods.week.runs, runGoal)}` : ''}
        </button>`;
      }).join('')}
    </section>
    <p class="progress-caption small muted">${safe(t('Meta de referencia según tu plan actual'))} · ${button('Cómo se calcula', 'method', { variant: 'subtle' })}</p>
    ${progressPeriod ? periodDetail(periods[progressPeriod], progressPeriod, view) : ''}
    ${routines.length ? `<section class="panel routine-progress" aria-labelledby="routine-progress-title">
      <div class="panel-head"><h2 id="routine-progress-title">${tx('Rutinas por semana')}</h2></div>
      <div class="routine-week-nav">
        ${button('Semana anterior', 'routine-week', { variant: 'outline', symbol: 'chevron', iconOnly: true, attrs: 'data-step="-1"' })}
        <p class="small muted" aria-live="polite">${weekStart === currentWeek ? `<strong>${tx('Esta semana')}</strong>` : ''}${dateRange}</p>
        ${button('Semana siguiente', 'routine-week', { variant: 'outline', symbol: 'chevron', iconOnly: true, attrs: 'data-step="1"', disabled: weekStart === currentWeek })}
      </div>
      <ul>${routines.map(item => `<li><div class="row"><strong>${safe(routineLabel(item.title))}</strong><b>${formatNumber(item.percent)}%</b></div>
        ${trainingProgress(routineLabel(item.title), item.done, item.total)}<span class="small muted">${tx('{done} de {total} series', { done: formatNumber(item.done), total: formatNumber(item.total) })}</span></li>`).join('')}</ul></section>` : ''}
    ${goalPanel(model, today)}
    <section class="panel progress-run"><div class="panel-head"><div><h2>${tx('Carrera')}</h2><p class="small muted">${formatNumber(periods.week.km)} km · ${tx('Esta semana')}</p></div>
      ${button('Registrar corrida', 'run', { symbol: 'plus' })}</div>
      <div class="actions">${button('Editar meta de corridas', 'run-goal', { variant: 'outline', symbol: 'tune' })}${button('Sincronizar con Garmin', 'garmin', { variant: 'outline', symbol: 'sync' })}</div></section>
    <section class="panel exercise-weight-progress" aria-labelledby="exercise-weight-title">
      <div class="panel-head"><h2 id="exercise-weight-title">${tx('Evolución de carga')}</h2></div>
      ${selected ? `<label class="field">${tx('Ejercicio registrado')}<select id="progress-exercise">${recorded.map(item => option(item.id, EXERCISES[item.id].name, selected.id)).join('')}</select></label>
        <div aria-live="polite"><div class="row exercise-weight-summary"><span class="small muted">${tx('Carga máxima por día')}</span>
          <strong>${formatNumber(latestLoad.weight)} ${units} <span class="small muted">· ${safe(formatDate(latestLoad.date, { day: 'numeric', month: 'short' }))}</span></strong></div>
          ${weightChart(loads)}${loads.length === 1 ? `<p class="small muted">${tx('Registra otra sesión para ver la evolución.')}</p>` : ''}</div>`
        : `<p class="empty">${tx('Registra una serie de trabajo para ver tu progreso en este ejercicio.')}</p>`}</section>
    <div class="dashboard progress-board">
      <section class="panel"><div class="panel-head"><h2>${safe(t('Peso en el tiempo'))}</h2>${button('Agregar medidas', 'measure', { symbol: 'plus' })}</div>
      ${last ? `<div class="weight-summary"><div><p class="small muted">${safe(t('Peso más reciente'))}</p><p class="progress-value"><b>${formatNumber(last.weight)}</b> kg</p></div>${bmiGauge(model.profile.setup?.height, last.weight)}</div>${weightChart(weights)}` : `<p class="empty">${safe(t('Aún no hay pesos registrados.'))}</p>`}</section>
      <section class="panel measurement-panel"><div class="panel-head"><h2>${safe(t('Registro de medidas'))}</h2></div>
      ${model.profile.setup?.height ? `<p class="small muted">${safe(t('Altura (cm)'))} · ${formatNumber(model.profile.setup.height)}</p>` : ''}
      ${model.measurements.length ? `<div class="measurement-scroll" tabindex="0" aria-label="${tx('Registro de medidas')}"><ul class="measurement-list">${model.measurements.slice().reverse().map(({ id, data }) => `<li class="quick-item"><div class="row">
        <strong>${safe(formatDate(data.date, { year: 'numeric', day: 'numeric', month: 'short' }))}</strong>${button('Editar medidas', 'measure', { variant: 'outline', symbol: 'pencil', iconOnly: true, attrs: `data-id="${id}"` })}</div>
        <dl>${Object.entries(MEASUREMENTS).filter(([key]) => data[key] != null).map(([key, [label]]) => `<div><dt>${safe(t(label))}</dt><dd>${formatNumber(data[key])}</dd></div>`).join('')}</dl>
      </li>`).join('')}</ul></div>` : `<p class="empty">${safe(t('Todas las medidas son opcionales.'))}</p>`}</section>
    </div>${calendarPanel(model, today, calendarOffset, calendarDate)}
    <section class="panel trends-panel"><div class="panel-head"><div><h2>${tx('Ejercicios principales')}</h2>${trends.length ? `<p class="small muted">${tx('{n} ejercicios', { n: trends.length })}</p>` : ''}</div></div>
      ${trends.length ? `<div class="trend-scroll" tabindex="0" aria-label="${tx('Ejercicios principales')}"><div class="trend-grid">${trends.map(item => `<button type="button" class="trend-card" data-action="exercise-trend" data-id="${item.id}">
        <strong>${tx(EXERCISES[item.id].name)}</strong><span class="small muted">${item.count ? count(item.count, 'sesión', 'sesiones') : tx('Sin series de trabajo registradas')}</span>${icon('chevron')}</button>`).join('')}</div></div>`
        : `<p class="empty">${tx('Agrega ejercicios a una rutina o registra una serie para ver su progreso.')}</p>`}</section>`;
}

export function todayPage(context) {
  const { model, plan, stats, activity, recovery, today, session } = context;
  const todayPlan = plan.find(day => day.date === today && day.status === 'scheduled');
  const next = plan.find(day => day.status === 'scheduled');
  const goal = GOALS[model.profile.goal];
  const fullBody = fullBodyRoutines(model);
  const todayRoutine = fullBody.find(item => item.id === todayPlan?.routineId);
  const title = session?.data.title ?? todayRoutine?.data.title ?? todayPlan?.title ?? 'Empieza cuando quieras';
  const subtitle = session ? t('{sets} en la sesión actual', { sets: count(sessionSets(model, session.id).filter(set => !set.data.warmup).length, 'serie') })
    : todayRoutine ? count(todayPlan.exerciseIds.length, 'ejercicio')
    : todayPlan ? `${count(todayPlan.exerciseIds.length, 'ejercicio')} · ${t('{n} min previstos', { n: model.profile.minutes })}${todayPlan.cardio ? ` · ${t('Cardio opcional')}` : ''}`
      : next ? t('Tu próxima sesión es el {date}.', { date: formatDate(next.date) }) : t('Elige tus días disponibles o registra una sesión libre.');
  return `<div class="heading"><div><h1>${safe(t('Hoy'))}</h1><p>${safe(formatDate(today))}</p></div><a class="chip" href="#plan">${icon('bolt')}${safe(t(goal.label))}</a></div>
    <div class="dashboard today-grid"><section class="panel hero" aria-label="${tx('Entrenamiento de hoy')}">
    <div class="hero-content">${session ? `<div class="hero-date">${icon('clock')}${tx('Sesión en curso')} · <span data-timer>${clock(activeMs(session))}</span>${pauseState(session.id).pausedAt ? ` · ${tx('En pausa')}` : ''}</div>` : ''}<h2>${session ? titleOfSession(session.data) : todayRoutine ? safe(routineLabel(title)) : todayPlan ? titleOfPlan(todayPlan) : tx(title)}</h2><p>${safe(subtitle)}</p></div>
    <div class="hero-actions">${session ? `<a class="btn light" href="#sesion">${icon('dumbbell')}${safe(t('Continuar sesión'))}</a>${button('Cancelar sesión', 'session-cancel', { variant: 'outline' })}`
      : button(todayPlan ? 'Empezar sesión' : 'Sesión libre', todayPlan ? 'plan-start' : 'free-start', { variant: 'light', symbol: todayPlan ? 'dumbbell' : 'plus', attrs: `data-date="${today}"` })}
      ${(todayPlan || todayRoutine) && !session ? button('Sesión libre', 'free-start', { variant: 'subtle' }) : ''}
      ${button('Registrar corrida', 'run', { variant: 'outline', symbol: 'clock' })}
      ${button('Cardio o deporte', 'cardio', { variant: 'outline', attrs: todayPlan?.cardio ? `data-mode="${todayPlan.cardio.mode}" data-minutes="${todayPlan.cardio.minutes}"` : '' })}</div>
    ${fullBody.length && !session ? `<div class="routine-days" aria-label="${tx('Mis rutinas')}">${fullBody.map(item => routineDayButton(item, item === todayRoutine, !todayRoutine && item.id === next?.routineId)).join('')}</div>` : ''}
    </section>${streakPanel(context)}${quickLog(context)}<section class="panel"><div class="panel-head"><div><h2>${tx('Esta semana')}</h2><p class="small muted">${tx('{done} de {target} días de gimnasio', { done: stats.current.length, target: stats.desired })}</p></div><a class="btn soft" href="#plan">${tx('Ver plan')}${icon('chevron')}</a></div>
    ${weekStrip(plan, today, '')}<p class="week-note">${stats.habitual === null ? tx('Frecuencia inicial según tus días disponibles.') : tx('Ritmo habitual: {days} por semana', { days: count(stats.habitual, 'día') })}</p>
    ${activity.runs || activity.sports ? `<p class="week-note">${activity.runs ? `${count(activity.runs, 'corrida')}${activity.km ? ` · ${distance(activity.km)} km` : ''}` : ''}${activity.runs && activity.sports ? ' · ' : ''}${activity.sports ? count(activity.sports, 'sesión de otros deportes', 'sesiones de otros deportes') : ''}</p>` : ''}</section>
    ${mapPanel(context)}
    <section class="panel"><div class="panel-head"><div><h2>${tx('Recuperación')}</h2><p class="small muted">${tx(recovery.light ? 'Para hoy, Serie sugiere una sesión más ligera.' : recovery.checked ? 'Estado de hoy registrado.' : 'Registra cómo dormiste, comiste y cómo te sientes.')}</p></div>${button(recovery.checked ? 'Editar' : 'Registrar', 'recovery', { variant: 'soft' })}</div>
    ${recovery.factors.length ? `<p class="small muted">${recovery.factors.map(factor => tx(factor)).join(' · ')}</p>` : ''}</section>
    <section class="panel"><div class="panel-head"><h2>${safe(t('Mis rutinas'))}</h2><div class="actions">${button('Importar rutinas', 'routine-import', { variant: 'subtle' })}${button('Nueva rutina', 'routine-new', { variant: 'subtle', symbol: 'plus' })}</div></div>${routineList(model)}</section></div>`;
}

// Streak: big day count, seven dots for this week and how many rest days remain.
function streakPanel(context) {
  const { streak } = context;
  const dots = `<ol class="streak-week" aria-label="${tx('Semana actual')}">${streak.week.map(day => `<li class="streak-dot ${day.state}" title="${safe(formatDate(day.date))} · ${tx({ active: 'Activo', rest: 'Descanso', missed: 'Sin actividad', paused: 'En pausa', today: 'Hoy', future: 'Próximo', idle: 'Sin actividad' }[day.state])}"><span>${safe(formatDate(day.date, { weekday: 'narrow' }))}</span><i aria-hidden="true">${day.state === 'active' ? icon('check') : ''}</i></li>`).join('')}</ol>`;
  if (!streak.goal) {
    return `<section class="panel streak-panel"><div class="panel-head"><div><h2>${icon('flame')}${tx('Tu racha')}</h2><p class="small muted">${tx('¿Cuántos días por semana te comprometes a moverte? Los demás son días de descanso y no rompen tu racha.')}</p></div></div>
      <div class="streak-goals" role="group" aria-label="${tx('Compromiso semanal')}">${[3, 4, 5, 6, 7].map(goal => `<button type="button" class="btn outline" data-action="streak-goal" data-goal="${goal}">${tx('{n} días', { n: goal })}</button>`).join('')}</div>
      <p class="small muted">${tx('Cuenta el gimnasio, una corrida o cualquier deporte o caminata de 10 minutos o más.')}</p></section>`;
  }
  const note = streak.paused ? tx('Racha en pausa. Tus días no cuentan ni la rompen.')
    : tx('Esta semana: {done} de {goal} días activos · {rest}', { done: streak.activeThisWeek, goal: streak.goal, rest: count(streak.restLeft, 'descanso disponible', 'descansos disponibles') });
  return `<section class="panel streak-panel${streak.days ? ' on' : ''}"><div class="panel-head"><div class="streak-count">${icon('flame')}<div><strong>${formatNumber(streak.days)}</strong><span>${tx(streak.days === 1 ? 'día de racha' : 'días de racha')}</span></div></div>
    ${button('Ajustar racha', 'streak-edit', { variant: 'outline', symbol: 'tune', iconOnly: true })}</div>
    ${dots}<p class="small muted">${safe(note)}</p>${streak.weeks ? `<p class="small streak-weeks">${tx(streak.weeks === 1 ? '1 semana cumplida seguida' : '{n} semanas cumplidas seguidas', { n: streak.weeks })}</p>` : ''}</section>`;
}

export function routineMap(model, items) { return atlas(model, zonesFor(items), 'planned', { scope: 'routine' }); }

// Muscles of a shared workout: from its exercises when shared, otherwise from the muscle list.
export function postMap(model, exercises, muscles) {
  const zones = exercises.length ? zonesFor(exercises.map(item => ({ exerciseId: item.e, sets: item.s }))) : Object.fromEntries(muscles.map(id => [id, { direct: 1, secondary: 0, exercises: {} }]));
  return atlas(model, zones, 'worked', { scope: 'post' });
}

// Weekday on top and the routine's short name ("Full body 1") below; today's or the next one is highlighted.
function routineDayButton(item, isToday, isNext) {
  const label = routineLabel(item.data.title);
  const short = label.split(' · ')[0];
  const day = formatDate(addDays('2026-01-05', routineDay(item.data.title)), { weekday: 'short' });
  const state = isToday ? ' aria-current="date"' : isNext ? ' data-next="true"' : '';
  return `<button type="button" class="btn ghost-light routine-day" data-action="routine-view" data-id="${item.id}" aria-label="${safe(`${weekdayName(routineDay(item.data.title))} · ${label}`)}"${state}><small>${safe(day)}</small><span>${safe(short)}</span></button>`;
}

const distance = formatNumber;

function duration(minutes) {
  const time = Math.round(minutes * 60);
  const extra = time % 60;
  return extra ? t('{minutes} min {seconds} s', { minutes: Math.floor(time / 60), seconds: extra }) : `${Math.floor(time / 60)} min`;
}

function pace(minutes, kilometers) {
  const seconds = Math.round(minutes * 60 / kilometers);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} min/km`;
}

function activityDetails(data) {
  const pieces = [duration(data.minutes)];
  if (data.distance > 0) pieces.push(`${distance(data.distance)} km`);
  if (data.mode === 'run' && data.distance > 0) pieces.push(pace(data.minutes, data.distance));
  if (data.heartRate > 0) pieces.push(`${data.heartRate} BPM`);
  if (exertionLoad(data) !== null) pieces.push(t('esfuerzo {n}/10', { n: data.effort }));
  if (data.source) pieces.push(data.source === 'strava' ? 'Strava' : 'Garmin');
  return pieces.join(' · ');
}

function titleOfSession(data) {
  if (data.kind === 'cardio' || ['Sesión libre', 'Registro rápido', 'Entrenamiento de fuerza'].includes(data.title)) return tx(data.title);
  const focus = data.title.split(' y ').map(part => Object.keys(MUSCLES).find(id => MUSCLES[id] === part));
  if (focus.every(Boolean) && focus.length <= 2) return titleOfPlan({ focus });
  return safe(routineLabel(data.title));
}

export function planTitle(day) {
  if (day?.custom) return day.title;
  if (day?.focus?.length) return new Intl.ListFormat(currentLocale(), { type: 'conjunction' }).format(day.focus.map(id => muscleName(id)));
  return t(day?.title ?? 'Descanso');
}

// Day 0 is Monday. 2026-01-05 was a Monday; the browser names the day in the interface language.
function weekdayName(day) {
  const name = formatDate(addDays('2026-01-05', day), { weekday: 'long' });
  return name.charAt(0).toLocaleUpperCase(currentLocale()) + name.slice(1);
}

function muscleName(id) { return t(`Músculo: ${MUSCLES[id]}`).replace(/^Músculo: /, ''); }
function titleOfPlan(day) { return safe(day?.custom ? routineLabel(day.title) : planTitle(day)); }

function planOutput(context) {
  const { model, plan, today, planDate, session } = context;
  const date = planDate;
  const day = plan.find(value => value.date === date);
  const next = plan.find(value => value.status === 'scheduled' && value.date > date);
  return `<div class="day-output"><div class="panel-head"><div><p class="small muted">${safe(formatDate(date))}</p><h2>${titleOfPlan(day)}</h2></div>${day?.status === 'scheduled' ? `<span class="chip neutral">${model.profile.minutes} min</span>` : ''}</div>
    ${day?.status === 'scheduled' ? `<p class="small muted">${tx(day.reason, { factor: t(day.factor ?? '') })}</p><ul class="exercise-list">${day.exerciseIds.map(id => {
      const ex = EXERCISES[id];
      const range = planSettings(ex, model.profile, day);
      return `<li class="row"><span>${safe(t(ex.name))}</span><span class="small muted">${safe(targetText(range, ex))}</span></li>`;
    }).join('')}</ul>${day.cardio ? `<p class="week-note">${tx('Cardio opcional')} · ${tx(cardioLabel(day.cardio.mode))} · ${day.cardio.minutes} min</p>` : ''}`
      : day?.status === 'done' ? `<p class="small muted">${tx('Las series de esta visita están en el historial.')}</p>`
        : `<p class="small muted">${next ? tx('Próximo entrenamiento el {date}.', { date: formatDate(next.date) }) : tx('Programa ejercicios para este día desde el plan.')}</p>`}
    <div class="actions">${day?.status === 'scheduled' && date === today && !session ? button('Empezar sesión', 'plan-start', { symbol: 'dumbbell', attrs: `data-date="${date}"` }) : ''}
    ${date >= today && day?.status !== 'done' ? button(day?.status === 'scheduled' ? 'Editar o mover' : 'Planear este día', 'plan-edit', { variant: 'outline', symbol: 'pencil', attrs: `data-date="${date}"` }) : ''}
    ${day?.status === 'done' ? `<a class="btn outline" href="#historial">${icon('history')}${tx('Ver historial')}</a>` : ''}</div></div>`;
}

export function planPage(context) {
  const { model, plan, stats, activity, today, planDate } = context;
  const goal = GOALS[model.profile.goal];
  const tomorrow = addDays(today, 1);
  return `<div class="heading"><div><h1>${tx('Plan semanal')}</h1><p>${tx('{done} de {target} días de gimnasio registrados', { done: stats.current.length, target: stats.desired })}</p></div>${button('Ajustar plan', 'preferences', { variant: 'soft', symbol: 'tune' })}</div>
  <div class="dashboard"><div class="column"><section class="panel"><div class="panel-head"><div><h2>${tx('Tu semana')}</h2><p class="small muted">${stats.habitual === null ? tx('Frecuencia inicial según tus días disponibles.') : tx('Ritmo habitual: {days} por semana', { days: count(stats.habitual, 'día') })}</p></div></div>
  ${weekStrip(plan, today, planDate)}<div class="actions">${button('Hoy', 'pick-day', { variant: 'subtle', attrs: `data-date="${today}"` })}${button('Mañana', 'pick-day', { variant: 'subtle', attrs: `data-date="${tomorrow}"` })}</div>${planOutput(context)}</section>
  <section class="panel"><div class="panel-head"><h2>${tx(goal.label)}</h2>${button('Cómo se calcula', 'method', { variant: 'subtle' })}</div><div class="goal-callout"><p>${tx(goal.copy)}${model.profile.goal === 'athletic' ? ` ${tx('Prioridad actual: {focus}.', { focus: t(athleticLabel(model.profile.athletic)) })}` : ''}</p></div>
  <div class="actions section-actions">${button(model.profile.onboarding ? 'Editar encuesta' : 'Completar encuesta inicial', 'intro', { variant: 'outline' })}</div></section>
  <section class="panel"><div class="panel-head"><h2>${tx('Actividad de la semana')}</h2></div><ul class="simple-list"><li class="row"><span>${tx('Corridas')}</span><strong>${activity.runs}${activity.km ? ` · ${distance(activity.km)} km` : ''}</strong></li>
    ${activity.expectedRuns === null ? '' : `<li class="row"><span>${tx(activity.habitualRuns === null ? 'Corridas indicadas en la encuesta' : 'Corridas habituales')}</span><strong>${activity.expectedRuns}</strong></li>`}
    ${activity.expectedKm > 0 ? `<li class="row"><span>${tx('Kilometraje de referencia semanal')}</span><strong>${distance(activity.expectedKm)} km</strong></li>` : ''}
    <li class="row"><span>${tx('Otros deportes')}</span><strong>${activity.sports}</strong></li>
    ${activity.effortCount ? `<li class="row"><span>${tx('Carga con esfuerzo registrado')}</span><strong>${tx('{n} puntos', { n: activity.points })}</strong></li>` : ''}</ul></section></div>
  ${mapPanel(context)}</div>`;
}

function setRows(sets, units) {
  let position = 0;
  return sets.length ? `<div class="set-list">${sets.map(({ id, data }) => `<div class="set-row row"><div><span class="set-value">${data.warmup ? '' : `${++position}. `}${safe(seriesValue(data, units))}</span> <span class="small muted">${data.warmup ? tx('Calentamiento') : data.rir == null ? '' : tx('{n} en reserva', { n: data.rir === 5 ? '5+' : data.rir })}</span></div>
    ${id ? button('Editar serie', 'set-edit', { variant: 'outline', symbol: 'pencil', iconOnly: true, attrs: `data-id="${id}"` }) : ''}</div>`).join('')}</div>` : '';
}

function recordedRoutineDay(session) {
  const day = routineDay(session.data.title);
  return day >= 0 ? day : dayIndex(session.data.date);
}

export function exerciseHistoryPanel(history, model, { exercise, current = '', date = '', day = '' }) {
  if (!history.length) return `<p class="empty">${tx('Todavía no hay series anteriores para este ejercicio.')}</p>`;
  const units = model.profile.units;
  const selectedDay = day === '' ? -1 : Number(day);
  const attrs = `data-exercise="${safe(exercise)}" data-current="${safe(current)}" data-date="${safe(date)}"`;
  const available = FULL_BODY_DAYS.filter(item => history.some(({ session }) => recordedRoutineDay(session) === item));
  const shortcuts = available.length ? `<div class="actions history-shortcuts">${button('Todas', 'exercise-history', { variant: selectedDay < 0 ? 'soft' : 'outline', attrs: `${attrs} aria-pressed="${selectedDay < 0}"` })}
    ${available.map(item => button(['Lunes anterior', '', 'Miércoles anterior', '', 'Viernes anterior'][item], 'exercise-history', { variant: item === selectedDay ? 'soft' : 'outline', attrs: `${attrs} data-day="${item}" aria-pressed="${item === selectedDay}"` })).join('')}</div>` : '';
  const visible = selectedDay < 0 ? history : history.filter(({ session }) => recordedRoutineDay(session) === selectedDay);
  return `${shortcuts}<div class="history-list exercise-history-list">${visible.map(({ session, sets }, index) =>
    `<details class="history-item"${index === 0 ? ' open' : ''}><summary><span class="history-title">${safe(formatDate(session.data.date))}</span>
      <span class="history-meta">${titleOfSession(session.data)} · ${safe(setsSummary(sets, units))}</span></summary>
      <div class="history-body">${setRows(sets.map(data => ({ data })), units)}
        ${button('Ver sesión', 'exercise-history-session', { variant: 'outline', attrs: `${attrs} data-day="${safe(day)}" data-id="${session.id}"` })}</div></details>`).join('')}</div>`;
}

export function pastWorkoutPanel(session, model, { exercise, current = '', date = '', day = '' }) {
  const sets = sessionSets(model, session.id).filter(set => !set.data.warmup);
  return `<p class="muted">${safe(formatDate(session.data.date))}</p><div class="history-body past-workout">
    ${session.data.entries.map(entry => `<div class="stack"><h3>${tx(EXERCISES[entry.exerciseId]?.name ?? entry.exerciseId)}</h3>
      ${setRows(sets.filter(set => set.data.entryId === entry.id).map(({ data }) => ({ data })), model.profile.units)}</div>`).join('')}
    ${button('Volver al historial', 'exercise-history', { variant: 'outline', attrs: `data-exercise="${safe(exercise)}" data-current="${safe(current)}" data-date="${safe(date)}" data-day="${safe(day)}"` })}</div>`;
}

function exerciseCard(context, entry, index, sets) {
  const { model, session, expandedEntry, drafts, recovery, today } = context;
  const exercise = EXERCISES[entry.exerciseId];
  const units = model.profile.units;
  const target = { ...settings(exercise, model.profile), ...entry.target };
  const compact = routineDay(session.data.title) >= 0;
  const open = entry.id === expandedEntry;
  let suggestion = open && !compact && !exercise.timed ? progression(model, exercise, target, session.id) : null;
  if (suggestion && recovery.light && ['load', 'reps'].includes(suggestion.kind)) suggestion = {
    ...suggestion, kind: 'hold', label: 'Mantén la carga hoy', reason: 'La sesión de hoy tiene un ajuste de recuperación.',
  };
  const done = sets.filter(set => !set.data.warmup).length;
  const draft = drafts.get(entry.id);
  const warmup = compact ? '' : `<details class="logger-options"><summary>${tx('Tipo de serie')}</summary><label class="field">${tx('Serie')}<select name="warmup">${option('work', 'Trabajo', draft?.warmup ?? 'work')}${option('warmup', 'Calentamiento', draft?.warmup)}</select></label></details>`;
  return `<article class="exercise${compact ? ' exercise-compact' : ''}"><div class="row exercise-row"><button type="button" class="exercise-title" data-action="entry-toggle" data-id="${entry.id}" aria-expanded="${open}">${icon('dumbbell')}<span class="exercise-name">${safe(t(exercise.name))}${compact ? `<small>${safe(targetText(target, exercise))}</small>` : ''}</span><span class="count">${compact ? `${done}/${target.sets}` : count(done, 'serie')}</span>${icon(open ? 'up' : 'down')}</button>
    ${!open && compact ? button('Agregar serie', 'entry-toggle', { variant: 'soft', attrs: `data-id="${entry.id}"` }) : ''}</div>
    ${open ? `<div class="exercise-body">
    ${seriesLogger({ model, current: session, today, exercise, entryId: entry.id, target, sets, draft, compact, warmup })}
    <details class="logger-options"><summary>${tx('Opciones del ejercicio')}</summary>
      <div class="actions">${button('Editar objetivo', 'target-edit', { variant: 'outline', attrs: `data-id="${entry.id}"` })}${button('Subir ejercicio', 'entry-move', { variant: 'outline', symbol: 'up', iconOnly: true, disabled: index === 0, attrs: `data-id="${entry.id}" data-direction="-1"` })}${button('Bajar ejercicio', 'entry-move', { variant: 'outline', symbol: 'down', iconOnly: true, disabled: index === session.data.entries.length - 1, attrs: `data-id="${entry.id}" data-direction="1"` })}
        ${sets.length ? '' : button('Quitar ejercicio', 'entry-remove', { variant: 'outline', attrs: `data-id="${entry.id}"` })}</div>
      <p class="small muted">${tx(exercise.equipment === 'dumbbell' ? 'peso por mancuerna' : exercise.equipment === 'body' ? 'carga añadida' : EQUIPMENT[exercise.equipment])}</p>
      ${target.note ? `<p class="small muted">${safe(target.note)}</p>` : ''}
    </details>
    ${setRows(sets, units)}</div>` : ''}</article>`;
}

export function sessionPage(context) {
  const { model, session } = context;
  if (!session) return `<section class="panel"><h1>${tx('Sesión')}</h1><p class="empty">${tx('Abre una sesión desde Hoy para empezar.')}</p><a class="btn" href="#hoy">${tx('Ir a Hoy')}</a></section>`;
  const entries = session.data.entries;
  const sets = sessionSets(model, session.id);
  const { percent } = sessionCompletion(model, session);
  const label = routineDay(session.data.title) >= 0 ? routineLabel(session.data.title) : '';
  const [short, detail] = label ? [label.split(' · ')[0], label.split(' · ').slice(1).join(' · ')] : [null, ''];
  return `<div class="session-layout"><div class="heading session-heading"><div><h1 class="session-title">${short ? safe(short) : titleOfSession(session.data)}</h1>${detail ? `<p class="session-detail">${safe(detail)}</p>` : ''}
    <p>${count(sets.filter(set => !set.data.warmup).length, 'serie')}${percent === null ? '' : ` · ${safe(t('{n} % del plan', { n: percent }))}`} · ${safe(formatDate(session.data.date))}</p></div></div>
    ${sessionBar(model, session, sets)}
    ${entries.length ? entries.map((entry, index) => exerciseCard(context, entry, index, sets.filter(set => set.data.entryId === entry.id))).join('')
      : `<div class="session-banner">${tx('Agrega un ejercicio para registrar tu primera serie.')}</div>`}
    <div class="session-footer">${button('Agregar ejercicio', 'exercise-add', { symbol: 'plus', disabled: entries.length >= 30 })}${button('Guardar como rutina', 'routine-save', { variant: 'outline', disabled: !entries.length, attrs: `data-id="${session.id}"` })}${button('Cancelar sesión', 'session-cancel', { variant: 'danger', symbol: 'close' })}</div>
    </div>`;
}

// Fixed bar above the bottom navigation: stopwatch (tap to pause), rest countdown and Finish, within thumb reach.
function sessionBar(model, session, sets) {
  const lastAt = sets.reduce((latest, set) => Math.max(latest, set.data.at || 0), 0);
  const paused = Boolean(pauseState(session.id).pausedAt);
  const rest = restLeft(session.id);
  const idle = idleMinutes(session, lastAt);
  return `<div class="session-bar" data-session="${session.id}">
    ${idle ? `<p class="session-idle" role="status">${tx('¿Sigues entrenando? Tu última serie fue hace {n} min.', { n: idle })}</p>` : ''}
    <div class="rest-row" data-rest${rest > 0 ? '' : ' hidden'}><span>${tx('Descanso')}</span><strong data-rest-left>${rest > 0 ? clock(rest * 1000) : ''}</strong>
      ${typeof Notification !== 'undefined' && Notification.permission === 'default' ? button('Avisarme', 'rest-notify', { variant: 'outline', symbol: 'clock' }) : ''}${button('+30 s', 'rest-add', { variant: 'outline' })}${button('Saltar', 'rest-skip', { variant: 'outline' })}</div>
    <div class="bar-row"><button type="button" class="timer${paused ? ' paused' : ''}" data-action="timer-toggle" aria-label="${tx(paused ? 'Reanudar' : 'Pausar')}" title="${tx(paused ? 'Reanudar' : 'Pausar')}">${icon(paused ? 'play' : 'pause')}<span class="timer-text"><span data-timer>${clock(activeMs(session))}</span><small>${tx(paused ? 'En pausa' : 'Tiempo de sesión')}</small></span></button>
      ${button('Finalizar', 'finish', { symbol: 'check' })}</div></div>`;
}

export function sessionSummary(model, session) {
  const { entries, completed, target, percent } = sessionCompletion(model, session);
  const planned = entries.filter(entry => entry.target);
  const full = planned.filter(entry => entry.done >= entry.target).length;
  const worked = [...new Set(entries.filter(entry => entry.done).flatMap(entry => EXERCISES[entry.exerciseId]?.primary ?? []))];
  const items = [
    ['Duración', session.data.minutes ? duration(session.data.minutes) : '—'],
    ['Cumplimiento', percent === null ? '—' : percentText(percent)],
    ['Series', target ? t('{done} de {target}', { done: completed, target }) : String(entries.reduce((total, entry) => total + entry.done, 0))],
    ['Ejercicios completos', planned.length ? t('{done} de {target}', { done: full, target: planned.length }) : '—'],
  ];
  return `<p class="muted">${titleOfSession(session.data)} · ${safe(formatDate(session.data.date))}</p>
    <dl class="summary-grid">${items.map(([label, value]) => `<div><dt>${tx(label)}</dt><dd>${safe(value)}</dd></div>`).join('')}</dl>
    ${percent !== null ? `<div class="summary-bar" aria-hidden="true"><span style="width:${Math.min(100, percent)}%"></span></div>` : ''}
    ${worked.length ? `<p class="small muted">${tx('Músculos trabajados')}: ${safe(new Intl.ListFormat(currentLocale(), { type: 'conjunction' }).format(worked.map(id => muscleName(id))))}</p>` : ''}
    <div class="dialog-actions">${button('Publicar en Comunidad', 'post-publish', { variant: 'outline', symbol: 'share', attrs: `data-id="${session.id}"` })}${button('Ver historial', 'dialog-close')}</div>`;
}

function sessionHistoryActions(record) {
  const { id, data } = record;
  const attrs = `data-id="${id}"`;
  if (!data.endedAt) return `<div class="actions section-actions"><a class="btn outline" href="#sesion">${tx('Continuar sesión')}</a></div>`;
  return `<div class="actions section-actions">
    ${data.kind === 'gym' && data.entries.length ? `${button('Repetir sesión', 'repeat-session', { variant: 'soft', attrs })}${button('Guardar como rutina', 'routine-save', { variant: 'outline', attrs })}
      ${button('Preparar para Strava', 'strava-draft', { variant: 'outline', attrs })}` : ''}
    ${button('Publicar en Comunidad', 'post-publish', { variant: 'outline', symbol: 'share', attrs })}
    ${button('Editar actividad', 'activity-edit', { variant: 'outline', attrs })}
    ${button('Eliminar actividad', 'remove-record', { variant: 'danger', attrs })}
  </div>`;
}

const percentText = value => new Intl.NumberFormat(currentLocale(), { style: 'percent' }).format(value / 100);

// "52 min · 85 % · 18 sets" for finished gym sessions.
function gymMeta(model, session, setCount) {
  const percent = session.data.endedAt ? sessionCompletion(model, session).percent : null;
  return [session.data.endedAt && session.data.minutes ? safe(duration(session.data.minutes)) : '', percent === null ? '' : percentText(percent), count(setCount, 'serie')].filter(Boolean).join(' · ');
}

export function historyPage(context) {
  const { model, historyFilter, openHistory } = context;
  const units = model.profile.units;
  const exerciseIds = [...new Set(model.series.map(set => set.data.exerciseId))];
  const filter = historyFilter;
  const records = model.sessions.filter(({ id, data }) => filter ? model.series.some(set => set.data.sessionId === id && set.data.exerciseId === filter) : data.kind === 'cardio' || sessionSets(model, id).length);
  return `<div class="session-layout"><div class="heading"><div><h1>${tx('Historial')}</h1><p>${tx('Revisa las sesiones y vuelve a usar tus ejercicios.')}</p></div><div class="actions">
    ${button('Sincronizar con Garmin', 'garmin', { variant: 'soft' })}${button('Strava y Garmin', 'sources', { variant: 'outline' })}${button('Eliminados', 'trash', { variant: 'outline' })}</div></div><section class="panel">
    <div class="filters"><label class="field">${tx('Ejercicio')}<select id="history-filter" aria-label="${tx('Ejercicio')}">${option('', 'Todos los ejercicios', filter)}${exerciseIds.map(id => option(id, EXERCISES[id].name, filter)).join('')}</select></label></div>
    <div class="history-list">${records.length ? records.map(({ id, data }) => {
      const sets = sessionSets(model, id).filter(set => !filter || filter === set.data.exerciseId);
      return `<details class="history-item" data-history="${id}"${openHistory.has(id) ? ' open' : ''}><summary><span class="history-title">${titleOfSession(data)}</span><span class="history-meta">${safe(formatDate(data.date))} · ${data.kind === 'cardio' ? safe(activityDetails(data)) : gymMeta(model, { id, data }, sets.length)}</span></summary><div class="history-body">
      ${data.kind === 'cardio' ? `<p>${tx(data.inGym ? 'Realizado en gimnasio' : 'Realizado fuera del gimnasio')}</p>` : data.entries.filter(entry => !filter || filter === entry.exerciseId).map(entry => `<div class="stack"><h3>${tx(EXERCISES[entry.exerciseId]?.name ?? entry.exerciseId)}</h3>${setRows(sets.filter(set => set.data.entryId === entry.id), units)}</div>`).join('')}
      ${sessionHistoryActions({ id, data })}</div></details>`;
    }).join('') : `<p class="empty">${tx('Tu historial aparecerá al registrar un entrenamiento.')}</p>`}</div></section></div>`;
}

export function checks(name, options, values, filter = Object.keys(options)) {
  return `<div class="choices">${filter.map(value => `<label><input type="checkbox" name="${name}" value="${safe(value)}"${mark(values.includes(value))}>${safe(t(options[value]))}</label>`).join('')}</div>`;
}

// Exercise lists are grouped by the main muscle group, so scrolling works like a catalog.
// Each exercise goes to the group of its first primary muscle.
const EXERCISE_GROUPS = [
  ['chest', 'Pecho', ['chest']],
  ['back', 'Espalda', ['back', 'traps', 'lumbar']],
  ['shoulders', 'Hombros', ['shoulders']],
  ['arms', 'Brazos', ['biceps', 'triceps', 'forearms']],
  ['legs', 'Piernas', ['quads', 'hamstrings', 'adductors', 'abductors', 'calves']],
  ['glutes', 'Glúteos', ['glutes']],
  ['core', 'Core', ['abs', 'obliques']],
];
const groupOf = exercise => EXERCISE_GROUPS.find(([, , muscles]) => muscles.includes(exercise.primary[0]))?.[0] ?? 'core';

export function exerciseChoices(values = [], buttonMode = false) {
  const item = exercise => {
    const muscles = exercise.primary.map(id => `${MUSCLES[id] ?? ''} ${t(MUSCLES[id] ?? '')}`).join(' ');
    const attrs = `data-search="${safe(`${exercise.name} ${t(exercise.name)} ${EQUIPMENT[exercise.equipment]} ${t(EQUIPMENT[exercise.equipment])} ${muscles}`)}"`;
    return buttonMode ? `<button class="btn outline" type="button" data-action="${buttonMode === 'quick' ? 'quick-pick' : 'exercise-pick'}" data-id="${exercise.id}" ${attrs}><span>${safe(t(exercise.name))}<br><small class="muted">${safe(t(EQUIPMENT[exercise.equipment]))}</small></span>${icon('plus')}</button>`
      : `<label class="checkbox" ${attrs}><input name="exercises" value="${exercise.id}" type="checkbox"${mark(values.includes(exercise.id))}><span>${safe(t(exercise.name))}</span></label>`;
  };
  const all = Object.values(EXERCISES);
  const groups = EXERCISE_GROUPS.map(([id, label]) => [id, label, all.filter(exercise => groupOf(exercise) === id)]).filter(([, , items]) => items.length);
  return `<label class="field">${safe(t('Buscar ejercicio'))}<input id="exercise-search" type="search" autocomplete="off" placeholder="${tx('Nombre, músculo o equipo')}"></label>
  <div class="catalog-jump" role="group" aria-label="${tx('Ir a un grupo muscular')}">${groups.map(([id, label]) => `<button type="button" class="filter-chip" data-action="catalog-jump" data-group="${id}">${tx(label)}</button>`).join('')}</div>
  <div class="catalog" aria-label="${tx('Ejercicios')}">${groups.map(([id, label, items]) => `<section class="catalog-group" data-group="${id}"><h3 class="catalog-heading">${tx(label)}</h3>${items.map(item).join('')}</section>`).join('')}
    <p class="empty catalog-empty" hidden>${tx('No encontramos ejercicios con ese nombre.')}</p></div>`;
}

// The user's own sports (from the welcome survey and plan) come first, then the rest.
export function cardioOptions(value, favorites = []) {
  const mine = [...new Set(favorites)].filter(key => CARDIO[key] && key !== 'other');
  const popular = CARDIO_POPULAR.filter(key => !mine.includes(key));
  const more = Object.keys(CARDIO).filter(key => key !== 'other' && !mine.includes(key) && !CARDIO_POPULAR.includes(key))
    .sort((a, b) => t(CARDIO[a]).localeCompare(t(CARDIO[b]), currentLocale()));
  const options = keys => keys.map(key => option(key, CARDIO[key], value)).join('');
  const group = (label, keys) => keys.length ? `<optgroup label="${tx(label)}">${options(keys)}</optgroup>` : '';
  return `${group('Tus deportes', mine)}${group('Populares', popular)}${group('Más deportes', [...more, 'other'])}`;
}
