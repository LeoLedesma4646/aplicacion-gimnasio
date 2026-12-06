import { ATHLETIC, EQUIPMENT, EXERCISES, GOALS, MUSCLES } from './catalog.mjs';
import {
  DAY_NAMES, activeSession, addDays, buildPlan, dateKey, displayWeight, formatDate,
  kg, monday, progression, readModel, settings,
} from './model.mjs';
import { createStore, readLocal, uid } from './store.mjs';
import {
  button, cardioOptions, checks, chrome, exerciseChoices, historyPage, icon, option,
  planPage, safe, sessionPage, todayPage,
} from './views.mjs';

const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const pages = { hoy: todayPage, plan: planPage, historial: historyPage, sesion: sessionPage };
const drafts = new Map();
const openHistory = new Set();
const map = { mode: 'planned', range: 'next', selected: '' };
let expandedEntry = '';
let planDate = dateKey();
let historyFilter = '';
let user = null;
let firebase;
let authPhase = 'starting';
let toastTimer;
let store = createStore({ change: storeChanged });

function route() { const page = location.hash.slice(1); return Object.hasOwn(pages, page) ? page : 'hoy'; }

function context() {
  const model = readModel(store.records);
  const today = dateKey();
  const session = activeSession(model);
  return { model, today, session, ...buildPlan(model, today), planDate, map, drafts, expandedEntry, historyFilter, openHistory };
}

function renderChrome() {
  const layout = chrome(route(), user, store.status(), authPhase);
  for (const [id, html] of Object.entries({
    'desktop-nav': layout.nav, 'mobile-nav': layout.nav, 'sidebar-account': layout.sidebar,
    breadcrumb: layout.breadcrumb, 'top-actions': layout.actions,
  })) {
    const area = document.getElementById(id);
    if (area.innerHTML !== html) area.innerHTML = html;
  }
}

function render() {
  const view = context();
  if (!view.session?.data.entries.some(item => item.id === expandedEntry) && expandedEntry !== 'collapsed') {
    expandedEntry = view.session?.data.entries[0]?.id ?? '';
    view.expandedEntry = expandedEntry;
  }
  renderChrome();
  main.innerHTML = pages[route()](view);
}

function storeChanged(changed) {
  if (changed && !document.activeElement?.closest('.set-form input, .set-form select')) render();
  else renderChrome();
}

function go(page) {
  if (route() === page) render();
  else location.hash = page;
}

function notice(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('visible');
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3100);
}

function openDialog(title, body, form = '', attrs = '') {
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${safe(title)}</h2>${button('Cerrar', 'dialog-close', { variant: 'outline', symbol: 'close', iconOnly: true })}</div>
    ${form ? `<form class="dialog-body" data-form="${form}" ${attrs}>${body}<div class="form-error" role="alert"></div></form>` : `<div class="dialog-body">${body}</div>`}`;
  if (!dialog.open) dialog.showModal();
}

function formError(message) {
  const area = dialog.querySelector('.form-error');
  if (area) area.textContent = message;
  else notice(message);
}

const submitButton = (label = 'Guardar cambios') => `<button class="btn" type="submit">${icon('check')}${safe(label)}</button>`;
const entryFor = (exerciseId, profile, target) => ({ id: uid(), exerciseId, target: target ?? settings(EXERCISES[exerciseId], profile) });

function saveSession(session, changes) {
  store.save([{ id: session.id, type: 'session', data: { ...session.data, ...changes } }]);
}

function start(title, items = []) {
  const { session, today, model } = context();
  if (session) {
    go('sesion');
    notice('Tienes una sesión en curso. Puedes continuarla aquí.');
    return;
  }
  const entries = items.map(item => typeof item === 'string' ? entryFor(item, model.profile) : entryFor(item.exerciseId, model.profile, item.target));
  expandedEntry = entries[0]?.id ?? '';
  store.save([{ id: uid(), type: 'session', data: { date: today, title, kind: 'gym', startedAt: Date.now(), endedAt: null, entries } }]);
  go('sesion');
  if (!entries.length) openDialog('Agregar ejercicio', exerciseChoices([], true));
}

function accountDialog() {
  if (!user) {
    openDialog('Cuenta y acceso', `<p>Usa Google para sincronizar tus entrenamientos entre dispositivos.</p><p class="small muted">Los registros del modo local quedan en este navegador.</p>
      <div class="dialog-actions">${button('Continuar con Google', 'google')}</div>`);
    return;
  }
  const data = readLocal().records;
  const pending = Object.values(data).some(record => !record.data.deleted && !store.records[record.id]);
  openDialog('Mi cuenta', `<div class="stack"><p><strong>${safe(user.displayName || 'Cuenta de Google')}</strong></p><p class="small muted">${safe(user.email)}</p><p class="small muted">${safe(store.status().label)}</p></div>
    <div class="dialog-actions">${pending ? button('Copiar registros locales', 'import-local', { variant: 'soft' }) : ''}${button('Cerrar sesión', 'logout', { variant: 'outline' })}</div>`);
}

function authMessage(error) {
  return {
    'auth/popup-closed-by-user': 'Cerraste la ventana de Google. Puedes intentarlo de nuevo.',
    'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.',
    'auth/network-request-failed': 'Conéctate a internet para entrar con Google.',
    'auth/operation-not-allowed': 'Google todavía no está habilitado para esta app.',
    'auth/unauthorized-domain': 'Esta dirección aún debe autorizarse en Firebase.',
  }[error?.code] ?? 'No se pudo abrir Google. Inténtalo de nuevo con conexión.';
}

let signingIn = false;
async function signIn() {
  if (signingIn) return;
  if (!firebase) {
    notice('Conéctate a internet y vuelve a cargar para entrar con Google.');
    return;
  }
  signingIn = true;
  try { await firebase.login(); if (dialog.open) dialog.close(); }
  catch (error) { notice(authMessage(error)); }
  finally { signingIn = false; }
}

function field(label, name, value, attributes = '') {
  return `<label class="field">${safe(label)}<input name="${name}" value="${safe(value)}" ${attributes}></label>`;
}

function preferences() {
  const { model, today } = context();
  const profile = model.profile;
  const thisWeek = monday(today);
  const overridden = profile.overrides?.start === thisWeek;
  const choices = Object.fromEntries(DAY_NAMES.map((name, index) => [index, name.slice(0, 3)]));
  const goalOptions = Object.entries(GOALS).map(([id, value]) => option(id, value.label, profile.goal)).join('');
  openDialog('Ajustar el plan', `<label class="field">Objetivo<select name="goal" aria-label="Objetivo">${goalOptions}</select></label>
    <div class="two-fields">${field('Minutos por sesión', 'minutes', profile.minutes, 'type="number" min="20" max="120" required')}
    <label class="field">Unidad de carga<select name="units">${option('kg', 'Kilogramos', profile.units)}${option('lb', 'Libras', profile.units)}</select></label></div>
    <fieldset><legend>Días habituales disponibles</legend>${checks('days', choices, profile.days.map(String))}</fieldset>
    <label class="checkbox"><input type="checkbox" name="adapt"${profile.adapt ? ' checked' : ''}>Ajustar la frecuencia con mi asistencia reciente</label>
    <fieldset><legend>Disponibilidad de esta semana</legend><label class="checkbox"><input type="checkbox" name="override"${overridden ? ' checked' : ''}>Usar un horario distinto esta semana</label><div class="stack" style="margin-top:8px">${checks('weekdays', choices, (overridden ? profile.overrides.days : profile.days).map(String))}</div></fieldset>
    <fieldset><legend>Equipo disponible</legend>${checks('equipment', EQUIPMENT, profile.equipment)}</fieldset>
    <fieldset><legend>Músculos prioritarios</legend>${checks('priorities', MUSCLES, profile.priorities)}</fieldset>
    <div class="two-fields"><label class="field">Tipo de cardio<select name="cardio">${cardioOptions(profile.cardio)}</select></label>
    <label class="field">Prioridad atlética<select name="athletic">${Object.entries(ATHLETIC).map(([id, label]) => option(id, label, profile.athletic)).join('')}</select></label></div>
    <div class="dialog-actions">${submitButton('Actualizar plan')}</div>`, 'preferences');
}

function showMethod() {
  openDialog('Cómo se calcula tu plan', `<ol class="method">
    <li><strong>Tu frecuencia.</strong> Cuenta cada fecha con un entrenamiento de gimnasio registrado. Con dos a cuatro semanas completas de historial, toma la mediana de visitas por semana y la ajusta a tus días disponibles. Si cambias la disponibilidad de esta semana, se usa esa agenda.</li>
    <li><strong>Qué toca entrenar.</strong> Considera tu objetivo, tiempo y equipo. Da prioridad a los grupos que marcaste y a los que han acumulado menos trabajo, y reparte patrones de movimiento. El mapa marca en rojo lo registrado y en verde lo programado.</li>
    <li><strong>Progresión por ejercicio.</strong> Compara la misma variante, carga y número de series. Si te quedan repeticiones en reserva, propone sumar una repetición. Si alcanzas el máximo en todas las series durante dos sesiones y confirmas al menos dos repeticiones en reserva al final, propone el incremento que elegiste.</li>
  </ol><p class="small muted">Los rangos, incrementos y umbrales son puntos de partida ajustables. Puedes editar las sesiones antes de entrenar.</p>
  <div class="source-links small"><a href="https://peerj.com/articles/14142/" target="_blank" rel="noopener">Estudio sobre la progresión</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/" target="_blank" rel="noopener">Guía del ACSM</a></div>`);
}

function editPlan(date) {
  const { plan, today } = context();
  const day = plan.find(item => item.date === date);
  if (date < today || day?.status === 'done') return;
  const scheduled = day?.status === 'scheduled';
  openDialog('Editar sesión del plan', `${field('Fecha', 'date', date, `type="date" min="${today}" max="${addDays(monday(today), 13)}" required`)}
    ${field('Nombre', 'title', scheduled ? day.title : 'Entrenamiento', 'maxlength="100" required')}
    ${exerciseChoices(scheduled ? day.exerciseIds : [])}
    <div class="dialog-actions">${scheduled ? button('Marcar descanso', 'plan-rest', { variant: 'outline', attrs: `data-date="${date}"` }) : ''}${submitButton()}</div>`, 'plan', `data-date="${date}"`);
}

function editRoutine(existing, session) {
  const entries = existing?.data.entries ?? session?.data.entries ?? [];
  const title = existing?.data.title ?? session?.data.title ?? '';
  const attrs = `data-id="${existing?.id ?? ''}" data-session="${session?.id ?? ''}"`;
  openDialog(existing ? 'Editar rutina' : 'Guardar rutina', `${field('Nombre de la rutina', 'title', title, 'maxlength="100" required')}
    ${exerciseChoices(entries.map(entry => entry.exerciseId))}<div class="dialog-actions">${submitButton('Guardar rutina')}</div>`, 'routine', attrs);
}

function editSet(record) {
  const { units } = context().model.profile;
  const data = record.data;
  openDialog('Editar serie', `<p class="muted small">${safe(EXERCISES[data.exerciseId].name)}</p><div class="two-fields">
    ${field(`Peso (${units})`, 'weight', displayWeight(data.weight, units), `type="number" inputmode="decimal" min="0" max="${units === 'kg' ? 1000 : 2204.62}" step="any" required`)}
    ${field('Repeticiones', 'reps', data.reps, 'type="number" inputmode="numeric" min="1" max="500" required')}</div>
    <label class="field">Tipo de serie<select name="warmup">${option('work', 'Trabajo', data.warmup ? 'warmup' : 'work')}${option('warmup', 'Calentamiento', data.warmup ? 'warmup' : 'work')}</select></label>
    <label class="field">Repeticiones en reserva<select name="rir" aria-label="Repeticiones en reserva">${option('', 'Sin registrar', data.rir === null ? '' : String(data.rir))}${Array.from({ length: 6 }, (_, index) => option(String(index), index === 5 ? '5 o más' : String(index), String(data.rir))).join('')}</select></label>
    <p class="small muted">Indica cuántas repeticiones más calculas que podías hacer con buena técnica.</p>
    <div class="dialog-actions">${button('Quitar serie', 'set-remove', { variant: 'danger', attrs: `data-id="${record.id}"` })}${submitButton()}</div>`, 'edit-set', `data-id="${record.id}"`);
}

function editTarget(entry, profile) {
  const current = { ...settings(EXERCISES[entry.exerciseId], profile), ...entry.target };
  openDialog('Objetivo del ejercicio', `<p class="muted small">${safe(EXERCISES[entry.exerciseId].name)}</p><div class="two-fields">
    ${field('Repeticiones mínimas', 'min', current.min, 'type="number" min="1" max="50" required')}${field('Repeticiones máximas', 'max', current.max, 'type="number" min="1" max="50" required')}
    ${field('Series de trabajo', 'sets', current.sets, 'type="number" min="1" max="12" required')}${field(`Incremento (${profile.units})`, 'step', displayWeight(current.step, profile.units), 'type="number" min="0" max="100" step="any" required')}</div><div class="dialog-actions">${submitButton()}</div>`, 'target', `data-id="${entry.id}"`);
}

function logCardio(mode, minutes) {
  const { model, today } = context();
  openDialog('Registrar cardio', `<label class="field">Actividad<select name="mode">${cardioOptions(mode || model.profile.cardio)}</select></label><div class="two-fields">
    ${field('Fecha', 'date', today, `type="date" max="${today}" required`)}${field('Minutos', 'minutes', minutes || 20, 'type="number" inputmode="numeric" min="1" max="600" required')}</div>
    <label class="checkbox"><input type="checkbox" name="inGym">Lo hice en el gimnasio</label>
    <div class="dialog-actions">${submitButton('Registrar actividad')}</div>`, 'cardio');
}

function savePlan(date, data) {
  return { id: `plan-${date}`, type: 'plan', data: { date, ...data } };
}

const rest = { rest: true, exerciseIds: [], title: 'Descanso', cardio: null };

function chooseDay(date) {
  planDate = date;
  const { today } = context();
  map.mode = date < today ? 'worked' : 'planned';
  map.range = date === addDays(today, 1) ? 'tomorrow' : date === today ? 'today' : 'date';
  map.selected = '';
  go('plan');
}

const actions = {
  account: accountDialog,
  google: signIn,
  async logout() {
    try { await firebase.logout(); dialog.close(); notice('Cerraste tu sesión de Google.'); }
    catch (error) { notice(authMessage(error)); }
  },
  'import-local'() {
    if (!user) return;
    const records = Object.values(readLocal().records).filter(record => !record.data.deleted && !store.records[record.id]);
    if (records.length) store.save(records);
    dialog.close();
    notice(records.length ? 'Registros copiados a tu cuenta.' : 'Tus registros ya están en la cuenta.');
  },
  sync() { store.retry(); if (!user) accountDialog(); else notice(store.status().label); },
  'dialog-close'() { dialog.close(); },
  preferences,
  method: showMethod,
  'pick-day'({ date }) { chooseDay(date); },
  'map-mode'({ mode }) {
    if (map.mode === mode) return;
    map.mode = mode;
    map.range = mode === 'planned' ? 'next' : 'today';
    map.selected = '';
    render();
    document.querySelector(`[data-action="map-mode"][data-mode="${mode}"]`)?.focus();
  },
  muscle({ muscle }, control) {
    map.selected = map.selected === muscle ? '' : muscle;
    const index = [...document.querySelectorAll(`[data-muscle="${muscle}"]`)].indexOf(control);
    render();
    document.querySelectorAll(`[data-muscle="${muscle}"]`)[index]?.focus();
  },
  'plan-edit'({ date }) { editPlan(date); },
  'plan-rest'({ date }) { store.save([savePlan(date, rest)]); dialog.close(); notice('Día marcado como descanso.'); },
  'free-start'() { start('Sesión libre'); },
  'plan-start'({ date }) {
    const selection = context().plan.find(item => item.date === date && item.status === 'scheduled');
    if (selection) start(selection.title, selection.exerciseIds);
  },
  cardio({ mode, minutes }) { logCardio(mode, minutes); },
  'exercise-add'() { openDialog('Agregar ejercicio', exerciseChoices([], true)); },
  'exercise-pick'({ id }) {
    const { model, session } = context();
    if (!session || !EXERCISES[id] || session.data.entries.length >= 30) return;
    const entry = entryFor(id, model.profile);
    expandedEntry = entry.id;
    saveSession(session, { entries: [...session.data.entries, entry] });
    dialog.close();
    document.querySelector(`[data-entry="${entry.id}"] input`)?.focus();
  },
  'entry-toggle'({ id }) { expandedEntry = expandedEntry === id ? 'collapsed' : id; render(); document.querySelector(`[data-action="entry-toggle"][data-id="${id}"]`)?.focus(); },
  'entry-move'({ id, direction }) {
    const { session } = context();
    if (!session) return;
    const entries = [...session.data.entries];
    const from = entries.findIndex(item => item.id === id);
    const to = from + Number(direction);
    if (from < 0 || to < 0 || to >= entries.length) return;
    [entries[from], entries[to]] = [entries[to], entries[from]];
    saveSession(session, { entries });
  },
  'apply-target'({ id }) {
    const { model, session } = context();
    const entry = session?.data.entries.find(item => item.id === id);
    if (!entry) return;
    const exercise = EXERCISES[entry.exerciseId];
    const suggestion = progression(model, exercise, entry.target, session.id);
    if (suggestion.weight === null) return;
    drafts.set(id, { weight: displayWeight(suggestion.weight, model.profile.units), reps: suggestion.reps, warmup: 'work' });
    render();
    document.querySelector(`[data-entry="${id}"] input`)?.focus();
  },
  'target-edit'({ id }) {
    const { model, session } = context();
    const entry = session?.data.entries.find(item => item.id === id);
    if (entry) editTarget(entry, model.profile);
  },
  'set-edit'({ id }) { const record = store.records[id]; if (record) editSet(record); },
  'set-remove'({ id }) {
    const record = store.records[id];
    if (record?.type !== 'set') return;
    store.save([{ id, type: 'set', data: { ...record.data, deleted: true } }]);
    dialog.close();
    notice('Serie quitada.');
  },
  'routine-new'() { editRoutine(); },
  'routine-edit'({ id }) { const item = store.records[id]; if (item) editRoutine(item); },
  'routine-save'({ id }) { const session = store.records[id]; if (session) editRoutine(null, session); },
  'routine-start'({ id }) { const item = store.records[id]; if (item) start(item.data.title, item.data.entries); },
  'repeat-session'({ id }) { const item = store.records[id]; if (item) start(item.data.title, item.data.entries); },
  finish() {
    const { session } = context();
    if (!session) return;
    saveSession(session, { endedAt: Date.now() });
    expandedEntry = '';
    drafts.clear();
    openHistory.add(session.id);
    map.mode = 'worked';
    map.range = 'today';
    go('historial');
    notice('Entrenamiento registrado.');
  },
};

function setValues(values, units) {
  return {
    weight: kg(Number(values.get('weight')), units), reps: Number(values.get('reps')),
    warmup: values.get('warmup') === 'warmup',
  };
}

function registerSet(form, values, view) {
  const { session, model } = view;
  const entry = session?.data.entries.find(item => item.id === form.dataset.entry);
  if (!entry || !values.get('weight')) return;
  const actual = setValues(values, model.profile.units);
  const last = model.series.filter(item => item.data.entryId === entry.id).at(-1);
  if (last && Date.now() - last.data.at < 550 && last.data.weight === actual.weight && last.data.reps === actual.reps && last.data.warmup === actual.warmup) return;
  drafts.set(entry.id, { weight: values.get('weight'), reps: values.get('reps'), warmup: values.get('warmup') });
  store.save([{ id: uid(), type: 'set', data: { ...actual, sessionId: session.id, entryId: entry.id, exerciseId: entry.exerciseId, rir: null, at: Date.now() } }]);
  map.mode = 'worked';
  map.range = 'today';
  render();
  notice(actual.warmup ? 'Calentamiento registrado.' : 'Serie registrada.');
}

function savePreferences(values, view) {
  const days = values.getAll('days').map(Number);
  const equipment = values.getAll('equipment');
  if (!days.length || !equipment.length) return 'Selecciona al menos un día habitual y un tipo de equipo.';
  store.save([{ id: 'profile', type: 'profile', data: {
    goal: values.get('goal'), days, minutes: Number(values.get('minutes')), units: values.get('units'), adapt: values.has('adapt'),
    equipment, priorities: values.getAll('priorities'), cardio: values.get('cardio'), athletic: values.get('athletic'),
    overrides: values.has('override') ? { start: monday(view.today), days: values.getAll('weekdays').map(Number) } : null,
  } }]);
  drafts.clear();
}

function submitDialog(form, values, view) {
  const { model, today, session, plan, stats } = view;
  const formType = form.dataset.form;
  const record = store.records[form.dataset.id];
  if (formType === 'preferences') return savePreferences(values, view);
  if (formType === 'edit-set' && record?.type === 'set') {
    store.save([{ id: record.id, type: 'set', data: { ...record.data, ...setValues(values, model.profile.units), rir: values.get('rir') === '' ? null : Number(values.get('rir')) } }]);
  }
  if (formType === 'target' && session) {
    const min = Number(values.get('min'));
    const max = Number(values.get('max'));
    if (max < min) return 'El máximo debe ser igual o mayor al mínimo.';
    const target = { min, max, step: kg(Number(values.get('step')), model.profile.units), sets: Number(values.get('sets')) };
    saveSession(session, { entries: session.data.entries.map(entry => entry.id === form.dataset.id ? { ...entry, target } : entry) });
  }
  if (formType === 'routine' || formType === 'plan') {
    const exerciseIds = values.getAll('exercises');
    const title = values.get('title').trim();
    if (!title || !exerciseIds.length) return 'Escribe un nombre y añade al menos un ejercicio.';
    if (formType === 'routine') {
      const prior = record?.data.entries ?? store.records[form.dataset.session]?.data.entries ?? [];
      const ordered = prior.filter(entry => exerciseIds.includes(entry.exerciseId));
      for (const id of exerciseIds) if (!ordered.some(entry => entry.exerciseId === id)) ordered.push(entryFor(id, model.profile));
      store.save([{ id: record?.id ?? uid(), type: 'routine', data: { title, entries: ordered } }]);
    } else {
      const date = values.get('date');
      const old = form.dataset.date;
      if (stats.visited.has(date)) return 'Elige un día que todavía no tenga una visita registrada.';
      const existing = plan.find(item => item.date === old);
      const updates = [savePlan(date, { rest: false, title, exerciseIds, cardio: existing?.cardio ?? null })];
      if (old !== date) updates.push(savePlan(old, rest));
      planDate = date;
      store.save(updates);
    }
  }
  if (formType === 'cardio') {
    const mode = values.get('mode');
    const date = values.get('date');
    const startedAt = date === today ? Date.now() : new Date(`${date}T12:00:00`).getTime();
    const labels = { run: 'Carrera', bike: 'Bicicleta', walk: 'Caminata', other: 'Cardio' };
    store.save([{ id: uid(), type: 'session', data: {
      date, title: labels[mode], kind: 'cardio', mode, startedAt, endedAt: startedAt,
      minutes: Number(values.get('minutes')), inGym: values.has('inGym'), entries: [],
    } }]);
  }
}

document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control || control.disabled) return;
  const action = actions[control.dataset.action];
  if (action) void action(control.dataset, control);
});

document.addEventListener('keydown', event => {
  const item = event.target.closest('g[data-action="muscle"]');
  if (!item || event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  actions.muscle(item.dataset, item);
});

document.addEventListener('submit', event => {
  const form = event.target;
  if (!form.dataset.form) return;
  event.preventDefault();
  const values = new FormData(form);
  if (form.dataset.form === 'set') return registerSet(form, values, context());
  const error = submitDialog(form, values, context());
  if (error) return formError(error);
  dialog.close();
  notice(form.dataset.form === 'cardio' ? 'Actividad registrada.' : 'Cambios guardados.');
});

document.addEventListener('change', event => {
  if (event.target.id === 'map-range') {
    map.range = event.target.value;
    map.selected = '';
    render();
    document.querySelector('#map-range')?.focus();
  }
  if (event.target.id === 'history-filter') {
    historyFilter = event.target.value;
    render();
    document.querySelector('#history-filter')?.focus();
  }
});

function searchable(text) { return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase(); }

document.addEventListener('input', event => {
  if (event.target.id === 'exercise-search') {
    const needle = searchable(event.target.value.trim());
    for (const control of dialog.querySelectorAll('[data-search]')) control.hidden = !searchable(control.dataset.search).includes(needle);
  }
  const form = event.target.closest('.set-form');
  if (form) {
    const values = new FormData(form);
    drafts.set(form.dataset.entry, Object.fromEntries(values));
  }
});

document.addEventListener('toggle', event => {
  const id = event.target.dataset?.history;
  if (!id) return;
  if (event.target.open) openHistory.add(id);
  else openHistory.delete(id);
}, true);

window.addEventListener('hashchange', () => { render(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
window.addEventListener('online', () => store.retry());
window.addEventListener('offline', renderChrome);

async function initializeAuth() {
  try {
    firebase = await import('./firebase.mjs');
    firebase.observeUser(current => {
      authPhase = 'ready';
      if (current?.uid === user?.uid) { renderChrome(); return; }
      store.close();
      user = current;
      store = createStore({ userId: user?.uid, transport: user ? firebase.recordsFor(user.uid) : undefined, change: storeChanged });
      expandedEntry = '';
      drafts.clear();
      openHistory.clear();
      render();
      store.start();
    }, error => { authPhase = 'unavailable'; renderChrome(); notice(authMessage(error)); });
  } catch {
    authPhase = 'unavailable';
    renderChrome();
  }
}

render();
void initializeAuth();
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js').catch(() => {});
