# El pasillo que sueña

Sitio estático: no necesita instalación ni compilación. Three.js se carga desde internet (jsDelivr).

## Subirlo a GitHub desde el navegador
1. Descomprime `pasillo-que-suena.zip`. Queda una carpeta llamada `pasillo-que-suena`.
2. Abre https://github.com/blenderingforconservation-maker/VRpasillofelino
3. Botón **Add file > Upload files**.
4. Arrastra la **carpeta completa** `pasillo-que-suena` (no los archivos sueltos). Así no se reemplaza el `index.html` que ya está en el repositorio.
5. Espera a que terminen de cargar los archivos y presiona **Commit changes**.
6. Si el repositorio aún no tiene página publicada: **Settings > Pages > Deploy from a branch > main > / (root) > Save**.
7. En uno o dos minutos queda en
   https://blenderingforconservation-maker.github.io/VRpasillofelino/pasillo-que-suena/

Si no ves los cambios, recarga sin caché (Ctrl+Shift+R, o Cmd+Shift+R en Mac).
No funciona abriendo `index.html` con doble clic: tiene que estar publicado o en un servidor local (`python3 -m http.server`).

## Qué hay en cada archivo
- `index.html` pantalla de inicio, botones y textos
- `sueno.js` historia, cámara, materiales, objeto mágico, escultura y disolución de los muros
- `hiedra.js` enredaderas nuevas: la lista "dónde vive" dice en qué parte del muro crece cada una
- `jardin.js` el otro lado del portal: roca, castillo, árboles y esculturas provisionales (función `sil`)
- `glsl.js`, `dibujos.js`, `sonido.js` efectos, texturas hechas por código y sonido
- `models/`, `audios/` modelos y voces

## Esculturas del otro lado del portal
Guarda los modelos `.glb` en `models/`. Las figuras provisionales se crean en `jardin.js`, en la línea `const cam=[sil(...)...]`.
