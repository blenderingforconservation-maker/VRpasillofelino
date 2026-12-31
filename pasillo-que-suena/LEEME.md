# El pasillo que sueña

Sitio estático: no necesita instalación ni compilación. Three.js se carga desde internet (jsDelivr).
Funciona en pantalla normal, en realidad virtual (VR) y en realidad aumentada (AR). Cada botón aparece solo en los dispositivos que lo permiten.

## Subirlo a GitHub desde el navegador
1. Descomprime `pasillo-que-suena-ar-vr.zip`. Queda una carpeta llamada `pasillo-que-suena` con `index.html`, `models` y `audios` directamente adentro.
2. Abre la **página principal** de https://github.com/blenderingforconservation-maker/VRpasillofelino (no entres a la carpeta `pasillo-que-suena` que ya existe ahí, o volverá a quedar duplicada).
3. **Add file > Upload files** y arrastra la carpeta completa `pasillo-que-suena`. El `index.html` de la raíz no se toca.
4. Espera a que terminen de cargar los archivos y presiona **Commit changes**.
5. En uno o dos minutos queda en
   https://blenderingforconservation-maker.github.io/VRpasillofelino/pasillo-que-suena/

Si no ves los cambios, recarga sin caché (Ctrl+Shift+R, o Cmd+Shift+R en Mac).
No funciona con doble clic en `index.html`. VR y AR exigen además una dirección `https://`, como la de GitHub Pages.

## Cómo se usa
**VR (Meta Quest u otro visor con navegador WebXR):** abre la dirección en el navegador del visor y elige **Entrar en VR**.
- Palanca izquierda: caminar. Palanca derecha: girar por pasos.
- Gatillo: tomar el objeto, que después viaja en tu mano. Al final, volver a empezar.
- Botón B o Y: saltar al siguiente momento (útil para demostraciones).
- Con las manos: pellizca para tomar; mantén el pellizco para caminar hacia donde miras.

**AR en Android (Chrome, teléfono compatible con ARCore) o visor con cámaras:** elige **Abrir en AR**, apunta al piso y toca. Se abre un arco dorado de tamaño real; crúzalo caminando o con **Avanzar**. Cuando los muros se disuelven aparece tu propio espacio, con galaxias encima.

**AR en iPhone:** mientras Safari no ofrezca WebXR, se usa la cámara de fondo y los sensores de giro. Acepta los dos permisos. Puedes mirar alrededor, pero el avance es con los botones: el teléfono no detecta tus pasos.

## Qué hay en cada archivo
- `index.html` pantalla de inicio, botones y textos
- `sueno.js` historia, cámara, materiales, objeto mágico, escultura y disolución de los muros
- `inmersivo.js` VR y AR: controles, manos, arco, colocación en el piso, cámara de iPhone y letreros dentro del visor. Las medidas del arco son `ANCHO` y `RECTO`, al inicio
- `hiedra.js` enredaderas: la lista "dónde vive" dice en qué parte del muro crece cada una
- `jardin.js` el otro lado del portal: roca, castillo, árboles y esculturas provisionales (función `sil`)
- `glsl.js`, `dibujos.js`, `sonido.js` efectos, texturas hechas por código y sonido
- `models/`, `audios/` modelos y voces

## Esculturas del otro lado del portal
Guarda los modelos `.glb` en `models/`. Las figuras provisionales se crean en `jardin.js`, en la línea `const cam=[sil(...)...]`.
