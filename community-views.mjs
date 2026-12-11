import { EXERCISES, MUSCLES } from './catalog.mjs';
import { currentLocale, t } from './i18n.mjs';
import { displayWeight, formatDate } from './model.mjs';
import { button, icon, postMap, routineMap, safe, tx } from './views.mjs';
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
  return `<section class="panel community-empty"><p>${tx(message)}</p>${button('Entrar', 'google')}</section>`;
}

function routineCard(item) {
  return `<li class="community-card${item.official ? ' featured' : ''}"><a href="#rutina/${safe(item.id)}" class="card-link">
    <div class="card-top"><strong>${title(item)}</strong><span class="small muted">${tx('{n} ejercicios', { n: item.entries.length })}</span></div>
    <p class="small muted">${author(item)}</p>
    ${item.description ? `<p class="card-text">${description(item)}</p>` : ''}
    ${tagChips(item.tags)}
    <p class="small card-meta">${icon('plus')}${tx('{n} guardados', { n: number(item.saves ?? 0) })}</p></a></li>`;
}

const postStats = post => post.kind === 'cardio'
  ? [post.minutes ? `${Math.round(post.minutes)} min` : '', post.distance ? `${number(post.distance)} km` : ''].filter(Boolean)
  : [post.minutes ? `${Math.round(post.minutes)} min` : '', post.percent == null ? '' : new Intl.NumberFormat(currentLocale(), { style: 'percent' }).format(post.percent / 100), post.sets ? t('{n} series', { n: post.sets }) : ''].filter(Boolean);
const postMuscles = post => (post.muscles ?? []).filter(id => MUSCLES[id]).map(id => t(MUSCLES[id]));
const listText = items => new Intl.ListFormat(currentLocale(), { type: 'conjunction' }).format(items);
const postDate = post => formatDate(post.date, { weekday: 'short', day: 'numeric', month: 'short' });

// The reaction is called "¡Vamos!"; its data keeps the original "fuerza" name.
function cheerButton(post, community, uid) {
  const given = community.given.has(post.id);
  // Anyone can cheer once per post, including their own, and tap again to take it back.
  return `<button type="button" class="btn ${given ? 'soft' : 'outline'} fuerza" data-action="fuerza" data-id="${safe(post.id)}" aria-pressed="${given}" title="${tx('Anima a {name}', { name: post.ownerName })}">${icon('flame')}${tx('¡Vamos!')}<span class="fuerza-count">${number(post.fuerza ?? 0)}</span></button>`;
}

function postCard(post, community, uid) {
  const own = post.owner === uid;
  const stats = postStats(post);
  const muscles = postMuscles(post);
  return `<li class="community-card post-card">
    <a class="card-link" href="#post/${safe(post.id)}">
      <div class="card-top"><strong>${safe(post.ownerName)}</strong><span class="small muted">${safe(postDate(post))}</span></div>
      <p class="post-title">${safe(post.title)}</p>
      ${post.note ? `<p class="card-text">${safe(post.note)}</p>` : ''}
      ${stats.length ? `<p class="post-stats">${safe(stats.join(' · '))}</p>` : ''}
      ${muscles.length ? `<p class="small muted">${safe(listText(muscles))}</p>` : ''}</a>
    <div class="post-actions">
      ${cheerButton(post, community, uid)}
      <a class="btn subtle" href="#post/${safe(post.id)}">${icon('chat')}${tx('Comentar')}</a>
      ${own ? button('Eliminar', 'post-delete', { variant: 'subtle', attrs: `data-id="${safe(post.id)}"` }) : ''}
    </div></li>`;
}

// Full view of a post: what the person chose to share, reactions and comments.
export function postPage({ user, postView, community, model }) {
  if (!user) return `<section class="panel">${signInPanel('Entra para ver entrenamientos y comentar.')}</section>`;
  if (postView.loading) return `<section class="panel"><p class="empty">${tx('Cargando…')}</p></section>`;
  const post = postView.post;
  if (!post) return `<section class="panel"><h1>${tx('Publicación no disponible')}</h1><p class="empty">${tx('Se eliminó o no tienes acceso a ella.')}</p><a class="btn" href="#comunidad">${tx('Ir a Comunidad')}</a></section>`;
  const own = post.owner === user.uid;
  const stats = postStats(post);
  const exercises = (post.details?.exercises ?? []).filter(item => EXERCISES[item.e]);
  const units = model.profile.units;
  const exerciseRow = item => `<li class="row"><strong>${tx(EXERCISES[item.e].name)}</strong><span>${safe([t('{n} series', { n: item.s }), item.w ? `${number(displayWeight(item.w, units))} ${t(units)}${item.r ? ` × ${item.r}` : ''}` : ''].filter(Boolean).join(' · '))}</span></li>`;
  const comment = item => `<li class="comment"><div><strong>${safe(item.authorName)}</strong> <span class="small muted">${safe(item.when ? new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(item.when) : '')}</span>
    <p>${safe(item.text)}</p></div>${item.author === user.uid || own ? button('Eliminar comentario', 'comment-delete', { variant: 'subtle', symbol: 'trash', iconOnly: true, attrs: `data-id="${safe(item.id)}"` }) : ''}</li>`;
  return `<div class="heading"><div><p class="eyebrow"><a href="#comunidad">${tx('Comunidad')}</a></p><h1>${safe(post.title)}</h1><p>${tx('Por {name}', { name: post.ownerName })} · ${safe(postDate(post))}</p></div></div>
    <div class="dashboard shared-board"><section class="panel post-detail">
      ${post.note ? `<p class="post-note">${safe(post.note)}</p>` : ''}
      ${stats.length ? `<p class="post-stats">${safe(stats.join(' · '))}</p>` : ''}
      ${post.details?.streak ? `<p class="chip">${icon('flame')}${tx('{n} días de racha', { n: post.details.streak })}</p>` : ''}
      ${exercises.length ? `<ol class="simple-list">${exercises.map(exerciseRow).join('')}</ol>` : ''}
      <div class="post-actions">${cheerButton(post, community, user.uid)}
        ${own ? button('Eliminar', 'post-delete', { variant: 'subtle', attrs: `data-id="${safe(post.id)}"` }) : button('Denunciar', 'report', { variant: 'subtle', attrs: `data-kind="post" data-target="${safe(post.id)}"` })}</div>
      <h2 class="feed-heading">${tx('Comentarios')}</h2>
      ${postView.comments.length ? `<ul class="comment-list">${postView.comments.filter(item => !community.blocked.has(item.author)).map(comment).join('')}</ul>` : `<p class="small muted">${tx('Sé la primera persona en comentar.')}</p>`}
      ${community.profile ? `<form class="comment-form" data-form="comment" data-post="${safe(post.id)}" novalidate><label class="field"><span class="sr-only">${tx('Escribe un comentario')}</span><textarea name="text" rows="2" maxlength="300" required enterkeyhint="send" placeholder="${tx('Escribe un comentario')}"></textarea></label><div class="comment-actions"><span class="comment-hint muted">${tx('Enter para enviar · Shift+Enter para otra línea')}</span>${button('Comentar', 'comment-submit', { symbol: 'chat' })}</div></form>`
        : `<p class="small muted">${tx('Crea tu perfil público para comentar.')}</p>${button('Crear perfil', 'profile-public', { variant: 'outline', symbol: 'user' })}`}
    </section>
    ${exercises.length || post.muscles?.length ? `<section class="panel">${postMap(model, exercises, post.muscles ?? [])}</section>` : ''}</div>`;
}

function followButton(person, community) {
  const attrs = `data-uid="${safe(person.uid)}"`;
  if (community.following.has(person.uid)) return button('Siguiendo', 'follow', { variant: 'soft', symbol: 'check', attrs: `${attrs} data-on="false"` });
  if (community.requested.has(person.uid)) return button('Solicitado', 'follow-cancel', { variant: 'outline', symbol: 'clock', attrs });
  return button(person.private ? 'Solicitar' : 'Seguir', 'follow', { symbol: 'plus', attrs: `${attrs} data-on="true" data-private="${person.private === true}"` });
}

function personRow(person, community, uid) {
  const sports = (person.sports ?? []).filter(tag => ROUTINE_TAGS[tag]).map(tag => t(ROUTINE_TAGS[tag]));
  return `<li class="person-row row"><div class="person-name"><span class="avatar">${safe(person.name[0] ?? '?')}</span><div><strong>${safe(person.name)}</strong>${person.private ? `<span class="lock" title="${tx('Perfil privado')}">${icon('lock')}<span class="sr-only">${tx('Perfil privado')}</span></span>` : ''}
    ${sports.length ? `<p class="small muted">${safe(sports.join(' · '))}</p>` : ''}${person.bio ? `<p class="small">${safe(person.bio)}</p>` : ''}</div></div>
    ${person.uid === uid ? `<span class="small muted">${tx('Tú')}</span>` : `<div class="actions">${followButton(person, community)}
      ${button('Bloquear', 'block', { variant: 'subtle', attrs: `data-uid="${safe(person.uid)}"` })}</div>`}</li>`;
}

function requestsPanel(community) {
  if (!community.requests.length) return '';
  return `<section class="requests"><h3 class="feed-heading">${tx('Solicitudes para seguirte')}</h3><ul class="people-list">${community.requests.map(item => `<li class="person-row row"><div class="person-name"><span class="avatar">${safe(item.name?.[0] ?? '?')}</span><strong>${safe(item.name)}</strong></div>
    <div class="actions">${button('Aceptar', 'request-answer', { symbol: 'check', attrs: `data-uid="${safe(item.uid)}" data-accept="true"` })}${button('Rechazar', 'request-answer', { variant: 'outline', attrs: `data-uid="${safe(item.uid)}" data-accept="false"` })}</div></li>`).join('')}</ul></section>`;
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
    return `${head}${signInPanel('Entra para guardar rutinas, seguir personas y animar sus entrenamientos.')}
      <section class="panel community-panel">${routinesFeed(community, [['', 'Todas'], ['serie', 'Serie oficial'], ...Object.entries(ROUTINE_TAGS)], status)}</section>`;
  }
  const tabs = [['rutinas', 'Rutinas'], ['siguiendo', 'Siguiendo'], ['personas', community.requests.length ? `${t('Personas')} (${community.requests.length})` : 'Personas']];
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
    const people = community.people.filter(person => !community.blocked.has(person.uid));
    body = `${community.profile ? `<section class="my-profile row"><div class="person-name"><span class="avatar">${safe(community.profile.name[0])}</span><div><strong>${safe(community.profile.name)}</strong>${community.profile.private ? `<span class="lock">${icon('lock')}</span>` : ''}<p class="small muted">${tx('{n} seguidores', { n: number(community.followers ?? 0) })} · ${tx('Sigues a {n}', { n: number(community.following.size) })}</p></div></div>${button('Editar perfil', 'profile-public', { variant: 'outline', symbol: 'pencil' })}</section>` : ''}
      ${requestsPanel(community)}
      <form class="community-search" data-form="community-search"><label class="field">${tx('Buscar por nombre')}<input name="q" type="search" value="${safe(community.search)}" autocomplete="off" placeholder="${tx('Nombre de la persona')}"></label>${button('Buscar', 'community-search-submit', { symbol: 'search' })}</form>
      ${community.search ? '' : `<h3 class="feed-heading">${tx('Personas en Serie')}</h3>`}
      ${status || (people.length ? `<ul class="people-list">${people.map(person => personRow(person, community, user.uid)).join('')}</ul>` : `<div class="empty"><p>${tx('No encontramos personas con ese nombre.')}</p><p class="small muted">${tx('Solo aparecen quienes crearon su perfil en Comunidad. Envíale tu invitación para seguirse.')}</p>${button('Invitar amigos', 'invite', { variant: 'soft', symbol: 'share' })}</div>`)}`;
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
