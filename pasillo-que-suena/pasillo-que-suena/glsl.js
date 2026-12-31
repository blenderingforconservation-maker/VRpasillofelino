// Fragmentos GLSL compartidos por todos los materiales
export const COMUN = /* glsl */`
uniform float uT,uPT,uReveal,uOpen,uCosmos,uConst,uFar,uDis,uPuerta,uDentro,uAlba;
uniform vec3 uMoon,uCam,uGyro; uniform sampler2D uNoise;
float N(vec2 p){return texture2D(uNoise,p).r;}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float astros(vec3 d,float k,float u){vec3 p=d*k,i=floor(p),f=fract(p)-.5;float h=h31(i);
  vec3 o=(vec3(h31(i+7.),h31(i+13.),h31(i+23.))-.5)*.55;return step(u,h)*smoothstep(.17,.0,length(f-o))*(.65+.35*sin(uT*(1.+h*2.)+h*90.));}
vec3 noche(vec3 d){float y=max(d.y,0.);
  vec3 c=mix(vec3(.013,.058,.068),vec3(.003,.012,.024),smoothstep(.0,.62,y));
  c+=vec3(.10,.17,.16)*pow(max(dot(d,uMoon),0.),7.)*.42; return c;}
// Cielo del jardín: un amanecer que no pertenece a ningún lugar
vec3 alba(vec3 d){float y=max(d.y,0.);
  vec3 c=mix(vec3(.62,.27,.095),vec3(.36,.105,.065),smoothstep(0.,.15,y));c=mix(c,vec3(.075,.095,.11),smoothstep(.12,.40,y));c=mix(c,vec3(.008,.038,.052),smoothstep(.34,.85,y));
  vec3 s=normalize(vec3(.03,.235,-1.));float m=dot(d,s);c+=vec3(.9,.42,.15)*pow(max(m,0.),12.)*.26;return c;}
`;
export const NIEBLA = /* glsl */`
vec3 niebla(vec3 c,vec3 w){vec3 r=w-cameraPosition;float d=length(r);
  float h=exp(-max(w.y,0.)*.62)*(.35+1.1*N(w.xz*.021+vec2(uPT*.006,-uPT*.009)));
  float f=1.-exp(-d*.0062-h*min(d,26.)*.036);
  vec3 fc=vec3(.010,.044,.050)+vec3(.09,.15,.14)*pow(max(dot(r/d,uMoon),0.),5.);
  return mix(c,fc,clamp(f,0.,.96));}
`;
// Máscara: el jardín solo existe a través de la reja, hasta que se cruza
export const UMBRAL = /* glsl */`
void umbral(vec3 w){ if(uDentro<.5){vec3 r=w-cameraPosition;if(r.z>=-.001)discard;float t=(-39.95-cameraPosition.z)/r.z;vec3 q=cameraPosition+r*t;
  if(t>1.||q.x<-2.12||q.x>2.34||q.y<-.34||q.y>12.72)discard;}}
vec3 brumaJ(vec3 c,vec3 w){vec3 r=w-cameraPosition;float d=length(r);float f=1.-exp(-d*.0030-exp(-max(w.y+.5,0.)*.24)*d*.0036);
  vec3 a=alba(normalize(vec3(r.x,max(r.y,0.)*.4+2.,r.z)));c=mix(c,a*.85,f);return mix(vec3(.03,.09,.10),c,uPuerta);}
`;
// Disolución de los muros: valor > 0 = todavía hay piedra. Avanza desde la escultura hacia los extremos.
export const DISOLVER = /* glsl */`
float disuelve(vec3 p){vec2 q=vec2(p.z+sign(p.x)*13.,p.y);float n=N(q*.045+.13)*.46+N(q*.15+.4)*.32+N(q*.55)*.22;
  return n*.62+min(length(vec2(p.z+27.4,(p.y-4.)*.8))/30.,1.)*.52-(uDis*1.36-.10);}
`;
