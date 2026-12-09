const {test}=require('node:test');
const assert=require('node:assert/strict');
const fixture=require('../erp-reinput/reinput-fixture.cjs');
const seed=require('../../ZG-ERP/erp-location-seed.js');

test('shared session accepts the bundled aviation site when the position sheet is empty',async()=>{
 const sessions=[],observations=[],siteRows=[];
 const f=await fixture({sessions,observations,siteRows});
 const response=await f.request('https://fixture.invalid/?tab='+encodeURIComponent('盤點場次')+'&action=shared-session','POST',{site:seed.site});
 const body=await response.json();

 assert.equal(response.status,200);
 assert.equal(body.ok,true);
 assert.equal(body.row[1],seed.site);
 assert.equal(body.row[10],'進行中');
 assert.equal(body.row[13],'erp-shared-round-v1');
 assert.deepEqual(sessions.map(row=>row[1]),[seed.site]);
 assert.deepEqual(siteRows,[]);
 assert.equal(f.writes(),1);
});
