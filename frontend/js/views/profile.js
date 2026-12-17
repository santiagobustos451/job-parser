import { api } from '../api.js';
import { fill, errorNotice, h } from '../dom.js';
import { builder } from './profile-builder.js';

export async function render(root) {
  const page = h('div', { class: 'page wide' });
  root.append(page);

  async function draw() {
    let stored = null;
    try {
      stored = await api.getProfile();
    } catch (error) {
      if (error.code !== 'profile_missing') {
        fill(page, errorNotice(error));
        return;
      }
    }
    fill(
      page,
      await builder({ current: stored?.masterCv ?? null, savedAt: stored?.updatedAt ?? null, onReplaced: draw }),
    );
  }

  await draw();
}
