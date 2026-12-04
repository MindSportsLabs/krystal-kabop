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
async function snapshot(name){
  const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(resolve(temp,name+'.png'),Buffer.from(r.data,'base64'));
}
async function main(){
 const {targetId}=await send('Target.createTarget',{url:'about:blank'},true);
 ({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true},true));await send('Runtime.enable');await send('Page.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await send('Page.navigate',{url:pathToFileURL(resolve(__dirname,'../public/delivery-tour.html')).href});
 await until('typeof art!=="undefined" && Object.values(art).every(a=>a.naturalWidth)');

 const result=await evaluate(`(()=>{
  function advance(stop){for(let i=0;i<1500&&!stop();i++)step(1/120);if(!stop())throw Error('Timed out in '+phase)}
  const wins=[];
  primary();togglePause();const held=x;step(.01);if(x!==held)throw Error('Pause moved the projectile');togglePause();begin(0);
  for(let i=0;i<10;i++){
    if(level!==i)throw Error('Next level failed');
    for(let candy=0;candy<recipe().length;candy++){
      let delivered=false;
      if(i===1&&candy===1){
        const count=packed;fire(5,5);advance(()=>phase==='lost');primary();
        if(packed!==count||phase!=='ready')throw Error('Retry lost the first delivery');
      }
      for(let attempt=0;attempt<24&&!delivered;attempt++){
        if(phase==='lost')primary();
        if(!called)$('bell').click();
        primary();
        advance(()=>phase==='fall'||phase==='lost');
        if(level===5)nudge(1);
        advance(()=>phase==='roll'||phase==='lost');
        const offset=[82,24,70,88,50,60][attempt%6];
        if(phase==='roll')advance(()=>x>=tray.pivot+offset||phase==='lost');
        if(phase==='roll')primary();
        advance(()=>['won','lost','packed'].includes(phase));
        delivered=phase!=='lost';
      }
      if(!delivered)throw Error('Unsolved '+(level+1)+' candy '+candy+' '+$('status').textContent);
      if(phase==='packed')primary();
    }
    wins.push(level+1);primary();
  }
  if(level!==0||!medals.every(Boolean))throw Error('Campaign restart or medals failed');
  return wins;
 })()`);
 assert.equal(result.length,10);assert.deepEqual(errors,[]);console.log('Ten complete orders, consecutive progression, campaign replay passed',result);
 await send('Page.reload');await until('typeof medals!=="undefined" && medals.length===10 && medals.every(Boolean)');
 for(const i of [0,4,9]){await evaluate('begin('+i+');draw()');await snapshot('level-'+(i+1))}
 assert.deepEqual(errors,[]);
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>chrome.kill());
