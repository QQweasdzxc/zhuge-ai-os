import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const seed = require('../../ZG-ERP/erp-location-seed.js');
require('../../ZG-ERP/erp-seat-core.js');
const seatCore = globalThis.ErpSeatCore;
const { commitInventory } = await import('../../tools/erp-live-updates/inventory-refresh.mjs');
const { dualRefresh } = await import('../../tools/erp-live-updates/dual-refresh.mjs');

const header = ['事件鍵', '類型', '圖版本', '據點', '區域', '座位編號', '資產編號', '內容JSON', '時間', '經手人'];
const siteMapRow = ['sheet-map', 'map', 'sheet-map-v1', '台北重北', '10F', '', '', JSON.stringify({ schema: 1, width: 10, height: 10, seats: [], cells: [] }), '', ''];
const B_ZONE = '航空城堡 / B 小辦公室';
const C_ZONE = '航空城堡 / C 大辦公室';

function makeStore() {
  const db = { sites: [{ name: seed.site, zones: [] }], seatRows: [] };
  const store = {
    db,
    state: () => db,
    seatRows: [],
    seatReady: false,
    seatError: 'old error',
    _writeGeneration: 0,
    sharedSnapshotSafe: safe => safe(),
    _readFull: async () => ({ header, rows: [siteMapRow] }),
    stageShared: async () => ({ rows: [siteMapRow] }),
    canCommitShared: () => true,
    commitShared(snapshot) {
      this.seatRows = snapshot.rows;
      db.seatRows = snapshot.rows;
      return 'committed synchronously';
    },
  };
  seed.apply(store);
  return store;
}

function assertAviationSeed(rows) {
  const reduced = seatCore.reduce(rows);
  const b = reduced.maps.find(map => map.site === seed.site && map.zone === B_ZONE);
  const c = reduced.maps.find(map => map.site === seed.site && map.zone === C_ZONE);
  assert.ok(b, 'B bundled map remains available');
  assert.ok(c, 'C bundled map remains available');
  assert.equal(b.seats.length, 7);
  assert.equal(c.seats.length, 32);
  assert.equal(reduced.occupants[b.id + ':1'].data.name, '陳奕愷');
  assert.deepEqual(reduced.occupants[c.id + ':1'].data, { name: '打卡鐘', public: true, publicLabel: '打卡鐘', previous: '' });
}

test('inventory-only live refresh merges the bundle maps and occupants into Sheet rows before render', async () => {
  const store = makeStore();
  let renderedRows;
  const observations = {
    hasPending: () => false,
    stageObservations: async () => ({ rows: [] }),
    canCommitObservations: () => true,
    commitObservations() {},
  };
  const refresh = dualRefresh({
    store,
    identity: () => 'fixture-user',
    editGeneration: () => 0,
    isSafe: () => true,
    isVisible: () => true,
    observations,
    render: () => { renderedRows = store.seatRows; },
  });

  refresh.invalidateInventory();
  await new Promise(resolve => setTimeout(resolve, 950));

  assertAviationSeed(store.seatRows);
  assert.ok(store.seatRows.some(row => row[0] === siteMapRow[0]), 'Sheet rows remain present');
  assert.equal(store.db.seatRows, store.seatRows, 'state and store share the merged inventory snapshot');
  assert.equal(renderedRows, store.seatRows, 'render observes the merged snapshot');
  assert.equal(store.seatReady, true);
  assert.equal(store.seatError, '');
  refresh.stop();
});

test('synchronous shared refresh decorates the snapshot before dualRefresh renders', async () => {
  const store = makeStore();
  let renderedRows;
  const observations = {
    hasPending: () => false,
    stageObservations: async () => ({ rows: [] }),
    canCommitObservations: () => true,
    commitObservations() {},
  };
  const refresh = dualRefresh({
    store,
    identity: () => 'fixture-user',
    editGeneration: () => 0,
    isSafe: () => true,
    isVisible: () => true,
    observations,
    render: () => {
      renderedRows = store.seatRows;
      assertAviationSeed(renderedRows);
    },
  });

  assert.equal(store.commitShared({ rows: [siteMapRow] }), 'committed synchronously');
  assertAviationSeed(store.seatRows);

  store.seatRows = seed.seatRows.slice();
  store.db.seatRows = store.seatRows;
  renderedRows = null;
  assert.equal(await refresh.invalidate(), 'updated');
  assert.ok(renderedRows, 'render ran during the committed refresh');
  assert.equal(store.db.seatRows, store.seatRows);
  refresh.stop();
});
