// The look of the app: how much glass and motion, chosen in Settings.

export const EFFECTS = [
  ['full', 'Glass, light and motion'],
  ['calm', 'Glass, nothing moves'],
  ['off', 'Plain: no blur or light (lightest on the computer)'],
];

export const getEffects = () => document.documentElement.dataset.fx || 'full';

export function setEffects(value) {
  document.documentElement.dataset.fx = value;
  localStorage.setItem('fx', value);
}
