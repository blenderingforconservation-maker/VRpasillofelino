import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {COMUN,NIEBLA,UMBRAL,DISOLVER} from './glsl.js';
import {texRuido,texRoca,texSiluetas} from './dibujos.js';
import {crearHiedra} from './hiedra.js';
import {crearJardin} from './jardin.js';
import {Sonido} from './sonido.js';
import {Inmersivo,colorFinal} from './inmersivo.js?v=5';
import {Voz,esIOS} from './voz.js';

const $=i=>document.getElementById(i), V=(x,y,z)=>new THREE.Vector3(x,y,z), clamp=THREE.MathUtils.clamp, lerp=THREE.MathUtils.lerp;
const suave=x=>x*x*(3-2*x), quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;
// Con esto las texturas se decodifican como imágenes normales, lo que funciona en todos los teléfonos
self.createImageBitmap=undefined;

/* ---------- medidas del pasillo original ---------- */
const PECHO=V(-1.452,3.155,-26.903), NORMAL_PECHO=V(.988,-.099,.118).normalize(), OBJETO=V(1.25,1.25,-34.6), MIRADOR=V(2.35,1.65,-26.55), Z_REJA=-39.6;

/* ---------- uniformes globales ---------- */
const U=v=>({value:v});
const G={uT:U(0),uPT:U(0),uReveal:U(-4),uOpen:U(0),uCosmos:U(0),uConst:U(0),uFar:U(2),uDis:U(0),uPuerta:U(0),uDentro:U(0),uAlba:U(0),
  uMoon:U(V(.02,.56,-1).normalize()),uCam:U(V(0,1.65,1)),uGyro:U(OBJETO.clone()),uGyroR:U(new THREE.Matrix3()),uNoise:U(null),uRoca:U(null),uSil:U(null),
  uSombra:U(null),uSomb:U(new THREE.Vector4(0,1.35,0,1)),uRefl:U(null),uReflM:U(new THREE.Matrix4()),uReflOn:U(0),uWake:U(0),uAlien:U(0),uVoz:U(0),uChest:U(PECHO),uPR:U(1),uEsc:U(1),uAR:U(0)};

/* ---------- motor ---------- */
const movil=/Android|iPhone|iPad|Mobile|OculusBrowser|Quest|Pico/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&innerWidth<1100);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:!!navigator.xr,alpha:true,powerPreference:'high-performance'});}catch(e){$('aviso').textContent='Este navegador no pudo iniciar los gráficos 3D. Pruebe con Chrome o Safari actualizados.';throw e}
renderer.toneMapping=THREE.NoToneMapping; renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate=false; renderer.info.autoReset=false;
document.body.prepend(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('portada').classList.remove('fuera');$('aviso').textContent='El teléfono liberó la memoria gráfica. Recargue la página para continuar.';$('entrar').hidden=true});
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(70,1,.08,900);
const pasillo=new THREE.Group(); scene.add(pasillo);
const ojo=V(0,1.65,.6), ojoQ=new THREE.Quaternion(); // dónde está y hacia dónde ve el visitante, en cualquier modo
const inm=new Inmersivo({renderer,scene,cam,movil,avisos:{inicio:alEntrar,listo:()=>{voz.parar();sonido.escuchando(false);$('oido').textContent='';$('hud').classList.remove('colocando');umbral()},toque:alTocar,siguiente:()=>irA(momento%5+1),fin:alSalir,escala:()=>montar()}}); let puerta;

/* ---------- materiales encantados ---------- */
const VERT_PARS='varying vec3 vW;uniform float uT,uAlien,uWake,uPuerta;uniform vec3 uChest;\n';
const TIPOS={
  piedra:`
    float lado=sign(vP.x), prof=abs(vP.x+.075), zc=0.,mz=99.,fila=vP.y>9.8?13.8:5.9;
    float base=lado<0.?-5.05:-5.0; for(int i=0;i<5;i++){float z=base-float(i)*7.6;float q=abs(vP.z-z);if(q<mz){mz=q;zc=z;}}
    float on=smoothstep(zc+25.,zc+16.,uFar)*(.82+.18*sin(uT*1.7+zc*3.)*N(vec2(uT*.05,zc)));
    c*=vec3(.66,.64,.62);
    // interior de las ventanas: luz tibia y siluetas que pasan
    float hueco=smoothstep(5.86,6.02,prof);
    if(hueco>0.){vec2 l=vec2((vP.z-zc)/3.4,(vP.y-fila)/1.9);float s=h31(vec3(zc,fila,lado));
      float x=fract(uPT*(.035+.025*s)+s)*5.-2.5;vec2 a=vec2((l.x*lado+x)*1.05+.5,l.y*.86+.47);
      float sil=0.;if(a.x>.01&&a.x<.99&&a.y>.01&&a.y<.99)sil=texture2D(uSil,vec2((a.x+floor(s*3.99))*.25,a.y)).r;
      vec3 luz=mix(vec3(1.9,.92,.30),vec3(1.0,.36,.12),smoothstep(-.1,.75,length(l*vec2(1.,1.3))))*(.75+.5*N(l*.13+uPT*.01));
      c=mix(c,luz*(1.-sil*.95)*1.25,hueco*on*.96)+c*hueco*(1.-on)*-.6;}
    c+=vec3(1.,.50,.16)*on*exp(-length(vec2((vP.z-zc)*.75,(vP.y-fila)*.95-.3))*.95)*.34*(1.-hueco);
    // la sombra de la escultura tiene voluntad propia
    if(lado<0.){float al=uSomb.y*5.6;vec2 q=vec2(.5-(vP.z+27.4-uSomb.x)/al,(vP.y-.1)/al);
      q.x+=sin(q.y*5.+uT*.9)*.014*(1.+uSomb.z*2.2)+(q.y*q.y)*sin(uT*.43)*.07*(.4+uSomb.z);
      float foco=exp(-length(vec2((vP.z+27.4-uSomb.x),(vP.y-3.4*uSomb.y)*.75))*.17/uSomb.y);
      c+=c*foco*vec3(1.0,.62,.30)*uSomb.w+foco*vec3(.034,.017,.005)*uSomb.w;
      if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)c*=1.-.86*texture2D(uSombra,q).r*uSomb.w;}`,
  arco:`c*=vec3(.60,.70,.68)*(vP.z<-39.4?.35:1.);float bor=exp(-max(max(abs(vP.x-.11)-2.2,vP.y-12.6),0.)*.9);
    c+=vec3(1.2,.52,.18)*bor*uPuerta*.55;`,
  piso:`c*=vec3(.40,.47,.45);
    float ch=smoothstep(.40,.60,N(vW.xz*.031)*.62+N(vW.xz*.11+.3)*.38);
    vec2 on2=(vec2(N(vW.xz*.23+uPT*.012),N(vW.xz*.23-uPT*.011+.5))-.5)*(.05*ch+.012);
    float fr=pow(1.-clamp(normalize(cameraPosition-vW).y,0.,1.),2.2);
    vec3 rf=noche(normalize(vec3((vW-cameraPosition).x,1.4,(vW-cameraPosition).z)));
    if(uReflOn>.5){vec4 pr=uReflM*vec4(vW,1.);rf=texture2D(uRefl,pr.xy/pr.w+on2).rgb;}
    c=mix(c*(1.-.45*ch),rf,ch*(.24+.66*fr)+.10*fr);
    for(int i=0;i<5;i++){float z=-5.-float(i)*7.6;float o=smoothstep(z+25.,z+16.,uFar);c+=vec3(1.,.48,.15)*o*exp(-pow(abs(vW.z-z)*.36,2.)-(5.7-abs(vW.x))*.42)*.13;}
    float ha=max(abs(vW.x-.1)-2.-(vW.z+39.5)*.20,0.);c+=(c*3.+vec3(.16,.06,.02))*vec3(1.,.55,.26)*uPuerta*exp(-ha*.9-(vW.z+39.5)*.10)*.5;
    PROYECCION`,
  hierro:`c=c*.55+vec3(.012,.018,.018);`,
  planta:`c*=vec3(.62,.80,.70);c+=c*pow(max(dot(normalize(vW-cameraPosition),uMoon),0.),2.)*1.1;`,
  hiedra:`c*=vec3(.74,.92,.80);float tl=pow(max(dot(normalize(vW-cameraPosition),uMoon),0.),2.);c+=c*tl*1.2+vec3(.05,.10,.03)*tl*diffuseColor.g;`,
  tallo:`c*=.8;`,
  felina:`vec3 n0=normalize(vNormal),vd=normalize(vViewPosition);float bo=pow(1.-abs(dot(n0,vd)),3.);
    c=c*vec3(.92,1.02,1.0)+vec3(.20,.36,.36)*bo*.55;
    float dp=distance(vW,uChest),fre=uWake*6.2;
    float a=1.-abs(2.*N(vW.zy*.17+N(vW.xy*.3)*.09)-1.),b=1.-abs(2.*N(vW.xy*.31+.37+N(vW.zy*.4)*.07)-1.);
    float ve=pow(a,17.)+pow(b,24.)*.7, de=smoothstep(fre,fre-1.2,dp);
    float lat=.62+.38*sin(dp*2.6-uT*2.4)+uVoz*.75;
    c+=vec3(2.3,1.02,.28)*ve*de*lat*step(.001,uWake)+vec3(2.2,1.2,.4)*exp(-abs(dp-fre)*3.2)*step(.001,uWake)*(1.-smoothstep(.8,1.,uWake));
    c+=vec3(.9,.5,.16)*exp(-dp*1.5)*uAlien*.55;`,
  oro:`c=min(c*(1.+uConst*.35),vec3(1.45,.98,.40));`
};
// Constelaciones que proyecta el objeto sobre el piso
const PROY=`if(uConst>.001){vec3 e=vP-uGyro;float dg=length(e);vec3 d=uGyroR*(e/dg);float s=0.;
      vec3 p=d*9.,ii=floor(p),ff=fract(p)-.5;float h=h31(ii+3.);s=step(.72,h)*smoothstep(.20,.02,length(ff));p=d*17.;ii=floor(p);ff=fract(p)-.5;h=h31(ii);s+=step(.8,h)*smoothstep(.22,.03,length(ff))*.6;
      float ar=smoothstep(.016,.004,abs(d.x))+smoothstep(.012,.003,abs(d.y*.8+d.z*.6))+smoothstep(.010,.003,abs(d.z*.8-d.y*.6-.25));
      c+=(vec3(2.2,1.45,.62)*s+vec3(1.15,.62,.20)*ar*.7)*uConst*exp(-dg*.075);}`;
// Las hojas se sueltan cuando la piedra que las sostiene se deshace, y se van volando
const COMUN_V='uniform sampler2D uNoise;uniform float uDis;float N(vec2 p){return texture2D(uNoise,p).r;}\n';
const HOJA=`vec3 pie=instanceMatrix[3].xyz;vec3 qh=(instanceMatrix*vec4(transformed,1.)).xyz;float ale=fract(pie.z*7.31+pie.y*3.17);
  qh+=(sin(uT*1.1+pie.z*1.7+pie.y*.9)*.6+sin(uT*2.3+ale*40.)*.4)*vec3(.012,.004,.010)*(.3+position.y);
  float su=uDis>.0001?clamp((.03-disuelve(pie))*3.2,0.,1.):0.;
  if(su>0.){float g=su*(5.+ale*6.),c=cos(g),s=sin(g);vec3 r=qh-pie;r.xz=mat2(c,-s,s,c)*r.xz;r.yz=mat2(c,s,-s,c)*r.yz;qh=pie+r*(1.-smoothstep(.55,1.,su));
    qh+=vec3(-sign(pie.x)*(1.2+2.*ale)*su,(1.6+3.*ale)*su*su-.5*su,sin(su*6.+ale*30.)*.8*su);}
  vP=qh;vec4 mvPosition=modelViewMatrix*vec4(qh,1.);gl_Position=projectionMatrix*mvPosition;vW=(modelMatrix*vec4(qh,1.)).xyz;`;
function encantar(m,tipo,mueve){
  m.fog=false; m.toneMapped=false;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,G);
    s.vertexShader='varying vec3 vP;'+VERT_PARS+(tipo==='hiedra'?COMUN_V+DISOLVER:'')+s.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vP=transformed;
        ${tipo==='planta'&&!mueve?'if(vP.z<-31.&&vP.x>-2.){transformed.x+=3.4*uPuerta*uPuerta;transformed.y-=.9*uPuerta;}':''}
        `)
      .replace('#include <project_vertex>',tipo==='hiedra'?HOJA:'#include <project_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;'+(tipo==='oro'||tipo==='hierro'&&!mueve?'vP=vW;':''));
    s.fragmentShader='varying vec3 vP,vW;uniform mat3 uGyroR;uniform mat4 uReflM;uniform sampler2D uSil,uSombra,uRefl;uniform vec4 uSomb;uniform float uReflOn,uWake,uAlien,uVoz,uAR;uniform vec3 uChest;\n'+COMUN+NIEBLA+(mueve?DISOLVER:'')+s.fragmentShader
      .replace('#include <clipping_planes_fragment>',`float rv=uReveal+vP.z*1.+ (N(vP.zy*.035+vP.x*.03)-.5)*7.-max(vP.y,0.)*.28; if(rv<0.)discard;${mueve&&tipo!=='hiedra'?'float dv=uDis>.0001?disuelve(vP)+(N(vP.zy*1.9)-.5)*.07+(N(vP.zy*6.1)-.5)*.035:9.;if(dv<0.)discard;':''}${tipo==='piso'?'if(uAR>.5&&vP.z>-.03)discard;':''}${tipo==='planta'?'if(uAR>.5&&vP.z>-.05)discard;{float dc=distance(vW,cameraPosition);if(dc<2.1&&dc<.9+1.2*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))discard;}':''}`)
      .replace('#include <dithering_fragment>',`{vec3 c=gl_FragColor.rgb;${TIPOS[tipo].replace('PROYECCION',PROY)}
        c=niebla(c,vW);${mueve&&tipo!=='hiedra'?'c=c*(.25+.75*smoothstep(.0,.075,dv))+vec3(1.9,.72,.17)*exp(-dv*150.)+vec3(.20,.065,.018)*exp(-dv*26.);':''}c+=vec3(1.5,.78,.22)*exp(-max(rv,0.)*1.9)*step(uReveal,54.);gl_FragColor=vec4(c,1.);}`);};
  if(tipo==='oro'){const f=m.onBeforeCompile;m.onBeforeCompile=s=>{f(s);s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replaceAll('NUM_POINT_LIGHTS','0'))}} // la luz que lleva dentro alumbra el pasillo, no quema el metal
  m.customProgramCacheKey=()=>tipo+(mueve?1:0); return m;
}

/* ---------- luces ---------- */
const luna=new THREE.DirectionalLight(0xa9d3d2,2.5); luna.position.set(-10,24,-52); luna.target.position.set(0,0,-20); luna.castShadow=true;
Object.assign(luna.shadow.camera,{left:-24,right:24,top:22,bottom:-26,near:1,far:80}); luna.shadow.mapSize.set(2048,2048); luna.shadow.bias=-.0006; luna.shadow.normalBias=.05; luna.shadow.radius=3;
const hemi=new THREE.HemisphereLight(0x5f8f92,0x1a2418,1.15), faro=new THREE.PointLight(0xff9a3c,0,15,1.6), corazon=new THREE.PointLight(0xffa445,0,11,1.6), fren=new THREE.DirectionalLight(0xd9b784,.55); fren.position.set(8,7,6);
scene.add(luna,luna.target,hemi,faro,corazon,fren);

/* ---------- cielo ---------- */
const cielo=new THREE.Mesh(new THREE.SphereGeometry(300,40,24),new THREE.ShaderMaterial({uniforms:G,side:THREE.BackSide,depthWrite:false,depthTest:false,
  vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 vD;uniform float uAR;${COMUN}
  vec3 galaxia(vec3 d,vec3 e,float k,vec3 col){vec3 u=normalize(cross(e,vec3(.3,1.,.2))),v=cross(e,u);vec2 p=vec2(dot(d,u),dot(d,v)*1.55)*k;if(dot(d,e)<0.)return vec3(0.);float r=length(p),a=atan(p.y,p.x);
    float b=pow(.5+.5*cos(2.*a-5.2*log(r+.05)-uT*.06),2.2);return col*(b*exp(-r*2.5)*(.7+.6*N(p*.22))+1.8*exp(-r*r*46.));}
  void main(){vec3 d=normalize(vD);vec3 c=noche(d);
    float st=astros(d,46.,.90)+astros(d,92.,.93)*.6;c+=vec3(.85,.93,.90)*st*(.55+uCosmos*1.1)*smoothstep(-.02,.16,d.y);
    vec2 q=d.xz/(abs(d.y)+.55);float n1=N(q*.09+vec2(uT*.0011,0.)+.2),n2=N(q*.21+n1*.22-uT*.0009),n3=N(q*.52+n2*.12);
    float ne=smoothstep(.42,.80,n1*.55+n2*.32+n3*.18);
    if(uCosmos>.001){vec3 k=mix(vec3(.012,.13,.14),vec3(.34,.095,.055),smoothstep(.35,.68,n2))*ne*(.5+.9*n3)+vec3(.55,.26,.09)*pow(ne,3.)*n3*n3*.9;
      k+=galaxia(d,normalize(vec3(-.42,.86,-.55)),3.1,vec3(1.,.74,.42))+galaxia(d,normalize(vec3(.75,.42,-.45)),4.6,vec3(.45,.95,.88))+galaxia(d,normalize(vec3(-.2,.5,.9)),3.6,vec3(1.,.55,.38));
      c+=k*uCosmos*(1.-.55*smoothstep(.55,1.,d.y))*(.72+.5*N(q*1.3+n2*.2));}
    c+=vec3(.05,.09,.085)*ne*(1.-uCosmos)*.7;
    float m=dot(d,uMoon);vec3 lu=normalize(cross(uMoon,vec3(0.,1.,0.))),lv=cross(lu,uMoon);vec2 p=vec2(dot(d,lu),dot(d,lv))/.150;float r=length(p);
    float cr=.62+.62*N(p*.17+.13)-.42*smoothstep(.44,.66,N(p*.11+.61))-.14*smoothstep(.5,.7,N(p*.4));
    float di=m>0.?smoothstep(1.,.975,r):0.;vec3 ml=vec3(.80,.72,.52)*cr*(1.-.22*r*r);
    float an=m>0.?smoothstep(.02,.0,abs(r-1.32))*.22+smoothstep(.012,.0,abs(r-1.55))*.12:0.;
    c=mix(c,ml,di)+vec3(.62,.72,.60)*(exp(-max(r-1.,0.)*2.6)*.12*step(0.,m)*(1.-di)+an);
    c*=smoothstep(-6.,9.,uReveal);gl_FragColor=vec4(c,uAR>.5?uCosmos*smoothstep(.02,.30,max(c.r,max(c.g,c.b))):1.);}`}));
cielo.renderOrder=-10; cielo.frustumCulled=false; scene.add(cielo);

/* ---------- lago bajo el pasillo ---------- */
const lago=new THREE.Mesh(new THREE.PlaneGeometry(500,500).rotateX(-Math.PI/2),new THREE.ShaderMaterial({uniforms:G,
  vertexShader:`varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
  fragmentShader:`varying vec3 vW;${COMUN}${NIEBLA}
  void main(){vec3 r=vW-cameraPosition;float d=length(r);vec3 v=r/d;vec2 o=(vec2(N(vW.xz*.05+uT*.006),N(vW.xz*.05-uT*.005+.4))+vec2(N(vW.zx*.19+uT*.013),N(vW.xz*.17-uT*.012))*.6-.8)*.20;
    vec3 R=normalize(vec3(v.x+o.x,-v.y+.02,v.z+o.y));vec3 c=noche(R)*.9;c+=vec3(.8,.9,.86)*astros(normalize(R+vec3(o.x,0.,o.y)*.3),46.,.90)*uCosmos*.8;
    vec2 q=R.xz/(abs(R.y)+.55);float ne=smoothstep(.40,.72,N(q*.09+.2)*.6+N(q*.21)*.4);c+=mix(vec3(.03,.20,.20),vec3(.50,.20,.12),N(q*.21))*ne*uCosmos;
    c+=vec3(1.2,1.05,.75)*smoothstep(.978,.992,dot(R,uMoon))*.8; float hz=smoothstep(60.,230.,d);c=mix(c,noche(vec3(v.x,.02,v.z)),hz);gl_FragColor=vec4(c,1.);}`}));
lago.position.set(0,-1.25,-20); lago.visible=false; scene.add(lago);

/* ---------- partículas ---------- */
function puntos(n,vert,frag,uni={},init){const g=new THREE.BufferGeometry(),p=new Float32Array(n*3),s=new Float32Array(n*4);for(let i=0;i<n;i++){for(let k=0;k<4;k++)s[i*4+k]=Math.random();init?.(p,i)}
  g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('s',new THREE.BufferAttribute(s,4));
  const m=new THREE.ShaderMaterial({uniforms:{...G,...uni},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`attribute vec4 s;varying vec4 vS;varying float vA;uniform float uPR,uEsc,uWake;uniform vec3 uChest;${Object.entries(uni).map(([k,u])=>`uniform ${u.value.isVector3?'vec3':'float'} ${k};`).join('')}${COMUN}${DISOLVER}
      void main(){vS=s;vA=1.;vec3 p=position;float z=1.;${vert}vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(z*uEsc/max(-mv.z,.3),1.2*uPR,90.*uPR);}`,
    fragmentShader:`varying vec4 vS;varying float vA;uniform float uT,uPT;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);vec3 c;float a;${frag}if(a<.004)discard;gl_FragColor=vec4(c*a,a);}`});
  const o=new THREE.Points(g,m);o.frustumCulled=false;o.renderOrder=6;scene.add(o);return o}
const caja=(p,i)=>{p[i*3]=(Math.random()-.5)*11;p[i*3+1]=Math.random()*9;p[i*3+2]=1-Math.random()*41};
const hojas=puntos(620,`p.y=mod(p.y-uPT*(.16+s.x*.22),9.);p.x+=sin(uPT*.5+s.y*40.)*.7;p.z+=cos(uPT*.37+s.z*40.)*.6;
   float fr=uReveal+p.z;float ola=exp(-fr*fr*.05)*step(uReveal,54.);p.y+=ola*2.*s.w;p.x+=sin(uT*3.+s.x*30.)*ola;vA=(step(0.,fr)*(.22+.25*s.w)+ola)*(1.-uOpen*.7)*(1.-uDentro);z=.13+.10*s.y+ola*.16;`,
  `float an=vS.x*6.28+uPT*(vS.y-.5)*3.;q=mat2(cos(an),-sin(an),sin(an),cos(an))*q*2.;q.x*=1.+1.4*abs(sin(uPT*.9+vS.z*20.));float ho=smoothstep(.02,-.10,length(q-vec2(.38,0.))-.80)*smoothstep(.02,-.10,length(q+vec2(.38,0.))-.80);
   a=ho*vA*(1.-.45*smoothstep(.05,.0,abs(q.x)));c=mix(vec3(.55,.62,.22),vec3(1.25,.74,.25),vS.z);`,{},caja);
const luces=puntos(240,`p.y=.3+p.y*.42;p+=vec3(sin(uPT*.6+s.x*50.),sin(uPT*.8+s.y*50.)*.5,cos(uPT*.5+s.z*50.))*.9;vA=step(0.,uReveal+p.z)*(.25+.75*pow(.5+.5*sin(uT*1.8+s.w*60.),3.))*(1.-uDentro);z=.16+.12*s.x;`,
  `a=(exp(-r*r*60.)+exp(-r*r*14.)*.25)*vA*smoothstep(.5,.3,r);c=mix(vec3(1.7,1.2,.45),vec3(.7,1.5,1.1),step(.72,vS.y));`,{},caja);
const hilo=puntos(90,`float t=fract(s.x+uPT*.09);vec3 A=uCam+vec3(0.,-.95,0.);vec3 dd=uMeta-A;float L=min(length(dd),12.);p=A+normalize(dd)*L*(.10+.90*t);p.y+=sin(t*5.+uT)*.22-.35*sin(t*3.14);p.x+=sin(t*8.+uT*.8+s.y*.9)*.28;
   vA=sin(t*3.1416)*uHilo;z=.055+.06*s.z;`,`a=(exp(-r*r*50.)+exp(-r*r*14.)*.3)*vA*smoothstep(.5,.3,r);c=vec3(1.6,1.0,.38);`,{uMeta:U(OBJETO.clone()),uHilo:U(0)});
// polvo dorado que deja la piedra al disolverse
const polvo=puntos(movil?5000:11000,`float t=clamp(-disuelve(position)*2.6,0.,1.);float li=1.-t;
   p.x-=sign(p.x)*(t*(.3+2.6*s.x)+.05);p.y+=t*t*(1.+5.*s.y)-t*.4*s.z;p.z+=sin(t*5.+s.w*30.)*.7*t;p+=vec3(sin(uT*1.3+s.y*50.),cos(uT*1.1+s.x*50.),sin(uT*.9+s.z*50.))*.12*t;
   vA=uDis>.0001?smoothstep(0.,.03,t)*li*li*(.35+.65*s.w):0.;z=(.05+.10*s.z*s.z)*(1.-.4*t);if(vA<=0.)z=0.;`,
  `a=(exp(-r*r*46.)+exp(-r*r*13.)*.3)*vA*smoothstep(.5,.3,r);c=mix(vec3(1.9,.92,.30),vec3(1.1,1.0,.8),step(.7,vS.y));`,{},(p,i)=>{const l=Math.random()<.5?-1:1;p[i*3]=l<0?-5.79:5.6;p[i*3+1]=Math.random()*17.8;p[i*3+2]=-.3-Math.random()*39});
const flujo=puntos(520,`float t=fract(s.x+uT*.55);vec3 m=mix(uGyro,uChest,.5)+vec3(0.,.55,0.);p=mix(mix(uGyro,m,t),mix(m,uChest,t),t);float an=t*13.+s.y*6.28-uT*3.,rr=(.10+.26*s.z)*sin(t*3.1416);p+=vec3(cos(an)*.4,sin(an),cos(an))*rr;
   vA=uFlujo*smoothstep(0.,.1,t)*smoothstep(1.,.93,t);z=.05+.09*s.w;`,`a=(exp(-r*r*50.)+exp(-r*r*14.)*.3)*vA*smoothstep(.5,.3,r)*.34;c=mix(vec3(1.9,.85,.25),vec3(.8,1.6,1.2),step(.8,vS.y));`,{uFlujo:U(0)});
let felinaAstral; // se crea al cargar la escultura

/* ---------- aves de papel ---------- */
function aves(n,modo){const g=new THREE.InstancedBufferGeometry();
  const P=[0,0,.55, -.10,0,-.1, .10,0,-.1,  -.10,0,-.1, 0,0,-.62, .10,0,-.1,  -.05,0,.2, -1,0,-.12, -.05,0,-.22,  .05,0,.2, .05,0,-.22, 1,0,-.12];
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));const s=new Float32Array(n*4);for(let i=0;i<n*4;i++)s[i]=Math.random();g.setAttribute('s',new THREE.InstancedBufferAttribute(s,4));g.instanceCount=n;
  const u={uVuelo:U(-9),uDesde:U(0)};
  const m=new THREE.ShaderMaterial({uniforms:{...G,...u},side:THREE.DoubleSide,vertexShader:`attribute vec4 s;varying vec3 vW;varying float vL;uniform float uVuelo,uDesde;${COMUN}
   void main(){vec3 p=position;float al=sin((${modo?'uT':'uPT'}+s.x*9.)*(${modo?'3.2':'8.'}+s.y*2.));p.y+=abs(p.x)*al*.75;p.x*=1.-.22*abs(al);float k=${modo?'1.5+s.z*1.5':'.24+s.z*.22'};p*=k;
   ${modo?`float a=uT*(.045+.035*s.w)+s.x*6.283,R=22.+s.y*30.;vec3 f=vec3(-sin(a),0.,cos(a));vec3 q=vec3(4.+cos(a)*R,20.+s.z*26.+sin(uT*.3+s.w*20.)*2.,-104.+sin(a)*R);`
    :`float t=uVuelo-s.x*2.2;vec3 q=vec3((s.y-.5)*6.+sin(t*1.4+s.w*20.)*.8,1.5+s.z*3.2+max(t-1.6,0.)*max(t-1.6,0.)*.42+sin(t*2.+s.y*9.)*.25,uDesde+7.-t*7.5);vec3 f=normalize(vec3(cos(t*1.4+s.w*20.)*.15,max(t-1.6,0.)*.11,-1.));if(t<0.||t>7.)p*=0.;`}
   vec3 rg=normalize(cross(vec3(0.,1.,0.),f)),up=cross(f,rg);vW=q+rg*p.x+up*p.y+f*p.z;vL=.55+.45*al*sign(position.x+.0001);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
   fragmentShader:`varying vec3 vW;varying float vL;${COMUN}${NIEBLA}${UMBRAL}void main(){${modo?'umbral(vW);vec3 c=brumaJ(vec3(1.,.86,.70)*(.35+.75*vL),vW);':'vec3 c=niebla(vec3(1.25,1.02,.66)*(.35+.85*vL),vW);'}gl_FragColor=vec4(c,1.);}`});
  const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.u=u;scene.add(o);return o}
const bandada=aves(64,0), avesJ=aves(46,1); bandada.visible=false;

/* ---------- espiral del pecho ---------- */
const uEsp={uInt:U(0),uGolpe:U(0)};
const espiral=new THREE.Mesh(new THREE.PlaneGeometry(.56,.56),new THREE.ShaderMaterial({uniforms:{...G,...uEsp},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform float uT,uInt,uGolpe;void main(){float r=length(v);if(r>1.||uInt<.004)discard;float a=atan(v.y,v.x),s=sin(r*17.9+a-uT*(1.+uGolpe*2.));
    float l=smoothstep(.45,.98,s)*smoothstep(1.,.5,r)*smoothstep(.02,.15,r)+exp(-r*r*26.)*.8;gl_FragColor=vec4(mix(vec3(1.7,.85,.24),vec3(2.2,1.7,.9),uGolpe*.4)*l*uInt,1.);}`}));
espiral.position.copy(PECHO).addScaledVector(NORMAL_PECHO,.035); espiral.quaternion.set(.037,.663,-.033,.747); espiral.renderOrder=7; scene.add(espiral);

/* ---------- carga ---------- */
const bajado={}, disueltos=[]; // disueltos: lo que se deshace al despertar la escultura
async function traer(u){const r=await fetch('./'+u);if(!r.ok)throw Error(u+' '+r.status);const rd=r.body?.getReader();if(!rd)return r.arrayBuffer();const t=[];let n=0;
  for(;;){const{done,value}=await rd.read();if(done)break;t.push(value);n+=value.length;bajado[u]=n;$('carga').firstChild.style.width=Math.min(97,100*Object.values(bajado).reduce((a,b)=>a+b,0)/7835216)+'%'}
  const o=new Uint8Array(n);let k=0;for(const x of t){o.set(x,k);k+=x.length}return o.buffer}
const gltf=new GLTFLoader(), leer=async u=>gltf.parseAsync(await traer(u),''), modelo=async u=>(await leer(u)).scene;
let felina,hojaI,hojaD,jardin; let mezcla,hiedra; const giro=new THREE.Group(), sonido=new Sonido();
const velo=new THREE.Mesh(new THREE.PlaneGeometry(6,14),new THREE.ShaderMaterial({uniforms:G,vertexShader:`varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
  fragmentShader:`varying vec3 vW;${COMUN}${NIEBLA}void main(){if(uReveal+vW.z<0.)discard;vec3 c=vec3(.004,.012,.014)+vec3(.62,.25,.07)*exp(-length(vec2(vW.x-.1,vW.y*.45))*.9)*(.35+.65*N(vW.xy*.06+uPT*.01));gl_FragColor=vec4(niebla(c,vW),1.);}`}));
velo.position.set(.1,6.4,-40.25); pasillo.add(velo);

async function cargar(){
  G.uNoise.value=texRuido(); G.uRoca.value=texRoca(renderer.capabilities.getMaxAnisotropy()); G.uSil.value=texSiluetas();
  const [a,b,h,c]=await Promise.all([modelo('models/pasillo.glb'),modelo('models/felina.glb'),modelo('models/hiedra.glb'),leer('models/giroscopio.glb')]);
  a.updateMatrixWorld(true);
  for(const o of [...a.children].flatMap(n=>n.isMesh?[n]:[...n.children])){ if(!o.isMesh||/plant\.?(wood|leaf)/.test(o.material.name))continue; // las enredaderas anteriores ya no se usan
    const [z,mt]=[(o.name.match(/^(muro[ID]|piso|arco|mata|reja[ID]|anexo)/)||[])[1],o.material.name]; const m=o.material; o.frustumCulled=false;
    const recorte=/Palm|Wild|plantas|plant\.leaf|rejapared|Leaves|Orchid|Sepal/i.test(mt); m.transparent=false; m.alphaTest=recorte&&z!=='arco'?.42:0; m.side=recorte?THREE.DoubleSide:THREE.FrontSide; m.depthWrite=true;
    if(m.map)m.map.anisotropy=z==='piso'||/^muro/.test(z)?8:2; m.metalness=Math.min(m.metalness,.3); m.roughness=Math.max(m.roughness,.62);
    if(/^muro/.test(z))encantar(m,'piedra',true); else if(z==='piso')encantar(m,'piso'); else if(z==='arco')encantar(m,'arco'); else if(/Rusty/.test(mt)&&z!=='anexo')encantar(m,'hierro');
    else { const mm=m.clone(); o.material=encantar(mm,/Rusty/.test(mt)?'hierro':'planta',z==='anexo'); }
    if(/^(muro|anexo)/.test(z))disueltos.push(o);
    if(z==='mata')o.castShadow=true; if(/^(piso|muro|mata)/.test(z))o.receiveShadow=true;
    if(z==='piso')o.name='piso';
    if(/^reja/.test(z)){ // cada hoja gira sobre su propia bisagra
      o.material=encantar(o.material.clone(),'hierro'); o.material.side=THREE.DoubleSide; const s=z==='rejaI'?-1:1,g=new THREE.Group(),bx=s<0?-2.12:2.34; g.position.set(bx,0,-39.85); o.position.set(-bx,0,40.1); o.scale.y=.955; g.add(o);
      const med=.10-bx; for(const y of [.35,5.75,6.0,6.24,9.95,10.2]){const h=new THREE.Mesh(new THREE.BoxGeometry(Math.abs(med),.07,.06),o.material);h.position.set(med/2,y,0);g.add(h)} pasillo.add(g); s<0?hojaI=g:hojaD=g; continue }
    pasillo.add(o);
  }
  hiedra=crearHiedra({hoja:h.getObjectByProperty('isMesh',true),encantar,movil}); pasillo.add(hiedra); disueltos.push(hiedra);
  // cuerpo de piedra bajo el camino, visible cuando los muros se apartan
  const canto=new THREE.Mesh(new THREE.BoxGeometry(13.6,2.4,40.6),encantar(new THREE.MeshStandardMaterial({color:0x6d6a58,roughness:.9}),'hierro')); canto.position.set(0,-1.23,-20.4); pasillo.add(canto);

  felina=b.getObjectByProperty('isMesh',true); felina.removeFromParent(); felina.position.set(0,0,0);felina.rotation.set(0,0,0);felina.scale.set(1,1,1);
  Object.assign(felina.material,{side:THREE.FrontSide,metalness:.25,roughness:.55}); 
  { // silueta para la sombra con vida propia
    const rt=new THREE.WebGLRenderTarget(512,512),oc=new THREE.OrthographicCamera(-2.8,2.8,5.6,0,.1,30),sc=new THREE.Scene(),mb=new THREE.MeshBasicMaterial({color:0xffffff});oc.position.set(12,.1,-27.4);oc.lookAt(-10,.1,-27.4);oc.updateMatrixWorld();
    const f=new THREE.Mesh(felina.geometry,mb);f.frustumCulled=false;sc.add(f);renderer.setRenderTarget(rt);renderer.setClearColor(0,1);renderer.clear();renderer.render(sc,oc);renderer.setRenderTarget(null);rt.texture.wrapS=rt.texture.wrapT=THREE.ClampToEdgeWrapping;G.uSombra.value=rt.texture }
  encantar(felina.material,'felina'); felina.castShadow=true; felina.frustumCulled=false; pasillo.add(felina);
  { // la escultura asciende como constelación
    const pa=felina.geometry.attributes.position,n=movil?5200:7000;
    felinaAstral=puntos(n,`float e=smoothstep(s.x*.45,s.x*.45+.55,uAstral);vec3 o=p;float an=uT*.5+s.y*6.28;o+=vec3(cos(an),sin(an*1.3)*.6,sin(an))*(.05+.35*s.z*s.z);
      vec3 q=vec3(-70.,3.,-9.5)+(p-vec3(-2.1,.18,-27.4))*vec3(3.,11.5,11.5);q.y+=sin(uT*.35+p.y*.8)*.5;q.z+=sin(uT*.27+p.y)*.6;
      vec3 me=mix(o,q,.35)+vec3(6.,14.,(s.w-.5)*26.);p=mix(mix(o,me,e),mix(me,q,e),e);float gr=step(.965,s.z);
      vA=uArena*mix(0.,(.42+.58*gr)*(.7+.3*sin(uT*1.6+s.y*70.)),e)*(1.-uDentro);z=mix(.022+.03*s.w,.34+.26*s.w+gr*1.7,e);`,
      `a=(exp(-r*r*46.)+exp(-r*r*13.)*.22+step(.965,vS.z)*exp(-abs(q.x*q.y)*900.)*exp(-r*7.)*.8)*vA*smoothstep(.5,.3,r);c=mix(vec3(1.5,1.0,.46),vec3(.95,1.35,1.2),step(.7,vS.y));`,{uArena:U(0),uAstral:U(0)},
      (p,i)=>{let k;do k=Math.floor(Math.random()*pa.count);while(Math.random()>.3+.8*Math.max(0,pa.getY(k)-1.4)/4);p[i*3]=pa.getX(k);p[i*3+1]=pa.getY(k);p[i*3+2]=pa.getZ(k)}) }

  // objeto mágico: el modelo original completo, con sus proporciones, su metal y su propia animación
  { const o=c.scene; o.updateMatrixWorld(true); const caja=new THREE.Box3().setFromObject(o,true); const base=new THREE.Group();
    o.position.sub(caja.getCenter(V(0,0,0))); base.add(o); base.scale.setScalar(2/Math.max(...caja.getSize(V(0,0,0)).toArray())); giro.add(base);
    const em=new THREE.PMREMGenerator(renderer), taller=new THREE.Scene(); // reflejos para el metal: noche azul, luna y luz tibia de las ventanas
    taller.add(new THREE.Mesh(new THREE.SphereGeometry(20,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.05,.045,.03),vec3(.05,.12,.14),smoothstep(-.4,.7,n.y));c+=vec3(1.5,1.75,1.7)*smoothstep(.90,.97,dot(n,normalize(vec3(.1,.7,-1.))));
        c+=vec3(3.2,1.7,.7)*smoothstep(.86,.93,abs(n.x))*smoothstep(.45,.2,abs(n.y-.25))+vec3(1.6,1.0,.5)*smoothstep(.75,.95,dot(n,normalize(vec3(.4,.5,1.))));gl_FragColor=vec4(c,1.);}`})));
    const env=em.fromScene(taller,.02).texture; em.dispose();
    puerta=inm.puerta(encantar(new THREE.MeshStandardMaterial({color:0xd9a441,metalness:1,roughness:.32,envMap:env,envMapIntensity:1.3}),'oro')); scene.add(puerta);
    o.traverse(m=>{if(!m.isMesh)return;m.frustumCulled=false;if(!m.material.__listo){m.material.envMap=env;m.material.envMapIntensity=1.15;m.material.__listo=true;encantar(m.material,'oro')}});
    mezcla=new THREE.AnimationMixer(o); c.animations.forEach(k=>mezcla.clipAction(k).play()) }
  giro.scale.setScalar(.25); scene.add(giro);
  jardin=crearJardin({G,COMUN,NIEBLA,UMBRAL,movil}); scene.add(jardin.grupo);
  colorFinal(scene);
  await sonido.cargar(traer);
}

/* ---------- reflejo del piso mojado ---------- */
const rcam=new THREE.PerspectiveCamera(), rtR=new THREE.WebGLRenderTarget(8,8,{type:THREE.HalfFloatType}); G.uRefl.value=rtR.texture; let nCuadro=0;
const sesgo=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
function reflejo(){ const h=G.uDentro.value?-.5:.09; const ocultos=[]; const oc=o=>{if(o&&o.visible){o.visible=false;ocultos.push(o)}};
  pasillo.children.forEach(o=>o.name==='piso'&&oc(o)); oc(lago);oc(jardin.agua);oc(hilo);oc(hojas);oc(polvo);if(movil)oc(hiedra);
  const f=V(0,0,-1).applyQuaternion(cam.quaternion),u=V(0,1,0).applyQuaternion(cam.quaternion);
  rcam.position.set(cam.position.x,2*h-cam.position.y,cam.position.z); rcam.up.set(u.x,-u.y,u.z); rcam.lookAt(rcam.position.x+f.x,rcam.position.y-f.y,rcam.position.z+f.z);
  rcam.updateMatrixWorld(); rcam.projectionMatrix.copy(cam.projectionMatrix); rcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  G.uReflM.value.copy(sesgo).multiply(rcam.projectionMatrix).multiply(rcam.matrixWorldInverse);
  const on=G.uReflOn.value; G.uReflOn.value=0; cielo.position.copy(rcam.position); renderer.setRenderTarget(rtR); renderer.clear(); renderer.render(scene,rcam); renderer.setRenderTarget(null); G.uReflOn.value=on; ocultos.forEach(o=>o.visible=true) }

/* ---------- posproceso y calidad ---------- */
const FINAL={uniforms:{tDiffuse:U(null),uT:G.uT,uCong:U(0),uFlash:U(0),uNegro:U(0),uCalido:U(0)},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v;uniform sampler2D tDiffuse;uniform float uT,uCong,uFlash,uNegro,uCalido;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 q=v-.5;vec3 c=texture2D(tDiffuse,v).rgb;float ca=dot(q,q)*(.006+.012*uCong);c.r=texture2D(tDiffuse,v-q*ca).r;c.b=texture2D(tDiffuse,v+q*ca).b;
    float l=dot(c,vec3(.25,.6,.15));float cal=smoothstep(.02,.30,c.r-c.b);c=mix(c,mix(vec3(l)*vec3(.62,.98,1.06),c*1.1,cal),uCong*.85);
    c+=vec3(1.,.72,.34)*uFlash;c*=1.28;c=aces(c);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.22);
    c=mix(c,c*vec3(.94,1.01,1.03)+vec3(.006,.012,.014),1.-uCalido);c*=1.-dot(q,q)*.72;c*=1.-uNegro;c+=(fract(sin(dot(v+fract(uT),vec2(12.9898,78.233)))*43758.5453)-.5)*.018;gl_FragColor=vec4(c,1.);}`};
let composer,bloom,final_; const NOM=['ligera','media','alta']; let calidad=self.__cal??(movil?1:2), manual=self.__cal!=null, ref2=0;
function montar(){ const w=innerWidth,h=innerHeight,conCam=inm.activo==='camara',pr=conCam?Math.min(devicePixelRatio||1,1.75)*inm.escala:Math.min(devicePixelRatio||1,[1,1.4,1.75][calidad]); renderer.setPixelRatio(pr); renderer.setSize(w,h);
  if(!conCam)efectos(w,h,pr); // con la cámara de fondo no hay posproceso
  cam.aspect=w/h; cam.fov=w<h?clamp(66+14*(h/w-1.2),68,80):60; cam.updateProjectionMatrix(); G.uPR.value=pr; G.uEsc.value=h*pr/(2*Math.tan(cam.fov*Math.PI/360));
  $('bCal').textContent='Calidad: '+(manual?NOM[calidad]:'automática') }
function efectos(w,h,pr){
  composer?.dispose(); composer?.renderTarget1.dispose(); composer?.renderTarget2.dispose(); bloom?.dispose();
  composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(w*pr,h*pr,{type:THREE.HalfFloatType,samples:[0,2,4][calidad]})); composer.setPixelRatio(pr); composer.setSize(w,h);
  composer.addPass(new RenderPass(scene,cam)); bloom=null; if(calidad>0){bloom=new UnrealBloomPass(new THREE.Vector2(w,h),.42,.62,.85);composer.addPass(bloom);}
  const v=final_?.uniforms; final_=new ShaderPass(FINAL); if(v)for(const k of['uCong','uFlash','uNegro','uCalido'])final_.uniforms[k].value=v[k].value; final_.uniforms.uT=G.uT; composer.addPass(final_);
  const e=[.25,.34,.5][calidad]; rtR.setSize(Math.round(w*pr*e),Math.round(h*pr*e)); G.uReflOn.value=calidad>0?1:0 }
addEventListener('resize',()=>{if(renderer.xr.isPresenting)return;clearTimeout(montar.t);montar.t=setTimeout(montar,120)});

/* ---------- transiciones ---------- */
const tw=new Map(); const F=()=>final_.uniforms;
function a(obj,k,v,d=1,esp=0,fn=suave){const id=obj.__id??=Math.random(); tw.set(id+k,{obj,k,v,d,t:-esp,fn,de:null})}
function transiciones(dt){for(const[i,w]of tw){w.t+=dt;if(w.t<0)continue;w.de??=w.obj[w.k];const x=Math.min(1,w.t/w.d);w.obj[w.k]=w.de+(w.v-w.de)*w.fn(x);if(x>=1)tw.delete(i)}}
let citas=[]; const luego=(s,f)=>citas.push({s,f});

/* ---------- interfaz ---------- */
let tl; function decir(t,s=5){const l=$('linea');clearTimeout(tl);l.textContent=t;l.classList.toggle('on',!!t);inm.texto(t);if(t&&s)tl=setTimeout(()=>{l.classList.remove('on');inm.texto('')},s*1000)}

/* ---------- visitante ---------- */
const yo={p:V(0,1.65,.6),v:V(0,0,0),yaw:0,pitch:.03,yawT:0,pitchT:.03,paso:0}; let guia=null; const tecla={};
const R=renderer.domElement; let toque=null;
R.addEventListener('pointerdown',e=>{toque={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now()};try{R.setPointerCapture(e.pointerId)}catch{}$('panel').hidden=true;$('bMom').setAttribute('aria-expanded','false')});
R.addEventListener('pointermove',e=>{if(!toque||e.pointerId!==toque.id)return;const k=.0046*(cam.fov/70);if(guia&&!guia.fija&&Math.hypot(e.clientX-toque.x0,e.clientY-toque.y0)>14)guia=null;
  if(inm.activo==='camara'){inm.girar((e.clientX-toque.x)*k);inm.inclina=clamp(inm.inclina+(e.clientY-toque.y)*k,-1.1,1.25)}
  else if(!guia){yo.yawT+=(e.clientX-toque.x)*k;yo.pitchT=clamp(yo.pitchT+(e.clientY-toque.y)*k,-1.1,1.25)}toque.x=e.clientX;toque.y=e.clientY});
const soltar=e=>{if(!toque||e.pointerId!==toque.id)return;if(Math.hypot(e.clientX-toque.x0,e.clientY-toque.y0)<12&&performance.now()-toque.t<450)tocar(e.clientX,e.clientY);toque=null};
R.addEventListener('pointerup',soltar);R.addEventListener('pointercancel',()=>toque=null);
const ray=new THREE.Raycaster(), esf=new THREE.Sphere(V(0,0,0),.85);
function tocar(x,y){ if(estado!=='busca')return; ray.setFromCamera(new THREE.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),cam); if(apunta(ray.ray))tomar() }
const apunta=r=>{esf.center.copy(giro.position);return r.intersectsSphere(esf)&&yo.p.distanceTo(giro.position)<14};
// gatillo, pellizco o toque en pantalla dentro de VR y AR
function alTocar(rayo,pantalla){ if(estado==='busca'){if(apunta(rayo)||!pantalla&&yo.p.distanceTo(giro.position)<4.6)tomar()}else if(terminado&&!pantalla)esperarFrase() }
const mapa={ArrowUp:'w',w:'w',W:'w',ArrowDown:'s',s:'s',S:'s',a:'a',A:'a',ArrowLeft:'a',d:'d',D:'d',ArrowRight:'d'};
addEventListener('keydown',e=>{if(mapa[e.key]){tecla[mapa[e.key]]=1;e.preventDefault()}if((e.key==='e'||e.key==='E')&&!$('tomar').hidden)tomar()});
addEventListener('keyup',e=>{if(mapa[e.key])tecla[mapa[e.key]]=0});addEventListener('blur',()=>{for(const k in tecla)tecla[k]=0});
for(const[b,k]of[['bAde','w'],['bAtr','s']]){const x=$(b);x.addEventListener('pointerdown',e=>{tecla[k]=1;x.classList.add('on');try{x.setPointerCapture(e.pointerId)}catch{}});for(const n of['pointerup','pointercancel','lostpointercapture'])x.addEventListener(n,()=>{tecla[k]=0;x.classList.remove('on')});x.addEventListener('contextmenu',e=>e.preventDefault())}
function limites(p){ const abierta=G.uPuerta.value>.75;
  if(p.z>-39.1){if(G.uAR.value&&p.z>0){p.z=Math.min(p.z,8);return} p.x=clamp(p.x,-4.3,4.3);p.z=Math.min(p.z,1.2);if(!abierta)p.z=Math.max(p.z,-38.2);else if(p.z<-38.2&&Math.abs(p.x-.1)>1.6){if(yo.p.z>-38.2)p.z=-38.2;else p.x=clamp(p.x,-1.5,1.7)}
    const dx=p.x+2.1,dz=p.z+27.4,d=Math.hypot(dx,dz);if(d<1.7){p.x=-2.1+dx/d*1.7;p.z=-27.4+dz/d*1.7}}
  else{p.x=clamp(p.x,p.z<-41.5?-2.2:-1.5,p.z<-41.5?2.4:1.7);p.z=Math.max(p.z,-55.5)} }

/* ---------- historia ---------- */
let momento=1, terminado=false, estado='portada', reloj=0, tEstado=0, luz=1, conFrase=false; const ir=e=>{estado=e;tEstado=0};
const sombraHiedra=v=>{if(hiedra&&hiedra.children[0].castShadow!==v){hiedra.children.forEach(o=>o.castShadow=v);renderer.shadowMap.needsUpdate=true}};
function limpiar(){terminado=false;tw.clear();sombraHiedra(true);citas=[];guia=null;sonido.callar();for(const k of['uOpen','uDis','uCosmos','uConst','uPuerta','uDentro','uAlba','uWake','uAlien','uVoz'])G[k].value=0;G.uFar.value=2;G.uSomb.value.set(0,1.35,0,1);
  G.uMoon.value.set(.02,.56,-1).normalize();uEsp.uInt.value=uEsp.uGolpe.value=0;for(const[o,k]of[[felinaAstral,'uArena'],[felinaAstral,'uAstral'],[flujo,'uFlujo'],[hilo,'uHilo']])o.material.uniforms[k].value=0;
  bandada.visible=false;lago.visible=false;velo.visible=true;F().uCong.value=F().uFlash.value=F().uCalido.value=0;luz=1;faro.intensity=corazon.intensity=0;hojaI.rotation.y=hojaD.rotation.y=0;giro.position.copy(OBJETO);giro.visible=true;pasillo.visible=true;$('fin').classList.remove('on');$('tomar').hidden=true;conFrase=false;decir('')}
function poner(x,z,yaw=0,pitch=.03){yo.p.set(x,1.65,z);yo.v.set(0,0,0);yo.yaw=yo.yawT=yaw;yo.pitch=yo.pitchT=pitch;if(inm.activo){inm.colocar(x,z,yaw);yo.p.copy(inm.ojo)}}
function umbral(){momento=1;limpiar(); if(inm.yaEnPiso)inm.yaEnPiso=false; else poner(0,inm.ar?(innerWidth<innerHeight?3.8:2.6):.6,0,.12);G.uReveal.value=-4;F().uNegro.value=1;a(F().uNegro,'value',0,2.5);a(G.uReveal,'value',62,10,.8,x=>x*x*.4+x*.6);a(yo,'pitchT',.03,5,3);sonido.ambiente(0);sonido.soplo(9);ir('explora');
  luego(5.5,()=>decir(!inm.activo?'Mantenga presionado «Avanzar» y deslice para mirar':inm.activo==='camara'?'Cruce el arco: mantenga presionado «Avanzar»':inm.conHud?'Cruce el arco: camine o presione «Avanzar»':(inm.ar?'Cruce el arco. ':'')+(movil&&!inm.visor?'Mantenga el dedo en la pantalla para avanzar':'Avance con la palanca, o sostenga el gesto de pellizco'),7))}
function observa(){ir('busca');conFrase=true;sonido.voz('intro');sonido.ambiente(1);bandada.visible=true;bandada.u.uDesde.value=yo.p.z;bandada.u.uVuelo.value=0;a(bandada.u.uVuelo,'value',9.5,9.5,0,x=>x);luego(10,()=>bandada.visible=false);luego(15.5,()=>estado==='busca'&&decir('Siga la luz hasta el objeto dorado',5))}
function tomar(){if(estado!=='busca')return;ir('congelado');$('tomar').hidden=true;decir('');sonido.campanas();sonido.voz('pickup',.9);sonido.ambiente(2);navigator.vibrate?.(40);
  a({get l(){return luz},set l(v){luz=v}},'l',.03,1.2);a(G.uConst,'value',1,1.8,.3);a(F().uCong,'value',1,1.6);a(F().uFlash,'value',.22,.18);a(F().uFlash,'value',0,1.2,.2);
  // el tiempo vuelve cuando termina la voz
  luego(9.6,()=>{luz=.4;a(F().uCong,'value',0,3);a(G.uConst,'value',.38,4);a(G.uSomb.value,'z',1,3);a(G.uSomb.value,'x',6.5,9,1);a(uEsp.uInt,'value',.8,3);a(G.uAlien,'value',.45,6);ir('lleva');luz=1;decir('Lleve el objeto al pecho de la escultura',6)})}
function transmitir(){ir('transmite');decir('');sonido.ambiente(3);sonido.carga();const y=Math.atan2(-(PECHO.x-MIRADOR.x),-(PECHO.z-MIRADOR.z));
  guia={fija:true,p:MIRADOR.clone(),yaw:y,pitch:.33,k:1.5};a(flujo.material.uniforms.uFlujo,'value',1,.8,.5);a(uEsp.uInt,'value',1.5,1.6,.6);a(uEsp.uGolpe,'value',1,1.6,.8);
  luego(3.2,despertar)}
function despertar(){ir('habla');sonido.acorde();sonido.voz('awaken',.8);navigator.vibrate?.([60,60,120]);a(F().uFlash,'value',.16,.15);a(F().uFlash,'value',0,1.6,.16);
  a(G.uWake,'value',1,6.5);a(G.uAlien,'value',1,2);a(G.uConst,'value',0,3);a(flujo.material.uniforms.uFlujo,'value',0,2.2,1.4);a(felinaAstral.material.uniforms.uArena,'value',1,3,1);
  a(G.uSomb.value,'x',0,6);a(G.uSomb.value,'y',2.6,8);a(G.uVoz,'value',1,1,.8);a(G.uVoz,'value',0,2.5,12.5);a(uEsp.uInt,'value',.9,3,3);
  luego(3,()=>{if(guia)guia.fija=false});luego(7.5,abrir)}
function abrir(){ir('abre');lago.visible=true;sonido.ambiente(4);sonido.piedra(9);a(G.uOpen,'value',1,10.5);a(G.uDis,'value',1.3,13.5,.3,x=>x);sombraHiedra(false);a(G.uCosmos,'value',1,9,1.5);a(G.uSomb.value,'w',0,4,1);a(felinaAstral.material.uniforms.uAstral,'value',1,9,3.5);
  if(guia){a(guia,'pitch',.42,7,2);a(guia,'yaw',guia.yaw+(innerWidth<innerHeight?.13:.2),7,2);a(guia.p,'x',4.1,8,1)}
  luego(14.5,reja)}
function reja(){ir('portal');velo.visible=false;sonido.reja();a(G.uPuerta,'value',1,6,.6);a(hojaI.rotation,'y',1.75,6.5,.4);a(hojaD.rotation,'y',-1.75,6.5,.7);
  if(guia||tEstado<1){guia={fija:false,p:V(1.5,1.65,-29.5),yaw:0.04,pitch:.10,k:.62};}
  a(G.uMoon.value,'y',.30,10);luego(6,()=>decir('La reja se abrió. Crúcela',7))}
function cruzar(){ir('jardin');G.uDentro.value=1;sonido.ambiente(5);sonido.acorde();a(F().uCalido,'value',1,3);a(F().uFlash,'value',.35,.12);a(F().uFlash,'value',0,2.4,.13);decir('');luego(16,()=>{terminado=true;if(inm.activo&&!inm.conHud)decir('Portales de Leonora\n'+gatillo('A')+' para volver a soñar',0);$('fin').classList.add('on');$('andar').style.opacity=.55})}
function irA(n){sonido.iniciar();umbral();$('andar').style.opacity='';momento=n;if(n===1)return;tw.clear();citas=[];sonido.callar();F().uNegro.value=.9;a(F().uNegro,'value',0,1.2);G.uReveal.value=62;
  if(n===2){poner(.3,-13);G.uFar.value=-13}
  if(n===3){poner(.4,-29.6,-.12);G.uFar.value=-30;ir('busca');conFrase=true;sonido.ambiente(1)}
  if(n===4){poner(2.8,-25,1.35,.2);G.uFar.value=-38;ir('lleva');uEsp.uInt.value=.8;G.uAlien.value=.45;G.uConst.value=.38;G.uSomb.value.set(3,1.35,1,1);giro.position.set(2,1.4,-25.4)}
  if(n===5){poner(MIRADOR.x,MIRADOR.z,1.7,.33);G.uFar.value=-38;G.uWake.value=1;G.uAlien.value=1;felinaAstral.material.uniforms.uArena.value=1;G.uSomb.value.set(0,2.6,1,1);uEsp.uInt.value=.9;guia={fija:false,p:MIRADOR.clone(),yaw:1.7,pitch:.33,k:1};luego(.6,abrir)}}

/* ---------- ciclo ---------- */
const t1=V(0,0,0),t2=V(0,0,0),mt=new THREE.Matrix4(); let ant=performance.now(), muestras=[], cps=0;
const giroAng=d=>{let x=d%(2*Math.PI);return x>Math.PI?x-2*Math.PI:x<-Math.PI?x+2*Math.PI:x};
function simular(dt){
  reloj+=dt;tEstado+=dt;G.uT.value=reloj;G.uPT.value+=dt*luz; transiciones(dt); const ya=[];citas=citas.filter(c=>(c.s-=dt)>0||(ya.push(c),false)); ya.forEach(c=>c.f());
  // caminar
  if(inm.activo)guia=null; // en VR y AR nadie mueve la cabeza del visitante
  const libre=!(guia&&guia.fija)&&estado!=='portada'&&estado!=='congelado'&&G.uReveal.value>16; let ade=(tecla.w?1:0)-(tecla.s?1:0),lat=(tecla.d?1:0)-(tecla.a?1:0); if(guia&&!guia.fija&&(ade||lat))guia=null;
  if(inm.activo){ if(!libre)ade=lat=0; else{ade=clamp(ade+inm.palanca.ade,-1,1);lat=clamp(lat+inm.palanca.lat,-1,1)}
    yo.yaw=yo.yawT=inm.yaw;yo.p.copy(inm.ojo);const s=Math.sin(yo.yaw),c=Math.cos(yo.yaw);t1.set(-s*ade+c*lat,0,-c*ade-s*lat).multiplyScalar(1.9);yo.v.lerp(t1,1-Math.exp(-dt*9));
    if(yo.v.length()>.02){t2.copy(yo.p).addScaledVector(yo.v,dt);limites(t2);inm.mover(t2.x-yo.p.x,t2.z-yo.p.z);yo.p.copy(inm.ojo);const an=yo.paso;yo.paso+=yo.v.length()*dt;if(Math.floor(an/.75)!==Math.floor(yo.paso/.75))sonido.paso(estado==='jardin')} }
  else if(guia){const k=1-Math.exp(-dt*guia.k);yo.p.lerp(guia.p,k);yo.yawT=yo.yaw+giroAng(guia.yaw-yo.yaw)*k;yo.yaw=yo.yawT;yo.pitch=yo.pitchT=lerp(yo.pitch,guia.pitch,k);yo.v.set(0,0,0)}
  else{ if(!libre)ade=lat=0; const vel=2.9,s=Math.sin(yo.yaw),c=Math.cos(yo.yaw);t1.set(-s*ade+c*lat,0,-c*ade-s*lat).multiplyScalar(vel);yo.v.lerp(t1,1-Math.exp(-dt*4.5));t2.copy(yo.p).addScaledVector(yo.v,dt);limites(t2);yo.p.copy(t2);
    const k=1-Math.exp(-dt*13);yo.yaw+=(yo.yawT-yo.yaw)*k;yo.pitch+=(yo.pitchT-yo.pitch)*k;
    const an=yo.paso;yo.paso+=yo.v.length()*dt;if(Math.floor(an/.85)!==Math.floor(yo.paso/.85))sonido.paso(estado==='jardin') }
  if(!inm.activo){cam.position.copy(yo.p);if(!quieto)cam.position.y+=Math.sin(yo.paso*Math.PI/.85*2)*.012*Math.min(1,yo.v.length())+Math.sin(reloj*.8)*.008;cam.rotation.set(yo.pitch,yo.yaw,0,'YXZ');cam.updateMatrixWorld()}
  ojo.setFromMatrixPosition(cam.matrixWorld);ojoQ.setFromRotationMatrix(cam.matrixWorld);G.uCam.value.copy(ojo);if(estado!=='portada')G.uFar.value=Math.min(G.uFar.value,yo.p.z);
  // objeto dorado
  const v=estado==='congelado'?.25:1; mezcla?.update(dt*v*(estado==='transmite'?4:1));giro.rotation.y+=dt*v*.22; // la animación original del modelo
  if(estado==='explora'||estado==='busca'||estado==='portada'){t1.copy(OBJETO);t1.y+=Math.sin(reloj*1.4)*.1;giro.position.lerp(t1,1-Math.exp(-dt*5));giro.scale.setScalar(.25)}
  else if(estado==='congelado'){t1.set(0,.05,-1.75).applyMatrix4(cam.matrixWorld);giro.position.lerp(t1,1-Math.exp(-dt*2.2));giro.scale.setScalar(lerp(giro.scale.x,.27,dt*1.5))}
  else if(estado==='lleva'||estado==='transmite'){const pr=innerWidth<innerHeight;if(!inm.mano(t1))t1.set(pr?.13:.42,estado==='transmite'?-.42:-.36,-1.25).applyMatrix4(cam.matrixWorld);giro.position.lerp(t1,1-Math.exp(-dt*7));giro.scale.setScalar(lerp(giro.scale.x,.14,dt*3))}
  else{const an=reloj*.42;t1.set(-1.95+Math.cos(an)*2.0,3.5+Math.sin(reloj*.7)*.5+G.uOpen.value*1.6,-27.4+Math.sin(an)*2.0);giro.position.lerp(t1,1-Math.exp(-dt*1.6));giro.scale.setScalar(lerp(giro.scale.x,.27,dt))}
  G.uGyro.value.copy(giro.position);mt.makeRotationFromEuler(new THREE.Euler(reloj*.07,reloj*.11,reloj*.05));G.uGyroR.value.setFromMatrix4(mt);
  faro.position.copy(giro.position);if(estado==='explora'||estado==='busca')faro.position.add(t1.set(-.75,.75,.95)); // alumbra las plantas sin quemar lo que está detrás del objeto
  faro.intensity=(5+1.5*Math.sin(reloj*2))*(G.uReveal.value>40?1:0)*(1+G.uConst.value*1.4);
  corazon.position.copy(PECHO).addScaledVector(NORMAL_PECHO,.7);corazon.intensity=uEsp.uInt.value*(3+1.5*Math.sin(reloj*3))+G.uWake.value*3.2;
  // disparadores
  if(estado==='explora'&&!conFrase&&yo.p.z<-15.5&&G.uReveal.value>50)observa();
  const dg=yo.p.distanceTo(giro.position); $('tomar').hidden=!(estado==='busca'&&dg<4.6);
  if(estado==='lleva'&&tEstado>.8){t1.subVectors(PECHO,ojo);const d=t1.length();t1.normalize();t2.set(0,0,-1).applyQuaternion(ojoQ);if((d<5.2&&t1.dot(t2)>.72&&yo.p.x>-.6)||d<2.7)transmitir()}
  if((estado==='portal'||estado==='abre')&&yo.p.z<-40.6)cruzar();
  // guía: hilo de luz y flecha
  const meta=estado==='explora'||estado==='busca'?OBJETO:estado==='lleva'?PECHO:estado==='portal'?t2.set(.1,2,-41):null, H=hilo.material.uniforms; let fl=false;
  if(meta){H.uMeta.value.lerp(meta,.1);const d=yo.p.distanceTo(meta);H.uHilo.value=lerp(H.uHilo.value,(estado==='explora'&&G.uReveal.value<50)?0:clamp((d-2.5)/3,0,1)*.95,dt*2);t1.copy(meta).sub(ojo);const an=giroAng(Math.atan2(-t1.x,-t1.z)-yo.yaw);
    if(Math.abs(an)>.75&&tEstado>1.5&&!guia){fl=true;const r=$('rumbo');r.style.left=an>0?'12px':'auto';r.style.right=an>0?'auto':'12px';r.style.transform=an>0?'scaleX(-1)':''}}
  else H.uHilo.value=lerp(H.uHilo.value,0,dt*3); $('rumbo').classList.toggle('on',fl);
  const den=G.uDentro.value>0; const ar=G.uAR.value>0; cielo.visible=!den&&(!ar||G.uCosmos.value>.001); lago.visible=!den&&!ar&&G.uOpen.value>.001; if(puerta)puerta.visible=ar&&!den; felina.visible=!den; if(jardin){jardin.grupo.visible=!velo.visible;avesJ.visible=!velo.visible;jardin.mover(reloj)}
  pasillo.children.forEach(o=>{if(o!==felina&&o!==velo&&o!==hojaI&&o!==hojaD&&!/^arco/.test(o.name))o.visible=!den}); disueltos.forEach(o=>o.visible=!den&&G.uDis.value<.98); polvo.visible=!den&&G.uDis.value>0&&G.uDis.value<1.29; giro.visible=!den; espiral.visible=!den;
  sonido.latir(dt,{pecho:yo.p.distanceTo(PECHO),lleva:estado==='lleva'||estado==='transmite'});
}
function dibujar(){ renderer.info.reset(); nCuadro++; G.uPR.value=renderer.getPixelRatio();
  if(inm.activo)G.uReflOn.value=0; else if(calidad>0&&(calidad===2||nCuadro%2||!ref2)){reflejo();ref2=1}
  cielo.position.copy(ojo);
  if(!inm.activo){composer.render();return}
  const f=F(); colorFinal.u.uGrado.value.set(f.uCong.value,f.uFlash.value,f.uNegro.value,f.uCalido.value); const c0=renderer.xr.isPresenting&&renderer.xr.getCamera().cameras[0]; if(c0?.viewport?.w){G.uPR.value=1;G.uEsc.value=c0.viewport.w*c0.projectionMatrix.elements[5]/2}
  // dentro de una sesión, three ya dejó lista la pantalla del aparato: no hay que cambiar el destino del dibujo
  renderer.render(inm.puesto?scene:inm.previa,cam) }
function cuadro(ahora,xr){ const ms=ahora-ant;ant=ahora; if(document.hidden&&!inm.activo)return; const dt=Math.max(0,Math.min(.05,ms/1000))*(self.__vel||1); if(!inm.activo||inm.pose(xr,dt))simular(dt); dibujar();
  if(ms<400)muestras.push(ms); if(muestras.length>=80){const m=[...muestras].sort((x,y)=>x-y)[48];cps=Math.round(1000/m);muestras=[];if(inm.puesto)inm.ajustar(m);
    if(!manual&&!inm.activo&&calidad>0&&m>31&&reloj>5){calidad--;montar()} $('medida').textContent=`${cps} cuadros por segundo · ${inm.activo?'resolución '+Math.round(inm.escala*100)+'%':'calidad '+NOM[calidad]} · ${renderer.info.render.calls} trazos`} }

/* ---------- arranque ---------- */
$('entrar').onclick=()=>{sonido.iniciar();$('portada').classList.add('fuera');$('hud').classList.add('on');umbral()};
// los botones de VR y AR solo aparecen donde el dispositivo los permite
async function ofrecer(){ const d=await Inmersivo.disponibles(movil); $('bVR').hidden=!d.vr; $('bAR').hidden=!d.ar; if(d.vr||d.ar)nota('Use la cámara y el micrófono: el portal se abre al decir «sueño del pasillo». Esta página no graba ni guarda imagen ni voz.'); else $('nota').hidden=false;
  $('bVR').onclick=()=>pedir('vr'); $('bAR').onclick=()=>pedir(d.ar) }
const gatillo=a=>movil&&!inm.visor?(a==='A'?'Toque la pantalla':'toque la pantalla'):a+'priete el gatillo'; // en un teléfono con visor de cartón no hay gatillo
const nota=t=>{$('nota').textContent=t;$('nota').hidden=!t};
async function pedir(tipo){ sonido.iniciar(); const b=$(tipo==='vr'?'bVR':'bAR'); voz.preparar();
  // el micrófono se pide antes de entrar; si el permiso tardó, el navegador exige un segundo toque
  if(!esIOS&&!await voz.permiso()){b.textContent='Listo: toque otra vez';b.classList.add('otra');return}
  b.classList.remove('otra'); b.textContent=tipo==='vr'?'Entrar en VR':'Abrir en AR'; nota('');
  try{await inm.entrar(tipo)}
  catch(e){ console.warn(e); const d=`${tipo}: ${e?.name||''} ${e?.message||e}`.slice(0,140);
    if(tipo==='ar'&&movil&&!inm.visor)return conCamara(d);
    $('aviso').textContent=e?.name==='NotAllowedError'?'Falta el permiso de cámara. Actívelo en los ajustes del navegador para esta página y vuelva a intentarlo.':'Este dispositivo no pudo abrir ese modo. Puede entrar sin él.'; nota('Detalle técnico: '+d) } }
// si la realidad aumentada completa no abre en un teléfono, sigue con la cámara de fondo
async function conCamara(d){ try{await inm.entrar('camara');nota('Detalle técnico: '+d)}catch(e){$('aviso').textContent=e?.name==='NotAllowedError'?'Falta el permiso de cámara. Actívelo en los ajustes del navegador para esta página y vuelva a intentarlo.':'No se pudo abrir la cámara de este teléfono.';nota(`Detalle técnico: ${d} | ${e?.name} ${e?.message||''}`)} }
/* ---------- la frase que abre el portal ---------- */
const voz=new Voz({alOir:()=>{navigator.vibrate?.(60);$('oido').textContent='';inm.abrir()||luego2()},alEstado:(e,t)=>{ const o=$('oido'); o.dataset.e=e; if(inm.puesto||!inm.activo)return;
  const pide=(inm.activo==='ar'?'Apunte al piso y diga:\n':'Diga:\n')+'«Sueño del pasillo»', sin=inm.conHud?'':'\no '+gatillo('a');
  if(e==='negada'||e==='falla'){o.textContent=e==='negada'?'Sin permiso de micrófono':'La voz no está disponible en este aparato';decir(inm.conHud?'Toque «Abrir sin voz»':gatillo('A')+' para abrir el portal',0);$('bReintenta').hidden=e!=='negada'}
  else if(e==='prepara'){o.textContent='Preparando la voz…';decir(inm.conHud?'Preparando la voz…':'Preparando la voz…\no '+gatillo('a'),0)}
  else{ $('bReintenta').hidden=true; o.textContent=t?`Oí: «${t.slice(-60)}»`:'Escuchando…'; if(e==='escucha'||!t)decir(pide+sin,0) } }});
const luego2=()=>setTimeout(()=>{if(inm.activo&&!inm.puesto&&!inm.abrir())luego2()},200); // dijo la frase antes de que apareciera el arco
function esperarFrase(){ if(!inm.activo)return irA(1); voz.parar(); limpiar(); ir('portada'); G.uReveal.value=-4; inm.esperar(); $('fin').classList.remove('on'); $('andar').style.opacity=''; $('panel').hidden=true; $('hud').classList.add('colocando'); $('bReintenta').hidden=true; sonido.ambiente(0); sonido.escuchando(true); decir('Diga:\n«Sueño del pasillo»',0); voz.escuchar(sonido.c) }
$('bAbrir').onclick=()=>{inm.abrir()||luego2()}; $('bReintenta').onclick=()=>{voz.negada=false;voz.parar();sonido.escuchando(true);voz.escuchar(sonido.c)};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!inm.sesion)voz.parar();else if(!document.hidden&&inm.activo&&!inm.puesto&&!voz.activa&&!voz.negada)voz.escuchar(sonido.c)});
function alEntrar(tipo){ G.uAR.value=tipo==='vr'?0:1; document.body.classList.toggle('conCamara',tipo==='camara'); $('portada').classList.add('fuera'); $('hud').classList.add('on','inm'); ant=performance.now(); muestras=[]; if(tipo==='camara')montar(); esperarFrase();
  // si la sesión abrió pero el teléfono no entrega imagen ni posición, no se deja al visitante en negro
  clearTimeout(alEntrar.t); if(tipo==='ar'){ alEntrar.t=setTimeout(()=>{ if(inm.activo!=='ar'||inm.huboPose)return; decir('Mueva el teléfono despacio para reconocer el lugar',0);
    alEntrar.t=setTimeout(()=>{if(inm.activo!=='ar'||inm.huboPose||inm.visor)return; const s=inm.sesion; s?.addEventListener('end',()=>setTimeout(()=>conCamara('ar: sin posición tras 12 s'),200)); inm.salir()},7000) },5000) } }
function alSalir(){ clearTimeout(alEntrar.t); voz.parar(); sonido.escuchando(false); $('oido').textContent=''; G.uAR.value=0; muestras=[]; document.body.classList.remove('conCamara'); $('hud').classList.remove('on','inm','colocando'); $('portada').classList.remove('fuera'); limpiar(); sonido.ambiente(0); ir('portada'); poner(0,.6); G.uReveal.value=-4; F().uNegro.value=0; montar(); setTimeout(()=>{if(!inm.activo)montar()},300) }
$('bSalir').onclick=()=>inm.salir();
$('hud').querySelectorAll('button,#panel').forEach(b=>b.addEventListener('beforexrselect',e=>e.preventDefault())); // un botón no cuenta también como toque en el lugar
$('otra').onclick=()=>inm.activo?esperarFrase():irA(1); $('tomar').onclick=tomar;
$('bSon').onclick=e=>{const s=sonido.alternar();e.currentTarget.textContent=s?'Sonido':'Sin sonido';e.currentTarget.setAttribute('aria-pressed',s)};
if(document.fullscreenEnabled&&movil){$('bPan').hidden=false;$('bPan').textContent='Ampliar';$('bPan').onclick=()=>{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{$('bPan').hidden=true})}}
$('bMom').onclick=e=>{const p=$('panel');p.hidden=!p.hidden;e.currentTarget.setAttribute('aria-expanded',!p.hidden)};
$('panel').querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{$('panel').hidden=true;irA(+b.dataset.m)});
$('bCal').onclick=()=>{if(!manual){manual=true;calidad=2}else if(calidad>0)calidad--;else{manual=false;calidad=movil?1:2}montar()};
montar();
cargar().then(()=>{limpiar();G.uReveal.value=62;poner(0,.6);renderer.shadowMap.needsUpdate=true;velo.visible=false;jardin.grupo.visible=true;lago.visible=true;simular(.016);dibujar();velo.visible=true;limpiar();G.uReveal.value=-4;
  $('carga').firstChild.style.width='100%';$('entrar').hidden=false;$('carga').hidden=true;self.__listo=true;ant=performance.now();renderer.setAnimationLoop(cuadro);ofrecer()})
 .catch(e=>{console.error(e);$('aviso').textContent='No se pudo cargar la experiencia. Revise su conexión y recargue la página.'});
if(self.__prueba)self.__s={voz,inm,pedir,ojo,G,yo,irA,poner,tomar,simular,dibujar,estado:()=>estado,cam,get hojas(){return [hiedra.userData.hojas,hiedra.children[1].geometry.index.count/3]},info:()=>renderer.info.render,set guia(v){guia=v}};
