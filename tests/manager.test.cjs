const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=readFileSync(require('node:path').join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
function boot(storage=new Map()){
  const nodes={};
  function node(id){return nodes[id]||= {textContent:'',innerHTML:'',value:'',hidden:false,open:false,disabled:false,listeners:{},addEventListener(type,fn){this.listeners[type]=fn},showModal(){this.open=true},close(){this.open=false},querySelector(){return node(id+'-child')},focus(){},click(){this.listeners.click?.({target:this})}}}
  const ctx=vm.createContext({console,document:{getElementById:node},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},assert});
  vm.runInContext(source,ctx);
  return {ctx,nodes,storage,run:s=>vm.runInContext(s,ctx)};
}
const app=boot();
assert.equal(app.nodes.modeDialog.open,true,'First visit offers mode choice');
app.run(`runSeason();assert.equal(state.season,1);save();const simulation=JSON.stringify(state);showClubPicker();const expected=modeSaves.manager.teams[0];$('managerClub').value=expected.name;const expectedStrength=expected.rank;startManager();assert.equal(mode,'manager');assert.equal(managedClub().rank,expectedStrength);assert.equal(state.manager.budget,40);assert.equal($('modeDialog').open,false);`);
app.run(`
const seen=new Set();for(let r=0;r<19;r++){
 const pairs=fixtures(r);assert.equal(new Set(pairs.flat()).size,20);
 for(const pair of pairs){const key=[...pair].sort().join('|');assert(!seen.has(key));seen.add(key)}
}assert.equal(seen.size,190);
managedClub().rank=60;trainSquad();assert.equal(managedClub().rank,62);assert.equal(state.manager.budget,32);trainSquad();assert.equal(managedClub().rank,62);assert.equal(state.manager.budget,32);
state.manager.budget=7;state.manager.trained=false;trainSquad();assert.equal(state.manager.budget,7);assert.equal(managedClub().rank,62);
state.manager.budget=40;managedClub().rank=94;trainSquad();assert.equal(managedClub().rank,95);
runSeason();assert.equal(state.manager.round,1);assert.equal(state.teams.every(t=>t.played===1),true);assert.equal(state.manager.trained,false);assert(state.manager.budget>=36);const manager=JSON.stringify(state);switchMode('simulation');assert.equal(JSON.stringify(state),simulation);switchMode('manager');assert.equal(JSON.stringify(state),manager);
`);
const restored=boot(app.storage);
restored.run(`assert.equal(mode,'manager');assert.equal(state.manager.round,1);assert.equal(view,-1);assert.equal($('modeDialog').open,false);`);
app.run(`
for(let i=1;i<19;i++)runMatchday();assert.equal(state.season,1);assert.equal(state.manager.round,0);assert.equal(state.seasons[0].table.every(t=>t.played===19&&t.wins+t.draws+t.losses===19&&t.points===3*t.wins+t.draws),true);assert.equal(state.teams.length,20);
// Force a bottom-three finish to verify dismissal and a new job, without a fresh league.
state.manager.ended=false;state.manager.club=state.teams[0].name;const relegated=state.manager.club;const clubs=state.teams.map((t,i)=>({...t,points:i===0?0:50+i,wins:i===0?0:10,played:19}));completeSeason(clubs);assert.equal(state.manager.ended,true);assert(!managedClub());const finalSeason=state.season,finalBudget=state.manager.budget;runMatchday();assert.equal(state.season,finalSeason);assert.equal(state.manager.budget,finalBudget);$('managerClub').value=state.teams[0].name;startManager();assert.equal(state.manager.ended,false);assert.equal(state.season,finalSeason);assert.equal(state.manager.budget,40);assert.notEqual(state.manager.club,relegated);
// Continuing after survival awards prize money and leaves next-season fixtures playable.
const survivor=state.manager.club;const safe=state.teams.map((t,i)=>({...t,points:t.name===survivor?100:i,wins:10,played:19}));const budget=state.manager.budget;completeSeason(safe);assert.equal(state.manager.ended,false);assert.equal(state.manager.titles,1);assert.equal(state.manager.budget,budget+58);runMatchday();assert.equal(state.manager.round,1);
// Reset is scoped to the active mode.
$('confirmReset').click();assert.equal(state.season,0);assert.equal(state.manager,undefined);assert.equal($('modeDialog').open,true);switchMode('simulation');assert.equal(JSON.stringify(state),simulation);
`);
console.log('PASS: first-visit choice, 190 unique fixtures, training limits and funds, 19 matchdays, save/reload, mode isolation, relegation/reappointment, prizes and reset.');
