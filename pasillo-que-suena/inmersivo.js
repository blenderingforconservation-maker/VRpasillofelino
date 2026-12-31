// Realidad virtual y realidad aumentada.
//   'vr'      visor (WebXR): el pasillo rodea por completo al visitante
//   'ar'      teléfono Android o visor con cámaras (WebXR): un arco se abre en el piso real y se entra por él
//   'camara'  teléfonos sin WebXR, como iPhone: imagen de la cámara de fondo + sensores de giro
// El mundo nunca se mueve: lo que avanza es "rig", el carrito invisible donde va montada la cámara.
import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), ARRIBA=V(0,1,0), $=i=>document.getElementById(i);
const PISO=.09, OJOS=1.62, ANCHO=1.1, RECTO=2.0;             // altura del piso de piedra, de la mirada, y medidas del arco (metros)
const rumbo=q=>{const f=V(0,0,-1).applyQuaternion(q);if(Math.hypot(f.x,f.z)<.2)f.set(0,-Math.sign(f.y)||1,0).applyQuaternion(q);return Math.atan2(-f.x,-f.z)};

/* Fuera del recorrido normal no hay posproceso: cada material aplica por sí mismo el color final. */
export function colorFinal(raiz){ const hechos=new Set();
  raiz.traverse(o=>{ for(const m of [o.material].flat()){ if(!m||hechos.has(m)||m.userData.crudo)continue; hechos.add(m);
    const antes=m.onBeforeCompile, clave=m.customProgramCacheKey, suma=m.blending===THREE.AdditiveBlending;
    const base=clave.call(m); m.customProgramCacheKey=()=>base+'|inm'+(suma?1:0);
    m.onBeforeCompile=(s,r)=>{ antes.call(m,s,r); s.fragmentShader=s.fragmentShader.replace(/void\s+main\s*\(\s*\)/,'void principal()')+`
      uniform float uInm;uniform vec4 uGrado; // congelado, destello, negro, cálido
      void main(){principal(); if(uInm>.5){vec3 c=gl_FragColor.rgb;
        ${suma?'c*=1.28;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(.62));'
        :`float l=dot(c,vec3(.25,.6,.15));c=mix(c,mix(vec3(l)*vec3(.62,.98,1.06),c*1.1,smoothstep(.02,.30,c.r-c.b)),uGrado.x*.85);
        c+=vec3(1.,.72,.34)*uGrado.y;c*=1.28;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.22);
        c=mix(c,c*vec3(.94,1.01,1.03)+vec3(.006,.012,.014),1.-uGrado.w);`}
        c*=1.-uGrado.z; ${suma?`float k=clamp(max(c.r,max(c.g,c.b))*gl_FragColor.a,0.,1.);if(k<.0004)discard;float al=sqrt(k);gl_FragColor=vec4(c*gl_FragColor.a/al,al);` // la luz suma brillo sobre la cámara sin taparla de negro
        :'gl_FragColor.rgb=c*gl_FragColor.a;'}}}`;
      for(const k of['uInm','uGrado'])s.uniforms[k]=colorFinal.u[k]; }; m.needsUpdate=true } }) }
colorFinal.u={uInm:{value:0},uGrado:{value:new THREE.Vector4()}};

export class Inmersivo{
  constructor({renderer,scene,cam,movil,avisos}){
    Object.assign(this,{renderer,cam,movil,avisos,scene,alto:0,visor:/OculusBrowser|Quest|Pico|VisionOS/i.test(navigator.userAgent)}); this.activo=null; this.puesto=false; this.ojo=V(); this.giroOjo=new THREE.Quaternion();
    this.rig=new THREE.Group(); scene.add(this.rig); this.rig.add(cam);
    this.palanca={ade:0,lat:0}; this.mandos=[]; this.ultima=null; this.t=0; this.snap=false; this.bot={};
    renderer.xr.enabled=true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1);
    this.previa=new THREE.Scene(); this.guiaPiso(); this.letrero(scene);
    for(let i=0;i<2;i++)this.mando(i);
    renderer.xr.addEventListener('sessionend',()=>this.terminar());
  }
  get ar(){return this.activo==='ar'||this.activo==='camara'}
  get conHud(){return this.activo==='camara'||!!this.sesion?.domOverlayState}
  static async disponibles(movil){ const x=navigator.xr, si=async m=>{try{return !!(x&&await x.isSessionSupported(m))}catch{return false}};
    const[vr,ar]=await Promise.all([si('immersive-vr'),si('immersive-ar')]); return{vr,ar:ar?'ar':movil&&navigator.mediaDevices?.getUserMedia?'camara':null} }

  /* ---------- entrar y salir ---------- */
  async entrar(tipo){ if(this.activo||this.pidiendo)return; this.pidiendo=true;
    try{
      if(tipo==='camara')await this.abrirCamara();
      else{ const o={optionalFeatures:tipo==='ar'&&!this.visor?['local-floor']:['local-floor','hand-tracking']};
        if(tipo==='ar'){o.optionalFeatures.push('hit-test','dom-overlay');o.domOverlay={root:$('hud')}}
        this.renderer.xr.setFramebufferScaleFactor(this.movil?.85:1);
        const s=await navigator.xr.requestSession('immersive-'+tipo,o); this.sesion=s;
        // Chrome reciente anuncia capas de proyección que muchos teléfonos no completan: se usa siempre la capa clásica
        const D=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(s),'renderState'); if(D?.get)try{Object.defineProperty(s,'renderState',{configurable:true,get(){const r=D.get.call(s);return{baseLayer:r.baseLayer,depthNear:r.depthNear,depthFar:r.depthFar,layers:undefined}}})}catch{}
        const piso=await s.requestReferenceSpace('local-floor').then(()=>true,()=>false); this.alto=piso?0:1.5; this.renderer.xr.setReferenceSpaceType(piso?'local-floor':'local');
        await this.renderer.xr.setSession(s);
        if(tipo==='ar'&&s.requestHitTestSource)s.requestReferenceSpace('viewer').then(v=>s.requestHitTestSource({space:v})).then(h=>this.sonda=h).catch(()=>{}) }
      this.activo=tipo; this.puesto=this.huboPose=false; if(tipo==='camara')this.alto=0; this.t=0; this.escala=1; this.ultima=null; this.sostiene=null; this.rig.position.set(0,0,0); this.rig.rotation.set(0,0,0); colorFinal.u.uInm.value=1; this.renderer.setClearColor(0,tipo==='vr'?1:0); this.avisos.inicio(tipo);
    }catch(e){ this.video?.srcObject?.getTracks().forEach(t=>t.stop()); this.video?.remove(); this.video=null; const s=this.sesion; this.sesion=null; await s?.end?.().catch(()=>{}); throw e }finally{this.pidiendo=false} }
  // si el aparato no alcanza la fluidez necesaria, baja la resolución por pasos (ms: duración típica de un cuadro)
  ajustar(ms){ if(ms<(this.activo==='vr'?17:38)||this.escala<.56)return; this.escala*=.86; if(this.activo==='camara')this.avisos.escala() }
  salir(){ if(this.activo==='camara')this.terminar(); else this.sesion?.end() }
  terminar(){ if(!this.activo)return; this.sonda=null; this.sesion=null; this.activo=null; this.puesto=false; this.marca.visible=false; this.texto(''); this.video?.srcObject?.getTracks().forEach(t=>t.stop()); this.vigilia?.release().catch(()=>{}); this.vigilia=null; this.video?.remove(); this.video=null;
    removeEventListener('deviceorientation',this.oir); this.rig.position.set(0,0,0); this.rig.rotation.set(0,0,0); this.palanca.ade=this.palanca.lat=0; colorFinal.u.uInm.value=0; this.renderer.setClearColor(0,1); this.avisos.fin() }
  async abrirCamara(){ // iPhone pide los dos permisos, y el de los sensores tiene que ir primero
    navigator.wakeLock?.request('screen').then(w=>{if(this.activo==='camara'||this.pidiendo)this.vigilia=w;else w.release()}).catch(()=>{}); // que la pantalla no se apague mientras se mira alrededor
    this.sensor=null; const D=window.DeviceOrientationEvent; if(D?.requestPermission)await D.requestPermission().catch(()=>{});
    const f=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
    const v=this.video=document.createElement('video'); Object.assign(v,{muted:true,playsInline:true,autoplay:true,id:'camara',srcObject:f}); v.setAttribute('playsinline',''); document.body.prepend(v); await v.play().catch(()=>{});
    const e=new THREE.Euler(),g=new THREE.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2),z=V(0,0,1),r=Math.PI/180;
    this.oir=o=>{if(o.beta==null)return;const ang=(screen.orientation?.angle??window.orientation??0)*r;e.set(o.beta*r,o.alpha*r,-o.gamma*r,'YXZ');(this.sensor??=new THREE.Quaternion()).setFromEuler(e).multiply(g).multiply(new THREE.Quaternion().setFromAxisAngle(z,-ang))};
    addEventListener('deviceorientation',this.oir); this.inclina=0 }

  /* ---------- controles, manos y toques ---------- */
  mando(i){ const c=this.renderer.xr.getController(i); this.rig.add(c);
    const raya=new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0,0,-.05),V(0,0,-1.3)]),new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
    raya.geometry.setAttribute('color',new THREE.Float32BufferAttribute([.95,.72,.32,.9,.95,.72,.32,0],4)); raya.material.userData.crudo=true; raya.visible=false; c.add(raya); const m={c,raya,fuente:null}; this.mandos.push(m);
    c.addEventListener('connected',e=>{m.fuente=e.data;raya.visible=e.data.targetRayMode==='tracked-pointer'});
    c.addEventListener('disconnected',()=>{m.fuente=null;raya.visible=false;if(this.sostiene===m)this.sostiene=null;if(this.ultima===m)this.ultima=null});
    c.addEventListener('selectstart',e=>{m.fuente=e.data||m.fuente;this.sostiene=m;this.desde=this.t}); c.addEventListener('selectend',()=>{if(this.sostiene===m)this.sostiene=null});
    c.addEventListener('select',()=>{ if(!this.activo)return; if(!this.puesto){if(!this.conHud)this.abrir();return} if(this.t-this.desde>.45)return;
      this.ultima=m; const q=new THREE.Quaternion().setFromRotationMatrix(c.matrixWorld); this.avisos.toque(new THREE.Ray(V().setFromMatrixPosition(c.matrixWorld),V(0,0,-1).applyQuaternion(q)),this.ar&&m.fuente?.targetRayMode==='screen') }) }
  // punto donde flota el objeto cuando se lleva en la mano; null si no hay control ni mano
  mano(v){ const vale=m=>m?.fuente&&m.fuente.targetRayMode==='tracked-pointer', m=vale(this.ultima)?this.ultima:this.mandos.find(vale); return m?v.set(0,.17,-.16).applyMatrix4(m.c.matrixWorld):null }
  leerMandos(){ const p=this.palanca; p.ade=p.lat=0; if(!this.sesion)return; let giro=0; const z=x=>Math.abs(x)>.18?x:0;
    for(const s of this.sesion.inputSources){ const g=s.gamepad; if(!g||s.hand)continue; const x=z((g.axes.length>3?g.axes[2]:g.axes[0])||0),y=z((g.axes.length>3?g.axes[3]:g.axes[1])||0);
      p.ade-=y; if(s.handedness==='left')p.lat+=x; else giro+=x;
      const id=s.handedness, b=!!g.buttons[5]?.pressed; if(b&&!this.bot[id]&&this.puesto)this.avisos.siguiente(); this.bot[id]=b }
    // sin palancas (manos, visores sencillos): sostener el gesto hace caminar hacia donde se mira
    const h=this.sostiene; if(h&&h.fuente&&!(h.fuente.gamepad?.axes.length>1&&!h.fuente.hand)&&!(this.ar&&h.fuente.targetRayMode==='screen')&&this.t-this.desde>.45)p.ade=1;
    p.ade=THREE.MathUtils.clamp(p.ade,-1,1); p.lat=THREE.MathUtils.clamp(p.lat,-1,1);
    if(Math.abs(giro)<.4)this.snap=false; else if(Math.abs(giro)>.7&&!this.snap){this.snap=true;this.girar(-Math.sign(giro)*Math.PI/6)} }

  /* ---------- posición ---------- */
  sincronizar(){ this.rig.updateMatrixWorld(true); this.ojo.setFromMatrixPosition(this.cam.matrixWorld); this.giroOjo.setFromRotationMatrix(this.cam.matrixWorld) }
  get yaw(){return rumbo(this.giroOjo)}
  girar(a){ const o=this.ojo.clone(); this.rig.rotation.y+=a; this.sincronizar(); this.rig.position.x+=o.x-this.ojo.x; this.rig.position.z+=o.z-this.ojo.z; this.sincronizar() }
  mover(x,z){ this.rig.position.x+=x; this.rig.position.z+=z; this.sincronizar() }
  colocar(x,z,yaw){ this.rig.position.y=PISO+this.alto; this.sincronizar(); this.girar(yaw-this.yaw); this.mover(x-this.ojo.x,z-this.ojo.z) }
  // lee la cabeza en cada cuadro; devuelve true cuando la historia puede correr
  pose(cuadro,dt){ this.t+=dt; const c=this.cam;
    if(this.activo==='camara'){ c.position.set(0,OJOS,0); if(this.sensor)c.quaternion.slerp(this.sensor,1-Math.exp(-dt*22)); else c.quaternion.setFromEuler(new THREE.Euler(this.inclina,0,0)); this.sincronizar();
      if(!this.puesto){if(this.sensor&&!this.huboPose){this.huboPose=true;c.quaternion.copy(this.sensor);this.sincronizar()}this.adelante()} }
    else{ const e=this.renderer.xr.getReferenceSpace(), p=cuadro&&e&&cuadro.getViewerPose(e); if(!p){this.sincronizar();return this.puesto}
      if(this.escala<1)for(const v of p.views)v.requestViewportScale?.(this.escala);
      c.position.copy(p.transform.position); c.quaternion.copy(p.transform.orientation); this.huboPose=true; this.sincronizar(); this.leerMandos();
      if(!this.puesto){ if(this.activo==='vr')this.adelante(); else this.buscarPiso(cuadro,e) } }
    this.moverLetrero(dt); return this.puesto }
  // VR y cámara: el contorno del arco espera frente al visitante hasta que diga la frase
  adelante(){ const d=this.activo==='camara'&&innerWidth<innerHeight?3.8:2.6,y=this.yaw,o=this.ojo,p=V(o.x-Math.sin(y)*d,-this.alto,o.z-Math.cos(y)*d); this.situar(p) }
  situar(p){ const m=this.marca,h=this.ojo; if(m.visible)m.position.lerp(p,.2);else m.position.copy(p); m.rotation.y=Math.atan2(h.x-m.position.x,h.z-m.position.z); m.visible=true; this.brillo.opacity=.78+.2*Math.sin(this.t*2.6); this.previa.add(this.cartel) }
  abrir(){ if(!this.activo||this.puesto||!this.marca.visible)return false; if(this.activo==='ar')this.fijar(); else{this.marca.visible=false;this.comenzar()} return true }
  esperar(){ this.puesto=false; this.marca.visible=false; this.rig.position.set(0,0,0); this.rig.rotation.set(0,0,0) }
  comenzar(){ this.puesto=true; this.scene.add(this.cartel); this.avisos.listo() }

  /* ---------- AR: dónde se abre el portal ---------- */
  buscarPiso(cuadro,esp){ const h=this.ojo, f=V(0,0,-1).applyQuaternion(this.giroOjo); let p=null;
    if(this.sonda)for(const r of cuadro.getHitTestResults(this.sonda)){const q=r.getPose(esp);if(!q)continue;const m=q.transform.matrix;if(m[5]>.8&&m[13]<h.y-.7&&m[13]>h.y-2.3){p=V(m[12],m[13],m[14]);break}}
    if(!p){ const y=this.alto?h.y-1.45:Math.min(0,h.y-.9), t=f.y<-.15?Math.min((h.y-y)/-f.y,8):0; p=t?h.clone().addScaledVector(f,t):h.clone().addScaledVector(V(-Math.sin(this.yaw),0,-Math.cos(this.yaw)),2.4); p.y=y }
    const d=V(p.x-h.x,0,p.z-h.z), l=d.length(); if(l<1.2){d.copy(l>.05?d.divideScalar(l):V(-Math.sin(this.yaw),0,-Math.cos(this.yaw)));p.x=h.x+d.x*1.2;p.z=h.z+d.z*1.2}
    this.situar(p) }
  fijar(){ const p=this.marca.position.clone(), a=-this.marca.rotation.y; this.marca.visible=false; this.rig.rotation.y=a; p.applyAxisAngle(ARRIBA,a); this.rig.position.set(-p.x,PISO-p.y,-p.z); this.sincronizar(); this.yaEnPiso=true; this.comenzar() }
  guiaPiso(){ const g=this.marca=new THREE.Group(), m=this.brillo=new THREE.MeshBasicMaterial({color:0xe9c477,transparent:true,opacity:.85,side:THREE.DoubleSide});
    g.add(new THREE.Mesh(new THREE.RingGeometry(.28,.33,48).rotateX(-Math.PI/2),m),new THREE.Mesh(new THREE.RingGeometry(.10,.115,32).rotateX(-Math.PI/2),m),new THREE.Mesh(new THREE.TubeGeometry(arco(ANCHO),90,.028,8),m)); g.visible=false; this.previa.add(g) }
  // el arco dorado y la "pared" invisible que oculta el pasillo a quien lo mira desde fuera
  puerta(materialOro){ const g=new THREE.Group(), s=new THREE.Shape([[-40,-30],[40,-30],[40,40],[-40,40]].map(p=>new THREE.Vector2(...p)));
    const h=new THREE.Path(); h.moveTo(-ANCHO,PISO-.02); h.lineTo(ANCHO,PISO-.02); h.lineTo(ANCHO,PISO+RECTO); h.absarc(0,PISO+RECTO,ANCHO,0,Math.PI,false); h.closePath(); s.holes.push(h);
    const tapa=new THREE.Mesh(new THREE.ShapeGeometry(s,40),new THREE.MeshBasicMaterial({colorWrite:false})); tapa.material.userData.crudo=true; tapa.renderOrder=-100; tapa.frustumCulled=false; g.add(tapa);
    const add=(q,x=0,y=0,z=0)=>{const o=new THREE.Mesh(q,materialOro);o.position.set(x,y+PISO,z);o.frustumCulled=false;g.add(o)};
    add(new THREE.TubeGeometry(arco(ANCHO+.04),120,.062,12)); add(new THREE.TubeGeometry(arco(ANCHO+.19),120,.026,8)); const cima=RECTO+ANCHO+.11;
    for(let i=0;i<=12;i++){const a=i/12*Math.PI;add(new THREE.SphereGeometry(i===6?.13:.045,18,12),Math.cos(a)*(ANCHO+.115),RECTO+Math.sin(a)*(ANCHO+.115),.01)}
    add(new THREE.TorusGeometry(.24,.016,8,40),0,cima); for(const x of[-1,1]){add(new THREE.CylinderGeometry(.13,.17,.14,20),x*(ANCHO+.10),.07);add(new THREE.SphereGeometry(.07,16,12),x*(ANCHO+.10),RECTO)}
    g.visible=false; return g }

  /* ---------- letrero que acompaña la mirada (dentro del visor no se ve la interfaz de la página) ---------- */
  letrero(scene){ const l=this.lienzo=document.createElement('canvas'); l.width=1024; l.height=320; this.tex=new THREE.CanvasTexture(l); this.cartel=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.469),new THREE.MeshBasicMaterial({map:this.tex,transparent:true,opacity:0,depthTest:false,depthWrite:false,toneMapped:false}));
    this.cartel.material.userData.crudo=true; this.cartel.renderOrder=50; this.cartel.frustumCulled=false; this.cartel.visible=false; scene.add(this.cartel); this.ver=0 }
  texto(t){ this.ver=t&&this.activo&&!this.conHud?1:0; if(!this.ver)return; const c=this.lienzo.getContext('2d'), W=1024, H=320; c.clearRect(0,0,W,H); c.font="600 58px 'Cormorant Garamond',Georgia,serif"; c.textAlign='center'; c.textBaseline='middle';
    const L=[]; for(const trozo of t.split('\n')){let s='';for(const p of trozo.split(' ')){const n=s?s+' '+p:p;if(c.measureText(n).width>W-120&&s){L.push(s);s=p}else s=n}L.push(s)}
    const y0=H/2-(L.length-1)*33; c.shadowColor='#041012'; c.shadowBlur=22; c.fillStyle='#f3ead8'; for(let k=0;k<2;k++)L.forEach((s,i)=>c.fillText(s,W/2,y0+i*66)); this.tex.needsUpdate=true }
  moverLetrero(dt){ const c=this.cartel, m=c.material; m.opacity+=(this.ver-m.opacity)*Math.min(1,dt*5); const era=c.visible; c.visible=m.opacity>.01; if(!c.visible)return;
    const y=this.yaw, d=V(-Math.sin(y)*1.9,-.32,-Math.cos(y)*1.9).add(this.ojo); era?c.position.lerp(d,1-Math.exp(-dt*3.2)):c.position.copy(d); c.lookAt(this.ojo) }
}
function arco(r){const p=[];for(let i=0;i<8;i++)p.push(V(-r,RECTO*i/8,0));for(let i=0;i<=24;i++){const a=Math.PI*(1-i/24);p.push(V(Math.cos(a)*r,RECTO+Math.sin(a)*r,0))}for(let i=7;i>=0;i--)p.push(V(r,RECTO*i/8,0));return new THREE.CatmullRomCurve3(p)}
