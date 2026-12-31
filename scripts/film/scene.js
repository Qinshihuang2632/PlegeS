import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
const smooth=(x,l,h)=>T.MathUtils.smoothstep(x,l,h);
const windowed=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));
function randomStream(){let x=734281;return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)}
function canvas(w,h){const e=document.createElement("canvas");e.width=w;e.height=h;return e}
const font='"Microsoft YaHei",sans-serif';
const brush='"STXingkai","华文行楷","KaiTi",cursive';

export function film(W,H){
 const random=randomStream(), portrait=W<H, A=W/H, S=Math.min(W,H);
 const gl=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:"high-performance"});
 gl.setSize(W,H,false);
 gl.toneMapping=T.ACESFilmicToneMapping;
 gl.toneMappingExposure=1.25;
 const output=canvas(W,H),ctx=output.getContext("2d",{alpha:false,willReadFrequently:true});
 const camera=new T.PerspectiveCamera(T.MathUtils.radToDeg(2*Math.atan(.345*Math.max(1,1.07/A))),A,.05,115);
 const scene=new T.Scene();
 gl.setClearColor(0x000000,0);
 scene.fog=new T.FogExp2(0x04060b,.03);
 function group(parent,x=0,y=0,z=0){const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o}
 function mesh(parent,geo,mat,x=0,y=0,z=0){const o=new T.Mesh(geo,mat);parent.add(o);o.position.set(x,y,z);return o}
 function metal(color,roughness=.22,metalness=.9){return new T.MeshStandardMaterial({color,roughness,metalness})}
 const gold=metal(0xffb754,.2,.94),pale=metal(0xffdc94,.19,.82),dark=metal(0x1b2334,.24,.83),steel=metal(0x8597ac,.17,.92),white=metal(0xffefd3,.27,.48);
 const lit=(color,k=1)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k)});
 const filament=lit(0xffbb54,2.2);
 // A studio of soft boxes reflected in the chamfers of each playing piece.
 const studio=new T.Scene();studio.background=new T.Color(0x101423);
 for(const [x,y,z,w,h,c,k] of [[-5,4,3,3,10,0xffecd6,6],[5,2,1,1,12,0xffbe79,10],[1,6,0,9,2,0xfffcf9,8],[-3,-3,-5,6,.5,0x7fbeff,7],[4,-4,1,7,.7,0xe8f7ff,3],[2,1,6,2,5,0x9eb5e5,1.4],[0,0,-5,2,7,0xffb865,4]]){
   const panel=mesh(studio,new T.PlaneGeometry(w,h),lit(c,k),x,y,z);panel.lookAt(0,0,0);
 }
 const pmrem=new T.PMREMGenerator(gl);scene.environment=pmrem.fromScene(studio,.017,.1,60,{size:256}).texture;pmrem.dispose();
 const key=new T.PointLight(0xffd190,56,16,2),fill=new T.PointLight(0x9fc9ff,38,15,2);
 scene.add(key,fill,new T.HemisphereLight(0xffecd0,0x587aad,.46));
 function paint(w,h,draw){
   const el=canvas(w,h);draw(el.getContext("2d"),w,h);
   const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
 }
 const glowMap=paint(256,256,c=>{
   const g=c.createRadialGradient(128,128,0,128,128,128);
   for(const [n,a] of [[0,1],[.025,.97],[.08,.61],[.2,.22],[.5,.05],[1,0]])g.addColorStop(n,"rgba(255,255,255,"+a+")");
   c.fillStyle=g;c.fillRect(0,0,256,256);
 });
 function flare(parent,x,y,z,size,color=0xff982c,strength=.75){
   const spr=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:strength,toneMapped:false}));
   spr.scale.set(size,size,1);spr.position.set(x,y,z);parent.add(spr);return spr;
 }
 const faceMaps=new Map();
 function face(label){
   if(!faceMaps.has(label))faceMaps.set(label,paint(512,512,c=>{
     c.textAlign="center";c.textBaseline="middle";
     c.font="bold "+(label.length===1?318:206)+"px "+(/^[A-Z0-9]+$/.test(label)?"Arial":font);
     c.fillStyle="#fff";c.fillText(label,256,263,450);
   }));
   return faceMaps.get(label)
 }
 const chassis=new RoundedBoxGeometry(1.53,1.53,.34,5,.15);
 const lip=new RoundedBoxGeometry(1.524,1.524,.23,5,.137);
 const cap=new RoundedBoxGeometry(1.512,1.512,.18,6,.126);
 const decal=new T.PlaneGeometry(1.37,1.37);
 gold.emissive.set(0x583209);steel.emissive.set(0x364555);
 const paints=new Map();
 function tile(parent,label,finish=dark){
   const g=group(parent);
   mesh(g,chassis,dark);
   mesh(g,lip,finish===dark?gold:steel,0,0,.095);
   mesh(g,cap,finish,0,0,.155);
   const id=label+finish.id;
   if(!paints.has(id))paints.set(id,new T.MeshStandardMaterial({color:finish===dark?0xffcd72:0x111621,metalness:.68,roughness:.28,map:face(label),alphaTest:.35,emissive:finish===dark?0x975a24:0x010102}));
   mesh(g,decal,paints.get(id),0,0,.248);
   return g
 }
 const sphere=new T.SphereGeometry(1,72,44);
 function orb(parent,x,y,z,r,mat){const m=mesh(parent,sphere,mat,x,y,z);m.scale.setScalar(r);return m}
 function ring(parent,r,w,mat,z=0,arc=TAU){return mesh(parent,new T.TorusGeometry(r,w,10,160,arc),mat,0,0,z)}
 // One camera moves down the same optical axis through the word grid, molecule,
 // moon, clock and year. Pieces clear the lens before it crosses their planes.
 const letterSet=group(scene);
 const graphite=metal(0x1d2d44,.2,.62);
 graphite.emissive.set(0x101923);
 const ceramic=metal(0xf1f4ff,.31,.45);
 ceramic.emissive.set(0xaebad0);
 const pearl=metal(0xfafafa,.4,.25);pearl.emissive.set(0xa5b2c7);
 const deck=group(letterSet,2.47,.68,-.44);
 mesh(deck,new RoundedBoxGeometry(7.12,7.18,.26,6,.37),steel);
 mesh(deck,new RoundedBoxGeometry(7.09,7.15,.14,6,.35),pearl,0,0,.14);
 // Unlit key wells stay fixed as the answer drops into the intersection.
 const socket=new RoundedBoxGeometry(1.578,1.578,.11,5,.155);
 const wells=metal(0x172331,.6,.08);
 const glassLabel=paint(1024,240,(c)=>{
   c.fillStyle="#1d2637";c.font="bold 87px "+font;c.fillText("英了个语",8,96);
   c.font="55px "+font;c.fillStyle="#465367";c.fillText("单词拼图",8,194);
 });
 mesh(deck,new T.PlaneGeometry(3.28,.77),new T.MeshBasicMaterial({map:glassLabel,transparent:true,toneMapped:false}),-1.54,2.46,.23);

 for(let j=0;j<3;j++)orb(deck,-2.94+j*.18,1.79,.245,.054,j===0?gold:graphite);
 const letters=[];
 for(const [i,j,v] of [[0,0,"P"],[1,0,"L"],[2,0,"A"],[3,0,"Y"],[1,1,"F"],[1,-1,"Y"],[2,2,"S"],[2,1,"E"]]){
    const main=j===0;
    const item=tile(letterSet,v,main?(i===0||i===2?gold:dark):ceramic);
    mesh(deck,socket,wells,i*1.65-2.47,j*1.65-.68,.21);
    letters.push({item,i,j,main});
 }
 const water=group(scene,0,0,-27);
 const atoms=group(water);
 orb(atoms,0,.44,0,1.15,gold);
 for(const d of [-1,1]){
   orb(atoms,d*1.85,-.99,0,.73,steel);
   const bond=mesh(atoms,new T.CylinderGeometry(.152,.152,2.35,36),pale,d*.925,-.275,0);
   bond.rotation.z=d*.914;
 }
 const paths=[];
 const ice=metal(0x99c8f8,.15,.72);ice.emissive.set(0x111e40);
 const crystal=metal(0x2886b1,.09,.77);crystal.emissive.set(0x071328);
 for(const child of atoms.children)if(child.material===steel)child.material=ice;else if(child.material===gold)child.material=crystal;
 for(let i=0;i<3;i++){
   const rail=group(water);
   ring(rail,3.35+i*.13,.009,steel);
   ring(rail,3.35+i*.13,.018,white,0,.44);
   const electron=orb(rail,3.35+i*.13,0,0,.084,white);flare(electron,0,0,0,6,0x64ccff);
   paths.push(rail);
 }
 const poem=group(scene,0,0,-55);
 const moonMat=metal(0xffc971,.55,.43);
 moonMat.emissive.set(0x68300c);
 moonMat.map=paint(1024,512,c=>{
    c.fillStyle='#fef5dd';c.fillRect(0,0,1024,512);
    for(let i=0;i<8500;i++){
      c.globalAlpha=.035+random()*.09;c.fillStyle=i%2?'#80512f':'#fff';
      c.beginPath();c.arc(random()*1024,random()*512,random()**4*25,0,TAU);c.fill();
    }
 });
 const moon=orb(poem,0,.72,0,1.72,moonMat);
 ring(poem,2.2,.008,pale).position.y=.72;
 ring(poem,2.56,.005,gold).position.y=.72;
 flare(poem,0,.7,-1,18,0xf8942e,.6);
 const waves=[];
 for(let i=0;i<68;i++){
   const p=[];
   for(let j=-55;j<165;j++){
     const x=(j-55)*.14;
     p.push(new T.Vector3(x,-.79-.022*i+sin(x*1.65+i*.18)*.13+cos(x*3+i*.24)*.036,.038*i));
   }
   const line=new T.Line(new T.BufferGeometry().setFromPoints(p),new T.LineBasicMaterial({color:i%4?0xffaa52:0xffdd97,transparent:true,opacity:.12+random()*.56}));
   poem.add(line);waves.push(line);
 }
 const dial=group(scene,0,0,-82);
 const ticks=group(dial);
 for(const r of [1.94,2.04,2.86,2.93,3.33,3.5,4.38])ring(dial,r,r===2.93?.05:.011,r===3.5?filament:gold);
 for(let i=0;i<120;i++){
   const a=TAU*i/120;
   const k=i%10===0;
   const block=mesh(ticks,new T.BoxGeometry(k?.045:.013,k?.43:.142,.09),k?pale:gold,2.56*sin(a),2.56*cos(a),.08);
   block.rotation.z=-a;
 }
 const hand=group(dial);
 mesh(hand,new T.BoxGeometry(.036,1.97,.055),filament,0,.92,.1);
 flare(hand,0,1.91,.11,1.75);
 const disciplines=[];
 for(const [i,char] of [..."语数英物化生史地"].entries()){
   const o=tile(dial,char);o.scale.setScalar(.54);disciplines.push(o);
 }
 const tunnel=[];
 for(let i=0;i<112;i++){
   const radius=4.4+random()*8.9,a=random()*TAU;
   const body=orb(scene,radius*cos(a),radius*sin(a),4-random()*115,.019+random()**4*.37,i%3===0?steel:gold);
   tunnel.push(body);
 }
 const sparks=[];
 for(let i=0;i<4400;i++){
   const a=random()*TAU,r=1.35+random()*12;
   sparks.push(r*sin(a),r*cos(a),7-random()*137)
 }
 const pts=new T.BufferGeometry();pts.setAttribute("position",new T.Float32BufferAttribute(sparks,3));
 const sky=new T.Points(pts,new T.PointsMaterial({map:glowMap,color:0xffce84,blending:T.AdditiveBlending,transparent:true,size:.11,depthWrite:false,opacity:.92}));
 scene.add(sky);
 const goldPath=group(scene);
 for(let i=0;i<12;i++){
   const points=[];
   for(let j=0;j<=1400;j++){
     const z=8-j*.09,a=z*.32+.55+.03*i+.12*sin(z*.52+i*.08),r=4.35+.031*i+.63*sin(z*.36+i*.16);
     points.push(new T.Vector3(r*cos(a),r*sin(a),z));
   }
   const line=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:i%2?0xfca34c:0xffd085,transparent:true,opacity:i===0?.87:.08+random()*.23,blending:T.AdditiveBlending,depthWrite:false}));
   goldPath.add(line);
 }
 const numberTex=canvas(950,300),nt=numberTex.getContext("2d");
 nt.font="900 300px Arial";nt.fillStyle="#fff";nt.textAlign="center";nt.fillText("2027",475,255);
 const pixels=nt.getImageData(0,0,950,300).data;
 const dust=[], bursts=[];
 for(let x=0;x<950;x+=2)for(let y=0;y<300;y+=2)if(pixels[4*(y*950+x)+3]>120){
   const a=random()*TAU,r=random()*7;
   dust.push([(x-475)/95,(148-y)/95,random(),r*cos(a),r*sin(a),random()*5]);
 }
 const dGeo=new T.BufferGeometry();
 const coords=new T.Float32BufferAttribute(new Float32Array(dust.length*3),3);
 dGeo.setAttribute('position',coords);
 dGeo.setAttribute('color',new T.Float32BufferAttribute(dust.flatMap((d,i)=>i%4?[1,.45+d[2]*.29,.12+d[2]*.32]:[1,.89,.65]),3));
 const year=new T.Points(dGeo,new T.PointsMaterial({size:portrait?.031:.045,transparent:true,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
 year.scale.setScalar(portrait?.88:1);year.frustumCulled=false;year.position.set(0,.3,-110);scene.add(year);
 for(let i=0;i<9;i++){
   const start=23.94+i*.64;
   const x=[.23,.82,.57,.08,.79,.34,.93,.11,.68][i],y=[.35,.28,.14,.68,.7,.24,.47,.19,.76][i];
   bursts.push({x,y,start,particles:Array.from({length:116},()=>{const a=random()*TAU,v=.13+.2*random();return [v*cos(a),v*sin(a),1+random(),random()]})})
 }
 const kf=[[0,1.68],[1.54,3.5],[3.4,5.5],[5.8,11.4],[6.9,11.2],[9.16,-14.5],[12.52,-16.3],[14.98,-43.1],[18.07,-44.2],[20.5,-68.4],[23.36,-70.4],[25.52,-96.6],[28.8,-98],[32,-99]];
 function dolly(t){
   const i=kf.findIndex(([at])=>at>t);
   if(i<0)return kf.at(-1)[1];
   const [a,v]=kf[i-1],[b,w]=kf[i],u=(t-a)/(b-a);
   const slope=n=>{
     if(n===0||n===kf.length-1)return 0;
     const [left,l]=kf[n-1],[mid,m]=kf[n],[right,r]=kf[n+1];
     const d=(m-l)/(mid-left),e=(r-m)/(right-mid);
     return d*e<=0?0:2*d*e/(d+e);
   };
   return v+(w-v)*u*u*(3-2*u)+(b-a)*u*(1-u)*((1-u)*slope(i-1)-u*slope(i));
 }
 function haze(x,y,r,color,amount){
   const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
   ctx.globalAlpha=amount;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.globalAlpha=1;
 }
 function text(str,x,y,sz,opacity,tracking=0,face=font,weight=600,shade="#fff7e4"){
    if(opacity<.002)return;
    ctx.save();ctx.translate(x,y);ctx.fillStyle=shade;ctx.globalAlpha=opacity;
    ctx.font=weight+" "+sz+"px "+face;ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.shadowColor="#030407";ctx.shadowBlur=shade.startsWith("#1")||shade.startsWith("#2")?0:sz*.14;ctx.letterSpacing=tracking+"px";ctx.fillText(str,tracking/2,0);ctx.restore()
 }
 function caption(t,start,stop,body,kicker){
    const alpha=windowed(t,start,start+.56,stop-.42,stop);
    const base=H*(portrait?.798:.862)+(1-alpha)*S*.043;
    if(alpha<.01)return;
    const grad=ctx.createLinearGradient(0,base-.16*S,0,H);
    grad.addColorStop(0,'rgba(3,5,10,0)');grad.addColorStop(.55,'rgba(3,5,10,.88)');grad.addColorStop(1,'#03050a');
    ctx.globalAlpha=alpha;ctx.fillStyle=grad;ctx.fillRect(0,base-.16*S,W,H);ctx.globalAlpha=1;
    text(kicker,W*.5,base-.064*S,S*(portrait?.029:.026),alpha,S*.007,font,500,"#ffcf84");
    text(body,W*.5,base,S*(portrait?.061:.044),alpha,S*.002);
 }
 function fireworks(t){
    ctx.save();ctx.globalCompositeOperation="lighter";
    for(const b of bursts){
      const age=t-b.start;if(age<0||age>2.1)continue;
      const x=W*b.x,y=H*b.y;
      haze(x,y,S*.36,'#ffb857',.5*Math.exp(-age*4));
      for(const [vx,vy,life,n] of b.particles){
        if(age>life)continue;
        ctx.beginPath();
        for(let j=0;j<5;j++){
          const d=Math.max(0,age-j*.026*(1-.45*age)),e=(1-Math.exp(-2.1*d));
          ctx.lineTo(x+vx*S*e,y+vy*S*e+S*.061*d*d);
        }
        ctx.lineWidth=S*(.001+.002*n);ctx.strokeStyle=n>.65?"#ffedb3":"#ffad55";
        ctx.globalAlpha=(1-age/life)*(.75+.24*cos(n*40+age*27));ctx.stroke()
      }
    }
    ctx.restore()
 }
 // Long-exposure spark, rendered with a tapering trail and a small diffraction spike.
 function comet(t){
   const fade=windowed(t,.14,1,23.48,24.18)*(1-windowed(t,1.38,1.8,18.07,19.4));
   if(!fade)return;
   const pos=time=>{
     const lock=smooth(time,19.65,21.23);
     const ang=time*2.69+.25*sin(time*2);
     const x=.43*cos(ang)+.054*sin(ang*2),y=.31*sin(ang);
     const final=smooth(time,23.45,24);
     return [W*.5+S*(1-final)*(x*(1-lock)+.218*sin((time-21)*TAU/3)*lock),H*.5+S*(1-final)*(y*(1-lock)-.218*cos((time-21)*TAU/3)*lock)];
   }
   ctx.save();ctx.globalCompositeOperation="lighter";
   for(let i=0;i<12;i++){
     ctx.beginPath();
     for(let j=0;j<=90;j++){
       const d=j/90;
       const [x,y]=pos(t-d*.57);
       ctx.lineTo(x+sin(6*d+i)*d*S*.022,y+cos(9*d+i)*d*S*.042);
     }
     ctx.strokeStyle=i===0?"#ffdb93":"#ffb757";ctx.lineWidth=i===0?S*.0021:S*.00065;
     ctx.globalAlpha=(i===0?.84:.18)*fade;ctx.stroke();
   }
   const [x,y]=pos(t);
   haze(x,y,.105*S,'#ff7d16',fade*.6);haze(x,y,.026*S,'#ffbb55',fade);
   ctx.globalAlpha=fade;ctx.fillStyle="#fff4c3";ctx.beginPath();ctx.arc(x,y,.0058*S,0,TAU);ctx.fill();
   ctx.restore();
 }
 // The first part lingers on each move. The last three seconds of the dial run in real time.
 const timeline=[[0,0],[4,1.75],[8,3.68],[11,5.59],[14,6.8],[17,9],[25,12.54],[28,14.9],[36.5,18.05],[39.6,20.52],[43,21],[54,32]];
 function cue(seconds){
   const i=timeline.findIndex(([time])=>time>seconds);
   if(i===-1)return 32;
   const [a,u]=timeline[i-1],[b,v]=timeline[i];
   const speed=n=>n<=0||n===timeline.length-1?(v-u)/(b-a):
     (timeline[n+1][1]-timeline[n-1][1])/(timeline[n+1][0]-timeline[n-1][0]);
   const f=(seconds-a)/(b-a);
   return u+(v-u)*f*f*(3-2*f)+(b-a)*f*(1-f)*((1-f)*speed(i-1)-f*speed(i));
 }
 return seconds=>{
   const t=cue(seconds);
   const day=windowed(seconds,3.5,6.65,24.24,27.9);
   scene.fog.color.setRGB(.006+.78*day,.008+.83*day,.015+.91*day);
   const fade=1-day;
   for(const o of tunnel)o.scale.setScalar((o.userData.r??=o.scale.x)*fade);
   for(const line of goldPath.children)line.material.opacity=(line.userData.a??=line.material.opacity)*fade;
   sky.material.opacity=.82*fade;
   const z=dolly(t), settle=1-smooth(t,21,24.9);
   camera.position.set(.18*sin(t*1.1)*settle,.12*cos(.8*t)*settle,z);
   camera.rotation.z=(.17*cos(t*.81)+.21*sin(t*.3))*settle;
   camera.rotation.y=.012*sin(t*1.15)*settle;
   key.position.set(3.7*cos(2*t),2.3+1.6*sin(t*1.25),z-3);
   fill.position.set(-4.1,1.7*cos(2*t),z-5.7);
   scene.environmentRotation.y=.62*sin(t*.97);
   sky.rotation.z=t*.036;goldPath.rotation.z=.16*t;
   const join=smooth(t,2.8,5.7), open=smooth(t,6.74,8.39);
   letterSet.scale.setScalar(1-(portrait?.17:.256)*join);letterSet.visible=z>-5;letterSet.position.x=-(portrait?2.05:1.84)*join;
   letterSet.position.y=-(portrait?.72:.52)*join;
   const appear=windowed(seconds,6.7,10.12,13.25,14.84);
   deck.position.z=-.47-(1-appear)*14;
   deck.scale.setScalar(appear);
   deck.visible=appear>.001;letterSet.rotation.set(.67*(1-join)-.17*sin(t),-.54*cos(t*.89)*(1-.33*join),-.32+.38*join);
   for(const {item,i,j,main} of letters){
     const v=main&&i===0?1:smooth(t,2.6+.4*i+Math.abs(j)*.18,4.12+.34*i+Math.abs(j)*.16);
     const d=i>1?1:-1;
     item.position.set(i*1.65+(1-v)*4.8+open*d*4.55,j*1.65+(1-v)*3*cos(i+2*j)+open*j,-(1-v)*4.2);
     if(i===2&&main){const lift=1-smooth(seconds,11.35,12.45);item.position.y-=lift*12.8;item.position.z+=lift*2.3}
     item.rotation.set(1.8*(1-v)+.17*open*i,2.8*(1-v)+open*d*1.4,.66*(1-v)+(main&&i===2?.6*(1-smooth(seconds,11.35,12.45)):0));
   }
   water.visible=z<12&&z>-28;
   water.scale.setScalar((.78+.72*windowed(seconds,15.4,17.35,17.57,20.97))*smooth(seconds,14.49,16.65));
   water.rotation.set(-.31*sin(t),1.07*cos(t*1.54),.36*sin(t*.98));
   const disperse=smooth(t,12.48,14.05);water.position.y=disperse*6.7+.48;
   for(const [i,path] of paths.entries())path.rotation.set(.36*t+i*.64,.48*t+i*1.1,.52*t+i*1.03);
   poem.visible=z<-6&&z>-56;poem.scale.setScalar(smooth(seconds,24.1,27.8));
   moon.rotation.y=t*.16;
   poem.position.y=smooth(t,17.96,19.28)*7+(portrait?.97:.13);
   poem.position.x=portrait?0:-2.48*windowed(t,13.4,15,18,19.5);
   poem.rotation.z=camera.rotation.z;
   for(const [i,o] of waves.entries()){o.position.x=.2*sin(t*1.77+.26*i);o.position.y=.035*sin(t*2+i*.18)}
   dial.visible=z<-32&&z>-84;
   dial.scale.setScalar(.84);dial.rotation.set(.58*(1-smooth(t,19.15,21)),sin(t)*.33*(1-smooth(t,20,21.4)),camera.rotation.z*.8);
   ticks.rotation.z=t*.17;
   hand.rotation.z=-(t-21)*TAU/3;
   hand.scale.setScalar(1-smooth(t,19.75,20.52));
   for(const [i,o] of disciplines.entries()){
     const a=TAU*i/8-.43*t,r=3.96+smooth(t,23.3,24.78)*2.3;
     o.position.set(r*cos(a),r*sin(a),.31*sin(a*2));o.rotation.y=sin(a)*.38;
   }
   year.visible=t>23.4&&t<29.73;
   if(year.visible){
     const out=smooth(t,28.3,29.75);
     year.material.opacity=(1-out)*smooth(t,23.4,24.5);
     for(let i=0;i<dust.length;i++){
       const [x,y,u,dx,dy,dz]=dust[i],f=1-smooth(t,23.62+u*.7,25.92+u*.76);
       const s=f*(1-out)+out*2.4,rot=s*1.8;
       coords.setXYZ(i,x*(1-f)+s*(dx*cos(rot)-dy*sin(rot)),y*(1-f)+s*(dx*sin(rot)+dy*cos(rot)),s*dz+.11*sin(t*4+u*27));
     }
     coords.needsUpdate=true;year.rotation.y=.12*sin(t*2)*settle;
   }
   gl.render(scene,camera);
   ctx.fillStyle="#030509";ctx.fillRect(0,0,W,H);
   if(day>0){
     const ocean=smooth(seconds,13.6,17.4);
     const shade=ctx.createLinearGradient(0,H,0,0);
     shade.addColorStop(0,"#ffffff");shade.addColorStop(.57,"#e6ecf5");shade.addColorStop(1,"rgb("+(195-35*ocean)+","+(206-22*ocean)+","+(224-10*ocean)+")");
     ctx.globalAlpha=day;ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
     haze(W*(.2+.5*ocean),H*.28,S*.98,"#ffffff",day*.72);
     haze(.18*W,H*.48,S*.73,"#71cafa",day*ocean*.5);
     ctx.save();ctx.translate(W*.5,H*(portrait?.74:.876));ctx.scale(1,.085);haze(0,0,S*.58,"#263d5c",day*.17);ctx.restore();
   }
   ctx.drawImage(gl.domElement,0,0);
   ctx.save();ctx.globalCompositeOperation="lighter";
   haze(.78*W,.15*H,S*.72,'#914d16',fade*(.24+.09*cos(t)));
   haze(.19*W,.76*H,S*.85,'#163f73',.28);
   for(const when of [13.76,19.23,24.06]){
     const shine=Math.exp(-((t-when)**2)/.047);
     if(shine>.002)haze(W*.5,H*.5,S*1.3,"#ffae50",shine*.38)
   }
   ctx.restore();
   if(seconds<4.2||seconds>35)comet(t);
   const intro=windowed(seconds,.6,1.5,3.33,4.08);
   text("p了个s",W*.5,H*(portrait?.795:.847),.082*S,intro,0,font,800);
   const pitch=windowed(seconds,4.59,5.26,7.39,8.01);
   text("八门功课，七款游戏。",W*.5,H*(portrait?.812:.886),S*(portrait?.058:.052),pitch,0,font,700,"#111726");
   const word=windowed(seconds,9.45,10.05,11.39,11.89);
   const solution=windowed(seconds,12.15,12.56,13.51,14.06);
   const playX=portrait?W/2:W*.164,playY=portrait?H*.813:H*.51;
   text("PL_Y",playX,playY,.09*S,word,0,"Arial",700,"#131e2d");
   text("PLAY",playX,playY,.09*S,solution,0,"Arial",700,"#131e2d");
   text("SE_",portrait?playX:W-playX,portrait?playY+S*.098:playY,.09*S,word,0,"Arial",700,"#131e2d");
   text("SEA",portrait?playX:W-playX,portrait?playY+S*.098:playY,.09*S,solution,0,"Arial",700,"#131e2d");
   const atom=windowed(seconds,17.1,18.3,19.79,20.68);
   text("配了个平",W/2,H*(portrait?.799:.878),S*.062,atom,0,font,700,"#151f30");
   const eq=windowed(seconds,20.62,21.13,25.24,25.86);
   if(eq){
     const y=H*(portrait?.77:.852), k=S*(portrait?.082:.082);
     for(const [x,label] of [[-2.7,"H₂"],[-1.4,"+"],[-.22,"O₂"],[1.06,"→"],[3.49,"H₂O"]]){
       text(label,W/2+x*k,y,k,eq,0,"Arial",600,"#121b2a");
     }
     for(const [x,start] of [[-3.65,23.22],[2.17,22.13]]){
       const a=smooth(seconds,start,start+.43);
       text("＿",W/2+x*k,y,k*.7,eq*(1-a),0,font,400,"#254889");
       text("2",W/2+x*k,y+k*.42*(1-a),k,eq*a,0,"Arial",700,"#1260cb");
     }
   }
   const poemAlpha=windowed(seconds,27.5,28.44,36,37);
   if(poemAlpha){
     const lineX=portrait?W*.5:W*.69;
     const base=portrait?H*.5+.202*S:H*.5-.08*S;
     const quote=[..."海上生明月天涯共此时"];
     haze(lineX,base+.12*S,S*.54,'#040609',.88*poemAlpha);
     text("默了个写",lineX,base-.134*S,.029*S,poemAlpha,.004*S,font,500,"#ffdc9c");
     for(let i=0;i<10;i++){
       const start=i<5?27.93+i*.18:31.86+(i-5)*.48;
       const a=smooth(seconds,start,start+.63);
       const x=lineX+(i%5-2)*S*.126,y=base+(i<5?0:.15*S);
       if(i>=5)text("﹏",x,y,.077*S,poemAlpha*(1-a)*.6,0,font,400,"#e6c387");
       text(quote[i],x,y+.018*S*(1-a),S*.118,a*poemAlpha,0,brush,400);
     }
     text("张九龄《望月怀远》",lineX,base+.291*S,.027*S,poemAlpha,.003*S,font,400,"#eed7b5");
   }
   const daily=windowed(seconds,38.6,39.4,42.32,42.91);
   text("每日一关",W*.5,H*.5-.03*S,.063*S,daily,.002*S);
   text("零点换题",W*.5,H*.5+.04*S,.026*S,daily,.002*S,font,500,"#f4c980");
   const countdown=windowed(seconds,42.96,43.14,45.79,46.05);
   const beat=seconds-Math.floor(seconds);
   text(String(Math.max(1,Math.min(3,Math.ceil(46-seconds)))),W*.5,H*.5,S*(.236+.048*(1-beat)**3),countdown,0,"Arial",700);
   fireworks(t);
   text("新 年 快 乐",W*.5,H*.5+.22*S,S*.047,windowed(t,25.69,26.49,28.34,29),.008*S,font,600);
   const logo=smooth(t,28.83,29.92);
   if(logo>0){
     haze(W*.5,H*.5,S*.74,"#05070c",.91*logo);
     text("p了个s",W*.5,H*.5-S*.046,S*(portrait?.156:.139),logo,.002*S,font,900);
     text("新年，开一局。",W*.5,H*.5+S*.116,S*.04,logo,.004*S,font,500,"#ffce86");
   }
   return output
 }
}
