{
const $=i=>document.getElementById(i),raw=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const xyz=raw(D.xyz,Int16Array),tri=raw(D.tri,Uint16Array),surf=raw(D.surf,Int16Array),sli=raw(D.slice,Int8Array),mask=raw(D.mask,Uint8Array),nv=D.nv,NY=D.ny,NZ=D.nz,NS=NY*NZ;
const RAMP=['1B3FBF','2F6BFF','22D3EE','E8F6FF','FACC15','FF7A1A','FF3B1F'].map(h=>[0,2,4].map(i=>parseInt(h.substr(i,2),16)));
const ramp=cp=>{const x=Math.max(0,Math.min(5.999,(-cp+.3)/1.6*6)),i=x|0,f=x-i;return RAMP[i].map((c,k)=>c+(RAMP[i+1][k]-c)*f)};
let A=11;
const coef=a=>{const x=Math.max(0,Math.min(160,a*10)),i=Math.min(159,x|0),f=x-i;return[1,...D.coef[i].map((c,k)=>c+(D.coef[i+1][k]-c)*f)]};
const lift=a=>{const x=a*10,i=Math.min(159,x|0);return D.cl[i]+(D.cl[i+1]-D.cl[i])*(x-i)};
// ---- fields from the model: mean + sum(coefficient x pattern)
const cpS=new Float32Array(nv),F=[0,1,2].map(()=>new Float32Array(NS));
function field(){const c=coef(A);cpS.fill(0);for(let m=0;m<8;m++){const k=c[m]*D.ss[m],o=m*nv;for(let i=0;i<nv;i++)cpS[i]+=k*surf[o+i]}
 F.forEach((f,j)=>{f.fill(0);for(let m=0;m<8;m++){const k=c[m]*D.cs[m*3+j],o=(m*3+j)*NS;for(let i=0;i<NS;i++)f[i]+=k*sli[o+i]}})}
// ---- 3D wing
const cv=$('gl'),gl=cv.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true});
let yaw=-2.25,pitch=.52,draw3=()=>{};
if(gl){
 const nT=tri.length,P=new Float32Array(nT*2*3),N=new Float32Array(nT*2*3),V=new Float32Array(nT*2),id=new Uint16Array(nT*2);
 const vn=new Float32Array(nv*3),fN=[];
 for(let t=0;t<nT;t+=3){const p=[0,1,2].map(k=>[0,1,2].map(j=>xyz[tri[t+k]*3+j]/30000)),a=p[1].map((v,j)=>v-p[0][j]),b=p[2].map((v,j)=>v-p[0][j]);let n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const l=Math.hypot(...n)||1;n=n.map(v=>v/l);const zc=(p[0][2]+p[1][2]+p[2][2]);if(n[2]*zc<0)n=n.map(v=>-v);
  for(let k=0;k<3;k++)for(let s=0;s<2;s++){const o=(s*nT+t+k);P.set([p[k][0],p[k][1]*(s?-1:1),p[k][2]],o*3);N.set([n[0],n[1]*(s?-1:1),n[2]],o*3);id[o]=tri[t+k]}}
 const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},pr=gl.createProgram();
 gl.attachShader(pr,sh(gl.VERTEX_SHADER,`attribute vec3 p,n;attribute float c;uniform mat4 M;uniform vec2 r;varying float vc;varying vec3 vn;void main(){vec3 q=p-vec3(.55,0.,0.);vec3 a=vec3(q.x*r.x+q.z*r.y,q.y,-q.x*r.y+q.z*r.x);vn=vec3(n.x*r.x+n.z*r.y,n.y,-n.x*r.y+n.z*r.x);vc=c;gl_Position=M*vec4(a,1.);}`));
 const stops=RAMP.map(c=>`vec3(${c.map(v=>(v/255).toFixed(4)).join(',')})`);
 gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`precision highp float;varying float vc;varying vec3 vn;void main(){float x=clamp((-vc+.3)/1.6*6.,0.,5.999);vec3 k=${stops[0]};${stops.slice(1).map((s,i)=>`k=mix(k,${s},clamp(x-${i}.,0.,1.));`).join('')}float l=.74+.3*abs(dot(normalize(vn),normalize(vec3(-.35,-.45,.85))));gl_FragColor=vec4(k*l,1.);}`));
 gl.linkProgram(pr);gl.useProgram(pr);
 const buf=(n,d,s,u)=>{const b=gl.createBuffer(),l=gl.getAttribLocation(pr,n);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,u);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,0,0);return b};
 buf('p',P,3,gl.STATIC_DRAW);buf('n',N,3,gl.STATIC_DRAW);const cb=buf('c',V,1,gl.DYNAMIC_DRAW),uM=gl.getUniformLocation(pr,'M'),uR=gl.getUniformLocation(pr,'r');gl.enable(gl.DEPTH_TEST);
 draw3=()=>{for(let i=0;i<V.length;i++)V[i]=cpS[id[i]];gl.bindBuffer(gl.ARRAY_BUFFER,cb);gl.bufferData(gl.ARRAY_BUFFER,V,gl.DYNAMIC_DRAW);
  const w=cv.width,h=cv.height,as=w/h,f=1/Math.tan(.24),d=as>1.3?1.62:1.62*1.3/as,cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
  const e=[cp*cy,cp*sy,sp],r=[-sy,cy,0],u=[-sp*cy,-sp*sy,cp],n=.1,z=10,q=(n+z)/(n-z),g=2*n*z/(n-z);
  const R=[...[0,1,2].map(i=>[r[i]*f/as,u[i]*f,e[i]*q,-e[i]]).flat(),0,0,-d*q+g,d];
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(16640);gl.uniformMatrix4fv(uM,false,new Float32Array(R));const a=A*Math.PI/180;gl.uniform2f(uR,Math.cos(a),Math.sin(a));gl.drawArrays(gl.TRIANGLES,0,V.length)};
 let g=null;cv.onpointerdown=e=>{g=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(!g)return;yaw-=(e.clientX-g[0])*.007;pitch=Math.max(-1.2,Math.min(1.45,pitch+(e.clientY-g[1])*.006));g=[e.clientX,e.clientY];draw3()};cv.onpointerup=cv.onpointercancel=()=>g=null;
}else $('w').insertAdjacentHTML('beforeend','<div class="t">This browser cannot show 3D.</div>');
// ---- slice: suction colours + particles carried by the predicted cross-flow
const sc=$('sl'),X=sc.getContext('2d'),im=document.createElement('canvas');im.width=NY;im.height=NZ;const ix=im.getContext('2d'),id2=ix.createImageData(NY,NZ);
const trail=document.createElement('canvas'),tx=trail.getContext('2d'),parts=Array.from({length:420},()=>[Math.random(),Math.random(),Math.random()*90]);
const at=(f,y,z)=>{const a=Math.min(NY-1.001,Math.max(0,y*(NY-1))),b=Math.min(NZ-1.001,Math.max(0,z*(NZ-1))),i=a|0,j=b|0,u=a-i,v=b-j,o=i*NZ+j;return(f[o]*(1-v)+f[o+1]*v)*(1-u)+(f[o+NZ]*(1-v)+f[o+NZ+1]*v)*u};
const solid=(y,z)=>mask[Math.round(y*(NY-1))*NZ+Math.round(z*(NZ-1))];
function paint(){for(let i=0;i<NY;i++)for(let j=0;j<NZ;j++){const o=i*NZ+j,p=((NZ-1-j)*NY+i)*4,c=mask[o]?[8,9,11]:ramp(F[0][o]).map(v=>v*.82);id2.data.set([...c,255],p)}ix.putImageData(id2,0,0)}
// show the wing region: y 0..0.45 m, z -0.08..0.26 m
const box=()=>{const w=sc.width,h=sc.height,Y=D.y1-D.y0,Z=D.z1-D.z0,k=Math.max(w/Y,h/Z),W=k*Y,H=k*Z;return[(w-W)*.35,(h-H)*.62,W,H]};
function slice(move){const w=sc.width,h=sc.height,[x,y,W,H]=box();X.imageSmoothingEnabled=true;X.drawImage(im,x,y,W,H);
 if(move){tx.globalCompositeOperation='destination-in';tx.fillStyle='rgba(0,0,0,.93)';tx.fillRect(0,0,w,h);tx.globalCompositeOperation='source-over';tx.strokeStyle='rgba(255,255,255,.8)';tx.lineWidth=Math.max(1.2,w/520);tx.beginPath();const wi=Math.sin(A*Math.PI/180),Y=D.y1-D.y0,Z=D.z1-D.z0,dt=.0062;
  for(const p of parts){if(--p[2]<0||p[0]<0||p[0]>1||p[1]<0||p[1]>1||solid(Math.min(1,Math.max(0,p[0])),Math.min(1,Math.max(0,p[1])))){p[0]=Math.random();p[1]=Math.random();p[2]=40+Math.random()*80;continue}
   const vy=at(F[1],p[0],p[1]),vz=at(F[2],p[0],p[1])-wi,a=p[0],b=p[1];p[0]+=vy*dt/Y;p[1]+=vz*dt/Z;tx.moveTo(x+a*W,y+(1-b)*H);tx.lineTo(x+p[0]*W,y+(1-p[1])*H)}tx.stroke()}
 X.drawImage(trail,0,0);const f=Math.round(13*sc.width/sc.parentNode.clientWidth);X.font=`600 ${f}px Inter,sans-serif`;X.fillStyle='#fff';X.fillText('wing',f*1.2,y+H*D.z1/(D.z1-D.z0)+f*1.5)}
// ---- lift chart
const box2=$('lift');function chart(){const w=box2.clientWidth,h=190,l=8,r=16,t=34,b=26,x=a=>l+a/16*(w-l-r),y=c=>h-b-c/.8*(h-t-b);
 const pts=D.cl.map((c,i)=>x(i/10).toFixed(1)+','+y(c).toFixed(1)).join(' ');
 box2.innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Lift against angle"><text x="${l}" y="16" fill="#eef0f4" font-size="15" font-weight="600">Lift coefficient</text><line x1="${l}" x2="${w-r}" y1="${h-b}" y2="${h-b}" stroke="#2f3650"/><polyline points="${pts}" fill="none" stroke="#4f7dff" stroke-width="3"/>${D.su2.map(([a,c,k])=>`<circle cx="${x(a)}" cy="${y(c)}" r="4.5" fill="${k=='test'?'#08090b':'#eef0f4'}" stroke="#eef0f4" stroke-width="2"/>`).join('')}<g font-size="13" fill="#b4bac5"><text x="${l}" y="${h-7}">0°</text><text x="${w-r}" y="${h-7}" text-anchor="end">16°</text><circle cx="${l+5}" cy="${41}" r="4.5" fill="#eef0f4"/><text x="${l+17}" y="${46}">simulation it learned from</text><circle cx="${l+5}" cy="${61}" r="4" fill="#08090b" stroke="#eef0f4" stroke-width="2"/><text x="${l+17}" y="${66}">hidden simulation</text></g><line id="lx" y1="${t-6}" y2="${h-b}" stroke="#22D3EE" stroke-width="1.5"/><circle id="lc" r="8" fill="#22D3EE"/><text id="lt" y="17" fill="#22D3EE" font-size="19" font-weight="700" text-anchor="end" x="${w-r}"></text></svg>`;box2.p=[x,y];mark()}
function mark(){const[x,y]=box2.p,c=lift(A);$('lx').setAttribute('x1',x(A));$('lx').setAttribute('x2',x(A));$('lx').setAttribute('y1',y(c));$('lc').setAttribute('cx',x(A));$('lc').setAttribute('cy',y(c));$('lt').textContent=c.toFixed(3)}
// ---- controls
const inp=$('a');function set(a,from){A=Math.max(0,Math.min(16,a));if(!from)inp.value=A;inp.style.setProperty('--p',(17+(inp.clientWidth-34)*A/16)/Math.max(1,inp.clientWidth)*100+'%');$('n').textContent=A.toFixed(1)+'°';field();draw3();paint();if(box2.p)mark();if(calm)still()}
const still=()=>{tx.clearRect(0,0,trail.width,trail.height);for(let i=0;i<70;i++)slice(1)};
let play=0;const btn=$('play');inp.oninput=()=>{play=0;btn.textContent='Play';set(+inp.value,1)};btn.onclick=()=>{play=play?0:1;btn.textContent=play?'Pause':'Play'};
$('tk').innerHTML=[0,4,8,12,16].map(v=>`<i style="left:${v/16*100}%">${v}°</i>`).join('');
const size=()=>{const r=Math.min(2,devicePixelRatio||1);for(const c of[cv,sc]){c.width=Math.max(2,c.parentNode.clientWidth*r);c.height=Math.max(2,c.parentNode.clientHeight*r)}trail.width=sc.width;trail.height=sc.height;chart();set(A);slice(0)};
const ro=new ResizeObserver(size);ro.observe($('w'));ro.observe($('s'));size();
let vis=true;new IntersectionObserver(e=>vis=e[0].isIntersecting).observe($('s'));
let last=0;const loop=t=>{const dt=Math.min(.05,(t-last)/1000);last=t;if(play){const a=A+play*dt*2.2;if(a>=16)play=-1;if(a<=0)play=1;set(a)}if(!calm&&vis)slice(1);requestAnimationFrame(loop)};requestAnimationFrame(loop);
}
