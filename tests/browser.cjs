const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const temp=fs.mkdtempSync(resolve(require('node:os').tmpdir(),'kabop-test-'));
console.log('Test screenshots:',temp);
const chrome=spawn(process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless','--disable-gpu','--no-first-run','--remote-debugging-pipe','--user-data-dir='+resolve(temp,'profile'),'about:blank'],
  {stdio:['ignore','ignore','ignore','pipe','pipe']});
let id=0,buffer='',sessionId;
const pending=new Map(),errors=[];
chrome.stdio[4].on('data',chunk=>{
  buffer+=chunk;
  let end;
  while((end=buffer.indexOf('\0'))!==-1){
    const msg=JSON.parse(buffer.slice(0,end));buffer=buffer.slice(end+1);
    if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails);
    const handler=pending.get(msg.id);
    if(handler){pending.delete(msg.id);msg.error?handler.reject(msg.error):handler.resolve(msg.result);}
  }
});
function send(method,params={},browser=false){
  return new Promise((resolve,reject)=>{
    const key=++id;pending.set(key,{resolve,reject});
    chrome.stdio[3].write(JSON.stringify({id:key,method,params,...(!browser&&sessionId?{sessionId}:{})})+'\0');
  });
}
async function evaluate(expression){
  const r=await send('Runtime.evaluate',{expression,returnByValue:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
  return r.result.value;
}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(expr,timeout=8500){
  const end=Date.now()+timeout;
  while(Date.now()<end){if(await evaluate(expr))return;await delay(35);}
  throw Error('Timed out on '+expr);
}
async function tapKey(key,code){
  await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
}
async function shot(deg,mode,touch=false){
  if(mode==='swap')await tapKey('x','KeyX');
  if(mode==='power')await tapKey('g','KeyG');
  const [x,y]=await evaluate(`(()=>{const r=board.getBoundingClientRect(),a=${deg}*Math.PI/180;return [r.left+(210+Math.sin(a)*185)*r.width/420,r.top+(548-Math.cos(a)*185)*r.height/600]})()`);
  if(touch){
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  }
  await until('game.state!=="flight"&&game.state!=="resolve"');
}
async function snapshot(name){
  const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(resolve(temp,name+'.png'),Buffer.from(r.data,'base64'));
}
async function main(){
  const {targetId}=await send('Target.createTarget',{url:'about:blank'},true);
  ({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true},true));
  await send('Runtime.enable');await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1100,height:820,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:pathToFileURL(resolve(__dirname,'../public/index.html')).href});
  await until('typeof game!=="undefined" && Boolean(game)');
  await until('Object.keys(crewImages).length===6 && cabinet.naturalWidth>0');
  await snapshot('desktop-home');
  await evaluate('$("primary").click()');
  await snapshot('desktop-play');
  await evaluate('game.remaining=.9');
  await shot(9,'normal');
  assert(await evaluate('game.remaining>4 && game.remaining<=5'));
  await shot(-51.25,'normal');
  assert.equal(await evaluate('game.state'),'aim');
  assert.equal(await evaluate('game.slots.every(s=>s.candy)'),true);
  assert(await evaluate('game.remaining>4 && game.remaining<=5'));
  await shot(-66.5,'normal');
  assert.equal(await evaluate('game.state'),'won');
  assert.equal(await evaluate('game.score'),10050);
  assert.equal(await evaluate('game.slots.filter(s=>s.candy).length'),12);
  assert(await evaluate('game.events.some(e=>e.kind==="wall")&&game.events.some(e=>e.kind==="bumper")'));
  await until('overlay==="result"');await snapshot('desktop-win');assert.equal(await evaluate('$("stamp").textContent'),'✦ First Bank');assert(await evaluate('!$("keepsake").hidden'));
  await evaluate('$("primary").click();$("tray").value="1";$("tray").onchange({target:$("tray")})');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});await delay(250);
  assert.equal(await evaluate('overlay'), 'home');
  assert.match(await evaluate('$("trayTip").textContent'),/Turbo/);
  await evaluate('$("primary").click()');await snapshot('mobile-play');
  for(const action of [[-48,'swap'],[-66,'swap'],[-65,'power'],[-13.5,'power']])await shot(...action,true);
  assert.equal(await evaluate('game.state'),'won');
  assert.equal(await evaluate('game.score'),9650);
  await snapshot("mobile-win");

  assert(await evaluate('game.events.some(e=>e.kind==="detach")'));
  await until('overlay==="result"');await evaluate('$("primary").click()');
  assert.equal(await evaluate('overlay'),'home');await evaluate('$("primary").click()');
  const before=await evaluate('game.shots');
  const box=await evaluate('(()=>{const r=board.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[box]});
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  assert.equal(await evaluate('game.shots'),before);
  await evaluate('game.shots=1;aim(0);board.focus()');
  await tapKey(' ','Space');await until('game.state==="lost"');
  assert.equal(await evaluate('game.reason'),'Out of shots');
  await until('overlay==="result"');await evaluate('$("primary").click()');
  assert.equal(await evaluate('game.shots'),5);
  await evaluate('$("tray").value="2";$("tray").dispatchEvent(new Event("change"))');
  await send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await send('Emulation.setDeviceMetricsOverride',{width:1100,height:820,deviceScaleFactor:1,mobile:false});
  assert.match(await evaluate('$("trayTip").textContent'),/flipper/);await evaluate('$("primary").click();aim(64*Math.PI/180);board.focus()');
  await tapKey(' ','Space');await until('game.state==="aim"');
  await tapKey('x','KeyX');
  await evaluate(`aim(-49.5*Math.PI/180);
    (()=>{const step=game.step.bind(game);let tick=0;game.step=()=>{
      if(game.state==="resolve" && tick++===58)$("leftFlip").click();
      step();
    }})()`);
  await tapKey(' ','Space');await until('game.state==="aim"');
  assert(await evaluate('game.events.some(e=>e.kind==="flipHit")'));
  assert.match(await evaluate('message'),/Forge Loop/);
  await tapKey('g','KeyG');await evaluate('aim(-21*Math.PI/180)');
  await tapKey(' ','Space');await until('game.state==="won"');
  assert.equal(await evaluate('game.score'),20650);
  await until('overlay==="result"');await snapshot('forge-win');
  assert(await evaluate('!$("nextTray").hidden'));
  await evaluate('$("nextTray").click()');
  assert.equal(await evaluate('game.level.name'),'Sugar Switchback');
  await evaluate('$("primary").click()');
  for(const [i,[degrees,mode]] of [[-46.5,'swap'],[20.5,'swap'],[-51,'normal']].entries()){
    if(mode==='swap')await tapKey('x','KeyX');
    await evaluate(`aim(${degrees}*Math.PI/180)`);
    await tapKey(' ','Space');
    await until('game.state==="aim"||game.state==="won"');
    assert.equal(await evaluate('game.phase'),(i+1)%2);
  }
  assert.equal(await evaluate('game.state'),'won');
  assert.equal(await evaluate('game.score'),17250);
  assert.match(await evaluate('message'),/Switchback Streak/);
  await until('overlay==="result"');await snapshot('switchback-win');
  await evaluate(`start(0);show(null);game=new Game({...LEVELS[0],opening:"BC",recipe:"CCCCBBBB",rows:[".CC..C...CC",".B.......C","BBB........"]},effect);
    for(const c of [...game.grid.values()])if(c.y>80)game.grid.delete(c.cell);
    makeSlots();aim(20.345*Math.PI/180);board.focus()`);
  assert.equal(await evaluate('prediction.cell.id'),8);
  await tapKey(' ','Space');await until('game.state==="aim"');
  assert.equal(await evaluate('game.grid.get(8)?.family'),'B');
  await evaluate('start(0)');await delay(5200);assert.equal(await evaluate('game.remaining'),5);
  await evaluate('$("primary").click();game.remaining=.5;pause()');
  await delay(750);assert.equal(await evaluate('game.remaining'),.5);
  await evaluate('pause()');await until('game.shots===4');assert.equal(await evaluate('game.state'),'aim');
  await evaluate('game.shots=1;game.remaining=.1');await until('game.state==="lost"');
  assert.equal(await evaluate('game.reason'),'Final shot clock expired');
  assert.deepEqual(errors,[]);
  console.log('Four timed tray wins, trick goals, five-second resets and level cards, pause, timeout, bank placement and touch controls passed.');
}
const timeout=setTimeout(()=>{console.error('Chrome timed out');chrome.kill();process.exit(1);},69000);
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{clearTimeout(timeout);chrome.kill();});
