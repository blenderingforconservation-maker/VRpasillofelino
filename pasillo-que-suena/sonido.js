// Ambiente generado en vivo + las tres narraciones originales
const N=m=>440*2**((m-69)/12);
const ACORDES=[[38,45,50,57,64],[38,45,53,57,64],[36,48,55,62,71],[41,48,55,60,67],[43,50,59,62,69],[45,52,57,61,68]], CAMP=[[74,77,81,86],[74,77,81,84,88],[79,83,86,90],[77,81,84,88],[79,83,86,90,93],[81,85,88,92,95]];
export class Sonido{
  constructor(){this.buf={};this.crudo={};this.on=true;this.m=0;this.cron=0;this.lat=0}
  async cargar(traer){await Promise.all([['intro','intro'],['pickup','objeto-magico'],['awaken','audio_escultura']].map(async([k,f])=>{try{this.crudo[k]=await traer(`audios/${f}.mp3`)}catch(e){console.warn('audio',f,e)}}))}
  iniciar(){ if(this.c){this.c.resume();return} const C=window.AudioContext||window.webkitAudioContext;if(!C)return;this.ruta(); const c=this.c=new C();c.resume();
    this.sal=c.createGain();this.sal.gain.value=this.on?1:0;const co=c.createDynamicsCompressor();this.sal.connect(co).connect(c.destination);
    const n=c.sampleRate*3.6|0,ir=c.createBuffer(2,n,c.sampleRate);for(let k=0;k<2;k++){const d=ir.getChannelData(k);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**2.6}
    this.rev=c.createConvolver();this.rev.buffer=ir;const rg=c.createGain();rg.gain.value=.55;this.rev.connect(rg).connect(this.sal);
    this.amb=c.createGain();this.amb.gain.value=.0;this.amb.connect(this.sal);this.amb.connect(this.rev);
    this.fil=c.createBiquadFilter();this.fil.type='lowpass';this.fil.frequency.value=520;this.fil.Q.value=.6;this.fil.connect(this.amb);
    this.vo=ACORDES[0].map((m,i)=>{const g=c.createGain();g.gain.value=[.10,.07,.05,.045,.03][i];g.connect(this.fil);return[-4,5].map(ds=>{const o=c.createOscillator();o.type=i<2?'triangle':'sawtooth';o.frequency.value=N(m);o.detune.value=ds+i;const q=c.createGain();q.gain.value=i<2?.8:.28;o.connect(q).connect(g);o.start();return o})});
    const L=c.sampleRate*4,rb=this.ruido=c.createBuffer(1,L,c.sampleRate),d=rb.getChannelData(0);let b=0;for(let i=0;i<L;i++){b=.97*b+.03*(Math.random()*2-1);d[i]=b*6}
    const w=c.createBufferSource();w.buffer=rb;w.loop=true;const wf=this.vf=c.createBiquadFilter();wf.type='bandpass';wf.frequency.value=380;wf.Q.value=.8;const wg=c.createGain();wg.gain.value=.05;w.connect(wf).connect(wg).connect(this.amb);w.start();
    const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=.07;lg.gain.value=170;lfo.connect(lg).connect(wf.frequency);lfo.start();
    this.amb.gain.linearRampToValueAtTime(.62,c.currentTime+5);
    for(const k in this.crudo)c.decodeAudioData(this.crudo[k].slice(0),b=>this.buf[k]=b,()=>{}) }
  // iPhone: 'playback' suena aunque el teléfono esté en silencio, pero no deja usar el micrófono; por eso cambia mientras se escucha la frase
  ruta(){try{if(navigator.audioSession)navigator.audioSession.type=this.oyendo?'play-and-record':'playback'}catch{}}
  escuchando(v){this.oyendo=v;this.ruta();if(!this.c)return;this.c.resume();this.sal.gain.cancelScheduledValues(this.c.currentTime);this.sal.gain.setTargetAtTime(this.on?(v?.12:1):0,this.c.currentTime,.25)}
  alternar(){this.on=!this.on;if(this.c)this.sal.gain.linearRampToValueAtTime(this.on?1:0,this.c.currentTime+.2);return this.on}
  ambiente(m){this.m=m;if(!this.c)return;const t=this.c.currentTime;ACORDES[m].forEach((n,i)=>this.vo[i].forEach(o=>o.frequency.setTargetAtTime(N(n),t,m===2?.5:1.6)));this.fil.frequency.setTargetAtTime([480,640,340,900,1500,1900][m],t,2.4)}
  voz(k,esp=0){ if(!this.c)return;const f=()=>{if(!this.buf[k])return;this.callar();const s=this.c.createBufferSource(),g=this.c.createGain(),r=this.c.createGain();s.buffer=this.buf[k];g.gain.value=1;r.gain.value=k==='awaken'?.55:.22;s.connect(g).connect(this.sal);g.connect(r).connect(this.rev);s.start();this.act={s,g};
      const t=this.c.currentTime;this.amb.gain.cancelScheduledValues(t);this.amb.gain.setTargetAtTime(.27,t,.5);s.onended=()=>this.amb.gain.setTargetAtTime(.62,this.c.currentTime,1.2)};
    const n=this.turno=(this.turno||0)+1;setTimeout(()=>n===this.turno&&f(),esp*1000) }
  callar(){this.turno=(this.turno||0)+1;if(this.act){const{s,g}=this.act;this.act=null;try{g.gain.setTargetAtTime(0,this.c.currentTime,.12);s.stop(this.c.currentTime+.5)}catch{}}}
  nota(m,v=.06,d=2.6,esp=0,tipo='sine'){const c=this.c;if(!c)return;const t=c.currentTime+esp;for(const[r,k]of[[1,1],[2.76,.28],[5.4,.09]]){const o=c.createOscillator(),g=c.createGain();o.type=tipo;o.frequency.value=N(m)*r;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v*k,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d/r**.6);o.connect(g);g.connect(this.sal);g.connect(this.rev);o.start(t);o.stop(t+d+.1)}}
  campanas(){[74,78,81,86,90,93].forEach((m,i)=>this.nota(m,.06,3.4,i*.09))}
  acorde(){[38,50,57,62,66,69,74,78].forEach((m,i)=>this.nota(m,.075-.005*i,7,i*.05,i<3?'triangle':'sine'))}
  rafaga(d,f0,f1,v,Q=1){const c=this.c;if(!c)return;const t=c.currentTime,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.ruido;s.loop=true;f.type='bandpass';f.Q.value=Q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+d*.45);g.gain.linearRampToValueAtTime(.0001,t+d);s.connect(f).connect(g);g.connect(this.sal);g.connect(this.rev);s.start(t,Math.random()*3);s.stop(t+d)}
  soplo(d){this.rafaga(d,180,1700,.26,.8);[62,69,74,81,86].forEach((m,i)=>this.nota(m,.035,4,1.5+i*1.1))}
  carga(){this.rafaga(3.6,220,2600,.3,2);for(let i=0;i<14;i++)this.nota(62+[0,4,7,11,14][i%5]+(i>6?12:0),.03,1.4,i*.22)}
  piedra(d){this.rafaga(d,70,120,.95,.7);this.rafaga(d*1.2,400,1500,.12,.6)}
  reja(){this.rafaga(4.5,320,190,.16,9);this.rafaga(5.5,610,480,.07,14);this.acorde()}
  paso(agua){const c=this.c;if(!c)return;const t=c.currentTime,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.ruido;f.type='lowpass';f.frequency.value=agua?900:420+Math.random()*160;g.gain.setValueAtTime(.16,t);g.gain.exponentialRampToValueAtTime(.0008,t+.17);s.connect(f).connect(g);g.connect(this.sal);g.connect(this.rev);s.start(t,Math.random()*3);s.stop(t+.2)}
  latir(dt,{pecho,lleva}){ if(!this.c)return;this.cron-=dt;if(this.cron<0){this.cron=(this.m===2?1.1:2.2)+Math.random()*3.4;const e=CAMP[this.m];this.nota(e[Math.random()*e.length|0],.016+.012*Math.random(),4)}
    if(lleva&&pecho<14){this.lat-=dt;if(this.lat<0){this.lat=1.05;const v=.34*(1-pecho/16);for(const e of[0,.27]){const c=this.c,t=c.currentTime+e,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(74,t);o.frequency.exponentialRampToValueAtTime(42,t+.16);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.24);o.connect(g).connect(this.sal);o.start(t);o.stop(t+.3)}}}}
}
