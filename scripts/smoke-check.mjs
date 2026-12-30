import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('index.html');
const css = read('style.css');
const ui = read('ui.js');
const app = read('main.js');

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, 'HTML element IDs must be unique');

for (const id of [
  'particleCanvas', 'cameraFeed', 'handCanvas', 'loadingScreen',
  'overallStatusDot', 'overallStatusText', 'cameraStateText', 'cameraNote',
  'cameraPlaceholder', 'loadingMessage', 'fpsValue', 'handsValue',
  'scaleValue', 'toast', 'particleSize', 'particleSizeValue',
  'cameraCard', 'cameraToggleButton', 'pauseButton', 'pauseButtonText',
  'resetButton', 'stageHint'
]) {
  assert.ok(ids.includes(id), `Missing required UI element: #${id}`);
}

const scriptOrder = [...html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g)]
  .map((match) => match[1]);
assert.ok(scriptOrder.indexOf('ui.js') >= 0, 'ui.js must be included');
assert.ok(scriptOrder.indexOf('main.js') > scriptOrder.indexOf('ui.js'), 'ui.js must load before main.js');

for (const palette of ['aurora', 'ember', 'glacier']) {
  assert.ok(html.includes(`data-palette="${palette}"`), `Missing ${palette} palette option`);
}
for (const selector of ['.canvas-stage', '.metrics-grid', '.camera-viewport', '.gesture-item', '.loading-screen']) {
  assert.ok(css.includes(selector), `Missing stylesheet selector: ${selector}`);
}
for (const hook of ['toggleSimulationPause', 'resetParticleField', 'setParticlePalette', 'setParticleSize']) {
  assert.ok(app.includes(hook), `Missing simulation control: ${hook}`);
}
for (const control of ['pauseButton', 'resetButton', 'cameraToggle', 'particleSize', 'data-palette', 'KeyH', 'KeyR']) {
  assert.ok(ui.includes(control), `Missing UI event binding: ${control}`);
}
assert.ok(app.includes('finally {') && app.includes('requestAnimationFrame(processVideoFrame)'), 'Camera frame loop must recover after a processing error');
assert.ok(app.includes('new ResizeObserver'), 'Particle canvas should respond to stage size changes');

console.log('Particle Lab smoke checks passed.');
