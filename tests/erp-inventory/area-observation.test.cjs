const {test}=require('node:test'),a=require('node:assert/strict'),{randomUUID}=require('crypto'),fixture=require('../erp-reinput/reinput-fixture.cjs'),seed=require('../../ZG-ERP/erp-location-seed.js');

test('area-level QR and no-QR observations save with the canonical area target',async()=>{
 const area=seed.areaTargets[0],sessions=[['SESSION',area.site,'','','','','','','','','進行中','','','erp-shared-round-v1']],observations=[],scanDb={assets:[],sessions,records:[],seats:[]},f=await fixture({sessions,observations,scanDb});
 const url='https://fixture.invalid/?'+new URLSearchParams({action:'field-observation',tab:'現場觀察'});
 for(const [labelStatus,scanRaw] of [['有QR','AREA-QR-1'],['沒有QR','']]){
  const input={observationId:randomUUID(),inputEpoch:'',sessionId:'SESSION',zone:area.zone,seatTarget:{...area},labelStatus,scanRaw,serial:'',model:'',note:'',capturedAt:new Date().toISOString(),localAccount:'fixture@example.invalid'};
  const response=await f.request(url,'POST',input),body=await response.json();
  a.equal(response.status,200,JSON.stringify(body));a.equal(body.ok,true);a.equal(body.row[3],area.zone);a.equal(body.row[4],area.map);a.equal(body.row[5],'整區');a.equal(body.row[6],labelStatus);
 }
 a.equal(observations.length,2);a.equal(f.writes(),2);
 const forged={observationId:randomUUID(),inputEpoch:'',sessionId:'SESSION',zone:area.zone,seatTarget:{...area,map:'area:forged-v1'},labelStatus:'沒有QR',scanRaw:'',serial:'',model:'',note:'',capturedAt:new Date().toISOString(),localAccount:'fixture@example.invalid'};
 const rejected=await f.request(url,'POST',forged),body=await rejected.json();a.equal(rejected.status,409);a.equal(body.error.code,'OBSERVATION_AREA_INVALID');a.equal(observations.length,2);a.equal(f.writes(),2);
});
