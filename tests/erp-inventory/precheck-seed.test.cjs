const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const crypto=require('node:crypto');
const seed=require('../../ZG-ERP/erp-location-seed.js');
const seatMapCore=require('../../supabase/functions/zg-ledger-bridge/seat-map-core.js');

test('B/C blocked observation resumes after reading bundled seat maps',async()=>{
 const zone=seed.zones.find(item=>item.code==='B');
 const mapId='aviation-castle-b-v1';
 const sessionId='session-retry-bundled-seat';
 const observationId='observation-retry-bundled-seat';
 const target={map:mapId,site:seed.site,seat:3};
 const seatCoreContext={ErpSeatMapCore:seatMapCore};
 vm.createContext(seatCoreContext);
 vm.runInContext(fs.readFileSync(require.resolve('../../ZG-ERP/erp-seat-core.js'),'utf8'),seatCoreContext);
 const entry={entity:observationId,payload:{values:{
  observationId,sessionId,zone:zone.key,seatTarget:target,inputEpoch:'',labelStatus:'有QR',scanRaw:'B-03-QR',
  serial:'',model:'',note:'',capturedAt:new Date().toISOString(),state:'blocked',precheckUnsent:true,
  precheckResumeAfter:0,localAccount:'fixture@example.invalid',autoCapture:true,
 }}};
 const drafts={
  list:(_account,kind)=>kind==='field-observation'?[entry]:[],
  put:(_account,_kind,_entity,payload)=>{entry.payload=JSON.parse(JSON.stringify(payload));return{saved:true};},
 };
 const readTabs=[];
 const store={seatRows:seed.mergeRows([]),seatReady:true,_readFull:async tab=>{
  readTabs.push(tab);
  if(tab==='盤點場次')return{rows:[[sessionId,seed.site,'','','','','','','','','進行中','','','erp-shared-round-v1']]};
  if(tab==='座位圖')return{rows:[]};
  throw Error('unexpected read '+tab);
 }};
 const context={sessionId,zone:zone.key,seatTarget:target};
 const timers=[];
 const browser={
  navigator:{locks:{request:async(_name,_options,callback)=>callback({})}},
  ErpLocationSeed:seed,
  ErpSeatCore:seatCoreContext.ErpSeatCore,
  ErpPositionInputCore:{reduceInputs:()=>({current:new Map()})},
  crypto,console,Date,
  setTimeout:callback=>{timers.push(callback);return timers.length;},
  clearTimeout:()=>{},
 };
 vm.createContext(browser);
 vm.runInContext(fs.readFileSync(require.resolve('../../ZG-ERP/erp-field-observation.js'),'utf8'),browser);
 const observation=browser.ErpFieldObservation.create({
  store,context:()=>context,drafts,account:()=> 'fixture@example.invalid',render:()=>{},
 });

 await observation.action('retry-precheck',observationId);

 assert.deepEqual(readTabs,['盤點場次','座位圖']);
 assert.equal(entry.payload.values.state,'queued');
 assert.equal(entry.payload.values.precheckUnsent,true);
 assert.equal(entry.payload.values.observationId,observationId);
 assert.equal(timers.length,1);
});
