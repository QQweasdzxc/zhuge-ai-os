const test = require('node:test');
const assert = require('node:assert/strict');
const seed = require('../ZG-ERP/erp-location-seed.js');
require('../ZG-ERP/erp-seat-core.js');
const geo = require('../ZG-ERP/erp-geo-overview.js');

const SITE = '桃園蘆竹';
const B_ZONE = '航空城堡 / B 小辦公室';
const C_ZONE = '航空城堡 / C 大辦公室';

function makeStore(sites = []) {
  const db = { sites: sites.map(site => ({ ...site, zones: [...(site.zones || [])] })), assets: [], sessions: [], records: [] };
  const writes = [];
  return {
    db,
    writes,
    seatRows: [],
    state: () => db,
    loadSeatMap: async () => [],
    appendSeatEvent: async row => writes.push(row),
  };
}

test('航空城堡 bundle seed has the 22 supplied areas and does not write seed rows', async () => {
  const st = makeStore([{ name: '台北重北', zones: ['10F'] }]);
  seed.apply(st);
  await st.loadSeatMap();
  assert.deepEqual(seed.zones.map(zone => `${zone.code}=${zone.label}`), [
    'A=1F大門口', 'B=小辦公室', 'C=大辦公室', 'D=大辦公室後機房', 'E=1F茶水間',
    'F=菲律賓教室', 'G=印尼教室', 'H=泰國教室', 'I=越南教室', 'J=小倉庫(夾縫)', 'K=B1F茶水間',
    'L=B2F全', 'B2=B2F', 'M=3F(全)', 'N=5F(全)', 'O=6F(全)', 'P=7F(全)', 'Q=8F(全)',
    'R=9F(全)', 'S=10F(全)', 'T=11F(全)', 'U=12F(全)', 'V=13F(全)',
  ]);
  assert.equal(st.db.sites.filter(site => site.name === SITE).length, 1);
  assert.equal(st.db.sites.find(site => site.name === '台北重北').zones.join(','), '10F');
  const singleSeatZones = seed.zones.filter(zone => !['B', 'C'].includes(zone.code));
  assert.equal(singleSeatZones.length, 21);
  assert.ok(singleSeatZones.every(zone => zone.seatCount === 1));
  assert.deepEqual(seed.areaTargets, []);
  assert.ok(singleSeatZones.every(zone => seed.areaTargetForKey(zone.key) === null));
  const mapRows = st.seatRows.filter(row => row[1] === 'map');
  assert.equal(mapRows.length, 23);
  for (const zone of singleSeatZones) {
    const mapId = `aviation-castle-${zone.code.toLowerCase()}-v1`;
    const row = mapRows.find(item => item[2] === mapId && item[4] === zone.key);
    assert.ok(row, `${zone.code} seed map exists`);
    const map = JSON.parse(row[7]);
    assert.equal(map.seats.length, 1);
    assert.equal(map.seats[0].code, `${zone.code}-01`);
  }
  assert.deepEqual(st.writes, [], 'loading built-in maps must not append to the shared Sheet');
});

test('B and C seat maps retain supplied seat codes, names, and public C-01', () => {
  const st = makeStore();
  seed.apply(st);
  const maps = globalThis.ErpSeatCore.reduce(st.seatRows).maps;
  const b = maps.find(map => map.zone === B_ZONE);
  const c = maps.find(map => map.zone === C_ZONE);
  assert.equal(b.seats.length, 7);
  assert.equal(c.seats.length, 32);
  assert.equal(b.seats[0].code, 'B-01');
  assert.equal(c.seats[0].code, 'C-01');
  const occupants = globalThis.ErpSeatCore.reduce(st.seatRows).occupants;
  assert.equal(occupants[b.id + ':1'].data.name, '陳奕愷');
  assert.equal(occupants[b.id + ':4'], undefined);
  assert.deepEqual(occupants[c.id + ':1'].data, { name: '打卡鐘', public: true, publicLabel: '打卡鐘', previous: '' });
  assert.equal(occupants[c.id + ':7'].data.name, '潘乙慧');
  assert.equal(occupants[c.id + ':32'], undefined);
});

test('single-seat areas render their seeded seat in the map overview', () => {
  const st = makeStore();
  seed.apply(st);
  const ui = geo.create(st, () => {});
  const aZone = seed.zones.find(zone => zone.code === 'A');
  ui.act('go:city:taoyuan');
  ui.act('go:site:' + SITE);
  ui.act('go:building:' + seed.building);
  ui.act('go:office:' + aZone.key);
  assert.match(ui.html(), /A-01/);
  assert.doesNotMatch(ui.html(), /整區盤點 · 無座位|尚未建立座位圖/);
});

test('map overview drills 桃園市 → 蘆竹 → 航空城堡 → areas and people', () => {
  const st = makeStore();
  seed.apply(st);
  const ui = geo.create(st, () => {});
  ui.act('go:city:taoyuan');
  assert.match(ui.html(), /桃園市/);
  assert.match(ui.html(), /蘆竹/);
  ui.act('go:site:桃園蘆竹');
  assert.match(ui.html(), /蘆竹/);
  assert.doesNotMatch(ui.html(), /正式|月報/);
  assert.doesNotMatch(ui.html(), /<h3 class="ptitle">桃園蘆竹<\/h3>/);
  ui.act('go:building:航空城堡');
  assert.match(ui.html(), /A 區 · 1F大門口/);
  assert.match(ui.html(), /V 區 · 13F\(全\)/);
  assert.doesNotMatch(ui.html(), /正式|月報/);
  ui.act('go:office:' + B_ZONE);
  assert.match(ui.html(), /B-01/);
  ui.act('seat:1');
  assert.match(ui.html(), /陳奕愷/);
  ui.act('go:building:航空城堡');
  ui.act('go:office:' + C_ZONE);
  ui.act('seat:1');
  assert.match(ui.html(), /C-01/);
  assert.match(ui.html(), /打卡鐘/);
  assert.doesNotMatch(ui.html(), /正式|月報/);
  ui.act('seat:7');
  assert.match(ui.html(), /潘乙慧/);
});
