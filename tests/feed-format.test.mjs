import test from'node:test';import assert from'node:assert/strict';
import{DEFAULT_CONFIG,validateConfig,normalizeDrops,normalizeRewardCampaigns,selectShowcase}from'../core.js';
// Shapes copied from the SunkwiBOT/twitch-drops-api mirror as published in December 2026.
const now=Date.parse('2026-12-23T12:00:00Z'),iso=t=>new Date(t).toISOString(),cfg=validateConfig(structuredClone(DEFAULT_CONFIG));
const art='https://static-cdn.jtvnw.net/twitch-quests-assets/REWARD/abc.png';
function dropCampaign(patch={}){return{id:'camp',name:'Galore 2 Holidays',status:'ACTIVE',startAt:iso(now-86400000),endAt:iso(now+86400000*10),
 game:{id:'1429112931',name:'HITMAN World of Assassination',boxArtUrl:'https://static-cdn.jtvnw.net/ttv-boxart/x.jpg'},
 channels:{allowed:[],isRestricted:false},imageUrl:'https://static-cdn.jtvnw.net/twitch-quests-assets/CAMPAIGN/c.png',
 drops:[{id:'d1',name:'Day 1',startAt:iso(now-3600000),endAt:iso(now+86400000),requiredMinutes:60,requiredSubs:0,requiresDropIds:[],
  rewards:[{id:'r1',name:'Festive Suit',imageUrl:art,kind:'IN_GAME_ITEM'}]}],...patch};}
test('current Drops feed: campaigns with game, channels and drops become cards with artwork',()=>{
 const cards=normalizeDrops({campaigns:[dropCampaign()],refreshedAt:iso(now)},cfg);
 assert.equal(cards.length,1);
 const [c]=cards;assert.equal(c.name,'Festive Suit');assert.equal(c.campaign,'Galore 2 Holidays');assert.equal(c.gameName,'HITMAN World of Assassination');
 assert.equal(c.image,art);assert.equal(c.requirement,'Watch 60 min');
 const shown=selectShowcase(cards,[],cfg,{isLive:true,gameName:'HITMAN World of Assassination',gameId:'',checkedAt:iso(now)},iso(now-5*3600000),null,now);
 assert.equal(shown.kind,'drops');assert.equal(shown.cards[0].image,art,'a five-hour-old mirror snapshot still shows the reward');
});
test('current Drops feed: restricted campaigns need our channel; ended and unsafe art are dropped',()=>{
 assert.equal(normalizeDrops([dropCampaign({channels:{isRestricted:true,allowed:[{login:'someone',id:'1'}]}})],cfg).length,0);
 assert.equal(normalizeDrops([dropCampaign({channels:{isRestricted:true,allowed:[{login:'random_gtv',id:'190784868'}]}})],cfg).length,1);
 assert.equal(normalizeDrops([dropCampaign({status:'EXPIRED'})],cfg).length,0);
 const [c]=normalizeDrops([dropCampaign({drops:[{...dropCampaign().drops[0],rewards:[{id:'r',name:'x',imageUrl:'https://evil.example/x.png'}]}]})],cfg);
 assert.equal(c.image,'https://static-cdn.jtvnw.net/twitch-quests-assets/CAMPAIGN/c.png','falls back to safe campaign art');
});
test('current Reward Campaigns feed: groups point at rewards by id',()=>{
 const camp={id:'f7',name:'Fallout 76: World Pets',status:'ACTIVE',isSitewide:false,startAt:iso(now-86400000),endAt:iso(now+86400000*5),
  game:{id:'506246',name:'Fallout 76'},summary:'While supplies last!',imageUrl:'https://static-cdn.jtvnw.net/twitch-quests-assets/CAMPAIGN/f.png',
  requirement:{requiredMinutes:60,requiredSubs:0},groups:[{id:'g',rewardIds:['p1'],requirement:{requiredMinutes:60,requiredSubs:0,requiredTurboSubs:0,requiredEvents:0}}],
  rewards:[{id:'p1',name:'World Pets Watch Drops 1',earnableUntil:iso(now+86400000*5),thumbnailUrl:art}]};
 const cards=normalizeRewardCampaigns({campaigns:[camp],refreshedAt:iso(now)});
 assert.equal(cards.length,1);assert.equal(cards[0].name,'World Pets Watch Drops 1');assert.equal(cards[0].image,art);
 assert.equal(cards[0].gameName,'Fallout 76');assert.equal(cards[0].requirement,'60 min watch time');
});
