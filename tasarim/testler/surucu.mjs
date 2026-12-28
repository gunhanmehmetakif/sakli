// real keyboard driver over the devtools protocol
import {spawn} from "child_process";import {writeFileSync,mkdtempSync,readFileSync,existsSync,rmSync} from "fs";
import {tmpdir} from "os";import {join} from "path";
// pictures and browser profiles go to the temp folder, never into the project
export const S=mkdtempSync(join(tmpdir(),"sakli-test-"));const bekle=ms=>new Promise(r=>setTimeout(r,ms));
// a browser profile is about 40 MB: it goes away with its browser, the pictures stay
const profiller=new Set();
const profilSil=dir=>{try{rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});profiller.delete(dir)}catch{}};
process.on("exit",()=>{for(const dir of profiller)profilSil(dir)});
export async function ac(ad,{en=1440,boy=900,az=false}={}){
 const dir=mkdtempSync(S+"/pr-"+ad+"-");profiller.add(dir);const p=spawn("C:/Program Files/Google/Chrome/Application/chrome.exe",["--headless=new","--remote-debugging-port=0","--user-data-dir="+dir,`--window-size=${en},${boy}`,"--hide-scrollbars=false","about:blank"],{stdio:"ignore"});
 while(!existsSync(dir+"/DevToolsActivePort"))await bekle(50);await bekle(150);const port=readFileSync(dir+"/DevToolsActivePort","utf8").split("\n")[0];
 const l=await(await fetch(`http://127.0.0.1:${port}/json`)).json(),ws=new WebSocket(l.find(x=>x.type==="page").webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let n=0;const b={},hata=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)b[m.id](m);else if(m.method==="Runtime.exceptionThrown")hata.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)};
 const c=(method,params={})=>new Promise(r=>{b[++n]=m=>r(m.result||m);ws.send(JSON.stringify({id:n,method,params}))});
 await c("Runtime.enable");await c("Page.enable");await c("Emulation.setDeviceMetricsOverride",{width:en,height:boy,deviceScaleFactor:1,mobile:false});if(az)await c("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
 
 const t={c,hata,bekle,js:async e=>{const r=await c("Runtime.evaluate",{expression:e,awaitPromise:true,returnByValue:true});return r.result?.value??r.exceptionDetails?.text},
  yaz:async m=>{for(const h of m){if(h==="\n")await t.tus("Enter",8);else await c("Input.dispatchKeyEvent",{type:"char",text:h})}},
  tus:async(k,mod=0,kod={Enter:13,a:65,Backspace:8,Home:36,Escape:27}[k])=>{const x={key:k,code:k,windowsVirtualKeyCode:kod,modifiers:mod,...(k==="Enter"?{text:"\r"}:{})};await c("Input.dispatchKeyEvent",{type:"keyDown",...x});await c("Input.dispatchKeyEvent",{type:"keyUp",...x})},
  resim:async ad=>{const r=await c("Page.captureScreenshot",{format:"png"});writeFileSync(join(S,ad+".png"),Buffer.from(r.data,"base64"))},kapat:()=>{p.once("exit",()=>setTimeout(()=>profilSil(dir),500));ws.close();p.kill()}};return t}
