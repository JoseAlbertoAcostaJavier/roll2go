# Auditoría completa y propuesta de rediseño de la interfaz

_2026-11-17. Auditoría y propuesta; la Fase 0 del plan ya está aplicada en el código (ver «Estado de la Fase 0» al final). No se han cambiado datos._

**Alcance.** Toda la web: Inicio (con y sin sesión), Sistemas y catálogo, Mis personajes, la ficha, el creador y la subida de nivel, Mis campañas, perfil, ajustes, social, autenticación y la capa compartida (`app/globals.css`, `app/components/ui/`, `app/components/layout/`).

**Método.**
- Skill **impeccable** (`audit` + criterios de `critique`) con `PRODUCT.md` y `DESIGN.md` como vara de medir, y el detector `impeccable detect` sobre el código (`app/`) y sobre las páginas públicas renderizadas.
- Skill **frontend-design** para la parte de rediseño: dirección visual propia del tema (rol de mesa en español), no plantilla.
- Recorrido en el dev server (`localhost:3000`) a 1440 × 900 y a 375 × 812, en tres pasadas:
  - **DM** (`cyclado`): Inicio, Mis personajes, la ficha de «Borin Prueba», la campaña «Galatea», D&D 5.5 y su catálogo de clases.
  - **Jugadora** (`anneta`, Ana): Inicio, la campaña «Galatea» vista como jugadora, Social, Mensajes, Notificaciones, perfil, ajustes, el diálogo «Prepara tu personaje» y el menú de usuario.
  - **Sin sesión**: portada (escritorio y móvil), menú móvil, asistente, iniciar sesión, crear cuenta y el catálogo de Sistemas.
- Conteo de patrones en las 249 piezas `.tsx` (≈ 31 000 líneas).
- Sin pulsar nada que modifique datos.

**Límites.**
- No se ha enviado ningún formulario (ni registro ni acceso vacío): la validación de los formularios de autenticación se ha leído en el código, no probado.
- El contraste del texto sobre los retratos del catálogo se ha razonado desde el código (máscara y opacidad), no medido píxel a píxel.
- No se ha probado con lector de pantalla real ni con un dispositivo táctil físico; el tamaño de los objetivos táctiles se ha medido en el viewport emulado.

---

## 1. Puntuación

| # | Dimensión | Nota (0–4) | Hallazgo clave |
|---|-----------|:---:|---|
| 1 | Accesibilidad | **2** | 86 objetivos de menos de 24 px en la ficha móvil (las tiradas, en plena mesa); tres modales sin foco atrapado; texto sobre retratos. |
| 2 | Rendimiento | **2** | Sin `loading.tsx` en personajes ni sistemas: abrir una ficha deja la página congelada varios segundos sin respuesta visual. 22 `<img>` sin `next/image`. |
| 3 | Theming / tokens | **2** | 201 `text-white`, 11 hex sueltos, 3 radios de tarjeta distintos, 21 tamaños de letra de 13 px fuera de la escala. |
| 4 | Responsive | **2** | Menú hamburguesa hasta 1248 px (tablets y portátiles pequeños); la ficha móvil gasta la primera pantalla en la cabecera; scroll dentro de scroll. |
| 5 | Integridad de la implementación | **2** | `/systems` da 404 y está enlazado desde la portada, Inicio y el pie; el rojo se usa en 12+ botones por pantalla en el catálogo. |
| **Total** | | **10/20** | **Aceptable: hace falta trabajo de fondo** |

### Veredicto de integridad: **no pasa (todavía)**

El sistema existe y está bien documentado (`DESIGN.md` es mejor que el de muchos productos comerciales), pero la implementación no lo cumple de forma uniforme:

- Las reglas propias se incumplen en las pantallas más vistas: **la regla del dado único** (barras de progreso rojas en cada borrador, botones «VER DETALLES» rojos en cada tarjeta del catálogo, nombre de campaña en rojo dentro de la tarjeta), **la voz única** (botones y cabeceras en mayúsculas con tracking) y **la regla del token** (201 `text-white`).
- Hay una ruta rota en la llamada a la acción secundaria de la portada.
- El detector marca 30 avisos en código: 27 tamaños fuera de la escala y 3 `side-tab` (`border-l-4`). Los tres `side-tab` son **falsos positivos**: `DESIGN.md` permite explícitamente la barra roja izquierda en las navegaciones verticales (`Navbar.tsx:187`, `SettingsNav.tsx:23`, `SystemsMenu.tsx:65`).
- En la portada renderizada marca además «tarjeta dentro de tarjeta», dos viudas tipográficas y que Open Sans ocupa el 70 % del texto.

El problema de fondo no es de calidad sino de **identidad**: fondo casi negro con un único acento rojo saturado, Montserrat + Open Sans y rejillas de tarjetas redondeadas iguales es exactamente la combinación por defecto que hoy produce cualquier generador de interfaces. Roll2Go funciona, pero no se reconoce. Eso es lo que justifica la propuesta de rediseño de la sección 5.

---

## 2. Resumen ejecutivo

**Incidencias:** 3 P0 · 10 P1 · 20 P2 · 4 P3 (incluye la ampliación de la sección 3 bis: vista del jugador y sin sesión).

**Las cinco más importantes:**
1. **`/systems` no existe** y es el destino de «Explorar sistemas» (portada sin sesión), del pie («Sistemas y reglas») y de `SystemsMenu`. Un visitante nuevo que pulsa la segunda llamada de la portada acaba en un 404.
2. **La hora de la sesión cambia al hidratar**: el servidor pinta la hora en UTC (15:16) y el cliente la corrige a la hora local (16:16). Se vio 15:16 en la campaña y 16:16 en Inicio para la misma sesión. Si la hidratación tarda, el jugador lee una hora equivocada.
3. **Navegar a una ficha no da respuesta visual**: no hay `loading.tsx` en `characters/` ni en `systems/`. Al pulsar una tarjeta de personaje, la lista sigue igual unos segundos y parece que el clic no ha funcionado.
4. **Las tiradas de la ficha son objetivos de 17–20 px** en móvil, justo la superficie y la escena (la mesa, con el móvil en la mano) que `PRODUCT.md` declara prioritarias.
5. **La identidad visual es genérica** y el rojo de marca ha perdido valor por saturación de uso.

**Siguientes pasos recomendados:** arreglar los P0 (un día de trabajo), aplicar el bloque de tokens y componentes (fase 1 del plan, sección 6) y después decidir si se adopta la dirección de rediseño «Tapete y pergamino» (sección 5).

---

## 3. Hallazgos por severidad

### P0 · Bloqueantes

**[P0] La ruta `/systems` da 404**
- **Dónde:** `app/(main)/page.tsx:35` («Explorar sistemas»), `app/(main)/layout.tsx:56` (pie), `app/components/layout/SystemsMenu.tsx:27`. Solo existe `app/(main)/systems/[system]/`.
- **Categoría:** integridad.
- **Impacto:** la segunda llamada a la acción de la portada y un enlace del pie, visible en todas las páginas, terminan en «Uy… Parece que esta página se ha perdido en el calabozo».
- **Recomendación:** crear `app/(main)/systems/page.tsx` con la rejilla de `SystemsGrid` (ya existe) y un h1 «Sistemas», o redirigir a `/systems/dnd-2024` mientras tanto.
- **Comando:** `/impeccable harden`.

**[P0] Hora de la sesión distinta en servidor y cliente**
- **Dónde:** el componente que pinta `<time>` en `NextSessionCard` / `LocalDate`. El HTML del servidor trae `viernes, 20 de noviembre, 15:16` para `2026-11-20T15:16:00.000Z`; tras hidratar, `16:16` (Europe/Madrid).
- **Categoría:** integridad / i18n.
- **Impacto:** la información más importante de una campaña puede leerse con una hora de diferencia. Además provoca un salto visible del texto.
- **Recomendación:** formatear con `timeZone` explícito en el servidor (la zona del usuario guardada en el perfil, con `Europe/Madrid` por defecto) o no renderizar la hora hasta montar, con un esqueleto del mismo ancho.
- **Comando:** `/impeccable harden`.

**[P0] Sin estado de carga al abrir fichas y páginas de sistemas**
- **Dónde:** solo `campaigns/` tiene `loading.tsx` y `error.tsx`. Faltan en `characters/`, `characters/[id]/`, `systems/[system]/` y `social/`.
- **Categoría:** rendimiento percibido.
- **Impacto:** medido en el recorrido: tras pulsar «Borin Prueba» la lista siguió en pantalla varios segundos. El usuario repite el clic o cree que la app se ha colgado.
- **Recomendación:** `loading.tsx` con el esqueleto de la ficha (cabecera, PV, características) y `error.tsx` en cada segmento. Un indicador de navegación global (barra fina de 2 px en rojo brasa bajo la cabecera) cubre el resto.
- **Comando:** `/impeccable harden`, después `/impeccable optimize`.

### P1 · Mayores

**[P1] Objetivos táctiles diminutos en la ficha móvil**
- **Dónde:** tabla de ataques de la ficha (`Tirar Espadón: ataque` 17 × 20 px, `Ordenar Ataques` 19 × 19, `Añadir a Ataques` 20 × 20, `Volver` 61 × 20…). 86 elementos por debajo de 24 px a 375 px de ancho.
- **Categoría:** responsive / accesibilidad.
- **WCAG:** 2.5.8 Tamaño del objetivo (mínimo), AA.
- **Impacto:** en la mesa se tira con el pulgar; fallar el golpe y pulsar el daño es un error frecuente.
- **Recomendación:** en móvil, la fila de ataque entera es el objetivo de la tirada de golpe, y el daño un botón de al menos 44 × 44 px. Iconos de acción de sección a 40 px.
- **Comando:** `/impeccable adapt`.

**[P1] Tres modales sin foco atrapado**
- **Dónde:** `CharacterCreator.tsx:1609` (sin `role="dialog"`), `NewCharacterDialog.tsx:92` y `DeleteCharacter.tsx:90` no gestionan `Tab`. En total hay 9 superposiciones `fixed inset-0 z-50` y solo 6 piezas usan `ui/Dialog`.
- **Categoría:** accesibilidad.
- **WCAG:** 2.4.3 Orden del foco, 4.1.2 Nombre, función y valor.
- **Impacto:** con teclado, el foco se escapa detrás del modal, en el de borrar personaje incluido.
- **Recomendación:** migrar todos a `ui/Dialog` (o al elemento nativo `<dialog>` con `showModal()`, que trae el foco atrapado y `inert` gratis).
- **Comando:** `/impeccable harden`.

**[P1] Texto sobre los retratos del catálogo**
- **Dónde:** `app/components/systems/CatalogCard.tsx`. El retrato ocupa el 60 % derecho al 75 % de opacidad, pero el texto solo deja un `pr-[30%]`: la franja entre el 40 % y el 70 % del ancho tiene texto de 12–14 px encima de la ilustración (se ve en Bardo, Clérigo y Druida).
- **Categoría:** accesibilidad.
- **WCAG:** 1.4.3 Contraste (mínimo).
- **Recomendación:** que el texto termine donde empieza el retrato (`pr-[42%]`) o colocar el retrato como franja superior en móvil; nunca texto `muted` de 12 px sobre ilustración.
- **Comando:** `/impeccable layout`.

**[P1] `prefers-reduced-motion` lo apaga todo**
- **Dónde:** `app/globals.css`: `*, ::before, ::after { transition: none !important; animation: none !important; }`.
- **Categoría:** accesibilidad.
- **Impacto:** quien reduce el movimiento pierde también los cambios de estado útiles (el color del botón al pasar, el foco que aparece, el progreso). Reducir movimiento no es eliminar retroalimentación.
- **Recomendación:** eliminar solo desplazamientos y escalados (`fade-up` → `fade-in` corto; `pop` → opacidad) y conservar transiciones de color y opacidad de ≤ 150 ms.
- **Comando:** `/impeccable animate`.

**[P1] `<main>` dentro de `<main>`**
- **Dónde:** `app/components/account/ProfileView.tsx:108` pinta un `<main>` dentro del `<main id="main">` del layout.
- **WCAG:** 1.3.1 Información y relaciones.
- **Recomendación:** cambiarlo por `<div>`.
- **Comando:** `/impeccable harden`.

**[P1] Imágenes de contenido sin texto alternativo**
- **Dónde:** `app/components/ui/Bbcode.tsx:44` (imágenes que el usuario inserta en foro y diario), `BackgroundTab.tsx:133` (imagen del trasfondo), Las 32 `alt=""` restantes son correctas en retratos decorativos, y también en la portada de `join/[code]` (corregido tras revisarlo: el nombre de la campaña va justo debajo en el h1, así que la imagen es decorativa).
- **WCAG:** 1.1.1 Contenido no textual.
- **Recomendación:** `[img=descripción]` en BBCode y un campo «Descripción de la imagen» al subirla; para la portada, `alt={campaign.name}`.
- **Comando:** `/impeccable harden`.

**[P1] El rojo ya no significa nada**
- **Dónde:** catálogo de clases (12 botones «VER DETALLES» rojos visibles a la vez, `catalogStyles.ts`), borradores (barra de progreso roja en cada tarjeta, `DraftCard.tsx`), tarjeta de personaje (nombre de campaña en rojo), ficha (daño en rojo brasa + iconos, botón rojo de crear en la misma vista).
- **Categoría:** integridad (regla del dado único).
- **Impacto:** el ojo no encuentra la acción principal; el rojo deja de llamar la atención justo cuando importa (PV bajos, estados que cambian tiradas).
- **Recomendación:** la tarjeta del catálogo entera es el enlace (sin botón); progreso de borradores en `fg` sobre `line`; campaña en `muted` con icono.
- **Comando:** `/impeccable quieter`.

**[P1] Navegación completa solo desde 1248 px**
- **Dónde:** `--breakpoint-nav: 78rem` en `globals.css`; `Navbar.tsx`.
- **Categoría:** responsive.
- **Impacto:** un portátil de 13" con zoom del 125 % o una tablet en horizontal ven la hamburguesa: cada cambio de sección cuesta dos toques.
- **Recomendación:** ver la propuesta de navegación (sección 5.4): rail lateral en escritorio y barra inferior en móvil, sin hamburguesa.
- **Comando:** `/impeccable adapt`.

**[P1] Armas sin traducir en la ficha**
- **Dónde:** «Maestría con armas» de la ficha lista «Antimatter Rifle» y «Automatic Rifle».
- **Corrección tras revisarlo:** son armas de fuego de la Guía del Dungeon Master 2024. Salen porque «Galatea» permite todos los libros, y por reglas tienen maestría, así que es correcto que aparezcan. El fallo es solo de traducción: las 8 armas de fuego de la Guía (las únicas armas base con maestría y sin nombre en español) no estaban en `lib/rules/i18n/es.json`.
- **Categoría:** integridad (principio «todo en español»).
- **Recomendación:** añadir sus nombres a `es.json` y volver a importar.
- **Comando:** `/impeccable clarify`.

### P2 · Menores

**[P2] Deriva de tokens.** 201 `text-white` (la regla del token pide `fg`), 6 `text-gray-*`, 11 hex sueltos (`#6fd08c` repetido en vez de `text-success`, `#e0a33a` sin token de aviso, `#17171b` en `SystemsGrid`, `#4a4a4e` en `AdminUserActions`). Falta un token `warning`. → `/impeccable polish`.

**[P2] Tres radios para lo mismo.** `card` en `formStyles.ts` usa `rounded-lg` (8 px) frente a los 12 px de `DESIGN.md`; hay 44 `rounded-lg`, 111 `rounded-xl`, 5 `rounded-2xl` y 38 `rounded` (4 px). → `/impeccable polish`.

**[P2] Escala tipográfica rota.** 21 usos de `text-[13px]`, más `11px`, `10px`, `.93rem`, `.95rem`, `1.15rem` y `3.4rem`; 280 `text-xs`. La escala de `DESIGN.md` no contempla 13 px, pero el producto lo necesita: o se añade como paso «meta» o se elimina. → `/impeccable typeset`.

**[P2] Mayúsculas con tracking fuera de su sitio.** 26 `uppercase`: «VER DETALLES», «INSPIRACIÓN», «INICIATIVA», «ACCESOS RÁPIDOS», «PRÓXIMAMENTE», los botones Normal/Ventaja/Desventaja. → `/impeccable typeset`.

**[P2] Desenfoque decorativo.** 11 `backdrop-blur` (todos los fondos de modal, barras pegajosas) contra el «Don't» de `DESIGN.md`. En móviles modestos, el desenfoque de toda la página detrás de un modal cuesta fotogramas. → `/impeccable quieter`.

**[P2] La cabecera de la ficha ocupa la primera pantalla en móvil.** Retrato, nombre en dos líneas, «Subir nivel», «Borrar nivel», «Quitar de la campaña», «Inspiración» e «Iniciativa» antes de llegar a los PV. «Borrar nivel» (destructivo) tiene el mismo peso que «Subir nivel». → `/impeccable layout`.

**[P2] Scroll dentro de scroll.** La lista de «Maestría con armas» es una caja con barra propia dentro de la página. En táctil atrapa el desplazamiento. → `/impeccable adapt`.

**[P2] Accesos rápidos que no llevan a ningún sitio.** En D&D 5.5, 6 de 11 accesos («Trasfondos», «Dotes», «Conjuros», «Bestiario», «Estados», «Libros de reglas») son «Próximamente». Ocupan más que lo que sí existe. → `/impeccable distill`.

**[P2] 22 `<img>` sin `next/image`.** Las imágenes subidas (`/api/images/…`) no se redimensionan ni sirven en AVIF/WebP; la portada de campaña y la de unirse no llevan `loading="lazy"`. → `/impeccable optimize`.

### P3 · Pulido

**[P3] Identificadores de sistema inconsistentes.** `/systems/Vampiro-5` (mayúscula) frente a `dnd-2024`, `coc-7e`… URLs que se comparten deberían ser uniformes y en minúscula.

**[P3] Nombre engañoso de la fuente.** `layout.tsx` importa `Lilita_One as Bebas_Neue`: quien mantenga el código buscará Bebas Neue.

**[P3] Componentes gigantes.** `CharacterCreator.tsx` (1650 líneas, todo cliente), `ProfileView.tsx` (1018), `LevelUpWizard.tsx` (818). No es visible para el usuario, pero frena cualquier rediseño: conviene partirlos antes de tocar su aspecto.

---

## 3 bis. Ampliación: la vista del jugador y la web sin sesión

Recorrido con la cuenta de Ana (jugadora en «Galatea») y después sin sesión.

### P1 · Mayores

**[P1] El catálogo de Sistemas está detrás del inicio de sesión**
- **Dónde:** `app/(main)/systems/[system]/layout.tsx` llama a `requireUser`. Sin sesión, `/systems/dnd-2024`, `/systems/dnd-2024/classes`, `/systems/dnd-2024/species` y `/systems/pf2` llevan a «Bienvenido de nuevo».
- **Categoría:** integridad / producto.
- **Impacto:**
  - La portada sin sesión invita a «Explorar sistemas» y «Explorar sistema», y la rejilla «Próximos sistemas» enlaza a cada uno: todos acaban en el formulario de acceso. Lo que la portada ofrece como escaparate es un muro.
  - Contradice el posicionamiento de `PRODUCT.md`, que habla de catálogo «accesible sin muro» y de un producto «gratis y abierto».
  - Las reglas en español son el mejor gancho de captación (y de buscadores), y hoy no se pueden ver sin cuenta.
- **Recomendación:** abrir la consulta del catálogo sin sesión; pedir cuenta solo para crear personajes o campañas. Si se mantiene cerrado por decisión del TFG, que los enlaces de la portada digan «Inicia sesión para ver las reglas» en vez de prometer una exploración.
- **Comando:** `/impeccable onboard`.

**[P1] Foco que se escapa del diálogo «Prepara tu personaje» (confirmado en pantalla)**
- **Dónde:** `NewCharacterDialog.tsx`. Tras abrirlo con «Crear personaje» y pulsar Tab 12 veces, el foco acabó en un enlace del menú superior, fuera del diálogo (`closest('[aria-modal]')` = `false`).
- Confirma el hallazgo P1 de la sección 3 sobre los modales; no se cuenta dos veces.

### P2 · Menores

**[P2] «Sistemas» parece activo en todas las páginas.** En el menú de escritorio, los enlaces inactivos van en `muted` (`rgb(184,184,188)`) y el botón «Sistemas» siempre en `fg` (`rgb(245,245,245)`). Medido en Ajustes, Mensajes y Notificaciones. Debe usar el mismo color que los demás enlaces inactivos (`Navbar.tsx`).

**[P2] Menú de visitante con destinos privados.** Sin sesión, el menú enseña Mis personajes, Mis campañas y Social, que llevan al acceso. Para un visitante, el menú debería ser: Sistemas, Iniciar sesión y Crear cuenta.

**[P2] El rojo en la portada.**
- En móvil, la primera pantalla tiene cuatro elementos rojos: «CREAR CUENTA», «Empieza a crear», «Tirar» y el botón del asistente.
- En escritorio, «CREAR CUENTA» va en mayúsculas y compite con «Empieza a crear».
- El panel del asistente abre con una cabecera roja entera.
- Lo que conviene: un solo rojo por pantalla (la llamada del héroe), «Crear cuenta» como botón secundario y la cabecera del asistente en `panel`.

**[P2] La próxima sesión no reconoce al usuario.** Ana lee «Aún no has respondido» y, debajo, «Sin responder (3): Ana, Baby, Jules». La maqueta de la portada ya lo resuelve bien («Sin responder (1): Tú»): el hub real debería usar «Tú» y ponerlo primero.

**[P2] Mensajes en rojo de marca.** Cada mensaje enviado lleva relleno `brand`. En una conversación larga, el rojo se vuelve el color dominante de la página sin señalar ninguna acción. Lo que conviene: los mensajes propios en `line`/`panel` elevado y el rojo solo en el botón de enviar. La conversación deja además un gran vacío sin estado ni sugerencias cuando hay pocos mensajes.

**[P2] Notificaciones sin jerarquía.** Las no leídas llevan fondo rojizo y punto rojo a la vez, y «Marcar todas como leídas» también va en rojo, junto a «Borrar todas». La columna es estrecha y está centrada, a diferencia del resto de páginas, que alinean a la izquierda. Lo que conviene: marcar las no leídas con el punto y el peso del texto, y la acción masiva como botón secundario.

**[P2] Formato roto en la descripción de campaña.** «Sobre la campaña» muestra `*Dungeons & Dragons*` con los asteriscos: el usuario escribe Markdown y el editor es BBCode. Hace falta ayuda de formato visible en el editor o aceptar el Markdown más común (cursiva y negrita).

**[P2] Menú de usuario redundante.** El menú tiene seis entradas: Ver mi perfil, Mis amigos, Mensajes, Editar perfil, Mi cuenta y Cerrar sesión. «Editar perfil» y «Mi cuenta» llevan a la misma sección de Ajustes, y Mensajes ya tiene icono propio en la cabecera. Se puede reducir a Mi perfil, Ajustes y Cerrar sesión.

**[P2] Registro con fricción y sin privacidad.** «Crear cuenta» pide repetir la contraseña aunque ya hay botón de mostrarla, y no enlaza a ninguna política de privacidad, aunque se piden el correo y luego la ubicación (el propio layout deja pendiente el «Aviso legal»). Para un TFG público en la UE, el enlace a la privacidad es obligatorio (RGPD). El hueco ya está preparado (`app/components/auth/LegalNote.tsx`, montado en `RegisterForm`): solo faltan las páginas y sus rutas.

**[P2] La vuelta tras iniciar sesión pierde la ruta.** Al abrir `/systems/dnd-2024/classes` sin sesión, el destino guardado es `next=/systems/dnd-2024`: tras entrar, el usuario no vuelve a Clases. `requireUser` recibe solo el sistema desde el layout.

### P3 · Pulido

**[P3] `proxy.ts` sin efecto.** `app/components/proxy.ts` no se ejecuta (Next solo lo lee en la raíz del proyecto o en `src/`), y su `matcher` incluye `/personajes`, una ruta que no existe. Hoy la protección real la hacen `requireUser` y los `redirect` de cada página. Conviene borrarlo o moverlo a la raíz, para que nadie confíe en él.

### Lo que funciona en estas vistas
- **Iniciar sesión y Crear cuenta**: etiquetas visibles, iconos en los campos, mostrar contraseña, ayuda útil («Una frase de varias palabras es fácil de recordar»), y «Mantener la sesión» explicado con su consecuencia.
- **La portada** enseña el producto con maquetas reales («Datos de ejemplo») en vez de describirlo. Es la base del héroe propuesto en 5.6.
- **La campaña vista por la jugadora**: la próxima sesión y la asistencia son lo primero, «Mi ficha · Beleth» está a un toque y las acciones de DM no aparecen.
- **El asistente** pregunta primero por el sistema antes de responder, y la API limita las peticiones por IP (20 cada 10 minutos).
- **Social**: estado «Busco grupo» con «¿Quién lo ve?», una buena decisión de privacidad.

### Lo que cambia en la propuesta de rediseño
- La sección **Sistemas** pasa a ser la puerta de entrada pública (modo Persuade/Read) y la portada la enlaza de verdad. Ver 5.6.
- La **navegación de visitante** (5.4) es otra: Sistemas, Iniciar sesión y Crear cuenta; el rail y la barra inferior solo aparecen con sesión.
- **Mensajes y notificaciones** entran en la regla del dado único: sin rellenos rojos de contenido.

---

## 4. Patrones sistémicos y lo que funciona

### Patrones
- **El sistema está escrito, pero no encapsulado.** Casi todo se estiliza con utilidades sueltas en cada componente; `formStyles.ts` cubre botones e inputs, pero no tarjetas, chips, badges, cabeceras de sección ni modales. Por eso cada regla de `DESIGN.md` se incumple en algún sitio: no hay un único lugar donde cumplirla.
- **Los modales se reinventan.** 9 superposiciones, 3 implementaciones de foco distintas.
- **El rojo se usa como «importante» en vez de como «acción principal / estado activo».**
- **Lo móvil se resuelve apilando** la versión de escritorio, salvo la barra rápida de PG/CA de la ficha, que es justo el patrón correcto y debería extenderse.

### Lo que funciona (mantener)
- `DESIGN.md` y `PRODUCT.md`: reglas con nombre, razonadas y con fecha. Es la base sobre la que se puede rediseñar sin perder coherencia.
- Enlace «Saltar al contenido», `:focus-visible` global en rojo brasa, `lang="es"`, 311 `aria-label`, ningún `div` con `onClick`.
- `ui/Dialog.tsx`: foco inicial, foco atrapado, Escape y retorno del foco al botón que lo abrió. Es el modelo a generalizar.
- Impresión de la ficha en claro con la misma jerarquía: poca gente lo hace bien.
- La barra rápida pegajosa de la ficha móvil (PG, CA, Normal/Ventaja/Desventaja).
- Sin desbordamiento horizontal a 375 px en ninguna pantalla recorrida.
- El Inicio con sesión ya es un hub útil (próxima sesión, asistencia, continúa donde lo dejaste).

---

## 5. Propuesta de rediseño: «Tapete y pergamino»

> Esta sección es una propuesta de dirección, no una especificación cerrada. Respeta los compromisos de marca de `PRODUCT.md` (nombre y logotipo con el dado, tema oscuro, rojo de marca, iconos propios) y cambia todo lo demás. Si se adopta, sustituye a las secciones Colors, Typography, Layout y Components de `DESIGN.md`.

### 5.1 La idea

Hoy Roll2Go parece «una app oscura con acento rojo». La propuesta es que parezca **lo que es: una mesa de juego con hojas de personaje encima**.

Dos materiales, con papeles distintos:
- **El tapete** (la aplicación): oscuro, mate, con un leve matiz verde-pizarra en lugar del gris neutro frío. Es el fondo donde se colocan las cosas: navegación, listas, campañas.
- **El pergamino** (lo que se lee y se rellena): la ficha, las reglas y el diario se presentan como hojas. En pantalla siguen en oscuro (compromiso de marca), pero con un tono cálido propio, una tipografía de lectura con serifa y un trazado de «casillas» que recuerda a la hoja impresa. Al imprimir, el pergamino pasa a papel real: el puente entre pantalla e impresión deja de ser un parche (`--color-white: #111`) y pasa a ser la idea central.

El rojo vuelve a ser **el dado**: solo la acción principal, el estado activo y lo que se tira.

**Dónde va la audacia (una sola cosa):** la **ficha viva**. Es la superficie más usada (principio 1 de `PRODUCT.md`) y la que diferencia a Roll2Go de Nivel20 o D&D Beyond. Todo lo demás se calma para que la ficha destaque.

### 5.2 Paleta

| Token | Nombre | Hex | Uso |
|---|---|---|---|
| `table` | Tapete | `#14181a` | Fondo de la app (sustituye a `surface #121214`: pizarra en vez de gris frío). |
| `table-raised` | Tapete alto | `#1d2326` | Paneles de navegación, listas, tarjetas de la app. |
| `sheet` | Pergamino nocturno | `#24201c` | Ficha, prosa de reglas, diario y foro: el «papel» en pantalla. |
| `ink` | Tinta | `#efe8dc` | Texto sobre pergamino (cálido); `fg #f2f4f3` sobre tapete. |
| `ink-muted` | Tinta gastada | `#b9b0a3` | Secundario sobre pergamino (≥ 7:1 sobre `sheet`). |
| `rule` | Pauta | `#3d3731` / `#36403f` | Líneas de casilla sobre pergamino / bordes sobre tapete. |
| `brand` | Rojo dado | `#d0303a` | Sin cambio. Acción principal y estado activo. |
| `brand-soft` | Rojo brasa | `#f27474` | Sin cambio. Rojo como texto o icono, lo que se tira. |
| `heal` | Verde curación | `#6fd08c` | Solo PV y curación (hoy `success`, que se usa para todo). |
| `warning` | Ámbar | `#e0a33a` | Nuevo token (hoy es un hex suelto en admin). Concentración, PV bajos antes de cero. |

**Acento por sistema (nuevo).** Cada sistema del catálogo tiene un color propio que solo tiñe su cabecera, su icono y el filete de sus tarjetas, nunca acciones: D&D 5.5 rojo dado, Pathfinder 2 azul cobalto, Vampiro carmesí oscuro, La Llamada de Cthulhu verde abisal, Daggerheart oro viejo. Da identidad a la sección Sistemas y ayuda a saber en qué sistema estás cuando haya más de un creador.

Verificar todos los pares con contraste ≥ 4,5:1 antes de fijarlos (`/impeccable colorize` con el validador).

### 5.3 Tipografía

Montserrat + Open Sans es la pareja más repetida de la web (el detector la marca). La propuesta separa las tres voces del producto:

| Rol | Familia | Por qué |
|---|---|---|
| Interfaz, navegación, botones, números de la ficha | **Atkinson Hyperlegible Next** | Diseñada para baja visión: distingue `1 l I` y `0 O`, algo crítico en modificadores (+1, −1, 11). Encaja con el objetivo WCAG AA de `PRODUCT.md` y tiene cifras tabulares para alinear PV, CA y bonificadores. |
| Prosa de reglas, descripciones, diario, foro | **Literata** (serifa) | Pensada para lectura larga en pantalla, con buen soporte del español. Da el «pergamino» sin caer en lo pseudo-medieval. Interlineado 1,65, ancho máximo 68ch. |
| Marca y nombres de sistema | **Lilita One** | Se conserva, solo en el logotipo, los nombres de sistema y el número grande de la iniciativa y la CA. |

Escala (base 16 px, razón 1,2): 12 · 14 · 16 · 19 · 23 · 28 · 33 · 40. Desaparecen 13 px, 10 px, 11 px y los `.93rem`/`.95rem`. Las mayúsculas quedan solo para las abreviaturas de características (FUE, DES…), que lo son por convención del juego.

### 5.4 Estructura y navegación

```
ESCRITORIO (≥ 1024 px)                       MÓVIL (< 768 px)
┌────┬──────────────────────────────┐        ┌─────────────────────┐
│ R2 │  Cabecera de página    [CTA] │        │ ‹ Borin   PG 23 CA16│ ← barra de mesa fija
│    ├──────────────────────────────┤        ├─────────────────────┤
│ ⌂  │                              │        │                     │
│ ☰  │   contenido (tapete)         │        │   contenido         │
│ 🎲 │   ┌───────── hoja ─────────┐ │        │                     │
│ ⚔  │   │  ficha / reglas         │ │        │                     │
│ 👥 │   │  (pergamino)            │ │        │                     │
│    │   └─────────────────────────┘ │        ├─────────────────────┤
│ ✦  │                              │        │ ⌂  🎲  ⚔  👥  ✦     │ ← barra inferior
└────┴──────────────────────────────┘        └─────────────────────┘
 rail de 72 px, se expande a 240 px            Inicio · Personajes · Campañas
 con etiquetas al pasar o fijar                 · Social · Asistente
```

- **Rail lateral en escritorio y tablet** (desde 768 px): sustituye la barra superior y elimina la hamburguesa entre 768 y 1248 px. Mensajes, notificaciones y cuenta van al pie del rail.
- **Barra inferior en móvil** con cinco destinos. El asistente deja de ser un botón flotante que tapa contenido (hoy obliga a `pb-22` en `main` y `pb-24` en el pie) y pasa a ser el quinto destino.
- **Alineación a la izquierda** en todo el producto (modo Operate). Solo el 404 y la portada sin sesión centran.
- **Cabecera de página uniforme**: migas de pan («Galatea › Personajes») en vez de «‹ Volver», h1, y como mucho una acción principal a la derecha.

### 5.5 La ficha viva (pieza firma)

La ficha es una **hoja** sobre el tapete, con su propia lógica:

```
┌─────────────────────────── hoja (pergamino) ───────────────────────────┐
│ [retrato] Borin Prueba                      PG ████████░░ 23/23  CA ⛉16│
│           Guerrero 2 · Enano · Soldado      Iniciativa +1   Vel. 30    │
│           Galatea                           [ Normal | Ventaja | Desv. ]│
├────────────┬───────────────────────────────────────────────────────────┤
│ FUE  +3    │  Combate · Inventario · Rasgos · Notas · Trasfondo        │
│ ▢ salv +5  │  ┌─────────────────────────────────────────────────────┐  │
│ DES  +1    │  │ Espadón   1,5 m   [ +5 ]   [ 2d6+3 cortante ]        │  │
│ ...        │  │ Jabalina  9/36 m  [ +5 ]   [ 1d6+3 perforante ]      │  │
│ Habilidades│  └─────────────────────────────────────────────────────┘  │
└────────────┴───────────────────────────────────────────────────────────┘
```

- **Las casillas de la hoja de papel** como lenguaje visual: características y salvaciones en casillas con pauta fina (`rule`), no en tarjetas redondeadas dentro de tarjetas. Una sola superficie (`sheet`) dividida por pautas, en lugar de once paneles.
- **Las tiradas son fichas táctiles**: `[ +5 ]` y `[ 2d6+3 ]` son botones de 44 px de alto con el número en Atkinson tabular. El rojo brasa marca lo que se tira; al tirar, el resultado aparece en el propio botón (una única animación de «dado que cae», 300 ms, desactivable).
- **PV como barra**, con el número grande y los botones Daño/Curar a los lados. Ámbar por debajo de la mitad, rojo dado por debajo de un cuarto (regla del dado en la ficha).
- **Modo mesa** (móvil y opcional en escritorio): la barra de PG/CA/modo ya existente se convierte en la cabecera fija, y las acciones de gestión (subir nivel, borrar nivel, editar, imprimir) pasan a un menú «Más». Lo destructivo nunca al lado de lo frecuente.
- **Las secciones vacías se pliegan** (Inmunidades, Vulnerabilidades, Inmunidad a estados): una línea «Sin defensas especiales · Añadir», no cuatro cajas vacías.

### 5.6 Resto de superficies

| Superficie | Cambio principal |
|---|---|
| **Portada sin sesión** (modo Persuade) | El héroe es una ficha real animándose sola: se rellena una característica, se tira un ataque, baja una barra de PV. Muestra el producto en lugar de describirlo. El lanzador de dados pasa a ser un detalle dentro de esa ficha. Se elimina «tarjeta dentro de tarjeta». |
| **Inicio con sesión** | Se mantiene la estructura del hub. La próxima sesión se presenta como una «invitación» con la fecha en grande y la respuesta de asistencia como acción principal; «Continúa donde lo dejaste» pasa a una fila horizontal de mini-fichas (retrato, nombre, PV, CA). |
| **Sistemas** | Nueva `/systems` con los sistemas como «cajas de juego» con su color propio. Dentro, el catálogo es una lista densa con retrato pequeño y filtros, con las tarjetas grandes reservadas a la primera visita. La tarjeta entera es el enlace; desaparece «VER DETALLES». Los «Próximamente» se agrupan en una sola línea al final. |
| **Mis personajes** | Las tarjetas se convierten en mini-fichas (PV, CA, nivel y campaña) para saber de un vistazo cuál llevar a la mesa. Los borradores, en una franja propia con progreso neutro. |
| **Campaña** | Cabecera con la portada a sangre y el nombre en Lilita sobre ella; el resumen como «tablero del DM» (próxima sesión, grupo con PV y CA en una tabla, última partida). Diario y foro en pergamino con Literata. |
| **Creador y subida de nivel** | Pasos en el rail izquierdo como una lista de comprobación (es una secuencia real, así que aquí sí van numerados), la vista previa de la ficha siempre visible a la derecha en escritorio y como hoja inferior deslizable en móvil. |
| **Formularios y ajustes** | Etiquetas encima, ayuda debajo, error en `danger` con icono y foco al primer campo con error. Un único estilo de campo. |
| **Modales** | Todos con `<dialog>` nativo, sin desenfoque de fondo (oscurecido al 70 %), hoja inferior en móvil. |

### 5.7 Movimiento

- Una sola coreografía con intención: **la tirada de dados** (el resultado «cae» en el botón). Es el gesto del producto.
- El resto, solo respuesta a acciones: abrir, plegar, confirmar, en 150–200 ms con opacidad y color.
- Se eliminan los `fade-up` escalonados de las listas y el `hover:-translate`/`scale-105` de las tarjetas de sistema.
- Con movimiento reducido: la tirada muestra el número sin caída, y se conservan las transiciones de color.
- La dependencia `tailwindcss-motion` está instalada y casi sin uso (6 usos de `motion-reduce:` nativos de Tailwind, ninguno de la librería): eliminarla o adoptarla, no ambas cosas.

### 5.8 Lo que no cambia

El logotipo con el dado, el rojo de marca, el tema oscuro, los iconos de `public/assets/icons/` (la carpeta `light/` intacta), los retratos de clase y especie fundidos con su fondo, la terminología en español y la impresión en claro.

---

## 6. Plan de trabajo recomendado

Ordenado para que cada fase deje la web mejor aunque no se haga la siguiente.

**Fase 0 · Arreglos (≈ 1 día)**
1. **[P0] `/impeccable harden`**: página `/systems`, hora de la sesión con zona horaria explícita, `loading.tsx` y `error.tsx` en personajes, ficha, sistemas y social.
2. **[P1] `/impeccable harden`**: migrar los tres modales sin foco atrapado a `ui/Dialog`; quitar el `<main>` anidado; texto alternativo en BBCode, trasfondo y unirse.
3. **[P1] `/impeccable clarify`**: filtrar y traducir la lista de maestrías de armas.
4. **[P1] Decisión de producto + `/impeccable onboard`**: abrir el catálogo de Sistemas sin sesión (o cambiar la promesa de la portada), menú de visitante sin destinos privados, `next` con la ruta completa y enlace a la política de privacidad en el registro.

**Fase 1 · Sistema encapsulado (≈ 3–4 días), sin cambiar todavía la estética**
5. **[P2] `/impeccable extract`**: componentes `Card`, `Chip`, `Badge`, `SectionHeader`, `PageHeader`, `IconButton` (44 px), `Button` (primario/secundario/fantasma/peligro). Token `warning`.
6. **[P2] `/impeccable polish`**: `text-white` → `text-fg`, hex → tokens, radios a 6/12 px.
7. **[P2] `/impeccable typeset`**: escala única, fuera mayúsculas decorativas.
8. **[P1] `/impeccable quieter`**: el rojo vuelve a ser solo el dado (también en mensajes, notificaciones y portada); fuera `backdrop-blur`.
9. **[P1] `/impeccable animate`**: movimiento reducido con alternativa, no apagado total.

**Fase 2 · Rediseño «Tapete y pergamino» (≈ 2–3 semanas)**
10. **`/impeccable shape`** sobre la ficha para cerrar la estructura de 5.5 con datos reales, y prototipo en una rama.
11. Nuevos tokens y tipografías en `globals.css` y `layout.tsx`; actualizar `DESIGN.md` (`/impeccable document`).
12. **[P1] `/impeccable adapt`**: rail lateral y barra inferior (con sesión) y menú de visitante; ficha en modo mesa con objetivos de 44 px.
13. **`/impeccable layout`** superficie a superficie en el orden de uso: ficha → Mis personajes → Inicio → campaña → creador → sistemas → resto.
14. **`/impeccable delight`**: la tirada de dados como única coreografía.
15. **`/impeccable audit`** de nuevo para medir la mejora, y **`/impeccable polish`** como cierre.

---

## 7. Apéndice: mediciones

| Patrón | Recuento en `app/` |
|---|---:|
| `text-white` | 201 |
| `text-gray-*` | 6 |
| Hex arbitrarios `[#…]` | 11 |
| `uppercase` | 26 |
| `rounded` (4 px) / `rounded-md` / `rounded-lg` / `rounded-xl` / `rounded-2xl` | 38 / 265 / 44 / 111 / 5 |
| `shadow-*` | 57 |
| `backdrop-blur` | 11 |
| `text-xs` | 280 |
| `<img>` (sin `next/image`) / `next/image` | 22 / 9 |
| `aria-label` | 311 |
| Superposiciones modales / que usan `ui/Dialog` | 9 / 6 |
| Objetivos < 24 px en la ficha a 375 px | 86 |
| Avisos del detector en código (27 escala tipográfica, 3 `side-tab` falsos positivos) | 30 |
| Avisos del detector en la portada renderizada | 4 (2 viudas, fuente sobreutilizada, tarjeta en tarjeta) |

---

## Estado de la Fase 0 (2026-11-17)

Aplicada en el árbol de trabajo, sin commit. Verificación: `tsc` sin errores, ESLint limpio en los archivos tocados y 124 archivos de prueba con 1485 pruebas superadas (5 nuevas). En el navegador, sin sesión, a 1440 y a 375 px: `/systems`, el catálogo de clases, el detalle de Bárbaro, las especies, el menú de visitante y la hora de la sesión en el HTML del servidor.

| Hallazgo | Cambio |
|---|---|
| `/systems` daba 404 | Nueva `app/(main)/systems/page.tsx` con la rejilla de sistemas. |
| Hora de la sesión distinta en servidor y cliente | `LocalDate` y `SessionDate` pintan en el servidor con la zona del usuario: cookie `tz`, guardada por `TimeZoneProvider` en `app/(main)/layout.tsx`, y `Europe/Madrid` por defecto. Comprobado: `2026-11-21T17:00Z` sale como «18:00» ya en el HTML del servidor (antes, «17:00»). |
| Sin estado de carga ni de error | `loading.tsx` y `error.tsx` en `characters/`, `characters/[id]/`, `systems/` y `social/`; el error común está en `ui/RouteError.tsx`. |
| Tres modales sin foco atrapado | Nuevo `ui/useFocusTrap.ts` en `NewCharacterDialog`, `DeleteCharacter` y el aviso de salida del creador. También devuelve el foco al botón que abrió el modal. |
| `<main>` anidado | `ProfileView` usa `<div>`. |
| Imágenes sin texto alternativo | BBCode admite `[img=descripción]` (el editor lo propone y lo explica en la guía); sin descripción, «Imagen adjunta». La imagen del aspecto lleva «Imagen del personaje». |
| Armas de fuego sin traducir | 8 nombres nuevos en `es.json`, importados con `npm run import:5etools -- --data ../5etools/5etools-src/data --source XDMG --only item` (621 actualizadas, 0 creadas, 0 borradas; antes, una simulación con `--dry-run`). Comprobado en la base de datos. La caché del catálogo tarda hasta 1 h en renovarse, o al reiniciar el servidor. |
| Catálogo tras el inicio de sesión | El catálogo de Sistemas es público: sin sesión se ven los libros oficiales públicos (`visibleBooksFilter(null)`) y con sesión, también los propios. Crear personajes y campañas sigue pidiendo cuenta. Con esto desaparece también el problema del `next` sin la ruta completa. |
| «Sistemas» parecía activo | Usa los mismos colores que el resto de enlaces del menú (`muted`/`fg`, icono en `brand-soft` cuando está activo). |
| Menú de visitante con destinos privados | Sin sesión, el menú solo muestra Inicio y Sistemas. |

**Sin hacer en esta fase:**
- **Política de privacidad:** hace falta redactar el texto legal, y eso no se ha inventado. `LegalNote.tsx` la mostrará en cuanto existan las rutas.
- **Comprobaciones con sesión en el navegador:** el foco atrapado en los modales y los esqueletos de carga no se han probado con sesión, porque no se ha iniciado sesión con la contraseña de nadie. Están cubiertos por tipos y lint, no por una prueba en pantalla.
- **Nombres de rasgos sin traducir en Especies:** también se ven sin sesión («Celestial Resistance, Darkvision…»). Es otro hueco de `es.json` que queda para la Fase 1.

### Comprobado con sesión (2026-11-17)

- **Hora de la sesión:** el HTML del servidor y el navegador dicen lo mismo (16:16).
- **Foco en «Prepara tu personaje»:** tras 15 Tab y 9 Mayús+Tab, el foco sigue dentro del diálogo; al cerrar con Escape, vuelve a «Crear personaje».
- **Armas de fuego:** la ficha toma el nombre en español (`nameEs`), pero sigue mostrando el inglés hasta que caduque la caché del catálogo (1 h) o se reinicie el servidor.

## Estado de la Fase 1 (2026-11-17)

Aplicada en el árbol de trabajo, sin commit. Verificación:
- `tsc` sin errores y ESLint limpio en `app`, `lib` y `tests`.
- 124 archivos de prueba con 1485 pruebas superadas.
- El detector de impeccable pasa de 30 avisos a 3, que son los tres `side-tab` permitidos por DESIGN.md.
- En el navegador, con sesión: Clases, Mis personajes, Notificaciones, una conversación, el asistente y la ficha. La regla de movimiento reducido está en el CSS compilado.

| Paso | Cambio |
|---|---|
| Tokens | Cambios hechos: <br>• 125 `text-white` → `text-fg`; quedan 76, todos sobre fondo de color pleno. <br>• `text-gray-*` y los hex sueltos → tokens. <br>• Nuevo token `warning`. <br>• Radios: `card` a 12 px, 38 `rounded` (4 px) → `rounded-md` y `rounded-2xl` → `rounded-xl`. |
| Tipografía | Cambios hechos: <br>• Nuevo paso `text-meta` (13 px), que sustituye a los 21 `text-[13px]`. <br>• 11 px, 10 px, `.85`, `.93`, `.95`, `1.15` y `3.4rem` llevados a la escala. El campo del asistente queda a 16 px, que además evita el zoom de iOS al enfocarlo. <br>• Fuera las mayúsculas en 12 títulos y etiquetas (página de clase, accesos rápidos, «Próximamente», filtros, etiquetas de diálogos). |
| Rojo y desenfoques | El rojo deja de usarse en: <br>• «Ver detalles» del catálogo, que pasa a secundario. <br>• La barra de progreso de los borradores. <br>• La campaña en la tarjeta de personaje. <br>• Los mensajes propios y los del asistente, y la cabecera del asistente. <br>• El fondo de las notificaciones sin leer y «Marcar todas como leídas». <br>• «Crear cuenta» del menú. <br>Además, fuera los 11 `backdrop-blur`; las barras pegajosas pasan a opacas. |
| Movimiento reducido | Ya no se apaga todo. Las entradas pasan a un fundido corto, solo se animan color y opacidad, el pulso de los esqueletos se quita y el giro de los cargadores se mantiene. |
| Piezas compartidas | En `formStyles`: `pageTitle`, `ghostButton`, `iconButton` (44 px), `chip`, `chipActive` y `badge`. Ya se usan en Sistemas y en los accesos rápidos. DESIGN.md recoge los tokens nuevos y el estado de la migración. |

**Sin hacer en esta fase:**
- **Las tarjetas con `rounded-lg`** (8 px, 44 usos): se dejan para cuando se toquen, como indica DESIGN.md.
- **Adoptar `iconButton` en la ficha:** los objetivos táctiles de 17–20 px son el paso `adapt` de la Fase 2.
- **«Galatea» en rojo brasa en la cabecera de la ficha:** sigue así; se revisará con la cabecera en la Fase 2.
- **Los nombres de rasgos de especie sin traducir.**
