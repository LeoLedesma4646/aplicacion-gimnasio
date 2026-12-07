import { ATHLETIC, CARDIO, EQUIPMENT, EXERCISES, GOALS, MUSCLES } from './catalog.mjs';
import { duplicateActivity, readActivityFile, stravaSummary } from './activities.mjs';
import { currentLocale, LANGUAGES, setLanguage, t } from './i18n.mjs';
import {
  DAY_NAMES, activeSession, addDays, buildPlan, dateKey, displayWeight, formatDate,
  kg, monday, planSettings, progression, readModel, readiness, sessionSets, settings,
} from './model.mjs';
import { createStore, readLocal, uid } from './store.mjs';
import {
  button, cardioOptions, checks, chrome, exerciseChoices, historyPage, icon, option,
  MEASUREMENTS, planPage, progressPage, safe, sessionPage, todayPage,
} from './views.mjs';

const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const pages = { hoy: todayPage, plan: planPage, progreso: progressPage, historial: historyPage, sesion: sessionPage };
const drafts = new Map();
const openHistory = new Set();
const introduced = new Set();
const map = { mode: 'planned', range: 'next', selected: '' };
let expandedEntry = '';
let planDate = dateKey();
let historyFilter = '';
let quickId = '';
let quickDraft = {};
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
  return { model, today, session, ...buildPlan(model, today), recovery: readiness(model, today), planDate, map, drafts, expandedEntry, historyFilter, openHistory, quickId, quickDraft };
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
  setLanguage(view.model.profile.setup?.locale);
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
  if (user && store.status().tone === 'ok') introduceIfNeeded();
}

function go(page) {
  if (route() === page) render();
  else location.hash = page;
}

function notice(message) {
  clearTimeout(toastTimer);
  toast.textContent = t(message);
  toast.classList.add('visible');
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3100);
}

function openDialog(title, body, form = '', attrs = '') {
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${safe(t(title))}</h2>${button('Cerrar', 'dialog-close', { variant: 'outline', symbol: 'close', iconOnly: true })}</div>
    ${form ? `<form class="dialog-body" data-form="${form}" ${attrs}>${body}<div class="form-error" role="alert"></div></form>` : `<div class="dialog-body">${body}</div>`}`;
  if (!dialog.open) dialog.showModal();
}

function formError(message) {
  const area = dialog.querySelector('.form-error');
  if (area) area.textContent = t(message);
  else notice(message);
}

const submitButton = (label = 'Guardar cambios') => `<button class="btn" type="submit">${icon('check')}${safe(t(label))}</button>`;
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
      <div class="dialog-actions">${button('Idioma y perfil', 'profile', { variant: 'outline' })}${button('Continuar con Google', 'google')}</div>`);
    return;
  }
  const data = readLocal().records;
  const pending = Object.values(data).some(record => !record.data.deleted && !store.records[record.id]);
  openDialog('Mi cuenta', `<div class="stack"><p><strong>${safe(user.displayName || 'Cuenta de Google')}</strong></p><p class="small muted">${safe(user.email)}</p><p class="small muted">${safe(store.status().label)}</p></div>
    <div class="dialog-actions">${pending ? button('Copiar registros locales', 'import-local', { variant: 'soft' }) : ''}${button('Idioma y perfil', 'profile', { variant: 'soft' })}${button('Cerrar sesión', 'logout', { variant: 'outline' })}</div>`);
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
  const original = dialog.firstElementChild;
  try {
    await firebase.login(currentLocale());
    if (dialog.open && dialog.firstElementChild === original) dialog.close();
  }
  catch (error) { notice(authMessage(error)); }
  finally { signingIn = false; }
}

function field(label, name, value, attributes = '') {
  return `<label class="field">${safe(t(label))}<input name="${name}" value="${safe(value)}" ${attributes}></label>`;
}

function profileFields(setup) {
  return `<div class="two-fields">
    <label class="field">${safe(t('Idioma'))}<select name="locale" dir="auto" aria-label="${safe(t('Idioma'))}">${Object.entries(LANGUAGES).map(([id, label]) => option(id, label, setup?.locale ?? 'es')).join('')}</select></label>
    <label class="field">${safe(t('Sexo para elegir el mapa muscular'))}<select name="sex" aria-label="${safe(t('Sexo para elegir el mapa muscular'))}">${option('skip', 'Prefiero omitir', setup?.sex ?? 'skip')}${option('male', 'Hombre', setup?.sex)}${option('female', 'Mujer', setup?.sex)}</select></label></div>
    ${field('Altura (cm)', 'height', setup?.height ?? '', 'type="number" inputmode="decimal" min="30" max="300" step="any"')}`;
}

function readSetup(values, done = false) {
  return { locale: values.get('locale'), sex: values.get('sex'), height: Number(values.get('height')) || null, done };
}

function profileDialog() {
  const { model } = context();
  openDialog('Idioma y perfil', `${profileFields(model.profile.setup)}
    <div class="dialog-actions">${button('Editar encuesta', 'intro', { variant: 'outline' })}${submitButton()}</div>`, 'profile');
}

function measurementDialog(id) {
  const { today } = context();
  const record = store.records[id];
  const date = record?.data.date ?? today;
  openDialog(record ? 'Editar medidas' : 'Agregar medidas', `<p class="small muted">${safe(t('Todas las medidas son opcionales.'))}</p>
    ${field('Fecha', 'date', date, `type="date" min="1900-01-01" max="${today}" required${record ? ' readonly' : ''}`)}
    <div class="two-fields">${Object.entries(MEASUREMENTS).map(([key, [label, min, max]]) =>
      field(label, key, record?.data[key] ?? '', `type="number" inputmode="decimal" min="${min}" max="${max}" step="any"`)).join('')}</div>
    <div class="dialog-actions">${submitButton()}</div>`, 'measurement', record ? `data-id="${id}"` : '');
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

function intro() {
  const { profile } = context().model;
  const initial = profile.onboarding;
  const choices = Object.fromEntries(DAY_NAMES.map((_, index) => [index, formatDate(addDays('2026-01-05', index), { weekday: 'short' })]));
  const goals = Object.entries(GOALS).map(([id, goal]) => option(id, goal.label, profile.goal)).join('');
  openDialog('Tu punto de partida', `<p class="muted">${safe(t('Cuéntanos cómo entrenas. Serie ajustará tu plan con tus registros.'))}</p>
    ${profileFields(profile.setup)}
    ${field('Peso corporal (kg)', 'initial-weight', '', 'type="number" inputmode="decimal" min="1" max="700" step="any"')}
    <label class="field">${safe(t('Objetivo principal'))}<select name="goal" aria-label="${safe(t('Objetivo principal'))}">${goals}</select></label>
    <fieldset><legend>${safe(t('Días disponibles para el gimnasio'))}</legend>${checks('days', choices, profile.days.map(String))}</fieldset>
    <fieldset><legend>${safe(t('Actividades que practicas'))}</legend>${checks('sports', CARDIO, initial?.sports ?? [])}</fieldset>
    <div class="two-fields">${field('Corridas por semana', 'runs', initial?.runs ?? 0, 'type="number" min="0" max="21" required')}
    ${field('Km por corrida habitual', 'run-km', initial?.runKm ?? '', 'type="number" min="0.01" max="1000" step="any"')}</div>
    <div class="dialog-actions">${button('Saltar por ahora', 'dialog-close', { variant: 'outline' })}${submitButton('Personalizar mi plan')}</div>`, 'intro');
}

function introduceIfNeeded() {
  const who = user?.uid ?? 'device';
  if (introduced.has(who) || store.records.profile?.data.setup?.done || dialog.open) return;
  const key = `serie.intro.v2.seen.${who}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, 'yes');
  } catch { /* The in-memory flag still prevents repeat prompts. */ }
  introduced.add(who);
  intro();
}

function showMethod() {
  openDialog('Cómo se calcula tu plan', `<ol class="method">
    <li><strong>Tu frecuencia.</strong> Empieza con tu encuesta. Al registrar una serie o actividad, actualiza la visita y las sesiones que quedan pendientes. Cuenta cada fecha de gimnasio una vez y mide las corridas por separado. Con dos a cuatro semanas completas usa la mediana de las visitas, limitada por tus días disponibles. Tus cambios de agenda tienen prioridad.</li>
    <li><strong>Qué toca entrenar.</strong> Considera tu objetivo, tiempo y equipo. Da prioridad a los grupos que marcaste y a los que han acumulado menos trabajo, y reparte patrones de movimiento. El mapa marca en rojo lo registrado y en verde lo programado.</li>
    <li><strong>Progresión por ejercicio.</strong> Compara la misma variante, carga y número de series. Si te quedan repeticiones en reserva, propone sumar una repetición. Si alcanzas el máximo en todas las series durante dos sesiones y confirmas al menos dos repeticiones en reserva al final, propone el incremento que elegiste.</li>
    <li><strong>Carga y recuperación.</strong> Multiplica minutos por esfuerzo percibido cuando registras ambos. El sueño, la energía, el cansancio muscular y cómo comiste pueden bajar las series para hoy. Estos datos son opcionales.</li>
    <li><strong>Tu progreso.</strong> Semana y mes comparan fechas de gimnasio registradas con una meta calculada con tu agenda actual y los cambios de días que guardaste. La meta puede cambiar al editar tu plan. El gráfico de peso usa las mediciones que tú ingresas.</li>
  </ol><p class="small muted">Los rangos, incrementos y umbrales son puntos de partida ajustables. Puedes editar las sesiones antes de entrenar.</p>
  <div class="source-links small"><a href="https://peerj.com/articles/14142/" target="_blank" rel="noopener">Estudio sobre la progresión</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/" target="_blank" rel="noopener">Guía del ACSM</a><a href="https://pubmed.ncbi.nlm.nih.gov/33508782/" target="_blank" rel="noopener">Esfuerzo por sesión</a></div>`);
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

function importRoutines() {
  if (!user || store.status().tone !== 'ok') {
    notice('Entra con Google y espera a que tu cuenta se sincronice para importar tus rutinas.');
    return;
  }
  openDialog('Importar rutinas a mi cuenta', `<label class="field">Datos de rutinas en JSON<textarea name="payload" aria-label="Datos de rutinas en JSON" class="share-text" required></textarea></label><div class="dialog-actions">${submitButton('Guardar en mi cuenta')}</div>`, 'import-routines');
}

function prepareRoutineImport(input, model) {
  let payload;
  try { payload = JSON.parse(input); }
  catch { throw Error('El texto debe ser JSON válido.'); }
  if (!Array.isArray(payload?.routines) || !payload.routines.length || payload.routines.length > 10 || payload.goal && !Object.hasOwn(GOALS, payload.goal)) {
    throw Error('Incluye de una a diez rutinas y, si lo deseas, un objetivo válido.');
  }
  const titles = new Set(model.routines.map(item => item.data.title.toLowerCase()));
  return payload.routines.map(routine => {
    const title = typeof routine?.title === 'string' ? routine.title.trim() : '';
    if (!title || title.length > 100 || titles.has(title.toLowerCase()) || !Array.isArray(routine.entries) || !routine.entries.length || routine.entries.length > 30) {
      throw Error('Cada rutina necesita un nombre nuevo y al menos un ejercicio.');
    }
    titles.add(title.toLowerCase());
    const entries = routine.entries.map(exercise => {
      const { id, sets, min, max, note } = exercise ?? {};
      if (typeof id !== 'string' || !Object.hasOwn(EXERCISES, id) || !Number.isInteger(sets) || sets < 1 || sets > 12 || !Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min || max > 50 || note != null && (typeof note !== 'string' || note.length > 250)) {
        throw Error(`Revisa el ejercicio ${id ?? ''} y sus series y repeticiones.`);
      }
      const target = { sets, min, max, step: EXERCISES[id].step, ...(note ? { note } : {}) };
      return entryFor(id, model.profile, target);
    });
    return { id: uid(), type: 'routine', data: { title, entries } };
  }).concat(payload.goal ? [{ id: 'profile', type: 'profile', data: { ...model.profile, goal: payload.goal } }] : []);
}

function editSet(record) {
  const { units } = context().model.profile;
  const data = record.data;
  openDialog('Editar serie', `<p class="muted small">${safe(t(EXERCISES[data.exerciseId].name))}</p><div class="two-fields">
    ${field(`Peso (${units})`, 'weight', displayWeight(data.weight, units), `type="number" inputmode="decimal" min="0" max="${units === 'kg' ? 1000 : 2204.62}" step="any" required`)}
    ${field('Repeticiones', 'reps', data.reps, 'type="number" inputmode="numeric" min="1" max="500" required')}</div>
    <label class="field">Tipo de serie<select name="warmup">${option('work', 'Trabajo', data.warmup ? 'warmup' : 'work')}${option('warmup', 'Calentamiento', data.warmup ? 'warmup' : 'work')}</select></label>
    <label class="field">Repeticiones en reserva<select name="rir" aria-label="Repeticiones en reserva">${option('', 'Sin registrar', data.rir === null ? '' : String(data.rir))}${Array.from({ length: 6 }, (_, index) => option(String(index), index === 5 ? '5 o más' : String(index), String(data.rir))).join('')}</select></label>
    <p class="small muted">Indica cuántas repeticiones más calculas que podías hacer con buena técnica.</p>
    <div class="dialog-actions">${button('Quitar serie', 'set-remove', { variant: 'danger', attrs: `data-id="${record.id}"` })}${submitButton()}</div>`, 'edit-set', `data-id="${record.id}"`);
}

function editTarget(entry, profile) {
  const current = { ...settings(EXERCISES[entry.exerciseId], profile), ...entry.target };
  openDialog('Objetivo del ejercicio', `<p class="muted small">${safe(t(EXERCISES[entry.exerciseId].name))}</p><div class="two-fields">
    ${field('Repeticiones mínimas', 'min', current.min, 'type="number" min="1" max="50" required')}${field('Repeticiones máximas', 'max', current.max, 'type="number" min="1" max="50" required')}
    ${field('Series de trabajo', 'sets', current.sets, 'type="number" min="1" max="12" required')}${field(`Incremento (${profile.units})`, 'step', displayWeight(current.step, profile.units), 'type="number" min="0" max="100" step="any" required')}</div><div class="dialog-actions">${submitButton()}</div>`, 'target', `data-id="${entry.id}"`);
}

function effortField() {
  return `<label class="field">Esfuerzo de la sesión<select name="effort" aria-label="Esfuerzo de la sesión">${option('', 'Opcional', '')}
    ${Array.from({ length: 10 }, (_, i) => option(String(i + 1), `${i + 1}${i === 0 ? ' · muy suave' : i === 9 ? ' · máximo' : ''}`)).join('')}</select></label>`;
}

function logCardio(mode, minutes, imported) {
  const { model, today } = context();
  openDialog(imported ? 'Revisar actividad importada' : 'Registrar actividad', `<label class="field">Actividad<select name="mode" aria-label="Actividad">${cardioOptions(mode || model.profile.cardio)}</select></label><div class="two-fields">
    ${field('Fecha', 'date', imported?.date ?? today, `type="date" max="${today}" required`)}${field('Minutos', 'minutes', minutes || 20, 'type="number" inputmode="numeric" min="1" max="600" required')}
    ${field('Distancia (km)', 'distance', imported?.distance ?? '', 'type="number" inputmode="decimal" min="0.01" max="1000" step="any" placeholder="Opcional"')}${effortField()}</div>
    <label class="checkbox"><input type="checkbox" name="inGym">Lo hice en el gimnasio</label>
    <div class="dialog-actions">${submitButton('Registrar actividad')}</div>`, 'cardio', imported ? `data-started="${imported.startedAt}" data-source="${imported.source}" data-external-id="${imported.externalId}"` : '');
}

function recoveryDialog() {
  const { today, model } = context();
  const last = model.recovery[today] ?? { sleep: 'skip', food: 'skip', energy: 0, soreness: 0 };
  const regular = (value, enough, below) => option('skip', 'Prefiero omitir', value) + option('usual', enough, value) + option('below', below, value);
  openDialog('Cómo te sientes hoy', `<p class="muted">Estas respuestas son opcionales. Si registras señales de poca recuperación, Serie puede sugerirte menos trabajo hoy.</p>
    <div class="two-fields"><label class="field">Sueño<select name="sleep" aria-label="Sueño">${regular(last.sleep, 'Dormí como siempre', 'Dormí menos de lo habitual')}</select></label>
    <label class="field">Alimentación<select name="food" aria-label="Alimentación">${regular(last.food, 'Comí como siempre', 'Comí menos de lo habitual')}</select></label>
    <label class="field">Energía<select name="energy" aria-label="Energía">${['Sin registrar', 'Muy baja', 'Baja', 'Normal', 'Buena', 'Muy buena'].map((label, index) => option(String(index), label, String(last.energy))).join('')}</select></label>
    <label class="field">Cansancio muscular<select name="soreness" aria-label="Cansancio muscular">${['Sin cansancio marcado', 'Moderado', 'Marcado'].map((label, index) => option(String(index), label, String(last.soreness))).join('')}</select></label></div><div class="dialog-actions">${submitButton('Guardar recuperación')}</div>`, 'recovery');
}

function activitySources() {
  openDialog('Strava y Garmin', `<p>Abre un archivo <strong>TCX o GPX</strong> exportado desde tu cuenta y revisa los datos antes de guardarlos en Serie.</p>
    <label class="field">Origen<select name="source" aria-label="Origen">${option('strava', 'Strava', 'strava')}${option('garmin', 'Garmin', 'strava')}</select></label>
    <label class="field">Archivo de actividad<input type="file" name="file" accept=".tcx,.gpx,application/xml,text/xml" required></label>
    <p class="small muted">La lectura automática de cuentas queda pendiente de conectar. Serie conserva el resumen de la actividad y descarta el recorrido GPS del archivo.</p>
    <div class="dialog-actions">${submitButton('Revisar archivo')}</div>`, 'import-activity');
}

async function importActivity(form, values) {
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  try {
    const result = await readActivityFile(values.get('file'), values.get('source'));
    if (duplicateActivity(context().model.sessions, result)) return formError('Esta actividad ya está en tu historial.');
    if (result.date > context().today) return formError('La actividad tiene una fecha posterior a hoy.');
    if (form.isConnected && dialog.open) logCardio(result.mode, result.minutes, result);
  } catch (error) { if (form.isConnected) formError(error.message); }
  finally { if (submit.isConnected) submit.disabled = false; }
}

function shareDraft(id, detail = false) {
  const { model } = context();
  const session = model.sessions.find(record => record.id === id);
  if (!session || session.data.kind !== 'gym' || !session.data.endedAt) return;
  const message = stravaSummary(session, sessionSets(model, id), model.profile.units, detail);
  openDialog('Preparar para Strava', `<p>Revisa el texto de tu entrenamiento antes de compartirlo.</p>
    <label class="checkbox"><input type="checkbox" id="share-details" data-id="${id}"${detail ? ' checked' : ''}>Incluir peso y repeticiones</label>
    <label class="field">Resumen para compartir<textarea id="share-text" class="share-text" rows="6" aria-label="Resumen para compartir">${safe(message)}</textarea></label>
    <div class="dialog-actions">${button('Copiar resumen', 'copy-share', { variant: 'soft' })}<a class="btn" href="https://www.strava.com/upload/manual" target="_blank" rel="noopener">Abrir Strava${icon('chevron')}</a></div>`);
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
  intro,
  profile: profileDialog,
  measure({ id }) { measurementDialog(id); },
  'quick-search'() { openDialog('Buscar ejercicio', exerciseChoices([], 'quick')); },
  'quick-pick'({ id }) {
    if (!Object.hasOwn(EXERCISES, id)) return;
    const pickingInDialog = dialog.open;
    quickId = !pickingInDialog && quickId === id ? '' : id;
    quickDraft = {};
    if (pickingInDialog) dialog.close();
    render();
    if (quickId) main.querySelector('.quick-form input')?.focus();
    else main.querySelector(`[data-action="quick-pick"][data-id="${id}"]`)?.focus();
  },
  recovery: recoveryDialog,
  sources: activitySources,
  'strava-draft'({ id }) { shareDraft(id); },
  async 'copy-share'() {
    const input = dialog.querySelector('#share-text');
    if (!input) return;
    try { await navigator.clipboard.writeText(input.value); notice('Resumen copiado.'); }
    catch { input.focus(); input.select(); notice('Puedes copiar el texto seleccionado.'); }
  },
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
    const { plan, model } = context();
    const selection = plan.find(item => item.date === date && item.status === 'scheduled');
    if (selection) start(selection.title, selection.exerciseIds.map(id => ({ exerciseId: id, target: planSettings(EXERCISES[id], model.profile, selection) })));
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
    const { model, session, recovery } = context();
    const entry = session?.data.entries.find(item => item.id === id);
    if (!entry) return;
    const exercise = EXERCISES[entry.exerciseId];
    const suggestion = progression(model, exercise, entry.target, session.id);
    if (suggestion.weight === null || recovery.light && ['load', 'reps'].includes(suggestion.kind)) return;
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
  'routine-import': importRoutines,
  'routine-edit'({ id }) { const item = store.records[id]; if (item) editRoutine(item); },
  'routine-save'({ id }) { const session = store.records[id]; if (session) editRoutine(null, session); },
  'routine-start'({ id }) { const item = store.records[id]; if (item) start(item.data.title, item.data.entries); },
  'repeat-session'({ id }) { const item = store.records[id]; if (item) start(item.data.title, item.data.entries); },
  finish() {
    const { session } = context();
    if (!session) return;
    const minutes = Math.max(1, Math.min(600, Math.round((Date.now() - session.data.startedAt) / 60000)));
    openDialog('Finalizar entrenamiento', `<div class="two-fields">${field('Minutos', 'minutes', minutes, 'type="number" min="1" max="600" required')}${effortField()}</div><p class="small muted">Puedes agregar el esfuerzo general para que Serie considere el desgaste de esta sesión al armar el plan.</p><div class="dialog-actions">${submitButton('Finalizar sesión')}</div>`, 'finish');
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

function registerQuickSet(form, values, view) {
  const { model, session, today } = view;
  const exerciseId = form.dataset.entry;
  if (!Object.hasOwn(EXERCISES, exerciseId) || session && session.data.date !== today || values.get('weight') === '') return;
  const actual = setValues(values, model.profile.units);
  if (!Number.isFinite(actual.weight) || actual.weight < 0 || actual.weight > 1000 || !Number.isInteger(actual.reps) || actual.reps < 1 || actual.reps > 500) return;
  const existing = session ?? model.sessions.find(record => record.data.kind === 'gym' && record.data.date === today);
  const at = Date.now();
  const day = existing?.data ?? { date: today, title: 'Registro rápido', kind: 'gym', startedAt: at, endedAt: null, entries: [] };
  const sessionId = existing?.id ?? `quick-${today}`;
  const shown = day.entries.find(item => item.exerciseId === exerciseId);
  if (!shown && day.entries.length >= 30) return notice('La sesión llegó al máximo de ejercicios.');
  const preset = model.routines.flatMap(record => record.data.entries).find(entry => entry.exerciseId === exerciseId);
  const entry = shown ?? entryFor(exerciseId, model.profile, preset?.target);
  const prior = sessionSets(model, sessionId).filter(record => record.data.entryId === entry.id).at(-1)?.data;
  if (prior && at - prior.at < 550 && prior.reps === actual.reps && prior.weight === actual.weight && !prior.warmup) return;
  const changed = shown ? [] : [{ id: sessionId, type: 'session', data: { ...day, entries: [...day.entries, entry] } }];
  changed.push({ id: uid(), type: 'set', data: { ...actual, sessionId, entryId: entry.id, exerciseId, rir: null, at } });
  quickDraft = {};
  store.save(changed);
  map.mode = 'worked';
  map.range = 'today';
  render();
  main.querySelector('.quick-form input')?.focus();
  notice('Serie registrada.');
}

function savePreferences(values, view) {
  const days = values.getAll('days').map(Number);
  const equipment = values.getAll('equipment');
  if (!days.length || !equipment.length) return 'Selecciona al menos un día habitual y un tipo de equipo.';
  store.save([{ id: 'profile', type: 'profile', data: { ...view.model.profile,
    goal: values.get('goal'), days, minutes: Number(values.get('minutes')), units: values.get('units'), adapt: values.has('adapt'),
    equipment, priorities: values.getAll('priorities'), cardio: values.get('cardio'), athletic: values.get('athletic'),
    overrides: values.has('override') ? { start: monday(view.today), days: values.getAll('weekdays').map(Number) } : null,
    onboarding: view.model.profile.onboarding,
  } }]);
  drafts.clear();
}

function submitDialog(form, values, view) {
  const { model, today, session, plan, stats } = view;
  const formType = form.dataset.form;
  const record = store.records[form.dataset.id];
  if (formType === 'import-routines') {
    if (!user || store.status().tone !== 'ok') return 'Tu cuenta debe estar sincronizada.';
    try { store.save(prepareRoutineImport(values.get('payload'), model)); }
    catch (error) { return error.message; }
  }
  if (formType === 'preferences') return savePreferences(values, view);
  if (formType === 'profile') {
    store.save([{ id: 'profile', type: 'profile', data: { ...model.profile, setup: readSetup(values, model.profile.setup?.done) } }]);
    render();
  }
  if (formType === 'measurement') {
    const date = values.get('date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return 'Revisa la fecha.';
    const id = `measure-${date}`;
    const data = { ...(record ? {} : store.records[id]?.data), date };
    const keys = Object.keys(MEASUREMENTS);
    if (!record && keys.every(key => values.get(key) === '')) return 'Ingresa al menos una medida.';
    for (const key of keys) if (values.get(key) !== '') data[key] = Number(values.get(key));
    data.deleted = keys.every(key => data[key] == null);
    store.save([{ id, type: 'measurement', data }]);
  }
  if (formType === 'intro') {
    const days = values.getAll('days').map(Number);
    if (!days.length) return 'Selecciona al menos un día habitual de gimnasio.';
    const runs = Number(values.get('runs'));
    const sports = values.getAll('sports');
    if (runs > 0 && !sports.includes('run')) sports.unshift('run');
    const cardio = runs > 0 ? 'run' : sports[0] ?? model.profile.cardio;
    const changes = [{ id: 'profile', type: 'profile', data: { ...model.profile, goal: values.get('goal'), days, cardio,
      onboarding: { runs, runKm: Number(values.get('run-km')) || null, sports },
      setup: readSetup(values, true),
    } }];
    const weight = Number(values.get('initial-weight'));
    if (weight) {
      const id = `measure-${today}`;
      changes.push({ id, type: 'measurement', data: { ...store.records[id]?.data, weight, date: today, deleted: false } });
    }
    store.save(changes);
    render();
  }
  if (formType === 'recovery') {
    store.save([{ id: `recovery-${today}`, type: 'recovery', data: { date: today, sleep: values.get('sleep'), food: values.get('food'),
      energy: Number(values.get('energy')), soreness: Number(values.get('soreness')),
    } }]);
  }
  if (formType === 'finish' && session) {
    saveSession(session, { endedAt: Date.now(), minutes: Number(values.get('minutes')), effort: Number(values.get('effort')) || null });
    expandedEntry = '';
    drafts.clear();
    openHistory.add(session.id);
    map.mode = 'worked';
    map.range = 'today';
    go('historial');
  }
  if (formType === 'edit-set' && record?.type === 'set') {
    store.save([{ id: record.id, type: 'set', data: { ...record.data, ...setValues(values, model.profile.units), rir: values.get('rir') === '' ? null : Number(values.get('rir')) } }]);
  }
  if (formType === 'target' && session) {
    const min = Number(values.get('min'));
    const max = Number(values.get('max'));
    if (max < min) return 'El máximo debe ser igual o mayor al mínimo.';
    const target = { min, max, step: kg(Number(values.get('step')), model.profile.units), sets: Number(values.get('sets')) };
    saveSession(session, { entries: session.data.entries.map(entry => entry.id === form.dataset.id ? { ...entry, target: { ...entry.target, ...target } } : entry) });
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
    const startedAt = Number(form.dataset.started) || (date === today ? Date.now() : new Date(`${date}T12:00:00`).getTime());
    const data = {
      date, title: CARDIO[mode], kind: 'cardio', mode, startedAt, endedAt: startedAt,
      minutes: Number(values.get('minutes')), inGym: values.has('inGym'), entries: [],
      distance: Number(values.get('distance')) || null, effort: Number(values.get('effort')) || null,
      ...(form.dataset.source ? { source: form.dataset.source, externalId: form.dataset.externalId } : {}),
    };
    if (data.source && duplicateActivity(model.sessions, data)) return 'Esta actividad ya está en tu historial.';
    store.save([{ id: data.externalId ? `import-${data.externalId}` : uid(), type: 'session', data }]);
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
  if (form.dataset.form === 'quick-set') return registerQuickSet(form, values, context());
  if (form.dataset.form === 'import-activity') { void importActivity(form, values); return; }
  const error = submitDialog(form, values, context());
  if (error) return formError(error);
  dialog.close();
  notice(form.dataset.form === 'cardio' ? 'Actividad registrada.' : 'Cambios guardados.');
});

document.addEventListener('change', event => {
  if (event.target.name === 'locale' && event.target.closest('#dialog')) {
    const previous = new FormData(event.target.form);
    const selected = previous.get('locale');
    setLanguage(selected);
    if (event.target.form.dataset.form === 'intro') intro();
    else profileDialog();
    for (const field of dialog.querySelectorAll('input, select')) {
      if (field.type === 'checkbox') field.checked = previous.getAll(field.name).includes(field.value);
      else if (previous.has(field.name)) field.value = previous.get(field.name);
    }
    dialog.querySelector('[name="locale"]')?.focus();
    return;
  }
  if (event.target.id === 'share-details') {
    const { model } = context();
    const session = model.sessions.find(record => record.id === event.target.dataset.id);
    const field = dialog.querySelector('#share-text');
    if (session && field) field.value = stravaSummary(session, sessionSets(model, session.id), model.profile.units, event.target.checked);
  }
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
    if (form.dataset.form === 'quick-set') quickDraft = Object.fromEntries(values);
    else drafts.set(form.dataset.entry, Object.fromEntries(values));
  }
});

dialog.addEventListener('close', () => {
  setLanguage(context().model.profile.setup?.locale);
  if (!user || store.status().tone === 'ok') introduceIfNeeded();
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
      if (current?.uid === user?.uid) { renderChrome(); introduceIfNeeded(); return; }
      store.close();
      user = current;
      store = createStore({ userId: user?.uid, transport: user ? firebase.recordsFor(user.uid) : undefined, change: storeChanged });
      expandedEntry = '';
      quickId = '';
      quickDraft = {};
      drafts.clear();
      openHistory.clear();
      render();
      store.start();
      if (!user) introduceIfNeeded();
    }, error => { authPhase = 'unavailable'; renderChrome(); notice(authMessage(error)); });
  } catch {
    authPhase = 'unavailable';
    renderChrome();
    introduceIfNeeded();
  }
}

render();
void initializeAuth();
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js').catch(() => {});
