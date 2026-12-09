import { MUSCLES } from './catalog.mjs';
import * as front from './assets/anatomy-front.mjs';
import * as back from './assets/anatomy-back.mjs';
import * as femaleFront from './assets/anatomy-female-front.mjs';
import * as femaleBack from './assets/anatomy-female-back.mjs';
import { t } from './i18n.mjs';

// The female source renders have deeper shadows, especially in the back view.
const generalGrayTones = '.51 .61 .70 .78 .86 .93';
const femaleFrontGrayTones = '.61 .695 .746 .80 .865 .93';
const femaleBackGrayTones = '.65 .733 .785 .829 .866 .93';

export function anatomy(view, zones, selected, state, sex, context = 'main') {
  const female = sex === 'female';
  const isFront = view === 'front';
  const figure = female ? (isFront ? femaleFront : femaleBack) : (isFront ? front : back);
  const grayTones = female ? (isFront ? femaleFrontGrayTones : femaleBackGrayTones) : generalGrayTones;
  const caption = isFront ? 'Frente' : 'Espalda';
  const body = female ? 'female' : 'male';
  const atlas = `atlas-${context}-${view}`;
  const clip = `${atlas}-clip`;
  const toneFilter = `${atlas}-gray`;
  const faceMask = `${atlas}-face-mask`;
  const faceFade = `${atlas}-face-edge`;
  return `<svg class="anatomy ${state}" data-atlas="${body}-${view}" viewBox="${female ? '174 22 676 1472' : '172 48 680 1407'}" aria-label="${t('Mapa muscular')} · ${t(caption)}">
    <defs>
      <clipPath id="${clip}"><path d="${figure.outline}"/></clipPath>
      <filter id="${toneFilter}" color-interpolation-filters="sRGB">
        <feColorMatrix type="saturate" values="0"/>
        <feComponentTransfer>
          <feFuncR type="table" tableValues="${grayTones}"/>
          <feFuncG type="table" tableValues="${grayTones}"/>
          <feFuncB type="table" tableValues="${grayTones}"/>
        </feComponentTransfer>
      </filter>
      ${isFront ? `<radialGradient id="${faceFade}">
        <stop offset="62%" stop-color="white"/>
        <stop offset="100%" stop-color="white" stop-opacity="0"/>
      </radialGradient>
      <mask id="${faceMask}" x="0" y="0" width="1024" height="1536" maskUnits="userSpaceOnUse">
        <ellipse cx="${female ? 510 : 512}" cy="${female ? 173 : 184}" rx="55" ry="${female ? 65 : 66}" fill="url(#${faceFade})"/>
      </mask>` : ''}
    </defs>
    <path class="atlas-outline" d="${figure.outline}" aria-hidden="true"/>
    <image class="atlas-photo" href="./assets/body-${female ? 'female-' : ''}${view}.webp" width="1024" height="1536" clip-path="url(#${clip})" filter="url(#${toneFilter})" aria-hidden="true"/>
    ${isFront ? `<g mask="url(#${faceMask})" aria-hidden="true">
      <image class="atlas-face" href="./assets/atlas-rostros-suaves.webp" x="${female ? 132 : 383}" y="${female ? 48 : 45}" width="500" height="250"/>
    </g>` : ''}
    ${Object.entries(figure.muscles).map(([id, shapes]) => {
      const zone = zones[id];
      const tone = zone?.direct ? 'direct' : zone?.secondary ? 'secondary' : 'quiet';
      const label = t(`Músculo: ${MUSCLES[id]}`).replace(/^Músculo: /, '');
      const controls = context === 'main' ? ` tabindex="0" role="button" aria-label="${label}" aria-pressed="${id === selected}" data-action="muscle"` : '';
      return `<g class="muscle ${tone}${id === selected ? ' selected' : ''}" data-muscle="${id}"${controls}><title>${label}</title>${shapes.map(d => `<path d="${d}"/>`).join('')}</g>`;
    }).join('')}
  </svg>`;
}
