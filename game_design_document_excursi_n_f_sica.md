# GAME_DESIGN.md — Excursión Física (2do Año SFA)

## 1. Concepto y Premisa
Videojuego educativo web **2D plataformero-puzle** de un jugador, estructurado en salas cortas (2 a 4 minutos cada una) que recorren las **10 unidades** del cuadernillo de Físico-Química de 2do año (Colegio San Francisco de Asís, Rosario).

- **Protagonista:** Estudiante minimalista en *pixel art* (silueta con mochila y visor frontal que cambia de función según la unidad: medidor, sensor acústico, filtro espectral, etc.). Sin rostro detallado para facilitar la identificación y mantener animaciones livianas.
- **Hilo conductor (inspirado en *El Autobús Mágico*):** Un colectivo de excursiones científicas (guiño a la Línea K intervenida con antenas y luces) funciona como **hub / selector de niveles**. Permite viajar libremente a cualquier unidad —cambiando de escala desde Rosario hasta la Luna o el interior de un átomo— para que los alumnos puedan practicar directo el tema de la semana (y entrar vía QR desde el cuadernillo).
- **Voz guía:** Un breve diálogo tipo radio/handy desde el colectivo (1–2 líneas máximo) al iniciar una sala y una tarjeta de cierre de 1 línea conectando el acierto con la ley física del cuadernillo.

---

## 2. Principios Didácticos y Bucle de Juego
- **Cero cuestionarios disfrazados:** No hay preguntas *multiple choice* que frenen el juego. La física *es* la mecánica para abrir la salida.
- **Cero atajos de sentido común (Regla de oro):** Los objetos interactivos tienen **apariencia neutra e idéntica** cuando corresponde (sin texturas de metal, madera o corcho que soplen la respuesta) y se identifican únicamente mediante **símbolos, magnitudes y unidades físicas** ($\rho$, $m$, $F$, $T$, $f$, $\lambda$, $\theta_i$, $Z$, $A$). Así, el alumno debe resolver usando lo visto en clase o consultando el cuadernillo, que pasa a ser literalmente el manual del juego.
- **Bucle central:** Observar la sala $\rightarrow$ Leer magnitudes y unidades $\rightarrow$ Formular hipótesis manipulando objetos o variables $\rightarrow$ Probar en vivo $\rightarrow$ **Error visible con reintento instantáneo ($< 1\ \text{s}$)** sin pantallas de *Game Over* castigadoras $\rightarrow$ "Aha!" y avance.
- **Inspirado en los "Desafíos" del cuadernillo:** Las salas incluyen trampas conceptuales y de conversión de unidades para que las intuiciones erróneas fallen de forma evidente y educativa.

---

## 3. Dispositivos, Controles y Arquitectura Técnica
- **Plataforma objetivo:** Web móvil primero (celulares en orientación horizontal) + total compatibilidad con teclado y mouse en PC.
- **Stack sugerido:** HTML5 + TypeScript + Phaser 3 (o motor 2D liviano sobre Canvas/WebGL), compilable como sitio estático (ej. GitHub Pages).
- **Plataformero amable (clave para celular):**
  - Controles táctiles mínimos y grandes: `Izquierda`, `Derecha`, `Saltar / Interactuar` (más toque directo sobre mecanismos de la sala cuando corresponda, como acoplar módulos, girar espejos o ajustar diales).
  - Físicas generosas: *coyote time*, *jump buffering* y cero plataformas que exijan saltos milimétricos frustrantes. El reto es pensar, no luchar contra la pantalla táctil.
- **Arquitectura modular:** Un único motor de movimiento, físicas, iluminación y UI compartido; cada unidad inyecta sus entidades interactivas y reglas físicas específicas.

---

## 4. Dirección de Arte (Estilo 16-bit Arcade / *Celeste* diurno)
- **Resolución virtual:** 2D puro en baja resolución escalada nítida (`320×180` píxeles, `pixelArt: true`, sin antialiasing).
- **Sprites procedurales/simples:** Personaje de ~20×23 px (`setOrigin(0.5, 1)`), bloques y props temáticos limpios y partículas de 1×1 o 2×2 px al saltar, chapotear o activar mecanismos.
- **Iluminación y separación de valores:** Escenarios luminosos y legibles (diurnos o temáticos según la unidad) con separación clara entre fondo, plataformas jugables y objetos interactivos, acentuados con luces puntuales suaves sobre fenómenos físicos y una UI retro 16-bit (`Chakra Petch` + `Silkscreen`).
- **Balance de escenarios:** Combinar **escenarios reconocibles de Rosario** (4 paradas ancla + el colectivo) con **escenarios genéricos/fantásticos** para que la historia transcurra en la ciudad sin forzar la ambientación local en temas espaciales o microscópicos.

---

## 5. Mapa de las 10 Unidades (Escenarios y Lenguaje Simbólico)

| Unidad | Tema del cuadernillo | Escenario (Rosario / Genérico) | Mecánica central y vuelta de tuerca simbólica |
| :--- | :--- | :--- | :--- |
| **U1** | Magnitudes y Unidades | **Rosario (Costanera del Paraná)** + **La Luna (Genérico)** | Cajas neutras rotuladas solo con $\rho$, $F$ y $m$ (incluyendo trampas de unidades como $\text{kg/m}^3$, $\text{kN}$ y $\text{g}$). Densidad, vectores colineales y masa vs. peso. |
| **U2** | Vibraciones y Ondas | **Taller de Relojería / Muelle nocturno (Genérico)** | Péndulos con pesas intercambiables de $50\ \text{g}$ y $500\ \text{g}$ (señuelo: la masa no cambia $T$). Sensores que piden $f$ en $\text{Hz}$ pero se configuran ajustando $T$ en $\text{s}$; interferencia por amplitud opuesta. |
| **U3** | Sonido y Música | **Rosario (Teatro El Círculo y avenida nocturna)** | Ductos neutros rotulados solo `Aire`, `Agua`, `Acero`, `Vacío`; emisores en $\text{Hz}$ ($15\ \text{Hz}$, $440\ \text{Hz}$, $25.000\ \text{Hz}$) para rango audible y resonancia; cinta métrica en el suelo para ubicarse a $d \ge 17\ \text{m}$ y lograr eco. |
| **U4** | Ondas Electromagnéticas | **Estación Orbital / Vacío espacial (Genérico)** | Dial continuo en $\lambda$ ($3\ \text{m}$, $12\ \text{cm}$, $550\ \text{nm}$, $0,1\ \text{nm}$) sin nombres de bandas; haces sin íconos de peligro que obligan a distinguir radiación ionizante (requiere plomo/ozono) de no ionizante. |
| **U5** | Luz y Color | **Rosario (Atardecer sobre el Paraná / Parque)** | Reflectores y filtros de carcasa gris neutra etiquetados solo con $\lambda$ ($700\ \text{nm}$, $530\ \text{nm}$, $450\ \text{nm}$) o `RGB`/`CMY`; paneles que revelan códigos por reflexión selectiva y mezcla aditiva. |
| **U6** | Óptica Geométrica | **Laboratorio Óptico Oscuro + Interior del Ojo (Genérico)** | Espejos sin líneas guía predictivas y con transportador medido respecto a la superficie (obliga a restar de $90^\circ$ para hallar $\theta_i$ respecto a la normal); ojos donde se ve el punto de enfoque para elegir lente gruesa o fina al centro. |
| **U7** | Interferencia y Difracción | **Cámara de Rendijas (Genérico)** | Ajuste del ancho de rendija en relación con $\lambda$ para generar difracción y patrones de máximos/mínimos; bisagra hacia la escala microscópica. |
| **U8** | El Átomo | **Paisaje Subatómico (Genérico)** | Partículas neutras identificadas solo por carga ($+$, $0$, $-$) y números $Z$ / $A$ para equilibrar átomos neutros o formar iones. |
| **U9** | La Tabla Periódica | **La Torre de los Elementos (Genérico)** | Plataformas y compuertas de aspecto neutro rotuladas solo con $Z$, grupo y período; requiere consultar la Tabla Periódica real para predecir conductividad o reactividad. |
| **U10** | Sistemas Materiales | **Rosario (Laboratorio del Colegio SFA)** | Frascos opacos etiquetados con fases, solubilidad, punto de ebullición o magnetismo para elegir el método de separación (tamiz, imán, filtro, decantación, destilación). |

---

## 6. Alcance del MVP — Nivel 1 (Unidad 1: Magnitudes y Unidades)
Antes de construir las demás unidades, validar el motor, los controles móviles y la estética con **el Hub del Colectivo + 1 nivel completo compuesto por 3 salas encadenadas** (duración total: 4 a 6 minutos):

### Hub — El Colectivo de Excursiones
- Pantalla de inicio / mapa de paradas con estética pixel art diurna en la costanera de Rosario (Colectivo Línea K, río Paraná, Monumento, Rosedal, La Favorita y Plaza Santos Dumont).
- Muestra las 10 paradas del recorrido desde un menú desplegable arcade (`▶ ELEGIR SALA`): **Unidades 1 y 2 desbloqueadas y jugables**, Unidades 3 a 10 visibles como «Próxima» (con acceso directo por parámetro URL, ej. `?unidad=1`, `?unidad=2&sala=2.1`, para códigos QR del cuadernillo).

### Sala 1.1 — El Muelle del Paraná (Densidad y conversión de unidades)
- **Escenario:** Silueta nocturna del muelle con reflejos pixelados en el agua del río Paraná y luces cálidas de faroles.
- **Mecánica:** El jugador debe cruzar un canal de agua dulce (sin cartel de "flota/se hunde"; debe recordar o consultar que $\rho_{\text{agua}} = 1\ \text{g/cm}^3$) y activar un interruptor sumergido en el fondo para abrir la compuerta.
- **Objetos (cajas selladas visualmente idénticas, mismo volumen y color neutro):**
  - Caja A: $\rho = 1,2\ \text{g/cm}^3$ (se hunde).
  - Caja B: $\rho = 800\ \text{kg/m}^3$ (equivale a $0,8\ \text{g/cm}^3$ $\rightarrow$ **flota**; trampa de unidades para quien solo mira el número $800$).
  - Caja C: $\rho = 2700\ \text{kg/m}^3$ (equivale a $2,7\ \text{g/cm}^3$ $\rightarrow$ se hunde; guiño al aluminio del cuadernillo).
- **Resolución física:** Empujar una caja con $\rho > 1\ \text{g/cm}^3$ al agua para que se hunda y pise el botón sumergido, y usar la caja de $800\ \text{kg/m}^3$ como balsa flotante para cruzar el canal.

### Sala 1.2 — La Cinchada del Patio (Fuerzas colineales y prefijos)
- **Escenario:** Patio del colegio SFA al aire libre (fachada de ladrillo, bandera argentina y cancha pintada con línea central blanca y banderín verde de meta), fiel al *Ejemplo resuelto 4* del cuadernillo.
- **Mecánica:** La soga arranca tensa y equilibrada con un compañero fijo de $150\ \text{N}$ de cada lado ($\leftarrow 150\ \text{N}$ vs. $150\ \text{N}\ \rightarrow$). Hay 5 compañeros **visualmente idénticos** rotulados solo con su fuerza (`150 N`, `50 N`, `0,18 kN`, `0,08 kN`, `20 N`) que el jugador puede llevar al lado izquierdo o derecho de la soga.
- **Resolución física:** Combinar fuerzas (sumando en el mismo sentido o compensando en sentidos opuestos, reconociendo el prefijo `kilo-` en `kN`) para lograr exactamente $100\ \text{N}\ \rightarrow$ y cruzar el banderín verde sin superar los $200\ \text{N}$ de diferencia (que rompen la soga y reinician la cinchada).

### Sala 1.3 — Parada Express en la Luna (Masa vs. Peso)
- **Escenario:** Superficie lunar nocturna con gravedad reducida ($g_{\text{Luna}} = \frac{1}{6} g_{\text{Tierra}}$), estrellas pixeladas y la Tierra azul en el fondo.
- **Mecánica:** El jugador aprovecha la baja gravedad para alcanzar repisas altas y manipular cajas neutras idénticas rotuladas únicamente con su masa:
  - Caja 1: $m = 8\ \text{kg}$ (señuelo: en la Tierra pesaría $\approx 80\ \text{N}$, pero en la Luna marca apenas $\approx 13\ \text{N}$).
  - Caja 2: $m = 50\ \text{kg}$
  - Caja 3: $m = 50.000\ \text{g}$ (equivale exactamente a $50\ \text{kg}$).
- **Resolución física:**
  1. Equilibrar una **balanza de platillos (masa)** con contrapeso de $50\ \text{kg}$ usando una de las cajas de $50\ \text{kg}$ (la masa no cambia en la Luna).
  2. Colgar la otra caja de $50\ \text{kg}$ (o $50.000\ \text{g}$) en un **dinamómetro de resorte (peso)** que exige $\approx 80\ \text{N}$ para abrir la compuerta de regreso al colectivo.

---

## 7. Notas de Implementación para Antigravity
- Tomar como fuente de verdad pedagógica el PDF `cuadernillo_fisicoquimica_2do_sfa.pdf`.
- Seguir estrictamente las reglas permanentes de diseño de niveles, métricas del motor y protocolo obligatorio de QA definidas en `AGENTS.md` en la raíz del repositorio.
- Priorizar la **jugabilidad y claridad visual** (legibilidad de las etiquetas físicas en pantalla chica de celular) antes que efectos complejos.
- Incluir botón de **Reinicio rápido de sala** siempre accesible y asegurar que ningún estado físico deje una sala bloqueada sin salida.