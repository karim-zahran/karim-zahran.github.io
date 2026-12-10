/* Live 3D project covers for Karim El Zahran's portfolio.
   One shared WebGL renderer + bloom composer draws each visible cover at a fixed 16:9 size,
   then copies the frame into that card's own 2D canvas. */
(function(){
const T=window.THREE;if(!T)return;
const W0=960,H0=540;

/* ---------------- materials ---------------- */
const M={
 paint:(c=0xe9ecf2,r=.38)=>new T.MeshPhysicalMaterial({color:c,roughness:r,metalness:0,clearcoat:.6,clearcoatRoughness:.25}),
 metal:(c=0xb8bec8,r=.25)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:1}),
 copper:()=>new T.MeshStandardMaterial({color:0xd08a5a,roughness:.28,metalness:1}),
 brass:()=>new T.MeshStandardMaterial({color:0xd8b060,roughness:.25,metalness:1}),
 dark:(c=0x1c1f25,r=.5)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:.35}),
 carbon:()=>new T.MeshPhysicalMaterial({color:0x15171b,roughness:.35,metalness:.2,clearcoat:1,clearcoatRoughness:.15}),
 glass:(c=0x0a1020)=>new T.MeshPhysicalMaterial({color:c,roughness:.05,metalness:.1,clearcoat:1,transparent:true,opacity:.55}),
 glow:(c,i=2)=>new T.MeshStandardMaterial({color:0x000000,emissive:c,emissiveIntensity:i}),
 wood:()=>new T.MeshStandardMaterial({color:0x6a4428,roughness:.6,metalness:0})
};

/* ---------------- geometry helpers ---------------- */
const lathe=(pts,mat,seg=96,phi0=0,phiL=Math.PI*2)=>{const g=new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),seg,phi0,phiL);g.computeVertexNormals();return new T.Mesh(g,mat)};
const smooth=(pts,n=60)=>{const c=new T.SplineCurve(pts.map(p=>new T.Vector2(p[0],p[1])));return c.getPoints(n).map(v=>[Math.max(0,v.x),v.y])};
const cyl=(r1,r2,h,mat,seg=64)=>new T.Mesh(new T.CylinderGeometry(r1,r2,h,seg),mat);
const rbox=(w,h,d,r,mat)=>new T.Mesh(T.RoundedBoxGeometry?new T.RoundedBoxGeometry(w,h,d,4,r):new T.BoxGeometry(w,h,d),mat);
const ring=(n,r,y,make)=>{const g=new T.Group();for(let i=0;i<n;i++){const a=i/n*Math.PI*2,m=make(i);m.position.set(Math.cos(a)*r,y,Math.sin(a)*r);m.rotation.y=-a;g.add(m)}return g};
const tube=(pts,r,mat,seg=64)=>new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),seg,r,16),mat);
/* NACA 4-digit symmetric section, extruded along span (z) */
const airfoil=(chord,t=.12,n=40)=>{const s=new T.Shape(),up=[],lo=[];for(let i=0;i<=n;i++){const x=(1-Math.cos(i/n*Math.PI))/2,y=5*t*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4);up.push([x*chord,y*chord]);lo.push([x*chord,-y*chord])}
 s.moveTo(up[n][0],0);for(let i=n;i>=0;i--)s.lineTo(up[i][0],up[i][1]);for(let i=1;i<=n;i++)s.lineTo(lo[i][0],lo[i][1]);return s};
const wing=(chord,span,mat,taper=.6,t=.12)=>{const g=new T.ExtrudeGeometry(airfoil(1,t),{depth:span,bevelEnabled:false,steps:12});const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i)/span,k=1-(1-taper)*z;p.setX(i,(p.getX(i)-.25)*chord*k+.25*chord*(1-k)*.0);p.setY(i,p.getY(i)*chord*k)}g.computeVertexNormals();return new T.Mesh(g,mat)};

/* ---------------- shaders ---------------- */
const plumeMat=(c1,c2,diam=0)=>new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 uniforms:{t:{value:0},on:{value:1},c1:{value:new T.Color(c1)},c2:{value:new T.Color(c2)},diam:{value:diam}},
 vertexShader:'varying vec2 vU;varying vec3 vN;varying vec3 vV;void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
 fragmentShader:'uniform float t,on,diam;uniform vec3 c1,c2;varying vec2 vU;varying vec3 vN;varying vec3 vV;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float y=1.-vU.y;float rim=pow(abs(dot(vN,vV)),1.3);float tur=.75+.5*n(vec2(vU.x*12.,y*10.-t*14.));float dia=diam*pow(max(0.,sin(y*34.-t*.5)),6.)*(1.-y*1.2);vec3 col=mix(c1,c2,smoothstep(0.,.55,y));float a=rim*pow(1.-y,1.7)*tur*on*1.4;gl_FragColor=vec4(col*a+vec3(.85,.9,1.)*dia*rim*on*1.6,a);}'});
const plume=(r,len,c1='#fff1dc',c2='#ff5a1f',diam=0)=>{const g=new T.CylinderGeometry(r*.6,r*1.5,len,48,40,true);g.translate(0,-len/2,0);return new T.Mesh(g,plumeMat(c1,c2,diam))};
const sprite=(rgba,s)=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.2,rgba);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);const sp=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(cv),blending:T.AdditiveBlending,depthWrite:false,transparent:true}));sp.scale.set(s,s,1);return sp};
const NOISE='float hs(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p*=2.02;a*=.5;}return s;}';
const planetMat=(oc1,oc2,l1,l2,cloud=.85,landK=.53)=>new T.ShaderMaterial({uniforms:{t:{value:0},sun:{value:new T.Vector3(.7,.45,.55).normalize()},oc1:{value:new T.Color(oc1)},oc2:{value:new T.Color(oc2)},l1:{value:new T.Color(l1)},l2:{value:new T.Color(l2)}},
 vertexShader:'varying vec3 vP;varying vec3 vN;varying vec3 vW;void main(){vP=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
 fragmentShader:'uniform float t;uniform vec3 sun,oc1,oc2,l1,l2;varying vec3 vP;varying vec3 vN;varying vec3 vW;'+NOISE+'void main(){vec3 p=normalize(vP);float e=fbm(p*2.4+3.);float land=smoothstep('+landK.toFixed(2)+','+(landK+.03).toFixed(2)+',e);vec3 oc=mix(oc1,oc2,fbm(p*7.));vec3 ld=mix(l1,l2,fbm(p*11.));float ice=smoothstep(.78,.86,abs(p.y));vec3 c=mix(oc,ld,land);c=mix(c,vec3(.92),ice);float cl=smoothstep(.48,.78,fbm(p*4.5+vec3(t*.01,0,0)))*'+cloud.toFixed(2)+';c=mix(c,vec3(1.),cl);float dl=dot(vN,sun);float day=smoothstep(-.15,.25,dl);vec3 V=normalize(cameraPosition-vW);float spec=pow(max(dot(reflect(-sun,vN),V),0.),40.)*(1.-land)*(1.-cl)*.8;float fr=pow(1.-max(dot(vN,V),0.),2.5);vec3 night=vec3(1.,.75,.4)*smoothstep(.62,.7,fbm(p*30.))*land*(1.-day)*.35;c=c*(.03+max(dl,0.)*1.15)+spec+night+vec3(.35,.6,1.)*fr*(.25+.9*day);gl_FragColor=vec4(c,1.);}'});
const atmo=(r,col=[.35,.6,1.])=>new T.Mesh(new T.SphereGeometry(r,96,64),new T.ShaderMaterial({transparent:true,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false,
 vertexShader:'varying vec3 vN;varying vec3 vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
 fragmentShader:'varying vec3 vN;varying vec3 vW;void main(){vec3 V=normalize(cameraPosition-vW);float i=pow(max(0.,.74-dot(vN,V)),3.);gl_FragColor=vec4(vec3('+col.join(',')+')*i*2.2,i);}'}));
const stars=(n,R,size=1.3)=>{const g=new T.BufferGeometry(),p=new Float32Array(n*3),c=new Float32Array(n*3);let s=11;const r=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<n;i++){const u=r()*2-1,a=r()*6.283,q=Math.sqrt(1-u*u);p.set([R*q*Math.cos(a),R*u,R*q*Math.sin(a)],i*3);const b=.5+r()*.5;c.set([b,b,b*(.9+r()*.2)],i*3)}g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));return new T.Points(g,new T.PointsMaterial({size,sizeAttenuation:false,vertexColors:true}))};

/* ---------------- backdrops ---------------- */
const studio=(S,hue=0x4f7dff,floorY=-1.5)=>{
 S.background=new T.Color(0x06070a);S.fog=new T.Fog(0x06070a,9,26);
 const fl=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x030406,roughness:.85,metalness:0,envMapIntensity:.03}));fl.rotation.x=-Math.PI/2;fl.position.y=floorY;S.add(fl);
 const key=new T.SpotLight(0xffffff,1.5,40,.5,.7,1.4);key.position.set(4,9,6);key.target.position.set(0,0,0);S.add(key,key.target);
 const rim=new T.DirectionalLight(hue,1.6);rim.position.set(-6,3,-6);S.add(rim);
 const fill=new T.DirectionalLight(0xffe2c8,.35);fill.position.set(6,1,2);S.add(fill);
 S.add(new T.HemisphereLight(0x9fb6ff,0x050608,.25));
 const sh=sprite('rgba(0,0,0,.0)',1);/* placeholder for API parity */
 const glow=new T.Mesh(new T.CircleGeometry(6,48),new T.MeshBasicMaterial({color:hue,transparent:true,opacity:.035,blending:T.AdditiveBlending,depthWrite:false}));glow.rotation.x=-Math.PI/2;glow.position.y=floorY+.01;S.add(glow);
 return fl};
const space=(S,earth=true,ey=-62,er=60)=>{S.background=new T.Color(0x020306);S.add(stars(1800,400));
 const sun=new T.DirectionalLight(0xfff4e6,2.4);sun.position.set(8,5,6);S.add(sun);S.add(new T.HemisphereLight(0x6f8cff,0x020306,.35));
 let E=null;if(earth){E=new T.Mesh(new T.SphereGeometry(er,160,120),planetMat('#04122e','#0b2e63','#2f3d1c','#7a6a48'));E.position.set(0,ey,-10);S.add(E);const A=atmo(er*1.025);A.position.copy(E.position);S.add(A)}
 return E};
const skyDome=(S)=>{const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{t:{value:0}},
 vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 vP;void main(){float h=vP.y;vec3 top=vec3(.07,.22,.55),hor=vec3(.62,.75,.92),low=vec3(.8,.85,.95);vec3 c=mix(hor,top,smoothstep(0.,.6,h));c=mix(low,c,smoothstep(-.2,0.,h));float s=pow(max(dot(vP,normalize(vec3(.6,.25,-.7))),0.),300.)*6.+pow(max(dot(vP,normalize(vec3(.6,.25,-.7))),0.),8.)*.25;gl_FragColor=vec4(c+vec3(1.,.95,.85)*s,1.);}'});
 S.add(new T.Mesh(new T.SphereGeometry(300,48,32),m));
 const cm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0}},
  vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'uniform float t;varying vec3 vW;'+NOISE+'void main(){vec2 p=vW.xz*.045+vec2(0.,t*.05);float d=fbm(vec3(p,t*.01));float c=smoothstep(.42,.72,d);float shade=.72+.4*fbm(vec3(p*2.3,1.));vec3 col=mix(vec3(.55,.62,.75),vec3(1.),shade);float fade=smoothstep(140.,30.,length(vW.xz));gl_FragColor=vec4(col,c*fade);}'});
 const cl=new T.Mesh(new T.PlaneGeometry(400,400,1,1),cm);cl.rotation.x=-Math.PI/2;cl.position.y=-6;S.add(cl);
 const sun=new T.DirectionalLight(0xfff2e0,2.2);sun.position.set(6,4,-6);S.add(sun);const f=new T.DirectionalLight(0xbcd2ff,.9);f.position.set(-4,2,6);S.add(f);S.add(new T.HemisphereLight(0xcfe0ff,0x506070,.6));
 return [m,cm]};

/* ---------------- shared rocket-engine bell with regen tubes ---------------- */
const bell=(throat=.22,exit=.75,len=1.6,mat)=>{const pts=smooth([[exit,-len],[exit*.82,-len*.72],[throat*1.6,-len*.32],[throat,-.08],[throat*1.25,.05],[throat*2.1,.28],[throat*2.2,.9]],80);const g=new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),180);
 const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),r=Math.hypot(x,z),k=1+.012*Math.abs(Math.sin(a*45));p.setX(i,Math.cos(a)*r*k);p.setZ(i,Math.sin(a)*r*k)}g.computeVertexNormals();return new T.Mesh(g,mat)};
const bolts=(n,r,y,mat)=>ring(n,r,y,()=>{const b=cyl(.03,.03,.06,mat,8);return b});

/* ======================= SCENES ======================= */
const SC={};

SC.lre=(S,C)=>{studio(S,0x4f7dff,-4.2);C.position.set(4.6,-.1,8.6);C.lookAt(0,-.15,0);
 const g=new T.Group();S.add(g);
 const b=bell(.26,.82,1.9,M.copper());g.add(b);
 const chamber=lathe(smooth([[0,1.5],[.6,1.5],[.62,1.45],[.62,.95],[.6,.9]],20),M.copper(),128);g.add(chamber);
 const head=cyl(.72,.72,.22,M.metal(0xc5cad3,.22));head.position.y=1.62;g.add(head);
 g.add(bolts(16,.66,1.74,M.metal(0x8a9099,.3)));
 const dome=lathe(smooth([[0,2.15],[.3,2.08],[.5,1.92],[.58,1.75]],20),M.metal(0xc5cad3,.22),96);g.add(dome);
 const pintle=cyl(.07,.07,.6,M.metal(0xe6e9ee,.12),24);pintle.position.y=2.35;g.add(pintle);
 const man=new T.Mesh(new T.TorusGeometry(.66,.06,16,96),M.metal(0xb0b6bf,.25));man.rotation.x=Math.PI/2;man.position.y=-1.55;g.add(man);
 [[1,.6],[-1,-.4]].forEach(([s,z])=>{g.add(tube([[s*.5,1.9,z*.2],[s*1.0,2.2,z*.5],[s*1.4,2.7,z],[s*1.45,3.3,z]],.075,M.metal(0xd8dce2,.18)));const fl=new T.Mesh(new T.TorusGeometry(.11,.03,10,32),M.metal(0x8a9099,.3));fl.position.set(s*1.4,2.7,z);fl.rotation.x=Math.PI/2;g.add(fl)});
 g.add(tube([[.66,-1.55,0],[.95,-.6,.1],[.75,.6,.1],[.62,1.2,0]],.04,M.metal(0xb0b6bf,.25)));

 const p=plume(.8,7.5,'#fff6ea','#ff6a2b',1);p.position.y=-1.9;g.add(p);const core=plume(.45,3.2,'#ffffff','#a9c3ff',1);core.position.y=-1.9;g.add(core);
 const fl=sprite('rgba(255,140,70,.55)',5);fl.position.y=-2.4;g.add(fl);
 const L=new T.PointLight(0xff7a30,3,8,2);L.position.set(0,-2.4,.8);g.add(L);
 S.userData.a={inj:[pintle,[0,.3,0]],chamber:[g,[.62,1.2,0]],nozzle:[g,[.8,-1.6,0]],feed:[g,[1.4,2.7,.6]],plume:[g,[0,-3.6,0]]};
 return t=>{p.material.uniforms.t.value=t;core.material.uniforms.t.value=t*1.3;L.intensity=2.6+.6*Math.sin(t*37);fl.material.opacity=.8+.2*Math.sin(t*23);g.rotation.y=Math.sin(t*.25)*.35}};

SC.nozzle=(S,C)=>{studio(S,0x4f7dff,-2.2);C.position.set(.6,.9,7.4);C.lookAt(1.3,0,0);
 const g=new T.Group();g.rotation.z=-Math.PI/2;g.position.x=-2.2;S.add(g);
 const b=bell(.3,.9,1.9,M.metal(0xc3c8d0,.2));g.add(b);
 const ch=lathe(smooth([[0,1.5],[.64,1.5],[.66,1.4],[.66,.95],[.64,.9]],20),M.metal(0xc3c8d0,.2),128);g.add(ch);
 const fl=new T.Mesh(new T.TorusGeometry(.7,.05,16,96),M.metal(0x8a9099,.3));fl.rotation.x=Math.PI/2;fl.position.y=1.2;g.add(fl);g.add(bolts(14,.7,1.28,M.metal(0x8a9099,.3)));
 const p=plume(.88,7,'#eef3ff','#6f95ff',1);p.position.y=-1.9;g.add(p);
 const cfd=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:{value:0}},vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float t;varying vec2 vU;vec3 jet(float x){return clamp(vec3(1.5-abs(4.*x-3.),1.5-abs(4.*x-2.),1.5-abs(4.*x-1.)),0.,1.);}void main(){float x=vU.x,y=(vU.y-.5)*2.;float w=.22+.12*x+.05*sin(x*30.);float inside=smoothstep(w,w-.04,abs(y));float m=.55+.35*cos((x*7.)*6.283*.5)*(1.-x*.6)-abs(y)/w*.25;float sh=pow(max(0.,cos(x*7.*3.1416)),24.)*(1.-abs(y)/w)*.5;float v=clamp(m+sh,0.,1.);float edge=smoothstep(.0,.08,x)*smoothstep(1.,.75,x);gl_FragColor=vec4(jet(v),.62*inside*edge);}'});
 const pl=new T.Mesh(new T.PlaneGeometry(7.5,3.2),cfd);pl.position.set(2.15,0,-.02);S.add(pl);
 const di=[];for(let i=0;i<5;i++){const s=sprite('rgba(190,210,255,.9)',.9-i*.12);s.position.set(-.1+.75+i*1.02,0,.2);S.add(s);di.push(s)}
 S.userData.a={throat:[g,[0,-.08,.3]],exit:[g,[.9,-1.9,0]],diamond:[di[1],[0,0,0]],chamber:[g,[.66,1.2,0]]};
 return t=>{cfd.uniforms.t.value=t;p.material.uniforms.t.value=t;di.forEach((s,i)=>s.material.opacity=.55+.45*Math.sin(t*5+i*.8));g.rotation.x=Math.sin(t*.3)*.05}};

SC.hybrid=(S,C)=>{studio(S,0xff6a2b,-1.6);C.position.set(.4,2.1,7.6);C.lookAt(-.3,-.2,0);
 const g=new T.Group();g.rotation.z=Math.PI/2;g.position.x=.9;S.add(g);
 const caseM=M.metal(0xc3c8d0,.2),open=Math.PI*1.45;
 g.add(lathe([[.72,-2.1],[.72,2.1]],caseM,160,Math.PI*.55,open));
 g.add(lathe([[.66,-2.0],[.66,2.0]],M.dark(0x2a2d33,.5),160,Math.PI*.55,open));
 const grainM=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{t:{value:0}},vertexShader:'varying vec3 vP;varying vec3 vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float t;varying vec3 vP;'+NOISE+'void main(){float r=length(vP.xz);float hot=smoothstep(.55,.24,r);float n=fbm(vP*9.+vec3(0,t*.3,0));vec3 base=mix(vec3(.05,.045,.04),vec3(.12,.1,.09),n);vec3 ember=mix(vec3(1.,.35,.08),vec3(1.,.85,.5),hot*hot);gl_FragColor=vec4(base+ember*hot*(1.3+.4*n),1.);}'});
 const grain=new T.Mesh(new T.RingGeometry(.24,.65,96,1),grainM);grain.rotation.x=-Math.PI/2;
 const gr=lathe([[.65,-1.9],[.24,-1.9],[.24,1.9],[.65,1.9]],grainM,160,Math.PI*.55,open);g.add(gr);
 const capA=new T.Mesh(new T.RingGeometry(.24,.66,96,1,Math.PI*.55,open),grainM);capA.rotation.x=Math.PI/2;capA.position.y=1.9;g.add(capA);
 const capB=capA.clone();capB.position.y=-1.9;g.add(capB);
 const port=cyl(.235,.235,3.8,new T.MeshBasicMaterial({color:0xffa060,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false}),48);g.add(port);
 const fwd=lathe(smooth([[0,2.65],[.35,2.55],[.62,2.3],[.74,2.1]],24),M.metal(0xd5d9df,.18),128);g.add(fwd);g.add(bolts(18,.7,2.12,M.metal(0x7b818a,.3)));
 const inj=cyl(.12,.12,.7,M.metal(0xe6e9ee,.12),24);inj.position.y=2.9;g.add(inj);
 const nz=lathe(smooth([[.74,-2.1],[.5,-2.32],[.24,-2.55],[.3,-2.75],[.62,-3.35],[.66,-3.38]],60),new T.MeshStandardMaterial({color:0x222428,roughness:.55,metalness:.3}),128);g.add(nz);
 g.add(bolts(18,.7,-2.12,M.metal(0x7b818a,.3)));
 const p=plume(.64,6,'#fff3df','#ff6a2b');p.position.y=-3.38;g.add(p);
 const L=new T.PointLight(0xff7a30,2.5,7,2);L.position.set(0,0,.2);g.add(L);
 S.userData.a={inj:[inj,[0,.3,0]],grain:[g,[0,.4,.55]],nozzle:[g,[.62,-3.3,0]],plume:[g,[0,-5,0]]};
 return t=>{grainM.uniforms.t.value=t;p.material.uniforms.t.value=t;port.material.opacity=.45+.15*Math.sin(t*19);L.intensity=2.2+.5*Math.sin(t*29);S.rotation.y=Math.sin(t*.22)*.18}};

SC.thermo=(S,C)=>{studio(S,0x4f7dff,-1.4);C.position.set(.4,1.1,6.2);C.lookAt(0,.2,0);
 const ir=new T.ShaderMaterial({uniforms:{t:{value:0}},vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float t;varying vec2 vU;vec3 iron(float x){x=clamp(x,0.,1.);return vec3(smoothstep(.1,.5,x),smoothstep(.4,.85,x),smoothstep(.8,1.,x)+.6*smoothstep(0.,.2,x)*(1.-smoothstep(.25,.5,x)));}void main(){float c=mod(t,5.);float base=c<.12?c/.12:exp(-(c-.12)*.9);float d=0.;for(int i=0;i<3;i++){for(int j=0;j<3;j++){vec2 q=vec2(.22+.28*float(i),.25+.25*float(j));float depth=.25+.25*float(j);d+=depth*smoothstep(.075,.03,length(vU-q));}}float late=smoothstep(.1,.6,c)*exp(-(c-.4)*.6);float v=base*.8+d*late*.55;float scan=.015*sin(vU.y*400.);gl_FragColor=vec4(iron(v)+scan,1.);}'});
 const plate=rbox(3.6,2.4,.14,.04,M.metal(0x8d939c,.35));plate.position.y=.4;S.add(plate);
 const face=new T.Mesh(new T.PlaneGeometry(3.45,2.25),ir);face.position.set(0,.4,.075);S.add(face);
 const stand=cyl(.06,.06,1.6,M.dark(0x2b2f37,.4),16);stand.position.set(0,-.6,-.2);S.add(stand);const foot=cyl(.6,.6,.06,M.dark(0x2b2f37,.4));foot.position.set(0,-1.37,-.2);S.add(foot);
 const lamps=[];[-1,1].forEach(s=>{const hood=rbox(.7,1.3,.5,.06,M.dark(0x1b1e24,.35));hood.position.set(s*2.45,.5,1.2);hood.rotation.y=s*.6;S.add(hood);const pane=new T.Mesh(new T.PlaneGeometry(.55,1.1),M.glow(0xeaf0ff,0));pane.position.set(s*2.3,.5,1.42);pane.rotation.y=s*.6;S.add(pane);const L=new T.PointLight(0xdfe8ff,0,10,2);L.position.set(s*2.1,.5,1.6);S.add(L);lamps.push([pane,L])});
 const cam=new T.Group();const body=rbox(.9,.6,.8,.08,M.dark(0x23262d,.35));cam.add(body);const lens=cyl(.22,.26,.5,M.dark(0x0c0d10,.25),48);lens.rotation.x=Math.PI/2;lens.position.z=.6;cam.add(lens);const gl=new T.Mesh(new T.CircleGeometry(.19,48),M.glass(0x203060));gl.position.z=.86;cam.add(gl);cam.position.set(0,-.95,2.3);cam.rotation.y=Math.PI;cam.scale.setScalar(.8);S.add(cam);
 S.userData.a={lamp:[lamps[0][0],[0,0,0]],cam:[cam,[0,.3,0]],plate:[face,[.4,.3,0]],spot:[face,[-.75,-.55,0]]};
 return t=>{ir.uniforms.t.value=t;const c=t%5,f=c<.12?1-c/.12:0;lamps.forEach(([p,L])=>{p.material.emissiveIntensity=f*6;L.intensity=f*14});S.rotation.y=Math.sin(t*.2)*.15}};

SC.orbit=(S,C)=>{space(S,false);C.position.set(0,3.2,11);C.lookAt(0,-.3,0);
 const E=new T.Mesh(new T.SphereGeometry(3.4,160,120),planetMat('#04122e','#0b2e63','#2f3d1c','#7a6a48'));S.add(E);const A=atmo(3.52);S.add(A);
 const pts=[],N=360;for(let i=0;i<=N;i++){const a=i/N*6.283;const r=4.35+.25*Math.cos(a);pts.push(new T.Vector3(Math.cos(a)*r,Math.sin(a)*.6,Math.sin(a)*r))}
 const tg=new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),400,.012,8,true);S.add(new T.Mesh(tg,new T.MeshBasicMaterial({color:0x8fb0ff,transparent:true,opacity:.75})));
 const sat=new T.Group();const st=cyl(.09,.09,.5,M.paint(),24);st.rotation.z=Math.PI/2;sat.add(st);const en=cyl(.05,.09,.12,M.metal(),24);en.rotation.z=Math.PI/2;en.position.x=-.3;sat.add(en);const gl=sprite('rgba(143,176,255,.9)',.7);gl.position.x=-.4;sat.add(gl);S.add(sat);
 const peri=sprite('rgba(255,140,70,.9)',.45),apo=sprite('rgba(143,176,255,.9)',.45);peri.position.copy(pts[180]);apo.position.copy(pts[0]);S.add(peri,apo);
 S.userData.a={peri:[peri,[0,0,0]],apo:[apo,[0,0,0]],sat:[sat,[0,0,0]],earth:[E,[0,3.4,0]]};
 return t=>{E.material.uniforms.t.value=t;E.rotation.y=t*.05;const k=(t*.08)%1,i=Math.floor(k*N);sat.position.copy(pts[i]);sat.lookAt(pts[(i+1)%N]);sat.rotateY(Math.PI/2)}};

SC.reentry=(S,C)=>{space(S,true,-58,52);C.position.set(3.6,1.4,5.6);C.lookAt(-.3,-.1,0);
 const g=new T.Group();g.rotation.z=.95;g.rotation.y=.2;S.add(g);
 const body=lathe(smooth([[0,1.55],[.32,1.5],[.55,1.1],[1.12,-.15],[1.2,-.28]],40),M.dark(0x2c2f36,.42),128);g.add(body);
 for(let i=0;i<10;i++){const s=lathe([[.55+.06*i,1.1-.12*i],[.56+.06*i,1.09-.12*i]],M.dark(0x3a3e46,.5),96);g.add(s)}
 const hsM=new T.ShaderMaterial({uniforms:{t:{value:0}},vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float t;varying vec3 vP;'+NOISE+'void main(){float r=length(vP.xz)/1.2;float n=fbm(vP*6.+vec3(0,t*.6,0));vec3 c=mix(vec3(1.,.95,.8),vec3(1.,.35,.05),r*r)*(1.6+.5*n)*(1.-r*.4);gl_FragColor=vec4(c,1.);}'});
 const hs=lathe(smooth([[1.2,-.3],[.9,-.42],[.5,-.5],[0,-.53]],30),hsM,128);g.add(hs);
 const sheath=new T.Mesh(new T.SphereGeometry(1.9,96,48,0,6.283,0,1.25),plumeMat('#fff3e0','#ff5018'));sheath.rotation.x=Math.PI;sheath.position.y=.35;g.add(sheath);
 const wake=plume(1.35,9,'#ffc890','#ff3c10');wake.rotation.x=Math.PI;wake.position.y=1.3;g.add(wake);
 const L=new T.PointLight(0xff6a2b,4,10,2);L.position.set(-.6,-1.4,0);S.add(L);
 S.userData.a={shield:[g,[.7,-.45,0]],body:[g,[.5,.9,0]],wake:[g,[0,3.2,0]]};
 return t=>{hsM.uniforms.t.value=t;sheath.material.uniforms.t.value=t;wake.material.uniforms.t.value=t;g.position.y=Math.sin(t*1.7)*.03;L.intensity=3.6+.6*Math.sin(t*31)}};

SC.planet=(S,C)=>{space(S,false);C.position.set(0,.6,9);C.lookAt(-.6,0,0);
 const m=planetMat('#062a33','#0e5560','#4a2a1a','#a8744a',.7,.5);const P=new T.Mesh(new T.SphereGeometry(2.6,160,120),m);P.position.x=-.6;S.add(P);const A=atmo(2.7,[.45,.85,.9]);A.position.copy(P.position);S.add(A);
 const star=sprite('rgba(255,190,120,.95)',7);star.position.set(7,3.5,-14);S.add(star);
 const moon=new T.Mesh(new T.SphereGeometry(.2,64,48),new T.MeshStandardMaterial({color:0x5c5852,roughness:.95,envMapIntensity:.05}));S.add(moon);
 const rg=new T.RingGeometry(3.3,4.6,160,1);const rp=rg.attributes.position,uv=rg.attributes.uv;for(let i=0;i<rp.count;i++){const r=Math.hypot(rp.getX(i),rp.getY(i));uv.setXY(i,(r-3.3)/1.3,0)}
 const rm=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vU;float h(float x){return fract(sin(x*91.3)*437.5);}void main(){float x=vU.x;float b=.5+.5*sin(x*80.)*h(floor(x*30.));float a=b*smoothstep(0.,.08,x)*smoothstep(1.,.85,x)*.55;gl_FragColor=vec4(vec3(.85,.78,.68)*a,a);}'});
 const R=new T.Mesh(rg,rm);R.rotation.x=-1.25;R.rotation.y=.25;R.position.x=-.6;S.add(R);
 S.userData.a={atm:[P,[0,2.62,0]],star:[star,[0,0,0]],moon:[moon,[0,0,0]],ring:[R,[4.3,0,0]]};
 return t=>{m.uniforms.t.value=t*3;P.rotation.y=t*.12;moon.position.set(-.6+Math.cos(t*.35)*4.2,.9+Math.sin(t*.35)*.5,-Math.abs(Math.sin(t*.35))*4.2-.5)}};

const prop=(r,mat,blades=3)=>{const g=new T.Group();for(let k=0;k<blades;k++){const b=wing(.12,r,mat,.45,.1);b.rotation.y=Math.PI/2;b.rotation.x=.35;const h=new T.Group();h.rotation.z=k/blades*6.283;b.position.set(-.03,0,0);h.add(b);g.add(h)}g.add(lathe(smooth([[0,.12],[.05,.08],[.06,0],[.05,-.04]],10),M.metal(0xdfe3ea,.2),32).rotateX(Math.PI/2));return g};
SC.tilt=(S,C)=>{const [sky,cl]=skyDome(S);C.position.set(5.2,1.6,5.8);C.lookAt(0,-.1,0);
 const white=M.paint(0xeef0f4,.32),dark=M.carbon();const g=new T.Group();S.add(g);
 const fus=lathe(smooth([[0,-2.1],[.1,-2.0],[.26,-1.4],[.34,-.4],[.33,.6],[.24,1.4],[.12,1.95],[0,2.05]],40),white,96);fus.rotation.x=Math.PI/2;g.add(fus);
 const can=new T.Mesh(new T.SphereGeometry(.28,48,24,0,6.283,0,1.4),M.glass());can.scale.set(1,.8,1.9);can.position.set(0,.22,1.05);g.add(can);
 const tail=wing(.55,1.1,white,.6);tail.position.set(-.05,.05,-1.75);tail.rotation.set(0,-Math.PI/2,0);g.add(tail);const tail2=tail.clone();tail2.rotation.y=Math.PI/2;tail2.position.x=.05;tail2.position.z=-1.2;g.add(tail2);
 const vt=wing(.55,.75,white,.55);vt.rotation.set(-Math.PI/2,0,Math.PI/2);vt.rotation.order='YXZ';vt.position.set(0,.1,-1.75);g.add(vt);
 const piv=new T.Group();piv.position.set(0,.22,.25);g.add(piv);
 const props=[];[-1,1].forEach(s=>{const w=wing(.75,2.6,white,.75);w.rotation.y=s>0?-Math.PI/2:Math.PI/2;w.position.set(s*.05,0,s>0?.25:-.5);if(s<0){w.rotation.y=Math.PI/2;w.position.set(-.05,0,-.5+.75)}piv.add(w);
  [1.1,2.3].forEach(x=>{const nac=lathe(smooth([[0,-.55],[.09,-.45],[.11,0],[.1,.35],[.06,.5],[0,.52]],20),white,48);nac.rotation.x=Math.PI/2;nac.position.set(s*x,.02,.55);piv.add(nac);const p=prop(.5,dark);p.position.set(s*x,.02,1.08);piv.add(p);props.push(p);
   const disc=new T.Mesh(new T.CircleGeometry(.52,48),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.06,depthWrite:false}));disc.position.set(s*x,.02,1.09);piv.add(disc)})});
 S.userData.a={rotor:[props[3],[0,0,0]],wing:[piv,[1.7,0,.3]],fus:[g,[0,.35,1.05]]};
 return t=>{sky.uniforms.t.value=t;cl.uniforms.t.value=t;const k=Math.min(1,Math.max(0,(1-Math.cos(t*.35))/2*1.3-.15));piv.rotation.x=-k*1.45;props.forEach((p,i)=>p.rotation.z=t*(i%2?-38:38));g.position.y=Math.sin(t*.9)*.08;g.rotation.z=Math.sin(t*.5)*.05;g.rotation.y=-.25+Math.sin(t*.2)*.15}};

SC.spear=(S,C)=>{const [sky,cl]=skyDome(S);C.position.set(-3.8,1.3,4.6);C.lookAt(.1,-.15,0);
 const grey=M.paint(0xc9ced6,.3),dark=M.carbon();const g=new T.Group();S.add(g);
 const fus=lathe(smooth([[0,-1.9],[.12,-1.75],[.24,-.9],[.26,.2],[.2,1.2],[.1,1.85],[0,2.0]],40),grey,96);fus.rotation.x=Math.PI/2;g.add(fus);
 const sh=new T.Shape();sh.moveTo(0,1.4);sh.bezierCurveTo(.4,.9,1.4,-.2,2.3,-.75);sh.lineTo(2.25,-.95);sh.lineTo(.55,-.7);sh.lineTo(.3,-1.1);sh.lineTo(-.3,-1.1);sh.lineTo(-.55,-.7);sh.lineTo(-2.25,-.95);sh.lineTo(-2.3,-.75);sh.bezierCurveTo(-1.4,-.2,-.4,.9,0,1.4);
 const wg=new T.ExtrudeGeometry(sh,{depth:.05,bevelEnabled:true,bevelSize:.035,bevelThickness:.03,bevelSegments:4,curveSegments:32});const w=new T.Mesh(wg,grey);w.rotation.x=-Math.PI/2;w.position.y=-.02;g.add(w);
 [-1,1].forEach(s=>{const f=wing(.5,.55,grey,.5,.08);f.rotation.set(-Math.PI/2,0,Math.PI/2+s*.35);f.rotation.order='YXZ';f.position.set(s*.42,.05,-.75);g.add(f)});
 const intake=cyl(.13,.16,.5,dark,32);intake.rotation.x=Math.PI/2;intake.position.set(0,.24,-.2);g.add(intake);
 const p=prop(.36,dark,2);p.position.z=-1.98;p.rotation.y=Math.PI;g.add(p);
 const pd=new T.Mesh(new T.CircleGeometry(.38,40),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.07,depthWrite:false}));pd.position.z=-1.99;g.add(pd);
 const nav=[sprite('rgba(255,60,60,.9)',.25),sprite('rgba(60,255,120,.9)',.25)];nav[0].position.set(-2.28,0,-.85);nav[1].position.set(2.28,0,-.85);g.add(...nav);
 const streaks=[];for(let i=0;i<26;i++){const s=new T.Mesh(new T.PlaneGeometry(.012,1.6),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.25,depthWrite:false}));s.rotation.x=Math.PI/2;s.position.set((Math.random()-.5)*7,(Math.random()-.5)*3,Math.random()*20-10);S.add(s);streaks.push(s)}
 S.userData.a={wing:[g,[1.7,0,-.6]],prop:[p,[0,0,0]],fin:[g,[.45,.35,-.75]],nose:[g,[0,0,1.9]]};
 return t=>{sky.uniforms.t.value=t;cl.uniforms.t.value=t*3;p.rotation.z=t*45;g.rotation.z=Math.sin(t*.7)*.28;g.rotation.x=Math.sin(t*.5)*.05;g.position.y=Math.sin(t*1.1)*.12;const bl=(Math.sin(t*6)>.6)?1:.2;nav.forEach(n=>n.material.opacity=bl);streaks.forEach(s=>{s.position.z-=.35;if(s.position.z<-10)s.position.z+=20})}};

SC.metro=(S,C)=>{S.background=new T.Color(0x05060a);S.fog=new T.Fog(0x05060a,8,34);C.position.set(5.4,1.5,5.2);C.lookAt(-.6,.2,0);
 S.add(new T.HemisphereLight(0x8fb0ff,0x050608,.35));const k=new T.DirectionalLight(0xffffff,1.1);k.position.set(4,8,6);S.add(k);const r=new T.DirectionalLight(0x4f7dff,1.2);r.position.set(-6,2,-4);S.add(r);
 const gnd=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x0a0b0f,roughness:.35,metalness:.6}));gnd.rotation.x=-Math.PI/2;gnd.position.y=-.95;S.add(gnd);
 const rail=M.metal(0xc8cdd5,.2);[-.42,.42].forEach(z=>{const r1=new T.Mesh(new T.BoxGeometry(60,.08,.07),rail);r1.position.set(0,-.86,z);S.add(r1)});
 const sl=[];for(let i=0;i<60;i++){const s=new T.Mesh(new T.BoxGeometry(.22,.06,1.3),M.dark(0x26282d,.8));s.position.set(-30+i,-.92,0);S.add(s);sl.push(s)}
 const train=new T.Group();S.add(train);const body=M.paint(0xe7eaef,.28),stripe=new T.MeshStandardMaterial({color:0x2c5cff,roughness:.3,metalness:.2}),glassM=new T.MeshPhysicalMaterial({color:0x0b1222,roughness:.05,metalness:.3,clearcoat:1,emissive:0x2a3550,emissiveIntensity:.6});
 for(let c=0;c<3;c++){const x=-c*4.25;const car=rbox(4.1,1.35,1.1,.16,body);car.position.set(x,0,0);train.add(car);const st=rbox(4.11,.12,1.115,.05,stripe);st.position.set(x,-.25,0);train.add(st);const win=rbox(3.5,.42,1.12,.08,glassM);win.position.set(x,.2,0);train.add(win);
  [-1.3,1.3].forEach(dx=>{const bog=new T.Mesh(new T.BoxGeometry(1,.25,.9),M.dark(0x1b1d22,.5));bog.position.set(x+dx,-.72,0);train.add(bog)})}
 const nose=lathe(smooth([[0,0],[.55,.05],[.62,.4],[.5,.85],[0,.95]],20),body,48);nose.rotation.z=-Math.PI/2;nose.scale.set(1,.55,1);nose.position.set(2.05,-.45+.47,0);
 const head=[sprite('rgba(255,250,235,.95)',.5),sprite('rgba(255,250,235,.95)',.5)];head[0].position.set(2.1,-.3,.35);head[1].position.set(2.1,-.3,-.35);train.add(...head);
 const pan=tube([[-1.2,.68,0],[-.6,1.25,0],[-.2,1.55,0]],.025,M.dark(0x30333a,.4));train.add(pan);
 const wire=new T.Mesh(new T.BoxGeometry(60,.018,.018),M.metal(0xc8a060,.3));wire.position.y=1.58;S.add(wire);
 const poles=[];for(let i=0;i<8;i++){const p=new T.Group();const v=cyl(.06,.06,3,M.dark(0x2b2e35,.4),12);v.position.set(0,.5,-1.4);const a=new T.Mesh(new T.BoxGeometry(.05,.05,1.5),M.dark(0x2b2e35,.4));a.position.set(0,1.75,-.7);p.add(v,a);p.position.x=-28+i*8;S.add(p);poles.push(p)}
 const pulses=[];for(let i=0;i<5;i++){const p=sprite('rgba(143,176,255,.95)',.45);p.position.y=1.58;S.add(p);pulses.push(p)}
 const arc=sprite('rgba(180,200,255,.9)',.4);arc.position.set(-.2,1.56,0);train.add(arc);
 S.userData.a={train:[train,[0,.7,.55]],pan:[train,[-.2,1.55,0]],wire:[wire,[-9,0,0]],bogie:[train,[1.3,-.75,.45]]};
 return t=>{const v=6,d=t*v;sl.forEach((s,i)=>s.position.x=((-30+i-d)%60+60)%60-30);poles.forEach((p,i)=>p.position.x=((-28+i*8-d)%64+64)%64-32);pulses.forEach((p,i)=>p.position.x=((t*9+i*7)%40)-30);train.position.y=Math.sin(t*11)*.008;arc.material.opacity=Math.random()>.85?1:.4}};

SC.rc=(S,C)=>{studio(S,0x4f7dff,-.62);C.position.set(3.6,1.6,4.2);C.lookAt(0,-.05,0);
 const car=new T.Group();S.add(car);
 const chassis=rbox(2.2,.22,1.05,.06,M.dark(0x22252b,.45));chassis.position.y=-.05;car.add(chassis);
 const shell=rbox(2.0,.55,1.12,.22,new T.MeshPhysicalMaterial({color:0x2c5cff,roughness:.35,metalness:0,clearcoat:.8,transparent:true,opacity:.92}));shell.position.y=.3;car.add(shell);
 const foam=rbox(1.2,.25,.8,.08,new T.MeshStandardMaterial({color:0xe8e2d0,roughness:.9}));foam.position.y=.62;car.add(foam);
 const box=rbox(.6,.18,.5,.04,M.dark(0x0c0d10,.3));box.position.set(-.4,.68,0);car.add(box);
 const kap=rbox(.62,.02,.52,.01,new T.MeshStandardMaterial({color:0xd08a20,roughness:.3,metalness:.2,transparent:true,opacity:.8}));kap.position.set(-.4,.78,0);car.add(kap);
 const tireM=new T.MeshStandardMaterial({color:0x111214,roughness:.85}),rim=M.metal(0xc0c5cd,.25);const wheels=[];
 [[-.75,.62],[.75,.62],[-.75,-.62],[.75,-.62]].forEach(([x,z])=>{const w=new T.Group();const tire=new T.Mesh(new T.TorusGeometry(.3,.14,20,48),tireM);w.add(tire);w.add(ring(22,.43,0,()=>new T.Mesh(new T.BoxGeometry(.08,.06,.22),tireM)).rotateX(Math.PI/2));const h=cyl(.2,.2,.2,rim,32);h.rotation.x=Math.PI/2;w.add(h);w.position.set(x,-.15,z);car.add(w);wheels.push(w)});
 const drops=[];for(let i=0;i<40;i++){const d=sprite('rgba(143,176,255,.8)',.08+Math.random()*.08);d.userData.v=new T.Vector3();S.add(d);drops.push(d)}
 S.userData.a={shell:[shell,[.6,.25,.5]],wheel:[wheels[1],[0,0,0]],box:[box,[0,.1,0]],tape:[kap,[0,0,0]]};
 return t=>{const b=Math.abs(Math.sin(t*2.4));car.position.y=b*.18;car.rotation.z=Math.sin(t*1.2)*.05;car.rotation.y=Math.sin(t*.3)*.3;wheels.forEach(w=>w.rotation.z=-t*8);
  drops.forEach((d,i)=>{if(d.position.y<-.6||d.userData.v.lengthSq()===0){d.position.set((i%2?-.75:.75),-.5,(i%4<2?.62:-.62));d.userData.v.set((Math.random()-.7)*.08,.05+Math.random()*.08,(Math.random()-.5)*.08)}d.position.add(d.userData.v);d.userData.v.y-=.006})}};

SC.stirling=(S,C)=>{studio(S,0xffa040,-1.35);C.position.set(2.8,1.2,5);C.lookAt(-.1,.25,0);
 const br=M.brass(),st=M.metal(0xd0d4da,.18);
 const base=rbox(4.2,.22,1.8,.06,M.wood());base.position.y=-1.24;S.add(base);
 const fw=new T.Group();fw.position.set(.7,.75,-.35);S.add(fw);
 fw.add(lathe([[1.0,-.09],[1.15,-.09],[1.15,.09],[1.0,.09],[1.0,-.09]],br,128).rotateX(Math.PI/2));
 for(let i=0;i<6;i++){const s=cyl(.035,.035,2,br,12);s.rotation.z=i/6*Math.PI;fw.add(s)}const hub=cyl(.14,.14,.24,st,32);hub.rotation.x=Math.PI/2;fw.add(hub);
 const post=rbox(.12,2,.12,.02,br);post.position.set(.7,-.25,-.55);S.add(post);
 const cylG=cyl(.38,.38,1.4,new T.MeshPhysicalMaterial({color:0xffffff,roughness:.05,metalness:0,transparent:true,opacity:.22,clearcoat:1}),64);cylG.position.set(-1.0,-.25,0);S.add(cylG);
 const cap=cyl(.42,.42,.12,br,64);cap.position.set(-1.0,.5,0);S.add(cap);const capB=cap.clone();capB.position.y=-.98;S.add(capB);
 const disp=cyl(.33,.33,.55,st,48);disp.position.set(-1,-.2,0);S.add(disp);
 const rod=cyl(.03,.03,1,st,12);S.add(rod);
 const burner=lathe(smooth([[0,-1.13],[.3,-1.13],[.33,-1.0],[.2,-.95],[.05,-.9]],20),M.glass(0x406080),48);burner.position.x=-1;S.add(burner);
 const flame=plume(.08,.5,'#d8e6ff','#ff9a40');flame.rotation.x=Math.PI;flame.position.set(-1,-.9,0);S.add(flame);
 const L=new T.PointLight(0xff9a40,1.6,5,2);L.position.set(-1,-.7,.4);S.add(L);
 S.userData.a={burner:[flame,[0,0,0]],disp:[cylG,[.38,.3,0]],fw:[fw,[0,1.1,0]]};
 return t=>{const a=t*2.4;fw.rotation.z=-a;disp.position.y=-.25+Math.sin(a)*.28;const cx=.7+Math.cos(-a)*.5,cy=.75+Math.sin(-a)*.5;rod.position.set((-1+cx)/2,(disp.position.y+.27+cy)/2,0);rod.lookAt(cx,cy,0);rod.rotateX(Math.PI/2);rod.scale.y=Math.hypot(cx+1,cy-disp.position.y-.27);
  flame.material.uniforms.t.value=t;L.intensity=1.4+.3*Math.sin(t*21);S.rotation.y=Math.sin(t*.2)*.15}};

SC.cnc=(S,C)=>{studio(S,0x4f7dff,-1.2);C.position.set(2.6,1.5,4.2);C.lookAt(0,-.2,0);
 const al=M.metal(0xd3d7de,.28);
 const vise=rbox(3.4,.4,1.9,.04,M.dark(0x2b3a52,.35));vise.position.y=-1.0;S.add(vise);
 const blk=rbox(2.6,.7,1.5,.02,al);blk.position.y=-.45;S.add(blk);
 const pocket=new T.Group();S.add(pocket);
 const sp=new T.Group();S.add(sp);const head=rbox(.9,1.4,.9,.08,M.dark(0x262a31,.35));head.position.y=1.55;sp.add(head);
 const nose=lathe(smooth([[0,.4],[.28,.4],[.3,.75],[.33,.85]],12),M.metal(0xa9b0ba,.2),48);nose.position.y=.05;sp.add(nose);
 const holder=lathe([[.0,.05],[.16,.05],[.18,.3],[.25,.38],[.25,.42],[0,.42]],M.metal(0xc8cdd5,.15),48);sp.add(holder);
 const tool=new T.Group();const shank=cyl(.07,.07,.45,M.metal(0xe5e8ee,.12),24);shank.position.y=-.15;tool.add(shank);for(let k=0;k<4;k++){const f=new T.Mesh(new T.TorusGeometry(.065,.018,8,24,Math.PI*1.4),M.metal(0xf0f2f6,.1));f.position.y=-.3-k*.045;f.rotation.x=Math.PI/2;f.rotation.z=k;tool.add(f)}sp.add(tool);
 const coolant=plume(.05,.6,'#cfe3ff','#8fb0ff');coolant.rotation.z=.7;coolant.position.set(.35,.05,0);sp.add(coolant);
 const N=90,g=new T.BufferGeometry(),p=new Float32Array(N*3),v=[];for(let i=0;i<N;i++){v.push(new T.Vector3());p[i*3+1]=-9}g.setAttribute('position',new T.BufferAttribute(p,3));
 const chips=new T.Points(g,new T.PointsMaterial({color:0xe8ecf2,size:.035}));S.add(chips);
 const path=[];for(let i=0;i<=120;i++){const a=i/120*6.283;path.push([Math.cos(a)*.75*(1+.25*Math.cos(2*a)),Math.sin(a)*.42])}
 const trail=[];
 S.userData.a={tool:[tool,[0,-.4,0]],stock:[blk,[1.3,.35,.75]],spindle:[head,[.45,0,0]]};
 return t=>{const k=(t*.06)%1,i=Math.floor(k*120),q=path[i];sp.position.set(q[0],0,q[1]);tool.rotation.y=t*60;coolant.material.uniforms.t.value=t;
  if(trail.length<120&&(trail.length===0||trail[trail.length-1]!==i)){const d=cyl(.1,.1,.06,M.dark(0x0c0e12,.6),16);d.position.set(q[0],-.09,q[1]);pocket.add(d);trail.push(i)}if(k<.01&&trail.length>100){pocket.clear();trail.length=0}
  for(let j=0;j<N;j++){if(p[j*3+1]<-1.2||Math.random()<.03){p.set([sp.position.x,-.08,sp.position.z],j*3);v[j].set((Math.random()-.5)*.06,.02+Math.random()*.05,(Math.random()-.5)*.06)}p[j*3]+=v[j].x;p[j*3+1]+=v[j].y;p[j*3+2]+=v[j].z;v[j].y-=.005}g.attributes.position.needsUpdate=true}};

/* ======================= renderer ======================= */
let R=null,comp=null,rp=null,bloom=null,env=null,failed=false;
const init=()=>{if(R||failed)return R;try{R=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})}catch(e){failed=true;return null}
 R.setPixelRatio(1);R.setSize(W0,H0,false);R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.physicallyCorrectLights=false;
 if(T.RoomEnvironment){const pm=new T.PMREMGenerator(R);env=pm.fromScene(new T.RoomEnvironment(),.04).texture}
 if(false&&T.EffectComposer&&T.UnrealBloomPass){comp=new T.EffectComposer(R);rp=new T.RenderPass(new T.Scene(),new T.PerspectiveCamera());comp.addPass(rp);bloom=new T.UnrealBloomPass(new T.Vector2(W0,H0),.85,.55,.78);comp.addPass(bloom);comp.setSize(W0,H0)}
 return R};
const make=kind=>{if(!SC[kind]||!init())return null;const S=new T.Scene(),C=new T.PerspectiveCamera(35,W0/H0,.1,1000);if(env)S.environment=env;const up=SC[kind](S,C);C.updateProjectionMatrix();S.traverse(o=>{const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];ms.forEach(m=>{if('envMapIntensity' in m&&m.envMapIntensity===1)m.envMapIntensity=m.metalness>.5?.55:.3})});return {S,C,up}};
const draw=(o,t,ctx,cw,ch)=>{if(!R)return null;o.up(t);if(comp){rp.scene=o.S;rp.camera=o.C;comp.render()}else R.render(o.S,o.C);
 const sa=W0/H0,da=cw/ch;let sw=W0,sh=H0,sx=0,sy=0;if(da>sa){sh=W0/da;sy=(H0-sh)/2}else{sw=H0*da;sx=(W0-sw)/2}ctx.drawImage(R.domElement,sx,sy,sw,sh,0,0,cw,ch);
 const pts={},an=o.S.userData.a||{},v=new T.Vector3();o.S.updateMatrixWorld();for(const k in an){const [ob,off]=an[k];v.set(off[0],off[1],off[2]);ob.localToWorld(v);v.project(o.C);const px=(v.x*.5+.5)*W0,py=(-v.y*.5+.5)*H0;pts[k]=[(px-sx)/sw*cw,(py-sy)/sh*ch,v.z<1]}return pts};
window.KEZCOVERS={make,draw,kinds:Object.keys(SC)};
})();
