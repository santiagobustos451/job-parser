import assert from 'node:assert/strict';
import test from 'node:test';
import { findChromium } from './chromium.ts';
import { parseXrandr, pickScreen } from './screens.ts';

const TWO_SCREENS = `Screen 0: minimum 320 x 200, current 1920 x 1848, maximum 16384 x 16384
eDP-1 connected 1366x768+0+1080 (normal left inverted right x axis y axis) 309mm x 173mm
   1366x768     60.00*+
HDMI-1 connected primary 1920x1080+0+0 (normal left inverted right x axis y axis) 528mm x 297mm
   1920x1080    60.00*+
DP-1 disconnected (normal left inverted right x axis y axis)
DP-2 connected (normal left inverted right x axis y axis)
`;

test('parseXrandr: active outputs only, primary flagged', () => {
  const screens = parseXrandr(TWO_SCREENS);
  assert.deepEqual(screens, [
    { index: 0, x: 0, y: 1080, width: 1366, height: 768, primary: false },
    { index: 1, x: 0, y: 0, width: 1920, height: 1080, primary: true },
  ]);
  assert.deepEqual(parseXrandr('nothing useful'), []);
});

test('pickScreen: secondary, primary, index and fallbacks', () => {
  const screens = parseXrandr(TWO_SCREENS);
  assert.equal(pickScreen(screens, 'secondary')?.index, 0);
  assert.equal(pickScreen(screens, 'primary')?.index, 1);
  assert.equal(pickScreen(screens, 0)?.index, 0);
  assert.equal(pickScreen(screens, 9)?.index, 1);
  const single = screens.slice(1);
  assert.equal(pickScreen(single, 'secondary')?.index, 1);
  assert.equal(pickScreen([], 'secondary'), null);
});

test('findChromium: override is exact, otherwise first known path', () => {
  const only = (path: string) => (p: string) => p === path;
  assert.equal(
    findChromium(null, only('/usr/bin/chromium'), 'linux'),
    '/usr/bin/chromium',
  );
  assert.equal(findChromium('/opt/x', only('/opt/x'), 'linux'), '/opt/x');
  // A bad override is not replaced by a guess.
  assert.equal(
    findChromium('/opt/x', only('/usr/bin/chromium'), 'linux'),
    null,
  );
  assert.equal(
    findChromium(null, () => false, 'linux'),
    null,
  );
});
