// Halaman untuk menilai suara tanpa dunia 3D: geser penanda di peta, dengarkan perubahannya. Mesin suaranya sama persis (sound.mjs).
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/cinzel/latin-600.css';
import { mountChart } from './chart.mjs';
import { groundAt, mountSound } from './sound.mjs';
import { LIMIT, ROADS, placeAt, weights } from './world.mjs';

/** Salinan letak api dari header mesh (x, y, z dunia, besar), hanya untuk halaman ini. Di dunia 3D letaknya datang dari mesh. */
const FIRES = [[-17,2,-8,1.15],[20,2,-8,1.15],[-6,0,68,1.25],[7,0,68,1.25],[74,-1,104,1.4],[74,14,-86,1.3],[-64,3,98,0.8],[-27,3,91,0.45],[-42,6,94,0.45],[-57,5,97,0.45],[-432,3,15,0.45],[-428,3,15,0.45],[-428,3,12,0.45],[-432,3,12,0.45],[-401,3,-6,0.45],[-405,3,-2,0.45],[-447,3,-30,0.45],[-443,3,-26,0.45],[-441,3,-7,0.45],[-428,3,-15,0.45],[-424,2,2,0.45],[-430,1,-4,1],[-435,2,18,1],[-425,2,18,1],[-435,1,23,1],[-14,3,-453,0.45],[18,3,-447,0.45],[-9,-41,-458,0.45],[-70,3,-497,0.45],[-70,2,-446,0.45],[70,4,-454,0.45],[44,1,-496,0.45],[40,6,-522,0.45],[8,-16,-380,0.45],[-14,0,-346,0.45],[-40,4,-416,0.45],[24,6,-512,0.45],[422,1,4,1],[430,2,-5,0.7],[443,3,-5,0.7],[471,3,-8,0.7],[-22,3,462,1],[-13,3,457,1],[10,3,415,1],[47,4,466,1],[-58,-1,403,1],[61,3,450,1],[-23,2,502,1],[4,0,514,1],[2,1,346,1],[-143,4,18,0.45],[-257,4,31,0.45],[-214,3,19,0.45],[-282,3,35,0.45],[-270,0,39,0.45]];
const PLACES = [['The Glass Nave, inside', 0, 10], ['The Glass Nave, from the road', 0, 100], ['Campfire by the road', -61, 97], ['Rainhold', -431, 20], ['The Broken Span', -2, -447], ['The Buried Reach', 437, -4], ['The Ember Flats', -17, 460]];
const levels = { weather: 1, fire: 1, steps: 1, music: 1 }, NAMES = { weather: 'Weather', fire: 'Fires', steps: 'Footsteps', music: 'Music' }, GROUND = { stone: 'stone', wet: 'wet stone', gravel: 'gravel', grass: 'grass', mud: 'wet grass', sand: 'sand', snow: 'snow', ash: 'ash' };
const $ = (id) => document.getElementById(id), sound = mountSound({ parent: $('switch'), levels }), at = { x: 0, z: 100, face: Math.PI }; let route = null, walking = false, drag = false, moved = 0, phase = 0, last = 0;
// M, Escape, dan Tab tidak menutup peta di halaman ini.
addEventListener('keydown', (e) => { if (['Tab', 'm', 'M', 'Escape'].includes(e.key)) e.stopImmediatePropagation(); }, true);
const chart = mountChart(), atlas = $('atlas'); chart.update({ ...at, yaw: 0 }); chart.open(); atlas.removeAttribute('role'); atlas.removeAttribute('aria-modal');
const add = (box, text, run) => { const b = Object.assign(document.createElement('button'), { textContent: text, onclick: run }); $(box).append(b); return b; };
for (const [name, x, z] of PLACES) add('go', name, () => { route = null; Object.assign(at, { x, z }); });
for (const { to, line } of ROADS) add('run', { rainhold: 'To Rainhold', span: 'To The Broken Span', reach: 'To The Buried Reach', ember: 'To The Ember Flats' }[to], () => { route = [...line]; [at.x, at.z] = route.shift(); });
for (const k of Object.keys(levels)) { const l = document.createElement('label'); l.innerHTML = `<span>${NAMES[k]}</span><input id="mix-${k}" type="range" min="0" max="200" step="5" value="100"><output>100%</output>`; l.querySelector('input').oninput = (e) => { levels[k] = e.target.value / 100; l.querySelector('output').textContent = `${e.target.value}%`; }; $('mix').append(l); }
$('walk').onclick = () => { walking = !walking; $('walk').setAttribute('aria-pressed', walking); };
/** Titik layar ke dunia: skala yang sama dengan layout() di chart.mjs. */
const point = (e) => { const r = atlas.getBoundingClientRect(), slim = r.width <= 720, side = slim ? 4 : 40, top = slim ? 60 : 16, low = slim ? 76 : 16, k = Math.min((r.width - side * 2) / 2, (r.height - top - low) / 2) / (LIMIT + 58), x = (e.clientX - r.left - r.width / 2) / k, z = (e.clientY - r.top - top - (r.height - top - low) / 2) / k, f = Math.min(1, LIMIT / Math.hypot(x, z)); if (Math.hypot(x * f - at.x, z * f - at.z) > 1) { at.face = Math.atan2(x * f - at.x, z * f - at.z); at.x = x * f; at.z = z * f; moved = performance.now(); } };
atlas.addEventListener('pointerdown', (e) => { drag = true; route = null; atlas.setPointerCapture(e.pointerId); point(e); }); atlas.addEventListener('pointermove', (e) => drag && point(e)); for (const n of ['pointerup', 'pointercancel']) atlas.addEventListener(n, () => (drag = false));
function describe(w) {
  const [rain, snow, sand, ash] = w, amount = (v) => (v < 0.35 ? 'light' : v < 0.75 ? 'steady' : 'heavy'), sky = [[rain, 'rain'], [snow, 'snow wind'], [sand, 'sandstorm'], [ash, 'ember wind']].sort((a, b) => b[0] - a[0])[0];
  return `${placeAt(at.x, at.z).name}. ${sky[0] > 0.03 ? `${amount(sky[0])} ${sky[1]}`.replace(/^./, (c) => c.toUpperCase()) : 'Quiet night wind'}, feet on ${GROUND[groundAt(at.x, at.z, undefined, w)]}.`;
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; let gait = walking || (drag && now - moved < 250) ? 'walk' : 'idle';
  if (route) { let go = 7.6 * dt; gait = 'run'; while (go > 0 && route.length) { const [x, z] = route[0], d = Math.hypot(x - at.x, z - at.z); if (d <= go) { [at.x, at.z] = route.shift(); go -= d; } else { at.face = Math.atan2(x - at.x, z - at.z); at.x += ((x - at.x) / d) * go; at.z += ((z - at.z) / d) * go; go = 0; } } if (!route.length) route = null; }
  phase = gait === 'idle' ? 0 : phase + dt * (gait === 'run' ? 9.68 : 6); const moods = weights(at.x, at.z), text = describe(moods); if ($('now').textContent !== text) $('now').textContent = text;
  chart.update({ ...at, yaw: 0 }); const fires = FIRES.map((f) => [Math.hypot(f[0] - at.x, f[2] - at.z), f]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((q) => q[1]);
  sound.update({ x: at.x, z: at.z, moods, gait, phase, fires });
}
requestAnimationFrame(frame);
