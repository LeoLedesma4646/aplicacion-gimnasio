import { ATHLETIC, CARDIO, CARDIO_POPULAR, EQUIPMENT, EXERCISES, GOALS, MUSCLES, cardioLimit } from './catalog.mjs';
import { duplicateActivity, readActivityFile, stravaSummary } from './activities.mjs';
import { currentLocale, LANGUAGES, setLanguage, t } from './i18n.mjs';
import {
  DAY_NAMES, activeSession, addDays, buildPlan, dateKey, displayWeight, formatDate,
  exerciseHistory, exerciseTrends, kg, monday, planSettings, previousExerciseSessions, progression, quickExercises, readModel, readiness, sessionCompletion, sessionSets, settings,
} from './model.mjs';
import { routineLabel } from './routine-names.mjs';
import { createStore, readLocal, uid } from './store.mjs';
import { streakState, STREAK_GOALS } from './streak.mjs';
import { communityPage, postPage, ROUTINE_TAGS, sharedRoutinePage, shareUrl } from './community-views.mjs';
import { chime, notifyRestEnd, unlockSound } from './session-timer.mjs';
import { activeMs, addRest, buzz, clearTimer, clock, finishMinutes, keepAwake, restLeft, startRest, stopRest, togglePause } from './session-timer.mjs';
import { createUsageClock, dashboardMarkup } from './usage.mjs';
import {
  button, cardioOptions, checks, chrome, exerciseChoices, historyPage, icon, option,
  MEASUREMENTS, alternativesPanel, exerciseHistoryPanel, exerciseTrend, pastWorkoutPanel, planPage, planTitle, progressPage, routinePreview, safe, sessionPage, sessionSummary, techniquePanel, todayPage, tx,
} from './views.mjs';

const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const pages = { hoy: todayPage, plan: planPage, progreso: progressPage, historial: historyPage, sesion: sessionPage, comunidad: communityPage, rutina: sharedRoutinePage, post: postPage };
const freshCommunity = () => ({ tab: 'rutinas', tag: '', loading: false, error: '', loadedAt: 0, routines: [], posts: [], given: new Set(), people: [], following: new Set(), requested: new Set(), requests: [], blocked: new Set(), profile: undefined, followers: 0, search: '', admin: false });
let community = freshCommunity();
let sharedView = { id: '', loading: false, routine: null };
let postView = { id: '', loading: false, post: null, comments: [] };
const cheering = new Set();
const drafts = new Map();
const openHistory = new Set();
const introduced = new Set();
const map = { mode: 'planned', range: 'next', selected: '' };
let expandedEntry = '';
let planDate = dateKey();
let historyFilter = '';
let quickId = '';
let quickDraft = {};
let quickAll = false;
let pendingSummary = '';
let timerSession = null;
let progressPeriod = '';
let progressExercise = '';
let routineWeek = '';
let calendarOffset = 0;
let calendarDate = '';
let user = null;
let firebase;
let accountFeatures;
let garminAllowed = false;
let garminHasKey = false;
let featuresRevision = 0;
const usage = createUsageClock();
let usageScreen = 'hoy';
let authPhase = 'starting';
let unverified = null;
let toastTimer;
let store = createStore({ change: storeChanged });

function route() { const page = location.hash.slice(1).split('/')[0]; return Object.hasOwn(pages, page) ? page : 'hoy'; }
function routeId() { return decodeURIComponent(location.hash.slice(1).split('/')[1] ?? ''); }

function context() {
  const model = readModel(store.records);
  const today = dateKey();
  const session = activeSession(model);
  return { model, today, session, user, community, sharedView, postView, streak: streakState(model, today), ...buildPlan(model, today), recovery: readiness(model, today), planDate, map, drafts, expandedEntry, historyFilter, openHistory, quickId, quickDraft, quickAll, progressPeriod, progressExercise, routineWeek, calendarOffset, calendarDate };
}

// ---- Invitations: ?ref=<uid> is kept until the invited person signs in, then they follow the inviter.
const INVITE_KEY = 'serie-invite';
let invite = null;

function readInviteLink() {
  const params = new URLSearchParams(location.search);
  const ref = params.get('ref');
  if (ref && /^[A-Za-z0-9]{10,64}$/.test(ref)) {
    try { localStorage.setItem(INVITE_KEY, ref); } catch { /* storage unavailable */ }
    params.delete('ref');
    history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`);
  }
  try { return localStorage.getItem(INVITE_KEY); } catch { return null; }
}

const pendingInvite = readInviteLink();

async function loadInvite() {
  if (!pendingInvite || !firebase || invite) return;
  invite = await firebase.inviterProfile(pendingInvite);
  render();
}

function inviteBanner() {
  if (!invite || user || !['hoy', 'comunidad'].includes(route())) return '';
  const who = invite.name || t('Alguien');
  const detail = invite.name ? tx('Entra con Google y quedarán como amigos en Serie: verán sus rutinas y entrenamientos y podrán darse fuerza.', { name: who }) : tx('Entra con Google y quedarás como amigo de quien te invitó.');
  return `<section class="panel invite-banner"><div><strong>${tx('{name} te invitó a Serie', { name: who })}</strong>
    <p class="small muted">${detail}</p></div>${button('Entrar', 'google')}</section>`;
}

let inviteHandled = false;
async function processInvite() {
  if (inviteHandled || !pendingInvite || !user || !firebase || store.status().tone !== 'ok') return;
  inviteHandled = true;
  try {
    const isNew = !store.records.profile?.data.setup?.done;
    await firebase.acceptInvite(pendingInvite, isNew);
    try { localStorage.removeItem(INVITE_KEY); } catch { /* storage unavailable */ }
    if (pendingInvite !== user.uid) {
      const name = invite?.name || (await firebase.inviterProfile(pendingInvite)).name;
      community.following.add(pendingInvite);
      notice(name ? t('¡Listo! Ahora tú y {name} son amigos en Serie.', { name }) : 'Ahora sigues a esta persona.');
    }
  } catch { inviteHandled = false; }
}

// Every account gets a Community profile, private by default: people can find you by name, but
// only those you accept see your posts. Created once, from the account's name.
let profileCheck = null;
function ensureCommunityProfile() {
  if (!user || !firebase) return Promise.resolve(null);
  const uid = user.uid;
  profileCheck ??= (async () => {
    try {
      const existing = await firebase.getProfile();
      if (existing) return existing;
      const name = (firebase.currentName() || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      if (name.length < 2) return null;
      await firebase.saveProfile({ name, bio: '', sports: [], private: true });
      return await firebase.getProfile();
    } catch { profileCheck = null; return null; }
  })();
  return profileCheck.then(profile => (user?.uid === uid ? profile : null));
}

// The inviter's app follows back everyone who joined with their link, so both end up as friends.
async function syncFriends() {
  if (!user || !firebase) return;
  try {
    const known = community.loadedAt ? community.following : new Set(await firebase.following());
    for (const person of await firebase.followBackInvitees(known)) {
      community.following.add(person.uid);
      notice(person.name ? t('{name} se unió con tu invitación. Ahora son amigos en Serie.', { name: person.name }) : 'Alguien se unió con tu invitación. Ahora son amigos en Serie.');
    }
  } catch { /* retried next time */ }
}

// Referral copy that works: open with what the friend gets, say it's free, keep it short and end
// with one clear action right before the link. Three tones to choose from (and edit).
const INVITE_STYLES = {
  amigo: ['Amigable', '¿Entrenamos juntos? 💪 Únete a Serie: es gratis, registras tus entrenamientos y corridas en segundos y sigues tu progreso. Entra con mi enlace y nos seguimos en la app:'],
  reto: ['Reto', 'Te reto a ser constante conmigo esta semana 🔥 Usa Serie gratis para anotar tus entrenamientos y cuidar tu racha. Únete con mi enlace y veamos quién falla menos:'],
  corto: ['Corto', 'Únete a Serie conmigo 💪 Es gratis y así vemos nuestros entrenamientos y nos damos fuerza:'],
};

function inviteMessage(style = 'amigo') { return t(INVITE_STYLES[style]?.[1] ?? INVITE_STYLES.amigo[1]); }

async function inviteDialog() {
  if (!user || !firebase) return notice('Entra con Google para usar la Comunidad.');
  const url = `${location.origin}${location.pathname}?ref=${user.uid}#hoy`;
  if (!community.profile) community.profile = await ensureCommunityProfile();
  openDialog('Invitar amigos', `<p>${tx('Invita a tus amigos a Serie. Quien se una con tu enlace y tú quedarán como amigos: se seguirán mutuamente y verán sus entrenamientos.')}</p>
    <div class="chip-filters invite-styles" role="group" aria-label="${tx('Estilo del mensaje')}">${Object.entries(INVITE_STYLES).map(([id, [label]], index) => `<button type="button" class="filter-chip" data-action="invite-style" data-style="${id}" aria-pressed="${index === 0}">${tx(label)}</button>`).join('')}</div>
    <label class="field">${tx('Mensaje de invitación')}<textarea id="invite-text" rows="4" maxlength="400">${safe(inviteMessage())}</textarea></label>
    <label class="field">${tx('Tu enlace de invitación')}<input id="share-url" readonly value="${safe(url)}"></label>
    <p class="invite-count" aria-live="polite">${tx('Cargando…')}</p>
    ${community.profile ? '' : `<p class="small muted">${tx('Crea tu perfil público para que quienes invites te encuentren con tu nombre.')}</p>`}
    <div class="dialog-actions">${community.profile ? '' : button('Crear perfil', 'profile-public', { variant: 'outline', symbol: 'user' })}${button('Copiar invitación', 'invite-copy', { variant: 'outline' })}${navigator.share ? button('Compartir', 'invite-share', { symbol: 'share' }) : ''}</div>`);
  try {
    const total = await firebase.referralCount();
    const area = dialog.querySelector('.invite-count');
    if (area) area.textContent = total ? t(total === 1 ? '1 persona se unió con tu invitación.' : '{n} personas se unieron con tu invitación.', { n: total }) : t('Todavía nadie se unió con tu enlace. ¡Compártelo!');
  } catch { dialog.querySelector('.invite-count')?.remove(); }
}

function renderChrome() {
  const layout = chrome(route(), user, store.status(), authPhase);
  document.title = `Serie · ${t('Tu entrenamiento')}`;
  document.querySelector('.skip-link').textContent = t('Saltar al contenido');
  for (const brand of document.querySelectorAll('.brand')) brand.setAttribute('aria-label', t('Serie, ir a Hoy'));
  for (const nav of document.querySelectorAll('.sidebar, #mobile-nav')) nav.setAttribute('aria-label', t('Navegación principal'));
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
  main.innerHTML = verifyBanner() + inviteBanner() + pages[route()](view) + installHint();
  timerSession = view.session;
  void keepAwake(Boolean(view.session) && route() === 'sesion');
}

// ---- Community: loaded on demand from Firestore; nothing here touches private training records.
const MILESTONES = [1, 10, 50, 100, 500, 1000, 5000];

function communityError(error) {
  if (!navigator.onLine) return 'Necesitas conexión para usar la Comunidad.';
  return error?.code === 'permission-denied' ? 'No tienes permiso para esta acción.' : 'No se pudo completar. Intenta de nuevo.';
}

async function loadCommunityTab() {
  if (community.tab === 'rutinas') community.routines = await firebase.publicRoutines();
  if (community.tab === 'siguiendo') {
    community.posts = await firebase.feed([...community.following, user.uid]);
    community.given = new Set(community.posts.length ? await firebase.givenFuerza(community.posts.map(post => post.id)) : []);
  }
  if (community.tab === 'personas') {
    const [people, requests] = await Promise.all([firebase.searchProfiles(community.search), firebase.myRequests().catch(() => null)]);
    community.people = people;
    if (requests) Object.assign(community, { requested: new Set(requests.sent), requests: requests.received });
    if (community.profile) community.followers = await firebase.followerCount(user.uid);
  }
}

async function communityTask(task) {
  community.loading = true;
  community.error = '';
  if (route() === 'comunidad') render();
  try { await task(); } catch (error) { community.error = communityError(error); }
  community.loading = false;
  if (route() === 'comunidad') render();
}

function loadCommunity(force = false) {
  if (!firebase || community.loading || !force && community.loadedAt && Date.now() - community.loadedAt < 60000) return;
  if (!user) return communityTask(async () => { community.routines = await firebase.publicRoutines(); community.loadedAt = Date.now(); });
  return communityTask(async () => {
    const [profile, follows, blocks, admin, requests] = await Promise.all([ensureCommunityProfile(), firebase.following(), firebase.blocked(), firebase.isAdmin().catch(() => false), firebase.myRequests().catch(() => ({ sent: [], received: [] }))]);
    Object.assign(community, { profile, following: new Set(follows), blocked: new Set(blocks), admin, requested: new Set(requests.sent), requests: requests.received });
    if (profile && !localStorage.getItem('serie-posts-audience')) void firebase.migratePosts().then(() => localStorage.setItem('serie-posts-audience', '1'), () => {});
    community.loadedAt = Date.now();
    await syncFriends();
    await loadCommunityTab();
    community.loadedAt = Date.now();
    void checkMilestones();
  });
}

async function checkMilestones() {
  if (!user || !firebase) return;
  try {
    for (const item of await firebase.mySharedRoutines()) {
      const key = `serie-saves-${item.id}`;
      const reached = MILESTONES.filter(mark => (item.saves ?? 0) >= mark).at(-1) ?? 0;
      if (reached > Number(localStorage.getItem(key) || 0)) {
        localStorage.setItem(key, String(reached));
        notice(t(reached === 1 ? '¡Alguien guardó tu rutina «{title}»!' : '¡{n} personas han guardado tu rutina «{title}»!', { n: reached, title: item.title }));
      }
    }
  } catch { /* offline or no shared routines */ }
}

async function loadShared(id) {
  if (!firebase || !id || sharedView.id === id && (sharedView.loading || sharedView.routine)) return;
  sharedView = { id, loading: true, routine: null };
  render();
  try { sharedView.routine = await firebase.sharedRoutine(id); } catch { sharedView.routine = null; }
  sharedView.loading = false;
  if (route() === 'rutina') render();
}

async function loadPost(id, force = false) {
  if (!firebase || !user || !id || !force && postView.id === id && (postView.loading || postView.post)) return;
  postView = { id, loading: !force, post: force ? postView.post : null, comments: force ? postView.comments : [] };
  render();
  try {
    if (!community.loadedAt) void loadCommunity();
    const [post, comments] = await Promise.all([firebase.getPost(id), firebase.comments(id)]);
    const given = post ? await firebase.givenFuerza([id]) : [];
    if (given.length) community.given.add(id);
    Object.assign(postView, { post, comments });
  } catch { postView.post = null; }
  postView.loading = false;
  if (route() === 'post') render();
}

function routeLoaders() {
  if (route() === 'comunidad') void loadCommunity();
  if (route() === 'rutina') void loadShared(routeId());
  if (route() === 'post') void loadPost(routeId());
}

async function ensureProfile(next) {
  if (!user || !firebase) { notice('Entra con Google para usar la Comunidad.'); return false; }
  if (!community.profile) community.profile = await ensureCommunityProfile();
  if (community.profile) return true;
  publicProfileDialog(next);
  return false;
}

const SPORT_TAGS = ['running', 'natacion', 'ciclismo', 'tenis', 'voley', 'futbol', 'basquet', 'fuerza'];

function publicProfileDialog(next = '') {
  const profile = community.profile;
  openDialog(profile ? 'Editar perfil' : 'Crear perfil público', `${field('Nombre público', 'name', profile?.name ?? firebase?.currentName() ?? '', 'required minlength="2" maxlength="40" autocomplete="name"')}
    <label class="field">${tx('Sobre ti (opcional)')}<textarea name="bio" maxlength="160" rows="2">${safe(profile?.bio ?? '')}</textarea></label>
    <fieldset><legend>${tx('Deportes')}</legend><div class="choices">${SPORT_TAGS.map(tag => `<label><input type="checkbox" name="sports" value="${tag}"${profile?.sports?.includes(tag) ? ' checked' : ''}>${tx(ROUTINE_TAGS[tag])}</label>`).join('')}</div></fieldset>
    <fieldset><legend>${tx('¿Quién puede seguirte?')}</legend><div class="choices stacked">
      <label><input type="radio" name="privacy" value="public"${profile && !profile.private ? ' checked' : ''}><span><strong>${tx('Perfil público')}</strong><small>${tx('Cualquiera puede seguirte y ver tus entrenamientos publicados.')}</small></span></label>
      <label><input type="radio" name="privacy" value="private"${!profile || profile.private ? ' checked' : ''}><span><strong>${tx('Perfil privado')}</strong><small>${tx('Tú apruebas cada solicitud. Lo que publiques desde ahora solo lo verán tus seguidores.')}</small></span></label></div></fieldset>
    <p class="small muted">${tx('Otras personas de Serie verán tu nombre, tus deportes y lo que decidas publicar. Tu historial, pesos y medidas siguen siendo privados.')}</p>
    <div class="dialog-actions">${submitButton(profile ? 'Guardar cambios' : 'Crear perfil')}</div>`, 'public-profile', `data-next="${safe(next)}"`);
}

async function savePublicProfile(form, values) {
  const name = String(values.get('name') ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 40) return formError('Escribe un nombre de 2 a 40 caracteres.');
  try {
    await firebase.saveProfile({ name, bio: String(values.get('bio') ?? '').trim().slice(0, 160), sports: values.getAll('sports').slice(0, 6), private: values.get('privacy') === 'private' });
    community.profile = await firebase.getProfile();
    const next = form.dataset.next ?? '';
    dialog.close();
    notice('Perfil guardado.');
    if (next.startsWith('publish:')) void publishDialog(next.slice(8));
    else if (next.startsWith('post:')) sharePostDialog(next.slice(5));
    else render();
  } catch (error) { formError(communityError(error)); }
}

async function publishDialog(routineId) {
  const routine = store.records[routineId];
  if (routine?.type !== 'routine' || routine.data.deleted || !(await ensureProfile(`publish:${routineId}`))) return;
  if (!community.loadedAt) community.admin = await firebase.isAdmin().catch(() => false);
  const current = routine.data.shared ? await firebase.sharedRoutine(routine.data.shared).catch(() => null) : null;
  const tags = current?.tags ?? [];
  openDialog(current ? 'Editar publicación' : 'Publicar rutina', `<p><strong>${safe(routineLabel(routine.data.title))}</strong></p>
    <fieldset><legend>${tx('¿Quién puede verla?')}</legend><div class="choices stacked">
      <label><input type="radio" name="visibility" value="public"${current?.visibility !== 'link' ? ' checked' : ''}><span><strong>${tx('Todo el mundo')}</strong><small>${tx('Aparece en Comunidad y cualquiera con el enlace puede abrirla.')}</small></span></label>
      <label><input type="radio" name="visibility" value="link"${current?.visibility === 'link' ? ' checked' : ''}><span><strong>${tx('Solo con el enlace')}</strong><small>${tx('No aparece en Comunidad; solo la ve quien reciba el enlace.')}</small></span></label></div></fieldset>
    <fieldset><legend>${tx('Categorías (hasta 4)')}</legend><div class="choices">${Object.entries(ROUTINE_TAGS).map(([tag, label]) => `<label><input type="checkbox" name="tags" value="${tag}"${tags.includes(tag) ? ' checked' : ''}>${tx(label)}</label>`).join('')}</div></fieldset>
    <label class="field">${tx('Descripción (opcional)')}<textarea name="description" maxlength="300" rows="3" placeholder="${tx('Para quién es, cuántos días por semana, qué necesitas.')}">${safe(current?.description ?? '')}</textarea></label>
    <label class="checkbox"><input type="checkbox" name="notes"${current?.entries?.some(entry => entry.note) ? ' checked' : ''}>${tx('Incluir mis notas de cada ejercicio')}</label>
    ${community.admin ? `<label class="checkbox"><input type="checkbox" name="official"${current?.official ? ' checked' : ''}>${tx('Rutina oficial de Serie')}</label>` : ''}
    <p class="small muted">${tx('Se publican los ejercicios, las series y las repeticiones. Tus pesos e historial no se publican.')}</p>
    <div class="dialog-actions">${submitButton(current ? 'Guardar cambios' : 'Publicar')}</div>`, 'publish-routine', `data-id="${routineId}"`);
}

async function publishRoutineForm(form, values) {
  const routine = store.records[form.dataset.id];
  if (routine?.type !== 'routine' || !community.profile) return;
  const tags = values.getAll('tags').filter(tag => ROUTINE_TAGS[tag]);
  if (tags.length > 4) return formError('Elige hasta 4 categorías.');
  const notes = values.has('notes');
  const entries = routine.data.entries.filter(entry => EXERCISES[entry.exerciseId]).slice(0, 30).map(({ exerciseId, target }) => ({
    exerciseId, sets: target?.sets ?? 3, min: target?.min ?? 8, max: target?.max ?? 12, ...(notes && target?.note ? { note: target.note.slice(0, 250) } : {}),
  }));
  if (!entries.length) return formError('La rutina necesita al menos un ejercicio.');
  const data = {
    // The stored title stays in its original wording; Serie's own routines are translated when shown.
    ownerName: community.profile.name, title: routine.data.title.slice(0, 100), description: String(values.get('description') ?? '').trim().slice(0, 300),
    tags, visibility: values.get('visibility') === 'link' ? 'link' : 'public', official: Boolean(community.admin && values.has('official')), entries,
  };
  try {
    const id = await firebase.publishRoutine(routine.data.shared || null, data);
    if (routine.data.shared !== id) store.save([{ id: routine.id, type: 'routine', data: { ...routine.data, shared: id } }]);
    community.loadedAt = 0;
    sharedView = { id: '', loading: false, routine: null };
    shareResult(id, data.visibility);
  } catch (error) { formError(communityError(error)); }
}

function shareResult(id, visibility) {
  openDialog('Rutina publicada', `<p>${tx(visibility === 'public' ? 'Tu rutina aparece en Comunidad y cualquiera con el enlace puede abrirla.' : 'Solo quienes tengan el enlace pueden abrirla.')}</p>
    <label class="field">${tx('Enlace')}<input id="share-url" readonly value="${safe(shareUrl(id))}"></label>
    <div class="dialog-actions">${button('Copiar enlace', 'share-link', { variant: 'outline', attrs: `data-id="${safe(id)}"` })}${navigator.share ? button('Compartir', 'share-native', { symbol: 'share', attrs: `data-id="${safe(id)}"` }) : ''}<a class="btn outline" href="#rutina/${safe(id)}">${tx('Ver publicación')}</a></div>`);
}

// Before posting, the person picks what to share. Weights stay private unless they tick them.
function sharePostDialog(id) {
  const { model, streak } = context();
  const session = model.sessions.find(record => record.id === id);
  if (!session?.data.endedAt) return;
  const gym = session.data.kind === 'gym';
  const days = streak?.days ?? 0;
  const choice = (name, label, hint, checked) => `<label><input type="checkbox" name="${name}"${checked ? ' checked' : ''}><span><strong>${tx(label)}</strong>${hint ? `<small>${safe(hint)}</small>` : ''}</span></label>`;
  openDialog('Compartir entrenamiento', `<fieldset><legend>${tx('¿Qué quieres mostrar?')}</legend><div class="choices stacked">
      ${choice('summary', gym ? 'Duración, series y cumplimiento' : 'Duración y distancia', '', true)}
      ${choice('muscles', 'Músculos trabajados', '', true)}
      ${gym ? choice('exercises', 'Ejercicios', t('Nombre y número de series de cada uno.'), true) : ''}
      ${gym ? choice('weights', 'Pesos', t('La serie más pesada de cada ejercicio.'), false) : ''}
      ${days ? choice('streak', 'Tu racha', t('{n} días de racha', { n: days }), true) : ''}</div></fieldset>
    <label class="field">${tx('Comentario (opcional)')}<textarea name="note" maxlength="200" rows="2" placeholder="${tx('¿Cómo te fue?')}"></textarea></label>
    <p class="small muted">${tx(community.profile?.private ? 'Solo lo verán tus seguidores.' : 'Lo verán las personas que te siguen.')}</p>
    <div class="dialog-actions">${submitButton('Publicar')}</div>`, 'share-post', `data-id="${safe(id)}"`);
}

async function publishPost(id, values) {
  const { model, streak } = context();
  const session = model.sessions.find(record => record.id === id);
  if (!session?.data.endedAt || !community.profile) return;
  const gym = session.data.kind === 'gym';
  const show = name => values.has(name);
  const sets = sessionSets(model, id).filter(set => !set.data.warmup);
  const muscles = show('muscles') ? [...new Set(sets.flatMap(set => EXERCISES[set.data.exerciseId]?.primary ?? []))].slice(0, 20) : [];
  const title = gym ? t(routineLabel(session.data.title)) : t(CARDIO[session.data.mode] ?? session.data.title);
  const exercises = [];
  if (gym && show('exercises')) {
    for (const set of sets) {
      let item = exercises.find(entry => entry.e === set.data.exerciseId);
      if (!item) { item = { e: set.data.exerciseId, s: 0 }; exercises.push(item); }
      item.s += 1;
      if (show('weights') && set.data.weight > 0 && (!item.w || set.data.weight > item.w)) Object.assign(item, { w: set.data.weight, r: set.data.reps ?? null });
    }
  }
  const details = { ...(exercises.length ? { exercises: exercises.slice(0, 20) } : {}), ...(show('streak') && streak?.days ? { streak: streak.days } : {}) };
  const note = String(values.get('note') ?? '').trim().slice(0, 200);
  try {
    await firebase.publishPost(id, {
      ownerName: community.profile.name, kind: gym ? 'gym' : 'cardio', title: title.slice(0, 100), date: session.data.date,
      minutes: show('summary') ? session.data.minutes ?? null : null, sets: gym && show('summary') ? sets.length : null,
      percent: gym && show('summary') ? sessionCompletion(model, session).percent : null,
      muscles, distance: show('summary') ? session.data.distance ?? null : null, mode: session.data.mode ?? null,
      ...(Object.keys(details).length ? { details } : {}), ...(note ? { note } : {}),
    });
    if (dialog.open) dialog.close();
    community.loadedAt = 0;
    notice('Publicado en Comunidad.');
  } catch (error) { notice(communityError(error)); }
}

async function sendComment(form, values) {
  const text = String(values.get('text') ?? '').trim().replace(/\s+/g, ' ');
  if (!text || !community.profile) return;
  const submit = form.querySelector('button');
  if (submit) submit.disabled = true;
  try {
    await firebase.addComment(form.dataset.post, community.profile.name, text.slice(0, 300));
    postView.comments = await firebase.comments(form.dataset.post);
    render();
  } catch (error) { notice(communityError(error)); if (submit) submit.disabled = false; }
}

async function sendReport(form, values) {
  try {
    await firebase.report(form.dataset.kind, form.dataset.target, `${values.get('reason') ?? ''} ${String(values.get('detail') ?? '').trim()}`.trim().slice(0, 300));
    dialog.close();
    notice('Gracias. Revisaremos la denuncia.');
  } catch (error) { formError(communityError(error)); }
}

function saveStreak(changes) {
  const { model } = context();
  const streak = { goal: 5, pauses: [], ...model.profile.streak, ...changes };
  store.save([{ id: 'profile', type: 'profile', data: { ...model.profile, streak: { goal: streak.goal, pauses: streak.pauses.slice(-20) } } }]);
}

// A one-off timer at the exact end of the rest, so the alert still fires if the page is throttled
// in the background (where the browser allows it).
let restTimer;
function scheduleRestCheck() {
  clearTimeout(restTimer);
  const left = timerSession ? restLeft(timerSession.id) : null;
  if (left > 0) restTimer = setTimeout(tickTimer, left * 1000 + 50);
}

// Updates the stopwatch and rest countdown every second without re-rendering the page.
function tickTimer() {
  if (!timerSession) return;
  const text = clock(activeMs(timerSession));
  for (const area of document.querySelectorAll('[data-timer]')) if (area.textContent !== text) area.textContent = text;
  const left = restLeft(timerSession.id);
  const row = document.querySelector('[data-rest]');
  if (left === null) { if (row && !row.hidden) row.hidden = true; return; }
  if (left <= 0) {
    stopRest();
    buzz([200, 100, 200]);
    chime();
    void notifyRestEnd(t('Descanso terminado'), t('Es hora de tu siguiente serie.'));
    if (row) row.hidden = true;
    notice('Descanso terminado.');
    return;
  }
  if (row) {
    row.hidden = false;
    row.querySelector('[data-rest-left]').textContent = clock(left * 1000);
  }
}

function storeChanged(changed) {
  if (changed && !document.activeElement?.closest('.set-form input, .set-form select')) render();
  else renderChrome();
  if (user && store.status().tone === 'ok') { introduceIfNeeded(); void processInvite(); }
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

function openDialog(title, body, form = '', attrs = '', literalTitle = false) {
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${literalTitle ? safe(title) : tx(title)}</h2>${button('Cerrar', 'dialog-close', { variant: 'outline', symbol: 'close', iconOnly: true })}</div>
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
    openDialog('Cuenta y acceso', `<p>${tx('Entra con Google o con tu correo para sincronizar tus entrenamientos entre dispositivos.')}</p><p class="small muted">${tx('Los registros del modo local quedan en este navegador.')}</p>
      <div class="dialog-actions">${installButton()}${button('Idioma y perfil', 'profile', { variant: 'outline' })}${button('Entrar', 'google')}</div>`);
    return;
  }
  const data = readLocal().records;
  const pending = Object.values(data).some(record => !record.data.deleted && !store.records[record.id]);
  openDialog('Mi cuenta', `<div class="stack"><p><strong>${safe(user.displayName || user.email || t('Mi cuenta'))}</strong></p><p class="small muted">${safe(user.email)}</p><p class="small muted">${tx(store.status().label)}</p></div>
    <div class="dialog-actions">${pending ? button('Copiar registros locales', 'import-local', { variant: 'soft' }) : ''}${button('Invitar amigos', 'invite', { symbol: 'share' })}${installButton()}${button('Idioma y perfil', 'profile', { variant: 'soft' })}${button('Métricas de uso', 'usage-settings', { variant: 'outline' })}${accountFeatures?.admin ? button('Panel de uso', 'usage-dashboard', { variant: 'soft', symbol: 'trend' }) : ''}${button('Cerrar sesión', 'logout', { variant: 'outline' })}</div>`);
}

async function readAccountFeatures(consent) {
  const owner = user?.uid;
  if (!owner || !firebase) return undefined;
  const revision = ++featuresRevision;
  const next = await firebase.usageSettings(consent);
  if (user?.uid !== owner || revision !== featuresRevision) return undefined;
  if (next.consent !== accountFeatures?.consent) usage.reset(performance.now(), document.hasFocus());
  accountFeatures = next;
  return next;
}

async function usageSettingsDialog() {
  openDialog('Métricas de uso', `<p>${tx('Cargando métricas de uso…')}</p>`);
  const original = dialog.firstElementChild;
  let data;
  try { data = await readAccountFeatures(); } catch { /* The app works when the server is unavailable. */ }
  if (!dialog.open || dialog.firstElementChild !== original) return;
  if (!data) return openDialog('Métricas de uso', `<p>${tx('Las métricas aún no están disponibles.')}</p>${button('Atrás', 'account', { variant: 'outline' })}`);
  openDialog('Métricas de uso', `<p>${tx('Puedes compartir el tiempo activo y las secciones que visitas. El administrador ve estos datos con un ID de cuenta, sin tu nombre, correo ni entrenamientos.')}</p>
    <label class="checkbox"><input type="checkbox" name="consent"${data.consent ? ' checked' : ''}><span>${tx('Compartir métricas de uso')}</span></label>
    <p class="small muted">${tx('Si lo desactivas, Serie deja de medir el uso futuro.')}</p>
    <div class="dialog-actions">${button('Atrás', 'account', { variant: 'outline' })}${data.admin ? button('Panel de uso', 'usage-dashboard', { variant: 'soft' }) : ''}${submitButton()}</div>`, 'usage-settings');
}

async function saveUsageSettings(form, consent) {
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const data = await readAccountFeatures(consent);
    if (!data || !dialog.open || !form.isConnected) return;
    dialog.close();
    notice('Cambios guardados.');
  } catch {
    if (dialog.open && form.isConnected) formError('No se pudo guardar tu preferencia. Inténtalo de nuevo.');
  } finally { submit.disabled = false; }
}

async function usageDashboardDialog(days = 7) {
  if (!accountFeatures?.admin) return;
  openDialog('Panel de uso', `<p>${tx('Cargando métricas de uso…')}</p>`);
  const original = dialog.firstElementChild;
  const owner = user.uid;
  try {
    const data = await firebase.readUsage(days);
    if (user?.uid === owner && dialog.open && dialog.firstElementChild === original) openDialog('Panel de uso', dashboardMarkup(data, days));
  } catch {
    if (user?.uid === owner && dialog.open && dialog.firstElementChild === original) openDialog('Panel de uso', `<p>${tx('Las métricas aún no están disponibles.')}</p>${button('Volver a cargar', 'usage-dashboard', { attrs: `data-days="${days}"` })}`);
  }
}

function tickUsage() {
  usage.tick(performance.now(), usageScreen, accountFeatures?.consent === true && document.visibilityState === 'visible' && document.hasFocus());
  usageScreen = route();
}

async function flushUsage() {
  tickUsage();
  const sample = usage.drain();
  if (!accountFeatures?.consent || !user || !navigator.onLine || document.visibilityState !== 'visible' || !document.hasFocus() || !Object.keys(sample).length) return;
  const owner = user.uid;
  const revision = featuresRevision;
  try {
    const result = await firebase.recordUsage(sample);
    if (result.consent === false && user?.uid === owner && revision === featuresRevision) {
      accountFeatures = { ...accountFeatures, consent: false };
      usage.reset(performance.now());
    }
  } catch { /* Usage samples are discarded if they cannot be sent. */ }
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

const EMAIL_ERRORS = {
  'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Entra con tu contraseña o con Google.',
  'auth/invalid-email': 'Revisa el correo: no parece válido.',
  'auth/weak-password': 'Usa una contraseña de al menos 8 caracteres.',
  'auth/missing-password': 'Escribe tu contraseña.',
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  'auth/network-request-failed': 'Conéctate a internet para continuar.',
  'auth/operation-not-allowed': 'El acceso con correo todavía no está habilitado.',
};
const emailMessage = error => EMAIL_ERRORS[error?.code] ?? 'No se pudo completar. Intenta de nuevo.';

// ---- "Use as an app": a quiet hint on Hoy (phones only) and a button in the account dialog.
// Neither appears once Serie runs from the home screen.
const INSTALL_HIDDEN = 'serie-install-hint-hidden';
let installPrompt = null;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; });
window.addEventListener('appinstalled', () => { installPrompt = null; render(); });

const runningAsApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const phonePlatform = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios'
  : /Android/.test(navigator.userAgent) ? 'android' : 'other';

function installButton() { return runningAsApp() ? '' : button('Usar como app', 'install-guide', { variant: 'outline', symbol: 'phone' }); }

function installHint() {
  if (route() !== 'hoy' || runningAsApp() || phonePlatform() === 'other') return '';
  try { if (localStorage.getItem(INSTALL_HIDDEN)) return ''; } catch { /* storage unavailable */ }
  return `<p class="install-hint">${icon('phone')}<button type="button" class="link-button" data-action="install-guide">${tx('Usa Serie como app, sin la barra del navegador')}</button><button type="button" class="link-button muted" data-action="install-hide">${tx('Ocultar')}</button></p>`;
}

// Drawn step-by-step screens (not photos) so they match each language.
function installSteps(platform) {
  const highlight = text => `<span class="mock-hl">${safe(text)}</span>`;
  const shareIcon = '<svg viewBox="0 0 24 24" class="icon"><path d="M12 3v12m-4-8 4-4 4 4M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const addIcon = '<svg viewBox="0 0 24 24" class="icon"><rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  if (platform === 'android') {
    return [
      [t('Toca el menú ⋮ de Chrome, arriba a la derecha.'), `<div class="mock mock-top"><span class="mock-url">leoledesma4646.github.io</span><span class="mock-hl mock-btn">⋮</span></div>`],
      [t('Elige «{label}».', { label: t('Instalar app') }), `<div class="mock mock-menu"><span>${tx('Nueva pestaña')}</span><span>${tx('Historial')}</span>${highlight(t('Instalar app'))}<span>${tx('Compartir')}</span></div>`],
      [t('Confirma con «{label}».', { label: t('Instalar') }), `<div class="mock mock-sheet"><img src="./assets/serie-icono-192.png" alt="" width="44" height="44"><strong>Serie</strong><div class="mock-row"><span>${tx('Cancelar')}</span>${highlight(t('Instalar'))}</div></div>`],
      [t('Abre Serie desde el ícono, como cualquier app.'), `<div class="mock mock-home"><i></i><i></i><img src="./assets/serie-icono-192.png" alt="" class="mock-hl-ring"><i></i></div>`],
    ];
  }
  return [
    [t('En Safari, toca el botón Compartir. Si no lo ves, toca primero ··· junto a la dirección.'), `<div class="mock mock-bar"><span>‹</span><span>›</span><span class="mock-hl mock-btn">${shareIcon}</span><span>☐</span><span>⧉</span></div>`],
    [t('Desliza hacia abajo y toca «{label}».', { label: t('Agregar a pantalla de inicio') }), `<div class="mock mock-menu"><span>${tx('Copiar')}</span><span>${tx('Agregar a favoritos')}</span><span class="mock-hl">${addIcon}${tx('Agregar a pantalla de inicio')}</span></div>`],
    [t('Deja activado «{label}» y toca «{add}».', { label: t('Abrir como app web'), add: t('Agregar') }), `<div class="mock mock-sheet"><img src="./assets/serie-icono-192.png" alt="" width="44" height="44"><strong>Serie</strong><div class="mock-row"><span>${tx('Abrir como app web')}</span><span class="mock-toggle"></span></div><div class="mock-row"><span>${tx('Cancelar')}</span>${highlight(t('Agregar'))}</div></div>`],
    [t('Abre Serie desde el ícono de tu pantalla de inicio. Ya no verás la barra del navegador.'), `<div class="mock mock-home"><i></i><i></i><img src="./assets/serie-icono-192.png" alt="" class="mock-hl-ring"><i></i></div>`],
  ];
}

function installGuide(platform = phonePlatform() === 'other' ? 'ios' : phonePlatform()) {
  const direct = platform === 'android' && installPrompt;
  openDialog('Usar Serie como app', `<p class="muted">${tx('Se abre a pantalla completa, desde su propio ícono y más rápido. Es gratis y casi no ocupa espacio.')}</p>
    <div class="segmented install-tabs" role="tablist">${[['ios', 'iPhone'], ['android', 'Android']].map(([id, label]) => `<button type="button" role="tab" data-action="install-guide" data-platform="${id}" aria-selected="${id === platform}">${label}</button>`).join('')}</div>
    ${direct ? `<div class="install-direct">${button('Instalar ahora', 'install-now', { symbol: 'plus' })}</div>` : ''}
    ${phonePlatform() === 'other' ? `<p class="small muted">${tx('Abre esta página en tu celular para instalarla.')}</p>` : ''}
    <ol class="install-steps">${installSteps(platform).map(([text, mock], index) => `<li><div class="install-text"><b>${index + 1}</b><span>${safe(text)}</span></div>${mock}</li>`).join('')}</ol>`);
}

// One place to sign in: Google first (one tap), then email and password.
function signInDialog(mode = 'login') {
  const signup = mode === 'signup';
  openDialog(signup ? 'Crear cuenta' : 'Entrar a Serie', `<p class="small muted">${tx('Tus entrenamientos se guardan en tu cuenta y se sincronizan entre dispositivos.')}</p>
    <button type="button" class="btn outline google-btn" data-action="google-login">${googleMark}${tx('Continuar con Google')}</button>
    <p class="auth-divider"><span>${tx('o con tu correo')}</span></p>
    ${signup ? field('Nombre', 'name', '', 'autocomplete="name" maxlength="40" required') : ''}
    ${field('Correo electrónico', 'email', '', 'type="email" autocomplete="email" inputmode="email" required')}
    ${field('Contraseña', 'password', '', `type="password" minlength="8" maxlength="128" autocomplete="${signup ? 'new-password' : 'current-password'}" required`)}
    ${signup ? `<p class="small muted">${tx('Te enviaremos un correo para confirmar tu dirección.')}</p>` : button('¿Olvidaste tu contraseña?', 'password-reset', { variant: 'subtle' })}
    <div class="dialog-actions">${submitButton(signup ? 'Crear cuenta' : 'Entrar')}</div>
    <p class="auth-switch">${tx(signup ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?')} ${button(signup ? 'Entrar' : 'Crear cuenta', 'auth-mode', { variant: 'subtle', attrs: `data-mode="${signup ? 'login' : 'signup'}"` })}</p>`, 'email-auth', `data-mode="${mode}"`);
}

const googleMark = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.2v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.2a11 11 0 0 0 0 9.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.2 7.1l3.6 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>';

async function submitEmailAuth(form, values) {
  if (!firebase) return formError('Conéctate a internet para continuar.');
  const email = String(values.get('email') ?? '').trim();
  const password = String(values.get('password') ?? '');
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    if (form.dataset.mode === 'signup') {
      await firebase.signUpWithEmail(String(values.get('name') ?? '').trim().slice(0, 40), email, password, currentLocale());
      dialog.close();
      notice(t('Te enviamos un correo a {email}. Ábrelo para confirmar tu cuenta.', { email }));
    } else {
      await firebase.signInWithEmail(email, password);
      dialog.close();
    }
  } catch (error) { formError(emailMessage(error)); }
  finally { button.disabled = false; }
}

// Accounts created with email can't sync until the address is confirmed.
function verifyBanner() {
  if (!unverified) return '';
  return `<section class="panel invite-banner verify-banner"><div><strong>${tx('Confirma tu correo')}</strong>
    <p class="small muted">${tx('Te enviamos un enlace a {email}. Ábrelo y vuelve aquí para empezar a guardar en tu cuenta.', { email: unverified.email })}</p></div>
    <div class="actions">${button('Ya lo confirmé', 'verify-check')}${button('Reenviar correo', 'verify-resend', { variant: 'outline' })}${button('Usar otra cuenta', 'logout', { variant: 'subtle' })}</div></section>`;
}

async function checkVerification(quiet = false) {
  if (!unverified || !firebase) return;
  try {
    const account = await firebase.refreshVerification();
    if (account?.emailVerified) { applyUser(account); notice('¡Correo confirmado! Ya puedes usar tu cuenta.'); }
    else if (!quiet) notice('Todavía no vemos la confirmación. Abre el enlace del correo y vuelve a intentarlo.');
  } catch { if (!quiet) notice('No se pudo completar. Intenta de nuevo.'); }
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
    ${field('Altura (cm)', 'height', setup?.height ?? '', 'type="number" inputmode="decimal" min="100" max="230" step="0.1"')}`;
}

function readSetup(values, previous = {}, done = previous?.done ?? false) {
  return { ...previous, locale: values.get('locale'), sex: values.get('sex'), height: Number(values.get('height')) || null, done };
}

function saveSetup(profile, changes) {
  const setup = { locale: 'es', sex: 'skip', height: null, done: false, ...profile.setup, ...changes };
  store.save([{ id: 'profile', type: 'profile', data: { ...profile, setup } }]);
}

function editFrequent() {
  const { model } = context();
  openDialog('Elegir ejercicios frecuentes', `<p>${tx('Elige los ejercicios que quieres ver primero en Hoy.')}</p>
    ${exerciseChoices(quickExercises(model))}
    <div class="dialog-actions">${button('Usar lista automática', 'frequent-auto', { variant: 'outline' })}${submitButton()}</div>`, 'frequent');
}

function editRunGoal() {
  const { profile } = context().model;
  openDialog('Editar meta de corridas', `${field('Corridas objetivo por semana', 'run-goal', profile.setup?.runGoal ?? profile.onboarding?.runs ?? 0, 'type="number" inputmode="numeric" min="0" max="14" required')}
    <div class="dialog-actions">${submitButton()}</div>`, 'run-goal');
}

// Appearance is a device preference (kept in this browser): system by default, light or dark.
function currentTheme() { try { return localStorage.getItem('serie-theme') || 'system'; } catch { return 'system'; } }
function applyTheme(theme) {
  try { theme === 'system' ? localStorage.removeItem('serie-theme') : localStorage.setItem('serie-theme', theme); } catch { /* storage unavailable */ }
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
}

function profileDialog() {
  const { model } = context();
  const theme = currentTheme();
  openDialog('Idioma y perfil', `${profileFields(model.profile.setup)}
    <label class="field">${tx('Apariencia')}<select name="theme">${option('system', 'Usar la del dispositivo', theme)}${option('light', 'Modo claro', theme)}${option('dark', 'Modo oscuro', theme)}</select></label>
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
  const choices = Object.fromEntries(DAY_NAMES.map((_, index) => [index, formatDate(addDays('2026-01-05', index), { weekday: 'short' })]));
  const goalOptions = Object.entries(GOALS).map(([id, value]) => option(id, value.label, profile.goal)).join('');
  openDialog('Ajustar el plan', `<label class="field">${tx('Objetivo')}<select name="goal" aria-label="${tx('Objetivo')}">${goalOptions}</select></label>
    <div class="two-fields">${field('Minutos por sesión', 'minutes', profile.minutes, 'type="number" min="20" max="120" required')}
    <label class="field">${tx('Unidad de carga')}<select name="units">${option('kg', 'Kilogramos', profile.units)}${option('lb', 'Libras', profile.units)}</select></label></div>
    <fieldset><legend>${tx('Días habituales disponibles')}</legend>${checks('days', choices, profile.days.map(String))}</fieldset>
    <label class="checkbox"><input type="checkbox" name="adapt"${profile.adapt ? ' checked' : ''}>${tx('Ajustar la frecuencia con mi asistencia reciente')}</label>
    <fieldset><legend>${tx('Disponibilidad de esta semana')}</legend><label class="checkbox"><input type="checkbox" name="override"${overridden ? ' checked' : ''}>${tx('Usar un horario distinto esta semana')}</label><div class="stack" style="margin-top:8px">${checks('weekdays', choices, (overridden ? profile.overrides.days : profile.days).map(String))}</div></fieldset>
    <fieldset><legend>${tx('Equipo disponible')}</legend>${checks('equipment', EQUIPMENT, profile.equipment)}</fieldset>
    <fieldset><legend>${tx('Músculos prioritarios')}</legend>${checks('priorities', Object.fromEntries(Object.entries(MUSCLES).map(([id, name]) => [id, t(`Músculo: ${name}`).replace(/^Músculo: /, '')])), profile.priorities)}</fieldset>
    <div class="two-fields"><label class="field">${tx('Tipo de cardio')}<select name="cardio">${cardioOptions(profile.cardio)}</select></label>
    <label class="field">${tx('Prioridad atlética')}<select name="athletic">${Object.entries(ATHLETIC).map(([id, label]) => option(id, label, profile.athletic)).join('')}</select></label></div>
    <div class="dialog-actions">${submitButton('Actualizar plan')}</div>`, 'preferences');
}

// Welcome flow: one question per screen with large tap targets. All steps live in one form,
// so the existing "intro" save keeps working; only the visible step changes.
const INTRO_STEPS = 5;
let introStep = 0;

function intro(step = introStep) {
  introStep = Math.max(0, Math.min(INTRO_STEPS - 1, step));
  const { profile } = context().model;
  const initial = profile.onboarding;
  const setup = profile.setup;
  const choices = Object.fromEntries(DAY_NAMES.map((_, index) => [index, formatDate(addDays('2026-01-05', index), { weekday: 'short' })]));
  const streakGoal = profile.streak?.goal ?? Math.min(7, Math.max(3, profile.days.length + ((initial?.runs ?? 0) > 0 ? 2 : 1)));
  const steps = [
    `<div class="ob-hero"><img src="./assets/serie-icono-192.png" alt="" width="72" height="72"><h3>${tx('Bienvenido a Serie')}</h3>
      <p>${tx('Tu entrenamiento, simple y constante.')}</p></div>
      <ul class="ob-points"><li>${icon('check')}${tx('Registra cada serie en segundos, incluso sin señal.')}</li>
        <li>${icon('calendar')}${tx('Un plan que se adapta a los días que de verdad entrenas.')}</li>
        <li>${icon('flame')}${tx('Racha, progreso y una comunidad para no soltarlo.')}</li></ul>
      <label class="field">${tx('Idioma')}<select name="locale" dir="auto">${Object.entries(LANGUAGES).map(([id, label]) => option(id, label, setup?.locale ?? 'es')).join('')}</select></label>`,
    `<h3>${tx('¿Cuál es tu objetivo principal?')}</h3><p class="muted">${tx('Puedes cambiarlo cuando quieras.')}</p>
      <div class="ob-cards">${Object.entries(GOALS).map(([id, goal]) => `<label class="ob-card"><input type="radio" name="goal" value="${id}"${id === profile.goal ? ' checked' : ''}><span><strong>${tx(goal.label)}</strong><small>${tx(goal.copy)}</small></span></label>`).join('')}</div>`,
    `<h3>${tx('¿Cómo es tu semana?')}</h3>
      <fieldset><legend>${tx('Días disponibles para el gimnasio')}</legend>${checks('days', choices, profile.days.map(String))}</fieldset>
      <fieldset><legend>${tx('Actividades que practicas')}</legend>${checks('sports', CARDIO, initial?.sports ?? [], [...new Set([...CARDIO_POPULAR, ...(initial?.sports ?? []).filter(key => CARDIO[key] && key !== 'other'), 'other'])])}</fieldset>
      <div class="two-fields"><label class="field">${tx('Corridas por semana')}<span class="stepper">${button('Quitar una', 'step', { variant: 'step', symbol: 'minus', iconOnly: true, attrs: 'data-delta="-1"' })}<input name="runs" type="number" inputmode="numeric" min="0" max="14" step="1" value="${initial?.runs ?? 0}" required>${button('Sumar una', 'step', { variant: 'step', symbol: 'plus', iconOnly: true, attrs: 'data-delta="1"' })}</span></label>
      ${field('Km por corrida habitual', 'run-km', initial?.runKm ?? '', `type="number" inputmode="decimal" min="0.5" max="${cardioLimit('run').km}" step="0.1"`)}</div>
      <p class="small muted">${tx('Hasta 14 corridas por semana y {km} km por corrida.', { km: cardioLimit('run').km })}</p>`,
    `<h3>${tx('Sobre ti')}</h3><p class="muted">${tx('Sirve para el mapa muscular y para seguir tu peso. Solo tú lo ves.')}</p>
      <label class="field">${tx('Sexo para elegir el mapa muscular')}<select name="sex" required><option value="">${tx('Elige una opción')}</option>${option('male', 'Hombre', setup?.sex)}${option('female', 'Mujer', setup?.sex)}${option('skip', 'Prefiero omitir', setup?.sex)}</select></label>
      <div class="two-fields">${field('Altura (cm)', 'height', setup?.height ?? '', 'type="number" inputmode="decimal" min="100" max="230" step="0.1" required')}
      ${field('Peso corporal (kg)', 'initial-weight', '', 'type="number" inputmode="decimal" min="30" max="250" step="0.1" required')}</div>
      <p class="small muted">${tx('Altura entre 100 y 230 cm. Peso entre 30 y 250 kg.')}</p>`,
    `<div class="ob-hero">${icon('flame')}<h3>${tx('Tu compromiso semanal')}</h3>
      <p>${tx('¿Cuántos días por semana te comprometes a moverte? Los demás son días de descanso y no rompen tu racha.')}</p></div>
      <div class="ob-goals">${[3, 4, 5, 6, 7].map(goal => `<label class="ob-goal"><input type="radio" name="streak" value="${goal}"${goal === streakGoal ? ' checked' : ''}><span><strong>${goal}</strong><small>${tx('días')}</small></span></label>`).join('')}</div>
      <p class="small muted">${tx('Cuenta el gimnasio, una corrida o cualquier deporte o caminata de 10 minutos o más.')}</p>`,
  ];
  const last = introStep === INTRO_STEPS - 1;
  openDialog('Tu punto de partida', `<div class="ob-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${INTRO_STEPS}" aria-valuenow="${introStep + 1}" aria-label="${tx('Paso {n} de {total}', { n: introStep + 1, total: INTRO_STEPS })}">${steps.map((_, index) => `<span${index <= introStep ? ' class="done"' : ''}></span>`).join('')}</div>
    ${steps.map((markup, index) => `<section class="ob-step" data-step="${index}"${index === introStep ? '' : ' hidden'}>${markup}</section>`).join('')}
    <div class="dialog-actions ob-actions">${introStep ? button('Atrás', 'ob-back', { variant: 'outline' }) : button('Saltar por ahora', 'dialog-close', { variant: 'subtle' })}
      ${last ? submitButton('Empezar') : `<button class="btn" type="submit">${tx(introStep ? 'Siguiente' : 'Comenzar')}${icon('chevron')}</button>`}</div>`, 'intro', 'novalidate');
  dialog.classList.add('onboarding-dialog');
  dialog.addEventListener('close', () => dialog.classList.remove('onboarding-dialog'), { once: true });
  dialog.querySelector(`.ob-step[data-step="${introStep}"] input, .ob-step[data-step="${introStep}"] select`)?.focus({ preventScroll: true });
}

// Each step must be complete and within limits before moving on. The form uses novalidate because
// the hidden steps also have required fields; the visible step is checked here instead.
function validIntroStep(form, step) {
  const section = form.querySelector(`.ob-step[data-step="${step}"]`);
  if (!section) return true;
  if (step === 2 && !form.querySelector('input[name="days"]:checked')) { formError('Selecciona al menos un día habitual de gimnasio.'); return false; }
  const runs = form.querySelector('input[name="runs"]');
  const km = form.querySelector('input[name="run-km"]');
  if (km) km.required = Number(runs?.value) > 0;
  const invalid = [...section.querySelectorAll('input, select, textarea')].find(field => !field.checkValidity());
  if (invalid) {
    formError(invalid.name === 'run-km' && invalid.validity.valueMissing ? 'Indica cuántos km corres en una salida habitual.' : 'Revisa los campos marcados para continuar.');
    invalid.reportValidity();
    invalid.focus();
    return false;
  }
  formError('');
  return true;
}

// Moves between steps without losing what was typed: the form stays, only "hidden" changes.
function introGo(delta) {
  const form = dialog.querySelector('form[data-form="intro"]');
  if (!form) return;
  if (delta > 0 && !validIntroStep(form, introStep)) return;
  formError('');
  introStep = Math.max(0, Math.min(INTRO_STEPS - 1, introStep + delta));
  for (const section of form.querySelectorAll('.ob-step')) section.hidden = Number(section.dataset.step) !== introStep;
  form.querySelectorAll('.ob-progress span').forEach((dot, index) => dot.classList.toggle('done', index <= introStep));
  form.querySelector('.ob-progress')?.setAttribute('aria-valuenow', String(introStep + 1));
  const last = introStep === INTRO_STEPS - 1;
  form.querySelector('.ob-actions').innerHTML = `${introStep ? button('Atrás', 'ob-back', { variant: 'outline' }) : button('Saltar por ahora', 'dialog-close', { variant: 'subtle' })}
    ${last ? submitButton('Empezar') : `<button class="btn" type="submit">${tx(introStep ? 'Siguiente' : 'Comenzar')}${icon('chevron')}</button>`}`;
  form.scrollTop = 0;
  dialog.scrollTop = 0;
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
  intro(0);
}

function showMethod() {
  openDialog('Cómo se calcula tu plan', `<ol class="method">
    <li><strong>${tx('Tu frecuencia.')}</strong> ${tx('Tu encuesta inicia el plan. Serie cuenta cada fecha de gimnasio una vez y las corridas por separado. Con dos a cuatro semanas completas, la mediana de visitas ajusta tu plan dentro de los días que indiques.')}</li>
    <li><strong>${tx('Qué toca entrenar.')}</strong> ${tx('El plan considera tu objetivo, equipo, tiempo y músculos prioritarios. El mapa marca en rojo el trabajo registrado y en verde el programado.')}</li>
    <li><strong>${tx('Progresión por ejercicio.')}</strong> ${tx('Si llegas al máximo de repeticiones en todas las series de dos sesiones comparables y te quedan dos o más repeticiones en reserva al final, Serie sugiere el incremento elegido.')}</li>
    <li><strong>${tx('Carga y recuperación.')}</strong> ${tx('Serie multiplica los minutos por el esfuerzo que indiques. El sueño, la energía, el cansancio y la alimentación pueden reducir las series de hoy.')}</li>
    <li><strong>${tx('Tu progreso.')}</strong> ${tx('Las visitas se comparan con una meta que sigue tu agenda actual. El avance de una sesión usa las series de trabajo y los objetivos guardados en esa sesión.')}</li>
  </ol><p class="small muted">${tx('Los rangos, incrementos y umbrales son puntos de partida ajustables. Puedes editar las sesiones antes de entrenar.')}</p>
  <div class="source-links small"><a href="https://peerj.com/articles/14142/" target="_blank" rel="noopener">${tx('Estudio sobre la progresión')}</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/" target="_blank" rel="noopener">${tx('Guía del ACSM')}</a><a href="https://pubmed.ncbi.nlm.nih.gov/33508782/" target="_blank" rel="noopener">${tx('Esfuerzo por sesión')}</a></div>`);
}

function editPlan(date) {
  const { plan, today } = context();
  const day = plan.find(item => item.date === date);
  if (date < today || day?.status === 'done') return;
  const scheduled = day?.status === 'scheduled';
  openDialog('Editar sesión del plan', `${field('Fecha', 'date', date, `type="date" min="${today}" max="${addDays(monday(today), 13)}" required`)}
    ${field('Nombre', 'title', scheduled ? planTitle(day) : t('Entrenamiento'), 'maxlength="100" required')}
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

function confirmRemove(record) {
  if (!record || record.data.deleted || record.type === 'session' && !record.data.endedAt) return;
  const title = record.type === 'routine' ? 'Eliminar rutina' : 'Eliminar actividad';
  openDialog(title, `<p><strong>${safe(routineLabel(record.data.title))}</strong></p><p class="muted">${tx('Puedes recuperar este registro desde Eliminados.')}</p>
    <div class="dialog-actions">${submitButton(title)}</div>`, 'remove', `data-id="${record.id}"`);
}

function showTrash() {
  const removed = Object.values(store.records).filter(record => record.data.deleted && ['routine', 'session'].includes(record.type))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  openDialog('Eliminados', removed.length ? `<ul class="simple-list">${removed.map(record => `<li class="row"><strong>${safe(routineLabel(record.data.title))}</strong>
    ${button('Restaurar', 'restore-record', { variant: 'outline', attrs: `data-id="${record.id}"` })}</li>`).join('')}</ul>`
    : `<p class="empty">${tx('No hay rutinas ni actividades eliminadas.')}</p>`);
}

function importRoutines() {
  if (user && store.status().tone !== 'ok') {
    notice('Tu cuenta debe estar sincronizada.');
    return;
  }
  openDialog('Importar rutinas', `<label class="field">${tx('Archivo de rutinas')}<input name="routine-file" type="file" accept=".json,application/json"></label>
    <details class="logger-options"><summary>${tx('Pegar JSON')}</summary><label class="field">${tx('Datos de rutinas en JSON')}<textarea name="payload" class="share-text"></textarea></label></details>
    <div class="dialog-actions">${submitButton(user ? 'Guardar en mi cuenta' : 'Guardar rutinas')}</div>`, 'import-routines');
}

function prepareRoutineImport(input, model) {
  let payload;
  try { payload = JSON.parse(input); }
  catch { throw Error('El texto debe ser JSON válido.'); }
  if (!Array.isArray(payload?.routines) || !payload.routines.length || payload.routines.length > 10 || payload.goal && !Object.hasOwn(GOALS, payload.goal)) {
    throw Error('Incluye de una a diez rutinas y, si lo deseas, un objetivo válido.');
  }
  const titles = new Map(model.routines.map(item => [item.data.title.toLowerCase(), item]));
  const inFile = new Set();
  return payload.routines.map(routine => {
    const title = typeof routine?.title === 'string' ? routine.title.trim() : '';
    const key = title.toLowerCase();
    if (!title || title.length > 100 || inFile.has(key) || !Array.isArray(routine.entries) || !routine.entries.length || routine.entries.length > 30) {
      throw Error('Cada rutina necesita un nombre distinto y al menos un ejercicio.');
    }
    inFile.add(key);
    const entries = routine.entries.map(exercise => {
      const { id, sets, min, max, note, reference } = exercise ?? {};
      if (typeof id !== 'string' || !Object.hasOwn(EXERCISES, id) || !Number.isInteger(sets) || sets < 1 || sets > 12 || !Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min || max > (EXERCISES[id].timed ? 500 : 50) || note != null && (typeof note !== 'string' || note.length > 250)) {
        throw Error(t('Revisa el ejercicio {id} y sus series y repeticiones.', { id: id ?? '' }));
      }
      if (reference != null && (typeof reference.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(reference.date)
        || !Number.isFinite(reference.weight) || reference.weight < 0 || reference.weight > 1000
        || reference.detail != null && (typeof reference.detail !== 'string' || reference.detail.length > 150))) {
        throw Error(t('Revisa la fecha y el peso de referencia de {id}.', { id }));
      }
      const target = { sets, min, max, step: EXERCISES[id].step, ...(note ? { note } : {}) };
      if (reference) target.reference = { date: reference.date, weight: reference.weight, ...(reference.detail ? { detail: reference.detail } : {}) };
      return entryFor(id, model.profile, target);
    });
    const saved = titles.get(key);
    if (!saved) return { id: uid(), type: 'routine', data: { title, entries } };
    const references = new Map(entries.map(entry => [entry.exerciseId, entry.target.reference]));
    let changed = false;
    const updated = saved.data.entries.map(entry => {
      const reference = references.get(entry.exerciseId);
      const old = entry.target?.reference;
      if (!reference || old && (old.date > reference.date || old.date === reference.date && old.weight === reference.weight && old.detail === reference.detail)) return entry;
      changed = true;
      return { ...entry, target: { ...entry.target, reference } };
    });
    return changed ? { id: saved.id, type: 'routine', data: { ...saved.data, entries: updated } } : null;
  }).filter(Boolean).concat(payload.goal ? [{ id: 'profile', type: 'profile', data: { ...model.profile, goal: payload.goal } }] : []);
}

async function saveImportedRoutines(form, values) {
  const destination = store;
  const submit = form.querySelector('button[type="submit"]');
  const file = values.get('routine-file');
  submit.disabled = true;
  try {
    if (file?.size > 128 * 1024) throw Error('El archivo de rutinas es demasiado grande.');
    const payload = file?.size ? await file.text() : values.get('payload');
    if (!form.isConnected || !dialog.open || store !== destination) return;
    if (user && store.status().tone !== 'ok') throw Error('Tu cuenta debe estar sincronizada.');
    const records = prepareRoutineImport(payload, context().model);
    if (records.length) store.save(records);
    dialog.close();
    notice(records.length ? 'Rutinas guardadas.' : 'Estas rutinas ya están guardadas.');
  } catch (error) {
    if (form.isConnected && dialog.open) formError(error.message);
  } finally {
    submit.disabled = false;
  }
}

function editSet(record) {
  const { units } = context().model.profile;
  const data = record.data;
  openDialog('Editar serie', `<p class="muted small">${safe(t(EXERCISES[data.exerciseId].name))}</p><div class="two-fields">
    ${field(t('Peso ({unit})', { unit: units }), 'weight', displayWeight(data.weight, units), `type="number" inputmode="decimal" min="0" max="${units === 'kg' ? 1000 : 2204.62}" step="any" required`)}
    ${field(EXERCISES[data.exerciseId].timed ? 'Segundos' : 'Repeticiones', 'reps', data.reps, 'type="number" inputmode="numeric" min="1" max="500" required')}</div>
    <label class="field">${tx('Tipo de serie')}<select name="warmup">${option('work', 'Trabajo', data.warmup ? 'warmup' : 'work')}${option('warmup', 'Calentamiento', data.warmup ? 'warmup' : 'work')}</select></label>
    <label class="field">${tx('Repeticiones en reserva')}<select name="rir" aria-label="${tx('Repeticiones en reserva')}">${option('', 'Sin registrar', data.rir === null ? '' : String(data.rir))}${Array.from({ length: 6 }, (_, index) => option(String(index), index === 5 ? '5 o más' : String(index), String(data.rir))).join('')}</select></label>
    <p class="small muted">${tx('Indica cuántas repeticiones más calculas que podías hacer con buena técnica.')}</p>
    <div class="dialog-actions">${button('Quitar serie', 'set-remove', { variant: 'danger', attrs: `data-id="${record.id}"` })}${submitButton()}</div>`, 'edit-set', `data-id="${record.id}"`);
}

function editTarget(entry, profile) {
  const exercise = EXERCISES[entry.exerciseId];
  const current = { ...settings(exercise, profile), ...entry.target };
  const limit = `type="number" min="1" max="${exercise.timed ? 500 : 50}" required`;
  openDialog('Objetivo del ejercicio', `<p class="muted small">${safe(t(exercise.name))}</p><div class="two-fields">
    ${field(exercise.timed ? 'Segundos mínimos' : 'Repeticiones mínimas', 'min', current.min, limit)}${field(exercise.timed ? 'Segundos máximos' : 'Repeticiones máximas', 'max', current.max, limit)}
    ${field('Series de trabajo', 'sets', current.sets, 'type="number" min="1" max="12" required')}${field(t('Incremento ({unit})', { unit: profile.units }), 'step', displayWeight(current.step, profile.units), 'type="number" min="0" max="100" step="any" required')}</div><div class="dialog-actions">${submitButton()}</div>`, 'target', `data-id="${entry.id}"`);
}

// Average heart rate of the activity, optional (from a watch or band).
function heartRateField(value = null) {
  return field('Pulso promedio (BPM, opcional)', 'heartRate', value ?? '', 'type="number" inputmode="numeric" min="30" max="230" step="1"');
}

function effortField(effort = null) {
  const current = effort == null ? '' : String(effort);
  return `<label class="field">${tx('Esfuerzo de la sesión')}<select name="effort" aria-label="${tx('Esfuerzo de la sesión')}">${option('', 'Opcional', '')}
    ${Array.from({ length: 10 }, (_, i) => option(String(i + 1), `${i + 1}${i === 0 ? ` · ${t('muy suave')}` : i === 9 ? ` · ${t('máximo')}` : ''}`, current)).join('')}</select></label>`;
}

function logCardio(mode, minutes, imported, editing) {
  const { model, today } = context();
  const activity = editing?.data ?? imported;
  const seconds = Math.round(Number(minutes || 20) * 60);
  const attrs = imported ? `data-started="${imported.startedAt}" data-source="${imported.source}" data-external-id="${imported.externalId}"` : editing ? `data-id="${editing.id}"` : '';
  openDialog(editing ? 'Editar actividad' : imported ? 'Revisar actividad importada' : 'Registrar actividad', `<label class="field">${tx('Actividad')}<select name="mode" aria-label="${tx('Actividad')}">${cardioOptions(mode || model.profile.cardio, [...(model.profile.onboarding?.sports ?? []), model.profile.cardio])}</select></label><div class="two-fields">
    ${field('Fecha', 'date', activity?.date ?? today, `type="date" max="${today}" required`)}
    ${field('Distancia (km)', 'distance', activity?.distance ?? '', `type="number" inputmode="decimal" min="0.01" max="${cardioLimit(mode || model.profile.cardio).km}" step="any"`)}
    ${field('Minutos', 'minutes', Math.floor(seconds / 60), 'type="number" inputmode="numeric" min="0" max="600" required')}
    ${field('Segundos', 'seconds', seconds % 60, 'type="number" inputmode="numeric" min="0" max="59" required')}</div>
    ${heartRateField(activity?.heartRate)}
    ${effortField(activity?.effort)}
    <label class="checkbox"><input type="checkbox" name="inGym"${activity?.inGym ? ' checked' : ''}>${tx('Lo hice en el gimnasio')}</label>
    <div class="dialog-actions">${submitButton(editing ? 'Guardar cambios' : 'Registrar actividad')}</div>`, 'cardio', attrs);
}

function logRun() {
  const { today } = context();
  openDialog('Registrar corrida', `${field('Distancia (km)', 'distance', '', `type="number" inputmode="decimal" min="0.01" max="${cardioLimit('run').km}" step="any" required`)}
    <div class="two-fields">${field('Minutos', 'minutes', '', 'type="number" inputmode="numeric" min="0" max="600" required')}
    ${field('Segundos', 'seconds', 0, 'type="number" inputmode="numeric" min="0" max="59" required')}</div>
    ${field('Fecha', 'date', today, `type="date" max="${today}" required`)}
    ${heartRateField()}
    <div class="dialog-actions">${submitButton('Guardar corrida')}</div>`, 'run');
  dialog.querySelector('[name="distance"]')?.focus();
}

function editActivity(record) {
  if (record?.type !== 'session' || !record.data.endedAt || record.data.deleted) return;
  const { data } = record;
  if (data.kind === 'cardio') return logCardio(data.mode, data.minutes, null, record);
  openDialog('Editar actividad', `${field('Nombre', 'title', data.title, 'maxlength="100" required')}
    ${field('Fecha', 'date', data.date, `type="date" max="${context().today}" required`)}
    ${field('Minutos', 'minutes', data.minutes ?? 1, 'type="number" min="1" max="600" required')}${effortField(data.effort)}
    <div class="dialog-actions">${submitButton()}</div>`, 'edit-gym', `data-id="${record.id}"`);
}

function recoveryDialog() {
  const { today, model } = context();
  const last = model.recovery[today] ?? { sleep: 'skip', food: 'skip', energy: 0, soreness: 0 };
  const regular = (value, enough, below) => option('skip', 'Prefiero omitir', value) + option('usual', enough, value) + option('below', below, value);
  openDialog('Cómo te sientes hoy', `<p class="muted">${tx('Estas respuestas son opcionales. Si registras señales de poca recuperación, Serie puede sugerirte menos trabajo hoy.')}</p>
    <div class="two-fields"><label class="field">${tx('Sueño')}<select name="sleep" aria-label="${tx('Sueño')}">${regular(last.sleep, 'Dormí como siempre', 'Dormí menos de lo habitual')}</select></label>
    <label class="field">${tx('Alimentación')}<select name="food" aria-label="${tx('Alimentación')}">${regular(last.food, 'Comí como siempre', 'Comí menos de lo habitual')}</select></label>
    <label class="field">${tx('Energía')}<select name="energy" aria-label="${tx('Energía')}">${['Sin registrar', 'Muy baja', 'Baja', 'Normal', 'Buena', 'Muy buena'].map((label, index) => option(String(index), label, String(last.energy))).join('')}</select></label>
    <label class="field">${tx('Cansancio muscular')}<select name="soreness" aria-label="${tx('Cansancio muscular')}">${['Sin cansancio marcado', 'Moderado', 'Marcado'].map((label, index) => option(String(index), label, String(last.soreness))).join('')}</select></label></div><div class="dialog-actions">${submitButton('Guardar recuperación')}</div>`, 'recovery');
}

function activitySources(source = 'strava') {
  openDialog('Strava y Garmin', `<p>${tx('Abre un archivo TCX o GPX y revisa la actividad antes de guardarla.')}</p>
    <label class="field">${tx('Origen')}<select name="source" aria-label="${tx('Origen')}">${option('strava', 'Strava', source)}${option('garmin', 'Garmin', source)}</select></label>
    <label class="field">${tx('Archivo de actividad')}<input type="file" name="file" accept=".tcx,.gpx,application/xml,text/xml" required></label>
    <p class="small muted">${tx('Serie guarda el resumen sin el recorrido GPS.')}</p>
    <div class="dialog-actions">${submitButton('Revisar archivo')}</div>`, 'import-activity');
}

function showGarmin(step = 'start', unavailable = false) {
  const next = (label, stage) => button(label, 'garmin-step', { attrs: `data-step="${stage}"` });
  const back = stage => button('Atrás', 'garmin-step', { variant: 'outline', attrs: `data-step="${stage}"` });
  const link = (url, label) => `<a class="btn soft" href="${url}" target="_blank" rel="noopener">${tx(label)}</a>`;
  if (step === 'import') return activitySources('garmin');
  if (step === 'account' && !garminAllowed) {
    const checking = Boolean(user && firebase && !unavailable);
    const message = checking ? 'Comprobando la conexión con Garmin…' : user
      ? 'La conexión directa aún no está habilitada. El campo para la clave aparecerá cuando se active para tu cuenta.'
      : 'Entra con Google para consultar la conexión de Garmin.';
    openDialog('Sincronizar con Garmin', `<h3>${tx('Conexión por cuenta')}</h3><p role="status">${tx(message)}</p>
      <div class="dialog-actions">${back('start')}${button('Empezar con Garmin', 'garmin-step', { variant: 'outline', attrs: 'data-step="activity"' })}${next('Importar TCX o GPX', 'import')}</div>`);
    if (!checking) return;
    const original = dialog.firstElementChild;
    const owner = user.uid;
    const finish = state => {
      if (user?.uid !== owner || !dialog.open || dialog.firstElementChild !== original) return;
      garminAllowed = state.enabled;
      garminHasKey = state.hasKey;
      showGarmin('account', !garminAllowed);
    };
    void firebase.garminEligibility().then(finish, () => finish({ enabled: false, hasKey: false }));
    return;
  }
  const steps = {
    start: `<p>${tx('Puedes importar una actividad con un archivo TCX o GPX de Garmin Connect.')}</p>
      <div class="dialog-actions">${next('Empezar con Garmin', 'activity')}${next('Conexión por cuenta', 'account')}</div>`,
    activity: `<h3>${tx('1. Abre tu actividad en Garmin')}</h3>
      <p>${tx('En Garmin Connect, entra en Actividades, abre Todas las actividades y elige la corrida o actividad que quieres traer.')}</p>
      <div class="dialog-actions">${back('start')}${link('https://connect.garmin.com/', 'Abrir Garmin Connect')}${next('Ya veo mi actividad', 'export')}</div>`,
    export: `<h3>${tx('2. Exporta el archivo')}</h3>
      <p>${tx('Abre el engranaje de esa actividad y selecciona Exportar a TCX. También puedes exportar a GPX.')}</p>
      <div class="dialog-actions">${back('activity')}${next('Ya tengo el archivo', 'import')}</div>`,
    account: `<h3>${tx('Conexión por cuenta')}</h3>
      <p>${tx('Garmin Personal permite consultar tus actividades cuando Serie ejecuta la sincronización. Para activarlo hace falta una clave del titular y un servidor privado.')}</p>
      <ol class="method"><li>${tx('En Garmin Connect Web, abre Clave de API personal.')}</li>
        <li>${tx('Revisa las condiciones, elige el vencimiento y crea la clave. Garmin la muestra una sola vez.')}</li>
        <li>${tx('Guarda la clave desde tu cuenta de Serie. La app solo la envía al servidor para validar la conexión y guardarla.')}</li>
        <li>${tx('Una vez habilitada la conexión, consulta tus actividades y revisa lo que quieres importar.')}</li></ol>
      <div class="dialog-actions">${back('start')}${link('https://connect.garmin.com/app/settings/personalApiToken', 'Abrir Clave de API personal')}${button('Guardar o cambiar clave', 'garmin-key', { variant: garminHasKey ? 'outline' : '' })}${garminHasKey ? button('Consultar Garmin ahora', 'garmin-pull') : ''}</div>`,
  };
  openDialog('Sincronizar con Garmin', steps[step] ?? steps.start);
}

function garminKeyDialog() {
  if (!garminAllowed) return;
  openDialog('Clave personal de Garmin', `<p>${tx('Serie guarda tu clave cifrada, vinculada a tu cuenta de Google, y la usa en el servidor para consultar Garmin.')}</p>
    ${field('Clave de API', 'key', '', 'type="password" required maxlength="1030" autocomplete="off" spellcheck="false"')}
    <div class="dialog-actions">${button('Atrás', 'garmin-step', { variant: 'outline', attrs: 'data-step="account"' })}${submitButton('Validar y guardar clave')}</div>`, 'garmin-key');
}

async function saveGarminKey(form, key) {
  if (!garminAllowed || !user) return;
  const owner = user.uid;
  const submit = form.querySelector('[type="submit"]');
  form.elements.key.value = '';
  submit.disabled = true;
  try {
    await firebase.saveGarminKey(key);
    if (user?.uid !== owner) return;
    garminHasKey = true;
    if (!dialog.open || !form.isConnected) return;
    showGarmin('account');
    notice('Clave de Garmin guardada.');
  } catch (error) {
    if (user?.uid !== owner || !dialog.open || !form.isConnected) return;
    formError(error?.code === 'functions/invalid-argument' ? 'Garmin rechazó la clave. Revisa que esté completa y vigente.' : 'No se pudo guardar la clave de Garmin.');
  } finally { submit.disabled = false; }
}

async function pullGarmin(control) {
  if (!user || !firebase) return notice('Entra con Google para consultar la conexión de Garmin.');
  if (!garminAllowed) return showGarmin('account');
  const owner = user.uid;
  control.disabled = true;
  try {
    const remote = await firebase.garminActivities();
    if (user?.uid !== owner || !dialog.open || !control.isConnected) return;
    const { model, today } = context();
    const candidates = remote.filter(data => data.date <= today && !duplicateActivity(model.sessions, data)
      && !store.records[`import-${data.externalId}`]?.data.deleted);
    if (!candidates.length) return notice('No hay actividades nuevas de Garmin.');
    showGarminResults(candidates, owner);
  } catch (error) {
    if (!control.isConnected) return;
    const code = error?.code?.split('/').at(-1);
    if (code === 'invalid-argument') return notice('Garmin rechazó la clave. Revisa que esté completa y vigente.');
    notice(code === 'permission-denied' || code === 'failed-precondition'
      ? 'La conexión de Garmin aún no está autorizada para esta cuenta.'
      : 'La consulta a Garmin no está disponible. Puedes importar TCX o GPX.');
  } finally { if (control.isConnected) control.disabled = false; }
}

let garminPreview;
function showGarminResults(candidates, owner) {
  garminPreview = { candidates, owner };
  const items = candidates.map(data => `<label class="checkbox"><input type="checkbox" name="activities" value="${safe(data.externalId)}" checked>
    <span>${tx(CARDIO[data.mode])} · ${safe(formatDate(data.date))}${data.distance ? ` · ${data.distance} km` : ''}</span></label>`);
  openDialog('Actividades de Garmin', `<div class="catalog">${items.join('')}</div><div class="dialog-actions">${submitButton('Guardar actividades')}</div>`, 'garmin-results');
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
  openDialog('Preparar para Strava', `<p>${tx('Revisa el texto de tu entrenamiento antes de compartirlo.')}</p>
    <label class="checkbox"><input type="checkbox" id="share-details" data-id="${id}"${detail ? ' checked' : ''}>${tx('Incluir peso y repeticiones')}</label>
    <label class="field">${tx('Resumen para compartir')}<textarea id="share-text" class="share-text" rows="6" aria-label="${tx('Resumen para compartir')}">${safe(message)}</textarea></label>
    <div class="dialog-actions">${button('Copiar resumen', 'copy-share', { variant: 'soft' })}<a class="btn" href="https://www.strava.com/upload/manual" target="_blank" rel="noopener">${tx('Abrir Strava')}${icon('chevron')}</a></div>`);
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
  'usage-settings': usageSettingsDialog,
  'usage-dashboard'({ days }) { return usageDashboardDialog(days === '30' ? 30 : 7); },
  google() { signInDialog('login'); },
  'google-login': signIn,
  'auth-mode'({ mode }) { signInDialog(mode); },
  'install-guide'({ platform }) { installGuide(platform || undefined); },
  'install-hide'() { try { localStorage.setItem(INSTALL_HIDDEN, 'yes'); } catch { /* storage unavailable */ } render(); notice('Puedes encontrarlo después en Mi cuenta → Usar como app.'); },
  async 'install-now'() {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice.catch(() => null);
    installPrompt = null;
    if (choice?.outcome === 'accepted') { dialog.close(); notice('¡Listo! Abre Serie desde su ícono.'); }
  },
  async 'password-reset'() {
    const email = dialog.querySelector('[name="email"]')?.value.trim();
    if (!email) return formError('Escribe tu correo y vuelve a tocar «¿Olvidaste tu contraseña?».');
    try { await firebase.resetPassword(email, currentLocale()); formError(''); notice(t('Si existe una cuenta con {email}, te enviamos un enlace para cambiar la contraseña.', { email })); }
    catch (error) { formError(emailMessage(error)); }
  },
  'verify-check'() { void checkVerification(); },
  async 'verify-resend'() {
    try { await firebase.resendVerification(currentLocale()); notice(t('Te enviamos otro correo a {email}.', { email: unverified?.email ?? '' })); }
    catch (error) { notice(emailMessage(error)); }
  },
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
  invite() { void inviteDialog(); },
  // Fills the set form under the hint with the suggested load and reps.
  'use-overload'({ weight, reps }, control) {
    const form = control.closest('.exercise-body, .quick-item')?.querySelector('.set-form');
    if (!form) return;
    for (const [name, value] of [['weight', weight], ['reps', reps]]) {
      const input = form.querySelector(`[name="${name}"]`);
      if (input && value) { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    control.closest('.overload-hint')?.classList.add('used');
  },
  'invite-style'({ style }, control) {
    const area = dialog.querySelector('#invite-text');
    if (!area || !INVITE_STYLES[style]) return;
    area.value = inviteMessage(style);
    for (const chip of dialog.querySelectorAll('[data-action="invite-style"]')) chip.setAttribute('aria-pressed', String(chip === control));
  },
  async 'invite-copy'() {
    const text = dialog.querySelector('#invite-text')?.value.trim() ?? '';
    const url = dialog.querySelector('#share-url')?.value ?? '';
    try { await navigator.clipboard.writeText(`${text}\n${url}`); notice('Invitación copiada. Pégala en WhatsApp o donde quieras.'); }
    catch { dialog.querySelector('#share-url')?.select(); notice('Copia el enlace seleccionado.'); }
  },
  async 'invite-share'() {
    const text = dialog.querySelector('#invite-text')?.value.trim() ?? '';
    const url = dialog.querySelector('#share-url')?.value;
    try { await navigator.share({ title: t('Únete a Serie'), text, url }); } catch { /* cancelled */ }
  },
  'streak-goal'({ goal }) {
    if (!STREAK_GOALS.includes(Number(goal))) return;
    saveStreak({ goal: Number(goal) });
    notice('Compromiso guardado. ¡A por la racha!');
  },
  'streak-edit'() {
    const { streak } = context();
    openDialog('Ajustar racha', `<fieldset><legend>${tx('Días activos por semana')}</legend><div class="choices">${STREAK_GOALS.map(goal => `<label><input type="radio" name="goal" value="${goal}"${goal === streak.goal ? ' checked' : ''}>${tx('{n} días', { n: goal })}</label>`).join('')}</div></fieldset>
      <p class="small muted">${tx('Los otros días de la semana son descanso y no rompen tu racha.')}</p>
      <label class="checkbox"><input type="checkbox" name="pause"${streak.paused ? ' checked' : ''}>${tx('Pausar la racha por enfermedad, lesión o viaje')}</label>
      <p class="small muted">${tx('Mientras está en pausa, los días sin actividad no la rompen. Desmárcalo al volver.')}</p>
      <div class="dialog-actions">${submitButton()}</div>`, 'streak');
  },
  'community-tab'({ tab }) {
    if (!['rutinas', 'siguiendo', 'personas'].includes(tab)) return;
    community.tab = tab;
    if (route() !== 'comunidad') { location.hash = 'comunidad'; return; }
    if (!community.loadedAt) void loadCommunity(true);
    else void communityTask(loadCommunityTab);
  },
  'community-tag'({ tag }) { community.tag = tag; render(); },
  'community-search-submit'(_, control) { control.closest('form')?.requestSubmit(); },
  'profile-public'() { if (user) publicProfileDialog(); else notice('Entra con Google para usar la Comunidad.'); },
  async follow({ uid: target, on, private: locked }) {
    try {
      if (on === 'true' && locked === 'true') {
        if (!(await ensureProfile(''))) return;
        await firebase.requestFollow(target, community.profile.name);
        community.requested.add(target);
        render();
        notice('Solicitud enviada. Podrás ver sus entrenamientos cuando la acepte.');
        return;
      }
      await firebase.setFollow(target, on === 'true');
      if (on === 'true') community.following.add(target); else community.following.delete(target);
      render();
      notice(on === 'true' ? 'Ahora sigues a esta persona.' : 'Dejaste de seguir a esta persona.');
    } catch (error) { notice(communityError(error)); }
  },
  async 'follow-cancel'({ uid: target }) {
    try { await firebase.cancelRequest(target); community.requested.delete(target); render(); notice('Solicitud cancelada.'); }
    catch (error) { notice(communityError(error)); }
  },
  async 'request-answer'({ uid: requester, accept }) {
    try {
      await firebase.answerRequest(requester, accept === 'true');
      community.requests = community.requests.filter(item => item.uid !== requester);
      if (accept === 'true') community.followers += 1;
      render();
      notice(accept === 'true' ? 'Solicitud aceptada. Verá lo que publiques desde ahora.' : 'Solicitud rechazada.');
    } catch (error) { notice(communityError(error)); }
  },
  'comment-submit'(_, control) { control.closest('form')?.requestSubmit(); },
  async 'comment-delete'({ id }) {
    try {
      await firebase.deleteComment(id);
      postView.comments = postView.comments.filter(item => item.id !== id);
      render();
    } catch (error) { notice(communityError(error)); }
  },
  async block({ uid: target }) {
    try {
      await firebase.setBlock(target, true);
      if (community.following.has(target)) await firebase.setFollow(target, false);
      community.following.delete(target);
      community.blocked.add(target);
      render();
      notice('Bloqueaste a esta persona. No verás su contenido.');
    } catch (error) { notice(communityError(error)); }
  },
  report({ kind, target }) {
    openDialog('Denunciar', `<label class="field">${tx('Motivo')}<select name="reason">${['Contenido inapropiado', 'Spam o publicidad', 'Información peligrosa para la salud', 'Otro'].map(reason => option(reason, reason, '')).join('')}</select></label>
      <label class="field">${tx('Detalles (opcional)')}<textarea name="detail" maxlength="200" rows="2"></textarea></label>
      <div class="dialog-actions">${submitButton('Enviar denuncia')}</div>`, 'report', `data-kind="${safe(kind)}" data-target="${safe(target)}"`);
  },
  async fuerza({ id }) {
    // The same post can be on the feed and on its own page; both copies are updated.
    // Tapping again takes it back, like any social network. One request per post at a time.
    const copies = [community.posts.find(item => item.id === id), postView.post?.id === id ? postView.post : null].filter(Boolean);
    if (!copies.length || cheering.has(id)) return;
    const giving = !community.given.has(id);
    const step = giving ? 1 : -1;
    const apply = sign => {
      if (giving === (sign > 0)) community.given.add(id); else community.given.delete(id);
      for (const post of copies) post.fuerza = Math.max(0, (post.fuerza ?? 0) + step * sign);
    };
    cheering.add(id);
    apply(1);
    if (giving) buzz(30);
    render();
    try { await (giving ? firebase.giveFuerza(id) : firebase.removeFuerza(id)); }
    catch (error) { apply(-1); render(); notice(communityError(error)); }
    finally { cheering.delete(id); }
  },
  'post-delete'({ id }) {
    openDialog('Eliminar publicación', `<p class="muted">${tx('La publicación dejará de verse en Comunidad. Tu entrenamiento sigue en tu historial.')}</p>
      <div class="dialog-actions">${button('Eliminar publicación', 'post-delete-confirm', { variant: 'danger', attrs: `data-id="${safe(id)}"` })}</div>`);
  },
  async 'post-delete-confirm'({ id }) {
    try {
      await firebase.deletePost(id);
      community.posts = community.posts.filter(post => post.id !== id);
      dialog.close();
      if (route() === 'post') { postView = { id: '', loading: false, post: null, comments: [] }; location.hash = 'comunidad'; } else render();
      notice('Publicación eliminada.');
    }
    catch (error) { notice(communityError(error)); }
  },
  'routine-publish'({ id }) { if (dialog.open) dialog.close(); void publishDialog(id); },
  async 'post-publish'({ id }) { if (await ensureProfile(`post:${id}`)) sharePostDialog(id); },
  async 'shared-save'({ id }) {
    const item = sharedView.routine;
    if (!item || item.id !== id || !user) return;
    const { model } = context();
    const taken = new Set(model.routines.map(routine => routine.data.title.toLowerCase()));
    let title = item.title.slice(0, 95);
    for (let copy = 2; taken.has(title.toLowerCase()); copy += 1) title = `${item.title.slice(0, 90)} (${copy})`;
    const entries = item.entries.filter(entry => EXERCISES[entry.exerciseId]).map(entry => entryFor(entry.exerciseId, model.profile, {
      sets: entry.sets, min: entry.min, max: entry.max, step: EXERCISES[entry.exerciseId].step, ...(entry.note ? { note: entry.note } : {}),
    }));
    store.save([{ id: uid(), type: 'routine', data: { title, entries, basedOn: { id: item.id, owner: item.ownerName.slice(0, 40) } } }]);
    if (item.owner !== user.uid) {
      try { await firebase.countRoutineSave(id); item.saves = (item.saves ?? 0) + 1; } catch { /* the routine is saved locally either way */ }
    }
    render();
    notice('Rutina guardada en Mis rutinas.');
  },
  async 'share-link'({ id }) {
    const url = shareUrl(id);
    try { await navigator.clipboard.writeText(url); notice('Enlace copiado.'); }
    catch { const input = document.querySelector('#share-url'); input?.select(); notice(input ? 'Copia el enlace seleccionado.' : url); }
  },
  async 'share-native'({ id }) { try { await navigator.share({ title: 'Serie', text: t('Mira esta rutina en Serie'), url: shareUrl(id) }); } catch { /* cancelled */ } },
  unpublish({ id }) {
    openDialog('Dejar de publicar', `<p class="muted">${tx('La rutina dejará de verse en Comunidad y el enlace dejará de funcionar. Quienes ya la guardaron la conservan.')}</p>
      <div class="dialog-actions">${button('Dejar de publicar', 'unpublish-confirm', { variant: 'danger', attrs: `data-id="${safe(id)}"` })}</div>`);
  },
  async 'unpublish-confirm'({ id }) {
    try {
      await firebase.unpublishRoutine(id);
      const local = Object.values(store.records).find(record => record.type === 'routine' && record.data.shared === id);
      if (local) { const { shared, ...data } = local.data; store.save([{ id: local.id, type: 'routine', data }]); }
      dialog.close();
      community.loadedAt = 0;
      sharedView = { id: '', loading: false, routine: null };
      location.hash = 'comunidad';
      notice('La rutina ya no está publicada.');
    } catch (error) { notice(communityError(error)); }
  },
  preferences,
  intro() { intro(dialog.open ? 1 : 0); },
  'ob-back'() { introGo(-1); },
  profile: profileDialog,
  measure({ id }) { measurementDialog(id); },
  'quick-search'() { openDialog('Buscar ejercicio', exerciseChoices([], 'quick')); },
  'catalog-jump'({ group }, control) {
    const list = control.closest('#dialog, form, body').querySelector('.catalog');
    const target = list?.querySelector(`.catalog-group[data-group="${group}"]`);
    if (!list || !target) return;
    list.scrollTo({ top: target.offsetTop, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    for (const chip of control.parentElement.children) chip.setAttribute('aria-pressed', String(chip === control));
  },
  'quick-pick'({ id }) {
    if (!Object.hasOwn(EXERCISES, id)) return;
    const pickingInDialog = dialog.open;
    quickId = !pickingInDialog && quickId === id ? '' : id;
    quickDraft = {};
    if (pickingInDialog) dialog.close();
    render();
    if (quickId) main.querySelector('.quick-form button[type="submit"]')?.focus({ preventScroll: true });
    else main.querySelector(`[data-action="quick-pick"][data-id="${id}"]`)?.focus();
  },
  recovery: recoveryDialog,
  sources() { activitySources(); },
  garmin() { showGarmin(); },
  'garmin-step'({ step }) { showGarmin(step); },
  'garmin-pull'(_, control) { return pullGarmin(control); },
  'garmin-key': garminKeyDialog,
  run: logRun,
  'run-goal': editRunGoal,
  frequent: editFrequent,
  'frequent-auto'() { saveSetup(context().model.profile, { frequent: null }); dialog.close(); },
  'progress-period'({ period }) {
    if (!['week', 'month'].includes(period)) return;
    progressPeriod = progressPeriod === period ? '' : period;
    render();
    if (progressPeriod) document.querySelector('#period-detail')?.focus();
    else document.querySelector(`[data-period="${period}"]`)?.focus();
  },
  'close-period'() { actions['progress-period']({ period: progressPeriod }); },
  'routine-week'({ step }) {
    const current = monday(dateKey());
    const next = addDays(routineWeek || current, Number(step) * 7);
    routineWeek = next < current ? next : '';
    render();
    const direction = routineWeek ? step : '-1';
    main.querySelector(`[data-action="routine-week"][data-step="${direction}"]`)?.focus({ preventScroll: true });
  },
  'exercise-trend'({ id }) {
    const { model } = context();
    const trend = exerciseTrends(model).find(item => item.id === id);
    if (trend) openDialog(EXERCISES[id].name, exerciseTrend(trend, model));
  },
  'calendar-month'({ step }) {
    calendarOffset = Math.min(0, calendarOffset + Number(step));
    calendarDate = '';
    render();
    main.querySelector(`[data-action="calendar-month"][data-step="${calendarOffset === 0 ? '-1' : step}"]`)?.focus({ preventScroll: true });
  },
  'calendar-day'({ date }) {
    calendarDate = calendarDate === date ? '' : date;
    render();
    main.querySelector(`[data-action="calendar-day"][data-date="${date}"]`)?.focus({ preventScroll: true });
  },
  'exercise-alternatives'({ id, entry, quick, pick }) {
    if (!Object.hasOwn(EXERCISES, id)) return;
    const { model } = context();
    openDialog(t('Alternativas a {name}', { name: t(EXERCISES[id].name) }), alternativesPanel(model, id, pick, `data-entry="${safe(entry ?? '')}" data-quick="${safe(quick ?? 'false')}"`), '', '', true);
  },
  // Swap in the alternative: an exercise without sets is replaced; one with sets keeps them and the
  // alternative is added right after it, with the same target.
  'alternative-use'({ id, entry, quick }) {
    if (!Object.hasOwn(EXERCISES, id)) return;
    dialog.close();
    if (quick === 'true') { quickId = id; quickDraft = {}; render(); return; }
    const { model, session } = context();
    const current = session?.data.entries.find(item => item.id === entry);
    if (!current) return;
    const target = { ...current.target, step: EXERCISES[id].step };
    const hasSets = sessionSets(model, session.id).some(set => set.data.entryId === entry);
    const entries = hasSets
      ? session.data.entries.flatMap(item => item.id === entry ? [item, entryFor(id, model.profile, target)] : [item])
      : session.data.entries.map(item => item.id === entry ? { ...item, exerciseId: id, target } : item);
    const next = hasSets ? entries[entries.findIndex(item => item.id === entry) + 1] : current;
    drafts.delete(entry);
    expandedEntry = next.id;
    saveSession(session, { entries });
    notice(t('Cambiado por {name}.', { name: t(EXERCISES[id].name) }));
  },
  'exercise-guide'({ id }) {
    if (Object.hasOwn(EXERCISES, id)) openDialog(EXERCISES[id].name, techniquePanel(EXERCISES[id]));
  },
  'exercise-history'(selection) {
    const { exercise, current, date } = selection;
    if (!Object.hasOwn(EXERCISES, exercise)) return;
    const { model } = context();
    const history = date ? previousExerciseSessions(model, exercise, store.records[current], date) : exerciseHistory(model, exercise);
    const wasOpen = dialog.open;
    openDialog(EXERCISES[exercise].name, exerciseHistoryPanel(history, model, selection));
    if (wasOpen) dialog.querySelector('[aria-pressed="true"], summary')?.focus();
  },
  'exercise-history-session'(selection) {
    const { model } = context();
    const session = model.sessions.find(item => item.id === selection.id && item.data.kind === 'gym');
    if (session) {
      openDialog(routineLabel(session.data.title), pastWorkoutPanel(session, model, selection), '', '', true);
      dialog.querySelector('#dialog-title').tabIndex = -1;
      dialog.querySelector('#dialog-title').focus();
    }
  },
  'use-history-weight'({ entry, weight, quick }) {
    const form = main.querySelector(`[data-form="${quick === 'true' ? 'quick-set' : 'set'}"][data-entry="${CSS.escape(entry)}"]`);
    const input = form?.elements.namedItem('weight');
    if (!input) return;
    input.value = weight;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus({ preventScroll: true });
  },
  'activity-edit'({ id }) { editActivity(store.records[id]); },
  'remove-record'({ id }) { confirmRemove(store.records[id]); },
  'session-cancel'() {
    const { session, model } = context();
    if (!session) return;
    const done = sessionSets(model, session.id).filter(set => !set.data.warmup).length;
    openDialog('Cancelar sesión', `<p><strong>${safe(routineLabel(session.data.title))}</strong></p>
      <p class="muted">${done ? tx('La sesión irá a Eliminados con sus series registradas ({n}) y no contará en tu progreso. Puedes restaurarla desde Historial → Eliminados.', { n: done }) : tx('La sesión no tiene series registradas. Irá a Eliminados y no contará en tu progreso.')}</p>
      <div class="dialog-actions">${button('Seguir entrenando', 'dialog-close', { variant: 'outline' })}<button class="btn danger" type="submit">${icon('close')}${tx('Sí, cancelar sesión')}</button></div>`, 'cancel-session');
  },
  trash: showTrash,
  'restore-record'({ id }) {
    const record = store.records[id];
    if (!record?.data.deleted || !['routine', 'session'].includes(record.type)) return;
    store.save([{ id, type: record.type, data: { ...record.data, deleted: false } }]);
    showTrash();
    notice('Registro restaurado.');
  },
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
    const selected = control.getAttribute('aria-pressed') !== 'true';
    const figure = control.closest('figure');
    const figures = figure.parentElement;
    const { view } = figure.dataset;
    const bounds = figure.getBoundingClientRect();
    const top = Math.round((control.getBoundingClientRect().top - bounds.top) / bounds.height * 100);
    if (figures.closest('.map-panel')) {
      map.selected = selected ? muscle : '';
      map.selection = selected ? { view, top } : undefined;
      render();
      main.querySelector(`.map-panel [data-view="${view}"] [data-muscle="${muscle}"]`)?.focus({ preventScroll: true });
      return;
    }
    const previous = figures.querySelector('[aria-pressed="true"]');
    previous?.classList.remove('selected');
    previous?.setAttribute('aria-pressed', 'false');
    const activeLabel = figures.querySelector('.muscle-label:not([hidden])');
    if (activeLabel) activeLabel.hidden = true;
    if (!selected) return;
    control.classList.add('selected');
    control.setAttribute('aria-pressed', 'true');
    const label = figure.querySelector('.muscle-label');
    label.style.setProperty('--muscle-label-top', `${top}%`);
    label.textContent = control.getAttribute('aria-label');
    label.hidden = false;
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
  'entry-remove'({ id }) {
    const { model, session } = context();
    if (!session?.data.entries.some(entry => entry.id === id) || sessionSets(model, session.id).some(set => set.data.entryId === id)) return;
    drafts.delete(id);
    saveSession(session, { entries: session.data.entries.filter(entry => entry.id !== id) });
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
  'routine-view'({ id }) {
    const { model } = context();
    const item = model.routines.find(record => record.id === id);
    if (item) openDialog(routineLabel(item.data.title), routinePreview(item, model), '', '', true);
  },
  'routine-edit'({ id }) { const item = store.records[id]; if (item && !item.data.deleted) editRoutine(item); },
  'routine-save'({ id }) { const session = store.records[id]; if (session) editRoutine(null, session); },
  'routine-start'({ id }) {
    const item = store.records[id];
    if (item?.type !== 'routine' || item.data.deleted) return;
    if (dialog.open) dialog.close();
    start(item.data.title, item.data.entries);
  },
  'repeat-session'({ id }) { const item = store.records[id]; if (item) start(item.data.title, item.data.entries); },
  'timer-toggle'() {
    const { session } = context();
    if (!session) return;
    const paused = togglePause(session.id);
    if (paused) stopRest();
    render();
    notice(paused ? 'Cronómetro en pausa.' : 'Cronómetro reanudado.');
  },
  'rest-add'() { addRest(30); tickTimer(); scheduleRestCheck(); },
  async 'rest-notify'(_, control) {
    unlockSound();
    const result = await Notification.requestPermission().catch(() => 'denied');
    control.remove();
    notice(result === 'granted' ? 'Te avisaremos al terminar el descanso, aunque salgas de la app.' : 'Sin permiso de notificaciones: te avisaremos con sonido y vibración.');
  },
  'rest-skip'() { stopRest(); tickTimer(); },
  'quick-all'() { quickAll = !quickAll; render(); },
  step({ delta }, control) {
    const input = control.closest('.stepper')?.querySelector('input');
    if (!input) return;
    const next = Math.round(((Number(input.value) || 0) + Number(delta)) * 100) / 100;
    input.value = String(Math.max(Number(input.min) || 0, next));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  },
  finish() {
    const { session, model } = context();
    if (!session) return;
    const lastAt = sessionSets(model, session.id).reduce((latest, set) => Math.max(latest, set.data.at || 0), 0);
    const minutes = finishMinutes(session, lastAt);
    openDialog('Finalizar entrenamiento', `<div class="two-fields">${field('Minutos', 'minutes', minutes, 'type="number" min="1" max="600" required')}${effortField()}</div><p class="small muted">${tx('Puedes agregar el esfuerzo general para que Serie considere el desgaste de esta sesión al armar el plan.')}</p><div class="dialog-actions">${submitButton('Finalizar sesión')}</div>`, 'finish');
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
  const entries = sessionSets(model, session.id).filter(item => item.data.entryId === entry.id);
  if (entries.filter(item => !item.data.warmup).length + 1 !== Number(form.dataset.position)) return;
  const last = entries.at(-1)?.data;
  if (actual.warmup && last?.warmup && Date.now() - last.at < 550 && last.weight === actual.weight && last.reps === actual.reps) return;
  drafts.delete(entry.id);
  store.save([{ id: uid(), type: 'set', data: { ...actual, sessionId: session.id, entryId: entry.id, exerciseId: entry.exerciseId, rir: null, at: Date.now() } }]);
  map.mode = 'worked';
  map.range = 'today';
  buzz(40);
  // When the planned sets of this exercise are done, open the next exercise that still has sets left.
  const done = entries.filter(item => !item.data.warmup).length + (actual.warmup ? 0 : 1);
  if (!actual.warmup && entry.target?.sets && done >= entry.target.sets) {
    const counts = sessionSets(readModel(store.records), session.id).filter(item => !item.data.warmup);
    const position = session.data.entries.indexOf(entry);
    const pending = [...session.data.entries.slice(position + 1), ...session.data.entries.slice(0, position)]
      .find(item => counts.filter(set => set.data.entryId === item.id).length < (item.target?.sets ?? 1));
    if (pending) expandedEntry = pending.id;
  }
  const finishedAll = expandedEntry === entry.id && done >= (entry.target?.sets ?? Infinity);
  if (!actual.warmup && !finishedAll) { startRest(session.id); unlockSound(); scheduleRestCheck(); }
  render();
  if (expandedEntry !== entry.id) document.querySelector(`[data-action="entry-toggle"][data-id="${expandedEntry}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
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
  const work = sessionSets(model, sessionId).filter(record => record.data.exerciseId === exerciseId && !record.data.warmup);
  if (work.length + 1 !== Number(form.dataset.position)) return;
  const changed = shown ? [] : [{ id: sessionId, type: 'session', data: { ...day, entries: [...day.entries, entry] } }];
  changed.push({ id: uid(), type: 'set', data: { ...actual, sessionId, entryId: entry.id, exerciseId, rir: null, at } });
  quickDraft = {};
  drafts.delete(entry.id);
  store.save(changed);
  map.mode = 'worked';
  map.range = 'today';
  buzz(40);
  render();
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
  if (formType === 'preferences') return savePreferences(values, view);
  if (formType === 'profile') {
    saveSetup(model.profile, readSetup(values, model.profile.setup));
    render();
  }
  if (formType === 'frequent') {
    saveSetup(model.profile, { frequent: [...new Set(values.getAll('exercises'))].filter(id => Object.hasOwn(EXERCISES, id)) });
  }
  if (formType === 'run-goal') {
    saveSetup(model.profile, { runGoal: Number(values.get('run-goal')) });
  }
  if (formType === 'remove' && record && ['session', 'routine'].includes(record.type) && !record.data.deleted) {
    if (record.type === 'session' && !record.data.endedAt) return 'Finaliza la sesión antes de eliminarla.';
    store.save([{ id: record.id, type: record.type, data: { ...record.data, deleted: true } }]);
    openHistory.delete(record.id);
  }
  if (formType === 'measurement') {
    const date = values.get('date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return 'Revisa la fecha.';
    const id = `measure-${date}`;
    const data = { ...(record ? {} : store.records[id]?.data), date };
    const keys = Object.keys(MEASUREMENTS);
    if (!record && keys.every(key => values.get(key) === '')) return 'Ingresa al menos una medida.';
    for (const [key, [label, min, max]] of Object.entries(MEASUREMENTS)) {
      const value = values.get(key);
      if (value !== '' && value != null && !(Number(value) >= min && Number(value) <= max)) return t('{label}: ingresa un valor entre {min} y {max}.', { label: t(label), min, max });
    }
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
    const streakGoal = Number(values.get('streak'));
    const changes = [{ id: 'profile', type: 'profile', data: { ...model.profile, goal: Object.hasOwn(GOALS, values.get('goal')) ? values.get('goal') : model.profile.goal, days, cardio,
      onboarding: { runs, runKm: Number(values.get('run-km')) || null, sports },
      setup: readSetup(values, model.profile.setup, true),
      ...(STREAK_GOALS.includes(streakGoal) ? { streak: { goal: streakGoal, pauses: model.profile.streak?.pauses ?? [] } } : {}),
    } }];
    introStep = 0;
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
  if (formType === 'streak') {
    const goal = Number(values.get('goal'));
    if (!STREAK_GOALS.includes(goal)) return 'Elige de 3 a 7 días.';
    const pauses = [...(model.profile.streak?.pauses ?? [])];
    const open = pauses.findIndex(pause => !pause.to);
    if (values.has('pause') && open < 0) pauses.push({ from: today, to: null });
    if (!values.has('pause') && open >= 0) {
      const to = addDays(today, -1);
      if (pauses[open].from > to) pauses.splice(open, 1);
      else pauses[open] = { ...pauses[open], to };
    }
    saveStreak({ goal, pauses });
  }
  if (formType === 'cancel-session' && session) {
    // A cancelled session is closed and sent to Eliminados, so it can still be restored with its sets.
    saveSession(session, { endedAt: Date.now(), minutes: null, effort: null, deleted: true });
    clearTimer(session.id);
    expandedEntry = '';
    drafts.clear();
    go('hoy');
  }
  if (formType === 'finish' && session) {
    saveSession(session, { endedAt: Date.now(), minutes: Number(values.get('minutes')), effort: Number(values.get('effort')) || null });
    clearTimer(session.id);
    pendingSummary = session.id;
    expandedEntry = '';
    drafts.clear();
    openHistory.add(session.id);
    map.mode = 'worked';
    map.range = 'today';
    go('historial');
  }
  if (formType === 'edit-gym' && record?.type === 'session' && record.data.kind === 'gym' && record.data.endedAt && !record.data.deleted) {
    const title = values.get('title').trim();
    if (!title) return 'Escribe un nombre.';
    saveSession(record, { title, date: values.get('date'), minutes: Number(values.get('minutes')), effort: Number(values.get('effort')) || null });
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
  if (formType === 'cardio' || formType === 'run') {
    if (form.dataset.id && (record?.type !== 'session' || record.data.kind !== 'cardio' || record.data.deleted)) {
      return 'Esta actividad ya no está disponible.';
    }
    const mode = formType === 'run' ? 'run' : values.get('mode');
    const date = values.get('date');
    const elapsed = Number(values.get('minutes')) * 60 + Number(values.get('seconds'));
    if (elapsed < 1 || elapsed > 36000) return 'Ingresa una duración de entre 1 segundo y 600 minutos.';
    if (!Object.hasOwn(CARDIO, mode)) return 'Elige una actividad de la lista.';
    const km = Number(values.get('distance')) || 0;
    const limit = cardioLimit(mode);
    if (km > limit.km) return t('La distancia máxima para esta actividad es {km} km.', { km: limit.km });
    if (km > 0 && limit.pace && elapsed / 60 / km < limit.pace) return 'Revisa la distancia y el tiempo: ese ritmo no es posible.';
    const heartRate = values.get('heartRate') ? Math.round(Number(values.get('heartRate'))) : null;
    if (heartRate !== null && !(heartRate >= 30 && heartRate <= 230)) return 'El pulso promedio debe estar entre 30 y 230 BPM.';
    const preserveStart = record?.data.date === date ? record.data.startedAt : 0;
    const startedAt = Number(form.dataset.started) || preserveStart || (date === today ? Date.now() : new Date(`${date}T12:00:00`).getTime());
    const data = {
      ...record?.data,
      date, title: CARDIO[mode], kind: 'cardio', mode, startedAt, endedAt: startedAt,
      minutes: elapsed / 60, inGym: values.has('inGym'), entries: [],
      distance: Number(values.get('distance')) || null, effort: Number(values.get('effort')) || null, heartRate,
      ...(form.dataset.source ? { source: form.dataset.source, externalId: form.dataset.externalId } : {}),
    };
    if (data.source && duplicateActivity(model.sessions.filter(item => item.id !== record?.id), data)) return 'Esta actividad ya está en tu historial.';
    const id = record?.id ?? (data.externalId ? `import-${data.externalId}` : uid());
    if (!record && store.records[id]?.data.deleted) return 'Esta actividad está en Eliminados. Puedes restaurarla desde el historial.';
    store.save([{ id, type: 'session', data }]);
  }
  if (formType === 'garmin-results') {
    if (!user || garminPreview?.owner !== user.uid) return 'Vuelve a consultar Garmin con esta cuenta.';
    const selected = new Set(values.getAll('activities'));
    if (!selected.size) return 'Selecciona al menos una actividad.';
    const updates = [];
    for (const data of garminPreview.candidates) {
      const id = `import-${data.externalId}`;
      if (!selected.has(data.externalId) || store.records[id] || duplicateActivity([...model.sessions, ...updates], data)) continue;
      updates.push({ id, type: 'session', data: { ...data, kind: 'cardio', title: CARDIO[data.mode], endedAt: data.startedAt, entries: [], inGym: false, effort: null } });
    }
    if (updates.length) store.save(updates);
    garminPreview = undefined;
    go('historial');
  }
}

document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control || control.disabled) return;
  const action = actions[control.dataset.action];
  if (action) void action(control.dataset, control);
});

// In a comment box, Enter sends and Shift+Enter adds a line (not while an IME is composing).
document.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing || !event.target.matches?.('form[data-form="comment"] textarea')) return;
  event.preventDefault();
  if (event.target.value.trim()) event.target.form.requestSubmit();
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
  if (form.dataset.form === 'import-routines') { void saveImportedRoutines(form, values); return; }
  if (form.dataset.form === 'import-activity') { void importActivity(form, values); return; }
  if (form.dataset.form === 'usage-settings') { void saveUsageSettings(form, values.has('consent')); return; }
  if (form.dataset.form === 'garmin-key') { void saveGarminKey(form, values.get('key')); return; }
  if (form.dataset.form === 'intro' && introStep < INTRO_STEPS - 1) { introGo(1); return; }
  if (form.dataset.form === 'intro') {
    // Final check of every step: jump back to the first one with a problem.
    const broken = Array.from({ length: INTRO_STEPS }, (_, step) => step).find(step => !validIntroStep(form, step) && (introGo(step - introStep), true));
    if (broken !== undefined) { validIntroStep(form, broken); return; }
  }
  if (form.dataset.form === 'email-auth') { void submitEmailAuth(form, values); return; }
  if (form.dataset.form === 'public-profile') { void savePublicProfile(form, values); return; }
  if (form.dataset.form === 'publish-routine') { void publishRoutineForm(form, values); return; }
  if (form.dataset.form === 'report') { void sendReport(form, values); return; }
  if (form.dataset.form === 'share-post') { void publishPost(form.dataset.id, values); return; }
  if (form.dataset.form === 'comment') { void sendComment(form, values); return; }
  if (form.dataset.form === 'community-search') { community.search = String(values.get('q') ?? ''); void communityTask(loadCommunityTab); return; }
  const error = submitDialog(form, values, context());
  if (error) return formError(error);
  dialog.close();
  if (pendingSummary) {
    const finished = readModel(store.records).sessions.find(record => record.id === pendingSummary);
    pendingSummary = '';
    buzz([60, 60, 60]);
    if (finished) return openDialog('Sesión terminada', sessionSummary(readModel(store.records), finished));
  }
  notice(['cardio', 'run'].includes(form.dataset.form) ? 'Actividad registrada.' : form.dataset.form === 'cancel-session' ? 'Sesión cancelada.' : form.dataset.form === 'intro' ? '¡Listo! Tu plan ya está personalizado.' : 'Cambios guardados.');
});

document.addEventListener('change', event => {
  if (event.target.name === 'theme' && event.target.closest('#dialog')) { applyTheme(event.target.value); return; }
  // The distance limit follows the activity chosen in the cardio form.
  if (event.target.name === 'mode' && event.target.closest('#dialog')) {
    const distance = event.target.form?.querySelector('[name="distance"]');
    if (distance) distance.max = String(cardioLimit(event.target.value).km);
  }
  if (event.target.name === 'locale' && event.target.closest('#dialog')) {
    const previous = new FormData(event.target.form);
    const selected = previous.get('locale');
    setLanguage(selected);
    if (event.target.form.dataset.form === 'intro') intro();
    else profileDialog();
    for (const field of dialog.querySelectorAll('input, select')) {
      if (field.type === 'checkbox' || field.type === 'radio') field.checked = previous.getAll(field.name).includes(field.value);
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
  if (event.target.id === 'progress-exercise') {
    progressExercise = event.target.value;
    render();
    document.getElementById('progress-exercise')?.focus({ preventScroll: true });
  }
});

function searchable(text) { return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase(); }

document.addEventListener('input', event => {
  if (event.target.id === 'exercise-search') {
    const needle = searchable(event.target.value.trim());
    for (const control of dialog.querySelectorAll('[data-search]')) control.hidden = !searchable(control.dataset.search).includes(needle);
    // Groups with no match disappear, and so do the shortcuts to them.
    const groups = [...dialog.querySelectorAll('.catalog-group')];
    for (const group of groups) group.hidden = !group.querySelector('[data-search]:not([hidden])');
    for (const chip of dialog.querySelectorAll('[data-action="catalog-jump"]')) chip.hidden = dialog.querySelector(`.catalog-group[data-group="${chip.dataset.group}"]`)?.hidden ?? true;
    const empty = dialog.querySelector('.catalog-empty');
    if (empty) empty.hidden = groups.some(group => !group.hidden);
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

window.addEventListener('hashchange', () => { tickUsage(); render(); routeLoaders(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
window.addEventListener('online', () => store.retry());
window.addEventListener('offline', renderChrome);
window.addEventListener('focus', tickUsage);
window.addEventListener('blur', tickUsage);
document.addEventListener('visibilitychange', tickUsage);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { void keepAwake(Boolean(timerSession) && route() === 'sesion'); tickTimer(); void checkVerification(true); }
});
setInterval(tickTimer, 1000);
for (const event of ['pointerdown', 'keydown', 'wheel']) {
  document.addEventListener(event, input => {
    if (!input.isTrusted || !accountFeatures?.consent) return;
    tickUsage();
    usage.interact(performance.now());
  }, { passive: true });
}
setInterval(tickUsage, 5000);
setInterval(() => void flushUsage(), 60000);

async function initializeAuth() {
  try {
    firebase = await import('./firebase.mjs');
    void loadInvite().catch(() => {});
    firebase.observeUser(applyUser, error => { authPhase = 'unavailable'; renderChrome(); notice(authMessage(error)); });
  } catch {
    authPhase = 'unavailable';
    renderChrome();
    introduceIfNeeded();
  }
}

// Google accounts are verified by Google; email accounts wait until the address is confirmed.
function applyUser(current) {
  authPhase = 'ready';
  const pending = current && !current.emailVerified && !current.providerData.some(item => item.providerId === 'google.com');
  unverified = pending ? current : null;
  current = pending ? null : current;
  {
      if (current?.uid === user?.uid) { render(); introduceIfNeeded(); routeLoaders(); return; }
      store.close();
      user = current;
      accountFeatures = undefined;
      garminAllowed = false;
      garminHasKey = false;
      featuresRevision += 1;
      usage.reset(performance.now());
      if (dialog.querySelector('.usage-dashboard, .exercise-history-list, .past-workout, [data-form="import-routines"], [data-form="garmin-key"], [data-form="usage-settings"]')) dialog.close();
      profileCheck = null;
      if (user) {
        void readAccountFeatures().catch(() => {});
        void firebase.registerUsageAccount(user.uid).catch(() => {});
        void ensureCommunityProfile();
      }
      store = createStore({ userId: user?.uid, transport: user ? firebase.recordsFor(user.uid) : undefined, change: storeChanged });
      expandedEntry = '';
      quickId = '';
      quickDraft = {};
      progressPeriod = '';
      progressExercise = '';
      routineWeek = '';
      calendarOffset = 0;
      calendarDate = '';
      garminPreview = undefined;
      drafts.clear();
      openHistory.clear();
      community = freshCommunity();
      sharedView = { id: '', loading: false, routine: null };
      render();
      store.start();
      routeLoaders();
      if (user) setTimeout(() => { void checkMilestones(); void syncFriends(); }, 5000);
      if (!user) introduceIfNeeded();
  }
}

render();
void initializeAuth();
// Installed apps (iPhone home screen, Android) stay in memory: look for a new version each time
// the app comes back to the screen, and reload once when it takes over, unless the user is typing.
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  const reloadWhenIdle = () => {
    if (reloading) return;
    if (dialog.open || document.activeElement?.matches('input, textarea, select')) { setTimeout(reloadWhenIdle, 5000); return; }
    reloading = true;
    location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) reloadWhenIdle(); });
  void navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(registration => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void registration.update().catch(() => {}); });
  }).catch(() => {});
}
