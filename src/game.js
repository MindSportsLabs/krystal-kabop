"use strict";
const CANDY = {
  C:{name:"Cherry",color:"#f42f64",light:"#ffb2bf",fill:"#d40842",material:"jam"},
  F:{name:"Floss",color:"#9170f9",light:"#e5d8ff",fill:"#f4ddff",material:"cream"},
  M:{name:"Mel",color:"#38ce65",light:"#bfff9a",fill:"#9cfa54",material:"jelly"},
  K:{name:"Karamel",color:"#f9a92f",light:"#fff09e",fill:"#dc791e",material:"caramel"},
  P:{name:"Peaches",color:"#ff926d",light:"#ffe6ab",fill:"#fff0be",material:"cream"},
  B:{name:"Blu",color:"#20cbea",light:"#bbfbff",fill:"#2a91ff",material:"jelly"}
};
// Authored fixtures from the v1.0 master design package.
const LEVELS = [
  {
    "name": "Sugar Pinball",
    "rule": "bank",
    "seed": 12126,
    opening:"MCC", recipe:"MMMMMKKKCCCB", hint:9,
    rows:["CCC..MM..CC","CB..MMM..C","C...KKK....","K.........","KK.........",".M........",".MM........",".K........",".K.........","M.........","MM.........","M.........","K..........","K........."],
    "bumpers": [
      {
        "x": 110,
        "y": 365,
        "type": "multiplier"
      },
      {
        "x": 310,
        "y": 365,
        "type": "turbo"
      }
    ]
  },
  {
    "name": "Crystal Circuit",
    "rule": "turbo",
    "seed": 12127,
    "opening": "MP",
    "recipe": "CCFFMMPPBBPB",
    "rows": [
      "CCFFMMPPBBC",
      "CCFFMMPPBB",
      "FFMMPPBBCCF",
      "FFMMPPBBCC",
      "MMPPBBCCFFM",
      "MMPPBBCCFF",
      ".........FF",".........B",".........BB",".........P",".........PP",".........M","..........M"
    ],
    "bumpers": [
      {
        "x": 90,
        "y": 365,
        "type": "multiplier"
      },
      {
        "x": 295,
        "y": 385,
        "type": "turbo"
      },
      {"x":58,"y":477,"type":"turbo","returnGate":true},
      {"x":335,"y":493,"type":"turbo","returnGate":true}
    ]
  },
  {
    name:"Flipper Forge", rule:"forge", seed:593, opening:"CMFK",
    recipe:"CCCFFFMMKKBB",
    rows:["CC.FF.MM.KK","CC.FF.MM.K","C..FF.MM.KK","CM.FK.MC.K","...KB.CC.KK", "...B..C..K","..........C",".........C",".........CC",".........B","..........B",".........K","..........K"],
    bumpers:[{x:110,y:365,type:"multiplier"},{x:310,y:365,type:"turbo"},{x:210,y:286,type:"forge"}],
    flippers:[{x:122,y:441,side:"left"},{x:298,y:441,side:"right"}]
  },
  {
    name:"Sugar Switchback", rule:"switch", seed:1492, opening:"PBKM", hint:24,
    recipe:"PPPKKKBBMMFF",
    rows:[".PPKK.BBMM.","PP.KKBB.MM","PP.KF.BB.MM","PP.KF.BM.M","...FF...MMM","...F.....M",".........MM",".........F","..........F",".........K",".........KK",".........P"],
    bumpers:[{x:116,y:356,type:"multiplier"},{x:309,y:405,type:"turbo"}],
    alternate:[{x:304,y:356,type:"multiplier"},{x:111,y:405,type:"turbo"}]
  }
];
const R=17, DT=1/120, EPS=1e-7, MAX_ANGLE=67*Math.PI/180;
const PITCH=31.1769;
const DROP_TICKS=32;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function lattice(parity){
  const rows=Array.from({length:17},(_,row)=>{
    const odd=(row+parity)%2;
    return Array.from({length:11-odd},(_,col)=>({id:row*11+col,row,col,x:30+18*odd+36*col,y:36+PITCH*row}));
  });
  const cells=rows.flat();
  return {rows,byId:new Map(cells.map(c=>[c.id,c])),near:new Map(cells.map(a=>[a.id,cells.filter(b=>a!==b&&distance(a,b)<36.01).map(c=>c.id)]))};
}
const layouts=[lattice(0),lattice(1)];
const cellById=layouts[0].byId;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const limit=(p,max)=>{const s=Math.hypot(p.vx,p.vy);if(s>max){p.vx*=max/s;p.vy*=max/s;}};
function reflect(p,nx,ny,factor=1){
  const normal=p.vx*nx+p.vy*ny;
  p.vx=(p.vx-2*normal*nx)*factor;
  p.vy=(p.vy-2*normal*ny)*factor;
}
function circleHit(p,other,radius,maxTime){
  const x=p.x-other.x,y=p.y-other.y;
  const a=p.vx*p.vx+p.vy*p.vy,b=x*p.vx+y*p.vy,c=x*x+y*y-radius*radius;
  if(b>=-EPS || a<EPS || b*b-a*c<0)return null;
  const t=Math.max(0,(-b-Math.sqrt(b*b-a*c))/a);
  return t<=maxTime+EPS?t:null;
}
function reachableSnap(p,hit,grid,bumpers){
  let best=null,bestDistance=Infinity;
  const layout=grid.layout||layouts[0];
  const candidates=hit?layout.near.get(hit.cell).map(id=>layout.byId.get(id)):layout.rows[0];
  for(const cell of candidates){
    const d=distance(p,cell);
    if(d>54 || d>=bestDistance-EPS || grid.has(cell.id) || bumpers.some(b=>distance(b,cell)<39-EPS))continue;
    const path={x:p.x,y:p.y,vx:cell.x-p.x,vy:cell.y-p.y};
    let blocked=false;
    for(const candy of grid.values()){
      const collision=circleHit(path,candy,34,1);
      if(collision!==null && collision<1-EPS){blocked=true;break;}
    }
    if(!blocked){best=cell;bestDistance=d;}
  }
  if(best || !hit)return best;
  // A straight snap can cut through the shell we just touched. Follow its
  // outside tangents to the nearest exposed socket on the impact side.
  const startRadius=distance(p,hit);
  const nx=(p.x-hit.x)/startRadius,ny=(p.y-hit.y)/startRadius;
  for(const cell of candidates){
    const d=distance(p,cell),radius=distance(cell,hit);
    if(d>=bestDistance-EPS || d>54 || grid.has(cell.id))continue;
    const ex=(cell.x-hit.x)/radius,ey=(cell.y-hit.y)/radius;
    const dot=nx*ex+ny*ey;
    if(dot<0)continue;
    const bend={x:hit.x+34*(nx+ex)/(1+dot),y:hit.y+34*(ny+ey)/(1+dot)};
    if(bend.x<29 || bend.x>391 || bend.y<36)continue;
    const clear=(from,to)=>{
      const segment={...from,vx:to.x-from.x,vy:to.y-from.y};
      for(const other of grid.values()){
        if(other!==hit && circleHit(segment,other,34,1)!==null)return false;
      }
      return !bumpers.some(b=>distance(to,b)<39-EPS || circleHit(segment,b,39,1)!==null);
    };
    if(clear(p,bend) && clear(bend,cell)){best=cell;bestDistance=d;}
  }
  return best;
}
function trace(angle,grid,bumpers,power,snapObstacles=bumpers){
  const p={x:210,y:548,vx:760*Math.sin(angle),vy:-760*Math.cos(angle)};
  const path=[{x:p.x,y:p.y,t:0,kind:"launch"}];
  const obstacles=[...grid.values()].sort((a,b)=>a.id-b.id);
  let t=0,banks=0,terminal=null;
  for(let tick=0;tick<480 && !terminal;tick++){
    let left=DT;
    for(let contact=0;left>EPS && !terminal;contact++){
      if(contact===8){terminal={kind:"miss",reason:"Ricochet limit"};break;}
      let hit=null;
      const offer=(time,kind,target)=>{
        if(time!==null && time>=-EPS && time<=left+EPS && (!hit || time<hit.time-EPS))
          hit={time:Math.max(0,time),kind,target};
      };
      for(const candy of obstacles)offer(circleHit(p,candy,34,left),"candy",candy);
      if(p.vy<0)offer((36-p.y)/p.vy,"ceiling");
      for(const b of bumpers)if(!b.returnGate)offer(circleHit(p,b,39,left),"bumper",b);
      if(p.vx<0)offer((29-p.x)/p.vx,"wall");
      if(p.vx>0)offer((391-p.x)/p.vx,"wall");
      if(p.vy>0)offer((570-p.y)/p.vy,"return");
      const step=hit?hit.time:left;
      p.x+=step*p.vx;p.y+=step*p.vy;t+=step;left-=step;
      if(!hit)break;
      path.push({x:p.x,y:p.y,t,kind:hit.kind,target:hit.target});
      if(hit.kind==="wall"){
        p.vx=-p.vx;p.x+=Math.sign(p.vx)*.05;banks++;
      }else if(hit.kind==="bumper"){
        const d=distance(p,hit.target),nx=(p.x-hit.target.x)/d,ny=(p.y-hit.target.y)/d;
        reflect(p,nx,ny);p.x+=nx*.05;p.y+=ny*.05;
      }else if(hit.kind==="return"){
        terminal={kind:"miss",reason:"Return to launcher"};
      }else if(power){
        const targets=obstacles.filter(c=>distance(p,c)<=66).sort((a,b)=>distance(p,a)-distance(p,b)||a.id-b.id).slice(0,7);
        terminal=targets.length?{kind:"power",targets}:{kind:"miss",reason:"No candies in reach"};
      }else{
        const cell=reachableSnap(p,hit.target,grid,snapObstacles);
        terminal=cell?{kind:"snap",cell}:{kind:"miss",reason:"No open landing cell"};
      }
    }
  }
  if(path[path.length-1].t<t)path.push({x:p.x,y:p.y,t,kind:"timeout"});
  return {...(terminal||{kind:"miss",reason:"Flight timed out"}),path,banks,time:t};
}
function flood(grid,start,allowed){
  const seen=new Set(start),queue=[...start];
  for(let i=0;i<queue.length;i++){
    for(const id of (grid.layout||layouts[0]).near.get(queue[i])){
      if(!seen.has(id) && grid.has(id) && allowed(grid.get(id))){seen.add(id);queue.push(id);}
    }
  }
  return seen;
}
function validateLevel(level){
  const supply={};
  const grid=new Map();
  level.rows.forEach((row,r)=>[...row].forEach((family,col)=>{
    const cell=cellById.get(r*11+col);
    if(!cell || cell.row!==r)throw Error("Tray row is too wide");
    if(family===".")return;
    if(!CANDY[family] || cell.y+R>=460 || [...level.bumpers,...(level.alternate||[])].some(b=>distance(b,cell)<39))throw Error("Invalid starting candy");
    grid.set(cell.id,cell);supply[family]=(supply[family]||0)+1;
  }));
  const connected=flood(grid,[...grid.keys()].filter(id=>id<11),()=>true);
  if(connected.size!==grid.size)throw Error("Starting tray contains unsupported candy");
  for(const family of level.recipe)if(!supply[family]--)throw Error("Insufficient recipe supply");
}
const POINTS={match:100,fall:200,secondary:150,power:100};
function shotPoints(ledger){
  const n=ledger.credited.size;
  let factor=Math.min(3,(n>=10?3:n>=6?2:1)*(ledger.multiplier?2:1));
  const combos=[];
  if(ledger.rule==="switch" && ledger.switchStreak>=2){
    factor=Math.min(4,factor+1);
    combos.push({name:"Switchback Streak",points:450});
  }
  if(ledger.switchStreak>=3)combos.push({name:"Triple Switch",points:350});
  if(ledger.closeCall)combos.push({name:"Close Call",points:750});
  if(ledger.delivered&&(ledger.banks||ledger.shotBumper))combos.push({name:"Special Delivery",points:500});
  const rebounds=ledger.banks+Number(ledger.shotBumper);
  if(rebounds>=2)combos.push({name:rebounds>=3?"Triple Bank":"Double Bank",points:350*Math.min(4,rebounds)});
  if(ledger.rule==="bank" && ledger.banks && ledger.shotBumper)combos.push({name:"Bank Relay",points:600});
  if(ledger.rule==="turbo" && ledger.turbo && ledger.falls>=1 && n>=3)combos.push({name:"Turbo Chain",points:400});
  if(ledger.rule==="forge" && ledger.flips && ledger.forge){
    factor++;
    combos.push({name:"Forge Loop",points:600});
  }
  else if(ledger.flips && ledger.falls>=2)combos.push({name:"Flip & Catch",points:250});
  if(ledger.secondary && ledger.waves>=2)combos.push({name:"Chain Reaction",points:250});
  return {factor,combos,points:ledger.base*factor+400*ledger.banks+300*Number(ledger.shotBumper)+50*ledger.bumpers+
    combos.reduce((sum,combo)=>sum+combo.points,0)};
}
const CHALLENGES={
  bank:{shots:15,seconds:5,round:70,turns:[7,12],feed:["CCMMKKCCBB","BBCCMMKKCCB"],label:"Bank shots matched"},
  turbo:{shots:12,seconds:4,round:42,turns:[4,7,10],feed:["FFBBCCMMPP","PPBBFFCCMMP","MMFFBBPPCC"],label:"Turbo Chains earned"},
  forge:{shots:9,seconds:6,round:45,turns:[3,7],feed:["CCFFMMBBKK","KKMMFFBBCCK"],label:"Flip into gold or break a shell"},
  switch:{shots:14,seconds:3.5,round:43,turns:[4,8,12],feed:["PPBBMMFFKK","KKBBPPMMFFK","FFBBKKMMPP"],label:"Bumper matches in a row"}
};
for(const level of LEVELS)level.shots=CHALLENGES[level.rule].shots;

class Game{
  constructor(level,emit=()=>{}){
    validateLevel(level);
    this.challenge=CHALLENGES[level.rule];this.roundRemaining=this.challenge.round;this.remaining=this.challenge.seconds;this.bankMatches=0;this.turboChains=0;this.feedIndex=0;this.dropTicks=0;
    this.level=level;this.emit=emit;
    this.feats=new Set();this.phase=0;this.switchStreak=0;
    this.bumpers=level.bumpers;
    this.snapObstacles=level.alternate?[...level.bumpers,...level.alternate]:level.bumpers;
    this.flippers=(level.flippers||[]).map(f=>({...f,activeUntil:0,cooldownUntil:0}));this.seed=level.seed;this.grid=new Map();this.bodies=[];
    this.slots=[...level.recipe].map(family=>({family,candy:null}));this.overflow=0;
    this.id=0;this.tick=0;this.shotId=0;this.score=0;this.charge=0;this.shots=level.shots;
    this.state="aim";this.armed=false;this.swapped=false;this.log=[];this.events=[];this.bag=[];
    this.opening=[...level.opening];
    level.rows.forEach((row,r)=>[...row].forEach((family,col)=>{
      if(CANDY[family])this.add(cellById.get(r*11+col),family);
    }));
    this.current=this.draw();this.next=this.draw();
  }
  event(kind,data={}){
    this.events.push({kind,tick:this.tick,shot:this.shotId,id:data.candy?.id??null});
    this.emit(kind,data);
  }
  random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  add(cell,family){
    const candy={id:++this.id,cell:cell.id,x:cell.x,y:cell.y,family,integrity:2};
    this.grid.set(cell.id,candy);
    return candy;
  }
  draw(){
    const active=new Set([...this.grid.values()].map(c=>c.family));
    while(this.opening.length){
      const family=this.opening.shift();
      if(active.has(family))return family;
    }
    this.bag=this.bag.filter(f=>active.has(f));
    if(!this.bag.length){
      this.bag=[...active,...active];
      for(let i=this.bag.length-1;i>0;i--){
        const j=Math.floor(this.random()*(i+1));
        [this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];
      }
    }
    return this.bag.pop()||null;
  }
  get trickComplete(){
    switch(this.level.rule){
      case "bank":return this.bankMatches>=2;
      case "turbo":return this.turboChains>=2;
      case "forge":return this.feats.has("Forge Loop");
      case "switch":return this.feats.has("Triple Switch");
    }
  }
  get nextDrop(){return this.challenge.turns[this.feedIndex];}
  get threatened(){return [...this.grid.values()].filter(c=>c.y+PITCH+R>=460);}
  advance(){
    if(this.shotId!==this.nextDrop)return;
    const feed=this.challenge.feed[this.feedIndex++];
    const layout=layouts[this.feedIndex%2];
    const moved=new Map();moved.layout=layout;
    for(const c of this.grid.values()){
      c.cell+=11;c.y=layout.byId.get(c.cell).y;moved.set(c.cell,c);
    }
    this.grid=moved;
    [...feed].forEach((f,col)=>this.add(layout.rows[0][col],f));
    this.dropTicks=DROP_TICKS;this.event("advance");
    if([...moved.values()].some(c=>c.y+R>=460)){
      this.state="lost";this.reason="Candy reached the danger line";
    }
  }
  spendAimTime(seconds){
    if(this.state!=="aim"||this.dropTicks)return;
    while(seconds>0){
      const spent=Math.min(seconds,this.remaining,this.roundRemaining);
      this.remaining-=spent;this.roundRemaining-=spent;seconds-=spent;
      if(this.roundRemaining===0){
        this.state="lost";this.reason="Round clock expired";
        this.event("settle",{state:"lost",count:0,points:0,factor:1,combos:[],reason:this.reason});
        return;
      }
      if(this.remaining>0)return;
      this.shots--;this.shotId++;
      this.armed=false;this.swapped=false;
      this.switchStreak=0;
      if(this.level.alternate){this.phase=1-this.phase;this.bumpers=this.phase?this.level.alternate:this.level.bumpers;}
      this.advance();this.event("expired");
      if(!this.shots || this.state==="lost"){
        this.remaining=0;this.state="lost";this.reason=this.reason||"Final shot clock expired";
        this.event("settle",{state:"lost",count:0,points:0,factor:1,combos:[],reason:this.reason});
        return;
      }
      this.remaining=this.challenge.seconds;if(this.dropTicks)return;
    }

  }
  swap(){
    if(this.state!=="aim" || this.swapped || this.armed || !this.next)return false;
    [this.current,this.next]=[this.next,this.current];this.swapped=true;
    this.log.push({action:"swap",tick:this.tick});
    return true;
  }
  arm(){
    if(this.state!=="aim" || this.charge<9)return false;
    this.armed=!this.armed;
    this.log.push({action:"arm",tick:this.tick});
    return true;
  }
  predict(angle){
    const blocked=[...this.snapObstacles];
    for(let step=1;step<=this.challenge.turns.length-this.feedIndex;step++)
      for(const b of this.snapObstacles)blocked.push({...b,y:b.y-PITCH*step});
    return trace(angle,this.grid,this.bumpers,this.armed,blocked);
  }
  fire(angle){
    if(this.state!=="aim" || this.dropTicks || !this.current)return false;
    this.hadThreat=this.shotId+1===this.nextDrop&&this.threatened.length>0;
    this.flight=this.predict(angle);this.time=0;this.pathIndex=1;
    this.state="flight";this.shots--;this.shotId++;
    this.ledger={credited:new Set(),base:0,banks:0,bumpers:0,multiplier:false,waves:0,rule:this.level.rule,shotBumper:false,turbo:false,forge:false,falls:0,flips:0,secondary:0};
    if(this.armed)this.charge-=9;
    this.log.push({action:"fire",tick:this.tick,angle});
    this.event("fire",{family:this.current});
    return true;
  }
  credit(candy,type){
    const l=this.ledger;
    if(l.credited.has(candy.id))return;
    l.credited.add(candy.id);l.base+=POINTS[type];
    if(type==="fall")l.falls++;
    if(type==="secondary")l.secondary++;
    const before=this.charge;
    this.charge=Math.min(18,this.charge+1);
    if(before<9 && this.charge>=9)this.event("charged");
    const slot=this.slots.findIndex(s=>!s.candy && s.family===candy.family);
    if(slot>=0 && type==="fall")l.delivered=true;
    if(slot>=0)this.slots[slot].candy=candy;
    else this.overflow++;
    this.event("collect",{candy,slot,type});
  }
  remove(candy,type){
    this.grid.delete(candy.cell);
    this.event("shatter",{candy,type});
    this.credit(candy,type);
  }
  support(){
    const supported=flood(this.grid,[...this.grid.keys()].filter(id=>id<11),()=>true);
    const detached=[...this.grid.values()].filter(c=>!supported.has(c.cell)).sort((a,b)=>a.id-b.id);
    if(!detached.length)return;
    this.ledger.waves++;
    for(const candy of detached){
      this.grid.delete(candy.cell);
      this.event("detach",{candy});
      if(this.ledger.waves>8 || this.bodies.length>=128){
        this.event("cap",{reason:"Cascade limit"});this.credit(candy,"fall");continue;
      }
      this.bodies.push({...candy,vx:this.random()*70-35,vy:this.random()*40-30,
        spin:this.random()*10-5,rotation:0,contacts:new Map()});
    }
  }
  land(){
    const hit=this.flight;
    this.state="resolve";this.time=0;
    if(hit.kind==="snap"){
      const candy=this.add(hit.cell,this.current);
      this.event("snap",{candy});
      const cluster=flood(this.grid,[candy.cell],c=>c.family===candy.family);
      if(cluster.size>=3){
        this.ledger.banks=Math.min(8,hit.banks);
        this.ledger.shotBumper=hit.path.some(p=>p.kind==="bumper");
        if(hit.banks>=8)this.event("cap",{reason:"Bank bonus capped at 8"});
        for(const id of cluster)this.remove(this.grid.get(id),"match");
        this.support();
      }
    }else if(hit.kind==="power"){
      for(const candy of hit.targets)this.remove(candy,"power");
      this.support();
    }else this.event("miss",{reason:hit.reason});
    if(!this.bodies.length)this.settle();
  }
  flip(side){
    if(this.state!=="resolve")return false;
    const f=this.flippers.find(flipper=>flipper.side===side);
    if(!f || this.tick<f.cooldownUntil)return false;
    f.activeUntil=this.tick+(this.feats.has("Flipper Save")?26:48);f.cooldownUntil=this.tick+64;
    this.log.push({action:"flip",side,tick:this.tick});
    this.event("flip",{target:f});
    return true;
  }
  fallingContact(p,target,kind,nx,ny){
    const speed=-(p.vx*nx+p.vy*ny);
    reflect(p,nx,ny,kind==="bumper"?1.08:.75);
    if(kind==="bumper")limit(p,650);
    const key=kind==="bumper"?target:target.id;
    const previous=p.contacts.get(key);
    if(previous && (!previous.separated || this.tick-previous.tick<22))return;
    p.contacts.set(key,{tick:this.tick,separated:false,target,radius:kind==="bumper"?39:34});
    if(kind==="bumper"){
      if(target.type==="turbo"){p.vx*=1.2;p.vy*=1.2;limit(p,650);this.ledger.turbo=true;}
      if(target.type==="forge" && p.flipped){this.ledger.forge=true;}
      if(this.ledger.bumpers<6)this.ledger.bumpers++;
      if(target.type==="multiplier")this.ledger.multiplier=true;
      this.event("bumper",{target,fall:true});
    }else if(speed>=180){
      target.integrity-=speed>=420?2:1;
      if(target.integrity<=0){
        if(p.flipped)this.ledger.forge=true;this.remove(target,"secondary");this.support();
      }else this.event("damage",{candy:target});
    }
  }
  moveBody(p,dt){
    p.vy+=1050*dt;limit(p,750);p.rotation+=p.spin*dt;
    let left=dt;
    for(let count=0;left>EPS && count<8;count++){
      let hit=null;
      const offer=(time,kind,target)=>{
        if(time!==null && time>=-EPS && time<=left+EPS && (!hit || time<hit.time-EPS))
          hit={time:Math.max(0,time),kind,target};
      };
      for(const candy of this.grid.values())offer(circleHit(p,candy,34,left),"candy",candy);
      for(const b of this.bumpers)offer(circleHit(p,b,39,left),"bumper",b);
      if(p.vx<0)offer((29-p.x)/p.vx,"wall");
      if(p.vx>0)offer((391-p.x)/p.vx,"wall");
      if(p.vy>0)for(const flipper of this.flippers){
        if(this.tick>=flipper.activeUntil || p.flipped)continue;
        const t=(flipper.y-p.y)/p.vy;
        if(Math.abs(p.x+p.vx*t-flipper.x)<=64)offer(t,"flipper",flipper);
      }
      if(p.vy>0)offer((510-p.y)/p.vy,"catch");
      const step=hit?hit.time:left;
      p.x+=step*p.vx;p.y+=step*p.vy;left-=step;
      if(!hit)break;
      if(hit.kind==="catch")return true;
      if(hit.kind==="flipper"){
        p.y-=.05;p.vx=hit.target.side==="left"?235:-235;p.vy=-620;p.flipped=true;
        this.feats.add("Flipper Save");this.ledger.flips++;this.event("flipHit",{target:hit.target,candy:p});
        continue;
      }
      if(hit.kind==="wall"){p.vx*=-.75;p.x+=Math.sign(p.vx)*.05;continue;}
      const target=hit.target,d=distance(p,target);
      const nx=d>EPS?(p.x-target.x)/d:0,ny=d>EPS?(p.y-target.y)/d:-1;
      const radius=hit.kind==="bumper"?39:34;
      p.x=target.x+nx*(radius+.05);p.y=target.y+ny*(radius+.05);
      this.fallingContact(p,target,hit.kind,nx,ny);
    }
    for(const contact of p.contacts.values()){
      if(distance(p,contact.target)>contact.radius+.5)contact.separated=true;
    }
    return p.y>=510 && p.vy>0;
  }
  collideBodies(a,b){
    const d=distance(a,b);
    if(d>=34)return;
    const nx=d>EPS?(b.x-a.x)/d:1,ny=d>EPS?(b.y-a.y)/d:0;
    const overlap=(34-d)/2;
    a.x=clamp(a.x-nx*overlap,29,391);a.y-=ny*overlap;
    b.x=clamp(b.x+nx*overlap,29,391);b.y+=ny*overlap;
    const toward=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
    if(toward<=0)return;
    const impulse=toward*.825;
    a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;
    limit(a,750);limit(b,750);
  }
  step(){
    if(this.dropTicks){this.dropTicks--;return;}
    if(this.state!=="flight" && this.state!=="resolve")return;
    this.tick++;this.time+=DT;
    if(this.state==="flight"){
      const path=this.flight.path;
      while(this.pathIndex<path.length && path[this.pathIndex].t<=this.time+EPS){
        const point=path[this.pathIndex++];
        if(point.kind==="wall" || point.kind==="bumper")this.event(point.kind,point);
      }
      if(this.time+EPS>=this.flight.time)this.land();
      return;
    }
    for(let half=0;half<2;half++){
      const active=[...this.bodies].sort((a,b)=>a.id-b.id);
      for(const body of active){
        if(this.moveBody(body,DT/2)){
          this.bodies.splice(this.bodies.indexOf(body),1);
          this.credit(body,"fall");
        }
      }
      const remaining=this.bodies;
      for(let i=0;i<remaining.length;i++)
        for(let j=i+1;j<remaining.length;j++)this.collideBodies(remaining[i],remaining[j]);
    }
    if(this.time+EPS>=4 && this.bodies.length){
      this.event("cap",{reason:"Cascade settled"});
      for(const body of this.bodies)this.credit(body,"fall");
      this.bodies=[];
    }
    if(!this.bodies.length)this.settle();
  }
  settle(){
    if(this.level.alternate){
      this.switchStreak=this.ledger.shotBumper?this.switchStreak+1:0;
      this.ledger.switchStreak=this.switchStreak;
      this.phase=1-this.phase;
      this.bumpers=this.phase?this.level.alternate:this.level.bumpers;
    }
    this.ledger.closeCall=this.hadThreat&&!this.threatened.length;
    const result=shotPoints(this.ledger);
    if(result.combos.some(c=>c.name==="Turbo Chain"))this.turboChains++;
    if(this.ledger.banks || this.ledger.shotBumper)this.feats.add("First Bank");
    if(this.ledger.falls)this.feats.add("Candy Catch");
    for(const combo of result.combos)this.feats.add(combo.name);
    if(this.ledger.banks || this.ledger.shotBumper){
      this.bankMatches++;
      result.bankMatch=true;
    }
    this.score+=result.points;
    this.armed=false;this.swapped=false;
    const unfilled=this.slots.filter(slot=>!slot.candy);
    this.reason="";
    if(unfilled.length||!this.trickComplete)this.advance();
    this.current=this.grid.size && [...this.grid.values()].some(c=>c.family===this.next)?this.next:this.draw();
    this.next=this.draw();
    if(this.state==="lost"){this.event("settle",{...result,count:this.ledger.credited.size,state:this.state,reason:this.reason});return;}
    if(!unfilled.length && this.trickComplete){this.state="won";this.score+=500;}
    else if(!this.shots){this.state="lost";this.reason="Out of shots";}
    else if([...this.grid.values()].some(c=>c.y+R>=460)){this.state="lost";this.reason="Candy reached the danger line";}
    else if(!this.grid.size){this.state="lost";this.reason=unfilled.length?"Tray empty with an unfinished order":"Tray cleared before the trick goal";}
    else if(unfilled.some(s=>!this.challenge.feed.slice(this.feedIndex).some(row=>row.includes(s.family)) && ![...this.grid.values()].some(c=>c.family===s.family) && s.family!==this.current && s.family!==this.next)){
      this.state="lost";this.reason="A required candy is gone. This order can’t be filled.";
    }else{this.state="aim";this.remaining=this.challenge.seconds;}
    this.event("settle",{...result,count:this.ledger.credited.size,state:this.state,reason:this.reason});
  }
}
if(typeof module!=="undefined")module.exports={Game,LEVELS,trace,shotPoints,DT,MAX_ANGLE};
