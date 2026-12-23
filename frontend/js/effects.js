// The look of the app: how much glass and motion, chosen in Settings.

import { mark } from './i18n.js';

export const EFFECTS = [
  ['full', mark('Glass, light and motion')],
  ['calm', mark('Glass, nothing moves')],
  ['off', mark('Plain: no blur or light (lightest on the computer)')],
];

export const getEffects = () => document.documentElement.dataset.fx || 'full';

export function setEffects(value) {
  document.documentElement.dataset.fx = value;
  localStorage.setItem('fx', value);
}

// The kind of glass: the frosted panes, or clearer "liquid" glass with a bright edge and round controls.
export const LOOKS = [
  ['frosted', mark('Frosted glass')],
  ['liquid', mark('Liquid glass')],
];

export const getLook = () => document.documentElement.dataset.look || 'frosted';

export function setLook(value) {
  document.documentElement.dataset.look = value;
  localStorage.setItem('look', value);
}
