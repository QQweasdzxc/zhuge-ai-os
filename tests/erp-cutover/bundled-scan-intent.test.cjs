const {test}=require('node:test'),a=require('node:assert/strict'),fixture=require('../erp-reinput/reinput-fixture.cjs'),seed=require('../../ZG-ERP/erp-location-seed.js');
const SPREADSHEET='1FHUiBdvWDW9rJ5kv68Pz2AIGE1afzP_e6Fc2uGHM4oc';
const ASSET_HEADER=['資產編號','名稱','型號','序號','據點','區域','保管人','專案','狀態','品牌','產地','類型','製造年份','PO編號','採購日期','啟用日期','保固到期','來源','建立時間','建立人','最後異動時間','使用部門','舊帳記錄鍵','舊帳出處','舊帳快照','資料補入時間','對應座位編號'];

test('scan-intent reads bundled B/C seat maps for unique vendor scans',async()=>{
 const zone=seed.zones.find(item=>item.code==='B').key,site=seed.site,session=Array(14).fill('');session[0]='SESSION';session[1]=site;session[10]='進行中';session[13]='erp-shared-round-v1';
 const asset=Array(26).fill('');asset[0]='ASSET-1';asset[1]='工作站';asset[3]='VENDOR-1';asset[4]=site;asset[5]=zone;asset[8]='使用中';
 const scanDb={assets:[asset],sessions:[session],records:[],seats:[]},sheetIds={'資產':1,'盤點紀錄':2,'座位圖':3};let seatDisplay='';
 const googleFetch=async(url,init={})=>{
  const method=init.method||'GET',address=String(url),decoded=decodeURIComponent(address.split('?')[0]);
  if(method==='GET'&&address.includes('/spreadsheets/'+SPREADSHEET+'?fields='))return new Response(JSON.stringify({sheets:Object.entries(sheetIds).map(([title,sheetId])=>({properties:{title,sheetId}}))}),{status:200});
  if(method==='GET'&&decoded.endsWith('/values/資產!A1:AA1'))return new Response(JSON.stringify({values:[ASSET_HEADER]}),{status:200});
  if(method==='GET'&&decoded.endsWith('/values/資產!AA1:AA10000'))return new Response(JSON.stringify({values:[['對應座位編號'],[seatDisplay]]}),{status:200});
  if(method==='POST'&&address.endsWith('/spreadsheets/'+SPREADSHEET+'/values:batchUpdate')){const batch=JSON.parse(init.body);seatDisplay=batch.data?.[0]?.values?.[0]?.[0]??seatDisplay;return new Response(JSON.stringify({totalUpdatedCells:batch.data?.length||0}),{status:200});}
  if(method==='POST'&&address.endsWith('/spreadsheets/'+SPREADSHEET+':batchUpdate')){
   const batch=JSON.parse(init.body);
   for(const request of batch.requests){
    const append=request.appendCells;if(!append)continue;
    const tab=Object.keys(sheetIds).find(name=>sheetIds[name]===append.sheetId),row=append.rows[0].values.map(cell=>cell.userEnteredValue?.stringValue??cell.userEnteredValue?.numberValue??'');
    if(tab==='資產')scanDb.assets.push(row);else if(tab==='盤點紀錄')scanDb.records.push(row);else if(tab==='座位圖')scanDb.seats.push(row);
   }
   return new Response(JSON.stringify({spreadsheetId:SPREADSHEET,replies:batch.requests.map(()=>({}))}),{status:200});
  }
  throw Error('Unexpected Sheets request: '+method+' '+address);
 };
 const f=await fixture({sessions:[session],observations:[],scanDb,googleFetch,useFixtureReader:true,overrideScanDatabase:false});
 const response=await f.request('https://fixture.invalid/?'+new URLSearchParams({action:'scan-intent',tab:'資產'}),'POST',{sessionId:'SESSION',code:'ASSET-1',zone,seatTarget:{map:'aviation-castle-b-v1',seat:1},scanSource:'vendor',scanRaw:'VENDOR-1',scanFormat:'Code128',localAccount:'fixture@example.invalid'}),body=await response.json();
 a.equal(response.status,200,JSON.stringify(body));a.equal(body.ok,true);a.equal(body.binding[2],'aviation-castle-b-v1');a.equal(body.binding[5],1);a.equal(scanDb.records.length,1);a.equal(scanDb.seats.filter(row=>row[1]==='binding').length,1);
});
