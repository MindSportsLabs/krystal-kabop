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
  await send('Network.enable');
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await send('Page.navigate',{url:pathToFileURL(resolve(process.argv[2]||resolve(__dirname,'../public/index.html'))).href});
  await until('typeof game!=="undefined" && Boolean(game)');
  await until('Object.keys(crewImages).length===6 && cabinet.naturalWidth>0');
  await until('Object.keys(equipment).length===3');
  await evaluate('$("primary").click()');
  await snapshot('desktop-workshop');
  const routes=require('./rising-routes.json');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  for(const [width,height] of [[320,568],[375,667],[844,390],[390,844]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await evaluate('start(2)');
    for(const expanded of [false,true]){
      const visible=await evaluate(`(()=>{
        $("moreHelp").open=${expanded};
        const button=$("primary"),r=button.getBoundingClientRect();
        return r.top>=0 && r.bottom<=innerHeight &&
          [r.top+2,r.bottom-2].every(y=>document.elementFromPoint(r.x+r.width/2,y)===button);
      })()`);
      assert(visible,`Start level clipped at ${width}×${height}, expanded=${expanded}`);
    }
    await evaluate('$("primary").click()');
    const layout=await evaluate(`(()=>{
      const bounds=id=>$(id).getBoundingClientRect();
      return {overflow:document.documentElement.scrollWidth-innerWidth,
        board:bounds("board").height,controlBottom:bounds("rightFlip").bottom,
        touchHeight:bounds("rightFlip").height};
    })()`);
    assert(layout.overflow<=1 && layout.board>190 && layout.controlBottom<=height+1 && layout.touchHeight>=44,JSON.stringify({width,height,layout}));
    await until('!$("pause").disabled');
    await evaluate('$("pause").click()');
    assert(await evaluate('overlay==="paused"&&!$("brief").hidden'));
  }
  for(let i=0;i<4;i++){
    await evaluate(`start(${i})`);
    await until('$("cardArt").complete && $("cardArt").naturalWidth>0');
    await snapshot('card-'+i);
    await evaluate('$("primary").click()');
    if(!i)await snapshot('empty-box');
    const started=Date.now();
    for(const [index,[angle,mode,flips]] of routes[i][0].entries()){
      if(mode==='swap')await tapKey('x','KeyX');
      if(mode==='power')await tapKey('g','KeyG');
      await evaluate(`aim(${angle}*Math.PI/180);board.focus()`);
      if(flips.length)await evaluate(`{
        const original=game.step.bind(game);let tick=0;const flips=${JSON.stringify(flips)};
        game.step=()=>{if(game.state==='resolve'){for(const [t,side] of flips)if(t===tick)flip(side);tick++;}
        original();if(!['flight','resolve'].includes(game.state))delete game.step;};
      }`);
      const preview=await evaluate('JSON.stringify(prediction.path)');
      await tapKey(' ','Space');
      assert.equal(await evaluate('JSON.stringify(game.flight.path)'),preview);
      if(i===0){
        while(await evaluate('game.state==="flight" || game.state==="resolve" || game.dropTicks>0')){
          await snapshot('motion-'+index+'-'+String(await evaluate('game.tick')).padStart(5,'0'));await delay(45);
        }
      }
      if(i===0&&index===1){await delay(430);await snapshot('blu-landed');}
      await until('!game.dropTicks && ["aim","won","lost"].includes(game.state)');
    }
    console.log('Tray',i+1,'scripted win in',((Date.now()-started)/1000).toFixed(1),'seconds');
    assert.equal(await evaluate('game.state'),'won');
    if(i===0){for(let n=0;n<9;n++){await snapshot('wrap-'+n);await delay(110);}}
    await until('overlay==="result"');
    await evaluate('$("assortment").click()');
    assert.equal(await evaluate('$("keepsake").classList.contains("wrapped")'),false);
    await snapshot('open-gift-'+i);
  }
  await evaluate('start(0);$("primary").click()');
  await send('Emulation.setTouchEmulationEnabled',{enabled:true});
  const point=await evaluate('(()=>{const r=board.getBoundingClientRect();return {x:r.left+r.width*.56,y:r.top+r.height*.45}})()');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  assert.equal(await evaluate('game.shotId'),0);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await evaluate('game.shotId'),1);
  await evaluate('window.dispatchEvent(new Event("blur"))');
  const paused=await evaluate('game.tick');
  await delay(100);
  assert.equal(await evaluate('game.tick'),paused);
  await evaluate('$("primary").click()');
  await until('game.state==="aim"');
  await evaluate('game.spendAimTime(game.roundRemaining=0.1)');
  await until('overlay==="result"');
  assert.equal(await evaluate('game.state'),'lost');
  await evaluate('$("primary").click()');
  assert(await evaluate('!overlay && game.shots===15 && game.state==="aim"'));
  assert.deepEqual(errors,[]);
  console.log('Four complete browser wins, illustrated level cards, shared trajectory, descent and gift reveals passed.');

}
const timeout=setTimeout(()=>{console.error('Chrome timed out');chrome.kill();process.exit(1);},69000);
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{clearTimeout(timeout);chrome.kill();});
