// El otro lado de la reja: lago, torre suspendida, árboles y caminantes
import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
// Une las piezas inmóviles que comparten material, para que el teléfono dibuje menos veces
function fundir(padre,salvo){const M=new Map();for(const o of [...padre.children]){if(!o.isMesh||o.isInstancedMesh||salvo.includes(o))continue;let g=o.geometry;if(!g.index){g.setIndex([...Array(g.attributes.position.count).keys()])}o.updateMatrix();g=g.clone().applyMatrix4(o.matrix);if(!M.has(o.material))M.set(o.material,[]);M.get(o.material).push([o,g])}
  for(const[m,l]of M){if(l.length<2)continue;l.forEach(([o])=>padre.remove(o));const o=new THREE.Mesh(mergeGeometries(l.map(x=>x[1])),m);o.frustumCulled=false;padre.add(o)}}
const smooth=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
export function crearJardin({G,COMUN,NIEBLA,UMBRAL,movil}){
  const grupo=new THREE.Group(), U=v=>({value:v}); let sem=11;const az=()=>(sem=(sem*16807)%2147483647)/2147483647;
  const F=COMUN+NIEBLA+UMBRAL;
  const mat=(col,{emi=0,veta=.35,extra=''}={})=>new THREE.ShaderMaterial({uniforms:{...G,uCol:U(new THREE.Color(col)),uEmi:U(emi)},side:THREE.DoubleSide,
    vertexShader:`varying vec3 vW,vN,vO;void main(){vec4 p=vec4(position,1.);vec3 n=normal;
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
      #endif
      vO=position;vW=(modelMatrix*p).xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`varying vec3 vW,vN,vO;uniform vec3 uCol;uniform float uEmi;${F}
      void main(){umbral(vW);vec3 n=normalize(vN);vec3 v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=-n;
      vec3 sol=normalize(vec3(.35,.38,-1.));float di=max(dot(n,sol),0.),la=.5+.5*dot(n,normalize(vec3(-.6,.5,.6)));float ns=N(vW.xy*.045+vW.z*.03)*.6+N(vW.zy*.17)*.4;
      vec3 b=uCol*(1.-${veta.toFixed(2)}+${(veta*2).toFixed(2)}*ns);${extra}
      b*=b;vec3 c=b*(vec3(2.3,1.15,.52)*di+vec3(.13,.26,.29)*(.35+la*.8)+vec3(.75,.27,.10)*max(-n.y,0.)*.6);
      c+=vec3(1.3,.62,.24)*pow(1.-max(dot(n,v),0.),3.)*max(dot(-v,sol)*.6+.4,0.)*.5;c+=uCol*uCol*uEmi;c=brumaJ(c,vW);gl_FragColor=vec4(c,1.);}`});
  const add=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.frustumCulled=false;grupo.add(o);return o};
  const piedra=mat('#b9a78a'), marfil=mat('#e2d2b4'), cobre=mat('#4f8f80'), oro=mat('#e0a23c',{emi:.35}), luz=mat('#ffac66',{emi:1.7}), noche_=mat('#2b4a48');
  // cielo
  const cielo=new THREE.Mesh(new THREE.SphereGeometry(420,40,24),new THREE.ShaderMaterial({uniforms:G,side:THREE.BackSide,vertexShader:`varying vec3 vW,vD;void main(){vD=position;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`varying vec3 vW,vD;${F}void main(){umbral(vW);vec3 d=normalize(vD),c=alba(d);vec3 s=normalize(vec3(.03,.235,-1.)),u=normalize(cross(s,vec3(0.,1.,0.))),w=cross(u,s);vec2 p=vec2(dot(d,u),dot(d,w))/.23;float r=length(p);
      if(d.z<0.){float a=atan(p.y,p.x);float di=smoothstep(1.,.985,r);float cr=.86+.22*N(p*.14+.2)-.2*smoothstep(.55,.75,N(p*.09+.5));vec3 m=mix(vec3(.86,.62,.36),vec3(.80,.32,.12),smoothstep(.4,-.9,p.y))*cr*cr;c=mix(c,m,di*.93);
        float an=smoothstep(.014,.0,abs(r-1.16))+smoothstep(.010,.0,abs(r-1.24))*.7+smoothstep(.02,.0,abs(r-1.20))*step(.6,fract(a*11.459))*.8+smoothstep(.012,0.,abs(r-1.62))*.4;c+=vec3(1.1,.72,.36)*an*.42;c+=vec3(1.,.42,.13)*exp(-max(r-1.,0.)*2.4)*.16*(1.-di);}
      vec2 q=d.xz/(abs(d.y)+.35);float nu=smoothstep(.45,.78,N(q*vec2(.05,.16)+uT*.0012)*.65+N(q*.23)*.35);c=mix(c,mix(vec3(.70,.25,.11),vec3(.10,.15,.16),smoothstep(.10,.50,d.y)),nu*.6*smoothstep(.03,.2,d.y));
      c+=vec3(1.,.95,.8)*(astros(d,52.,.91)+astros(d,96.,.94)*.6)*smoothstep(.34,.62,d.y);c=mix(vec3(.03,.09,.10),c,uPuerta);gl_FragColor=vec4(c,1.);}`})); cielo.frustumCulled=false; grupo.add(cielo);
  // agua
  const agua=add(new THREE.PlaneGeometry(900,900).rotateX(-Math.PI/2),new THREE.ShaderMaterial({uniforms:G,vertexShader:`varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`varying vec3 vW;uniform sampler2D uRefl;uniform mat4 uReflM;uniform float uReflOn;${F}void main(){umbral(vW);vec3 r=vW-cameraPosition;float d=length(r);vec3 v=r/d;
      vec2 o=vec2(N(vW.xz*vec2(.045,.11)+uT*.007),N(vW.xz*vec2(.05,.13)-uT*.008+.4))+.5*vec2(N(vW.xz*vec2(.16,.4)+uT*.016),N(vW.xz*vec2(.17,.42)-uT*.015))-.75;
      vec3 R=normalize(vec3(v.x+o.x*.16,-v.y+.015+abs(o.y)*.06,v.z));vec3 c=alba(R);vec3 s=normalize(vec3(.03,.235,-1.));c+=vec3(.9,.42,.15)*smoothstep(.955,.985,dot(R,s))*.55;
      if(uReflOn>.5&&uDentro>.5){vec4 p=uReflM*vec4(vW,1.);c=texture2D(uRefl,p.xy/p.w+o*vec2(.022,.05)*min(1.,14./d+.25)).rgb;}
      float f=pow(1.-max(-v.y,0.),3.);c=mix(vec3(.008,.055,.065),c,.38+.6*f);c+=vec3(1.5,.95,.5)*pow(max(o.x+.5,0.),9.)*3.*exp(-abs(vW.x-3.)*.05)*f*.4;
      c=mix(c,alba(normalize(vec3(v.x,.015,v.z))),smoothstep(90.,380.,d));c=mix(vec3(.03,.09,.10),c,uPuerta);gl_FragColor=vec4(c,1.);}`}),0,-.5,-200);
  // muelle con losas y faroles
  add(new THREE.BoxGeometry(5.8,1.5,16.2,1,1,1),mat('#b3a184',{extra:'vec2 lo=abs(fract(vec2(vW.x*.52+step(.5,fract(vW.z*.31))*.5,vW.z*.62))-.5);if(n.y>.5)b*=.55+.45*smoothstep(.49,.45,max(lo.x,lo.y));'}),.1,-.65,-48.1);
  for(let i=0;i<4;i++)for(const s of[-1,1]){const x=.1+s*2.65,z=-43-i*4.1;add(new THREE.CylinderGeometry(.05,.09,1.7,8),noche_,x,.9,z);add(new THREE.SphereGeometry(.17,14,10),luz,x,1.9,z);add(new THREE.TorusGeometry(.25,.018,6,28),oro,x,1.9,z)}
  /* ---- roca de la isla ----
     Ruido 3D para esculpirla: masa general, contrafuertes verticales, repisas y fracturas en bloques */
  const perm=new Uint8Array(512);{const p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=az()*(i+1)|0;[p[i],p[j]]=[p[j],p[i]]}for(let i=0;i<512;i++)perm[i]=p[i&255]}
  const H3=(i,j,k)=>perm[perm[perm[i&255]+(j&255)]+(k&255)]/255, S=t=>t*t*t*(t*(t*6-15)+10), mz=(a,b,t)=>a+(b-a)*t;
  const R3=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=S(x-i),v=S(y-j),w=S(z-k);return mz(mz(mz(H3(i,j,k),H3(i+1,j,k),u),mz(H3(i,j+1,k),H3(i+1,j+1,k),u),v),mz(mz(H3(i,j,k+1),H3(i+1,j,k+1),u),mz(H3(i,j+1,k+1),H3(i+1,j+1,k+1),u),v),w)*2-1};
  const fb=(x,y,z,o=4)=>{let s=0,a=.5;for(;o--;){s+=a*R3(x,y,z);x=x*2.03+7.1;y=y*2.03+3.7;z=z*2.03+1.9;a*=.5}return s}, cresta=(x,y,z,o=4)=>{let s=0,a=.5;for(;o--;){const n=1-Math.abs(R3(x,y,z));s+=a*n*n;x=x*2.07+5.3;y=y*2.07+9.1;z=z*2.07+2.7;a*=.5}return s};
  const bloques=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let a=9,b=9,id=0;for(let c=-1;c<2;c++)for(let d=-1;d<2;d++)for(let e=-1;e<2;e++){const p=i+c,q=j+d,r=k+e,dx=p+H3(p,q,r)-x,dy=q+H3(p+31,q,r)-y,dz=r+H3(p,q+57,r)-z,l=dx*dx+dy*dy+dz*dz;if(l<a){b=a;a=l;id=H3(p+11,q+5,r+3)}else if(l<b)b=l}return[Math.sqrt(b)-Math.sqrt(a),id]};
  const perfil=r=>-13.2*Math.pow(Math.max(0,1-Math.pow(r/15,2.1)),.62); // hasta dónde baja la roca a cada distancia del centro
  function geoRoca(det,isla){ let g=new THREE.IcosahedronGeometry(1,det);g.deleteAttribute('uv');g.deleteAttribute('normal');g=mergeVertices(g,1e-5);const p=g.attributes.position,ao=new Float32Array(p.count),semi=isla?0:40;
    for(let i=0;i<p.count;i++){const dx=p.getX(i),dy=p.getY(i),dz=p.getZ(i),rr=Math.hypot(dx,dz),an=Math.atan2(dz,dx);let x,y,z,h;
      if(isla){ const orilla=1+.13*fb(Math.cos(an)*1.3+3,1.7,Math.sin(an)*1.3,3)*2;
        if(dy>=0){const q=Math.min(1,Math.pow(1-dy,.62)*1.0),R=15*q*orilla;x=dx/(rr||1)*R;z=dz/(rr||1)*R;const pl=1-smooth(.62,1,q);y=1.15*pl+fb(x*.16,2.2,z*.16)*1.5*(.35+.65*smooth(.5,.8,q))-.25*q;h=.62;
          const k=smooth(.72,1,q),c=cresta(x*.22,y*.2,z*.22);x*=1+k*(c-.45)*.10;z*=1+k*(c-.45)*.10}
        else{ const t=-dy; const R=15*orilla*Math.pow(rr,.80);x=dx/(rr||1)*R;z=dz/(rr||1)*R; const picos=cresta(x*.13+9,.5,z*.13,3); y=-Math.pow(t,.92)*13.2*(.52+.78*picos)-.25;
          const ca=cresta(x*.20,y*.055,z*.20,4),[gr,id]=bloques(x*.34,y*.24,z*.34),[g2,i2]=bloques(x*.95,y*.75,z*.95),f=fb(x*.55,y*.55,z*.55,4);
          const es=y*.62+fb(x*.12,y*.1,z*.12,2)*2.2,fr=es-Math.floor(es),rep=smooth(0,.22,fr)-fr;
          const gi=-1+smooth(0,.16,gr),g3=-1+smooth(0,.14,g2);h=.5+(ca-.45)*.9+gi*.28+g3*.12+f*.35;
          const D=(ca-.45)*3.4+(id-.5)*1.5+gi*.75+(i2-.5)*.45+g3*.22+f*1.0+rep*.85, w=smooth(0,.10,t), nx=x/15,ny=y/11,nz=z/15,nl=Math.hypot(nx,ny,nz)||1;x+=nx/nl*D*w;y+=ny/nl*D*w*.75;z+=nz/nl*D*w}
      }else{ const[gr,id]=bloques(dx*1.5+semi,dy*1.5,dz*1.5),k=.8+(id-.5)*.35+cresta(dx+semi,dy,dz)*.35+fb(dx*2.5,dy*2.5+semi,dz*2.5)*.3;x=dx*k;y=dy*k;z=dz*k;h=.45+.3*smooth(0,.2,gr)}
      p.setXYZ(i,x,y,z);ao[i]=Math.max(0,Math.min(1,h))}
    g.setAttribute('hueco',new THREE.BufferAttribute(ao,1));g.computeVertexNormals();return g }
  const matRoca=()=>new THREE.ShaderMaterial({uniforms:G,vertexShader:`attribute float hueco;varying vec3 vW,vN,vO;varying float vH;void main(){vec4 p=vec4(position,1.);vec3 n=normal;vO=position;vH=hueco;
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;n=mat3(instanceMatrix)*n;vO=position*1.4+instanceMatrix[3].xyz;
      #endif
      vW=(modelMatrix*p).xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`varying vec3 vW,vN,vO;varying float vH;uniform sampler2D uRoca;${F}
      // proyección por los tres ejes: la textura nunca se estira
      vec4 tri(vec3 p,vec3 w,float k,vec3 s){vec3 a=texture2D(uRoca,p.zy*k).rgb,b=texture2D(uRoca,p.xz*k+.37).rgb,c=texture2D(uRoca,p.xy*k+.71).rgb;a.xy=a.xy*2.-1.;b.xy=b.xy*2.-1.;c.xy=c.xy*2.-1.;
        return vec4(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z,a.z*w.x+b.z*w.y+c.z*w.z);}
      void main(){umbral(vW);vec3 n0=normalize(vN),v=normalize(cameraPosition-vW);if(!gl_FrontFacing)n0=-n0;vec3 w=pow(abs(n0),vec3(4.));w/=w.x+w.y+w.z;
        vec4 g=tri(vO*vec3(1.,.8,1.),w,.085,n0),f=tri(vO,w,.31,n0);vec3 n=normalize(n0+g.xyz*.95+f.xyz*.75);float al=g.w*.6+f.w*.4;
        float man=N(vO.xz*.021+vO.y*.013)*.6+N(vO.xy*.05+.3)*.4, es=N(vec2(vO.y*.085+N(vO.xz*.012)*.35,.31+vO.x*.002));
        vec3 b=mix(vec3(.26,.265,.25),vec3(.44,.43,.37),smoothstep(.25,.75,man));b=mix(b,vec3(.42,.30,.21),smoothstep(.52,.72,es)*.55);b=mix(b,vec3(.24,.25,.24),smoothstep(.45,.25,es)*.5);
        b*=.45+.95*al;b=mix(b,vec3(.46,.47,.37),smoothstep(.60,.72,N(vO.zy*.16+vO.x*.05))*smoothstep(.45,.7,al)*.45); // líquenes
        float mu=smoothstep(.42,.78,n0.y+(al-.5)*.7+(man-.5)*.5)+smoothstep(-3.6,.6,vO.y+(N(vec2(atan(vO.z,vO.x)*1.1,vO.y*.02))-.5)*7.)*smoothstep(-.35,.45,n.y)*.75;mu=clamp(mu,0.,1.);
        b=mix(b,mix(vec3(.13,.17,.07),vec3(.30,.33,.13),f.w)*(.7+.6*man),mu);
        float oc=smoothstep(.02,.62,vH)*smoothstep(.12,.5,al+.12);oc=.22+.78*oc;
        vec3 sol=normalize(vec3(.35,.38,-1.)),lat=normalize(vec3(-.75,.42,.52));
        float di=max(dot(n,sol),0.),la=max(dot(n,lat),0.),ci=.5+.5*n.y;
        vec3 c=b*(vec3(2.5,1.2,.52)*di*smoothstep(-.2,.3,dot(n0,sol))+vec3(.56,.52,.47)*la*oc+vec3(.17,.24,.27)*ci*oc+vec3(.46,.27,.15)*max(-n.y,0.)*.36*oc);
        float hu=smoothstep(-7.,-13.,vO.y);c*=1.-.35*hu;c+=vec3(.9,.5,.25)*pow(max(dot(reflect(-v,n),sol),0.),14.)*(.10+.35*hu)*oc;
        c+=vec3(1.2,.58,.24)*pow(1.-max(dot(n0,v),0.),4.)*max(dot(-v,sol)*.6+.4,0.)*.35;c=brumaJ(c,vW);gl_FragColor=vec4(c,1.);}`});
  // isla suspendida
  const T=new THREE.Group();T.position.set(4,15,-104);grupo.add(T);const enT=(g,m,x=0,y=0,z=0)=>{const o=add(g,m,x,y,z);T.add(o);return o};
  { const g=geoRoca(movil?46:62,1), m=matRoca(); enT(g,m);
    // rocas sueltas que flotan alrededor, talladas de la misma piedra
    const n=16,o=new THREE.InstancedMesh(geoRoca(movil?7:11,0),m,n),q=new THREE.Object3D();for(let i=0;i<n;i++){const t=i*2.4+.4,R=9+az()*11;q.position.set(Math.cos(t)*R,-7.5-az()*7,Math.sin(t)*R);q.rotation.set(az()*6,az()*6,az()*6);q.scale.set(.5+az()*1.1,.4+az()*.8,.5+az()*1.1).multiplyScalar(i%5?.8:1.5);q.updateMatrix();o.setMatrixAt(i,q.matrix)}o.frustumCulled=false;T.add(o);
    // raíces que cuelgan de la orilla
    const mr=mat('#5a4a38',{veta:.5});for(let i=0;i<(movil?22:40);i++){const t=i*2.399,R=12.5-az()*6,y=perfil(R)+.6,l=2.5+az()*6,ps=[];let x=Math.cos(t)*R,z=Math.sin(t)*R;for(let k=0;k<6;k++){ps.push(new THREE.Vector3(x,y-l*k/5,z));x+=(az()-.5)*.7;z+=(az()-.5)*.7}const c=new THREE.CatmullRomCurve3(ps),u=new THREE.TubeGeometry(c,12,.075,5),P=u.attributes.position,v=new THREE.Vector3();
      for(let k=0;k<=12;k++){c.getPointAt(k/12,v);const e=1-.85*k/12;for(let j=0;j<6;j++){const w=k*6+j;P.setXYZ(w,v.x+(P.getX(w)-v.x)*e,v.y+(P.getY(w)-v.y)*e,v.z+(P.getZ(w)-v.z)*e)}}enT(u,mr)} }
  // torre
  const tor=(P,s=40)=>new THREE.LatheGeometry(P.map(p=>new THREE.Vector2(p[0],p[1])),s);
  enT(tor([[6.4,0],[6.0,1.2],[5.0,2],[4.6,9],[5.4,9.6],[5.4,10.4],[4.3,11],[3.8,20],[4.8,20.8],[4.8,21.8],[3.6,22.2],[3.4,28],[4.6,29.2],[4.6,30]]),marfil,0,1,0);
  enT(tor([[5.3,0],[4.9,1.1],[3.2,2.8],[2.0,5.4],[1.1,9],[.35,13.5],[0,16]]),cobre,0,31,0); enT(new THREE.SphereGeometry(.7,16,12),oro,0,47.4,0); enT(new THREE.TorusGeometry(1.5,.12,8,40),oro,0,48.4,0);
  for(const[a,h,e]of[[.7,13,.62],[2.7,17,.5],[4.9,8,.7]]){const x=Math.cos(a)*7.4,z=Math.sin(a)*7.4;const o=enT(tor([[3,0],[2.5,1],[2.2,h],[3,h+.7],[3,h+1.4]],24),marfil,x,.6,z);o.scale.set(e,1,e);const q=enT(tor([[3.4,0],[2.1,1.8],[1,4.4],[0,8.5]],24),cobre,x,h+2,z);q.scale.set(e,1,e);enT(new THREE.SphereGeometry(.32,10,8),oro,x,h+10.7,z)}
  { const g=new THREE.CapsuleGeometry(.42,1.1,3,8);g.scale(1,1,.35);const n=46,o=new THREE.InstancedMesh(g,luz,n),m=new THREE.Object3D();for(let i=0;i<n;i++){const a=i*.83+.3,y=3.5+i*.58,r=y<11?4.72:y<22?4.12:3.58;m.position.set(Math.cos(a)*r,y,Math.sin(a)*r);m.rotation.set(0,-a+Math.PI/2,0);m.scale.setScalar(.7+az()*.35);m.updateMatrix();o.setMatrixAt(i,m.matrix)}o.frustumCulled=false;T.add(o) }
  // escalera que nace del agua y da la vuelta a la isla
  { const n=150,o=new THREE.InstancedMesh(new THREE.BoxGeometry(3.4,.34,1.15),marfil,n),m=new THREE.Object3D();for(let i=0;i<n;i++){const t=i/n,a=1.75+t*7.4,r=21.5-6.5*t*t;m.position.set(Math.cos(a)*r,-15+t*16.4,Math.sin(a)*r);m.rotation.set(0,-a,0);m.scale.setScalar(1);m.updateMatrix();o.setMatrixAt(i,m.matrix)}o.frustumCulled=false;T.add(o) }
  // losas flotantes del muelle a la escalera
  const losas=[];for(let i=0;i<9;i++){const t=i/8;const o=add(new THREE.CylinderGeometry(1.5-.3*az(),1.0,.34,9),piedra,THREE.MathUtils.lerp(.4,.2,t)+Math.sin(i*1.4)*1.1,-.1,-58.5-t*24);o.rotation.y=az()*6;losas.push(o)}
  // esfera armilar, eco del objeto dorado
  const aros=[21,24.5,28].map((r,i)=>{const g=new THREE.Group();g.position.set(0,20,0);const o=new THREE.Mesh(new THREE.TorusGeometry(r,.2,8,movil?110:180),oro);o.frustumCulled=false;g.add(o);for(let k=0;k<3;k++){const e=new THREE.Mesh(new THREE.SphereGeometry(.75-.15*k,16,12),k?oro:luz);const a=k*2.1+i;e.position.set(Math.cos(a)*r,Math.sin(a)*r,0);e.frustumCulled=false;g.add(e)}g.rotation.set(i*.9+.5,i*.7,0);T.add(g);return g});
  // árboles de copa luminosa
  const hojas=[];const arbol=(x,z,e,col)=>{const m=mat('#d9c9ae',{veta:.45});const rama=(p,d,l,r,n)=>{const q=p.clone().addScaledVector(d,l),me=p.clone().lerp(q,.5).add(new THREE.Vector3(az()-.5,0,az()-.5).multiplyScalar(l*.22));add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p,me,q]),6,r,n>2?8:5),m);
      if(n===0){for(let i=0;i<(movil?34:52);i++){const u=az()*6.283,v=Math.acos(2*az()-1),R=e*(.55+1.7*Math.cbrt(az()));hojas.push(q.x+Math.sin(v)*Math.cos(u)*R,q.y+Math.cos(v)*R*.62,q.z+Math.sin(v)*Math.sin(u)*R,col)}return}
      const k=n>2?4:3;for(let i=0;i<k;i++){const a=i/k*6.283+az();const nd=d.clone().multiplyScalar(.75).add(new THREE.Vector3(Math.cos(a)*.72,.18+az()*.25,Math.sin(a)*.72)).normalize();rama(q,nd,l*(.62+az()*.14),r*.56,n-1)}};
    rama(new THREE.Vector3(x,-1,z),new THREE.Vector3((az()-.5)*.25,1,0).normalize(),e*3.6,e*.42,3)};
  arbol(-13,-67,1.9,0);arbol(16.5,-72,2.2,1);arbol(-27,-92,2.6,1);
  for(const[x,z,r]of[[-13,-67,5],[16.5,-72,6],[-27,-92,8]]){const g=new THREE.SphereGeometry(r,28,10);g.scale(1,.16,1);add(g,mat('#5f7350',{veta:.6}),x,-.6,z)}
  { const n=hojas.length/4,p=new Float32Array(n*3),s=new Float32Array(n*2);for(let i=0;i<n;i++){p.set(hojas.slice(i*4,i*4+3),i*3);s[i*2]=az();s[i*2+1]=hojas[i*4+3]}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('s',new THREE.BufferAttribute(s,2));
    const o=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:G,vertexShader:`attribute vec2 s;varying vec3 vW;varying vec2 vS;uniform float uEsc,uT;void main(){vS=s;vec3 p=position;p+=vec3(sin(uT*.7+p.y+s.x*9.),sin(uT*.9+p.x),cos(uT*.6+p.z))*.12;vW=p;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.42+.42*s.x)*uEsc/-m.z;}`,
      fragmentShader:`varying vec3 vW;varying vec2 vS;${F}void main(){umbral(vW);vec2 q=gl_PointCoord-.5;float a=vS.x*6.283+uT*.2;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q*2.;if(length(q-vec2(.45,0.))>.88||length(q+vec2(.45,0.))>.88)discard;
        vec3 c=mix(vec3(.62,.16,.05),vec3(.60,.40,.14),vS.y)*(.35+1.0*vS.x);c+=vec3(1.3,.75,.28)*step(.93,vS.x);gl_FragColor=vec4(brumaJ(c,vW),1.);}`}));o.frustumCulled=false;grupo.add(o) }
  // cúpulas lejanas
  for(const[x,z,r,h]of[[-70,-210,22,14],[-46,-230,12,30],[62,-220,26,12],[88,-250,16,40],[40,-240,9,26],[-105,-240,20,24]]){add(tor([[r,0],[r*.9,h*.3],[r*.55,h*.62],[r*.5,h],[r*.62,h*1.03],[r*.5,h*1.35],[r*.2,h*1.62],[0,h*2]],20),noche_,x,-1,z)}
  // los caminantes de las ventanas esperan aquí
  const sil=(k,x,z,h,vol)=>{const o=add(new THREE.PlaneGeometry(h,h),new THREE.ShaderMaterial({uniforms:{...G,k:U(k)},vertexShader:`varying vec2 v;varying vec3 vW;void main(){v=uv;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      fragmentShader:`varying vec2 v;varying vec3 vW;uniform float k;uniform sampler2D uSil;${F}void main(){umbral(vW);vec2 q=v;q.x+=sin(uT*.8+k+v.y*3.)*.008;float a=texture2D(uSil,vec2((q.x+k)*.25,q.y)).r;if(a<.5)discard;float bo=1.-smoothstep(.5,1.,texture2D(uSil,vec2((q.x+k)*.25+.004,q.y+.02)).r);
        vec3 c=vec3(.010,.028,.032)*(1.+v.y)+vec3(1.4,.66,.24)*bo*.8;gl_FragColor=vec4(brumaJ(c,vW),1.);}`}),x,h*.49-.5,z);if(vol)o.scale.x=-1;o.userData={x,z,k};return o};
  const cam=[sil(0,-6.6,-60,4.6),sil(1,8.5,-63,6.2,1),sil(3,-9.5,-64.5,5),sil(2,-4.5,-73,5.4)];
  fundir(T,[]);fundir(grupo,[cielo,agua,...losas,...cam]);
  return {grupo,agua,mover(t){cielo.position.set(0,0,-50);T.position.y=15+Math.sin(t*.35)*.7;aros.forEach((g,i)=>{g.rotation.x+=.0016*(i+1);g.rotation.y+=.0011*(3-i)});losas.forEach((o,i)=>o.position.y=-.1+Math.sin(t*.9+i*.8)*.13);cam[3].position.x=-4.5+Math.sin(t*.12)*3;cam[3].rotation.z=Math.sin(t*.7)*.03;cam[1].position.x=8.5+Math.sin(t*.1)*1.2}};
}
