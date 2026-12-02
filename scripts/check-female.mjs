import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

function readBake(name) {
  const path = new URL(`../public/baked/${name}.bake`, import.meta.url);
  assert.ok(existsSync(path), `Missing ${name}.bake`);
  const raw = gunzipSync(readFileSync(path));
  assert.equal(raw.toString('ascii', 0, 4), 'ASB3');
  const end = 8 + raw.readUInt32LE(4);
  return { header: JSON.parse(raw.toString('utf8', 8, end)), depth: raw.subarray((raw.length + end) / 2) };
}

for (const [maleName, names] of [['hero', ['hero-female', 'hero-female-turn']], ['hero-aot', ['hero-female-aot', 'hero-female-aot-turn']]]) {
const male = readBake(maleName).header;
for (const name of names) {
  const { header, depth } = readBake(name);
  const views = header.views ?? [header];
  assert.equal(views.length, name.endsWith('-turn') ? 16 : 1);
  assert.equal(new Set(views.map((view) => view.yaw)).size, views.length);
  for (const view of views) {
    assert.match(view.model, /Superhero_Female/);
    for (const field of ['rows', 'cellAspect', 'facing']) assert.equal(view[field], male[field], field);
    assert.equal(view.fps, views.length > 1 ? 4.8 : male.fps);
    assert.deepEqual(Object.keys(view.layers), Object.keys(male.layers), 'Both avatars share the equipment catalogue');
    for (const [key, layer] of Object.entries(view.layers)) {
      assert.equal(layer.slot, male.layers[key].slot, key);
      assert.deepEqual(Object.keys(layer.clips), views.length > 1 ? ['idle'] : ['idle', 'walk']);
      for (const [clip, frames] of Object.entries(layer.clips)) {
        assert.equal(frames.length, views.length > 1 ? 12 : clip === 'idle' ? 30 : 16);
        if (key === 'body') {
          const poses = new Set(frames.map(({ o, w, h, x, y }) => `${x},${y},${w}x${h}:${depth.subarray(o, o + w * h).toString('base64')}`));
          assert.ok(poses.size > 1, `Body must move during ${clip} at ${view.yaw}°`);
        }
        for (const { o, w, h, x, y } of frames) {
          assert.ok(x > 0 && x + w < view.cols && y > 0 && y + h < view.rows, `${key} clipped at ${view.yaw}°`);
          assert.ok(depth.subarray(o, o + w * h).some((d) => d < 255), `${key} has an empty ${clip} frame`);
        }
      }
    }
  }
}
}

console.log('Female avatar bakes retain the full equipment catalogue and animation coverage.');
