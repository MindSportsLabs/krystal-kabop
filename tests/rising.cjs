const assert=require('node:assert/strict');
const {Game,LEVELS}=require('../src/game');
const routes=require('./rising-routes.json');
for(const [i,level] of LEVELS.entries()){
  for(const [variant,route] of routes[i].entries()){
    const g=new Game(level);
    for(const [index,[angle,mode,flips]] of route.entries()){
      g.spendAimTime(g.challenge.seconds*.8);
      const snapshot=[...g.grid.values()].map(c=>({...c}));
      if(mode==='swap')assert(g.swap());
      if(mode==='power')assert(g.arm());
      const preview=g.predict(angle*Math.PI/180);
      if(variant===1&&index<2)assert.equal(preview.kind,'miss');
      assert(g.fire(angle*Math.PI/180));
      assert.deepEqual(g.flight.path,preview.path);
      let tick=0;
      while(g.state==='flight'||g.state==='resolve'){
        if(g.state==='resolve'){for(const [t,side] of flips)if(t===tick)assert(g.flip(side));tick++;}
        g.step();
      }
      if(g.dropTicks){
        for(const c of snapshot){
          const after=[...g.grid.values()].find(n=>n.id===c.id);
          if(after){assert.equal(after.x,c.x);assert.equal(after.cell,c.cell+11);assert(Math.abs(after.y-c.y-31.1769)<.001);}
        }
        const timer=g.remaining;g.spendAimTime(1);assert.equal(g.remaining,timer);
        while(g.dropTicks)g.step();
      }
    }
    assert.equal(g.state,'won');assert(g.trickComplete);
    console.log(level.name,variant?'miss recovery':'clean route',g.score,[...g.feats].join(', '));
  }
}
const danger=new Game(LEVELS[0]);danger.spendAimTime(danger.challenge.seconds*danger.nextDrop);assert.equal(danger.reason,'Candy reached the danger line');
const lastShot=new Game(LEVELS[0]);lastShot.shots=routes[0][0].length;
for(const [angle,mode] of routes[0][0]){
  if(mode==="swap")lastShot.swap();
  lastShot.fire(angle*Math.PI/180);
  while(['flight','resolve'].includes(lastShot.state)||lastShot.dropTicks)lastShot.step();
}
assert.equal(lastShot.shots,0);assert.equal(lastShot.state,'won');
assert(lastShot.feats.has('Special Delivery'));

for(const level of LEVELS){
  const g=new Game(level);
  for(const candy of g.grid.values())for(let n=0;n<=g.challenge.turns.length;n++)
    assert(g.snapObstacles.every(b=>Math.hypot(candy.x-b.x,candy.y+n*31.1769-b.y)>=39));
  while(g.state==="aim"){
    g.spendAimTime(g.remaining);
    while(g.dropTicks)g.step();
  }
  assert.equal(g.reason,"Candy reached the danger line");
}

const clocks=new Game(LEVELS[0]);
clocks.spendAimTime(6);
assert.equal(clocks.shots,14);assert.equal(clocks.remaining,4);assert.equal(clocks.roundRemaining,64);
clocks.roundRemaining=1;clocks.spendAimTime(1);assert.equal(clocks.reason,"Round clock expired");
const inFlight=new Game(LEVELS[0]);inFlight.fire(0);inFlight.spendAimTime(99);
assert.equal(inFlight.roundRemaining,inFlight.challenge.round);

// A bank on the first feed turn clears the last cluster while the trick goal is pending.
const reload=new Game({...LEVELS[0],rows:["CC........."],recipe:"CC",opening:"CC"});
reload.shotId=reload.nextDrop-1;
const angle=[...Array(135)].map((_,i)=>(i-67)*Math.PI/180).find(a=>{
  const hit=reload.predict(a);return hit.kind==="snap"&&hit.path.at(-1).kind==="candy";
});
assert(reload.fire(angle));
while(reload.state==="flight"||reload.state==="resolve"||reload.dropTicks)reload.step();
assert.equal(reload.feedIndex,1);assert.equal(reload.state,"aim");
const families=new Set([...reload.grid.values()].map(c=>c.family));
assert(families.has(reload.current)&&families.has(reload.next));
assert(reload.fire(0));
