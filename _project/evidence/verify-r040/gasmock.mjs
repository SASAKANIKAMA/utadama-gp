import vm from 'node:vm'; import fs from 'node:fs';
const src = fs.readFileSync('/home/user/utadama-gp/_project/gas/hakkutsu-stats.gs','utf8');
let NOW = Date.UTC(2027,0,1,14,0,0); // JST 23:00 2027-01-01
const R=[]; const ok=(n,c,d)=>R.push([c?'PASS':'FAIL',n,c?'':JSON.stringify(d)?.slice(0,500)]);
function env(listItems){
  const store=new Map();
  const cache={get:k=>{const e=store.get(k);return (!e||e.exp<=NOW)?null:e.v},put:(k,v,s)=>store.set(k,{v:String(v),exp:NOW+s*1000}),remove:k=>store.delete(k)};
  const sheets={}; const calls=[]; const triggers=[]; let tz='America/Los_Angeles';
  function sheet(name){const data=[];let filter=null;const s={name,data,
    getLastRow:()=>{let n=data.length;while(n>0&&(!data[n-1]||data[n-1].every(v=>v===''||v==null)))n--;return n},getMaxRows:()=>1000,
    clearContents(){data.length=0;return s},
    getRange:(r,c,nr=1,nc=1)=>({
      setValues(v){if(v.length!==nr||v.some(x=>x.length!==nc))throw new Error('size mismatch '+name);for(let i=0;i<nr;i++){data[r-1+i]=data[r-1+i]||[];for(let j=0;j<nc;j++)data[r-1+i][c-1+j]=v[i][j];}return this},
      getValues(){const o=[];for(let i=0;i<nr;i++){o.push([]);for(let j=0;j<nc;j++)o[i].push((data[r-1+i]||[])[c-1+j]??'');}return o},
      setValue(v){data[r-1]=data[r-1]||[];data[r-1][c-1]=v;return this},getValue(){return (data[r-1]||[])[c-1]??''},
      setFontWeight(){return this},setNumberFormat(){return this},createFilter(){if(filter)throw new Error('filter exists');filter={};return filter}}),
    setFrozenRows(){},setColumnWidth(){},getFilter:()=>filter};return s;}
  const ss={getSheetByName:n=>sheets[n]||null,insertSheet:n=>{if(sheets[n])throw new Error('dup sheet');return (sheets[n]=sheet(n))},getSpreadsheetTimeZone:()=>tz,setSpreadsheetTimeZone:t=>{tz=t}};
  const ctx={console:{log(){},error(){}},JSON,Math,Date:class extends Date{constructor(...a){a.length?super(...a):super(NOW)}},Object,Array,String,Number,isNaN,
    CacheService:{getScriptCache:()=>cache},
    SpreadsheetApp:{getActiveSpreadsheet:()=>ss,openById(){calls.push('openById')},openByUrl(){calls.push('openByUrl')},getUi(){throw new Error('no ui')}},
    UrlFetchApp:{fetch:(u)=>{calls.push('fetch:'+u);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({items:listItems})}}},
    LockService:{getScriptLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}})},
    ScriptApp:{getProjectTriggers:()=>triggers,newTrigger:h=>({timeBased:()=>({everyHours:n=>({create:()=>{triggers.push({getHandlerFunction:()=>h,n})}})})})},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({t,setMimeType(){return this}})},
  };
  vm.createContext(ctx); vm.runInContext(src+';HK_LIST_URL="https://example.invalid/exec";',ctx);
  return {ctx,sheets,calls,triggers,get tz(){return tz},post:o=>ctx.doPost({postData:{contents:typeof o==='string'?o:JSON.stringify(o)}}).t,
    row:u=>{const r=sheets['集計']?.data.find(x=>x[0]===u);return r?{v:r[2],l:r[3]}:null},
    plays:()=>Math.max(0,(sheets['再生ログ']?.getLastRow()||0)-1)};
}
const Y=i=>'https://www.youtube.com/watch?v='+('w'+i).padEnd(11,'q');
const D=i=>'devid-'+String(i).padStart(18,'0');
const items=[{url:Y(1),name:'A',x:''},{url:Y(2),name:'B',x:''},{url:'https://www.nicovideo.jp/watch/sm123',name:'C',x:''}];
let E=env(items);
E.ctx.setupStats();
ok('setup: 4 sheets',['集計','これ好きログ','再生ログ','視聴者サマリー'].every(n=>E.sheets[n]),Object.keys(E.sheets));
ok('setup: trigger 1',E.triggers.length===1); ok('setup: tz Tokyo',E.tz==='Asia/Tokyo');
// repeats within 10 min
E.post({t:'view',u:Y(1),d:D(1)}); NOW+=60e3; E.post({t:'view',u:Y(1),d:D(1)}); NOW+=60e3; E.post({t:'view',u:Y(1),d:D(1)});
ok('10分以内の繰り返しも再生ログに3行',E.plays()===3,E.plays());
ok('集計の表示回数は1（10分ルール）',E.row(Y(1)).v===1,E.row(Y(1)));
NOW+=600e3; E.post({t:'view',u:Y(1),d:D(1)}); ok('10分後は表示回数2・ログ4',E.row(Y(1)).v===2&&E.plays()===4,[E.row(Y(1)),E.plays()]);
// unlisted / malformed
const p0=E.plays();
for(const b of [{t:'view',u:Y(99),d:D(1)},{t:'view',u:Y(1),d:'x'},{t:'view',u:Y(1),d:D(1),extra:1},'zzz']) E.post(b);
ok('リスト外・形違いは再生ログに記録されない',E.plays()===p0,E.plays());
// rate
NOW=Math.ceil(NOW/60000)*60000+1000;
for(let i=0;i<35;i++)E.post({t:'view',u:Y(2),d:D(9)});
ok('レート超過分（31回目以降）は再生ログに記録されない',E.plays()===p0+30,E.plays()-p0);
// like into play log? no
const p1=E.plays(); E.post({t:'like',u:Y(2),d:D(3)}); ok('like は再生ログに入らない',E.plays()===p1);
// setupStats twice
const snap=JSON.stringify(Object.fromEntries(Object.entries(E.sheets).filter(([k])=>k!=='視聴者サマリー').map(([k,v])=>[k,v.data])));
let err=null; try{E.ctx.setupStats()}catch(e){err=String(e)}
const snap2=JSON.stringify(Object.fromEntries(Object.entries(E.sheets).filter(([k])=>k!=='視聴者サマリー').map(([k,v])=>[k,v.data])));
ok('setupStats 2回目: エラーなし・データ不変・トリガー1つ',!err&&snap===snap2&&E.triggers.length===1&&Object.keys(E.sheets).length===4,{err,t:E.triggers.length});
// doGet
const g=E.ctx.doGet().t; const go=JSON.parse(g);
ok('doGet キーは low,updated のみ',Object.keys(go).sort().join()==='low,updated',go);
ok('doGet に端末ID・数字なし',!/devid-/.test(g)&&!/\d/.test(JSON.stringify(go.low).replace(/https:[^"]*/g,'')),g);
ok('openById/openByUrl 呼ばれず外部は HK_LIST_URL のみ',E.calls.every(c=>c==='fetch:https://example.invalid/exec'),E.calls);

// ---- updateViewerSummary 手計算比較：端末4台・作品3つ・再生10回、JST 日付境界を跨ぐ
{
  const F=env(items); F.ctx.setupStats();
  const A=Y(1),B=Y(2),C='https://www.nicovideo.jp/watch/sm123';
  const T=(h,m)=>new Date(Date.UTC(2027,0,1,h,m)); // UTC; JST=+9 -> 15:00 UTC = 2027-01-02 00:00 JST
  const plays=[
    [T(14,0),A,D(1)],[T(14,10),A,D(1)],[T(14,20),B,D(1)],   // d1: JST 1/1 23:00-23:20
    [T(14,50),A,D(2)],[T(15,5),A,D(2)],                     // d2: 1/1 23:50, 1/2 00:05
    [T(15,30),B,D(3)],[T(15,40),C,D(3)],[T(16,0),A,D(3)],   // d3: 1/2
    [T(16,30),B,D(4)],[T(14,59),C,D(4)],                    // d4: 1/2 01:30, 1/1 23:59
  ];
  const pl=F.sheets['再生ログ']; plays.forEach((r,i)=>pl.data[i+1]=r);
  const lk=F.sheets['これ好きログ']; lk.data[1]=[T(14,1),A,D(1)]; lk.data[2]=[T(16,1),B,D(1)]; lk.data[3]=[T(16,2),C,D(4)];
  const sm=F.sheets['集計']; sm.data[1]=[A,'A',0,0,'']; sm.data[2]=[B,'B',0,0,'']; sm.data[3]=[C,'C',0,0,''];
  const s=F.ctx.updateViewerSummary();
  // hand: perDev d1=3,d2=2,d3=3,d4=2 -> viewers 4, total 10, avg 2.5, median (2,2,3,3)->2.5, likeDevices 2
  ok('全体: viewers=4 plays=10 avg=2.5 median=2.5 likeDev=2',s.viewers===4&&s.plays===10&&s.avgPerViewer===2.5&&s.medianPerViewer===2.5&&s.likeDevices===2,s);
  // works: A plays 5 (d1x2,d2x2,d3) uniq 3 rep 5/3; B 3 (d1,d3,d4) uniq3 rep1; C 2 (d3,d4) uniq 2 rep 1
  const w=Object.fromEntries(s.works.map(x=>[x.url,x]));
  ok('作品A: 5再生/3人/1.667',w[A].plays===5&&w[A].viewers===3&&Math.abs(w[A].repeat-5/3)<1e-9,w[A]);
  ok('作品B: 3/3/1',w[B].plays===3&&w[B].viewers===3&&w[B].repeat===1,w[B]);
  ok('作品C: 2/2/1',w[C].plays===2&&w[C].viewers===2&&w[C].repeat===1,w[C]);
  ok('作品の並び A,B,C',s.works.map(x=>x.url).join()===[A,B,C].join());
  // days JST: 1/1: rows T14:00,14:10,14:20(d1),14:50(d2),14:59(d4) => plays5 viewers3(d1,d2,d4); 1/2: 15:05(d2),15:30,15:40,16:00(d3),16:30(d4) => 5 plays, viewers 3(d2,d3,d4)
  ok('日別: 2027-01-01 3人5再生 / 2027-01-02 3人5再生',JSON.stringify(s.days)===JSON.stringify([{day:'2027-01-01',viewers:3,plays:5},{day:'2027-01-02',viewers:3,plays:5}]),s.days);
  const sh=F.sheets['視聴者サマリー'].data;
  ok('シート B3..B7 = 4,10,2.5,2.5,2',[2,3,4,5,6].map(i=>sh[i][1]).join()==='4,10,2.5,2.5,2',sh.slice(0,7));
  ok('シート D2 行 = A,A,5,3',sh[1][3]===A&&sh[1][4]==='A'&&sh[1][5]===5&&sh[1][6]===3,sh[1]);
  ok('シート J2..L3',sh[1].slice(9,12).join()==='2027-01-01,3,5'&&sh[2].slice(9,12).join()==='2027-01-02,3,5',[sh[1],sh[2]]);
  // rerun with fewer rows → no stale
  pl.data.length=2; const s2=F.ctx.updateViewerSummary();
  {const d=F.sheets['視聴者サマリー'].data; ok('書き直しで古い行が残らない（日別は1日だけ・作品は3行）',s2.plays===1&&d.length===7&&d[1][9]==='2027-01-01'&&(d[2][9]===undefined)&&(d[4]?.[3]===undefined),d);}
}
console.log(R.map(r=>r.join('  ')).join('\n')); console.log(R.filter(r=>r[0]==='PASS').length+'/'+R.length);
