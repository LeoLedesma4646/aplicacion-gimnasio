import { currentLocale, t } from './i18n.mjs';
import { button, safe, tx } from './views.mjs';

const sections = { hoy: 'Hoy', plan: 'Plan', progreso: 'Mi progreso', historial: 'Historial', sesion: 'Sesión de gimnasio' };

export function createUsageClock() {
  let previous;
  let activity = -Infinity;
  let counters = {};

  return {
    interact(now) { activity = now; },
    reset(now, foreground = false) {
      previous = foreground ? now : undefined;
      activity = -Infinity;
      counters = {};
    },
    tick(now, screen, foreground) {
      const start = previous;
      previous = foreground ? now : undefined;
      if (!foreground || start === undefined || !Object.hasOwn(sections, screen) || now - start > 10_000) return;
      const elapsed = Math.min(now, activity + 120_000) - start;
      if (elapsed > 0) counters[screen] = (counters[screen] ?? 0) + elapsed;
    },
    drain() {
      const interval = {};
      let allowance = 60;
      for (const [screen, milliseconds] of Object.entries(counters)) {
        const seconds = Math.min(allowance, Math.floor(milliseconds / 1000));
        if (seconds) interval[screen] = seconds;
        allowance -= seconds;
      }
      counters = {};
      return interval;
    },
  };
}

function dateLabel(day) {
  return new Intl.DateTimeFormat(currentLocale(), { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}

function duration(seconds) {
  return new Intl.NumberFormat(currentLocale(), { style: 'unit', unit: 'minute', unitDisplay: 'short', maximumFractionDigits: 1 }).format(seconds / 60);
}

export function dashboardMarkup(data, days) {
  const number = new Intl.NumberFormat(currentLocale());
  const metric = (label, value) => `<div><dt>${tx(label)}</dt><dd>${safe(value)}</dd></div>`;
  const range = [7, 30].map(day => button(day === 7 ? '7 días' : '30 días', 'usage-dashboard', {
    variant: day === days ? 'soft' : 'outline', attrs: `data-days="${day}" aria-pressed="${day === days}"`,
  })).join('');
  const peak = Math.max(1, ...data.days.map(day => day.active));
  const trend = data.days.map(day => `<div class="usage-day" title="${safe(`${dateLabel(day.day)} · ${number.format(day.active)}`)}" aria-hidden="true"><span style="--usage-height:${100 * day.active / peak}%"></span></div>`).join('');
  const rows = data.users.map(user => `<tr><th scope="row">${safe(user.id)}</th><td>${safe(duration(user.seconds))}</td><td>${safe(number.format(user.activeDays))}</td><td>${safe(dateLabel(user.lastDay))}</td></tr>`).join('');
  const byScreen = Object.entries(sections).sort(([a], [b]) => data.byScreen[b] - data.byScreen[a]).map(([screen, label]) => `<li><span>${tx(label)}</span><progress aria-label="${tx(label)}" max="${Math.max(1, data.seconds)}" value="${data.byScreen[screen]}"></progress><strong>${safe(duration(data.byScreen[screen]))}</strong></li>`).join('');
  return `<div class="stack usage-dashboard"><div class="actions" aria-label="${tx('Periodo')}">${range}</div>
    <dl class="usage-kpis">${metric('Cuentas que entraron', number.format(data.total))}${metric('Primeros accesos del periodo', number.format(data.registered))}${metric('Cuentas activas', number.format(data.active))}${metric('Tiempo de uso estimado', duration(data.seconds))}</dl>
    <p class="muted small">${tx('Los accesos se cuentan desde que se habilitó el panel. El tiempo y las secciones requieren permiso de cada cuenta. Las fechas se agrupan en UTC.')}</p>
    ${data.active ? `<section><h3>${tx('Cuentas activas por día')}</h3><div class="usage-trend" role="img" aria-label="${safe(data.days.map(day => `${dateLabel(day.day)} ${number.format(day.active)}`).join(', '))}">${trend}</div><div class="usage-trend-labels small muted"><span>${safe(dateLabel(data.days[0].day))}</span><span>${safe(dateLabel(data.days.at(-1).day))}</span></div></section>
    <section><h3>${tx('Tiempo por sección')}</h3><ul class="usage-sections">${byScreen}</ul></section>
    <section><h3>${tx('Uso por cuenta')}</h3>${data.active > data.users.length ? `<p class="small muted">${tx('Se muestran las {count} cuentas con más tiempo de uso.', { count: number.format(data.users.length) })}</p>` : ''}
      <div class="usage-table" tabindex="0" aria-label="${tx('Uso por cuenta')}"><table><thead><tr><th scope="col">${tx('ID de cuenta')}</th><th scope="col">${tx('Tiempo activo')}</th><th scope="col">${tx('Días activos')}</th><th scope="col">${tx('Último día activo')}</th></tr></thead><tbody>${rows}</tbody></table></div></section>` : `<p class="empty">${safe(t('Aún no hay actividad medida en este periodo.'))}</p>`}</div>`;
}
