const $=id=>document.getElementById(id);
const board=$("board"),ctx=board.getContext("2d");
const motion=matchMedia("(prefers-reduced-motion: reduce)");
const prefsKey="mindsports.krystal.v1";
const bitmap=document.createElement("canvas");
bitmap.width=420;bitmap.height=600;
let prefs={};
try{prefs=JSON.parse(localStorage.getItem(prefsKey)||"{}")||{};}catch{}
let game,angle=0,prediction,overlay="home",trayIndex=0,pendingTray=0;
let muted=prefs.muted??true,audio,voices=0,lastHit=0,last=0,recoil=0,accum=0,pointer=null;
let effects=[],slotFlights=[],slotViews=[],dirty=true,clock=0,message="",resultAt=0;
if(["pink","gold","cyan"].includes(prefs.ribbon))$("ribbon").value=prefs.ribbon;
function savePrefs(){
  prefs={...prefs,muted,ribbon:$("ribbon").value};
  try{localStorage.setItem(prefsKey,JSON.stringify(prefs));}catch{}
}
function sound(frequency,duration=.13,type="sine",gain=.09,end=frequency,delay=0){
  if(muted||!audio||audio.state!=="running"||voices>=12)return;
  const t=audio.currentTime+delay,osc=audio.createOscillator(),vol=audio.createGain();voices++;
  osc.onended=()=>voices--;osc.type=type;osc.frequency.setValueAtTime(frequency,t);
  osc.frequency.exponentialRampToValueAtTime(end,t+duration);
  vol.gain.setValueAtTime(gain,t);vol.gain.exponentialRampToValueAtTime(.001,t+duration);
  osc.connect(vol).connect(audio.destination);osc.start(t);osc.stop(t+duration);
}
function unlockSound(){
  if(muted)return;
  try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});}catch{}
}
function shape(c,f){
  c.beginPath();
  if(f==="C"){
    c.moveTo(0,13);c.bezierCurveTo(-5,12,-20,1,-15,-9);c.bezierCurveTo(-12,-16,-4,-15,0,-10);
    c.bezierCurveTo(4,-15,12,-16,15,-9);c.bezierCurveTo(20,1,5,12,0,13);
  }else if(f==="F"){
    c.moveTo(-15,0);c.bezierCurveTo(-18,-8,-10,-13,-7,-10);c.bezierCurveTo(-5,-19,9,-19,11,-9);
    c.bezierCurveTo(21,-8,19,7,12,11);c.bezierCurveTo(3,16,-7,13,-12,11);c.bezierCurveTo(-17,9,-20,4,-15,0);
  }else if(f==="K"){
    c.roundRect(-14,-14,28,28,5);
  }else if(f==="P"){
    for(let i=0;i<=96;i++){const a=i*Math.PI/48,r=13+2.8*Math.cos(a*5);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
  }else{
    const points=f==="B"?[[0,-17],[12,-8],[14,5],[0,17],[-14,5],[-12,-8]]:
      [[-13,-7],[-4,-15],[10,-13],[16,-2],[10,13],[-5,15],[-16,5]];
    points.forEach(([x,y])=>c.lineTo(x,y));
  }
  c.closePath();
}
const cabinet=new Image();
cabinet.onload=()=>drawBackdrop();
cabinet.src="%%CABINET%%";
const crewImages={};
for(const [id,url] of Object.entries(/*CREW_ASSETS*/{})){
  const sprite=new Image();
  sprite.onload=()=>{crewImages[id]=sprite;dirty=true;};
  sprite.src=url;
}
function candyArt(c,f,x,y,{scale=1,rotation=0,ghost=false,crack=false,blink=false,face="idle",glow=false}={}){
  if(!CANDY[f])return;
  const a=CANDY[f];c.save();c.translate(x,y);c.rotate(rotation);c.scale(scale,scale);
  shape(c,f);
  if(ghost){
    c.fillStyle=a.color+"30";c.strokeStyle=a.light+"a0";c.lineWidth=1.2;c.fill();c.stroke();c.restore();return;
  }
  const sprite=crewImages[f];
  if(sprite){
    const breathe=motion.matches?1:1+.018*Math.sin(clock/450+x*.17+y*.13);
    c.scale(1/breathe,breathe*(blink?.965:1));
    if(glow){c.shadowColor=a.light;c.shadowBlur=9;}
    c.drawImage(sprite,-17,-17,34,34);
    if(crack){
      c.strokeStyle="#fff4e9";c.lineWidth=1.5;c.beginPath();c.moveTo(-8,-12);c.lineTo(-2,-6);c.lineTo(-4,-1);c.lineTo(3,3);c.lineTo(1,12);c.stroke();
    }
    c.restore();return;
  }
  const body=c.createRadialGradient(-7,-10,1,2,2,22);
  body.addColorStop(0,a.light);body.addColorStop(.42,a.color);body.addColorStop(.79,a.fill);
  body.addColorStop(1,"#40124e");
  c.fillStyle=body;c.shadowColor=glow?"#ffe079":"#17042b";c.shadowBlur=glow?13:4;c.shadowOffsetY=2;c.fill();
  c.shadowBlur=0;c.shadowOffsetY=0;
  c.strokeStyle=a.light;c.lineWidth=1.35;c.stroke();
  c.save();c.clip();
  c.fillStyle="#ffffff30";
  c.beginPath();c.moveTo(-17,-8);c.lineTo(-5,-18);c.lineTo(11,-12);c.lineTo(-6,-3);c.fill();
  c.fillStyle="#230d572e";
  c.beginPath();c.moveTo(8,-11);c.lineTo(18,3);c.lineTo(6,18);c.lineTo(5,4);c.fill();
  for(let i=0;i<21;i++){
    const dx=(i*51)%31-15,dy=(i*71)%29-14;
    c.fillStyle=i%3?"#fff9":"#fff4";c.fillRect(dx,dy,i%4===0?1.4:.7,i%4===0?1.4:.7);
  }
  if(f==="C"){
    const core=c.createRadialGradient(-2,1,1,0,2,11);
    core.addColorStop(0,"#fa2068cc");core.addColorStop(.65,"#a50032bb");core.addColorStop(1,"#ff91ab11");
    c.fillStyle=core;c.beginPath();c.ellipse(0,2,11,10,0,0,Math.PI*2);c.fill();
    c.strokeStyle="#fff5e6dd";c.lineWidth=1.8;c.beginPath();c.moveTo(-13,-5);c.quadraticCurveTo(-12,-13,-6,-11);c.stroke();
  }
  c.restore();c.strokeStyle="#3c1942";c.lineWidth=1.5;
  for(const eye of [-5,5]){
    if(blink||(f==="C" && eye<0 && face!=="loaded" && face!=="fall")){
      c.beginPath();c.arc(eye,-2,2.3,Math.PI,2*Math.PI);c.stroke();continue;
    }
    c.fillStyle="#fff5ff";c.beginPath();c.ellipse(eye,-2,3.45,4,0,0,Math.PI*2);c.fill();
    c.fillStyle="#291336";c.beginPath();c.ellipse(eye+(face==="loaded"?.7:.3),face==="loaded"?-3:-1.7,2.15,2.6,0,0,Math.PI*2);c.fill();
    c.fillStyle="white";c.fillRect(eye-.65,-3.4,1,1);
  }
  c.fillStyle="#321237";c.beginPath();
  if(face==="fall")c.ellipse(0,6,2.5,2.2,0,0,Math.PI*2);
  else{c.moveTo(-3.5,4);c.quadraticCurveTo(1,6,4,3.8);c.quadraticCurveTo(1,12,-3.5,4);}
  c.fill();
  if(crack){
    c.strokeStyle="#48103d";c.lineWidth=2;c.beginPath();c.moveTo(-10,-12);c.lineTo(-2,-6);c.lineTo(-4,0);c.lineTo(4,4);c.lineTo(2,12);c.moveTo(-4,0);c.lineTo(-11,5);c.stroke();
    c.translate(.7,-.4);c.strokeStyle="#fff";c.lineWidth=.8;c.stroke();
  }
  c.restore();
}
let payout=null;
let scoreRoll=null;
function effect(kind,data){
  switch(kind){
    case "expired":pointer=null;message="Time up · One shot spent";aim(angle);sound(180,.12,"triangle");break;
    case "fire":recoil=clock;sound(470,.13,"triangle",.11,850);message="Candy in play";break;
    case "wall":effects.push({kind:"ring",x:data.x,y:data.y,color:"#ffe4a4",at:clock});sound(750,.1);break;
    case "bumper":{
      const b=data.target;effects.push({kind:"ring",x:b.x,y:b.y,color:b.type==="turbo"?"#73faff":"#ffc0ff",at:clock,bumper:b});
      sound(b.type==="turbo"?1280:980,.17,"sine",.09,660);break;}
    case "flip":sound(260,.12,"triangle",.08,390);break;
    case "flipHit":
      effects.push({kind:"ring",x:data.candy.x,y:data.candy.y,color:"#ffe387",at:clock});
      sound(580,.2,"triangle",.09,1160);break;
    case "damage":effects.push({kind:"ring",x:data.candy.x,y:data.candy.y,color:"#fff2bf",at:clock});sound(222,.08,"triangle");break;
    case "shatter":{
      const c=data.candy;effects.push({kind:"burst",c,at:clock});
      if(clock-lastHit>44){if(c.family==="C"){sound(2100,.045,"sawtooth",.05,310);sound(290,.15,"sine",.13,70,.09);}else sound(180,.08,"sawtooth",.057,95);sound(390,.23,"triangle",.09,125);lastHit=clock;}
      break;}
    case "collect":slotFlights.push({...data,at:clock+(data.type==="fall"?0:data.candy.family==="C"?370:150)});break;
    case "charged":message="Gush Shot ready · arm it when you want";sound(740,.26,"sine",.08,1200);break;
    case "miss":message=data.reason;break;
    case "settle":{
      if(data.count){
        const title=data.count>=15?"Jackpot KaBop!":data.count>=10?"Sugar Storm":data.count>=6?"Krystal Crush":"Sweet Crunch";
        message=title+" · +"+data.points.toLocaleString()+" · "+data.factor+"×";
        if(data.combos.length)message=data.combos.map(c=>c.name+" +"+c.points).join(" · ")+" · "+message;
        if(game.charge>=9)message+=" · Gush ready";
      }else if(message==="Candy in play")message="Aim for a group of three";
      if(data.points>0 && !motion.matches){
        scoreRoll={from:game.score-data.points-(data.state==="won"?500:0),to:game.score,at:clock};
      }
      if(data.bankMatch || data.combos.length){
        payout={at:clock,title:data.combos.at(-1)?.name||"Bank Shot",points:data.points};
        [523,659,784,1047].forEach((hz,i)=>sound(hz,.16,"triangle",.08,hz,i*.06));
      }
      if(data.state==="won" || data.state==="lost"){
        resultAt=clock+(data.state==="won"&&!motion.matches?1450:220);
        if(data.state==="won"){
          for(const frequency of [523,659,784,1047])sound(frequency,.65,"sine",.035);
          effects.push({kind:"celebration",at:clock});
        }
      }
      break;}
  }
  dirty=true;
}
function rail(c,x){
  const grad=c.createLinearGradient(x-5,0,x+5,0);
  ["#643079","#e9a5ff","#7d54d2","#72e9ff","#482d70"].forEach((color,i)=>grad.addColorStop(i/4,color));
  c.fillStyle=grad;c.fillRect(x-5,9,10,576);
  for(let y=22;y<560;y+=32){c.fillStyle="#ffdbf1b0";c.fillRect(x-1,y,2,11);}
}
function drawBackdrop(){
  const c=bitmap.getContext("2d");
  const g=c.createRadialGradient(210,225,15,210,365,335);
  g.addColorStop(0,"#321350");g.addColorStop(.7,"#1d123a");g.addColorStop(1,"#120b25");c.fillStyle=g;c.fillRect(0,0,420,600);
  if(cabinet.complete && cabinet.naturalWidth)c.drawImage(cabinet,0,0,420,600);
  c.fillStyle="#aa6cd722";
  for(let y=20;y<520;y+=16)for(let x=24;x<410;x+=16){c.beginPath();c.arc(x,y,.8,0,Math.PI*2);c.fill();}
  c.strokeStyle="#c07af21b";c.lineWidth=2;
  for(let x=48;x<410;x+=36){c.beginPath();c.moveTo(x,10);c.lineTo(x,340+(x%70));c.stroke();}
  rail(c,7);rail(c,413);
  const chrome=c.createLinearGradient(0,0,0,25);chrome.addColorStop(0,"#9e62de");chrome.addColorStop(.48,"#633796");chrome.addColorStop(1,"#f2a3e5");
  c.fillStyle=chrome;c.fillRect(0,0,420,16);
  c.setLineDash([5,7]);c.strokeStyle="#ff84b588";c.lineWidth=1;c.beginPath();c.moveTo(12,460);c.lineTo(408,460);c.stroke();c.setLineDash([]);
  c.font="700 9px system-ui";c.fillStyle="#e8a3c4";c.fillText("DANGER LINE",22,453);
  c.fillStyle="#ef93ff22";c.beginPath();c.roundRect(19,505,382,11,5);c.fill();
  c.fillStyle="#f4aeff75";c.fillRect(27,510,366,1);
  c.fillStyle="#e1a9ef";c.textAlign="center";c.font="bold 8px system-ui";c.fillText("GIFT BOX COLLECTOR",210,504);
  c.fillStyle="#b171e44d";c.beginPath();c.roundRect(114,578,192,16,8);c.fill();
  c.fillStyle="#ccade9";c.font="800 8px system-ui";c.fillText("K R Y S T A L   B L A S T E R",210,589);
}
function bumperArt(b){
  const turbo=b.type==="turbo",forge=b.type==="forge";
  const rim=forge?"#ffd162":turbo?"#39daff":"#f065ee";
  const hit=effects.findLast(e=>e.bumper===b),age=hit?(clock-hit.at)/170:1;
  if(b.returnGate){
    ctx.save();ctx.translate(b.x,b.y);
    ctx.strokeStyle="#72e8ff70";ctx.lineWidth=2;
    for(const dy of [-58,-42,31]){ctx.beginPath();ctx.moveTo(-6,dy);ctx.lineTo(0,dy+5);ctx.lineTo(6,dy);ctx.stroke();}
    ctx.strokeStyle=age<1?"#fff8b7":"#70efffc0";
    ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.beginPath();ctx.arc(0,0,22,0,Math.PI*2);ctx.stroke();
    ctx.setLineDash([]);ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#bdf8ff";
    ctx.font="700 8px system-ui";ctx.fillText("RETURN",0,0);ctx.restore();return;
  }
  const scale=age<1&&!motion.matches?1-.1*Math.sin(age*Math.PI*2):1;
  ctx.save();ctx.translate(b.x,b.y);ctx.scale(scale,scale);
  ctx.fillStyle="#0007";ctx.beginPath();ctx.ellipse(0,5,23,20,0,0,Math.PI*2);ctx.fill();
  const g=ctx.createRadialGradient(-7,-9,2,0,0,24);
  g.addColorStop(0,turbo?"#4693ed":"#b55be7");g.addColorStop(.65,turbo?"#174d9f":"#561d85");
  g.addColorStop(.85,rim);g.addColorStop(1,"#ffebff");
  ctx.shadowColor=rim;ctx.shadowBlur=age<1?22:9;ctx.fillStyle=g;
  ctx.beginPath();ctx.arc(0,0,22,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.strokeStyle=turbo?"#bdfaff":"#ffa0f5";ctx.beginPath();ctx.arc(0,0,16,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle="#fff2bd";ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="900 17px system-ui";ctx.fillText(forge?"✦":turbo?"ϟ":"2×",0,0);ctx.restore();
}
function drawFlipper(f){
  const active=game.tick<f.activeUntil;
  const incoming=game.state==="resolve" && game.tick>=f.cooldownUntil && game.bodies.some(c=>{
    const time=(f.y-c.y)/Math.max(1,c.vy);
    return !c.flipped && c.vy>0 && time>=0 && time<.32 && Math.abs(c.x+c.vx*time-f.x)<68;
  });
  $(f.side+"Flip").classList.toggle("incoming",incoming);
  ctx.save();ctx.translate(f.x,f.y);
  if(active){
    ctx.fillStyle="#ffd58238";ctx.fillRect(-64,-3,128,6);
  }
  ctx.translate(f.side==="left"?-54:54,12);
  ctx.rotate((f.side==="left"?1:-1)*(active?-.34:.18));
  ctx.fillStyle=active||incoming?"#ffe68a":"#9d648d";ctx.strokeStyle="#ffddae";ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(f.side==="left"?-6:-110,-6,116,12,6);ctx.fill();ctx.stroke();
  ctx.fillStyle="#44235d";ctx.beginPath();ctx.arc(0,0,4,0,Math.PI*2);ctx.fill();
  ctx.restore();
}
function launcher(){
  ctx.save();ctx.translate(210,548);
  const charged=game.charge>=9||game.armed;
  ctx.shadowColor=charged?"#ffe28a":"#c95afa";ctx.shadowBlur=13;
  ctx.fillStyle="#3f2368";ctx.beginPath();ctx.ellipse(0,11,49,16,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.strokeStyle=charged?"#ffe594":"#f1aaff";ctx.stroke();
  ctx.rotate(angle);const kick=motion.matches||!recoil?0:Math.max(0,1-(clock-recoil)/180)*10;ctx.translate(0,kick);
  const g=ctx.createLinearGradient(-23,0,23,0);
  ["#fa97ff","#6940a3","#352d6a","#51c2e9","#ffc1ed"].forEach((color,i)=>g.addColorStop(i/4,color));
  ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(-22,-29,44,49,14);ctx.fill();
  ctx.strokeStyle="#ffe0a7";ctx.lineWidth=3;ctx.stroke();
  ctx.fillStyle="#191433";ctx.beginPath();ctx.roundRect(-17,-22,34,41,12);ctx.fill();
  ctx.strokeStyle=charged?"#ffe587":"#83eafa";ctx.lineWidth=2;ctx.stroke();
  if(game.state!=="flight"&&game.state!=="resolve")candyArt(ctx,game.current,0,0,{face:"loaded",glow:game.armed});
  ctx.restore();
  ctx.save();ctx.fillStyle="#332951";ctx.strokeStyle="#9aeaff";ctx.beginPath();ctx.roundRect(275,529,47,39,11);ctx.fill();ctx.stroke();
  candyArt(ctx,game.next,298,548,{scale:.82});ctx.fillStyle="#bceaff";ctx.font="bold 8px system-ui";ctx.textAlign="center";ctx.fillText("NEXT",298,525);ctx.restore();
}
function drawGuide(){
  if(!prediction||overlay&&overlay!=="home"||game.state!=="aim")return;
  const path=prediction.path;
  ctx.save();ctx.lineWidth=2.6;ctx.setLineDash([2,8]);ctx.lineCap="round";ctx.shadowColor="#12051d";ctx.shadowBlur=4;
  path.slice(1).forEach((p,i)=>{
    const a=path[i];ctx.strokeStyle=i===0?"#e8ffff":"#ffe09a";
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(p.x,p.y);ctx.stroke();
    if(p.kind==="bumper"||p.kind==="wall"){
      ctx.fillStyle=p.kind==="bumper"?"#94f5ff":"#ffe08b";ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();
    }
  });
  ctx.setLineDash([]);const end=path.at(-1);
  if(prediction.kind==="snap"){
    for(const c of prediction.matchPreview||[]){
      ctx.save();ctx.translate(c.x,c.y);shape(ctx,c.family);ctx.strokeStyle="#fff6bd";ctx.lineWidth=2;
      ctx.globalAlpha=motion.matches?.85:.7+.25*Math.sin(clock/185);ctx.stroke();ctx.restore();
    }
    candyArt(ctx,game.current,prediction.cell.x,prediction.cell.y,{ghost:true});
    ctx.strokeStyle="#fff4bf";ctx.beginPath();ctx.arc(prediction.cell.x,prediction.cell.y,18,0,Math.PI*2);ctx.stroke();
  }else if(prediction.kind==="power"){
    for(const c of prediction.targets){ctx.strokeStyle="#ffe89c";ctx.beginPath();ctx.arc(c.x,c.y,18,0,Math.PI*2);ctx.stroke();}
  }else{
    ctx.fillStyle="#ffacc7";ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.fillText("MISS",clamp(end.x,37,383),clamp(end.y-9,23,536));
  }
  ctx.restore();
}
function drawEffects(){
  effects=effects.filter(e=>clock-e.at<(e.kind==="celebration"?1450:e.kind==="burst"?560:320)).slice(-48);
  for(const e of effects){
    const age=clock-e.at;
    ctx.save();
    if(e.kind==="ring"){
      ctx.globalAlpha=1-age/320;ctx.strokeStyle=e.color;ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(e.x,e.y,6+(motion.matches?7:age/12),0,Math.PI*2);ctx.stroke();
    }else if(e.kind==="burst"){
      const a=CANDY[e.c.family];ctx.translate(e.c.x,e.c.y);
      if(age<115)candyArt(ctx,e.c.family,0,0,{scale:1+.08*age/115,crack:true});
      if(age>=90){
        const t=(age-90)/470;ctx.globalAlpha=Math.max(0,1-t);
        ctx.fillStyle=a.fill;ctx.strokeStyle=a.light;
        ctx.beginPath();ctx.ellipse(0,0,12*(1-t),10*(1-t),0,0,Math.PI*2);ctx.fill();
        if(e.c.family==="C"&&!motion.matches){
          const gap=12*t;
          ctx.strokeStyle="#da124c";ctx.lineWidth=Math.max(.6,4*(1-t));
          ctx.beginPath();ctx.moveTo(-gap,1);ctx.quadraticCurveTo(0,3+12*t,gap,1);ctx.stroke();
          for(const side of [-1,1]){
            ctx.save();ctx.translate(side*gap,4*t);ctx.rotate(side*t*.42);
            ctx.beginPath();ctx.rect(side<0?-20:0,-18,20,36);ctx.clip();
            if(crewImages.C)ctx.drawImage(crewImages.C,-17,-17,34,34);
            shape(ctx,"C");ctx.fillStyle="#f34a7c50";ctx.fill();ctx.strokeStyle="#ffbfcb";ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
          }
        }
        if(!motion.matches)for(let i=0;i<16;i++){
          const r=(i*24+e.c.id*5)*Math.PI/180,d=6+t*(20+i%5*5);
          const x=Math.cos(r)*d,y=Math.sin(r)*d+t*t*13;
          ctx.beginPath();
          if(i<9){
            ctx.fillStyle=a.color+"a0";ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(r)*6,y+Math.sin(r)*6);
            ctx.lineTo(x-3,y+3);ctx.closePath();ctx.fill();ctx.stroke();
          }else{
            const stretch=a.material==="caramel"?2.8:a.material==="jam"?1.8:1;
            ctx.fillStyle=a.fill;ctx.ellipse(x,y,3*stretch,3-i%3*.5,r,0,Math.PI*2);ctx.fill();
            ctx.fillStyle="#fff9";ctx.fillRect(x-1,y-1,1.5,1.5);
          }
        }
      }
    }else if(!motion.matches){
      for(let i=0;i<60;i++){
        ctx.fillStyle=["#ffdd83","#a8f6ff","#ff9de9"][i%3];
        const y=(age*.19+i*79)%620,x=(i*103)%410+8;
        ctx.globalAlpha=1-age/1550;ctx.fillRect(x+Math.sin(i+age/120)*9,y,4,3);
      }
    }
    ctx.restore();
  }
}
function render(){
  ctx.setTransform(2,0,0,2,0,0);ctx.drawImage(bitmap,0,0);
  if(game.level.alternate){
    const waiting=game.phase?game.level.bumpers:game.level.alternate;
    ctx.save();ctx.lineWidth=1.4;ctx.strokeStyle="#f7c5ff70";ctx.setLineDash([3,5]);
    for(const b of waiting){ctx.beginPath();ctx.arc(b.x,b.y,22,0,Math.PI*2);ctx.stroke();}
    ctx.restore();
  }
  for(const b of game.bumpers)bumperArt(b);
  for(const f of game.flippers)drawFlipper(f);
  for(const c of game.grid.values()){
    const phase=clock+c.id*347;
    candyArt(ctx,c.family,c.x,c.y,{crack:c.integrity===1,blink:!motion.matches&&phase%3527<95});
  }
  for(const c of game.bodies)candyArt(ctx,c.family,c.x,c.y,{rotation:motion.matches?0:c.rotation,face:"fall",crack:c.integrity===1});
  launcher();
  if(game.state==="flight"){
    const path=game.flight.path,i=clamp(game.pathIndex,1,path.length-1),a=path[i-1],b=path[i];
    const time=game.time+accum/1000,t=clamp((time-a.t)/Math.max(EPS,b.t-a.t),0,1);
    const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
    if(!motion.matches){ctx.strokeStyle=CANDY[game.current].light+"8b";ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a.x+(x-a.x)*.8,a.y+(y-a.y)*.8);ctx.stroke();}
    candyArt(ctx,game.current,x,y,{glow:game.armed,face:"loaded"});
  }
  drawEffects();drawGuide();
  const age=payout?clock-payout.at:Infinity;
  const urgent=game.remaining<=2&&game.state==="aim";
  ctx.save();
  for(let i=0;i<22;i++){
    const lit=(i+(motion.matches?0:Math.floor(clock/(age<1250?70:240))))%5<2;
    ctx.fillStyle=lit?(urgent?"#ff777a":age<1250?"#ffdc70":"#efb4ff"):"#573867";
    for(const x of [6,414]){ctx.beginPath();ctx.arc(x,32+i*24,lit?2.6:1.6,0,Math.PI*2);ctx.fill();}
  }
  if(age<1250 && !overlay && game.state!=="flight"){
    ctx.globalAlpha=motion.matches?1:Math.min(1,(1250-age)/220);
    if(!motion.matches){
      for(let i=0;i<30;i++){
        const direction=i*2.39996, t=Math.min(1,age/1000);
        const x=210+Math.cos(direction)*(85+70*t);
        const y=318+Math.sin(direction)*(15+68*t)+30*t*t;
        ctx.save();ctx.translate(x,y);ctx.rotate(direction+4*t);
        ctx.fillStyle=i%3===0?"#91f6ff":i%3===1?"#ffd674":"#ff9be5";
        ctx.fillRect(-2,-3,4*(1-t)+1,5);ctx.restore();
      }
    }
    ctx.textAlign="center";ctx.font="900 17px system-ui";
    ctx.fillStyle="#31133e";ctx.strokeStyle="#ffdf87";ctx.lineWidth=2;
    ctx.beginPath();ctx.roundRect(91,296,238,49,12);ctx.fill();ctx.stroke();
    ctx.fillStyle="#ffe6a0";ctx.fillText(payout.title.toUpperCase(),210,317);
    ctx.font="bold 13px system-ui";ctx.fillStyle="#fff";
    ctx.fillText("+"+payout.points.toLocaleString(),210,336);
  }
  ctx.restore();
}
const flyingLayer=document.createElement("canvas");
flyingLayer.setAttribute("aria-hidden","true");
flyingLayer.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4";
document.body.append(flyingLayer);
const fly=flyingLayer.getContext("2d");
function paintFlights(){
  const w=innerWidth,h=innerHeight,dpr=Math.min(2,devicePixelRatio);
  if(flyingLayer.width!==Math.round(w*dpr)||flyingLayer.height!==Math.round(h*dpr)){
    flyingLayer.width=Math.round(w*dpr);flyingLayer.height=Math.round(h*dpr);
  }
  fly.setTransform(dpr,0,0,dpr,0,0);fly.clearRect(0,0,w,h);
  if(!slotFlights.length)return;
  const field=board.getBoundingClientRect();
  slotFlights=slotFlights.filter(f=>{
    const age=clock-f.at,duration=motion.matches?0:330;
    if(age>=duration){dirty=true;return false;}
    if(age<0)return true;
    const r=(slotViews[f.slot]?.parentNode||$("overflow")).getBoundingClientRect();
    const t=age/duration,ease=t*t*(3-2*t);
    const x=field.left+f.candy.x*field.width/420,y=field.top+f.candy.y*field.height/600;
    candyArt(fly,f.candy.family,x+(r.left+r.width/2-x)*ease,
      y+(r.top+r.height/2-y)*ease-Math.sin(t*Math.PI)*45,{scale:.7-.14*t,glow:true});
    return true;
  });
}
function makeSlots(){
  $("slots").replaceChildren();
  slotViews=game.slots.map(({family})=>{
    const slot=document.createElement("div"),c=document.createElement("canvas");
    c.width=64;c.height=54;c.setAttribute("aria-hidden","true");
    slot.className="slot";slot.title=CANDY[family].name;slot.setAttribute("role","img");slot.append(c);$("slots").append(slot);
    return c;
  });
}
const rules={
  bank:"Bank Relay +600 · Match after hitting a wall and a bumper.",
  turbo:"Turbo Chain +400 · Bounce falling candy off Turbo or the return gate during a shot that collects at least three.",
  forge:"Forge Loop +600 and +1× · Flip a falling candy into the gold bumper or trigger a secondary shatter during the same shot.",
  switch:"Switchback Streak +450 and +1× · Match off a bumper on consecutive shots. Bumpers swap sides after each shot."
};
function update(){
  $("score").textContent=game.score.toLocaleString();
  $("shots").textContent=game.shots;
  $("timer").textContent=Math.ceil(game.remaining)+"s";
  $("timer").parentNode.classList.toggle("urgent",game.remaining<=2);
  $("trick").textContent=(game.trickComplete?"✓ ":"")+game.challenge.label+(game.level.rule==="bank"?" · "+Math.min(2,game.bankMatches)+"/2":"");
  $("loaded").textContent=CANDY[game.current]?.name||"—";
  $("next").textContent=CANDY[game.next]?.name||"";
  const aiming=game.state==="aim"&&!overlay;
  $("swap").disabled=!aiming||game.swapped||game.armed||!game.next;
  $("power").disabled=!aiming||game.charge<9&&!game.armed;
  $("power").classList.toggle("ready",game.charge>=9||game.armed);
  $("power").setAttribute("aria-pressed",game.armed);
  $("charge").textContent=game.armed?"Armed · click to cancel":game.charge+" / 9";
  $("pause").disabled=overlay==="home"||game.state==="won"||game.state==="lost"||overlay==="confirm";
  $("pause").textContent=overlay==="paused"?"Resume":"Pause";
  $("mute").textContent=muted?"Sound off":"Sound on";$("mute").setAttribute("aria-pressed",muted);
  $("gift").dataset.ribbon=$("ribbon").value;
  $("gift").classList.toggle("won",game.state==="won"&&!slotFlights.some(f=>f.slot>=0));
  $("progress").textContent=game.slots.filter(s=>s.candy).length+" / "+game.slots.length;
  $("overflow").textContent="Overflow · "+game.overflow;
  game.slots.forEach((s,i)=>{
    const c=slotViews[i],view=c.getContext("2d");
    const filled=Boolean(s.candy&&!slotFlights.some(f=>f.slot===i));
    c.parentNode.dataset.filled=filled;
    c.parentNode.setAttribute("aria-label",CANDY[s.family].name+(filled?", collected":", needed"));
    view.clearRect(0,0,64,54);candyArt(view,s.family,32,28,{scale:1.45,ghost:!filled});
  });
  const needed=[...new Set(game.slots.filter(s=>!s.candy).map(s=>CANDY[s.family].name))];
  $("needs").textContent=needed.length?"Still needed · "+needed.join(", "):"Assortment complete";
  $("rule").textContent=(game.level.rule==="bank"?
    (game.current==="M" && needed.includes("Karamel")?"Match Mel to release the hanging Karamels.":needed.includes("Blu")?"Blu hangs below the left Cherry pair. Look for a bank off the violet bumper.":rules.bank):rules[game.level.rule])+(game.level.alternate&&game.switchStreak?
    " Streak: "+game.switchStreak+".":"");
  $("rule").hidden=game.state==="won"||game.state==="lost";
  $("flippers").hidden=!game.flippers.length;
  for(const f of game.flippers){
    $(f.side+"Flip").disabled=Boolean(overlay)||game.state!=="resolve"||game.tick<f.cooldownUntil;
    $(f.side+"Flip").setAttribute("aria-pressed",game.tick<f.activeUntil);
  }
  const status=game.state==="resolve"?"Cascade settling"+(game.ledger.multiplier?" · Multiplier active":""):message;
  if($("status").textContent!==status)$("status").textContent=status;
  dirty=false;
}
function show(kind){
  last=performance.now();overlay=kind;pointer=null;dirty=true;
  const visible=Boolean(kind);
  $("overlay").hidden=!visible;$("overlay").dataset.view=kind||"";
  if(!visible){board.focus({preventScroll:true});return;}
  $("keepsake").hidden=kind!=="result";
  $("brief").hidden=kind!=="home";
  $("cancel").hidden=kind!=="confirm";
  $("nextTray").hidden=!(kind==="result"&&game.state==="won"&&trayIndex+1<LEVELS.length);
  $("ribbonLabel").hidden=kind!=="home";
  if(kind==="home"){
    $("heading").textContent=game.level.name;
    $("description").textContent="Fill all 12 gift slots. "+game.challenge.label+".";
    $("trayTip").textContent={
      bank:"Bounce off a wall or bumper before matching three candies. Do it on two separate shots.",
      turbo:"Bounce a falling candy off Turbo or the return gate during a shot that collects three or more candies.",
      forge:"As a candy falls toward a paddle, press Z or M or tap the lit flipper to send it back up.",
      switch:"Make bumper-assisted matches on consecutive shots. The bumpers swap sides between shots."
    }[game.level.rule];
    $("primary").textContent="Start level";
  }else if(kind==="paused"){
    $("heading").textContent="Paused";$("description").textContent="Your shot will resume where it stopped.";$("primary").textContent="Resume";
  }else if(kind==="confirm"){
    $("heading").textContent="Start a new round?";$("description").textContent="This round’s score and gift box will reset.";$("primary").textContent="Start over";
  }else{
    const won=game.state==="won";
    $("heading").textContent=won?"Gift box complete!":"Round over";
    $("description").textContent=(won?"12 candies wrapped · +500 box bonus":game.reason)+" · "+game.score.toLocaleString()+" points";
    const art=$("assortment").getContext("2d");art.clearRect(0,0,208,114);
    game.slots.forEach((slot,i)=>{
      const x=38+(i%4)*44,y=21+Math.floor(i/4)*36;
      art.fillStyle="#200f38";art.beginPath();art.roundRect(x-20,y-16,40,33,7);art.fill();
      candyArt(art,slot.family,x,y,{ghost:!slot.candy});
    });
    const signature={bank:"First Bank",turbo:"Turbo Chain",forge:"Flipper Save",switch:"Switchback Streak"}[game.level.rule];
    const stamp=game.feats.has(signature)?signature:[...game.feats][0];
    $("stamp").hidden=!stamp;$("stamp").textContent=stamp?"✦ "+stamp:"";
    $("challenge").textContent=game.feats.has(signature)?"Replay challenge · Beat "+game.score.toLocaleString()+" points.":"Replay challenge · Earn "+signature+".";
    $("primary").textContent="Replay";
  }
  if(kind!=="home")$("primary").focus({preventScroll:true});
}
function assistOpeningBank(value){
  const bank=-51.25*Math.PI/180;
  const blu=game.slots.find(s=>s.family==="B");
  if(game.level.rule==="bank" && game.current==="C" && !game.armed && blu && !blu.candy &&
    Math.abs(value-bank)<1.5*Math.PI/180 && [...game.grid.values()].some(c=>c.cell===1&&c.family==="C"))
    return bank;
  return value;
}
function aim(value){
  angle=clamp(value,-MAX_ANGLE,MAX_ANGLE);
  prediction=game.state==="aim"?game.predict(angle):null;
  if(prediction?.kind==="snap"){
    const id=prediction.cell.id;
    const connected=flood(game.grid,[id],c=>c.family===game.current);
    if(connected.size>=3)prediction.matchPreview=[...connected].filter(k=>k!==id).map(k=>game.grid.get(k));
  }
}
function start(index){
  payout=null;scoreRoll=null;trayIndex=index;pendingTray=index;$("tray").value=index;
  game=new Game(LEVELS[index],effect);effects=[];slotFlights=[];clock=0;accum=0;lastHit=-100;recoil=0;resultAt=0;
  message="Aim. Match 3. Fill your gift box.";makeSlots();aim((game.level.hint??-20)*Math.PI/180);show("home");
}
function changeTray(index){
  pendingTray=index;
  if(game.shotId && (game.state==="aim"||game.state==="flight"||game.state==="resolve"))show("confirm");
  else start(index);
}
function shoot(){
  if(overlay)return;
  unlockSound();game.fire(angle);
}
function swap(){
  if(!overlay&&game.swap()){aim(angle);dirty=true;sound(510,.1,"triangle");}
}
function arm(){
  if(!overlay&&game.arm()){aim(angle);dirty=true;message=game.armed?"Gush Shot armed":"Gush Shot ready";sound(725,.12);}
}
function flip(side){
  if(!overlay&&game.flip(side))dirty=true;
}
$("leftFlip").onclick=()=>flip("left");
$("rightFlip").onclick=()=>flip("right");
function pause(){
  if(overlay==="paused"){show(null);return;}
  if(!overlay&&["aim","flight","resolve"].includes(game.state))show("paused");
}
function aimPointer(e){
  const rect=board.getBoundingClientRect();
  const x=(e.clientX-rect.left)*420/rect.width-210,y=548-(e.clientY-rect.top)*600/rect.height;
  const raw=Math.atan2(x,Math.max(1,y));
  aim(assistOpeningBank(raw));
}
board.addEventListener("pointerdown",e=>{
  if(overlay||game.state!=="aim"||!e.isPrimary||e.button!==0)return;
  pointer=e.pointerId;board.setPointerCapture(pointer);aimPointer(e);
});
board.addEventListener("pointermove",e=>{
  if(!overlay&&game.state==="aim"&&(e.pointerType==="mouse"||pointer===e.pointerId))aimPointer(e);
});
board.addEventListener("pointerup",e=>{
  if(pointer!==e.pointerId)return;
  pointer=null;aimPointer(e);shoot();
});
board.addEventListener("pointercancel",()=>{pointer=null;});
board.addEventListener("lostpointercapture",()=>{pointer=null;});
$("primary").onclick=()=>{
  unlockSound();
  if(overlay==="home"){savePrefs();show(null);}
  else if(overlay==="paused")show(null);
  else if(overlay==="confirm")start(pendingTray);
  else start(trayIndex);
};
$("nextTray").onclick=()=>start(trayIndex+1);
$("cancel").onclick=()=>{$("tray").value=trayIndex;show(null);};
$("ribbon").onchange=()=>{dirty=true;savePrefs();};
$("tray").onchange=e=>changeTray(Number(e.target.value));
$("restart").onclick=()=>changeTray(trayIndex);
$("pause").onclick=pause;
$("mute").onclick=()=>{muted=!muted;unlockSound();savePrefs();dirty=true;};
$("swap").onclick=()=>{unlockSound();swap();};
$("power").onclick=()=>{unlockSound();arm();};
window.addEventListener("keydown",e=>{
  if(e.key==="Escape"){
    if(overlay==="confirm")$("cancel").click();else pause();
    return;
  }
  if(!overlay&&game.state==="won"&&resultAt&&(e.code==="Space"||e.key==="Enter")){
    e.preventDefault();resultAt=0;show("result");return;
  }
  if(overlay)return;
  const key=e.key.toLowerCase();
  if((key==="z"||key==="m")&&!e.repeat && game.flippers.length){
    flip(key==="z"?"left":"right");return;
  }
  if(e.target.closest?.("button,select,input"))return;
  if(e.code==="Space"){e.preventDefault();if(!e.repeat)shoot();}
  else if(key==="arrowleft"||key==="arrowright"){
    e.preventDefault();if(game.state==="aim")aim(assistOpeningBank(angle+(key==="arrowleft"?-2:2)*Math.PI/180));
  }else if(key==="x"&&!e.repeat)swap();
  else if(key==="g"&&!e.repeat)arm();
});
window.addEventListener("blur",()=>{if(!overlay)pause();});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&!overlay)pause();});
board.addEventListener("pointerdown",()=>{
  if(!overlay&&game.state==="won"&&resultAt){resultAt=0;show("result");}
});
function frame(now){
  const realElapsed=last?Math.max(0,now-last):0;
  const elapsed=Math.min(50,realElapsed);last=now;
  if(!overlay && game.state==="aim"){
    const previous=Math.ceil(game.remaining);
    game.spendAimTime(realElapsed/1000);
    const current=Math.ceil(game.remaining);
    if(previous!==current){dirty=true;if(current>0&&current<=3)sound(current<=3?880:590,.06,"triangle",.06);}
  }
  if(overlay!=="paused"&&overlay!=="confirm"){
    clock+=elapsed;
    if(!overlay&&(game.state==="flight"||game.state==="resolve")){
      accum+=elapsed;
      while(accum>=DT*1000){
        accum-=DT*1000;game.step();
        if(game.flippers.some(f=>f.cooldownUntil===game.tick||f.activeUntil===game.tick))dirty=true;
        if(game.state==="aim"){aim(angle);accum=0;break;}
        if(game.state==="won"||game.state==="lost"){accum=0;break;}
      }
    }
    if(resultAt&&clock>=resultAt){resultAt=0;show("result");}
    paintFlights();
  }
  if(dirty)update();
  if(scoreRoll){
    const t=clamp((clock-scoreRoll.at)/650,0,1);
    $("score").textContent=Math.round(scoreRoll.from+(scoreRoll.to-scoreRoll.from)*(1-(1-t)**3)).toLocaleString();
    if(t===1)scoreRoll=null;
  }
  render();requestAnimationFrame(frame);
}
try{
  drawBackdrop();start(0);requestAnimationFrame(frame);
}catch(error){
  $("heading").textContent="Sugar Pinball could not start";
  $("description").textContent=error.message;$("primary").disabled=true;
}
