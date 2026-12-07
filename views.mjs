import { anatomy } from './anatomy.mjs';
import { CARDIO, EQUIPMENT, EXERCISES, GOALS, MUSCLES } from './catalog.mjs';
import { currentLocale, t } from './i18n.mjs';
import {
  addDays, athleticLabel, cardioLabel, displayWeight, exerciseHistory, formatDate,
  exertionLoad, monday, muscleWork, planSettings, progressPeriods, progression, quickExercises, sessionSets, settings,
} from './model.mjs';

const paths = {
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  history: '<path d="M12 8v5l3 2M3 12a9 9 0 1 1 2 5.7M3 17v-5h5"/>',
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
  chart: '<path d="m3 17 6-6 4 4 7-9m-5 0h5v5"/>',
};

export const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;

export const safe = value => String(value ?? '').replace(/[&<>"']/g, letter => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[letter]);
const mark = value => value ? ' checked' : '';
const selected = value => value ? ' selected' : '';
export const option = (value, label, current) => `<option value="${safe(value)}"${selected(value === current)}>${safe(t(label))}</option>`;
export const count = (value, singular, plural = `${singular}s`) => `${value} ${value === 1 ? singular : plural}`;

export function button(label, action, options = {}) {
  const { variant = '', symbol = '', attrs = '', disabled = false, iconOnly = false } = options;
  return `<button type="button" class="btn ${variant}${iconOnly ? ' icon-only' : ''}" data-action="${action}"${iconOnly ? ` aria-label="${safe(t(label))}" title="${safe(t(label))}"` : ''}${disabled ? ' disabled' : ''} ${attrs}>${symbol ? icon(symbol) : ''}${iconOnly ? '' : safe(t(label))}</button>`;
}

export function nav(page) {
  return [['hoy', 'Hoy', 'home'], ['plan', 'Plan', 'calendar'], ['progreso', 'Mi progreso', 'chart'], ['historial', 'Historial', 'history']].map(([id, label, symbol]) => `
    <a class="nav-link" href="#${id}"${id === page || page === 'sesion' && id === 'hoy' ? ' aria-current="page"' : ''}>${icon(symbol)}<span>${safe(t(label))}</span></a>`).join('');
}

export function chrome(page, user, sync, authPhase) {
  const name = user?.displayName?.split(' ')[0] || t('Mi cuenta');
  return {
    nav: nav(page),
    sidebar: `<button class="nav-link" type="button" data-action="account">${icon('user')}${user ? safe(name) : safe(t('Cuenta y acceso'))}</button>`,
    breadcrumb: `<span class="muted">${safe(t('Entrenamiento'))}</span>${icon('chevron')}<span>${safe(t({ hoy: 'Hoy', plan: 'Plan semanal', progreso: 'Mi progreso', historial: 'Historial', sesion: 'Sesión en curso' }[page]))}</span>`,
    actions: `<button class="sync ${sync.tone}" type="button" data-action="sync" title="${safe(sync.label)}"><span class="dot"></span><span>${safe(sync.label)}</span></button>
      ${user ? `<button class="btn outline icon-only" data-action="account" aria-label="Cuenta de ${safe(name)}"><span class="avatar">${safe(name[0])}</span></button>`
      : button('Entrar con Google', 'google', { variant: 'outline', disabled: authPhase === 'starting' })}`,
  };
}

export function weekStrip(plan, today, selectedDate) {
  const start = monday(today);
  return `<div class="week-strip" aria-label="Semana actual">${plan.filter(day => day.date >= start && day.date < addDays(start, 7)).map(day => `
    <button type="button" class="week-day ${day.status === 'scheduled' ? 'planned' : day.status}${day.date === today ? ' now' : ''}" data-action="pick-day" data-date="${day.date}" aria-label="${safe(formatDate(day.date))}, ${safe(day.status === 'scheduled' ? 'entrenamiento previsto' : day.title)}" aria-pressed="${day.date === selectedDate}">
      <span>${formatDate(day.date, { weekday: 'short' }).replace('.', '')}</span><strong>${Number(day.date.slice(-2))}</strong><span class="day-mark"></span>
    </button>`).join('')}</div>`;
}

function plannedZones(session, profile) {
  const zones = {};
  for (const id of session?.exerciseIds ?? []) {
    const exercise = EXERCISES[id];
    if (!exercise) continue;
    const series = planSettings(exercise, profile, session).sets;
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

export function mapPanel({ model, plan, today, planDate, map }) {
  const planned = map.mode === 'planned';
  const day = map.range === 'today' ? plan.find(item => item.date === today && item.status === 'scheduled')
    : map.range === 'tomorrow' ? plan.find(item => item.date === addDays(today, 1) && item.status === 'scheduled')
      : map.range === 'date' ? plan.find(item => item.date === planDate && item.status === 'scheduled')
        : plan.find(item => item.status === 'scheduled' && item.date >= today);
  const workStart = map.range === 'week' ? monday(today) : map.range === 'date' ? planDate : today;
  const zones = planned ? plannedZones(day, model.profile) : muscleWork(model, workStart, map.range === 'date' ? planDate : today);
  const state = planned ? 'planned' : 'worked';
  const zone = map.selected ? zones[map.selected] : null;
  const next = plan.find(item => item.status === 'scheduled' && item.date >= today);
  let detail = planned ? (day ? `Previsto para el ${formatDate(day.date)}.`
    : next ? `Descanso. La próxima sesión es el ${formatDate(next.date)}.` : 'Elige un día en el plan para programar una sesión.')
    : Object.keys(zones).length ? 'Toca un músculo para ver sus ejercicios y series.' : 'Las series de trabajo registradas aparecerán en el mapa.';
  if (map.selected && !zone) detail = planned ? 'Sin trabajo previsto para esta zona.' : 'Sin series de trabajo registradas en este periodo.';
  return `<section class="panel map-panel" aria-labelledby="map-title">
    <div class="panel-head"><div><h2 id="map-title">${safe(t('Mapa muscular'))}</h2><p class="small muted">${safe(t(planned ? 'Trabajo programado' : 'Trabajo registrado'))}</p></div></div>
    <div class="map-controls"><div class="segmented" aria-label="Vista muscular">
      <button type="button" data-action="map-mode" data-mode="worked" aria-pressed="${!planned}">${safe(t('Hecho'))}</button>
      <button type="button" data-action="map-mode" data-mode="planned" aria-pressed="${planned}">${safe(t('Plan'))}</button>
    </div><select class="map-date" id="map-range" aria-label="Periodo del mapa muscular">
      ${option('today', 'Hoy', map.range)}${planned ? option('tomorrow', 'Mañana', map.range) + option('next', 'Próxima sesión', map.range) : option('week', 'Esta semana', map.range)}${map.range === 'date' ? option('date', formatDate(planDate, { day: 'numeric', month: 'short' }), map.range) : ''}
    </select></div>
    <div class="figures"><figure>${anatomy('front', zones, map.selected, state, model.profile.setup?.sex)}<figcaption>${safe(t('Frente'))}</figcaption></figure><figure>${anatomy('back', zones, map.selected, state, model.profile.setup?.sex)}<figcaption>${safe(t('Espalda'))}</figcaption></figure></div>
    <div class="legend"><span><i class="swatch ${state}"></i>Trabajo directo</span><span><i class="swatch ${state} secondary"></i>Trabajo secundario</span></div>
    <div class="map-detail" aria-live="polite">${map.selected ? `<h3>${safe(t(MUSCLES[map.selected]))}</h3>` : ''}
      ${zone ? `<ul class="simple-list">${Object.entries(zone.exercises).map(([id, amount]) => `<li class="row small"><span>${safe(EXERCISES[id].name)}</span><span class="muted">${count(amount.direct || amount.secondary, amount.direct ? 'serie directa' : 'serie secundaria', amount.direct ? 'series directas' : 'series secundarias')}</span></li>`).join('')}</ul>` : `<p class="small muted">${safe(detail)}</p>`}
    </div></section>`;
}

function routineList(model) {
  return model.routines.length ? `<ul class="routine-list simple-list">${model.routines.map(routine => `<li class="row">
    <div><h3>${safe(routine.data.title)}</h3><details class="small muted"><summary>${count(routine.data.entries.length, 'ejercicio')}</summary><ol>${routine.data.entries.map(entry => `<li>${safe(EXERCISES[entry.exerciseId]?.name ?? entry.exerciseId)}${entry.target ? ` · ${entry.target.sets} × ${entry.target.min}–${entry.target.max}` : ''}${entry.target?.note ? `<br>${safe(entry.target.note)}` : ''}</li>`).join('')}</ol></details></div>
    <div class="actions">${button('Usar', 'routine-start', { variant: 'soft', attrs: `data-id="${routine.id}"` })}${button('Editar rutina', 'routine-edit', { variant: 'outline', symbol: 'pencil', iconOnly: true, attrs: `data-id="${routine.id}"` })}</div>
    </li>`).join('')}</ul>` : '<p class="empty">Guarda una sesión como rutina para repetirla con sus ejercicios y rangos.</p>';
}

function quickLog({ model, session, today, quickId, quickDraft }) {
  const choices = quickExercises(model);
  if (quickId && !choices.includes(quickId)) choices.unshift(quickId);
  const sameDay = model.sessions.filter(record => record.data.kind === 'gym' && record.data.date === today);
  const byId = new Set(sameDay.map(record => record.id));
  const sets = model.series.filter(record => byId.has(record.data.sessionId));
  const blocked = session && session.data.date !== today;
  return `<section class="panel quick-panel" aria-labelledby="quick-title">
    <div class="panel-head"><div><h2 id="quick-title">${safe(t('Ejercicios anclados'))}</h2>${choices.length ? '' : `<p class="small muted">${safe(t('Tus ejercicios registrados y los de tus rutinas aparecen aquí.'))}</p>`}</div>${button('Buscar ejercicio', 'quick-search', { variant: 'soft', symbol: 'plus' })}</div>
    ${blocked ? '<p class="week-note">Finaliza la sesión anterior para registrar series de hoy.</p>' : ''}
    ${choices.length ? `<ul class="quick-list">${choices.map(id => {
      const expanded = quickId === id;
      const entries = sets.filter(record => record.data.exerciseId === id);
      const units = model.profile.units;
      const recent = entries.at(-1)?.data;
      const maxWeight = units === 'kg' ? 1000 : 2204.62;
      return `<li class="quick-item"><div class="row"><div><strong>${safe(t(EXERCISES[id].name))}</strong>${recent ? `<p class="small muted">${entries.length} · ${displayWeight(recent.weight, units)} ${units} × ${recent.reps}</p>` : ''}</div>
        ${button(expanded ? 'Cerrar' : 'Agregar serie', 'quick-pick', { variant: 'outline', symbol: expanded ? 'up' : 'plus', attrs: `data-id="${id}" aria-expanded="${expanded}"` })}</div>
        ${expanded ? `${setRows(entries, units)}<form class="set-form quick-form" data-form="quick-set" data-entry="${id}" aria-label="${safe(t('Serie {n}', { n: entries.length + 1 }))}">
          <span class="quick-number">${safe(t('Serie {n}', { n: entries.length + 1 }))}</span>
          <label class="field">${safe(t('Repeticiones'))}<input name="reps" type="number" inputmode="numeric" min="1" max="500" value="${safe(quickDraft.reps)}" required></label>
          <label class="field">${safe(t('Peso ({unit})', { unit: units }))}<input name="weight" type="number" inputmode="decimal" min="0" max="${maxWeight}" step="any" value="${safe(quickDraft.weight)}" required></label>
          <button type="submit" class="btn"${blocked ? ' disabled' : ''}>${icon('check')}${safe(t('Guardar serie'))}</button>
        </form>` : ''}</li>`;
    }).join('')}</ul>` : ''}
  </section>`;
}

export const MEASUREMENTS = {
  weight: ['Peso corporal (kg)', 1, 700],
  waist: ['Cintura (cm)', 1, 400],
  hip: ['Cadera (cm)', 1, 400],
  chest: ['Pecho (cm)', 1, 400],
  arm: ['Brazo (cm)', 1, 400],
  thigh: ['Muslo (cm)', 1, 400],
  bodyFat: ['Grasa corporal (%)', 0.1, 99.9],
};

export function progressPage({ model, today, stats }) {
  const periods = progressPeriods(model, stats, today);
  const number = new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 2 });
  const weights = model.measurements.filter(record => record.data.weight != null).map(record => record.data);
  const last = weights.at(-1);
  const range = weights.slice(-40);
  const chart = range.length ? (() => {
    const dates = range.map(item => Date.parse(item.date));
    const values = range.map(item => item.weight);
    const min = Math.min(...values) - .5;
    const max = Math.max(...values) + .5;
    const first = dates[0];
    const span = dates.at(-1) - first;
    const points = values.map((value, index) => [span ? 43 + 262 * (dates[index] - first) / span : 174, 82 - 65 * (value - min) / (max - min)]);
    return `<svg class="weight-chart" viewBox="0 0 320 94" aria-hidden="true">
      <path d="M43 17h262M43 49.5h262M43 82h262" class="chart-grid"/>
      ${[[max, 17], [(min + max) / 2, 49.5], [min, 82]].map(([value, y]) =>
        `<text x="38" y="${y}" class="chart-label">${number.format(value)}</text>`).join('')}
      <polyline points="${points.map(point => point.join(',')).join(' ')}" class="chart-line"/>
      ${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" />`).join('')}</svg>
      <div class="chart-dates" dir="ltr"><span>${safe(formatDate(range[0].date, { day: 'numeric', month: 'short' }))}</span>${span ? `<span>${safe(formatDate(last.date, { day: 'numeric', month: 'short' }))}</span>` : ''}</div>`;
  })() : '';
  return `<div class="heading"><div><h1>${safe(t('Mi progreso'))}</h1></div>${button('Idioma y perfil', 'profile', { variant: 'soft', symbol: 'user' })}</div>
    <section class="progress-cards" aria-label="${safe(t('Visitas de gimnasio'))}">
      ${[['Esta semana', periods.week], ['Este mes', periods.month]].map(([heading, { done, target }]) => `<article class="panel">
        <h2>${safe(t(heading))}</h2><p class="progress-value"><b>${number.format(done)}</b> / ${number.format(target)}</p>
        <p class="small muted">${safe(t('Visitas de gimnasio'))}</p>
        ${target ? `<progress max="${target}" value="${Math.min(target, done)}" aria-label="${safe(t(heading))}"></progress>` : ''}
      </article>`).join('')}
    </section>
    <p class="progress-caption small muted">${safe(t('Meta de referencia según tu plan actual'))} · ${button('Cómo se calcula', 'method', { variant: 'subtle' })}</p>
    <div class="dashboard progress-board">
      <section class="panel"><div class="panel-head"><h2>${safe(t('Peso en el tiempo'))}</h2>${button('Agregar medidas', 'measure', { symbol: 'plus' })}</div>
      ${last ? `<p class="small muted">${safe(t('Peso más reciente'))}</p><p class="progress-value"><b>${number.format(last.weight)}</b> kg</p>${chart}` : `<p class="empty">${safe(t('Aún no hay pesos registrados.'))}</p>`}</section>
      <section class="panel"><div class="panel-head"><h2>${safe(t('Registro de medidas'))}</h2></div>
      ${model.profile.setup?.height ? `<p class="small muted">${safe(t('Altura (cm)'))} · ${number.format(model.profile.setup.height)}</p>` : ''}
      ${model.measurements.length ? `<ul class="measurement-list">${model.measurements.slice().reverse().map(({ id, data }) => `<li class="quick-item"><div class="row">
        <strong>${safe(formatDate(data.date, { year: 'numeric', day: 'numeric', month: 'short' }))}</strong>${button('Editar medidas', 'measure', { variant: 'outline', symbol: 'pencil', iconOnly: true, attrs: `data-id="${id}"` })}</div>
        <dl>${Object.entries(MEASUREMENTS).filter(([key]) => data[key] != null).map(([key, [label]]) => `<div><dt>${safe(t(label))}</dt><dd>${number.format(data[key])}</dd></div>`).join('')}</dl>
      </li>`).join('')}</ul>` : `<p class="empty">${safe(t('Todas las medidas son opcionales.'))}</p>`}</section>
    </div>`;
}

export function todayPage(context) {
  const { model, plan, stats, activity, recovery, today, session } = context;
  const todayPlan = plan.find(day => day.date === today && day.status === 'scheduled');
  const next = plan.find(day => day.status === 'scheduled');
  const goal = GOALS[model.profile.goal];
  const title = session?.data.title ?? todayPlan?.title ?? 'Empieza cuando quieras';
  const subtitle = session ? `${count(sessionSets(model, session.id).length, 'serie')} en la sesión actual`
    : todayPlan ? `${count(todayPlan.exerciseIds.length, 'ejercicio')} · ${model.profile.minutes} min previstos${todayPlan.cardio ? ' · cardio opcional' : ''}`
      : next ? `Tu próxima sesión es el ${formatDate(next.date)}.` : 'Elige tus días disponibles o registra una sesión libre.';
  return `<div class="heading"><div><h1>${safe(t('Hoy'))}</h1><p>${safe(formatDate(today))}</p></div><a class="chip" href="#plan">${icon('bolt')}${safe(t(goal.label))}</a></div>
    <div class="dashboard today-grid">${quickLog(context)}<section class="panel hero" aria-label="Entrenamiento de hoy">
    <div class="hero-content"><div class="hero-date">${icon('dumbbell')}${safe(t(session ? 'Sesión en curso' : 'Mi entrenamiento'))}</div><h2>${safe(session && session.data.title !== 'Registro rápido' ? title : t(title))}</h2><p>${safe(subtitle)}</p></div>
    <div class="hero-actions">${session ? `<a class="btn light" href="#sesion">${icon('dumbbell')}${safe(t('Continuar sesión'))}</a>`
      : button(todayPlan ? 'Empezar sesión' : 'Sesión libre', todayPlan ? 'plan-start' : 'free-start', { variant: 'light', symbol: todayPlan ? 'dumbbell' : 'plus', attrs: `data-date="${today}"` })}
      ${todayPlan && !session ? button('Sesión libre', 'free-start', { variant: 'ghost-light' }) : ''}
      ${button('Cardio o deporte', 'cardio', { variant: 'ghost-light', symbol: 'clock', attrs: todayPlan?.cardio ? `data-mode="${todayPlan.cardio.mode}" data-minutes="${todayPlan.cardio.minutes}"` : '' })}</div>
    </section><section class="panel"><div class="panel-head"><div><h2>${safe(t('Esta semana'))}</h2><p class="small muted">${stats.current.length} de ${stats.desired} días de gimnasio</p></div><a class="btn soft" href="#plan">${safe(t('Ver plan'))}${icon('chevron')}</a></div>
    ${weekStrip(plan, today, '')}<p class="week-note">${stats.habitual === null ? 'Frecuencia inicial según tus días disponibles.' : `Tu ritmo reciente es de ${count(stats.habitual, 'día')} por semana.`}</p>
    ${activity.runs || activity.sports ? `<p class="week-note">${activity.runs ? `${count(activity.runs, 'corrida')}${activity.km ? ` · ${distance(activity.km)} km` : ''}` : ''}${activity.runs && activity.sports ? ' · ' : ''}${activity.sports ? count(activity.sports, 'sesión de otros deportes', 'sesiones de otros deportes') : ''}</p>` : ''}</section>
    ${mapPanel(context)}
    <section class="panel"><div class="panel-head"><div><h2>${safe(t('Recuperación'))}</h2><p class="small muted">${recovery.light ? 'Para hoy, Serie sugiere una sesión más ligera.' : recovery.checked ? 'Estado de hoy registrado.' : 'Registra cómo dormiste, comiste y cómo te sientes.'}</p></div>${button(recovery.checked ? 'Editar' : 'Registrar', 'recovery', { variant: 'soft' })}</div>
    ${recovery.factors.length ? `<p class="small muted">${safe(recovery.factors.join(' · '))}</p>` : ''}</section>
    <section class="panel"><div class="panel-head"><h2>${safe(t('Mis rutinas'))}</h2><div class="actions">${button('Importar rutinas', 'routine-import', { variant: 'subtle' })}${button('Nueva rutina', 'routine-new', { variant: 'subtle', symbol: 'plus' })}</div></div>${routineList(model)}</section></div>`;
}

const distance = value => new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 }).format(value);

function pace(minutes, kilometers) {
  const seconds = Math.round(minutes * 60 / kilometers);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} min/km`;
}

function activityDetails(data) {
  const pieces = [`${data.minutes} min`];
  if (data.distance > 0) pieces.push(`${distance(data.distance)} km`);
  if (data.mode === 'run' && data.distance > 0) pieces.push(pace(data.minutes, data.distance));
  if (exertionLoad(data) !== null) pieces.push(`esfuerzo ${data.effort}/10`);
  if (data.source) pieces.push(data.source === 'strava' ? 'Strava' : 'Garmin');
  return pieces.join(' · ');
}

function planOutput(context) {
  const { model, plan, today, planDate, session } = context;
  const date = planDate;
  const day = plan.find(value => value.date === date);
  const next = plan.find(value => value.status === 'scheduled' && value.date > date);
  const title = day?.title ?? 'Descanso';
  return `<div class="day-output"><div class="panel-head"><div><p class="small muted">${safe(formatDate(date))}</p><h2>${safe(title)}</h2></div>${day?.status === 'scheduled' ? `<span class="chip neutral">${model.profile.minutes} min</span>` : ''}</div>
    ${day?.status === 'scheduled' ? `<p class="small muted">${safe(day.reason)}</p><ul class="exercise-list">${day.exerciseIds.map(id => {
      const ex = EXERCISES[id];
      const range = planSettings(ex, model.profile, day);
      return `<li class="row"><span>${safe(t(ex.name))}</span><span class="small muted">${range.sets} × ${range.min}–${range.max}</span></li>`;
    }).join('')}</ul>${day.cardio ? `<p class="week-note">Cardio opcional · ${safe(cardioLabel(day.cardio.mode))} · ${day.cardio.minutes} min</p>` : ''}`
      : day?.status === 'done' ? '<p class="small muted">Las series de esta visita están en el historial.</p>'
        : next ? `<p class="small muted">Próximo entrenamiento el ${safe(formatDate(next.date))}.</p>` : '<p class="small muted">Programa ejercicios para este día desde el plan.</p>'}
    <div class="actions">${day?.status === 'scheduled' && date === today && !session ? button('Empezar sesión', 'plan-start', { symbol: 'dumbbell', attrs: `data-date="${date}"` }) : ''}
    ${date >= today && day?.status !== 'done' ? button(day?.status === 'scheduled' ? 'Editar o mover' : 'Planear este día', 'plan-edit', { variant: 'outline', symbol: 'pencil', attrs: `data-date="${date}"` }) : ''}
    ${day?.status === 'done' ? `<a class="btn outline" href="#historial">${icon('history')}Ver historial</a>` : ''}</div></div>`;
}

export function planPage(context) {
  const { model, plan, stats, activity, today, planDate } = context;
  const goal = GOALS[model.profile.goal];
  const tomorrow = addDays(today, 1);
  return `<div class="heading"><div><h1>${safe(t('Plan semanal'))}</h1><p>${stats.current.length} de ${stats.desired} días de gimnasio registrados</p></div>${button('Ajustar plan', 'preferences', { variant: 'soft', symbol: 'tune' })}</div>
  <div class="dashboard"><div class="column"><section class="panel"><div class="panel-head"><div><h2>Tu semana</h2><p class="small muted">${stats.habitual === null ? 'Frecuencia inicial según tus días disponibles' : `Ritmo habitual · ${count(stats.habitual, 'día')} por semana`}</p></div></div>
  ${weekStrip(plan, today, planDate)}<div class="actions">${button('Hoy', 'pick-day', { variant: 'subtle', attrs: `data-date="${today}"` })}${button('Mañana', 'pick-day', { variant: 'subtle', attrs: `data-date="${tomorrow}"` })}</div>${planOutput(context)}</section>
  <section class="panel"><div class="panel-head"><h2>${safe(t(goal.label))}</h2>${button('Cómo se calcula', 'method', { variant: 'subtle' })}</div><div class="goal-callout"><p>${safe(t(goal.copy))}${model.profile.goal === 'athletic' ? ` Prioridad actual: ${safe(athleticLabel(model.profile.athletic).toLowerCase())}.` : ''}</p></div>
  <div class="actions section-actions">${button(model.profile.onboarding ? 'Editar encuesta' : 'Completar encuesta inicial', 'intro', { variant: 'outline' })}</div></section>
  <section class="panel"><div class="panel-head"><h2>Actividad de la semana</h2></div><ul class="simple-list"><li class="row"><span>Corridas</span><strong>${activity.runs}${activity.km ? ` · ${distance(activity.km)} km` : ''}</strong></li>
    ${activity.expectedRuns === null ? '' : `<li class="row"><span>${activity.habitualRuns === null ? 'Corridas indicadas en la encuesta' : 'Corridas habituales'}</span><strong>${activity.expectedRuns}</strong></li>`}
    ${activity.expectedKm > 0 ? `<li class="row"><span>Kilometraje de referencia semanal</span><strong>${distance(activity.expectedKm)} km</strong></li>` : ''}
    <li class="row"><span>Otros deportes</span><strong>${activity.sports}</strong></li>
    ${activity.effortCount ? `<li class="row"><span>Carga con esfuerzo registrado</span><strong>${activity.points} puntos</strong></li>` : ''}</ul></section></div>
  ${mapPanel(context)}</div>`;
}

function setRows(sets, units) {
  return sets.length ? `<div class="set-list">${sets.map(({ id, data }, index) => `<div class="set-row row"><div><span class="set-value">${index + 1}. ${displayWeight(data.weight, units)} ${units} × ${data.reps}</span> <span class="small muted">${data.warmup ? 'Calentamiento' : data.rir === null ? '' : `${data.rir === 5 ? '5+' : data.rir} en reserva`}</span></div>
    ${button('Editar serie', 'set-edit', { variant: 'outline', symbol: 'pencil', iconOnly: true, attrs: `data-id="${id}"` })}</div>`).join('')}</div>` : '';
}

function exerciseCard(context, entry, index, sets) {
  const { model, session, expandedEntry, drafts, recovery } = context;
  const exercise = EXERCISES[entry.exerciseId];
  const units = model.profile.units;
  const target = { ...settings(exercise, model.profile), ...entry.target };
  const previous = exerciseHistory(model, exercise.id, session.id)[0];
  const prior = previous?.sets.at(-1);
  const previousLine = prior ? `Última vez: ${displayWeight(prior.weight, units)} ${units} × ${prior.reps}` : `Meta inicial: ${target.sets} × ${target.min}–${target.max}`;
  const open = entry.id === expandedEntry;
  let suggestion = open ? progression(model, exercise, target, session.id) : null;
  if (suggestion && recovery.light && ['load', 'reps'].includes(suggestion.kind)) suggestion = {
    ...suggestion, kind: 'hold', label: 'Mantén la carga hoy', reason: 'La sesión de hoy tiene un ajuste de recuperación.',
  };
  const last = sets.at(-1)?.data ?? prior;
  const draft = drafts.get(entry.id) ?? { weight: last ? displayWeight(last.weight, units) : exercise.equipment === 'body' ? 0 : '', reps: last?.reps ?? target.min, warmup: 'work' };
  return `<article class="exercise"><div class="row"><button type="button" class="exercise-title" data-action="entry-toggle" data-id="${entry.id}" aria-expanded="${open}">${icon('dumbbell')}<span class="exercise-name">${safe(t(exercise.name))}</span><span class="count">${count(sets.length, 'serie')}</span>${icon(open ? 'up' : 'down')}</button><div class="step-controls">
    ${button('Subir ejercicio', 'entry-move', { variant: 'outline', symbol: 'up', iconOnly: true, disabled: index === 0, attrs: `data-id="${entry.id}" data-direction="-1"` })}${button('Bajar ejercicio', 'entry-move', { variant: 'outline', symbol: 'down', iconOnly: true, disabled: index === session.data.entries.length - 1, attrs: `data-id="${entry.id}" data-direction="1"` })}</div></div>
    ${open ? `<div class="exercise-body"><div class="entry-meta"><span>${safe(previousLine)} · ${exercise.equipment === 'dumbbell' ? 'peso por mancuerna' : exercise.equipment === 'body' ? 'carga añadida' : EQUIPMENT[exercise.equipment]}</span>${button('Editar objetivo', 'target-edit', { variant: 'subtle', attrs: `data-id="${entry.id}"` })}</div>
    ${target.note ? `<p class="small muted">${safe(target.note)}</p>` : ''}
    <div class="suggestion"><div class="row"><strong>${safe(t(suggestion.label))}</strong>${suggestion.weight !== null && suggestion.kind !== 'hold' ? button('Usar sugerencia', 'apply-target', { variant: 'soft', attrs: `data-id="${entry.id}"` }) : ''}</div><p>${safe(t(suggestion.reason))}</p></div>
    <form class="set-form" data-form="set" data-entry="${entry.id}"><label class="field">Peso (${units})<input name="weight" type="number" inputmode="decimal" min="0" max="${units === 'kg' ? 1000 : 2204.62}" step="any" value="${safe(draft.weight)}" required></label>
    <label class="field">Reps<input name="reps" type="number" inputmode="numeric" min="1" max="500" value="${safe(draft.reps)}" required></label><label class="field">Serie<select name="warmup">${option('work', 'Trabajo', draft.warmup)}${option('warmup', 'Calentamiento', draft.warmup)}</select></label>
    <button class="btn" type="submit">${icon('check')}Registrar serie</button></form>
    ${setRows(sets, units)}</div>` : ''}</article>`;
}

export function sessionPage(context) {
  const { model, session } = context;
  if (!session) return '<section class="panel"><h1>Sesión</h1><p class="empty">Abre una sesión desde Hoy para empezar.</p><a class="btn" href="#hoy">Ir a Hoy</a></section>';
  const entries = session.data.entries;
  const sets = sessionSets(model, session.id);
  return `<div class="session-layout"><div class="heading"><div><h1>${safe(session.data.title)}</h1><p>${count(sets.length, 'serie')} · ${safe(formatDate(session.data.date))}</p></div>${button('Finalizar', 'finish', { symbol: 'check' })}</div>
    ${entries.length ? entries.map((entry, index) => exerciseCard(context, entry, index, sets.filter(set => set.data.entryId === entry.id))).join('')
      : '<div class="session-banner">Agrega un ejercicio para registrar tu primera serie.</div>'}
    <div class="session-footer">${button('Agregar ejercicio', 'exercise-add', { symbol: 'plus', disabled: entries.length >= 30 })}${button('Guardar como rutina', 'routine-save', { variant: 'outline', disabled: !entries.length, attrs: `data-id="${session.id}"` })}</div>
    </div>`;
}

export function historyPage(context) {
  const { model, historyFilter, openHistory } = context;
  const units = model.profile.units;
  const exerciseIds = [...new Set(model.series.map(set => set.data.exerciseId))];
  const filter = historyFilter;
  const records = model.sessions.filter(({ id, data }) => filter ? model.series.some(set => set.data.sessionId === id && set.data.exerciseId === filter) : data.kind === 'cardio' || sessionSets(model, id).length);
  return `<div class="session-layout"><div class="heading"><div><h1>${safe(t('Historial'))}</h1><p>${safe(t('Revisa las sesiones y vuelve a usar tus ejercicios.'))}</p></div>${button('Strava y Garmin', 'sources', { variant: 'soft' })}</div><section class="panel">
    <div class="filters"><label class="field">Ejercicio<select id="history-filter" aria-label="Ejercicio">${option('', 'Todos los ejercicios', filter)}${exerciseIds.map(id => option(id, EXERCISES[id].name, filter)).join('')}</select></label></div>
    <div class="history-list">${records.length ? records.map(({ id, data }) => {
      const sets = sessionSets(model, id).filter(set => !filter || filter === set.data.exerciseId);
      return `<details class="history-item" data-history="${id}"${openHistory.has(id) ? ' open' : ''}><summary><span class="history-title">${safe(data.title)}</span><span class="history-meta">${safe(formatDate(data.date))} · ${data.kind === 'cardio' ? safe(activityDetails(data)) : count(sets.length, 'serie')}</span></summary><div class="history-body">
      ${data.kind === 'cardio' ? `<p>${data.inGym ? 'Realizado en gimnasio' : 'Realizado fuera del gimnasio'}</p>` : data.entries.filter(entry => !filter || filter === entry.exerciseId).map(entry => `<div class="stack"><h3>${safe(t(EXERCISES[entry.exerciseId].name))}</h3>${setRows(sets.filter(set => set.data.entryId === entry.id), units)}</div>`).join('')}
      ${data.kind === 'gym' && data.entries.length ? `<div class="actions section-actions">${button('Repetir sesión', 'repeat-session', { variant: 'soft', attrs: `data-id="${id}"` })}${button('Guardar como rutina', 'routine-save', { variant: 'outline', attrs: `data-id="${id}"` })}${data.endedAt ? button('Preparar para Strava', 'strava-draft', { variant: 'outline', attrs: `data-id="${id}"` }) : ''}</div>` : ''}</div></details>`;
    }).join('') : '<p class="empty">Tu historial aparecerá al registrar un entrenamiento.</p>'}</div></section></div>`;
}

export function checks(name, options, values, filter = Object.keys(options)) {
  return `<div class="choices">${filter.map(value => `<label><input type="checkbox" name="${name}" value="${safe(value)}"${mark(values.includes(value))}>${safe(t(options[value]))}</label>`).join('')}</div>`;
}

export function exerciseChoices(values = [], buttonMode = false) {
  return `<label class="field">${safe(t('Buscar ejercicio'))}<input id="exercise-search" type="search" autocomplete="off"></label>
  <div class="catalog" aria-label="Ejercicios">${Object.values(EXERCISES).map(exercise => {
    const attrs = `data-search="${safe(`${exercise.name} ${t(exercise.name)} ${EQUIPMENT[exercise.equipment]} ${t(EQUIPMENT[exercise.equipment])}`)}"`;
    return buttonMode ? `<button class="btn outline" type="button" data-action="${buttonMode === 'quick' ? 'quick-pick' : 'exercise-pick'}" data-id="${exercise.id}" ${attrs}><span>${safe(t(exercise.name))}<br><small class="muted">${safe(t(EQUIPMENT[exercise.equipment]))}</small></span>${icon('plus')}</button>`
      : `<label class="checkbox" ${attrs}><input name="exercises" value="${exercise.id}" type="checkbox"${mark(values.includes(exercise.id))}><span>${safe(t(exercise.name))}</span></label>`;
  }).join('')}</div>`;
}

export function cardioOptions(value) { return Object.entries(CARDIO).map(([key, label]) => option(key, label, value)).join(''); }
