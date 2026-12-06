import { MUSCLES } from './catalog.mjs';
import * as front from './assets/anatomy-front.mjs';
import * as back from './assets/anatomy-back.mjs';

export function anatomy(view, zones, selected, state) {
  const figure = view === 'front' ? front : back;
  const caption = view === 'front' ? 'frente' : 'espalda';
  const mask = `atlas-${view}-outline`;
  return `<svg class="anatomy ${state}" viewBox="172 48 680 1407" aria-label="Mapa muscular de ${caption}">
    <defs><clipPath id="${mask}"><path d="${figure.outline}"/></clipPath></defs>
    <path class="atlas-outline" d="${figure.outline}" aria-hidden="true"/>
    <image class="atlas-photo" href="./assets/body-${view}.webp" width="1024" height="1536" clip-path="url(#${mask})" aria-hidden="true"/>
    ${Object.entries(figure.muscles).map(([id, shapes]) => {
      const zone = zones[id];
      const tone = zone?.direct ? 'direct' : zone?.secondary ? 'secondary' : 'quiet';
      return `<g class="muscle ${tone}${id === selected ? ' selected' : ''}" tabindex="0" role="button" aria-label="${MUSCLES[id]}" aria-pressed="${id === selected}" data-action="muscle" data-muscle="${id}"><title>${MUSCLES[id]}</title>${shapes.map(d => `<path d="${d}"/>`).join('')}</g>`;
    }).join('')}
  </svg>`;
}
