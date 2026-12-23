import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';import assert from 'node:assert/strict';import test from 'node:test';
function dom(malabar){
  const all=new Set();
  function el(tag='div'){
    const n={tag,className:'',children:[],dataset:{},textContent:'',innerHTML:'',lang:'',parent:null,offsetWidth:1920,offsetHeight:malabar?102:88,
      setAttribute(){},append(...xs){for(const x of xs){x.parent=n;n.children.push(x);}},
      remove(){if(n.parent)n.parent.children.splice(n.parent.children.indexOf(n),1);n.parent=null;},
      cloneNode(){const c=el(n.tag);c.className=n.className;c.textContent=n.textContent;c.innerHTML=n.innerHTML;c.lang=n.lang;c.dataset={...n.dataset};for(const k of n.children)c.append(k.cloneNode());return c;},
      querySelectorAll(q){return find(n,q);},querySelector(q){return find(n,q)[0]||null;}};
    all.add(n);return n;
  }
  const has=(n,c)=>n.className.split(' ').includes(c);
  function walk(n,out=[]){for(const k of n.children){out.push(k);walk(k,out);}return out;}
  function find(scope,q){
    const out=[];
    for(const part of q.split(',').map(s=>s.trim())){
      const bits=part.split(' ').map(s=>s.replace('.',''));
      for(const k of walk(scope)){
        if(!has(k,bits.at(-1)))continue;
        if(bits.length===1){out.push(k);continue;}
        let p=k.parent,ok=false;while(p){if(has(p,bits[0])){ok=true;break;}p=p.parent;}
        if(ok)out.push(k);
      }
    }
    return out;
  }
  const root=el(),top=el(),bottom=el(),rerun=el(),pill=el();
  top.className='top-zone';bottom.className='bottom-zone';rerun.className='rerun';pill.className='pill';
  bottom.offsetHeight=malabar?78:96;
  root.append(top,bottom);top.append(rerun);bottom.append(pill);
  const document={documentElement:root,createElement:el,
    querySelector(q){return q==='#stage'?(malabar?root:null):q.includes('top')?top:bottom},
    querySelectorAll(q){return q.includes('rerun')?[rerun,pill]:find(root,q)}};
  return {document,root,top,find};
}
function checkSeason(source,malabar){
  const d=dom(malabar);let now=0;const timers={};
  runInNewContext(source,{document:d.document,window:{addEventListener(){}},location:{search:''},URLSearchParams,Math,
    Date:class extends Date{static now(){return now}},setInterval(fn,ms){timers[ms]=fn}});
  const titles=()=>d.find(d.root,'.season-title');
  const text=(t,c)=>d.find(t,'.'+c)[0].textContent;
  for(const [date,season,main,sub] of [
    ['2026-11-30T18:29:59Z'],
    ['2026-11-30T18:30:00Z','christmas','Merry Christmas','ക്രിസ്മസ് ആശംസകൾ'],
    ['2026-12-25T18:29:59Z','christmas','Merry Christmas'],
    ['2026-12-25T18:30:00Z','newyear','Countdown to 2027','6 days to go'],
    ['2026-12-31T12:00:00Z','newyear','Countdown to 2027','06:30:00 to go'],
    ['2026-12-31T18:30:00Z','newyear','Happy New Year 2027','പുതുവത്സരാശംസകൾ'],
    ['2027-01-02T18:29:59Z','newyear','Happy New Year 2027'],
    ['2027-01-02T18:30:00Z'],
    ['2027-11-30T18:30:00Z','christmas','Merry Christmas']]){
    now=Date.parse(date);timers[15000]();timers[15000]();timers[1000]();
    assert.equal(d.root.dataset.festive,season,date);
    assert.equal(d.find(d.root,'.festive-layer').length,season?2:0,'one art layer per bar');
    assert.equal(titles().length,season?(malabar?1:2):0,'greeting placed once per spot');
    if(!season)continue;
    for(const t of titles()){assert.equal(text(t,'st-main'),main);if(sub)assert.equal(text(t,'st-sub'),sub);}
    if(malabar)assert.equal(d.find(d.root,'.st-lamp').length,season==='christmas'?2:0,'star lanterns only at Christmas');
  }
  now=Date.parse('2026-12-31T18:29:50Z');timers[15000]();timers[1000]();
  assert.equal(text(titles()[0],'st-sub'),'00:00:10 to go','countdown ticks every second');
  now+=5000;timers[1000]();
  assert.equal(text(titles()[0],'st-sub'),'00:00:05 to go');
  assert.equal(text(titles()[0],'st-main'),'5','the last ten seconds count down in the title');
  if(malabar)assert.equal(d.root.dataset.moment,'midnight','the countdown takes over the top bar');
  now+=6000;timers[1000]();
  assert.equal(text(titles()[0],'st-main'),'Happy New Year 2027','midnight switches the greeting at once');
  now+=200000;timers[1000]();
  assert.equal(d.root.dataset.moment,undefined,'the top bar is released after the finale');
}
const source=readFileSync('season.js','utf8');
test('seasonal overlays: IST dates, greetings, countdown and cleanup',()=>{checkSeason(source,true);checkSeason(source,false);});
