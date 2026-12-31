# El pasillo que sueña

Sitio estático: no necesita instalación ni compilación. Three.js se carga desde internet (jsDelivr).
Funciona en pantalla normal, en realidad virtual (VR) y en realidad aumentada (AR). Cada botón aparece solo en los dispositivos que lo permiten.

## Dirección
https://blenderingforconservation-maker.github.io/VRpasillofelino/pasillo-que-suena/

Si no ves los cambios, recarga sin caché (Ctrl+Shift+R, o Cmd+Shift+R en Mac).
No funciona con doble clic en `index.html`. VR y AR exigen además una dirección `https://`, como la de GitHub Pages.

## Cómo se usa
Toque **Abrir en AR** o **Entrar en VR**, acepte los permisos y diga **«Sueño del pasillo»**. Siempre hay una salida sin voz: el botón **Abrir sin voz** o el gatillo del control. Al terminar, **Volver a soñar** deja todo listo para el siguiente visitante.

El primer toque es obligatorio: los navegadores no permiten encender la cámara ni el micrófono sin él.

| Equipo | Permisos | Quién reconoce la voz |
|---|---|---|
| Android, en Chrome | micrófono, y cámara o "realidad aumentada" | el servicio de voz de Google (necesita internet) |
| iPhone, en Safari | movimiento, cámara, micrófono y reconocimiento de voz | el servicio de voz de Apple |
| Meta Quest y otros visores | micrófono | un modelo dentro del navegador; se descarga una vez (unos 45 MB) y el audio no sale del visor |

Si el permiso se negó por error: en Chrome, candado junto a la dirección > Permisos; en iPhone, Ajustes > Apps > Safari > Cámara / Micrófono.

**VR:** palanca izquierda para caminar, derecha para girar, gatillo para tomar el objeto, B o Y para saltar al siguiente momento. Con las manos, pellizque para tomar y mantenga el pellizco para caminar.

**AR en Android:** apunte al piso, espere el contorno del arco y diga la frase. Requiere "Servicios de Google Play para RA". Si la AR completa no abre, sigue sola con la cámara de fondo, y al salir la portada muestra un "Detalle técnico".

**AR en iPhone:** cámara de fondo y sensores de giro; se avanza con los botones.

## Qué hay en cada archivo
- `index.html` pantalla de inicio, botones y textos
- `sueno.js` historia, cámara, materiales, objeto mágico, escultura y disolución de los muros
- `inmersivo.js` VR y AR: controles, manos, arco, colocación en el piso, cámara de iPhone y letreros dentro del visor. Las medidas del arco son `ANCHO` y `RECTO`, al inicio
- `voz.js` la frase que abre el portal, qué variantes acepta y el reconocimiento del teléfono; `voz-local.js` el reconocedor para visores
- `hiedra.js` enredaderas: la lista "dónde vive" dice en qué parte del muro crece cada una
- `jardin.js` el otro lado del portal: roca, castillo, árboles y esculturas provisionales (función `sil`)
- `glsl.js`, `dibujos.js`, `sonido.js` efectos, texturas hechas por código y sonido
- `models/`, `audios/` modelos y voces

## Esculturas del otro lado del portal
Guarda los modelos `.glb` en `models/`. Las figuras provisionales se crean en `jardin.js`, en la línea `const cam=[sil(...)...]`.
