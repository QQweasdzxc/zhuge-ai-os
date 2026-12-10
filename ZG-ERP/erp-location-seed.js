(function (g) {
  'use strict';

  const SITE = '桃園蘆竹';
  const CITY = '桃園';
  const BUILDING = '航空城堡';
  const ZONES = [
    { code: 'A', label: '1F大門口', seatCount: 1 },
    { code: 'B', label: '小辦公室', seatCount: 7, people: ['陳奕愷', '侯文憲', '陳世銘', '', '黃士鳴', '吳洆豪', '陳冠享'] },
    { code: 'C', label: '大辦公室', seatCount: 32, people: { 7: '潘乙慧', 8: '陳怡安', 9: '游宗霖', 13: '鄭琇文', 15: '羅杰', 16: '歐陽碧霜' }, public: { 1: '打卡鐘' } },
    { code: 'D', label: '大辦公室後機房', seatCount: 1 },
    { code: 'E', label: '1F茶水間', seatCount: 1 },
    { code: 'F', label: '菲律賓教室', seatCount: 1 },
    { code: 'G', label: '印尼教室', seatCount: 1 },
    { code: 'H', label: '泰國教室', seatCount: 1 },
    { code: 'I', label: '越南教室', seatCount: 1 },
    { code: 'J', label: '小倉庫(夾縫)', seatCount: 1 },
    { code: 'K', label: 'B1F茶水間', seatCount: 1 },
    { code: 'L', label: 'B2F全', seatCount: 1 },
    { code: 'B2', label: 'B2F', seatCount: 1 },
    { code: 'M', label: '3F(全)', seatCount: 1 },
    { code: 'N', label: '5F(全)', seatCount: 1 },
    { code: 'O', label: '6F(全)', seatCount: 1 },
    { code: 'P', label: '7F(全)', seatCount: 1 },
    { code: 'Q', label: '8F(全)', seatCount: 1 },
    { code: 'R', label: '9F(全)', seatCount: 1 },
    { code: 'S', label: '10F(全)', seatCount: 1 },
    { code: 'T', label: '11F(全)', seatCount: 1 },
    { code: 'U', label: '12F(全)', seatCount: 1 },
    { code: 'V', label: '13F(全)', seatCount: 1 },
  ];

  const zoneKey = zone => BUILDING + ' / ' + zone.code + ' ' + zone.label;
  const zoneLabel = zone => zone.code + ' 區 · ' + zone.label;
  const zones = ZONES.map(zone => ({ ...zone, key: zoneKey(zone) }));
  const areaTargets = Object.freeze(zones.filter(zone => zone.seatCount === 0).map(zone => Object.freeze({
    kind: 'area',
    map: 'area:aviation-castle-' + zone.code.toLowerCase() + '-v1',
    site: SITE,
    zone: zone.key,
    seat: '整區',
  })));
  const areaTargetForKey = key => areaTargets.find(target => target.zone === key) || null;

  function seatMap(zone) {
    const cols = 2;
    const cellW = 144;
    const cellH = 88;
    const gap = 12;
    const cells = [];
    const seats = [];
    for (let number = 1; number <= zone.seatCount; number++) {
      const row = Math.floor((number - 1) / cols);
      const col = (number - 1) % cols;
      const ref = String.fromCharCode(65 + col) + (row + 1);
      const x = col * (cellW + gap);
      const y = row * (cellH + gap);
      const code = zone.code + '-' + String(number).padStart(2, '0');
      cells.push({ ref, col: col + 1, row: row + 1, x, y, w: cellW, h: cellH, fill: '#f7faf9', ink: '#24302e', bold: true, fontSize: 16, border: { left: 'thin', right: 'thin', top: 'thin', bottom: 'thin' }, text: code });
      seats.push({ number, code, rawLabel: code, ref, x, y, w: cellW, h: cellH, sourceText: '', sourceOccupant: '', occupant: '', nearbySource: [] });
    }
    return { schema: 1, sourceFilename: '航空城堡內建座位配置', sourceSheet: zone.code + '區', width: cols * (cellW + gap) - gap, height: Math.ceil(zone.seatCount / cols) * (cellH + gap) - gap, cells, seats };
  }

  const seatRows = [];
  for (const zone of zones.filter(item => item.seatCount > 0)) {
    const mapId = 'aviation-castle-' + zone.code.toLowerCase() + '-v1';
    seatRows.push(['seed:' + mapId, 'map', mapId, SITE, zone.key, '', '', JSON.stringify(seatMap(zone)), '', '']);
    for (let number = 1; number <= zone.seatCount; number++) {
      const name = Array.isArray(zone.people) ? zone.people[number - 1] : zone.people?.[number];
      const publicLabel = zone.public?.[number];
      if (!name && !publicLabel) continue;
      const id = 'seed:' + mapId + ':seat:' + String(number).padStart(2, '0');
      const data = publicLabel
        ? { name: publicLabel, public: true, publicLabel, previous: '' }
        : { name, previous: '' };
      seatRows.push([id, 'occupant', mapId, SITE, zone.key, number, '', JSON.stringify(data), '', '']);
    }
  }

  function siteEntry() {
    return { name: SITE, zones: zones.map(zone => zone.key) };
  }

  function mergeSite(state) {
    if (!state || !Array.isArray(state.sites)) return state;
    let site = state.sites.find(item => item.name === SITE);
    if (!site) {
      site = siteEntry();
      state.sites.push(site);
    } else {
      site.zones = Array.isArray(site.zones) ? site.zones : [];
      for (const zone of zones) if (!site.zones.includes(zone.key)) site.zones.push(zone.key);
    }
    return state;
  }

  function mergeRows(rows) {
    const input = Array.isArray(rows) ? rows : [];
    const seen = new Set();
    const merged = [];
    for (const row of [...seatRows, ...input]) {
      if (!Array.isArray(row) || !row[0] || seen.has(row[0])) continue;
      seen.add(row[0]);
      merged.push(row);
    }
    return merged;
  }

  function decorate(store, rows) {
    if (!store) return [];
    const state = typeof store.state === 'function' ? store.state() : store.db;
    mergeSite(state);
    const sourceRows = Array.isArray(rows) ? rows : (store.seatRows || state?.seatRows || []);
    store.seatRows = mergeRows(sourceRows);
    if (state && Object.prototype.hasOwnProperty.call(state, 'seatRows')) state.seatRows = store.seatRows;
    return store.seatRows;
  }

  function apply(store) {
    if (!store || store.__aviationCastleSeedInstalled) return store;
    const loadSeatMap = typeof store.loadSeatMap === 'function' ? store.loadSeatMap.bind(store) : null;
    if (loadSeatMap) {
      store.loadSeatMap = async (...args) => {
        await loadSeatMap(...args);
        decorate(store);
        return store.seatRows;
      };
    }
    for (const method of ['commitShared', 'refreshShared']) {
      if (typeof store[method] !== 'function') continue;
      const original = store[method].bind(store);
      store[method] = (...args) => {
        const result = original(...args);
        if (result && typeof result.then === 'function') {
          return result.then(value => {
            decorate(store);
            return value;
          });
        }
        decorate(store);
        return result;
      };
    }
    store.__aviationCastleSeedInstalled = true;
    decorate(store);
    return store;
  }

  const seed = Object.freeze({ site: SITE, city: CITY, building: BUILDING, zones, areaTargets, areaTargetForKey, seatRows, zoneKey, zoneLabel, zoneForKey: key => zones.find(zone => zone.key === key) || null, isSite: site => site === SITE, mergeSite, mergeRows, decorate, siteEntry, apply });
  g.ErpLocationSeed = seed;
  if (typeof module !== 'undefined' && module.exports) module.exports = seed;
})(typeof window !== 'undefined' ? window : globalThis);
