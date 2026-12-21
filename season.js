(()=>{
 const stage=document.querySelector('#stage'),root=stage||document.documentElement;
 const topBar=document.querySelector('.top-zone,#top'),bottomBar=document.querySelector('.bottom-zone,#bottom');
 const mode=new URLSearchParams(location.search).get('season');
 function seasonAt(ms){
   const local=new Date(ms+19800000),month=local.getUTCMonth(),day=local.getUTCDate();
   return month===11&&day<=25?'christmas':month===0&&day<=2?'newyear':'normal';
 }
 let last;
 function paint(){
   const season=['christmas','newyear','normal'].includes(mode)?mode:seasonAt(Date.now());
   if(last===season)return;
   last=season;
   root.querySelectorAll('.festive-layer,.season-title').forEach(n=>n.remove());
   delete root.dataset.festive;
   if(season==='normal')return;
   root.dataset.festive=season;
   const xmas=season==='christmas',greeting=xmas?'Merry Christmas':'Happy New Year';
   for(const bar of [topBar,bottomBar].filter(Boolean)){
     const layer=document.createElement('div');
     layer.className='festive-layer';layer.setAttribute('aria-hidden','true');
     let art='';
     if(xmas){
       for(let i=0;i<12;i++){
         const x=i*160;
         art+='<path d="M'+x+' 0 q80 27 160 0" fill="none" stroke="#b99459" stroke-width="1.5"/>';
         for(let j=0;j<4;j++){
           const xx=x+20+j*40,yy=(j===0||j===3)?7:14;
           art+='<circle class="bulb" style="animation-delay:-'+((i+j)%5)/2+'s" cx="'+xx+'" cy="'+yy+'" r="3.5" fill="'+['#ffe898','#ff665c','#ffeebd','#7be4ba'][j]+'"/>';
         }
       }
       for(const transform of ['translate(0 0)','translate(1920 0) scale(-1 1)']){
         art+='<g transform="'+transform+'">';
         for(let j=0;j<4;j++){
           art+='<g transform="rotate('+(j*19-6)+')"><path d="M0 0L93 4" stroke="#7baf73" stroke-width="2"/>';
           for(let x=5;x<90;x+=5)art+='<path d="M'+x+' 3l15 -8M'+x+' 3l13 10" stroke="'+(x%2?'#22684d':'#519669')+'" stroke-width="3"/>';
           art+='</g>';
         }
         art+='<circle cx="15" cy="24" r="8" fill="#bd2d42"/><circle cx="29" cy="15" r="7" fill="#ed4e53"/><circle cx="29" cy="29" r="6" fill="#970e35"/></g>';
       }
       for(let i=0;i<45;i++)art+='<circle class="flurry" style="animation-delay:-'+(i*.81)+'s;animation-duration:'+(4+i%4)+'s" cx="'+(i*197%1920)+'" cy="0" r="'+(1+i%3*.6)+'" fill="white"/>';
     }else{
       for(const x of [14,390,1390,1903]){
         art+='<g transform="translate('+x+' 47)"><g class="burst" style="animation-delay:-'+(x%9)*.38+'s">';
         for(let j=0;j<24;j++)art+='<path d="M0 12V'+(j%2?36:58)+'" transform="rotate('+j*15+')" stroke="'+(j%2?'#b29aff':'#ffdb88')+'" stroke-width="2"/>';
         art+='</g></g>';
       }
       for(let i=0;i<84;i++)art+='<path class="bulb" style="animation-delay:-'+(i%8)/3+'s" d="M'+(i*197%1920)+' '+(i*19%92)+'l3 5" stroke="'+(i%2?'#ffe5a1':'#9586ec')+'" stroke-width="2"/>';
     }
     layer.innerHTML='<svg width="100%" height="100%" viewBox="0 0 1920 96" preserveAspectRatio="none">'+art+'</svg>';
     bar.append(layer);
   }
   const box=document.createElement('div');box.className='season-title';box.textContent=greeting;
   if(stage)topBar.append(box);
   else for(const el of document.querySelectorAll('.rerun,.footer-brand .pill'))el.append(box.cloneNode(true));
 }
 paint();setInterval(paint,15000);
 window.addEventListener('pageshow',paint);
})();