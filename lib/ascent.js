/* Scroll-to-orbit: the page is the ascent. Data: window.ASCENT (my generic two-stage ascent, Python). */
(function(){
const A=window.ASCENT;if(!A)return;
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const N=A.t.length,TEND=A.t[N-1];for(let i=0;i<N&&A.v[i]<30;i++)A.fpa[i]=90;
const mu=398600.4418,Re=6371;
const lerp=(a,b,f)=>a+(b-a)*f,clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,sm=x=>{x=clamp(x);return x*x*(3-2*x)};

/* state at mission time t (s); after SECO we coast on the ellipse */
const rpK=Re+A.rp,raK=Re+A.ra,sma=(rpK+raK)/2,ecc=(raK-rpK)/(raK+rpK),Tor=2*Math.PI*Math.sqrt(sma**3/mu);
function at(t){
  if(t<=0)return{t:0,h:0,v:0,dr:0,fpa:90,q:0,g:A.g[0]};
  if(t<=TEND){let i=Math.min(N-2,Math.floor(t));while(i>0&&A.t[i]>t)i--;while(i<N-2&&A.t[i+1]<t)i++;
    const f=clamp((t-A.t[i])/(A.t[i+1]-A.t[i]||1));const o={t};for(const k of['h','v','dr','fpa','q','g'])o[k]=lerp(A[k][i],A[k][i+1],f);return o}
  /* Kepler coast from the SECO state */
  const r0=Re+A.h[N-1];let nu0=Math.acos(clamp((sma*(1-ecc*ecc)/r0-1)/ecc,-1,1));if(A.fpa[N-1]<0)nu0=2*Math.PI-nu0;
  const E0=2*Math.atan(Math.sqrt((1-ecc)/(1+ecc))*Math.tan(nu0/2)),M0=E0-ecc*Math.sin(E0),n=2*Math.PI/Tor;
  let M=M0+n*(t-TEND),E=M;for(let k=0;k<8;k++)E-=(E-ecc*Math.sin(E)-M)/(1-ecc*Math.cos(E));
  const nu=2*Math.atan2(Math.sqrt(1+ecc)*Math.sin(E/2),Math.sqrt(1-ecc)*Math.cos(E/2));
  const r=sma*(1-ecc*Math.cos(E)),v=Math.sqrt(mu*(2/r-1/sma));
  const fpa=Math.atan2(ecc*Math.sin(nu),1+ecc*Math.cos(nu))*180/Math.PI;
  return{t,h:r-Re,v:v*1000,dr:A.dr[N-1]+Re*(nu-nu0),fpa,q:0,g:0}
}
function sos(h){/* speed of sound, US Std 1976 (km) */
  let T=h<11?288.15-6.5*h:h<20?216.65:h<32?216.65+(h-20):h<47?228.65+2.8*(h-32):h<51?270.65:h<71?270.65-2.8*(h-51):214.65-2*(h-71);
  return Math.sqrt(1.4*287.05*Math.max(T,186))}
const EV=A.ev;
const PH=[[0,'Liftoff'],[12,'Pitch program'],[60,'Going supersonic'],[EV.maxq-6,'Max-Q'],[EV.maxq+8,'Throttle up'],[EV.meco-0.01,'MECO'],[EV.meco+0.5,'Stage separation'],[EV.ses,'Second-stage ignition'],[EV.fair,'Fairing separation'],[EV.fair+12,'Second-stage burn'],[EV.seco,'SECO · in orbit']];
const phase=t=>{let p=PH[0][1];for(const[a,b]of PH)if(t>=a)p=b;return t<=0?'Ready on the pad':p};

/* ---------- DOM ---------- */
const css=`
#asc-bg,#asc-rk{position:fixed;pointer-events:none}
#asc-bg{inset:0;width:100%;height:100%;z-index:-1;opacity:0;transition:opacity .4s}
#asc-rk{z-index:1;opacity:0;transition:opacity .4s}
#asc-hud{position:fixed;z-index:15;right:16px;bottom:16px;font:500 12px/1.35 Inter,system-ui,sans-serif;color:#dfe6f5;background:rgba(10,13,22,.82);backdrop-filter:blur(8px);border:1px solid #2a3350;border-radius:12px;padding:10px 12px;box-shadow:0 0 24px -6px rgba(79,125,255,.5);opacity:0;transform:translateY(8px);transition:opacity .4s,transform .4s;font-variant-numeric:tabular-nums;pointer-events:none}
#asc-hud.on{opacity:1;transform:none;pointer-events:auto}
#asc-hud .ph{font:600 11px Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#ffb26b;text-shadow:0 0 10px rgba(255,140,60,.6);margin-bottom:6px;display:flex;justify-content:space-between;gap:10px}
#asc-hud .ph b{color:#8fb0ff;text-shadow:0 0 10px rgba(79,125,255,.6);font-weight:600}
#asc-hud dl{display:grid;grid-template-columns:auto auto;gap:2px 12px;margin:0}
#asc-hud dt{color:#a3abbf}#asc-hud dd{margin:0;text-align:right;color:#fff;font-weight:600}
#asc-hud svg{display:block;margin-top:8px;width:100%;height:46px}
#asc-hud .cap{margin-top:6px;font-size:11.5px;line-height:1.35;color:#b4bccd}
#asc-hud .x{position:absolute;top:4px;right:6px;border:0;background:none;color:#a3abbf;font-size:14px;cursor:pointer;padding:2px 4px;display:none}
#asc-hud.mini{padding:7px 12px;border-radius:20px}
#asc-hud.mini dl,#asc-hud.mini svg,#asc-hud.mini .cap{display:none}
#asc-hud.mini .ph{margin:0}
#asc-hud .mrow{display:none;gap:10px;margin-top:2px;color:#fff;font-weight:600}
#asc-hud.mini .mrow{display:flex}
#asc-toast{position:fixed;z-index:15;pointer-events:none;font:700 13px Inter,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#fff;padding:6px 12px;border-radius:8px;background:rgba(255,106,43,.16);border:1px solid rgba(255,140,60,.6);text-shadow:0 0 12px rgba(255,140,60,.9);box-shadow:0 0 26px -4px rgba(255,106,43,.7);opacity:0;transform:translate(-50%,6px) scale(.96);transition:opacity .35s,transform .35s;white-space:nowrap}
#asc-toast.on{opacity:1;transform:translate(-50%,0) scale(1)}
@media(max-width:760px){#asc-hud{right:10px;bottom:10px}}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const bg=document.createElement('canvas');bg.id='asc-bg';bg.setAttribute('aria-hidden','true');
const rk=document.createElement('canvas');rk.id='asc-rk';rk.setAttribute('aria-hidden','true');
const hud=document.createElement('div');hud.id='asc-hud';hud.setAttribute('role','status');hud.setAttribute('aria-live','off');
hud.innerHTML=`<div class="ph"><span id="ah-ph">Ready</span><b id="ah-t">T+00:00</b></div><div class="mrow"><span id="ah-am"></span><span id="ah-vm"></span></div><dl><dt>Altitude</dt><dd id="ah-h"></dd><dt>Velocity</dt><dd id="ah-v"></dd><dt>Mach</dt><dd id="ah-m"></dd><dt>Dyn. press.</dt><dd id="ah-q"></dd><dt>Downrange</dt><dd id="ah-d"></dd><dt>Acceleration</dt><dd id="ah-g"></dd></dl><svg viewBox="0 0 200 46" preserveAspectRatio="none" aria-hidden="true"><path id="ah-pp" fill="none" stroke="#3a4a7a" stroke-width="1.5"/><path id="ah-pd" fill="none" stroke="#ff8a3d" stroke-width="2"/><circle id="ah-c" r="3.2" fill="#fff"/></svg><div class="cap">Scroll to fly. My Python sim of a generic two-stage rocket.</div>`;
const toast=document.createElement('div');toast.id='asc-toast';
document.body.append(bg,rk,hud,toast);
const $=id=>document.getElementById(id);

/* altitude profile path */
(function(){const W=200,H=44,hm=Math.max(...A.h)*1.05,tm=TEND*1.12;let d='';for(let i=0;i<N;i+=3)d+=(i?'L':'M')+(A.t[i]/tm*W).toFixed(1)+','+(H+1-A.h[i]/hm*H).toFixed(1);d+='L'+W+','+(H+1-A.h[N-1]/hm*H).toFixed(1);$('ah-pp').setAttribute('d',d);hud.dataset.hm=hm;hud.dataset.tm=tm})();

/* ---------- scroll -> mission time ---------- */
const ANCH=[['about',0],['experience',45],['projects',EV.maxq],['lab',EV.meco+1],['awards',EV.fair+2],['leadership',280],['education',345],['skills',410],['contact',EV.seco]];
let anchors=[],heroB=0,docH=0;
function measure(){
  const hero=document.querySelector('.hero');heroB=hero?hero.offsetTop+hero.offsetHeight:0;
  anchors=ANCH.map(([id,t])=>{const e=document.getElementById(id);return e?[e.getBoundingClientRect().top+scrollY,t]:null}).filter(Boolean);
  docH=document.documentElement.scrollHeight;
  anchors.push([Math.max(docH-innerHeight*.45,anchors[anchors.length-1][0]+300),EV.seco+90]);
}
function tOf(){const y=scrollY+innerHeight*.55;
  if(y<=anchors[0][0])return 0;
  for(let i=0;i<anchors.length-1;i++){const[a,ta]=anchors[i],[b,tb]=anchors[i+1];if(y<=b)return lerp(ta,tb,(y-a)/(b-a||1))}
  return anchors[anchors.length-1][1]}

/* ---------- world ---------- */
let W=0,H=0,dpr=1,gut=0,wide=false,rx=0,ry=0,rs=1;
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(7);
const stars=[...Array(260)].map(()=>[rnd(),rnd(),rnd()*1.3+.3,rnd()]);
const clouds=[...Array(46)].map(()=>[rnd(),1.2+rnd()*9,60+rnd()*220,.05+rnd()*.1]);
const g=bg.getContext('2d'),c=rk.getContext('2d');
function resize(){
  W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);
  bg.width=W*dpr;bg.height=H*dpr;
  const wrap=document.querySelector('main .wrap')||document.querySelector('.wrap');
  const cr=wrap?wrap.getBoundingClientRect():{right:W*.85};
  const pad=parseFloat(getComputedStyle(wrap||document.body).paddingRight)||0;
  gut=W-(cr.right-pad);wide=gut>=150&&W>1000;
  rs=clamp(gut/200,.7,1.25);rx=W-gut/2;ry=H*.42;
  const S=Math.round(260*rs);rk.width=S*2*dpr;rk.height=S*2*dpr;rk.style.width=rk.style.height=S*2+'px';rk.style.left=(rx-S)+'px';rk.style.top=(ry-S)+'px';
  hud.classList.toggle('mini',!wide);
  if(wide){hud.style.width=Math.min(230,gut-28)+'px'}else hud.style.width='';
  measure()}

const K=380; /* px per km of altitude in the low-altitude world */
function drawBg(s,op){
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  const h=s.h,air=Math.exp(-h/7.5);
  /* sky glow */
  if(air>.01){const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,`rgba(20,40,90,${.42*air})`);gr.addColorStop(.7,`rgba(38,72,140,${.5*air})`);gr.addColorStop(1,`rgba(90,120,170,${.55*air})`);g.fillStyle=gr;g.fillRect(0,0,W,H)}
  /* stars */
  const sa=clamp((h-12)/45);if(sa>0){const sh=(h*6+s.dr*.4)%H;g.fillStyle='#fff';
    for(const[x,y,r,tw]of stars){const yy=(y*H+sh)%H;g.globalAlpha=sa*(.35+.65*tw);g.fillRect(x*W,yy,r,r)}g.globalAlpha=1}
  /* clouds rush past */
  if(h<14){for(const[x,ch,w,a]of clouds){const y=ry+(h-ch)*K;if(y<-200||y>H+200)continue;const xx=x*W-(s.dr*K*.6)%(W+400);
      const X=((xx%(W+400))+W+400)%(W+400)-200;const gr=g.createRadialGradient(X,y,0,X,y,w);gr.addColorStop(0,`rgba(225,232,245,${a*1.4})`);gr.addColorStop(1,'rgba(225,232,245,0)');g.fillStyle=gr;g.beginPath();g.ellipse(X,y,w*1.9,w*.55,0,0,7);g.fill()}}
  /* ground + pad at liftoff */
  const gy=ry+70*rs+h*K;if(gy<H+40){const gr=g.createLinearGradient(0,gy,0,gy+160);gr.addColorStop(0,'rgba(40,44,52,.95)');gr.addColorStop(1,'rgba(12,13,16,.95)');g.fillStyle=gr;g.fillRect(0,gy,W,H-gy+200);
    g.fillStyle='rgba(255,140,60,.35)';g.fillRect(0,gy,W,1.5);
    if(wide&&s.t>0){/* launch smoke billowing off the pad */const k=Math.min(1,s.t/6);for(let i=0;i<9;i++){const sx=rx+(i-4)*26*rs*(1+k),r=(38+((i*29)%30))*rs*(.6+k*.8),sy=gy-r*.35;const sg=g.createRadialGradient(sx,sy,0,sx,sy,r);sg.addColorStop(0,`rgba(215,220,230,${.5*clamp(1-h/1.2)})`);sg.addColorStop(1,'rgba(215,220,230,0)');g.fillStyle=sg;g.beginPath();g.arc(sx,sy,r,0,7);g.fill()}}
    if(wide){/* tower */g.fillStyle='rgba(70,76,88,.95)';g.fillRect(rx-46*rs,gy-150*rs,8*rs,150*rs);for(let i=0;i<9;i++)g.fillRect(rx-46*rs,gy-150*rs+i*17*rs,22*rs,2*rs)}}
  /* exhaust trail left behind in the lower atmosphere */
  if(h<40&&wide){g.lineCap='round';let first=true;g.beginPath();const th=(90-s.fpa)*Math.PI/180,ax=rx-70*rs*Math.sin(th),ay=ry+70*rs*Math.cos(th);
    for(let tt=Math.max(0,s.t-120);tt<=s.t;tt+=1.5){const p=at(tt);const y=ay+(h-p.h)*K,x=ax-(s.dr-p.dr)*K;if(y>H+300)continue;if(first){g.moveTo(x,y);first=false}else g.lineTo(x,y)}
    g.strokeStyle=`rgba(230,232,240,${.18*clamp(1-h/40)})`;g.lineWidth=16*rs;g.stroke();g.strokeStyle=`rgba(255,255,255,${.12*clamp(1-h/40)})`;g.lineWidth=5*rs;g.stroke()}
  /* Earth limb rising as we climb */
  const e=sm((h-35)/120);if(e>0){const R=W*2.6,top=H-e*H*.24,cx=W*.38,cy=top+R;
    const atm=g.createRadialGradient(cx,cy,R*.985,cx,cy,R*1.03);atm.addColorStop(0,'rgba(80,160,255,.0)');atm.addColorStop(.45,`rgba(90,170,255,${.55*e})`);atm.addColorStop(1,'rgba(60,120,255,0)');g.fillStyle=atm;g.beginPath();g.arc(cx,cy,R*1.03,0,7);g.fill();
    const sf=g.createLinearGradient(0,top,0,H);sf.addColorStop(0,`rgba(28,70,130,${.9*e})`);sf.addColorStop(.25,`rgba(14,40,80,${.85*e})`);sf.addColorStop(1,`rgba(6,14,28,${.85*e})`);g.fillStyle=sf;g.beginPath();g.arc(cx,cy,R,0,7);g.fill();
    g.save();g.beginPath();g.arc(cx,cy,R,0,7);g.clip();const off=(s.dr*2.2)%(W+800);for(let i=0;i<14;i++){const x=((i*263+off)%(W+800))-400,y=top+30+((i*71)%110)*(.5+e*.8),rr=120+(i*47)%160;const cg=g.createRadialGradient(x,y,0,x,y,rr);cg.addColorStop(0,`rgba(225,235,255,${.13*e})`);cg.addColorStop(1,'rgba(225,235,255,0)');g.fillStyle=cg;g.beginPath();g.ellipse(x,y,rr*1.8,rr*.32,0,0,7);g.fill()}g.restore();g.globalAlpha=1}
  bg.style.opacity=op}

/* ---------- rocket ---------- */
function rocketBody(ctx,part){/* nose up, units px, origin at interstage */
  const w=7;
  if(part==='booster'){
    ctx.fillStyle='#e9ecf2';ctx.fillRect(-w,4,2*w,62);
    ctx.fillStyle='#c4c9d3';ctx.fillRect(w-3,4,3,62);
    ctx.fillStyle='#2a2e36';ctx.fillRect(-w,0,2*w,6);ctx.fillRect(-w,58,2*w,8);
    ctx.fillStyle='#ff6a2b';ctx.fillRect(-w,40,2*w,2);
    ctx.fillStyle='#3a3f48';for(const x of[-4.5,0,4.5]){ctx.beginPath();ctx.moveTo(x-1.6,66);ctx.lineTo(x+1.6,66);ctx.lineTo(x+2.6,72);ctx.lineTo(x-2.6,72);ctx.fill()}
    ctx.fillStyle='#565c68';ctx.fillRect(-w-2,6,2,6);ctx.fillRect(w,6,2,6);
  }else if(part==='upper'){
    ctx.fillStyle='#f1f3f7';ctx.fillRect(-w,-34,2*w,34);ctx.fillStyle='#cdd2db';ctx.fillRect(w-3,-34,3,34);
    ctx.fillStyle='#2a2e36';ctx.fillRect(-w,-36,2*w,2);
    ctx.fillStyle='#4a505c';ctx.beginPath();ctx.moveTo(-2,0);ctx.lineTo(2,0);ctx.lineTo(4.2,9);ctx.lineTo(-4.2,9);ctx.fill();
  }else if(part==='fairL'||part==='fairR'){
    const sgn=part==='fairL'?-1:1;ctx.fillStyle=sgn<0?'#f4f6fa':'#d5dae2';ctx.beginPath();ctx.moveTo(0,-36);ctx.lineTo(sgn*w,-36);ctx.lineTo(sgn*w,-46);ctx.quadraticCurveTo(sgn*w,-60,0,-68);ctx.closePath();ctx.fill();
  }}
function plume(ctx,y0,s,scale,stage,tt){
  const p=Math.exp(-s.h/7.5),vac=1-p,fl=RM?1:1+.06*Math.sin(tt*43)+.04*Math.sin(tt*77)+.03*Math.sin(tt*121);
  const nz=stage===1?7:4.2,len=(stage===1?95:80)*(1+.5*vac)*fl,spread=nz*(1+4.5*vac);
  ctx.save();ctx.globalCompositeOperation='lighter';
  /* outer envelope: narrow in thick air, a wide faint bell in near-vacuum */
  let gr=ctx.createLinearGradient(0,y0,0,y0+len*1.25);gr.addColorStop(0,`rgba(255,150,70,${.35-.15*vac})`);gr.addColorStop(.5,`rgba(255,110,50,${.16-.06*vac})`);gr.addColorStop(1,'rgba(255,90,40,0)');
  ctx.fillStyle=gr;ctx.beginPath();ctx.moveTo(-nz*.8,y0);ctx.bezierCurveTo(-spread*1.6,y0+len*.35,-spread*.9,y0+len*.9,0,y0+len*1.25);ctx.bezierCurveTo(spread*.9,y0+len*.9,spread*1.6,y0+len*.35,nz*.8,y0);ctx.fill();
  /* flame body */
  gr=ctx.createLinearGradient(0,y0,0,y0+len*.8);gr.addColorStop(0,'rgba(255,236,190,.95)');gr.addColorStop(.35,'rgba(255,170,80,.55)');gr.addColorStop(1,'rgba(255,120,50,0)');
  ctx.fillStyle=gr;ctx.beginPath();ctx.moveTo(-nz*.55,y0);ctx.quadraticCurveTo(-nz*(.7+vac*1.5),y0+len*.4,0,y0+len*.8);ctx.quadraticCurveTo(nz*(.7+vac*1.5),y0+len*.4,nz*.55,y0);ctx.fill();
  /* white-hot core */
  gr=ctx.createLinearGradient(0,y0,0,y0+len*.32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(1,'rgba(255,240,220,0)');
  ctx.fillStyle=gr;ctx.beginPath();ctx.moveTo(-nz*.4,y0);ctx.quadraticCurveTo(-nz*.35,y0+len*.2,0,y0+len*.32);ctx.quadraticCurveTo(nz*.35,y0+len*.2,nz*.4,y0);ctx.fill();
  /* shock diamonds while the plume is pinched by the atmosphere */
  if(p>.2){for(let i=1;i<=4;i++){const yy=y0+i*len*.12,r=nz*.42*(1-i*.15);const d=ctx.createRadialGradient(0,yy,0,0,yy,r*1.8);d.addColorStop(0,`rgba(255,255,240,${.7*p})`);d.addColorStop(1,'rgba(255,200,120,0)');ctx.fillStyle=d;ctx.beginPath();ctx.ellipse(0,yy,r*1.6,r*1.1,0,0,7);ctx.fill()}}
  /* glow */
  const gl=ctx.createRadialGradient(0,y0+6,0,0,y0+6,len*.7);gl.addColorStop(0,'rgba(255,150,70,.28)');gl.addColorStop(1,'rgba(255,150,70,0)');ctx.fillStyle=gl;ctx.beginPath();ctx.arc(0,y0+6,len*.7,0,7);ctx.fill();
  ctx.restore()}
function drawRk(s,clock){
  const S=rk.width/dpr/2;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,S*2,S*2);if(!wide)return;
  c.save();c.translate(S,S);const pitch=(90-s.fpa)*Math.PI/180;c.rotate(pitch);c.scale(rs,rs);
  const t=s.t,me=EV.meco,ses=EV.ses,fr=EV.fair,shake=(!RM&&t>0&&t<me&&Math.abs(t-EV.maxq)<12)?(1-Math.abs(t-EV.maxq)/12)*.9:0;
  if(shake)c.translate(Math.sin(clock*55)*shake,Math.cos(clock*47)*shake);
  /* booster */
  if(t<me+30){const dt=Math.max(0,t-me),dy=dt>0?6*dt+3.5*dt*dt:0,ang=dt*.07,al=clamp(1-(dt-10)/20);
    c.save();c.globalAlpha=al;c.translate(-dt*1.2,dy);c.rotate(ang);
    if(t>0&&t<me)plume(c,72,s,1,1,clock);
    rocketBody(c,'booster');
    if(dt>0&&dt<4){c.fillStyle=`rgba(220,230,255,${.6*(1-dt/4)})`;c.beginPath();c.arc(0,-2,10+dt*6,0,7);c.fill()}
    c.restore()}
  /* upper stage */
  if(t>=ses&&t<EV.seco)plume(c,9,s,1,2,clock);
  rocketBody(c,'upper');
  /* fairing */
  for(const side of['fairL','fairR']){const dt=Math.max(0,t-fr);if(dt>25)continue;const sg=side==='fairL'?-1:1;c.save();c.globalAlpha=clamp(1-(dt-8)/17);
    c.translate(sg*(dt*2.2+dt*dt*.25),dt*dt*.5+dt*2);c.rotate(sg*Math.min(1.4,dt*.35));rocketBody(c,side);c.restore()}
  if(t>=fr+.01){/* payload */c.fillStyle='#d9b26a';c.fillRect(-4,-50,8,13);c.fillStyle='#3b6fd8';c.fillRect(-3.2,-48,6.4,5)}
  c.restore()}

/* ---------- loop ---------- */
let last=-1,shown=false,lastPh='',toastT=0,raf=0,clock=0;
function fmt(t){const s=Math.max(0,Math.floor(t));return'T+'+String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function updHud(s){
  const M=s.h<85?s.v/sos(s.h):null;
  $('ah-t').textContent=fmt(s.t);$('ah-ph').textContent=phase(s.t);
  $('ah-h').textContent=s.h.toFixed(s.h<10?2:1)+' km';$('ah-v').textContent=Math.round(s.v).toLocaleString('en-US')+' m/s';
  $('ah-m').textContent=M==null?'—':M.toFixed(M<10?2:1);$('ah-q').textContent=s.q.toFixed(1)+' kPa';
  $('ah-d').textContent=Math.round(s.dr).toLocaleString('en-US')+' km';$('ah-g').textContent=s.t>0?s.g.toFixed(1)+' g':'1.0 g';
  $('ah-am').textContent=s.h.toFixed(1)+' km';$('ah-vm').textContent=Math.round(s.v).toLocaleString('en-US')+' m/s';
  const hm=+hud.dataset.hm,tm=+hud.dataset.tm,x=Math.min(200,s.t/tm*200),y=45-Math.min(s.h,hm)/hm*44;
  $('ah-c').setAttribute('cx',x.toFixed(1));$('ah-c').setAttribute('cy',y.toFixed(1));
  let d='';for(let i=0;i<N&&A.t[i]<=s.t;i+=2)d+=(i?'L':'M')+(A.t[i]/tm*200).toFixed(1)+','+(45-A.h[i]/hm*44).toFixed(1);
  if(s.t>TEND)d+='L'+x.toFixed(1)+','+y.toFixed(1);$('ah-pd').setAttribute('d',d)}
const CALL=[[EV.maxq,'Max-Q'],[EV.meco,'Stage separation'],[EV.ses,'Second-stage ignition'],[EV.fair,'Fairing separation'],[EV.seco,`Orbit · ${Math.round(A.rp)} × ${Math.round(A.ra)} km`]];
let prevT=0;
function callouts(t){for(const[e,label]of CALL)if((prevT<e&&t>=e)){toast.textContent=label;
  if(wide){toast.style.left=rx+'px';toast.style.top=(ry-170*rs)+'px'}else{toast.style.left='50%';toast.style.top='80px'}
  toast.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>toast.classList.remove('on'),1900)}prevT=t}
function frame(now){raf=0;clock=now/1000;
  const op=clamp((scrollY+innerHeight-heroB)/(innerHeight*.5));
  const t=tOf(),s=at(t);
  if(op!==shown){hud.classList.toggle('on',op>.5);shown=op}
  if(t!==last||op!==bg._op){drawBg(s,op);bg._op=op;updHud(s);callouts(t);last=t}
  rk.style.opacity=wide?op:0;
  if(op>0&&wide)drawRk(s,clock);
  if(op>0&&wide&&!RM&&!document.hidden)raf=requestAnimationFrame(frame)}
const kick=()=>{if(!raf)raf=requestAnimationFrame(frame)};
addEventListener('scroll',kick,{passive:true});
addEventListener('resize',()=>{resize();last=-1;kick()});
document.addEventListener('visibilitychange',kick);
addEventListener('load',()=>{measure();last=-1;kick()});
new ResizeObserver(()=>{measure();last=-1;kick()}).observe(document.body);
resize();kick();
})();
