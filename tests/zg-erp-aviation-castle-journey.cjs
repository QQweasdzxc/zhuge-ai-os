const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const seed = require('../ZG-ERP/erp-location-seed.js');

const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'docs/qa/aviation-castle-pr');
fs.mkdirSync(evidence, { recursive: true });

async function makePage(browser, width, height, mode) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width < 700 ? 2 : 1, isMobile: width < 700, hasTouch: width < 700 });
  page.errors = [];
  page.on('pageerror', error => page.errors.push(error.message));
  page.networkWrites = 0;
  await page.route('**/*', async route => {
    const request = route.request();
    if (request.method() !== 'GET') {
      page.networkWrites++;
      return route.abort();
    }
    const url = new URL(request.url());
    let file = path.join(root, url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname);
    if (!fs.existsSync(file)) return route.fulfill({ body: '' });
    if (file.endsWith('erp-auth.js')) {
      return route.fulfill({ contentType: 'application/javascript', body: 'window.ErpAuth={state:()=>({status:"ready",generation:1,identity:{email:"fixture@example.invalid"}}),ready:Promise.resolve(true)};' });
    }
    if (file.endsWith('erp-private-updates.js')) {
      return route.fulfill({ contentType: 'application/javascript', body: 'window.ErpUpdateCandidate=null;' });
    }
    let body = fs.readFileSync(file, 'utf8');
    if (file.endsWith('erp-data.js')) {
      body = body.replace('const DATA_BACKEND="sheets"', 'const DATA_BACKEND="mock"')
        .replace('isMock:DATA_BACKEND==="mock"', 'isMock:false') + ';ZgErpData.store.init=async()=>ZgErpData.store.state();';
    }
    if (file.endsWith('erp-app.js')) {
      body = body.replace(/\}\)\(\);\s*$/, ';window.aviationAudit={S,geoUI,seatUI,locationPicker,render,store,observationTarget,fieldObservation,scan};})();');
    }
    const contentType = file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.json') ? 'application/json' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.png') ? 'image/png' : 'text/html';
    return route.fulfill({ body, contentType });
  });
  await page.goto(`https://fixture.invalid/ZG-ERP/${mode ? `?mode=${mode}` : ''}`);
  await page.waitForFunction(() => window.aviationAudit);
  await page.waitForTimeout(150);
  return page;
}

async function snap(page, name) {
  assert.doesNotMatch(await page.locator('body').innerText(), /正式|月報/, 'target screens must not use the prohibited terms');
  await page.waitForTimeout(120);
  if (page.viewportSize().width < 700) await page.addStyleTag({ content: 'nav.workspace-nav{position:static!important;inset:auto!important}' });
  await page.screenshot({ path: path.join(evidence, `${name}.png`), fullPage: true });
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pages = [];
  try {
    const desktop = await makePage(browser, 1440, 1000, '');
    pages.push(desktop);
    await desktop.evaluate(() => { aviationAudit.S.dtab = 'geo'; aviationAudit.render(); });
    await desktop.locator('.geo-view').waitFor();
    await desktop.locator('[data-a="geo"][data-v="go:city:taoyuan"]').click();
    assert.match(await desktop.locator('.geo-view').innerText(), /桃園市[\s\S]*蘆竹/);
    await snap(desktop, 'desktop-taoyuan-city');
    await desktop.locator('[data-a="geo"][data-v="go:site:桃園蘆竹"]').click();
    assert.match(await desktop.locator('.geo-view').innerText(), /蘆竹[\s\S]*航空城堡/);
    assert.doesNotMatch(await desktop.locator('.geo-view h3').first().innerText(), /桃園蘆竹/);
    await snap(desktop, 'desktop-luzhu-site');
    await desktop.locator('[data-a="geo"][data-v="go:building:航空城堡"]').click();
    assert.match(await desktop.locator('.geo-view').innerText(), /A 區 · 1F大門口[\s\S]*V 區 · 13F\(全\)/);
    await snap(desktop, 'desktop-aviation-areas');
    await desktop.getByRole('button', { name: /B 區 · 小辦公室/ }).click();
    assert.match(await desktop.locator('.geo-view').innerText(), /B-01[\s\S]*陳奕愷[\s\S]*B-07[\s\S]*陳冠享/);
    await snap(desktop, 'desktop-b-seats');
    await desktop.locator('[data-a="geo"][data-v="go:building:航空城堡"]').click();
    await desktop.getByRole('button', { name: /C 區 · 大辦公室/ }).click();
    assert.match(await desktop.locator('.geo-view').innerText(), /C-01[\s\S]*打卡鐘[\s\S]*C-32/);
    await snap(desktop, 'desktop-c-seats');

    const mobile = await makePage(browser, 390, 844, 'phone');
    pages.push(mobile);
    await mobile.evaluate(() => { Object.assign(aviationAudit.S, { mode: 'phone', screen: 'seats', dash: false, scanCity: '', scanBuilding: '', site: '', zone: '' }); aviationAudit.render(); });
    await mobile.locator('.location-picker').waitFor();
    await mobile.locator('[data-a="location-city"][data-v="桃園"]').click();
    assert.match(await mobile.locator('.location-picker').innerText(), /蘆竹/);
    await snap(mobile, 'mobile-taoyuan-city');
    await mobile.locator('[data-a="location-site"][data-v="桃園蘆竹"]').click();
    assert.match(await mobile.locator('.location-picker').innerText(), /航空城堡/);
    assert.match(await mobile.locator('.location-steps').innerText(), /建築/);
    await snap(mobile, 'mobile-luzhu-site');
    await mobile.locator('[data-a="location-building"][data-v="航空城堡"]').click();
    assert.match(await mobile.locator('.location-picker').innerText(), /A 區 · 1F大門口[\s\S]*V 區 · 13F\(全\)/);
    await snap(mobile, 'mobile-aviation-areas');
    await mobile.getByRole('button', { name: /B 區 · 小辦公室/ }).click();
    await mobile.waitForFunction(() => document.body.innerText.includes('B-01') && document.body.innerText.includes('陳奕愷'));
    assert.match(await mobile.locator('.phone').innerText(), /B-01[\s\S]*陳奕愷[\s\S]*B-07[\s\S]*陳冠享/);
    await snap(mobile, 'mobile-b-seats');
    await mobile.getByRole('button', { name: /C 區 · 大辦公室/ }).click();
    await mobile.waitForFunction(() => document.body.innerText.includes('C-01') && document.body.innerText.includes('打卡鐘'));
    assert.match(await mobile.locator('.phone').innerText(), /C-01[\s\S]*打卡鐘/);
    await snap(mobile, 'mobile-c-seats');

    await mobile.evaluate(() => {
      const firstArea=ErpLocationSeed.zones.find(zone=>zone.code==='A');
      Object.assign(aviationAudit.S,{mode:'phone',screen:'seats',dash:false,site:ErpLocationSeed.site,zone:firstArea.key,scanCity:'桃園',scanBuilding:ErpLocationSeed.building,sess:null});
      aviationAudit.store.joinSharedSession=async site=>({id:'AREA-SESSION',site,closed:false});
      aviationAudit.render();
    });
    await mobile.locator('[data-a="start-zone"]').click();
    await mobile.waitForFunction(()=>aviationAudit.S.screen==='scan'&&aviationAudit.S.sess?.id==='AREA-SESSION');
    assert.deepEqual(await mobile.evaluate(()=>{const target=aviationAudit.observationTarget();return{kind:target?.kind,map:target?.map,site:target?.site,zone:target?.zone,seat:target?.seat,inputEpoch:target?.inputEpoch}}),{kind:'area',map:'area:aviation-castle-a-v1',site:seed.site,zone:seed.zones[0].key,seat:'整區',inputEpoch:''});
    await mobile.locator('[data-observation-action="new"]').click();
    await mobile.waitForFunction(()=>document.body.innerText.includes('原位置 整區'));
    assert.match(await mobile.locator('.phone').innerText(),/沒有QR，記錄這台設備[\s\S]*原位置 整區/);
    await mobile.evaluate(() => {
      aviationAudit.fieldObservation.isDuplicate=()=>false;
      aviationAudit.fieldObservation.capture=(raw,context)=>{window.areaCapture={raw,target:context.seatTarget};};
      aviationAudit.scan('ASSET-1',null,{scanSource:'vendor',scanRaw:'AREA-VENDOR-1',scanFormat:'Code128'});
    });
    assert.deepEqual(await mobile.evaluate(()=>({raw:areaCapture.raw,kind:areaCapture.target.kind,map:areaCapture.target.map,site:areaCapture.target.site,zone:areaCapture.target.zone,seat:areaCapture.target.seat})),{raw:'AREA-VENDOR-1',kind:'area',map:'area:aviation-castle-a-v1',site:seed.site,zone:seed.zones[0].key,seat:'整區'});
    await snap(mobile, 'mobile-area-observation-target');

    for (const page of pages) {
      assert.equal(page.networkWrites, 0, 'the isolated walkthrough must not send data writes');
      assert.deepEqual(page.errors, [], 'the walkthrough must not raise browser errors');
    }
    console.log(`Aviation Castle desktop/mobile journey PASS; screenshots: ${evidence}`);
  } finally {
    await Promise.all(pages.map(page => page.close()));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
