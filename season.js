// Seasonal dressing for both overlays (shared file: keep identical in malabar-live and random-overlay-studio).
// Christmas: 1-25 December. New Year: a countdown from 26 December, then the celebration on 1-2 January.
// Dates are in IST. ?season=christmas|newyear|normal forces a season for previews.
(()=>{
 const stage=document.querySelector('#stage'),root=stage||document.documentElement;
 const topBar=document.querySelector('.top-zone,#top'),bottomBar=document.querySelector('.bottom-zone,#bottom');
 const mode=new URLSearchParams(location.search).get('season');
 const IST=19800000,DAY=86400000;
 function seasonAt(ms){
   const local=new Date(ms+IST),month=local.getUTCMonth(),day=local.getUTCDate();
   return month===11&&day<=25?'christmas':month===11||month===0&&day<=2?'newyear':'normal';
 }
 // The New Year we are counting down to (or celebrating) and the IST midnight it starts at.
 function newYear(ms){
   const local=new Date(ms+IST),year=local.getUTCMonth()===11?local.getUTCFullYear()+1:local.getUTCFullYear();
   return {year,at:Date.UTC(year,0,1)-IST};
 }
 // Small seeded random so the art is the same on every reload.
 function rng(seed){return()=>((seed=Math.imul(seed^seed>>>15,1|seed)+0x6D2B79F5|0)>>>0)/4294967296}
 const f=n=>Math.round(n*10)/10;

 function garland(w,r,light){
   // A sagging pine rope between hooks, with baubles and warm fairy lights.
   const hooks=Math.max(3,Math.round(w/240)),step=w/hooks,sag=light?6:13,base=light?3:5;
   const at=x=>{const t=(x%step)/step;return base+Math.sin(t*Math.PI)*sag};
   let dark='',mid='',pale='',art='',lights='';
   for(let x=-4;x<w+4;x+=2.2){
     const y=at(Math.max(0,x)),a=r()*6.28,l=(light?3.5:5)+r()*(light?3:4.5);
     const p='M'+f(x)+' '+f(y)+'l'+f(Math.cos(a)*l)+' '+f(Math.sin(a)*l*.8);
     if(r()<.38)dark+=p;else if(r()<.6)mid+=p;else pale+=p;
   }
   art+='<path d="'+dark+'" stroke="#0f3d2c" stroke-width="2.6" stroke-linecap="round"/>';
   art+='<path d="'+mid+'" stroke="#1f6b47" stroke-width="2.2" stroke-linecap="round"/>';
   art+='<path d="'+pale+'" stroke="#4f9a63" stroke-width="1.6" stroke-linecap="round"/>';
   const colors=['#ffe6a3','#ff7a6b','#fff4d8','#8be6c0','#ffd27a'];
   for(let i=0;i<hooks*(light?4:6);i++){
     const x=(i+.5)*step/(light?4:6),y=at(x)+2,c=colors[i%5];
     lights+='<g class="bulb" style="animation-delay:-'+f((i*.37)%2.6)+'s"><circle cx="'+f(x)+'" cy="'+f(y)+'" r="9" fill="url(#halo)" opacity=".55"/><circle cx="'+f(x)+'" cy="'+f(y)+'" r="2.6" fill="'+c+'"/></g>';
   }
   for(let i=1;i<(light?0:hooks);i++){
     const x=i*step,c=['#c8323f','#e7b14d','#2f7d5b','#e7b14d'][i%4];
     art+='<path d="M'+f(x)+' '+base+'v10" stroke="#d9b26a" stroke-width=".8"/><circle cx="'+f(x)+'" cy="'+(base+16)+'" r="6.5" fill="'+c+'"/><circle cx="'+f(x)+'" cy="'+(base+16)+'" r="6.5" fill="url(#shine)"/><rect x="'+f(x-2)+'" y="'+(base+8.5)+'" width="4" height="2.6" rx=".8" fill="#e9c77a"/>';
   }
   return art+lights;
 }
 function corner(r){
   // Layered pine fronds with holly and a pine cone, drawn once and mirrored.
   let art='';
   for(let j=0;j<5;j++){
     const ang=j*17-8,len=70+r()*30,shade=['#11402e','#1b5a3f','#2a7650','#1b5a3f','#3d8a5c'][j];
     let d='';
     for(let x=4;x<len;x+=3.4){const l=13-x/len*7;d+='M'+f(x)+' 0l'+f(l*.55)+' '+f(-l)+'M'+f(x)+' 0l'+f(l*.55)+' '+f(l);}
     art+='<g transform="rotate('+ang+')"><path d="M0 0H'+f(len)+'" stroke="#5b4630" stroke-width="2"/><path d="'+d+'" stroke="'+shade+'" stroke-width="2.3" stroke-linecap="round"/></g>';
   }
   art+='<g transform="translate(36 30) rotate(25)"><ellipse rx="7" ry="11" fill="#7a4f2c"/><path d="M-6 -6h12M-7 -1h14M-6 4h12M-4 8h8" stroke="#a87545" stroke-width="2"/></g>';
   art+='<path d="M8 22c6-8 14-6 18-14c2 8 10 8 12 14c-8 0-10 8-16 8c0-6-8-6-14-8z" fill="#1d6b45" stroke="#0f3d2c" stroke-width="1"/>';
   art+='<circle cx="20" cy="22" r="5" fill="#c4202f"/><circle cx="28" cy="17" r="4.5" fill="#e3333c"/><circle cx="27" cy="27" r="4" fill="#9c1426"/><circle cx="18.6" cy="20.6" r="1.4" fill="#ffb3a8"/><circle cx="26.8" cy="15.8" r="1.2" fill="#ffb3a8"/>';
   return art;
 }
 function tinsel(w,r,light){
   // New Year: gold and silver tinsel swags, star charms and drifting confetti.
   const hooks=Math.max(3,Math.round(w/260)),step=w/hooks,base=4;
   let gold='',silver='',art='';
   for(const [sag,off] of light?[[5,0]]:[[12,0],[8,step/2]])
     for(let x=-4;x<w+4;x+=1.6){
       const t=((x+off)%step)/step,y=base+Math.sin(t*Math.PI)*sag,a=r()*6.28,l=2+r()*4;
       const p='M'+f(x)+' '+f(y)+'l'+f(Math.cos(a)*l)+' '+f(Math.sin(a)*l);
       if(off)silver+=p;else gold+=p;
     }
   art+='<path d="'+silver+'" stroke="#c9d3ef" stroke-width="1.2" opacity=".75"/><path d="'+gold+'" stroke="#f2c766" stroke-width="1.4"/>';
   for(let i=1;i<(light?0:hooks);i++){
     const x=i*step,y=base+18,c=i%2?'#ffd27a':'#d9ccff';
     art+='<path d="M'+f(x)+' '+base+'v9" stroke="#e8cf8f" stroke-width=".8"/><path class="twirl" style="animation-delay:-'+f(i*.7)+'s;transform-origin:'+f(x)+'px '+y+'px" d="M'+f(x)+' '+(y-8)+'l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6-5-2.9-5 2.9 1.2-5.6-4.2-3.8 5.6-.6z" fill="'+c+'"/>';
   }
   for(let i=0;i<(light?0:70);i++){
     const x=r()*w,y=18+r()*40,c=['#ffd27a','#b79bff','#ff8fab','#8fd3ff','#fff1c9'][i%5];
     art+='<rect class="bulb" style="animation-delay:-'+f(r()*2.6)+'s" x="'+f(x)+'" y="'+f(y)+'" width="'+f(2+r()*3)+'" height="1.6" transform="rotate('+Math.round(r()*180)+' '+f(x)+' '+f(y)+')" fill="'+c+'"/>';
   }
   return art;
 }
 // Kerala paper star lantern (nakshatram): faceted star, warm inner light and paper streamers.
 const LAMP=(()=>{
   const pts=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?13:30;pts.push([f(Math.cos(a)*r),f(Math.sin(a)*r)]);}
   let facets='';for(let i=0;i<10;i++){const [x1,y1]=pts[i],[x2,y2]=pts[(i+1)%10];facets+='<path d="M0 0L'+x1+' '+y1+'L'+x2+' '+y2+'z" fill="'+(i%2?'#ffd25a':'#ffb238')+'"/>';}
   let tails='';for(let i=0;i<5;i++){const x=-8+i*4,l=16+(i%2)*7;tails+='<path class="lamp-tail" style="animation-delay:-'+i*.4+'s" d="M'+x+' 26q'+(i%2?2:-2)+' '+l/2+' 0 '+l+'" stroke="'+(i%2?'#e2412f':'#ffd25a')+'" stroke-width="2.2" fill="none" stroke-linecap="round"/>';}
   return '<svg viewBox="-40 -62 80 118" aria-hidden="true"><defs><radialGradient id="lamp-glow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".85"/><stop offset=".5" stop-color="#ffb84d" stop-opacity=".28"/><stop offset="1" stop-color="#ffb84d" stop-opacity="0"/></radialGradient></defs><path d="M0-62V-30" stroke="#d9b26a" stroke-width="1.2"/><g class="lamp-body"><circle r="40" fill="url(#lamp-glow)"/>'+facets+'<path d="M'+pts.map(p=>p.join(' ')).join('L')+'z" fill="none" stroke="#c2321f" stroke-width="2" stroke-linejoin="round"/><circle r="6" fill="#fff3c4"/>'+tails+'</g></svg>';
 })();
 const DEFS='<defs><radialGradient id="halo"><stop offset="0" stop-color="#ffe6a3" stop-opacity=".9"/><stop offset="1" stop-color="#ffe6a3" stop-opacity="0"/></radialGradient><radialGradient id="shine" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".3" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs>';

 function art(bar,xmas,index){
   const w=1920,h=Math.max(40,Math.round(1920*(bar.offsetHeight||96)/(bar.offsetWidth||1920))),r=rng(index*977+(xmas?11:29));
   const light=index>0||!stage;
   let body=xmas?garland(w,r,light):tinsel(w,r,light);
   if(xmas&&!light)for(const t of ['scale(.72)','translate('+w+' 0) scale(-.72 .72)'])body+='<g transform="'+t+'">'+corner(r)+'</g>';
   return '<svg width="100%" height="100%" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="xMidYMin slice">'+DEFS+body+'</svg>';
 }

 function lockup(season,ms){
   const box=document.createElement('div');box.className='season-title';
   const main=document.createElement('span'),sub=document.createElement('span');
   main.className='st-main';sub.className='st-sub';
   if(season==='christmas'){main.textContent='Merry Christmas';sub.textContent='ക്രിസ്മസ് ആശംസകൾ';sub.lang='ml';}
   else{
     const ny=newYear(ms);
     if(ms<ny.at){main.textContent='Countdown to '+ny.year;sub.textContent=countdown(ms);sub.dataset.countdown=ny.at;}
     else{main.textContent='Happy New Year '+ny.year;sub.textContent='പുതുവത്സരാശംസകൾ';sub.lang='ml';}
   }
   box.append(main,sub);
   if(stage&&season==='christmas')for(const side of ['left','right']){const lamp=document.createElement('span');lamp.className='st-lamp '+side;lamp.innerHTML=LAMP;box.append(lamp);}
   return box;
 }
 function countdown(ms){
   const left=newYear(ms).at-ms;
   if(left<=0)return 'Happy New Year';
   if(left>DAY){const d=Math.ceil(left/DAY);return d+' days to go';}
   const s=Math.floor(left/1000),p=n=>String(n).padStart(2,'0');
   return p(Math.floor(s/3600))+':'+p(Math.floor(s/60)%60)+':'+p(s%60)+' to go';
 }

 let last;
 function paint(){
   const now=Date.now(),season=['christmas','newyear','normal'].includes(mode)?mode:seasonAt(now);
   const phase=season==='newyear'?(now<newYear(now).at?'countdown':'celebrate'):'';
   const key=season+phase;
   if(last===key)return;
   last=key;
   root.querySelectorAll('.festive-layer,.season-title').forEach(n=>n.remove());
   delete root.dataset.festive;delete root.dataset.newyear;
   if(season==='normal')return;
   root.dataset.festive=season;
   if(phase)root.dataset.newyear=phase;
   const xmas=season==='christmas';
   [topBar,bottomBar].filter(Boolean).forEach((bar,i)=>{
     const layer=document.createElement('div');
     layer.className='festive-layer';layer.setAttribute('aria-hidden','true');
     layer.innerHTML=art(bar,xmas,i);
     bar.append(layer);
   });
   const box=lockup(season,now);
   if(stage)topBar.append(box);
   else for(const el of document.querySelectorAll('.rerun,.footer-brand .pill'))el.append(box.cloneNode(true));
 }
 function tick(){
   const now=Date.now(),ny=newYear(now),left=ny.at-now;
   // The last minute before midnight and the first three minutes after it take over the top bar.
   if(last&&last.startsWith('newyear')&&left<=60000&&left>-180000)root.dataset.moment='midnight';else delete root.dataset.moment;
   for(const box of root.querySelectorAll('.season-title')){
     const sub=box.querySelector&&box.querySelector('.st-sub'),main=box.querySelector&&box.querySelector('.st-main');
     if(!sub||!sub.dataset||!sub.dataset.countdown)continue;
     const target=Number(sub.dataset.countdown),rest=target-now;
     sub.textContent=countdown(now);
     if(main&&rest<=10000)main.textContent=rest>0?String(Math.ceil(rest/1000)):'Happy New Year '+new Date(target+IST).getUTCFullYear();
     if(rest<=10000&&rest>0)box.dataset.tick=Math.ceil(rest/1000);else delete box.dataset.tick;
   }
 }
 paint();setInterval(paint,15000);setInterval(tick,1000);
 window.addEventListener('pageshow',paint);
})();
