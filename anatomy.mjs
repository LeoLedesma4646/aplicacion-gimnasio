import { MUSCLES } from './catalog.mjs';
import * as front from './assets/anatomy-front.mjs';
import * as back from './assets/anatomy-back.mjs';
import * as femaleFront from './assets/anatomy-female-front.mjs';
import * as femaleBack from './assets/anatomy-female-back.mjs';
import { t } from './i18n.mjs';

export function anatomy(view, zones, selected, state, sex, context = 'main') {
  const female = sex === 'female';
  const figure = female ? (view === 'front' ? femaleFront : femaleBack) : (view === 'front' ? front : back);
  const caption = view === 'front' ? 'Frente' : 'Espalda';
  const mask = `atlas-${context}-${view}-outline`;
  return `<svg class="anatomy ${state}" viewBox="${female ? '174 22 676 1472' : '172 48 680 1407'}" aria-label="${t('Mapa muscular')} · ${t(caption)}">
    <defs><clipPath id="${mask}"><path d="${figure.outline}"/></clipPath></defs>
    <path class="atlas-outline" d="${figure.outline}" aria-hidden="true"/>
    <image class="atlas-photo" href="./assets/body-${female ? 'female-' : ''}${view}.webp" width="1024" height="1536" clip-path="url(#${mask})" aria-hidden="true"/>
    ${Object.entries(figure.muscles).map(([id, shapes]) => {
      const zone = zones[id];
      const tone = zone?.direct ? 'direct' : zone?.secondary ? 'secondary' : 'quiet';
      const label = t(`Músculo: ${MUSCLES[id]}`).replace(/^Músculo: /, '');
      const controls = context === 'main' ? ` tabindex="0" role="button" aria-label="${label}" aria-pressed="${id === selected}" data-action="muscle"` : '';
      return `<g class="muscle ${tone}${id === selected ? ' selected' : ''}" data-muscle="${id}"${controls}><title>${label}</title>${shapes.map(d => `<path d="${d}"/>`).join('')}</g>`;
    }).join('')}
  </svg>`;
}
