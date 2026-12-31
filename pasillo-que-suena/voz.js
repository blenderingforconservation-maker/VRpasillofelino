// La frase que abre el portal: "sueño del pasillo".
// Primero se usa el reconocimiento del propio teléfono (Chrome en Android, Safari en iPhone). Donde no existe o falla
// (visores como Meta Quest) escucha un modelo que corre dentro del navegador: voz-local.js. Ninguno necesita entrenarse con cada visitante.
export const FRASE='sueño del pasillo', IDIOMA='es-MX';
const limpio=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
const distancia=(a,b)=>{let f=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let d=f[0];f[0]=i;for(let j=1;j<=b.length;j++){const t=f[j];f[j]=Math.min(f[j]+1,f[j-1]+1,d+(a[i-1]===b[j-1]?0:1));d=t}}return f[b.length]};
// tolera acentos, errores del reconocedor y frases más largas ("a ver, el sueño del pasillo")
export function coincide(texto){ const meta=limpio(FRASE), p=limpio(texto).split(' '), sue=/^(suen|suey|suegn)/, pas=/^(pasi|passi|pasy)/;
  if(p.some(x=>sue.test(x))&&p.some(x=>pas.test(x)))return true;
  for(let i=0;i<p.length;i++)for(let n=2;n<=4;n++){const v=p.slice(i,i+n).join(' ');if(v.length>12&&distancia(v,meta)<=2)return true}
  return false }
export const esIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1), esVisor=/OculusBrowser|Quest|Pico|VisionOS/i.test(navigator.userAgent);

export class Voz{
  constructor({alOir,alEstado}){this.alOir=alOir;this.alEstado=alEstado;this.activa=false;this.negada=false;this.nativa=!esVisor&&(window.SpeechRecognition||window.webkitSpeechRecognition)}
  // Pide el micrófono antes de abrir AR o VR, porque ahí dentro el navegador ya no puede preguntar. Devuelve false si hace falta otro toque.
  async permiso(){ if(this.pedido||!navigator.mediaDevices?.getUserMedia)return true;
    let e='prompt';try{e=(await navigator.permissions.query({name:'microphone'})).state}catch{}
    if(e!=='granted'){try{(await navigator.mediaDevices.getUserMedia({audio:true})).getTracks().forEach(t=>t.stop())}catch(x){this.negada=x?.name==='NotAllowedError';}}
    this.pedido=true; return navigator.userActivation?navigator.userActivation.isActive:e==='granted' }
  preparar(){if(!this.nativa&&!this.negada&&!this.local){this.local=this.cargarLocal();this.local.catch(()=>{})}}
  escuchar(contexto){ if(this.activa)return; this.activa=true; this.contexto=contexto; if(this.negada)return this.alEstado('negada'); this.nativa?this.conTelefono():this.conModelo() }
  parar(){ this.activa=false; clearTimeout(this.otra); const r=this.rec; this.rec=null; if(r){r.onend=r.onresult=r.onerror=null;try{r.abort()}catch{}} this.soltarMicro() }
  acierto(){ if(!this.activa)return; this.parar(); this.alOir() }

  /* ---------- reconocimiento del teléfono ---------- */
  conTelefono(){ if(!this.activa)return; const r=this.rec=new this.nativa(); Object.assign(r,{lang:IDIOMA,interimResults:true,maxAlternatives:5,continuous:!/Android/i.test(navigator.userAgent)});
    r.onstart=()=>{this.fallos=0;this.alEstado('escucha')};
    r.onresult=e=>{let t='';for(let i=e.resultIndex;i<e.results.length;i++)for(let k=0;k<e.results[i].length;k++){const x=e.results[i][k].transcript;if(!k)t+=x+' ';if(coincide(x))return this.acierto()} if(coincide(t))return this.acierto(); this.alEstado('oido',t.trim())};
    r.onerror=e=>{ if(!this.activa)return; const c=e.error; if(c==='not-allowed'){this.rec=null;r.onend=null;this.activa=false;this.alEstado('negada');}
      else if(['network','service-not-allowed','language-not-supported'].includes(c)||(c==='audio-capture'&&(this.fallos=(this.fallos||0)+1)>2)){ r.onend=null;this.rec=null;this.nativa=null;this.conModelo() } };
    r.onend=()=>{if(this.activa)this.otra=setTimeout(()=>this.conTelefono(),250)}; // el teléfono corta solo cada pocos segundos
    try{r.start()}catch(e){this.otra=setTimeout(()=>this.conTelefono(),800)} }

  /* ---------- modelo dentro del navegador ---------- */
  cargarLocal(){ return new Promise((ok,mal)=>{ const w=new Worker(new URL('./voz-local.js',import.meta.url),{type:'module'}); w.onmessage=({data:d})=>{ if(d.listo)ok(w); else if(d.error&&!this.modeloListo)mal(Error(d.error)); else if('valor'in d){this.pensando=false;if(this.activa){if(d.valor>d.umbral||coincide(d.texto||''))this.acierto();else this.alEstado('oido','')}} }; w.onerror=e=>mal(Error(e.message||'voz')) }).then(w=>{this.modeloListo=true;return w}) }
  async conModelo(){ this.alEstado('prepara');
    try{ const micro=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}}); const m=this.micro=await micro; this.preparar(); const w=await this.local;
      if(!this.activa)return this.soltarMicro(); const c=this.contexto; await c.resume?.();
      const f=this.fuente=c.createMediaStreamSource(m), n=this.nodo=c.createScriptProcessor(2048,1,1), k=c.sampleRate/16000; let ruido=.004, voz=[], previo=[], quieto=0, hablado=0; const seg=2048/c.sampleRate;
      n.onaudioprocess=e=>{ if(!this.activa)return; const a=e.inputBuffer.getChannelData(0), N=Math.floor(a.length/k), b=new Float32Array(N); let s=0; for(let i=0;i<N;i++){const p=Math.floor(i*k),q=Math.max(p+1,Math.floor((i+1)*k));let t=0;for(let j=p;j<q;j++)t+=a[j];b[i]=t/(q-p);s+=b[i]*b[i]} s=Math.sqrt(s/N);
        const suena=s>Math.max(.008,ruido*2.6); if(!suena)ruido=ruido*.96+s*.04;else ruido=Math.min(ruido*1.004,.08); // se adapta al ruido de la sala
        if(suena||voz.length){voz.push(b);if(suena){quieto=0;hablado+=seg}else quieto+=seg} else {previo.push(b);if(previo.length>8)previo.shift()}
        if(voz.length&&(quieto>.45||voz.length*seg>4)){ if(hablado>.45&&!this.pensando){const t=[...previo,...voz],x=new Float32Array(t.reduce((l,v)=>l+v.length,0));let i=0;for(const v of t){x.set(v,i);i+=v.length} let mx=0;for(const v of x)mx=Math.max(mx,Math.abs(v)); if(mx>0)for(let j=0;j<x.length;j++)x[j]*=.7/mx; this.pensando=true;w.postMessage(x,[x.buffer])} voz=[];previo=[];quieto=hablado=0 } };
      f.connect(n);n.connect(c.destination); this.alEstado('escucha')
    }catch(e){ console.warn('voz',e); this.soltarMicro(); this.activa=false; this.alEstado(e?.name==='NotAllowedError'?'negada':'falla',String(e?.message||e)) } }
  soltarMicro(){ this.pensando=false; try{this.fuente?.disconnect();this.nodo?.disconnect()}catch{} this.fuente=this.nodo=null; this.micro?.getTracks().forEach(t=>t.stop()); this.micro=null }
}
