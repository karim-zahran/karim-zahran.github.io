/* Subtle deep-space background: twinkling stars with gentle scroll parallax and a faint nebula glow. */
(function(){
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');
cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
document.body.prepend(cv);const g=cv.getContext('2d');
let W,H,dpr,stars=[];
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(11);
function build(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);cv.width=W*dpr;cv.height=H*dpr;
  const n=Math.round(W*H/5200);stars=[];for(let i=0;i<n;i++){const z=rnd();stars.push({x:rnd()*W,y:rnd()*H*3,r:.35+z*1.15,z:.15+z*.85,a:.25+rnd()*.6,p:rnd()*6.28,s:.6+rnd()*1.6,c:rnd()<.12?'#bcd0ff':rnd()<.08?'#ffd9b0':'#ffffff'})}}
function draw(now){
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  const y0=scrollY,t=now/1000;
  /* faint nebula glow that drifts slowly with scroll */
  const ny=H*.3-(y0*.03)%(H*1.6);
  for(const[x,y,r,c]of[[W*.82,ny,W*.45,'79,125,255'],[W*.12,ny+H*.9,W*.4,'150,90,255'],[W*.7,ny+H*1.7,W*.38,'255,120,60']]){
    const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${c},.07)`);gr.addColorStop(1,`rgba(${c},0)`);g.fillStyle=gr;g.fillRect(0,0,W,H)}
  for(const s of stars){let y=(s.y-y0*s.z*.12)%(H*3);if(y<0)y+=H*3;if(y>H)continue;
    const tw=RM?1:.7+.3*Math.sin(t*s.s+s.p);g.globalAlpha=s.a*tw;g.fillStyle=s.c;g.beginPath();g.arc(s.x,y,s.r,0,6.283);g.fill()}
  g.globalAlpha=1}
let raf=0,last=0;
function loop(now){raf=0;if(document.hidden)return;if(now-last>45||RM){draw(now);last=now}if(!RM)raf=requestAnimationFrame(loop)}
const kick=()=>{if(!raf)raf=requestAnimationFrame(loop)};
addEventListener('resize',()=>{build();kick()});addEventListener('scroll',()=>{if(RM)kick()},{passive:true});
document.addEventListener('visibilitychange',kick);
build();kick();
})();
