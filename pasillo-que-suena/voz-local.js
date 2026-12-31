// Reconocedor sin conexión para visores: mide qué tan probable es que el visitante haya dicho la frase.
// Se descarga una sola vez (unos 45 MB) y el audio nunca sale del aparato.
import {AutoProcessor,AutoTokenizer,WhisperForConditionalGeneration,Tensor} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0/dist/transformers.min.js';
const MODELO='Xenova/whisper-tiny', FRASE=' Sueño del pasillo.', UMBRAL=-3.2; // más cerca de 0 = más estricto
try{
  const [prep,tok,red]=await Promise.all([AutoProcessor.from_pretrained(MODELO),AutoTokenizer.from_pretrained(MODELO),WhisperForConditionalGeneration.from_pretrained(MODELO,{dtype:'q8',device:'wasm'})]);
  const ids=t=>Array.from(tok.encode(t,{add_special_tokens:false}),Number), ini=ids('<|startoftranscript|><|es|><|transcribe|><|notimestamps|>'), x=[...ini,...ids(FRASE)];
  const medir=async audio=>{ const {input_features}=await prep(audio); const {logits}=await red({input_features,decoder_input_ids:new Tensor('int64',BigInt64Array.from(x.map(BigInt)),[1,x.length])});
    const V=logits.dims[2],d=logits.data;let s=0;for(let i=ini.length;i<x.length;i++){const b=(i-1)*V;let m=-1e9;for(let j=0;j<V;j++)if(d[b+j]>m)m=d[b+j];s+=d[b+x[i]]-m}return s/(x.length-ini.length) };
  await medir(new Float32Array(16000)); // la primera vez es lenta: se hace antes de escuchar
  onmessage=async({data})=>{try{postMessage({valor:await medir(data),umbral:UMBRAL})}catch(e){postMessage({valor:-99,umbral:UMBRAL,error:String(e)})}};
  postMessage({listo:true});
}catch(e){postMessage({error:String(e?.message||e)})}
