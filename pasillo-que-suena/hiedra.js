// Hiedra de los muros: tallos que trepan desde el piso y cascadas que caen de las cornisas.
// Cada hoja es la hoja fotográfica del modelo original (models/hiedra.glb), acomodada una por una.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const CARA={'-1':-5.79,'1':5.60}, ALTO=17.84;                   // plano interior de cada muro y altura de la barda
const VENTANA=(z,y,m=0)=>{for(let i=0;i<5;i++){const zc=-5.05-7.6*i;if(Math.abs(z-zc)<1.72+m&&((y>4.75-m&&y<7.25+m)||(y>12.65-m&&y<14.85+m)))return zc}return null};

export function crearHiedra({hoja,encantar,movil}){
  let sem=4243; const az=()=>(sem=(sem*16807)%2147483647)/2147483647, rg=(a,b)=>a+(b-a)*az();
  const k=movil?.42:1, kt=movil?1.32:1, hojas=[], tubos=[];
  const M=new THREE.Matrix4(),X=new THREE.Vector3(),Y=new THREE.Vector3(),Z=new THREE.Vector3(),C=new THREE.Color();
  // una hoja: nace en p, mira hacia n y su punta apunta hacia t
  const poner=(p,n,t,e,luz)=>{Z.copy(n).normalize();Y.copy(t).addScaledVector(Z,-t.dot(Z)).normalize();X.crossVectors(Y,Z);
    const m=new THREE.Matrix4().makeBasis(X,Y,Z).scale(new THREE.Vector3(e*rg(.86,1.12)*(az()<.5?-1:1),e,e*rg(.7,1.5))).setPosition(p);
    // hojas maduras oscuras, brotes claros y alguna que ya va de salida
    const r=az(); if(r<.035)C.setRGB(1.15,.72,.34);else if(r<.22)C.setRGB(1.02,1.12,.62);else C.setRGB(rg(.52,.78),rg(.62,.86),rg(.50,.70)); C.multiplyScalar(luz);
    hojas.push({m,c:C.clone()})};
  const tubo=(ps,r0,r1)=>{if(ps.length<3)return;const cu=new THREE.CatmullRomCurve3(ps),n=Math.max(4,Math.round(ps.length*(movil?.4:.55))),L=movil?3:4,g=new THREE.TubeGeometry(cu,n,1,L),P=g.attributes.position,c=new THREE.Vector3();
    for(let i=0;i<=n;i++){cu.getPointAt(i/n,c);const r=r0+(r1-r0)*i/n;for(let j=0;j<=L;j++){const q=i*(L+1)+j;P.setXYZ(q,c.x+(P.getX(q)-c.x)*r,c.y+(P.getY(q)-c.y)*r,c.z+(P.getZ(q)-c.z)*r)}}tubos.push(g)};

  // tallo que trepa pegado a la piedra y rodea las ventanas
  function trepar(s,z,y,ang,largo,r,nivel,dens){ const ps=[],x0=CARA[s],paso=.15;let a=ang,off=rg(.015,.05);const giro=rg(-.02,.02);
    for(let d=0;d<largo;d+=paso){ const f=d/largo;
      a+=rg(-.17,.17)+giro-(a*(nivel?.03:.07)); const zc=VENTANA(z+Math.sin(a)*.4,y+Math.cos(a)*.4,.12); if(zc!==null)a=lerpA(a,(z>zc?1:-1)*1.5,.55);
      z+=Math.sin(a)*paso;y+=Math.cos(a)*paso; if(y>ALTO-.03||y<.04||z>-.3||z<-39)break; if(VENTANA(z,y)!==null)break;
      off=THREE.MathUtils.clamp(off+rg(-.012,.012),.012,.09); ps.push(new THREE.Vector3(x0-s*off,y,z));
      const n=dens*(1-.35*f)*k*(y<1.2?.8:1); for(let c=n;c>0;c--)if(az()<c){
        const e=rg(.17,.33)*kt*(1-.42*f)*(nivel?.9:1), prof=az(), hz=z+rg(-.24,.24), hy=y+rg(-.16,.2); if(VENTANA(hz,hy,-.12)!==null||hy>ALTO)continue;
        const p=new THREE.Vector3(x0-s*(.03+prof*.17+off),hy,hz), n_=new THREE.Vector3(-s,rg(.05,.75),rg(-.55,.55)), t=new THREE.Vector3(-s*rg(0,.35),-1,rg(-.95,.95));
        poner(p,n_,t,e,.42+.62*prof) }
      if(nivel<3&&az()<(nivel?.05:.10)&&f>.04)trepar(s,z,y,a+(az()<.5?-1:1)*rg(.45,1.15),(largo-d)*rg(.3,.65),r*(1-f)*.6+.003,nivel+1,dens*.86) }
    tubo(ps,r,Math.max(.003,r*.25)) }
  const lerpA=(a,b,t)=>a+(b-a)*t;

  // mata que se asoma por una cornisa y cuelga por su propio peso
  function cascada(s,z,y,ancho,n,largo,borde){ const x0=CARA[s];
    for(let i=0;i<n*Math.sqrt(k)*.8;i++){ const u=rg(-1,1), l=largo*(1-.55*u*u)*rg(.45,1.05), vuelo=rg(.05,.34), fz=az()*6.28; let zz=z+u*ancho; const ps=[], fa=rg(.5,1.1), de=rg(-.05,.05); let lado=1;
      ps.push(new THREE.Vector3(x0+s*borde,y+rg(.0,.04),zz),new THREE.Vector3(x0-s*vuelo*.4,y+rg(.05,.16),zz));
      for(let d=.12;d<l;d+=movil?.19:.14){ const f=d/l, x=x0-s*(vuelo*(1-.55*f)+.03+Math.sin(d*fa+fz)*.03), h=y+.05-d; zz+=de*.1+Math.sin(d*fa*1.7+fz)*.012; const p=new THREE.Vector3(x,h,zz); ps.push(p); lado=-lado;
        if(az()<.93){const e=rg(.17,.29)*kt*(1-.55*f*f)+.02, fr=az();const q=p.clone();q.x-=s*fr*.06;q.z+=lado*.035;
          poner(q,new THREE.Vector3(-s*1,rg(.15,.8),lado*rg(.0,.7)),new THREE.Vector3(-s*rg(.0,.4),-1,lado*rg(.15,1.0)),e,(.55+.45*fr)*(vuelo<.14?.72:1))} }
      tubo(ps,.009,.003) }
    // cojín de hojas sobre el borde: esconde el nacimiento de las guías
    for(let i=0;i<ancho*75*k;i++){const u=rg(-1.12,1.12),p=new THREE.Vector3(x0-s*rg(-borde,.30),y+rg(-.22,.26)*(1-.5*u*u),z+u*ancho);poner(p,new THREE.Vector3(-s*rg(.3,1),rg(.2,1),rg(-.6,.6)),new THREE.Vector3(-s*rg(.1,.8),-rg(.4,1),rg(-1,1)),rg(.18,.32)*kt,rg(.5,1.05))} }

  // dónde vive: colonias que suben (muro, z, tallos, alcance)
  for(const[s,z,n,l]of[[1,-1.4,5,12],[1,-9.3,7,15],[1,-16.6,4,8.5],[1,-24.1,7,16],[1,-32.0,4,9],[1,-38.4,6,15],[-1,-1.2,5,13],[-1,-8.6,6,13.5],[-1,-16.3,7,16],[-1,-23.6,3,6.5],[-1,-31.9,6,14.5],[-1,-38.5,5,14]])
    for(let i=0;i<n;i++)trepar(s,z+rg(-.75,.75),.05,rg(-.5,.5),l*rg(.55,1),rg(.018,.034),0,1.55);
  // y mantos que caen: en los mismos sitios que tenían los anteriores y sobre la barda
  for(const[s,z,y,a,n,l,b]of[[1,-4.2,12.86,1.15,26,4.6,.05],[-1,-20.3,12.86,1.15,28,4.8,.05],[-1,-37.6,17.86,1.5,34,6.4,.35],[1,-12.7,17.86,1.8,34,4.2,.35],[1,-28.0,17.86,2.2,40,5.2,.35],[-1,-9.0,17.86,1.6,30,4.4,.35],[1,-35.4,12.86,1.0,20,3.6,.05],[-1,-4.8,4.95,.9,14,2.0,.05]])
    cascada(s,z,y,a,n,l,b);

  const grupo=new THREE.Group(); grupo.name='hiedra';
  const mh=hoja.material; Object.assign(mh,{side:THREE.DoubleSide,alphaTest:.5,transparent:false,roughness:.5,metalness:0}); mh.map.anisotropy=4; mh.normalScale.set(.8,.8);
  const I=new THREE.InstancedMesh(hoja.geometry,encantar(mh,'hiedra',true),hojas.length); hojas.forEach((h,i)=>{I.setMatrixAt(i,h.m);I.setColorAt(i,h.c)});
  const T=new THREE.Mesh(mergeGeometries(tubos),encantar(new THREE.MeshStandardMaterial({color:0x4a3a26,roughness:.92}),'tallo',true));
  for(const o of[I,T]){o.frustumCulled=false;o.castShadow=o.receiveShadow=true;grupo.add(o)}
  grupo.userData={hojas:hojas.length}; return grupo;
}
