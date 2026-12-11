import { EXERCISES, MUSCLES } from './catalog.mjs';
import { currentLocale, t } from './i18n.mjs';
import { formatDate } from './model.mjs';
import { button, icon, routineMap, safe, tx } from './views.mjs';
import { routineLabel } from './routine-names.mjs';

// Categories a published routine can carry (up to four). "serie" marks official Serie routines.
export const ROUTINE_TAGS = {
  fuerza: 'Fuerza', musculo: 'Ganar músculo', peso: 'Bajar de peso', running: 'Running', natacion: 'Natación',
  ciclismo: 'Ciclismo', tenis: 'Tenis', voley: 'Vóley', futbol: 'Fútbol', basquet: 'Básquet', movilidad: 'Movilidad',
  principiantes: 'Principiantes', casa: 'En casa',
};

export const shareUrl = id => `${location.origin}${location.pathname}#rutina/${id}`;

const number = value => new Intl.NumberFormat(currentLocale()).format(value);
const tagChips = tags => tags?.length ? `<div class="tag-row">${tags.filter(tag => ROUTINE_TAGS[tag]).map(tag => `<span class="tag">${tx(ROUTINE_TAGS[tag])}</span>`).join('')}</div>` : '';
// Official routines are signed by Serie and shown in each person's language.
const author = item => item.official ? `<span class="badge-official">${icon('check')}${tx('Serie oficial')}</span>` : tx('Por {name}', { name: item.ownerName });
const title = item => safe(item.official ? routineLabel(item.title) : item.title);
const description = item => safe(item.official ? t(item.description) : item.description);
const target = entry => `${entry.sets} × ${entry.min === entry.max ? entry.min : `${entry.min}–${entry.max}`}${EXERCISES[entry.exerciseId]?.timed ? ` ${t('s')}` : ''}`;

function signInPanel(message) {
  return `<section class="panel community-empty"><p>${tx(message)}</p>${button('Entrar con Google', 'google')}</section>`;
}

function routineCard(item) {
  return `<li class="community-card${item.official ? ' featured' : ''}"><a href="#rutina/${safe(item.id)}" class="card-link">
    <div class="card-top"><strong>${title(item)}</strong><span class="small muted">${tx('{n} ejercicios', { n: item.entries.length })}</span></div>
    <p class="small muted">${author(item)}</p>
    ${item.description ? `<p class="card-text">${description(item)}</p>` : ''}
    ${tagChips(item.tags)}
    <p class="small card-meta">${icon('plus')}${tx('{n} guardados', { n: number(item.saves ?? 0) })}</p></a></li>`;
}

function postCard(post, community, uid) {
  const own = post.owner === uid;
  const given = community.given.has(post.id);
  const stats = post.kind === 'cardio'
    ? [post.minutes ? `${Math.round(post.minutes)} min` : '', post.distance ? `${number(post.distance)} km` : ''].filter(Boolean)
    : [post.minutes ? `${Math.round(post.minutes)} min` : '', post.percent == null ? '' : new Intl.NumberFormat(currentLocale(), { style: 'percent' }).format(post.percent / 100), post.sets ? t('{n} series', { n: post.sets }) : ''].filter(Boolean);
  const muscles = (post.muscles ?? []).filter(id => MUSCLES[id]).map(id => t(MUSCLES[id]));
  return `<li class="community-card post-card">
    <div class="card-top"><strong>${safe(post.ownerName)}</strong><span class="small muted">${safe(formatDate(post.date, { weekday: 'short', day: 'numeric', month: 'short' }))}</span></div>
    <p class="post-title">${safe(post.title)}</p>
    ${stats.length ? `<p class="post-stats">${safe(stats.join(' · '))}</p>` : ''}
    ${muscles.length ? `<p class="small muted">${safe(new Intl.ListFormat(currentLocale(), { type: 'conjunction' }).format(muscles))}</p>` : ''}
    <div class="post-actions">
      <button type="button" class="btn ${given ? 'soft' : 'outline'} fuerza" data-action="fuerza" data-id="${safe(post.id)}"${given || own ? ' disabled' : ''} aria-pressed="${given}">${icon('bolt')}${tx(given ? 'Le diste fuerza' : 'Dar fuerza')}<span class="fuerza-count">${number(post.fuerza ?? 0)}</span></button>
      ${own ? button('Eliminar', 'post-delete', { variant: 'subtle', attrs: `data-id="${safe(post.id)}"` }) : button('Denunciar', 'report', { variant: 'subtle', attrs: `data-kind="post" data-target="${safe(post.id)}"` })}
    </div></li>`;
}

function personRow(person, community, uid) {
  const followingNow = community.following.has(person.uid);
  const sports = (person.sports ?? []).filter(tag => ROUTINE_TAGS[tag]).map(tag => t(ROUTINE_TAGS[tag]));
  return `<li class="person-row row"><div class="person-name"><span class="avatar">${safe(person.name[0] ?? '?')}</span><div><strong>${safe(person.name)}</strong>
    ${sports.length ? `<p class="small muted">${safe(sports.join(' · '))}</p>` : ''}${person.bio ? `<p class="small">${safe(person.bio)}</p>` : ''}</div></div>
    ${person.uid === uid ? `<span class="small muted">${tx('Tú')}</span>` : `<div class="actions">${button(followingNow ? 'Siguiendo' : 'Seguir', 'follow', { variant: followingNow ? 'soft' : '', symbol: followingNow ? 'check' : 'plus', attrs: `data-uid="${safe(person.uid)}" data-on="${!followingNow}"` })}
      ${button('Bloquear', 'block', { variant: 'subtle', attrs: `data-uid="${safe(person.uid)}"` })}</div>`}</li>`;
}

// Serie's featured routines first, then the community's, filtered by category.
function routinesFeed(community, filters, status) {
  const list = community.routines.filter(item => !community.blocked.has(item.owner))
    .filter(item => !community.tag || (community.tag === 'serie' ? item.official : item.tags?.includes(community.tag)));
  const featured = list.filter(item => item.official).sort((a, b) => a.title.localeCompare(b.title, 'es', { numeric: true }));
  const others = list.filter(item => !item.official);
  const section = (heading, items) => items.length ? `<h3 class="feed-heading">${tx(heading)}</h3><ul class="community-list">${items.map(routineCard).join('')}</ul>` : '';
  return `<div class="chip-filters" role="group" aria-label="${tx('Filtrar rutinas')}">${filters.map(([id, label]) => `<button type="button" class="filter-chip" data-action="community-tag" data-tag="${id}" aria-pressed="${community.tag === id}">${tx(label)}</button>`).join('')}</div>
    ${status || (list.length ? `${section('Destacadas de Serie', featured)}${section('De la comunidad', others)}` : `<p class="empty">${tx('Todavía no hay rutinas publicadas en esta categoría. Publica una desde Mis rutinas.')}</p>`)}`;
}

export function communityPage({ user, community }) {
  const head = `<div class="heading"><div><h1>${tx('Comunidad')}</h1><p>${tx('Rutinas de otras personas, entrenamientos de quienes sigues y tu perfil.')}</p></div>${user ? button('Invitar amigos', 'invite', { symbol: 'share' }) : ''}</div>`;
  // Without an account, anyone can browse the public routines; following and posting need sign-in.
  if (!user) {
    const status = community.loading ? `<p class="empty">${tx('Cargando…')}</p>` : community.error ? `<p class="form-error">${tx(community.error)}</p>` : '';
    return `${head}${signInPanel('Entra con Google para guardar rutinas, seguir personas y dar fuerza.')}
      <section class="panel community-panel">${routinesFeed(community, [['', 'Todas'], ['serie', 'Serie oficial'], ...Object.entries(ROUTINE_TAGS)], status)}</section>`;
  }
  const tabs = [['rutinas', 'Rutinas'], ['siguiendo', 'Siguiendo'], ['personas', 'Personas']];
  const profileBanner = community.profile === null ? `<section class="panel community-banner"><div><h2>${tx('Crea tu perfil público')}</h2><p class="small muted">${tx('Lo necesitas para publicar rutinas y entrenamientos, y para que otros te sigan. Tus datos de entrenamiento siguen siendo privados.')}</p></div>${button('Crear perfil', 'profile-public', { symbol: 'user' })}</section>` : '';
  const status = community.loading ? `<p class="empty">${tx('Cargando…')}</p>` : community.error ? `<p class="form-error">${tx(community.error)}</p>` : '';
  let body = '';
  if (community.tab === 'rutinas') {
    const filters = [['', 'Todas'], ['serie', 'Serie oficial'], ...Object.entries(ROUTINE_TAGS)];
    body = routinesFeed(community, filters, status);
  } else if (community.tab === 'siguiendo') {
    const posts = community.posts.filter(post => !community.blocked.has(post.owner));
    body = status || (posts.length ? `<ul class="community-list">${posts.map(post => postCard(post, community, user.uid)).join('')}</ul>`
      : `<div class="empty"><p>${tx('Aquí verás los entrenamientos que publiquen las personas que sigues.')}</p>${button('Buscar personas', 'community-tab', { variant: 'soft', attrs: 'data-tab="personas"' })}</div>`);
  } else {
    body = `<form class="community-search" data-form="community-search"><label class="field">${tx('Buscar por nombre')}<input name="q" type="search" value="${safe(community.search)}" autocomplete="off"></label>${button('Buscar', 'community-search-submit', { symbol: 'search' })}</form>
      ${community.profile ? `<section class="my-profile row"><div class="person-name"><span class="avatar">${safe(community.profile.name[0])}</span><div><strong>${safe(community.profile.name)}</strong><p class="small muted">${tx('{n} seguidores', { n: number(community.followers ?? 0) })} · ${tx('Sigues a {n}', { n: number(community.following.size) })}</p></div></div>${button('Editar perfil', 'profile-public', { variant: 'outline', symbol: 'pencil' })}</section>` : ''}
      ${status || (community.people.length ? `<ul class="people-list">${community.people.filter(person => !community.blocked.has(person.uid)).map(person => personRow(person, community, user.uid)).join('')}</ul>` : `<p class="empty">${tx('No encontramos personas con ese nombre.')}</p>`)}`;
  }
  return `${head}${profileBanner}<div class="segmented community-tabs" role="tablist">${tabs.map(([id, label]) => `<button type="button" role="tab" data-action="community-tab" data-tab="${id}" aria-selected="${community.tab === id}">${tx(label)}</button>`).join('')}</div>
    <section class="panel community-panel">${body}</section>`;
}

export function sharedRoutinePage({ user, sharedView, model }) {
  if (sharedView.loading) return `<section class="panel"><p class="empty">${tx('Cargando…')}</p></section>`;
  const item = sharedView.routine;
  if (!item) return `<section class="panel"><h1>${tx('Rutina no disponible')}</h1><p class="empty">${tx('El enlace no existe o la rutina dejó de publicarse.')}</p><a class="btn" href="#comunidad">${tx('Ir a Comunidad')}</a></section>`;
  const entries = item.entries.filter(entry => EXERCISES[entry.exerciseId]);
  const own = user?.uid === item.owner;
  const saved = model.routines.some(routine => routine.data.basedOn?.id === item.id);
  return `<div class="heading"><div><h1>${title(item)}</h1><p>${author(item)}</p></div></div>
    <div class="dashboard shared-board"><section class="panel">
      ${item.description ? `<p class="card-text">${description(item)}</p>` : ''}${tagChips(item.tags)}
      <p class="small card-meta">${icon('plus')}${tx('{n} guardados', { n: number(item.saves ?? 0) })} · ${tx(item.visibility === 'public' ? 'Pública' : 'Solo con enlace')}</p>
      <ol class="simple-list">${entries.map(entry => `<li class="row"><div><strong>${tx(EXERCISES[entry.exerciseId].name)}</strong>${entry.note ? `<p class="small muted">${safe(entry.note)}</p>` : ''}</div><span>${safe(target(entry))}</span></li>`).join('')}</ol>
      <div class="dialog-actions shared-actions">
        ${user ? (saved ? `<span class="chip">${icon('check')}${tx('Guardada en tus rutinas')}</span>` : button('Guardar en mis rutinas', 'shared-save', { symbol: 'plus', attrs: `data-id="${safe(item.id)}"` })) : button('Entrar con Google para guardarla', 'google')}
        ${button('Copiar enlace', 'share-link', { variant: 'outline', attrs: `data-id="${safe(item.id)}"` })}
        ${own ? button('Dejar de publicar', 'unpublish', { variant: 'danger', attrs: `data-id="${safe(item.id)}"` }) : user ? button('Denunciar', 'report', { variant: 'subtle', attrs: `data-kind="routine" data-target="${safe(item.id)}"` }) : ''}
      </div></section>
      <section class="panel">${routineMap(model, entries.map(entry => ({ exerciseId: entry.exerciseId, sets: entry.sets })))}</section></div>`;
}
