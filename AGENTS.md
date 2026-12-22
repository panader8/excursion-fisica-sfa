# Reglas del proyecto — Excursión Física (2do Año SFA)

Este proyecto es un juego educativo web 2D en Phaser 3 + TypeScript (`320×180`, pixel art procedural, móvil horizontal `844×390` + PC). El temario sale de `cuadernillo_fisicoquimica_2do_sfa.pdf` y la guía conceptual de `game_design_document_excursi_n_f_sica.md`.

## 1. Principios didácticos y de diseño
- **Cero atajos ni spoilers:** los objetos manipulables son neutros (sin pistas materiales) y se rotulan con magnitudes/unidades del cuadernillo. El `techBoard` superior **NO** resuelve cuentas, **NO** explica la ley ni pone tildes `✓` antes de superar el obstáculo: solo muestra datos fijos del entorno y el valor crudo elegido por el jugador.
- **La física ES la traba:** prohibidas las puertas rojas desconectadas del fenómeno. Si el puzle no está resuelto, el obstáculo físico impide llegar; si el jugador logra cruzar, gana.
- **Props temáticos, cero consolas genéricas:** usar objetos propios de la escena (cajas, poleas, paletas, pistones, clavijas, espejos) en vez de cajas grises recicladas.
- **Respetar lo aprobado:** NO modificar `HubScene` ni las salas de la Unidad 1 (`1.1`, `1.2`, `1.3`) salvo pedido explícito.

## 2. Reglas de diseño de nivel y métricas reales del motor
Respetar estos números derivados de `src/core/config.ts` y `src/core/player.ts`:
- **Jugador:** sprite `20×23` con `setOrigin(0.5, 1)` (`sprite.y` = **pies**, NO centro) y hitbox `12×20` (`cabeza = sprite.y - 20`). Al mover el jugador sobre una plataforma móvil (hamaca, balsa), **NO sumar `+8` a `sprite.y`**.
- **Salto en Tierra** (`g = 420`, `vy = -184`, `vx = 88`): alto máx. real `~40 px`, largo máx. en plano `~77 px` (hasta `~88 px` con *coyote time*).
  - Salto vertical cómodo requerido: `≤ 32 px`.
  - Desnivel **insalteable** (que exige impulso/ola/catapulta): `≥ 52 px`.
  - Foso horizontal **insalteable** (que exige balsa/hamaca): `≥ 110 px`.
- **Salto en Luna** (`g = 120`, `vy = -130`): alto máx. real `~70 px`, largo máx. `~190 px`.
- **Despejes y no-bloqueo:**
  - Usar `oneWay = true` en repisas intermedias o plataformas elevadas para que nunca bloqueen el paso ni atrapen la cabeza al saltar por debajo.
  - Todo túnel o viga bajo la que el jugador **debe poder caminar** requiere `≥ 26 px` libres entre piso y borde inferior de la viga (`20 px` hitbox + margen).
  - Todo techo bajo puesto para **impedir saltar** un obstáculo debe dejar `≤ 44 px` desde el suelo.
  - Verificar que ninguna plataforma, puerta, etiqueta o caja quede cortada o bloqueada desde el spawn hasta la salida, ni haya forma de quedar encerrado (*softlock*): incluir siempre rescate en fosos/agua, reinicio `R` y recuperación de objetos si pueden caer.
- **Zonas seguras de UI en móvil (`844×390`):** dejar libre la franja superior (`y < 44`, HUD + `techBoard`) y las esquinas inferiores (controles táctiles `◀ ▶` a la izquierda y `USAR` / `SALTO` a la derecha) para cajas, etiquetas clave y objetivos.
- **Coherencia visual:** mantener la calidad gráfica del Hub y la Unidad 1 (sin elipses/islas flotando en el cielo ni fondos de grilla vacíos).

## 3. Metodología obligatoria de QA antes de dar por terminada una sala
Cada vez que se cree o modifique una sala:

1. **Auditoría matemática en código (sin gastar rondas de teclado en tiempo real):**
   - Verificar saltos máximos, desniveles insalteables, fosos, despejes (`≥ 26 px` para pasar, `≤ 44 px` para bloquear salto), plataformas `oneWay`, rescate ante caídas/softlocks y `origin (0.5, 1)`.
   - Confirmar cero spoilers en `techBoard` y que los atajos sin resolver el fenómeno físico estén bloqueados por geometría/física real.
2. **Inspección visual rápida (`844×390`):**
   - Levantar el servidor de desarrollo, abrir la sala por URL directa (`?unidad=X&sala=X.Y`) y sacar **1 captura limpia por sala** en `844×390` para revisar legibilidad de etiquetas, alineación del fondo y superposición con HUD/botones táctiles.
   - *(El playtest de timing en tiempo real con teclado queda reservado para el usuario, salvo pedido explícito).*
3. **Cierre limpio:** correr `npm run build` sin errores y entregar una tabla corta: `Sala | Atajo bloqueado | Solución jugable | Ajustes hechos | Estado visual móvil`.
