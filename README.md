# Real Payosports

Web y app del Real Payosports, equipo de fútbol 7: plantilla, pizarra táctica, convocatorias, chat del vestuario, mensajes privados con el míster, equipación, liga y patrocinador.

- Los visitantes entran por el enlace y ven la parte pública.
- Los jugadores entran con Google, eligen qué jugador son una sola vez y acceden a tácticas, avisos, chat y privados.
- Se ve quién está conectado en cada momento (punto verde).
- Se puede instalar en el móvil como app (botón **Descargar app**).

## Puesta en marcha
Ya está todo configurado:
- **Firebase**: proyecto `real-payosports` con inicio de sesión con Google, Firestore en Madrid (`europe-southwest1`), reglas de `firestore.rules` publicadas y `carlosrs97.github.io` como dominio autorizado.
- **GitHub Pages**: se publica desde la rama `main`, carpeta raíz.

Si cambias las reglas de `firestore.rules`, pégalas de nuevo en Firebase → Firestore → Reglas → Publicar.

## Cómo se usa
- **Míster**: entra con el correo puesto en `MISTER_EMAIL`. Puede editar dorsales, posiciones y fotos, guardar tácticas, publicar convocatorias, leer todos los privados y desvincular a un jugador que se haya equivocado de nombre.
- **Jugadores**: "Sí, soy jugador" → Google → elegir su nombre.
- **App en el móvil**: Android (Chrome) → botón *Descargar app*. iPhone (Safari) → Compartir → *Añadir a pantalla de inicio*.

## Archivos
| Archivo | Qué es |
|---|---|
| `index.html`, `css/style.css`, `app.js` | La web |
| `firebase-config.js` | Datos del proyecto de Firebase y correo del míster |
| `firestore.rules` | Quién puede leer y escribir cada cosa |
| `manifest.webmanifest`, `sw.js`, `img/icon-*` | Lo que permite instalarla como app |
