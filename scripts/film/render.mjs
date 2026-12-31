import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { copyFileSync,readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn,execFileSync } from "node:child_process";

const here=dirname(fileURLToPath(import.meta.url));
const root=resolve(here,"../..");
const temp=join(root,".mimosa/film-2027");
const out=join(root,"public/film");
mkdirSync(temp,{recursive:true});
mkdirSync(out,{recursive:true});
const score=process.env.PLEGES_SCORE || join(temp,"score54.wav");
let accept;
const server=createServer((req,res)=>{
  if(req.url.startsWith("/frame/")&&accept){
    accept(req,res).catch(e=>{console.error(e.message);res.writeHead(500);res.end()});return;
  }
  res.setHeader("Content-Type","text/html;charset=utf-8");
  if(req.url==="/favicon.ico"){res.writeHead(204);return res.end()}
  if(req.url==="/")return res.end('<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>');
  const file=resolve(here,"."+req.url);
  if(!file.startsWith(here)||!existsSync(file)||extname(file)!==".js"){res.writeHead(404);return res.end()}
  res.setHeader("Content-Type","text/javascript");
  res.end(readFileSync(file));
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const url="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({channel:"chrome",args:["--enable-gpu","--ignore-gpu-blocklist","--disable-background-timer-throttling","--disable-renderer-backgrounding"]});
try{
 for(const portrait of [false,true]){
  const page=await browser.newPage();
  page.on("console",m=>{if(m.type()==="error") console.log(m.text().slice(0,600))});
  const id=portrait?"vertical":"wide";
  await page.goto(url);
  const width=portrait?1080:1920,height=portrait?1920:1080;
  await page.evaluate(async ([w,h])=>{
    const {film}=await import("/scene.js");window.frame=film(w,h);
    window.image=(t,scale=1)=>{const canvas=frame(t);const thumb=document.createElement("canvas");thumb.width=w*scale;thumb.height=h*scale;thumb.getContext("2d").drawImage(canvas,0,0,thumb.width,thumb.height);return thumb.toDataURL("image/webp",.94).split(",")[1]};
  },[width,height]);
  if(!process.argv.includes("--encode")){
    for(const t of [2,6,10.96,13,19,24,30,35,38.58,41,43.5,48.8,52]){
      const buffer=await page.evaluate(t=>image(t,.4),t);
      writeFileSync(join(temp,id+"-"+t+".webp"),Buffer.from(buffer,"base64"));
    }
    console.log("Preview",id);await page.close();continue;
  }
  for(const [name,t] of [["poster",48.8],["cover",38.58]]){
    const buffer=await page.evaluate(t=>image(t),t);
    writeFileSync(join(out,name+"-"+id+".webp"),Buffer.from(buffer,"base64"));
  }
  const fps=30, count=54*fps;
  const target=join(out,"2027-"+id+".mp4");
  const master=join(temp,"master-"+id+".mp4");
  const proc=spawn("ffmpeg",["-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgba","-s",width+"x"+height,"-framerate",String(fps),"-i","pipe:0","-i",score,
    "-vf","scale=out_color_matrix=bt709,format=yuv420p","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709",
    "-c:v","libx264","-preset","veryfast","-crf","14","-g","60","-af","afade=t=out:st=52.8:d=1.16","-c:a","aac","-b:a","224k","-movflags","+faststart",master],
    {stdio:["pipe","ignore","inherit"],windowsHide:true});
  const closed=new Promise(resolve=>proc.once("close",resolve));
  let next=0;
  proc.stdin.on("error",e=>console.error(e.message));
  accept=async(req,res)=>{
    if(req.url!=="/frame/"+next||req.headers.origin!==url||Number(req.headers["content-length"])!==width*height*4||req.method!=="POST"){
      res.writeHead(400);res.end();return;
    }
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    const bytes=Buffer.concat(chunks);
    if(bytes.length!==width*height*4) throw Error("Interrupted frame "+next);
    await new Promise((resolve,reject)=>proc.stdin.write(bytes,e=>e?reject(e):resolve()));
    next++;
    res.writeHead(204);res.end();
  };
  try{
    for(let s=0;s<54;s++){
      await page.evaluate(async ([s,fps,w,h])=>{
        for(let n=s*fps;n<(s+1)*fps;n++){
          const pixels=frame(n/fps).getContext("2d").getImageData(0,0,w,h).data;
          const res=await fetch("/frame/"+n,{method:"POST",body:pixels});
          if(!res.ok)throw Error("Frame "+n+" not accepted");
        }
      },[s,fps,width,height]);
      if(s%6===5)console.log(id,s+1,"s");
    }
  }finally{accept=null;proc.stdin.end();await page.close()}
  if(await closed!==0||next!==count)throw Error("Incomplete master");
  // The web version uses a smaller bitrate. Keep the CRF 14 master as a separate export.
  const tmpWeb=join(temp,"web-"+id+".mp4");
  execFileSync("ffmpeg",["-y","-loglevel","error","-i",master,"-c:v","libx264","-preset","fast","-crf","17","-g","45","-maxrate","3390k","-bufsize","5150k","-c:a","copy","-movflags","+faststart",tmpWeb],{stdio:"inherit",windowsHide:true});
  for(const path of [master,tmpWeb]){
    const frames=Number(execFileSync("ffprobe",["-v","error","-select_streams","v:0","-count_frames","-show_entries","stream=nb_read_frames","-of","csv=p=0",path]));
    if(frames!==count)throw Error(path+" frame count "+frames);
    console.log(path,frames);
  }
  copyFileSync(tmpWeb,target);
 }
}finally{await browser.close();server.close()}
