import { api } from '../api.js';
import { fill, errorNotice, h } from '../dom.js';

const BOARDS = [
  ['linkedin', 'LinkedIn'],
  ['indeed', 'Indeed'],
];
const STORE = 'launchpad.opened';

/** Links opened today, kept in this browser only. */
function openedToday() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    return saved.day === new Date().toDateString() ? new Set(saved.urls) : new Set();
  } catch {
    return new Set();
  }
}

function saveOpened(urls) {
  localStorage.setItem(STORE, JSON.stringify({ day: new Date().toDateString(), urls: [...urls] }));
}

export async function render(main) {
  const page = h('div', { class: 'page' });
  fill(main, page);
  let links;
  try {
    links = (await api.launchpad()).links;
  } catch (error) {
    fill(page, h('h1', null, 'Launch pad'), errorNotice(error));
    return;
  }
  const opened = openedToday();

  const draw = () => {
    const done = links.filter((l) => opened.has(l.url)).length;
    fill(
      page,
      h('h1', null, 'Launch pad'),
      h(
        'p',
        { class: 'help' },
        'Searches for your own browsing, newest jobs first. With the Job matches extension installed, every results ' +
          'page you open is read and saved, and jobs you have already seen are marked. Alt+Shift+N opens the next ' +
          'search, Alt+Shift+A starts auto-advance on the page (any key or click pauses it).',
      ),
      h(
        'p',
        null,
        `${done} of ${links.length} opened today `,
        h(
          'button',
          {
            type: 'button',
            class: 'quiet',
            onclick: () => {
              opened.clear();
              saveOpened(opened);
              draw();
            },
          },
          'Clear',
        ),
      ),
      BOARDS.map(([board, label]) => {
        const mine = links.filter((l) => l.board === board);
        if (mine.length === 0) return null;
        const places = [...new Set(mine.map((l) => l.location))];
        return h(
          'section',
          null,
          h('h2', null, label),
          places.map((place) =>
            h(
              'div',
              { class: 'launch-group' },
              h('h3', null, place === 'Remote' ? 'Remote' : place),
              h(
                'ul',
                { class: 'launch-links' },
                mine
                  .filter((l) => l.location === place)
                  .map((l) =>
                    h(
                      'li',
                      { class: opened.has(l.url) ? 'opened' : null },
                      h(
                        'a',
                        {
                          href: l.url,
                          target: '_blank',
                          rel: 'noopener noreferrer',
                          onclick: () => {
                            opened.add(l.url);
                            saveOpened(opened);
                            setTimeout(draw, 0);
                          },
                        },
                        l.query,
                      ),
                    ),
                  ),
              ),
            ),
          ),
        );
      }),
    );
  };
  draw();
}
