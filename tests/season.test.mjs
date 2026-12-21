import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';import assert from 'node:assert/strict';
const source=readFileSync('season.js','utf8');
function checkSeason(malabar){
  const children=[];
  function node(){return {dataset:{},setAttribute(){},append(n){children.push(n)},cloneNode(){return {...this}},remove(){children.splice(children.indexOf(this),1)},querySelectorAll(){return children.slice()}}}
  const root=node(),top=node(),bottom=node();
  let now=0,tick;
  const document={documentElement:root,createElement:node,
    querySelector(q){return q==='#stage'?(malabar?root:null):q.includes('top')?top:bottom},
    querySelectorAll(){return [node(),node()]}};
  runInNewContext(source,{document,window:{addEventListener(){}},location:{search:''},URLSearchParams,
    Date:class extends Date{static now(){return now}},setInterval(fn,ms){assert.equal(ms,15000);tick=fn}});
  for(const [date,season,title] of [
    ['2026-11-30T18:29:59Z'],['2026-11-30T18:30:00Z','christmas','Merry Christmas'],
    ['2026-12-25T18:29:59Z','christmas','Merry Christmas'],['2026-12-25T18:30:00Z'],
    ['2026-12-31T18:30:00Z','newyear','Happy New Year'],['2027-01-02T18:29:59Z','newyear','Happy New Year'],
    ['2027-01-02T18:30:00Z'],['2027-11-30T18:30:00Z','christmas','Merry Christmas']]){
    now=Date.parse(date);tick();tick();
    assert.equal(root.dataset.festive,season);
    assert.equal(children.length,season?(malabar?3:4):0);
    if(season)assert.equal(children.at(-1).textContent,title);
  }
}
checkSeason(true);
checkSeason(false);
console.log('Seasonal overlays: IST dates, greetings, cleanup and yearly repeat passed');
