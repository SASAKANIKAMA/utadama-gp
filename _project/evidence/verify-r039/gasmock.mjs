import vm from 'node:vm'; import fs from 'node:fs';
const src = fs.readFileSync('/home/user/utadama-gp/_project/gas/hakkutsu-stats.gs','utf8');
let NOW = Date.UTC(2027,0,1,0,0,0);
const results=[]; const ok=(n,c,d)=>results.push([c?'PASS':'FAIL',n,c?'':JSON.stringify(d)]);
function env(listItems){
  const store=new Map(); // key -> {v, exp}
  const cache={get:k=>{const e=store.get(k);if(!e||e.exp<=NOW)return null;return e.v},put:(k,v,s)=>store.set(k,{v:String(v),exp:NOW+s*1000}),remove:k=>store.delete(k)};
  const sheets={}; let fetches=0; let lockFail=false;
  function sheet(name){const data=[];const s={name,data,
    getLastRow:()=>data.length,getMaxRows:()=>1000,
    getRange:(r,c,nr=1,nc=1)=>({
      setValues(v){for(let i=0;i<nr;i++){data[r-1+i]=data[r-1+i]||[];for(let j=0;j<nc;j++)data[r-1+i][c-1+j]=v[i][j];}return this},
      getValues(){const o=[];for(let i=0;i<nr;i++){o.push([]);for(let j=0;j<nc;j++)o[i].push((data[r-1+i]||[])[c-1+j]??'');}return o},
      setValue(v){data[r-1]=data[r-1]||[];data[r-1][c-1]=v;return this},getValue(){return (data[r-1]||[])[c-1]??''},
      setFontWeight(){return this},createFilter(){s.f=1}}),
    setFrozenRows(){},setColumnWidth(){},getFilter:()=>s.f};return s;}
  const calls=[];
  const ctx={console:{log(){},error(){}},JSON,Math,Date:class extends Date{constructor(...a){a.length?super(...a):super(NOW)}},Object,Array,String,Number,
    CacheService:{getScriptCache:()=>cache},
    SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,insertSheet:n=>(sheets[n]=sheet(n))}),openById(){calls.push('openById')},openByUrl(){calls.push('openByUrl')}},
    UrlFetchApp:{fetch:(u)=>{fetches++;calls.push('fetch:'+u);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({items:listItems})}}},
    LockService:{getScriptLock:()=>({tryLock:()=>!lockFail,waitLock(){},releaseLock(){}})},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({t,setMimeType(){return this}})},
  };
  vm.createContext(ctx); vm.runInContext(src+';HK_LIST_URL="https://example.invalid/exec";',ctx);
  return {ctx,sheets,calls,get fetches(){return fetches},setLockFail(v){lockFail=v},post:o=>ctx.doPost({postData:{contents:typeof o==='string'?o:JSON.stringify(o)}}).t,
    row:u=>{const s=sheets['集計'];const r=s&&s.data.find(x=>x[0]===u);return r?{v:r[2],l:r[3]}:null}};
}
const Y=i=>'https://www.youtube.com/watch?v='+('v'+i).padEnd(11,'x');
const items=[{url:Y(1),name:'A',x:''},{url:Y(2),name:'B',x:''},{url:'https://www.nicovideo.jp/watch/sm9',name:'C',x:''}];
const D=i=>'dev-'+String(i).padStart(20,'0');
let E=env(items);
// like dup
let r=[E.post({t:'like',u:Y(1),d:D(1)}),E.post({t:'like',u:Y(1),d:D(1)})];
NOW+=7*3600e3; E.post({t:'like',u:Y(1),d:D(1)});
ok('like dup counted once (incl after 7h cache expiry)',E.row(Y(1)).l===1,E.row(Y(1)));
ok('doPost returns exactly {"ok":true}',r.every(x=>x==='{"ok":true}'),r);
E.post({t:'like',u:Y(1),d:D(2)}); ok('other device like counts',E.row(Y(1)).l===2,E.row(Y(1)));
// view 10min
E.post({t:'view',u:Y(2),d:D(1)}); NOW+=599e3; E.post({t:'view',u:Y(2),d:D(1)});
ok('view within 599s not counted',E.row(Y(2)).v===1,E.row(Y(2)));
NOW+=2e3; E.post({t:'view',u:Y(2),d:D(1)}); ok('view after 601s counted',E.row(Y(2)).v===2,E.row(Y(2)));
// unlisted
const before=JSON.stringify(E.sheets['集計'].data);
for(const b of [{t:'view',u:Y(99),d:D(1)},{t:'view',u:Y(1)+'&t=1',d:D(1)},{t:'view',u:Y(1),d:'short'},{t:'x',u:Y(1),d:D(1)},{t:'view',u:Y(1),d:D(1),n:'name'},'not json','[1]'])E.post(b);
ok('unlisted/malformed dropped (no new rows/counts)',JSON.stringify(E.sheets['集計'].data)===before,E.sheets['集計'].data.length);
// rate
NOW+=60e3*10; NOW=Math.ceil(NOW/60000)*60000;
const many=Array.from({length:40},(_,i)=>({url:Y(100+i),name:'n',x:''}));
E=env(many); for(let i=0;i<40;i++)E.post({t:'view',u:Y(100+i),d:D(5)});
const tot=E.sheets['集計'].data.reduce((s,x)=>s+(Number(x[2])||0),0); ok('rate limit 30/min per device',tot===30,tot);
E.post({t:'view',u:Y(100),d:D(6)}); ok('other device unaffected',E.row(Y(100)).v===2,E.row(Y(100)));
NOW+=60e3; E.post({t:'view',u:Y(139),d:D(5)}); ok('next minute accepted',E.row(Y(139))&&E.row(Y(139)).v===1,E.row(Y(139)));
// lock fail
E.setLockFail(true); const b2=JSON.stringify(E.sheets['集計'].data); const rv=E.post({t:'view',u:Y(120),d:D(7)}); ok('lock fail -> nothing, ok',rv==='{"ok":true}'&&JSON.stringify(E.sheets['集計'].data)===b2);
// doGet
const g=JSON.parse(E.ctx.doGet().t); ok('doGet keys only updated,low',Object.keys(g).sort().join()==='low,updated',Object.keys(g));
ok('doGet low are strings (URLs)',g.low.every(u=>typeof u==='string'&&/^https:/.test(u)));
ok('doGet body has no numbers outside updated', !/\d/.test(JSON.stringify(g.low).replace(/https:[^"]*/g,'')));
ok('GAS: no openById/openByUrl called; only fetch to HK_LIST_URL',E.calls.every(c=>c==='fetch:https://example.invalid/exec'),E.calls);
console.log(results.map(r=>r.join('  ')).join('\n'));
console.log(results.filter(r=>r[0]==='PASS').length+'/'+results.length);
