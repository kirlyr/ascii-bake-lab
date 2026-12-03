import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const items = {
  eren_hair: ['Eren Hair', 'hair'],
  armin_hair: ['Armin Hair', 'hair'],
  survey_cloak: ['Survey Corps Cloak', 'back'],
  survey_jacket: ['Survey Corps Jacket', 'torso'],
  military_police_jacket: ['Military Police Jacket', 'torso'],
  garrison_jacket: ['Garrison Jacket', 'torso'],
  odm_gear: ['ODM Gear', 'legs'],
  odm_blades: ['ODM Dual Blades', 'weapon'],
  survey_boots: ['Survey Corps Boots', 'feet'],
  mikasa_short_hair: ['Mikasa Hair (Short)', 'hair'],
  mikasa_long_hair: ['Mikasa Hair (Long)', 'hair'],
  levi_hair: ['Levi Hair', 'hair'],
  mikasa_scarf: ['Mikasa Red Scarf', 'shoulder'],
  levi_cravat: ['Levi White Cravat', 'shoulder'],
  cadet_jacket: ['Cadet Corps Jacket', 'torso'],
  survey_long_cloak: ['Survey Corps Long Cloak', 'back'],
  police_long_cloak: ['Military Police Long Cloak', 'back'],
  garrison_long_cloak: ['Garrison Long Cloak', 'back'],
};

const longCloaks = { survey_long_cloak: 'feather', police_long_cloak: 'cloth', garrison_long_cloak: 'gem' };

function hemSwing(frames, depths) {
  const shifts = frames.map(({ x, o, w, h }) => {
    const meanColumn = (start, end) => {
      let sum = 0, count = 0;
      for (let row = Math.floor(h * start); row < Math.floor(h * end); row++) {
        for (let column = 0; column < w; column++) {
          if (depths[o + row * w + column] === 255) continue;
          sum += x + column;
          count++;
        }
      }
      assert.ok(count, 'Cloak must cover both upper and hem rows');
      return sum / count;
    };
    return meanColumn(0.84, 0.99) - meanColumn(0.12, 0.24);
  });
  return Math.max(...shifts) - Math.min(...shifts);
}

for (const [name, count] of [['hero-aot', 1], ['hero-aot-turn', 16]]) {
  const raw = gunzipSync(readFileSync(new URL(`../public/baked/${name}.bake`, import.meta.url)));
  assert.equal(raw.toString('ascii', 0, 4), 'ASB3');
  const headerEnd = 8 + raw.readUInt32LE(4);
  const header = JSON.parse(raw.toString('utf8', 8, headerEnd));
  const views = header.views ?? [header];
  const planeEnd = (raw.length + headerEnd) / 2;
  const cells = raw.subarray(headerEnd, planeEnd);
  const depths = raw.subarray(planeEnd);
  assert.equal(views.length, count);
  for (const view of views) {
    const idle = (key) => view.layers[key].clips.idle[0];
    const cellsOf = (key, names) => {
      const { o, w, h } = idle(key);
      const ids = new Set(names.map((name) => view.parts.indexOf(name)));
      const indices = [];
      for (let i = 0; i < w * h; i++) {
        if (depths[o + i] < 255 && ids.has(cells[o + i] >> 4)) indices.push(i);
      }
      return indices;
    };
    if (view.yaw === 0) {
      assert.ok(idle('eren_hair').h >= 9, 'Eren Hair needs a readable front silhouette');
      assert.ok(idle('armin_hair').h > idle('eren_hair').h, 'Armin Hair needs a longer fringe and sides');
      const gearRows = new Set(cellsOf('odm_gear', ['armor', 'helmet', 'wool', 'trim']).map((i) => Math.floor(i / idle('odm_gear').w)));
      assert.ok(gearRows.size >= 12, 'ODM hardware must occupy at least 12 rows from the front');
    }
    for (const [key, [label, slot]] of Object.entries(items)) {
      const item = view.layers[key];
      assert.ok(item, `${name} ${view.yaw}° is missing ${label}`);
      assert.equal(item.label, label);
      assert.equal(item.slot, slot);
      assert.deepEqual(Object.keys(item.clips).sort(), name.endsWith('-turn') ? ['idle'] : ['idle', 'walk']);
      for (const [clip, frames] of Object.entries(item.clips)) {
        assert.equal(frames.length, name.endsWith('-turn') ? 12 : clip === 'idle' ? 30 : 16);
        for (const { x, o, w, h, blade } of frames) {
          assert.ok(depths.subarray(o, o + w * h).some((depth) => depth < 255), `${label} ${clip} contains an empty frame`);
          if (key === 'odm_blades') {
            assert.notDeepEqual(blade?.base, blade?.tip);
            if (view.yaw !== 0) continue;
            const part = view.parts.indexOf('blade');
            const center = view.origin[0];
            const isBlade = (depth, i) => depth < 255 && cells[o + i] >> 4 === part;
            const frame = depths.subarray(o, o + w * h);
            assert.ok(frame.some((d, i) => isBlade(d, i) && x + i % w < center), 'Left blade missing in front view');
            assert.ok(frame.some((d, i) => isBlade(d, i) && x + i % w > center), 'Right blade missing in front view');
          }
        }
      }
    }
    assert.ok(view.layers.odm_blades.hides.includes('offhand'));
    for (const key of Object.keys(longCloaks)) {
      const cloak = view.layers[key];
      assert.ok(cloak.hides.includes('helmet') && cloak.hides.includes('hair'), `${key} hood must cover hair and headgear`);
      assert.ok(idle(key).h >= idle('survey_cloak').h + 20, `${key} must reach well below the field cloak`);
      for (const frames of Object.values(cloak.clips)) {
        for (const frame of frames) {
          assert.ok(frame.x > 0 && frame.x + frame.w < view.cols, `${key} touches the horizontal bake boundary`);
        }
      }
      if (name === 'hero-aot') {
        const wanderer = view.layers.cloak.clips.walk;
        assert.ok(hemSwing(cloak.clips.walk, depths) >= hemSwing(wanderer, depths),
          `${key} walking hem must swing at least as far as Wanderer Cloak relative to its upper cloth`);
      }
    }
    if (view.yaw === 0) {
      assert.ok(idle('mikasa_long_hair').h >= idle('mikasa_short_hair').h + 5, 'Mikasa hair lengths must be distinguishable');
      assert.ok(cellsOf('mikasa_scarf', ['gem']).length >= 15, 'Mikasa red scarf must read from the front');
      assert.ok(cellsOf('levi_cravat', ['plume']).length >= 10, 'Levi white cravat must read from the front');
    }
    if (view.yaw === -180) {
      for (const [key, accent] of Object.entries(longCloaks)) {
        assert.ok(cellsOf(key, ['plume']).length >= 18, `${key} must show its light emblem details`);
        assert.ok(cellsOf(key, [accent]).length >= 12, `${key} must show its regiment color`);
      }
      assert.ok(cellsOf('cadet_jacket', ['plume']).length >= 20, 'Cadet crossed swords missing from the back');
      assert.ok(cellsOf('survey_cloak', ['plume']).length >= 20, 'Survey cloak emblem missing from the back');
      assert.ok(cellsOf('survey_cloak', ['feather']).length >= 12, 'Survey cloak blue wing missing from the back');
      const meanColumn = (key, part) => {
        const columns = cellsOf(key, [part]).map((i) => i % idle(key).w);
        return columns.reduce((sum, column) => sum + column, 0) / columns.length;
      };
      for (const key of ['survey_cloak', 'survey_jacket']) {
        assert.ok(meanColumn(key, 'feather') < meanColumn(key, 'plume'), `${key} blue wing must be on the viewer's left`);
      }
      assert.ok(cellsOf('survey_jacket', ['plume']).length >= 15, 'Survey jacket emblem missing from the back');
      assert.ok(cellsOf('survey_jacket', ['feather']).length >= 12, 'Survey jacket blue wing missing from the back');
      assert.ok(cellsOf('military_police_jacket', ['cloth']).length >= 15, 'Military Police emblem missing from the back');
      assert.ok(cellsOf('military_police_jacket', ['plume']).length >= 6, 'Military Police white horn and mane missing');
      assert.ok(cellsOf('garrison_jacket', ['gem']).length >= 15, 'Garrison emblem missing from the back');
      assert.ok(cellsOf('garrison_jacket', ['plume']).length >= 6, 'Garrison pale leaves and stems missing from the back');
    }
  }
  console.log(`${name}: ${Object.keys(items).length} equipment entries across ${count} view(s)`);
}

// The main bakes stay free of AoT items; they only ship in the `-aot` files.
for (const name of ['hero', 'hero-turn', 'hero-female', 'hero-female-turn']) {
  const raw = gunzipSync(readFileSync(new URL(`../public/baked/${name}.bake`, import.meta.url)));
  const header = JSON.parse(raw.toString('utf8', 8, 8 + raw.readUInt32LE(4)));
  for (const view of header.views ?? [header]) {
    for (const key of Object.keys(items)) assert.ok(!(key in view.layers), `${name} must not contain ${key}`);
  }
}
console.log('Main bakes contain no AoT items.');
