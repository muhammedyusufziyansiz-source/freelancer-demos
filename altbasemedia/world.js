// AltBaseMedia: hero logosu + kişiye özel 3D stüdyo
import * as T from 'three';
const S=window.S,B=window.B,Q=s=>document.querySelector(s),cv=Q('#gl'),pin=Q('#pin');
const cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,k)=>a+(b-a)*k,io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,P=Math.PI;
const quiet=matchMedia('(prefers-reduced-motion:reduce)').matches;
const re=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true,stencil:true,powerPreference:'high-performance'});
re.toneMapping=T.NoToneMapping;re.setClearColor(0,0);re.autoClear=false;re.shadowMap.enabled=true;re.shadowMap.type=T.PCFSoftShadowMap;re.shadowMap.autoUpdate=false;const AN=Math.min(8,re.capabilities.getMaxAnisotropy());

/* ---------- ortam ışıkları ---------- */
const env=(bg,boxes)=>{const e=new T.Scene();e.background=new T.Color(...bg);for(const[w,h,x,y,z,i]of boxes){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(i,i,i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)}const g=new T.PMREMGenerator(re),t=g.fromScene(e,.03).texture;g.dispose();return t};

/* ---------- 1. logo sahnesi (piksel birimi) ---------- */
const A=new T.Scene(),ac=new T.PerspectiveCamera(28,1,10,20000);
A.environment=env([.42,.06,.16],[[7,3,-3,7,4,9],[2,9,-8,1,3,7],[1.2,8,8,0,2,6]]);
const k1=new T.DirectionalLight(0xffffff,1.1);k1.position.set(-500,900,900);A.add(k1);
const X=x=>x-299,Y=y=>275-y;
const logo=()=>{const o=new T.Shape(),M=(x,y)=>o.moveTo(X(x),Y(y)),L=(x,y)=>o.lineTo(X(x),Y(y)),q=(a,b,x,y)=>o.quadraticCurveTo(X(a),Y(b),X(x),Y(y)),C=(x,y,r,a,b)=>o.absarc(X(x),Y(y),r,a,b,true);
M(80,0);L(518,0);C(518,80,80,P/2,0);L(598,512);C(560,512,38,0,-P/2);q(545,549,534,530);L(310,140);q(301,127,286,127);q(272,127,263,140);L(133,347);q(127,358,131,369);q(138,384,155,384);L(343,384);C(343,421,37,P/2,0);L(380,510);C(340,510,40,0,-P/2);L(80,550);C(80,470,80,-P/2,-P);L(0,80);C(80,80,80,P,P/2);return o};
const dep=120,ge=new T.ExtrudeGeometry(logo(),{depth:dep,bevelEnabled:true,bevelThickness:9,bevelSize:7,bevelOffset:-7,bevelSegments:8,curveSegments:44});ge.translate(0,0,-dep/2);
const mm=new T.MeshPhysicalMaterial({color:0x980238,specularIntensity:.35,roughness:.42,metalness:.05,clearcoat:.55,clearcoatRoughness:.16}),mark=new T.Mesh(ge,mm);mark.renderOrder=3;
const wn=new T.Shape();[[286,108],[345,130],[572,520],[552,548],[372,548],[345,500],[345,430],[120,405],[105,350],[240,130]].forEach((p,i)=>wn[i?'lineTo':'moveTo'](X(p[0]),Y(p[1])));
const wm=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false,side:2,stencilWrite:true,stencilRef:1,stencilZPass:T.ReplaceStencilOp}),win=new T.Mesh(new T.ShapeGeometry(wn),wm);win.position.z=-dep/2;
const gw=new T.Group();gw.add(win);const gr=new T.Group();gr.add(mark);A.add(gr);
const W0=new T.Scene();W0.add(gw);// maske ayrı geçişte
// zemindeki yumuşak gölge
const blob=(c,s0=.0,s1=.5)=>{const e=document.createElement('canvas');e.width=e.height=256;const x=e.getContext('2d'),g=x.createRadialGradient(128,128,256*s0,128,128,256*s1);for(let i=0;i<=16;i++){const t=i/16;g.addColorStop(t,`rgba(${c},${Math.pow(1-t,2.4)*(1+t)})`)}x.fillStyle=g;x.fillRect(0,0,256,256);const t=new T.CanvasTexture(e);t.colorSpace=T.SRGBColorSpace;return t};
const sh=[[1,.17,.34],[.62,.075,.5]].map(([w,h,o])=>{const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:blob('52,6,26'),transparent:true,opacity:o,depthWrite:false,depthTest:false}));m.renderOrder=1;m.userData=[w,h,o];A.add(m);return m});

/* ---------- 2. stüdyo ---------- */
const V=new T.Scene(),vc=new T.PerspectiveCamera(26,1,.5,60);
V.environment=env([.16,.15,.155],[[8,4,-4,7,5,3.4],[2.5,9,-9,2,2,2.6],[2,8,9,2,3,1.7],[12,.8,0,1,9,.5]]);
const std=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.8,metalness:0,envMapIntensity:.55,...o}),phy=(c,o={})=>new T.MeshPhysicalMaterial({color:c,roughness:.28,metalness:0,envMapIntensity:.8,...o});
// ince sıva dokusu ve ceviz damarı (çizilerek üretilir)
const grain=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),d=x.createImageData(w,h);for(let i=0;i<w*h;i++){const v=f(i%w,i/w|0);d.data.set(v.length?[...v,255]:[v,v,v,255],i*4)}x.putImageData(d,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=AN;return t};
const hs_=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)},ns=(x,y,m)=>{const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b),q=(p,r)=>hs_(((p%m)+m)%m,((r%m)+m)%m);return mix(mix(q(i,j),q(i+1,j),u),mix(q(i,j+1),q(i+1,j+1),u),v)};
const plas=grain(256,256,(x,y)=>120+60*(ns(x/16,y/16,16)*.5+ns(x/6.4,y/6.4,40)*.3+ns(x/2,y/2,128)*.35));
const wood=grain(512,256,(x,y)=>{const g=ns(x/64,y/8,32),r=.5+.5*Math.sin((y/256*9+g*1.6+ns(x/128,y/32,8)*2)*P*2),f=ns(x/32,y/1.0,256),k=.42+.4*r*.6+.34*f;return[118*k+22,70*k+14,46*k+10]});wood.colorSpace=T.SRGBColorSpace;
const set=new T.MeshLambertMaterial({color:0x6d0a2c,dithering:true}),set2=phy(0x8f1a40,{roughness:.58,specularIntensity:.34,envMapIntensity:.5,bumpMap:plas,bumpScale:.55,dithering:true}),ivory=phy(0xf4efe9,{clearcoat:.6,clearcoatRoughness:.2}),dark=phy(0x151315,{roughness:.32,envMapIntensity:.9});
const lay=(o,...p)=>{o.position.set(...p);o.castShadow=o.receiveShadow=true;V.add(o);return o};
const BL=4.9+P/2*1.7+4.3;// pişirme dokusunun yay uzunluğu
// kıvrımlı fon
{const n=70,g=new T.PlaneGeometry(60,1,1,n),a=g.attributes.position;for(let i=0;i<=n;i++){const t=i/n;let y,z;if(t<.4){y=0;z=mix(14,-.9,t/.4)}else if(t<.72){const q=(t-.4)/.32*P/2;y=1.7-1.7*Math.cos(q);z=-.9-1.7*Math.sin(q)}else{y=mix(1.7,16,(t-.72)/.28);z=-2.6}for(let j=0;j<2;j++)a.setXYZ(i*2+j,(j-.5)*60,y,z)}g.computeVertexNormals();const nr=g.attributes.normal;if(nr.getY(0)<0)g.index.array.reverse&&(()=>{const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}g.computeVertexNormals()})();const n2=g.attributes.position,bk=new Float32Array(n2.count*2);for(let i=0;i<=n;i++){const t=i/n;let L;if(t<.4)L=mix(-10,4.9,t/.4);else if(t<.72)L=4.9+(t-.4)/.32*P/2*1.7;else L=4.9+P/2*1.7+mix(0,14.3,(t-.72)/.28);for(let j=0;j<2;j++){bk[(i*2+j)*2]=(n2.getX(i*2+j)+7)/14;bk[(i*2+j)*2+1]=L/BL}}g.setAttribute('bk',new T.BufferAttribute(bk,2));V.add(new T.Mesh(g,set))}
const rr=(w,h,r)=>{const s=new T.Shape(),x=w/2,y=h/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.absarc(x-r,-y+r,r,-P/2,0);s.lineTo(x,y-r);s.absarc(x-r,y-r,r,0,P/2);s.lineTo(-x+r,y);s.absarc(-x+r,y-r,r,P/2,P);s.lineTo(-x,-y+r);s.absarc(-x+r,-y+r,r,P,P*1.5);return s};
const box=(w,h,d,r=.05,b=.025,m=set2)=>{const g=new T.ExtrudeGeometry(rr(w,h,r),{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:7,curveSegments:18});g.translate(0,0,-d/2+b);return new T.Mesh(g,m)};
const face=(w,h,r,m)=>{const g=new T.ShapeGeometry(rr(w,h,r),16),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return new T.Mesh(g,m)};
const lathe=(pts,m,seg=96)=>new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),seg),m);
const drum=(r,h,b=.035,m=set2)=>{const p=[[0,0],[r-b,0]];for(let i=0;i<=6;i++){const a=i/6*P/2;p.push([r-b+b*Math.sin(a),b-b*Math.cos(a)])}for(let i=0;i<=6;i++){const a=i/6*P/2;p.push([r-b+b*Math.cos(a),h-b+b*Math.sin(a)])}p.push([0,h]);return lathe(p,m)};
// kaideler
lay(box(2.5,.5,1.7),.35,.25,-.25);lay(drum(.66,.34),1.62,.0,.95);const pl=lay(box(1.15,1.12,1.0),-1.95,.56,.05);lay(drum(.5,.16),-.72,0,1.35);
// dokular
const TK=1.5,tex=(w,h,k=TK)=>{const c=document.createElement('canvas');c.width=w*k;c.height=h*k;const t=new T.CanvasTexture(c),x=c.getContext('2d');x.scale(k,k);x.imageSmoothingQuality='high';t.colorSpace=T.SRGBColorSpace;t.anisotropy=AN;return{c,x,t,w,h}};
const tm=tex(1000,1400),tp=tex(760,1600),ts=tex(2048,440,1),tb=tex(900,1100),tc=tex(1400,420),tk=tex(900,540),tg=tex(1024,320);
// menü çerçevesi
const fr=new T.Group();{const W=1.26,H=1.74,t=.075,fm=phy(0xffffff,{map:wood,roughness:.46,clearcoat:.35,clearcoatRoughness:.3,envMapIntensity:.9});for(const[w,h,x,y]of[[W,t,0,H/2-t/2],[W,t,0,-H/2+t/2],[t,H-2*t,-W/2+t/2,0],[t,H-2*t,W/2-t/2,0]]){const b=box(w,h,.1,.012,.01,fm);b.position.set(x,y,0);if(h>w){const u=b.geometry.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getY(i),u.getX(i))}b.castShadow=b.receiveShadow=true;fr.add(b)}const pa=face(W-t*1.7,H-t*1.7,.001,std(0xffffff,{map:tm.t,roughness:.85,envMapIntensity:.35}));pa.position.z=.012;pa.receiveShadow=true;pa.castShadow=true;fr.add(pa)}fr.position.set(.5,1.36,-.42);fr.rotation.set(-.13,-.1,0);V.add(fr);
// fincan
const cup=new T.Group();{const c=lathe([[0,.02],[.15,.02],[.165,0],[.18,.0],[.19,.03],[.25,.09],[.3,.18],[.325,.3],[.332,.4],[.326,.408],[.316,.4],[.306,.3],[.28,.19],[.23,.1],[0,.07]],ivory);const h=new T.Mesh(new T.TorusGeometry(.105,.028,18,40,P*1.25),ivory);h.position.set(.345,.235,0);h.rotation.z=-P*.62;const s=lathe([[0,0],[.3,0],[.34,.012],[.5,.05],[.515,.062],[.505,.07],[.34,.035],[.24,.025],[0,.025]],ivory);const lt=new T.Mesh(new T.CircleGeometry(.302,64),std(0xffffff,{roughness:.45,envMapIntensity:.4}));lt.rotation.x=-P/2;lt.position.y=.345;cup.lt=lt;c.position.y=lt.position.y*0+.025;for(const m of[c,h,s,lt]){m.castShadow=m.receiveShadow=true;cup.add(m)}h.position.y+=.025;
const lb=new T.Mesh(new T.LatheGeometry([[.3075,.2],[.3285,.3],[.3345,.385]].map(p=>new T.Vector2(...p)),40,-.6,1.2),new T.MeshStandardMaterial({map:tc.t,transparent:true,roughness:.4,envMapIntensity:.4}));lb.position.y=.025;cup.add(lb)}cup.position.set(1.62,.34,.95);cup.rotation.y=-.18;cup.scale.setScalar(1.12);V.add(cup);
new T.TextureLoader().load('latte.webp',t=>{t.colorSpace=T.SRGBColorSpace;t.repeat.set(.602,.602);t.offset.set(.185,.205);cup.lt.material.map=t;cup.lt.material.needsUpdate=true;S.dirty=1});
// telefon
const ph=new T.Group();{const ti_=phy(0x8d8a8c,{metalness:1,roughness:.3,envMapIntensity:1.5}),b=box(.74,1.52,.085,.115,.02,ti_);b.castShadow=true;const bz=face(.722,1.502,.107,phy(0x050405,{roughness:.2}));bz.position.z=.0428;ph.add(bz);for(const[x,y,h]of[[.371,.26,.2],[-.371,.34,.12],[-.371,.17,.12],[-.371,.5,.06]]){const k=box(.012,h,.03,.005,.003,ti_);k.position.set(x,y,0);ph.add(k)}const s=face(.69,1.47,.095,new T.MeshBasicMaterial({map:tp.t}));s.position.z=.0435;const gl=face(.69,1.47,.095,new T.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.05,roughness:.04,envMapIntensity:2.4}));gl.position.z=.045;const st=box(.46,.09,.36,.03,.02,ivory);st.position.set(0,-.76,-.02);st.castShadow=true;ph.add(b,s,gl,st)}ph.position.set(-1.95,1.93,.08);ph.rotation.set(-.07,.26,0);V.add(ph);
// çanta
const bag=new T.Group();{const m=std(0xffffff,{roughness:.78}),b=box(.82,.98,.36,.012,.008,m);b.castShadow=b.receiveShadow=true;const fd=new T.Mesh(new T.PlaneGeometry(.004,.96),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.14}));fd.rotation.y=P/2;fd.position.set(.4105,0,0);bag.add(fd);const f=face(.8,.96,.004,std(0xffffff,{map:tb.t,roughness:.78,envMapIntensity:.4}));f.position.z=.1815;f.receiveShadow=true;bag.m=m;bag.add(b,f);for(const z of[.13,-.13]){const h=new T.Mesh(new T.TorusGeometry(.17,.013,12,40,P),dark);h.position.set(0,.485,z);h.scale.y=1.35;h.castShadow=true;bag.add(h)}}bag.position.set(2.35,.5,-.35);bag.rotation.y=-.38;V.add(bag);
// kartlar
const cards=new T.Group();{for(let i=0;i<7;i++){const c=box(.62,.37,.014,.012,.004,ivory);c.rotation.set(-P/2,0,(i%3-1)*.03+.3);c.position.y=.17+i*.0145;c.castShadow=c.receiveShadow=true;cards.add(c)}const f=face(.615,.365,.01,std(0xffffff,{map:tk.t,roughness:.6,envMapIntensity:.4}));f.rotation.set(-P/2,0,.3-.03+.03*((6%3))) ;f.position.y=.17+6*.0145+.0115;f.receiveShadow=true;cards.add(f)}cards.position.set(-.72,0,1.35);V.add(cards);
// tabela
const sign=new T.Group(),SW=3.1,SH=.666;{const b=box(SW,SH,.16,.06,.02,dark);b.userData.sg=1;const f=face(SW-.05,SH-.05,.045,new T.MeshBasicMaterial({map:ts.t}));f.position.z=.0815;const g=new T.Mesh(new T.PlaneGeometry(SW*1.75,SH*4.4),new T.MeshBasicMaterial({map:blob('255,226,208'),transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false}));g.position.z=-.14;sign.gl=g;for(const x of[-1.15,1.15]){const r=new T.Mesh(new T.CylinderGeometry(.018,.018,.3,12),dark);r.rotation.x=P/2;r.position.set(x,0,-.2);sign.add(r)}sign.add(g,b,f)}sign.position.set(.12,3.16,-2.22);V.add(sign);
const sl=new T.PointLight(0xffd9c4,5,5.5,1.8);sl.position.set(.1,3.05,-1.55);V.add(sl);
// geniş yumuşak ışık: dört gölgeli kaynak
const KL=[];[[.5,-.5],[-.45,.55],[1.1,.35],[-.9,-.2]].forEach(([a,b])=>{const l=new T.DirectionalLight(0xfff1e8,.62);l.position.set(-4.6+a,7.2+b,5.6-a*.4);l.target.position.set(.3,.8,0);l.castShadow=true;l.shadow.mapSize.set(1024,1024);Object.assign(l.shadow.camera,{left:-3.7,right:3.7,top:2.9,bottom:-2.9,near:1,far:20});l.shadow.bias=-.0004;l.shadow.normalBias=.022;l.shadow.radius=5;V.add(l,l.target);KL.push(l)});
V.add(new T.HemisphereLight(0xfff4ee,0x30050f,.38));
const rim=new T.DirectionalLight(0xffd3dc,.55);rim.position.set(5,3.4,-3.4);V.add(rim);
// kaidelerin üstündeki temas gölgeleri
const ct=blob('12,0,5');const cs=(par,x,y,z,w,h,o)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:ct,transparent:true,opacity:o,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.rotation.x=-P/2;m.position.set(x,y,z);par.add(m);return m};
cs(V,.5,.503,-.36,1.75,.62,.75);cs(V,1.62,.343,.95,1.3,1.3,.7);cs(V,-.72,.163,1.35,.92,.72,.7);const pls=cs(V,-1.95,1.123,.08,.8,.66,.75);
// kaidelerin dibi koyulaşır
set2.onBeforeCompile=h=>{h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nvarying float vHy;').replace('#include <project_vertex>','#include <project_vertex>\nvHy=(modelMatrix*vec4(transformed,1.)).y;');h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying float vHy;').replace('#include <aomap_fragment>','#include <aomap_fragment>\nfloat ed=mix(.42,1.,smoothstep(-.02,.42,vHy));reflectedLight.directDiffuse*=mix(ed,1.,.45);reflectedLight.indirectDiffuse*=ed;')};
/* fondaki gölge: 48 yönden ışık ve 48 yönden gökyüzü örneği bir kez dokuya pişirilir, sonra her karede sadece okunur */
const bake={n:0,N:48,S:null,P:null,ok:re.extensions.has('EXT_color_buffer_float')||re.extensions.has('EXT_color_buffer_half_float')};
const bu={bS:{value:null},bP:{value:null},of:{value:new T.Vector3()},nk:{value:1}};
if(bake.ok){const rt=()=>new T.WebGLRenderTarget(1536,1024,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false,generateMipmaps:false});bake.S=rt();bake.P=rt();bu.bS.value=bake.S.texture;bu.bP.value=bake.P.texture;
bake.D=new T.WebGLRenderTarget(1024,1024,{depthTexture:new T.DepthTexture(1024,1024,T.UnsignedIntType)});bake.cam=new T.OrthographicCamera(-4,4,4,-4,.5,24);bake.om=new T.MeshBasicMaterial({colorWrite:false,side:2});
const R_=160,g=new T.PlaneGeometry(1,1,1,R_),a=g.attributes.position,nr=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<=R_;i++){const v=i/R_,L=v*BL;let y,z,ny,nz;if(L<4.9){y=0;z=4-L;ny=1;nz=0}else if(L<4.9+P/2*1.7){const q=(L-4.9)/1.7;y=1.7-1.7*Math.cos(q);z=-.9-1.7*Math.sin(q);ny=Math.cos(q);nz=Math.sin(q)}else{y=1.7+L-4.9-P/2*1.7;z=-2.6;ny=0;nz=1}for(let j=0;j<2;j++){a.setXYZ(i*2+j,j*14-7,y,z);nr.setXYZ(i*2+j,0,ny,nz);uv.setXY(i*2+j,j,v)}}
bake.m=new T.ShaderMaterial({side:2,depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,uniforms:{D:{value:bake.D.depthTexture},M:{value:new T.Matrix4()},w:{value:new T.Vector3()},ch:{value:0}},vertexShader:'varying vec3 p,n;void main(){p=position;n=normal;gl_Position=vec4(uv*2.-1.,0.,1.);}',fragmentShader:`varying vec3 p,n;uniform highp sampler2D D;uniform mat4 M;uniform vec3 w;uniform int ch;void main(){vec4 q=M*vec4(p+n*.012,1.);vec3 c=q.xyz*.5+.5;float v=0.;for(int i=0;i<4;i++){vec2 o=(vec2(float(i&1),float(i>>1))-.5)/1024.;v+=texture2D(D,c.xy+o).r<c.z-.0006?0.:.25;}if(c.x<0.||c.x>1.||c.y<0.||c.y>1.)v=1.;float k=max(dot(n,w),0.);gl_FragColor=ch==0?vec4(v,0.,0.,0.):ch==1?vec4(0.,v*k,k,0.):vec4(0.,0.,0.,v);}`});bake.q=new T.Mesh(g,bake.m);bake.q.frustumCulled=false;bake.s=new T.Scene();bake.s.add(bake.q)}else V.children.find(o=>o.material===set).receiveShadow=true;
if(bake.ok)set.onBeforeCompile=h=>{Object.assign(h.uniforms,bu);h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 bk;varying vec2 vB;').replace('#include <begin_vertex>','#include <begin_vertex>\nvB=bk;');
h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vB;uniform sampler2D bS,bP;uniform vec3 of;uniform float nk;').replace('#include <aomap_fragment>','vec4 a0=texture2D(bS,vB),a1=texture2D(bP,vB-vec2(of.x,0.));float kv=a0.r/nk*a1.r/nk*(texture2D(bS,vB-vec2(0.,of.z)).a/nk)*(texture2D(bP,vB-vec2(of.y,0.)).a/nk),ao=a0.g/max(a0.b,.001)*a1.g/max(a1.b,.001);reflectedLight.directDiffuse*=1.32*mix(.1,1.,clamp(kv,0.,1.))*mix(.7,1.,ao);reflectedLight.indirectDiffuse*=1.3*ao*ao;')};
bake.start=()=>{if(!bake.ok)return;bake.n=0;for(const t of[bake.S,bake.P]){re.setRenderTarget(t);re.setClearColor(0,0);re.clear()}re.setRenderTarget(null);
const tag=(o,l)=>o.traverse(m=>{if(m.isMesh&&(m.castShadow||m.userData.sg))m.layers.enable(l)});V.traverse(m=>m.isMesh&&m.layers.set(0));for(const o of V.children)tag(o,o===pl||o===ph?2:o===bag?3:o===sign?4:1)};
bake.step=()=>{if(!bake.ok||bake.n>=bake.N)return;const i=bake.n++,g1=.754877,g2=.569840,a=((i+.5)*g1)%1,b=((i+.5)*g2)%1,r=Math.sqrt(a)*1.75,th=b*P*2,key=new T.Vector3(-4.6+r*Math.cos(th),7.2+r*Math.sin(th)*.55,5.6-r*Math.cos(th)*.75).normalize();const z=((i+.5)*.618034)%1,ph_=i*2.399963,q=Math.sqrt(1-z*z),sky=new T.Vector3(q*Math.cos(ph_),Math.abs(q*Math.sin(ph_))*.98+.02,z).normalize();
const om=V.overrideMaterial;V.overrideMaterial=bake.om;const c=bake.cam,go=(dir,l,to,ch)=>{c.position.set(.2,1.4,0).addScaledVector(dir,11);c.up.set(0,Math.abs(dir.y)>.95?0:1,Math.abs(dir.y)>.95?1:0);c.lookAt(.2,1.4,0);c.layers.set(l);c.updateMatrixWorld();re.setRenderTarget(bake.D);re.clear();re.render(V,c);bake.m.uniforms.M.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);bake.m.uniforms.w.value.copy(dir);bake.m.uniforms.ch.value=ch;re.setRenderTarget(to);re.render(bake.s,c0)};
go(key,1,bake.S,0);go(sky,1,bake.S,1);go(key,2,bake.P,0);go(sky,2,bake.P,1);go(key,4,bake.S,2);go(key,3,bake.P,2);re.setRenderTarget(null);V.overrideMaterial=om;bu.nk.value=bake.n};const c0=new T.Camera();
// buhar
const stm=new T.Mesh(new T.PlaneGeometry(.5,1.0),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float y=v.y;float x=v.x-.5+(n(vec2(y*2.2-t*.35,3.))-.5)*.55*y;float a=n(vec2(x*4.,y*2.2-t*.55))*n(vec2(x*7.+4.,y*3.4-t*.8));a=smoothstep(.08,.75,a)*exp(-x*x*(38.-22.*y))*smoothstep(0.,.14,y)*smoothstep(1.,.3,y);gl_FragColor=vec4(1.,.97,.95,a*.42);}`}));stm.position.set(1.62,1.24,.95);V.add(stm);
// pencereden görünürken tüm stüdyo maskeye uyar
const wmats=new Set();V.traverse(o=>o.isMesh&&wmats.add(o.material));const mask=on=>{for(const m of wmats){m.stencilWrite=on;m.stencilRef=1;m.stencilFunc=on?T.EqualStencilFunc:T.AlwaysStencilFunc}};let mk=null;

/* ---------- 3. ziyaretçinin markası ---------- */
const fit=(x,txt,st,maxW,maxH,lines)=>{// kelimeleri satırlara böl, en büyük sığan boyu bul
const wd=txt.split(/\s+/);let best={s:0,l:[txt]};const tries=lines===1?[[txt]]:[];if(lines!==1){for(let m=0;m<1<<Math.min(wd.length-1,3);m++){const l=[wd[0]];for(let i=1;i<wd.length;i++)(m>>(i-1)&1)?l.push(wd[i]):l[l.length-1]+=' '+wd[i];if(l.length<=3)tries.push(l)}}
for(const l of tries){font(x,st,100);const w=Math.max(...l.map(t=>x.measureText(t).width)),s=Math.min(maxW/w*100,maxH/(l.length*.95+.12));if(s>best.s)best={s,l}}return best};
const font=(x,st,s)=>{x.font=`${st.fw} ${s}px In`;try{x.letterSpacing=st.ls*s+'px'}catch{}};
const put=(x,st,f,X,Y0,c,al='left')=>{font(x,st,f.s);x.fillStyle=c;x.textAlign=al;x.textBaseline='alphabetic';f.l.forEach((t,i)=>x.fillText(t,X,Y0+f.s*(.76+i*.95)));return f.s*(f.l.length*.95)};
const mono=(x,st,ch,cx,cy,r,bg,fg)=>{x.fillStyle=bg;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();font(x,st,r*1.12);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.fillText(ch,cx-st.ls*r*.5,cy+r*.06)};
const big=(x,st,ch,X,Y,s,c)=>{font(x,st,s);x.fillStyle=c;x.textAlign='right';x.textBaseline='alphabetic';x.fillText(ch,X,Y)};
let img={};for(const n of['latte','balik','berber','butik','guzel','spor']){const i=new Image;i.onload=()=>{img[n]=i;paint()};i.src=n+'.webp'}
const tgt={a:new T.Color(),b:new T.Color()};
function paint(){const st=B.sec(),co=B.col(),N=st.up?B.n.toLocaleUpperCase('tr'):st.low?B.n.toLocaleLowerCase('tr'):B.n,p='#faf6f1',c=co.ink,ch=[...N][0];tgt.a.set(co.a);tgt.b.set(co.b);bag.m.color.set(co.bag);
{const{x,w,h}=tm;x.fillStyle=p;x.fillRect(0,0,w,h);const im=st.img&&img[st.img];let nw=w*.8;if(im){x.save();x.shadowColor='#2a10104d';x.shadowBlur=46*TK;x.shadowOffsetY=26*TK;const[z,X_,Y_]={latte:[540,w-421,-108],balik:[560,w-430,-120],berber:[390,w-430,40],butik:[400,w-400,-40],guzel:[470,w-450,-10],spor:[400,w-430,50]}[st.img];x.drawImage(im,X_,Y_,z,z*im.height/im.width);nw=X_-84+(st.img=='latte'||st.img=='balik'?26:st.img=='butik'?0:-14);x.restore()}else{x.save();x.globalAlpha=.09;big(x,st,ch,w-40,470,640,c);x.restore()}
const f=fit(x,N,st,nw,360);put(x,st,f,84,130,c);const R={fw:600,ls:-.025};x.strokeStyle='#0000001f';x.lineWidth=2.5;st.l.forEach((r,i)=>{const y=640+i*128;if(i==1){x.fillStyle=c;x.beginPath();x.roundRect(54,y-14,w-108,112,26);x.fill()}else if(i!=2){x.beginPath();x.moveTo(84,y-14);x.lineTo(w-84,y-14);x.stroke()}font(x,R,54);x.textBaseline='middle';x.fillStyle=i==1?p:'#17110f';x.textAlign='left';x.fillText(r[0],84,y+44);x.textAlign='right';x.fillText(r[1].toLocaleString('tr'),w-84,y+44)});x.textAlign='left';font(x,{fw:500,ls:-.015},30);x.fillStyle='#8b807b';x.fillText('Örnek fiyatlar',84,h-72);tm.t.needsUpdate=true}
{const{x,w,h}=ts;x.fillStyle='#120d0f';x.fillRect(0,0,w,h);const f=fit(x,N,st,w*.86,h*.62,1),y=(h-f.s*.76)/2-f.s*.02;for(const[b,al]of[[70,.55],[26,.8],[0,1]]){x.save();x.globalAlpha=al;x.shadowColor='#ffd6bd';x.shadowBlur=b;put(x,st,f,w/2,y,'#fff7f1','center');x.restore()}ts.t.needsUpdate=true}
{const{x,w,h}=tb;x.fillStyle=co.bag;x.fillRect(0,0,w,h);const f=fit(x,N,st,w*.74,h*.3);x.textAlign='center';mono(x,st,ch,w/2,h*.36,150,co.bi,co.bag);put(x,st,f,w/2,h*.58,co.bi,'center');tb.t.needsUpdate=true}
{const{x,w,h}=tc;x.clearRect(0,0,w,h);const f=fit(x,N,st,w*.62,h*.74);put(x,st,f,w/2,(h-f.s*(f.l.length*.95-.19))/2,c,'center');tc.t.needsUpdate=true}
{const{x,w,h}=tk;x.fillStyle=c;x.fillRect(0,0,w,h);const f=fit(x,N,st,w*.76,h*.5);put(x,st,f,w/2,(h-f.s*(f.l.length*.95-.19))/2,p,'center');tk.t.needsUpdate=true}
{const{x,w,h}=tp;x.fillStyle=p;x.fillRect(0,0,w,h);x.fillStyle=c;x.fillRect(0,0,w,930);const im=st.img&&img[st.img];x.save();x.beginPath();x.rect(0,0,w,930);x.clip();if(im){const gg=x.createRadialGradient(w-170,720,20,w-170,720,460);gg.addColorStop(0,'#ffffff3d');gg.addColorStop(1,'#ffffff00');x.fillStyle=gg;x.fillRect(0,0,w,930);x.shadowColor='#0008';x.shadowBlur=60*TK;x.shadowOffsetY=30*TK;const z={latte:600,balik:620,berber:430,butik:430,guzel:500,spor:430}[st.img];x.drawImage(im,w-(z>560?430:z-40),z>560?470:480,z,z*im.height/im.width)}else{x.globalAlpha=.16;big(x,st,ch,w-20,900,760,'#fff')}x.restore();
x.fillStyle='#000';x.beginPath();x.roundRect(w/2-105,30,210,58,29);x.fill();font(x,{fw:600,ls:-.03},36);x.fillStyle=p;x.textBaseline='middle';x.textAlign='left';x.fillText(B.n.length>17?B.n.slice(0,16)+'…':B.n,52,150);x.lineWidth=5;x.strokeStyle=p;x.beginPath();x.moveTo(w-104,140);x.lineTo(w-52,140);x.moveTo(w-104,160);x.lineTo(w-52,160);x.stroke();
const f=fit(x,N,st,w-104,270);const hh=put(x,st,f,52,240,p);const R={fw:500,ls:-.02};font(x,R,38);x.fillStyle=p;x.globalAlpha=.86;st.w.forEach((t,i)=>x.fillText(t,52,240+hh+44+i*50));x.globalAlpha=1;x.fillStyle=p;x.beginPath();x.roundRect(52,770,330,100,26);x.fill();font(x,{fw:600,ls:-.025},38);x.fillStyle=c;x.textAlign='center';x.fillText(st.b,217,822);
x.textAlign='left';st.l.slice(0,3).forEach((r,i)=>{const y=990+i*170;x.fillStyle='#0000000d';x.beginPath();x.roundRect(40,y,w-80,146,30);x.fill();mono(x,st,[...r[0]][0].toLocaleUpperCase('tr'),118,y+73,46,c,p);x.textAlign='left';x.textBaseline='middle';font(x,{fw:600,ls:-.025},40);x.fillStyle='#17110f';x.fillText(r[0],190,y+74);x.textAlign='right';x.fillText(r[1].toLocaleString('tr')+' TL',w-76,y+74);x.textAlign='left'});x.fillStyle='#000';x.beginPath();x.roundRect(w/2-130,h-34,260,10,5);x.fill();tp.t.needsUpdate=true}
S.dirty=1}
B.on.push(paint);Promise.all([700,600,900,500,300].map(w=>document.fonts.load(`${w} 40px In`,'AğşıİÇ'))).then(paint);paint();set.color.copy(tgt.a);set2.color.copy(tgt.b);

/* ---------- 4. kamera ---------- */
// hedef merkez, sığacak genişlik/yükseklik, yatay ve dikey açı
const LF=2.5,BT=[{c:[.14,1.7,0],w:5.7,h:4.0,a:-.16,e:.13},{c:[.12,3.3+LF,-2],w:3.8,h:1.5,a:-.3,e:-.02},{c:[1.0,1.2,.25],w:2.25,h:1.98,a:.24,e:.17},{c:[-1.95,1.6,.3],w:1.75,h:2.2,a:-.3,e:.09},{c:[.14,1.7,0],w:5.7,h:4.0,a:.13,e:.11}];let AW=2.6,PX=-1.95,BX=2.35;const place=()=>{PX=mob?-1.44:-1.95;BX=mob?2.02:2.35;KL.forEach((l,i)=>{l.visible=!mob||i<2;l.intensity=mob?1.24:.62});pl.position.x=ph.position.x=pls.position.x=PX;bag.position.x=BX;sign.position.set(.12,3.16,-2.22);BT[0].w=BT[4].w=mob?4.55:5.7;BT[0].c[0]=BT[4].c[0]=mob?.2:.14;AW=mob?1.7:2.6;BT[3].c[0]=PX-AW;V.updateMatrixWorld(true);bake.start();S.dirty=1};let pm=null;
let W=0,H=0,mob=false,dpr=1,top=9,mv=0,px=0,py=0,mx=0,my=0,dx=0,grab=null,last=0,acc=0,fr_=0,t0=performance.now(),born=0,lw=performance.now(),rz=0;
const size=()=>{const w=pin.clientWidth,h=pin.clientHeight;if(w==W&&Math.abs(h-H)<2)return;W=w;H=h;mob=W/H<.95;dpr=Math.min(devicePixelRatio,mob?3:2,Math.sqrt((mob?2.7e6:4.8e6)/(W*H)),top);re.setPixelRatio(dpr);re.setSize(W,H,false);ac.aspect=vc.aspect=W/H;ac.position.z=H/2/Math.tan(14*P/180);ac.updateProjectionMatrix();S.dirty=1;if(pm!==mob){pm=mob;place()}};
size();new ResizeObserver(size).observe(pin);
addEventListener('pointermove',e=>{if(e.pointerType!='touch'){mx=(e.clientX/innerWidth-.5)*2;my=(e.clientY/innerHeight-.5)*2}if(grab)dx=grab[1]+(e.clientX-grab[0])*.006},{passive:true});
Q('#hero').addEventListener('pointerdown',e=>{if(!e.target.closest('a,input,button,label'))grab=[e.clientX,dx]});for(const n of['pointerup','pointercancel'])addEventListener(n,()=>grab=null);
const v3=new T.Vector3(),look=new T.Vector3();
S.draw=(d,q,now)=>{const box_=pin.getBoundingClientRect();if(box_.bottom<-2){cv.style.visibility='hidden';return}cv.style.visibility='visible';
if(rz){rz=0;re.setPixelRatio(dpr);re.setSize(W,H,false)}const dt=Math.min(.05,(now-last)/1000||.016);last=now;const t=(now-t0)/1000,k=io(d),D=(a,b,r)=>mix(a,b,1-Math.exp(-r*dt));
px=D(px,mx,4);py=D(py,my,4);if(!grab)dx=D(dx,0,2.6);if(!born)born=now;const inn=quiet?1:1-Math.pow(1-cl((now-born)/1900),4),f=Math.pow(1-cl(d/.6),2),idle=quiet?0:1;
// renk geçişi
if(!set.color.equals(tgt.a)){set.color.lerp(tgt.a,1-Math.exp(-5*dt));set2.color.lerp(tgt.b,1-Math.exp(-5*dt))}
// logo
const hy=S.hy??H*.5,hs=S.hs??H*.5,s0=(mob?Math.min(W*.76/598,hs/650):Math.min(W*.37/598,H*.62/575)),s1=Math.max(W/165,H/88)*1.22,s=s0*Math.pow(s1/s0,k)*mix(.78,1,inn),cx=mob?0:W*.235,cy=mob?H/2-hy:H*.02,a=Math.pow(1-k,1.35),off=1-a,bob=Math.sin(t*1.05)*idle;
const rx=(py*.13+Math.sin(t*.62)*.035*idle)*f+(1-inn)*.5,ry=(px*.3-.4+Math.sin(t*.45)*.09*idle+dx)*f-(1-inn)*1.9;
gr.rotation.set(rx,ry,0);gr.scale.set(s,s,Math.min(s,s0*2.2));gr.position.set(cx*a+16*s*off,(cy+bob*6*f)*a+15*s*off,0);gw.rotation.copy(gr.rotation);gw.scale.copy(gr.scale);gw.position.copy(gr.position);
mm.envMapIntensity=.6*Math.pow(1-k,2)+.25;mm.clearcoat=.55*(1-k);
const by=cy-s0*275-s0*52;sh.forEach((m,i)=>{const[w,h,o]=m.userData;m.scale.set(598*s0*w*1.34*(1+.03*bob),598*s0*h*1.5,1);m.position.set(cx-ry*22*s0*3,by+i*3,-90);m.material.opacity=o*inn*(1-.12*bob)*Math.pow(1-cl(d/.3),1.6)});
// stüdyo kamerası
const i=Math.min(3,Math.floor(q)),u=io(cl((q-i-.2)/.6)),b0=BT[i],b1=BT[i+1],g=n=>mix(b0[n],b1[n],u);v3.set(...b0.c.map((v,j)=>mix(v,b1.c[j],u)));
const lift=(io(cl((q-.2)/.6))-io(cl((q-3.2)/.6)))*LF;sign.position.y=3.16+lift;sl.position.y=3.05+lift;
const away=(io(cl((q-1.2)/.6))-io(cl((q-3.2)/.6)))*AW,ba=(io(cl((q-1.2)/.6))-io(cl((q-3.2)/.6)))*1.9;if(Math.abs(pl.position.x-PX+away)>.0005||Math.abs(bag.position.x-BX-ba)>.0005){pl.position.x=ph.position.x=pls.position.x=PX-away;bag.position.x=BX+ba;mv=1;S.dirty|=(fr_&1)}else if(mv){mv=0;S.dirty=1}
bu.of.value.set((pl.position.x-PX)/14,(bag.position.x-BX)/14,lift/BL);bake.step();bake.step();
const cap=mob?S.cap||.2:0,pan=mob?S.pan||.24:0,uw=mob?.93:.53,uh=mob?(1-cap-pan)*.92:.67,tn=Math.tan(13*P/180),hf=Math.max(g('h')/uh,g('w')/uw/(W/H)),hv=mix(2.75*H/(330*s0),hf,k),dist=hv/2/tn*(1+Math.sin(u*P)*.1),wob=quiet?0:1;
v3.lerp(new T.Vector3(.98,1.2,0),(1-k)*(i||u?0:1));
const an=g('a')+px*.07+Math.sin(t*.22)*.018*wob,el=g('e')-py*.035+Math.sin(t*.31)*.008*wob;vc.position.set(v3.x+Math.sin(an)*Math.cos(el)*dist,Math.max(.25,v3.y+Math.sin(el)*dist),v3.z+Math.cos(an)*Math.cos(el)*dist);look.copy(v3);vc.lookAt(look);
// pencerede: sahneyi A'nın boşluğuna ortala, sonra yerine kaydır
const ox=mob?0:W*.2,oy=mob?-(cap-pan)/2*H:-H*.005,wx=cx-10*s0,wy=cy-4*s0,kk=k,ex_=mix(wx,ox,kk),ey=mix(wy,oy,kk);vc.setViewOffset(W,H,-ex_,ey,W,H);
stm.quaternion.copy(vc.quaternion);stm.material.uniforms.t.value=quiet?2:t;ph.position.y=1.93;
if(S.dirty){re.shadowMap.needsUpdate=true;S.dirty=0}
const on=d<1;if(on!==mk){mask(on);mk=on}
re.clear();if(on){re.render(W0,ac);re.clearDepth()}re.render(V,vc);if(on){re.clearDepth();re.render(A,ac)}
// yavaş cihazda çözünürlüğü kademeli düşürür
if(now-born>1500){acc+=now-lw;fr_++;if(fr_%24==0){if(acc/24>21&&dpr>1.25&&!S.lock){top=dpr=Math.max(1.25,dpr*.84);rz=1}acc=0}}else fr_++;lw=now};
S.stat=()=>({dpr,W,H,calls:re.info.render.calls});S.ready=1;document.documentElement.classList.add('gl');