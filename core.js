export const DEFAULT_DESIGN={theme:'auto',regularTheme:'drops',gameThemes:{},density:'balanced',motion:'sweep',borderMotion:'glow',logoRing:true,showChannelStats:true,showArtwork:true,showRewardShowcase:true,showUpcoming:true,upcomingHours:72,quietMode:'branding',footerEnabled:true,footerSize:'regular',footerRotationSeconds:15,footerShowStats:true,footerMessages:[],confirmedDropsGame:''};
export const DEFAULT_CONFIG={schemaVersion:1,channel:'random_gtv',channelId:'190784868',mode:'auto',rotationSeconds:12,categorySource:'twitch',manualGameName:'',manualGameId:'',manualCards:[],design:DEFAULT_DESIGN};
// The SunkwiBOT GitHub mirror only commits when campaigns change (every few hours for Drops, days for Reward Campaigns).
// Cards still carry their own start and end times, so an older snapshot never shows an ended reward.
export const MAX_FEED_AGE=43200000,MAX_REWARD_AGE=604800000,MAX_PROFILE_AGE=300000;
export function gameKey(name,id=''){return String(id||name||'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');}
export function artworkUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='static-cdn.jtvnw.net'&&!u.username&&!u.password&&(!u.port||u.port==='443');}catch{return false;}}
export function freshAt(date,maxAge,now=Date.now()){const age=now-Date.parse(date);return Number.isFinite(age)&&age>=-300000&&age<=maxAge;}
export function validateConfig(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Settings must be a JSON object.');
 const c={...DEFAULT_CONFIG,...input,design:{...DEFAULT_DESIGN,...input.design}},d=c.design;
 if(!/^[a-zA-Z0-9_]{1,25}$/.test(c.channel)||!/^\d+$/.test(String(c.channelId)))throw Error('Invalid channel identity.');
 if(!['auto','manual'].includes(c.mode)||!['twitch','manual','all'].includes(c.categorySource))throw Error('Invalid data mode.');
 if(!Number.isInteger(c.rotationSeconds)||c.rotationSeconds<6||c.rotationSeconds>60)throw Error('Reward rotation must be 6–60 seconds.');
 if(typeof c.manualGameName!=='string'||c.manualGameName.length>150||!/^\d*$/.test(String(c.manualGameId)))throw Error('Invalid game.');
 if(c.categorySource==='manual'&&!c.manualGameName.trim()&&!c.manualGameId)throw Error('Enter a manual game name or ID.');
 const themes=['stealth','tactical','neon','ember','arctic','drops','midnight','royal'];
 for(const[k,allowed]of Object.entries({theme:['auto',...themes],regularTheme:['drops','midnight','royal'],density:['minimal','balanced','detailed'],motion:['none','sweep','shimmer'],borderMotion:['none','glow','trace'],quietMode:['branding','compact'],footerSize:['regular','slim']}))if(!allowed.includes(d[k]))throw Error('Invalid design setting: '+k);
 for(const k of ['logoRing','showChannelStats','showArtwork','showRewardShowcase','showUpcoming','footerEnabled','footerShowStats'])if(typeof d[k]!=='boolean')throw Error(k+' must be true or false.');
 if(![24,72,168].includes(d.upcomingHours))throw Error('Upcoming window must be 24, 72 or 168 hours.');
 if(!Number.isInteger(d.footerRotationSeconds)||d.footerRotationSeconds<8||d.footerRotationSeconds>60)throw Error('Footer rotation must be 8–60 seconds.');
 if(!Array.isArray(d.footerMessages)||d.footerMessages.length>8||d.footerMessages.some(x=>typeof x!=='string'||!x.trim()||x.length>160))throw Error('Use up to eight footer messages, 1–160 characters each.');
 if(!d.gameThemes||typeof d.gameThemes!=='object'||Array.isArray(d.gameThemes)||Object.entries(d.gameThemes).length>100||Object.entries(d.gameThemes).some(([k,v])=>k.length>150||!themes.includes(v)))throw Error('Invalid per-game themes.');
 if(typeof d.confirmedDropsGame!=='string'||d.confirmedDropsGame.length>150)throw Error('Invalid Drops confirmation.');
 if(!Array.isArray(c.manualCards)||c.manualCards.length>50)throw Error('Use at most 50 manual rewards.');
 c.manualCards=c.manualCards.map((card,i)=>{const start=Date.parse(card.startAt),end=Date.parse(card.endAt);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||!/(Z|[+-]\d{2}:\d{2})$/.test(card.startAt)||!/(Z|[+-]\d{2}:\d{2})$/.test(card.endAt))throw Error('Reward dates need timezones and an end after the start.');
 if(typeof card.name!=='string'||!card.name.trim()||card.name.length>120||typeof card.requirement!=='string'||!card.requirement.trim()||card.requirement.length>180)throw Error('Each reward needs a name and requirement.');
 if(card.image&&!artworkUrl(card.image))throw Error('Reward artwork must use the Twitch image CDN.');
 return{id:'manual:'+i,name:card.name.trim(),requirement:card.requirement.trim(),campaign:'Manual schedule',image:card.image||'',startAt:card.startAt,endAt:card.endAt,start,end};});return c;
}
export function normalizeDrops(games,config=DEFAULT_CONFIG){
 if(games&&!Array.isArray(games)&&Array.isArray(games.campaigns))games=games.campaigns;
 if(!Array.isArray(games))throw Error('Unexpected Drops feed.');
 if(games.some(c=>c&&Array.isArray(c.drops)&&c.game))return normalizeCampaignDrops(games,config);
 const cards=[];
 for(const game of games){if(!game?.gameDisplayName)continue;for(const campaign of game.rewards||[]){
 if(!['ACTIVE','UPCOMING'].includes(campaign.status))continue;const allow=campaign.allow||{};
 if(allow.isEnabled!==false&&!(allow.channels||[]).some(c=>String(c.name).toLowerCase()===config.channel.toLowerCase()||String(c.id)===String(config.channelId)))continue;
 for(const drop of campaign.timeBasedDrops||[]){const start=Math.max(Date.parse(campaign.startAt),Date.parse(drop.startAt)),end=Math.min(Date.parse(campaign.endAt),Date.parse(drop.endAt));if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)continue;
 const requirements=[];if(Number(drop.requiredMinutesWatched)>0)requirements.push('Watch '+Number(drop.requiredMinutesWatched)+' min');if(Number(drop.requiredSubs)>0)requirements.push(Number(drop.requiredSubs)+' qualifying subscription(s)');if(drop.preconditionDrops?.length)requirements.push('Previous reward required');
 for(const edge of drop.benefitEdges||[]){const b=edge.benefit;if(!b?.id||!drop.id||!campaign.id)continue;
 cards.push({id:campaign.id+':'+drop.id+':'+b.id,name:String(b.name||drop.name||'Reward').slice(0,120),campaign:String(campaign.name||'Drops campaign').slice(0,120),gameName:String(game.gameDisplayName).slice(0,150),gameId:String(game.gameId||''),requirement:requirements.join(' + ')||'Check campaign requirements',image:artworkUrl(b.imageAssetURL)?b.imageAssetURL:'',start,end});}}}}return cards;
}
// Current feed format (December 2026): one object per campaign with game, channels and drops.
function normalizeCampaignDrops(campaigns,config){
 const cards=[];
 for(const campaign of campaigns){
  if(!campaign?.id||!campaign.game?.name||!['ACTIVE','UPCOMING'].includes(campaign.status))continue;
  const allow=campaign.channels||{};
  if(allow.isRestricted&&!(allow.allowed||[]).some(c=>String(c.login||c.name).toLowerCase()===config.channel.toLowerCase()||String(c.id)===String(config.channelId)))continue;
  for(const drop of Array.isArray(campaign.drops)?campaign.drops:[]){
   const start=Math.max(Date.parse(campaign.startAt),Date.parse(drop.startAt||campaign.startAt)),end=Math.min(Date.parse(campaign.endAt),Date.parse(drop.endAt||campaign.endAt));
   if(!drop?.id||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)continue;
   const requirements=[];if(Number(drop.requiredMinutes)>0)requirements.push('Watch '+Number(drop.requiredMinutes)+' min');if(Number(drop.requiredSubs)>0)requirements.push(Number(drop.requiredSubs)+' qualifying subscription(s)');if(drop.requiresDropIds?.length)requirements.push('Previous reward required');
   for(const b of Array.isArray(drop.rewards)?drop.rewards:[]){if(!b?.id)continue;
    cards.push({id:campaign.id+':'+drop.id+':'+b.id,name:String(b.name||drop.name||'Reward').trim().slice(0,120),campaign:String(campaign.name||'Drops campaign').trim().slice(0,120),gameName:String(campaign.game.name).slice(0,150),gameId:String(campaign.game.id||''),requirement:requirements.join(' + ')||'Check campaign requirements',image:[b.imageUrl,campaign.imageUrl].find(artworkUrl)||'',start,end});}
  }
 }
 return cards;
}
export function parseProfile(payload,config=DEFAULT_CONFIG,now=Date.now()){
 if(!Array.isArray(payload))throw Error('Unexpected channel response.');const u=payload.find(x=>String(x.login).toLowerCase()===config.channel.toLowerCase()&&String(x.id)===String(config.channelId));
 if(!u||!Object.hasOwn(u,'stream')||(u.stream!==null&&typeof u.stream!=='object'))throw Error('Channel lookup returned an invalid identity or stream.');const clean=(s,max)=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,max):'';
 return{displayName:clean(u.displayName,60)||config.channel,followers:Number.isSafeInteger(u.followers)?u.followers:null,logo:artworkUrl(u.logo)?u.logo:'',checkedAt:new Date(now).toISOString(),isLive:u.stream!==null,gameName:clean(u.stream?.game?.displayName,150),gameId:String(u.stream?.game?.id||''),streamTitle:clean(u.stream?.title,300),viewersCount:Number.isSafeInteger(u.stream?.viewersCount)?u.stream.viewersCount:null};
}
export function selectCards(cards,config,profile,feedUpdatedAt,now=Date.now()){
 let gameName='',gameId='',gameStatus='unavailable',result=[];
 if(config.categorySource==='all'){gameName='All games';gameStatus='all_games';}else if(config.categorySource==='manual'){gameName=config.manualGameName;gameId=config.manualGameId;gameStatus='manual';}else if(profile&&freshAt(profile.checkedAt,MAX_PROFILE_AGE,now)){gameName=profile.gameName;gameId=profile.gameId;gameStatus=profile.isLive&&gameName?'detected':'not_live';}
 if(config.mode==='manual')result=config.manualCards;else if(freshAt(feedUpdatedAt,MAX_FEED_AGE,now)){if(config.categorySource==='all')result=cards;else if(['manual','detected'].includes(gameStatus))result=cards.filter(c=>gameId?c.gameId===String(gameId):gameKey(c.gameName)===gameKey(gameName));}
 const d=config.design;result=result.filter(c=>c.end>now&&c.end>c.start&&(c.start<=now||d.showUpcoming&&c.start<=now+d.upcomingHours*3600000)).toSorted((a,b)=>(a.start>now)-(b.start>now)||a.start-b.start||String(a.id).localeCompare(String(b.id)));return{cards:result,gameName,gameId,gameStatus};
}
export function themeFor(library,config,gameName='',gameId=''){
 const d=config.design;let key=d.theme;if(key==='auto'){key=d.gameThemes[gameKey(gameName,gameId)];if(!key){const n=gameKey(gameName),groups=[['stealth',['hitman','assassin','valorant']],['tactical',['counter-strike','call of duty','battlefield','escape from tarkov']],['ember',['warcraft','diablo','elden ring','throne','elder scrolls']],['neon',['fortnite','cyberpunk','apex','marvel']],['arctic',['destiny','warframe','overwatch','sea of thieves']]];key=groups.find(([,terms])=>terms.some(t=>n.includes(t)))?.[0]||d.regularTheme;}}return library.themes.find(t=>t.id===key)||library.themes.find(t=>t.id==='drops');
}
export function countdown(target,now=Date.now()){const m=Math.max(0,Math.ceil((target-now)/60000));return m>=1440?Math.floor(m/1440)+'d '+Math.floor(m%1440/60)+'h':m>=60?Math.floor(m/60)+'h '+m%60+'m':m+'m';}

export function normalizeRewardCampaigns(campaigns){
 if(campaigns&&!Array.isArray(campaigns)&&Array.isArray(campaigns.campaigns))campaigns=campaigns.campaigns;
 if(!Array.isArray(campaigns))throw Error('Unexpected reward-campaign feed.');
 const cards=[],seen=new Set(),clean=(v,n)=>typeof v==='string'?v.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
 for(const c of campaigns){
  if(!c||!c.id||!['ACTIVE','UPCOMING','UNKNOWN'].includes(c.status))continue;
  const start=Date.parse(c.startsAt||c.startAt),end=Date.parse(c.endsAt||c.endAt);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)continue;
  // Older feed: rewardGroups with rewards inside. Current feed: groups that list rewardIds from c.rewards.
  const byId=new Map((Array.isArray(c.rewards)?c.rewards:[]).map(r=>[r?.id,r]));
  const groups=Array.isArray(c.rewardGroups)&&c.rewardGroups.length?c.rewardGroups:Array.isArray(c.groups)&&c.groups.length?c.groups.map(g=>({id:g.id,rewards:(g.rewardIds||[]).map(id=>byId.get(id)).filter(Boolean),requirement:g.requirement})):[{id:'default',rewards:c.rewards,unlockRequirements:c.unlockRequirements,requirement:c.requirement}];
  for(const g of groups){
   const n2=g.requirement||c.requirement,req=g.unlockRequirements||c.unlockRequirements||(n2?{minuteWatchedGoal:n2.requiredMinutes,subsGoal:n2.requiredSubs,turboSubsGoal:n2.requiredTurboSubs,eventTriggerGoal:n2.requiredEvents}:{}),requirements=[];
   for(const[k,label]of [['minuteWatchedGoal','min watch time'],['subsGoal','qualifying subscription(s)'],['turboSubsGoal','qualifying Turbo subscription(s)'],['eventTriggerGoal','qualifying campaign action(s)']]){
    const n=Number(req[k]);if(Number.isFinite(n)&&n>0)requirements.push(n+' '+label);
   }
   for(const r of Array.isArray(g.rewards)?g.rewards:[]){
    if(!r?.id)continue;
    const until=r.earnableUntil?Date.parse(r.earnableUntil):end,finish=Math.min(end,until);
    if(!Number.isFinite(finish)||finish<=start)continue;
    const id='reward:'+c.id+':'+g.id+':'+r.id;if(seen.has(id))continue;seen.add(id);
    const image=[r.thumbnailImage?.image1xURL,r.thumbnailUrl,r.bannerImage?.image1xURL,r.bannerUrl,c.image?.image1xURL,c.imageUrl].find(artworkUrl)||'';
    cards.push({id,kind:'reward',name:clean(r.name||c.name,120),campaign:clean(c.name,120),brand:clean(c.brand,60),image,start,end:finish,
     gameName:clean(c.game?.displayName||c.game?.name,150),gameId:String(c.game?.id||''),sitewide:c.isSitewide===true,
     requirement:requirements.join(' + ')||'See Twitch campaign requirements',
     detail:clean(c.summary||c.instructions,220),
     terms:'Check participating categories, purchases and account eligibility in Twitch.'});
   }
  }
 }
 return cards;
}
export function selectShowcase(cards,rewards,config,profile,dropUpdatedAt,rewardUpdatedAt,now=Date.now()){
 const drops=selectCards(cards,config,profile,dropUpdatedAt,now);
 const current=drops.cards.filter(c=>c.start<=now);
 if(current.length)return{...drops,cards:current,kind:'drops',fallback:false};
 let campaigns=[];
 if(freshAt(rewardUpdatedAt,MAX_REWARD_AGE,now)){
  campaigns=rewards.filter(c=>c.start<=now&&c.end>now&&c.end>c.start&&(c.sitewide===true||
   ['manual','detected'].includes(drops.gameStatus)&&(c.gameId?c.gameId===String(drops.gameId):c.gameName&&gameKey(c.gameName)===gameKey(drops.gameName))))
   .toSorted((a,b)=>a.end-b.end||String(a.id).localeCompare(String(b.id)));
 }
 if(campaigns.length)return{...drops,cards:campaigns,kind:'rewards',fallback:true};
 if(drops.cards.length)return{...drops,kind:'drops',fallback:false};
 return{...drops,kind:'branding',fallback:true};
}
