// Texturas dibujadas por código: ruido, relieve de la roca y siluetas originales
import * as THREE from 'three';
let semilla=7; const az=()=>(semilla=(semilla*16807)%2147483647)/2147483647;
const lienzo=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};

export function texRuido(){ const n=256,d=new Uint8Array(n*n*4),f=new Float32Array(n*n);
  for(const[k,am]of[[8,.5],[16,.27],[32,.15],[64,.08]]){const g=Array.from({length:k*k},az),s=k/n;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x*s,v=y*s,i=u|0,j=v|0;let a=u-i,b=v-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const q=(p,r)=>g[(r%k)*k+p%k];f[y*n+x]+=am*((q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b)}}
  let mn=1,mx=0;for(const v of f){mn=Math.min(mn,v);mx=Math.max(mx,v)} for(let i=0;i<f.length;i++){const v=255*(f[i]-mn)/(mx-mn);d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255}
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t }

// Roca: relieve (rg = normal, b = altura) que se repite sin costuras; capas de grano, fracturas y grietas
export function texRoca(an){ const n=512,h=new Float32Array(n*n);
  const capa=(k,am,cresta)=>{const g=Array.from({length:k*k},az),s=k/n;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x*s,v=y*s,i=u|0,j=v|0;let a=u-i,b=v-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const i1=(i+1)%k,j1=(j+1)%k;let q=(g[j*k+i]*(1-a)+g[j*k+i1]*a)*(1-b)+(g[j1*k+i]*(1-a)+g[j1*k+i1]*a)*b;if(cresta)q=1-Math.abs(2*q-1);h[y*n+x]+=am*q}};
  capa(5,.30,1);capa(11,.20,1);capa(23,.15,1);capa(47,.11,0);capa(96,.09,0);capa(190,.06,0);
  for(const[k,am,w]of[[6,.34,.055],[15,.16,.07]]){const px=[],py=[];for(let i=0;i<k*k;i++){px.push(az());py.push(az())} // grietas: frontera entre bloques
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const wob=h[y*n+x]*.35,u=x/n*k+wob,v=y/n*k-wob,i=Math.floor(u),j=Math.floor(v);let a=9,b=9,id=0;for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){const c=((j+q+k)%k)*k+(i+p+k)%k,dx=i+p+px[c]-u,dy=j+q+py[c]-v,e=Math.sqrt(dx*dx+dy*dy);if(e<a){b=a;a=e;id=c}else if(e<b)b=e}
      const e=Math.min(1,(b-a)/w);h[y*n+x]+=-am*(1-e*e*(3-2*e))+am*.55*px[id]}}
  let mn=9,mx=-9;for(const v of h){mn=Math.min(mn,v);mx=Math.max(mx,v)} const t=new Uint8Array(n*n*4),H=(x,y)=>(h[((y+n)%n)*n+(x+n)%n]-mn)/(mx-mn);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(H(x+1,y)-H(x-1,y))*9,dy=(H(x,y+1)-H(x,y-1))*9,l=Math.hypot(dx,dy,1),o=(y*n+x)*4;t[o]=127.5-127.5*dx/l;t[o+1]=127.5-127.5*dy/l;t[o+2]=255*H(x,y);t[o+3]=255}
  const T=new THREE.DataTexture(t,n,n);T.wrapS=T.wrapT=THREE.RepeatWrapping;T.magFilter=THREE.LinearFilter;T.minFilter=THREE.LinearMipmapLinearFilter;T.generateMipmaps=true;T.anisotropy=Math.min(4,an);T.needsUpdate=true;return T }

// Cuatro caminantes originales, de perfil
export function texSiluetas(){ const[c,g]=lienzo(1024,256);g.fillStyle='#000';g.fillRect(0,0,1024,256);g.fillStyle=g.strokeStyle='#fff';g.lineCap=g.lineJoin='round';
  const P=(s,l)=>{const p=new Path2D(s);if(l){g.lineWidth=l;g.stroke(p)}else g.fill(p)};
  // 1: garza con manto y báculo
  P('M92 250 C78 190 84 140 104 112 C112 98 108 78 104 62 C100 40 116 24 132 28 C140 30 145 36 148 42 L196 56 L146 56 C142 66 130 70 126 84 C124 100 140 112 148 134 C162 172 168 214 174 250 Z');P('M190 250 L186 60',4);P('M170 38 A18 18 0 1 0 204 36 A22 22 0 0 1 170 38 Z');
  g.translate(256,0); // 2: criatura de patas larguísimas con ramas por astas
  P('M58 138 C70 112 130 108 168 118 C184 104 190 84 194 66 C198 50 214 48 224 58 L244 68 C240 78 226 78 216 80 C210 104 204 132 182 146 C150 160 84 160 62 152 C50 160 46 172 40 184 C40 160 46 146 58 138 Z');P('M76 146 L66 200 L72 250 M92 152 L98 204 L88 250 M160 150 L154 204 L162 250 M176 146 L186 200 L178 250',6);P('M200 54 C196 36 180 30 170 14 M190 36 L200 14 M182 26 L166 30 M210 52 C216 34 230 30 234 10 M222 32 L212 12 M228 24 L244 24',4.5);
  g.translate(256,0); // 3: barca-luna con farol
  P('M20 150 C50 214 206 214 236 150 C220 186 180 196 128 196 C76 196 36 186 20 150 Z');P('M128 196 L128 40',4);P('M128 44 C180 70 184 120 134 160 Z');P('M84 194 C80 160 86 146 94 138 C86 128 90 114 100 114 C112 114 114 128 106 138 C116 148 120 170 118 194 Z');P('M236 150 L238 122',3);P('M230 104 h16 v18 h-16 Z');P('M20 236 C60 226 90 246 128 236 C166 226 200 246 236 236',3);
  g.translate(256,0); // 4: figura alta con cabeza de luna, lleva un pez volador atado
  P('M70 250 C80 190 92 150 100 118 C96 108 98 98 104 92 L118 92 C124 98 126 108 122 118 C132 150 146 196 158 250 Z');P('M88 50 A30 30 0 1 0 134 82 A36 36 0 0 1 88 50 Z');P('M118 130 C140 126 156 116 166 104 C176 84 184 74 196 66',3.5);P('M176 58 C190 36 220 36 236 54 L252 42 L250 74 L236 62 C220 78 190 78 176 58 Z');
  g.setTransform(1,0,0,1,0,0);const t=new THREE.CanvasTexture(c);t.generateMipmaps=true;return t }
