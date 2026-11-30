# Auditoría integral de UI/UX — Roll2Go

**Fecha:** 30 de noviembre de 2026 · **Entorno:** `next dev` en `http://localhost:3000`, rama `main` con cambios sin confirmar · **Método:** navegación real con Playwright (Chromium), capturas en 6 resoluciones, axe-core 4 (WCAG 2.2 A/AA), recorrido con teclado, mediciones en DOM y lectura del código responsable.

Documentos:
- Informes por sección en [`sections/`](sections/)
- Plan de implementación: [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md)
- Prototipos independientes: [`prototypes/asistente-acoplado.html`](prototypes/asistente-acoplado.html), [`prototypes/inicio-con-sesion.html`](prototypes/inicio-con-sesion.html)
- Capturas de esta auditoría: prefijo `r2-` en [`screenshots/`](screenshots/). Las capturas `.jpg` sin prefijo son de la auditoría del 24-11 y se conservan.

---

## 1. Resumen ejecutivo

Roll2Go tiene **una identidad reconocible y una base funcional muy completa** —ficha de personaje densa y operativa, creador fiel a las reglas, campañas con pantalla del DM, diario y foro, y un asistente con conciencia de contexto— y **pasa limpio la comprobación automática de accesibilidad** (0 violaciones en 16 de 18 páginas). No se ha encontrado ningún P0.

Lo que separa a Roll2Go de un producto profesional no es la falta de funciones sino **la prioridad y la coherencia de lo que ya existe**:

1. **Lo importante llega tarde.** Banners de 300 px, carruseles de borradores y cabeceras de identidad ocupan la primera pantalla de Inicio, Mis personajes, Campañas y la ficha móvil. El usuario recurrente nunca ve sus personajes al entrar.
2. **La interfaz se oculta a sí misma.** Una animación de entrada deja la ficha, el creador y los diálogos **invisibles ~2,5 s** (observado en desarrollo); el Asistente flota **encima** de los datos sobre los que se le pregunta.
3. **Las reglas no se presentan de forma uniforme.** Pies y metros mezclados en la misma ficha, contenido en inglés sin distinguir junto al español, tablas de reglas aplanadas en texto, y una respuesta del asistente con errores de reglas sin manera de verificarla.
4. **Cada página resuelve lo mismo de forma distinta.** Cinco anchos de contenedor, cuatro estilos de filtro, tres migas de pan y el rojo de marca usado a la vez para acción, peligro, dato y decoración.

Las mejoras de mayor retorno son de **esfuerzo bajo**: quitar la animación de entrada en superficies de trabajo, reordenar Mis personajes, separar la conversación del asistente por borrador, unificar unidades, compactar cabeceras y unificar el formulario de recuperación. Las de mayor impacto estético y de producto son de **esfuerzo medio**: Inicio con sesión con contenido propio, asistente acoplado, ficha móvil priorizada y un paso de revisión en el creador.

## 2. Evaluación global

| Criterio | Nota (0–10, orientativa) | Justificación |
|---|---|---|
| Calidad visual | 7 | Portada, tarjetas de clase y campañas de nivel alto; listados y formularios planos. |
| Jerarquía visual | 6 | Cabeceras decorativas y elementos secundarios por delante de la tarea. |
| Coherencia | 5,5 | Anchos, filtros, migas, unidades, idioma y uso del rojo varían entre páginas. |
| Usabilidad | 6,5 | Flujos completos; pasos de más y contenido invisible al cargar. |
| Accesibilidad | 7,5 | Etiquetado y foco excelentes; objetivos pequeños, gestión de capas y móvil mejorables. |
| Diseño responsive | 6,5 | Sin desbordes; prioridades inadecuadas en móvil y espacio desaprovechado en QHD. |
| Identidad visual | 7,5 | Ilustraciones, iconos de clase y logotipo propios; partes de la app recaen en lo genérico. |
| Acabado profesional | 6,5 | Detalles de idioma, unidades, placeholders y datos de prueba visibles. |

Las notas son valoraciones de diseño, no mediciones. No se han hecho pruebas con usuarios.

## 3. Fortalezas que conservar

- **Ficha de personaje** densa y completa: tiradas con ventaja/desventaja, recursos, estados, conjuros con CD y preparación, PV con temporales y descansos ([ficha](screenshots/character-sheet/r2-1440x900-sheet-full.png)).
- **Identidad de la portada**: hero ilustrado, tarjetas temáticas con color por sección y franja de piedra como firma ([portada](screenshots/home/r2-1440x900-public-fold.png)).
- **Catálogo de clases y tabla de progresión** al nivel de las referencias del sector ([mago](screenshots/compendium/r2-1440x900-class-detail-mago-full.png)).
- **Campañas**: pestañas claras, Pantalla del DM, diario con visibilidad explícita, foro con respuestas y reacciones ([campaña](screenshots/campaigns/r2-1440x900-dm-home.png)).
- **Formularios accesibles**: `autocomplete`, `aria-invalid`, `aria-describedby`, foco al primer error ([registro](screenshots/authentication/r2-1440x900-sign_up-empty-submit.png)).
- **Ajustes** con vista previa en vivo y «Ver como visitante» ([ajustes](screenshots/settings/r2-1440x900-profile.png)).
- **Asistente con contexto** (ficha, creación, subida, campaña) y sistema bloqueado explicado ([asistente](screenshots/assistant/r2-1440x900-open-sheet.png)).
- **Foco visible** en todos los controles recorridos y **0 controles sin nombre accesible** en la ficha (263 botones).

## 4. Debilidades principales

1. Primer pliegue ocupado por decoración y tareas secundarias (Inicio con sesión, Mis personajes, Campañas, ficha móvil).
2. Animación de entrada que deja contenido de trabajo invisible.
3. Asistente superpuesto al contenido y con contexto compartido entre borradores.
4. Presentación de reglas no uniforme: unidades, idioma, tablas.
5. Sistema de componentes no aplicado de forma consistente (contenedores, filtros, cabeceras, rojo).
6. Decisiones del creador ocultas en `select` y sin revisión final.

## 5. Problemas globales (transversales)

| ID | Problema | Evidencia | Causa / archivos | Prioridad · Esfuerzo |
|---|---|---|---|---|
| **G-01** | `animate-fade-up` con `animation-fill-mode: backwards` mantiene la ficha, el creador, la subida de nivel y diálogos a **opacidad 0 ~2,5–2,7 s** tras la carga (medido: `currentTime 0` en 9 muestras de 300 ms). | [ficha](screenshots/character-sheet/r2-1440x900-sheet-fold.png), [creador](screenshots/character-creator/r2-1440x900-draft-open.png), [diálogo](screenshots/character-creator/r2-1440x900-new-dialog.png) | `app/globals.css:49`; `SheetLayout.tsx:110-121`; 36 líneas con `animate-fade-up` en `app/`. Observado en `next dev` (hidratación lenta): **verificar en `next build && next start`**. Aun si en producción dura menos, Operate/Create no deberían partir de opacidad 0. | **P1** · Bajo |
| **G-02** | Cabecera global no fija (`Navbar.tsx:280`, `relative`) en páginas de 2.600–19.000 px; creador y subida sin barra de acciones fija. | Mediciones de `scrollHeight`; [creador móvil](screenshots/character-creator/r2-390x844-step-clase-bottom.png) | `Navbar.tsx`, `CharacterCreator.tsx`, `LevelUpWizard.tsx` | P2 · Medio |
| **G-03** | Botón flotante «Asistente» visible para visitantes y superpuesto a tarjetas, filas y paneles en casi todas las páginas. | [portada](screenshots/home/r2-1440x900-public-fold.png), [ficha](screenshots/character-sheet/r2-1440x900-sheet-full.png), [dotes](screenshots/compendium/r2-1440x900-systems_dnd-2024_feats.png) | `OpenAssistantButton.tsx` | P2 · Bajo |
| **G-04** | Cinco anchos de contenedor: catálogos/campañas ~1240, clases ~1200, perfil ~1060, mensajes ~1080, notificaciones 632, ficha ~1400. | Capturas de cada sección | Contenedores por página | P2 · Bajo |
| **G-05** | Banners de sección de ~300 px con franja de piedra en Mis personajes, Mis campañas y Social; banner de campaña repetido en cada pestaña. | [personajes](screenshots/characters/r2-1440x900-list-full.png), [campañas](screenshots/campaigns/r2-1440x900-list.png), [social](screenshots/social/r2-1440x900-social.png) | Banner de sección; `campaigns/[id]/(view)/layout.tsx` | **P1** (móvil) · Bajo |
| **G-06** | Contenido sin traducir mezclado sin distinción (dotes, trasfondos, clases homebrew, descripción de clase en el creador, «LVL»). | [dotes](screenshots/compendium/r2-1440x900-systems_dnd-2024_feats.png), [creador](screenshots/character-creator/r2-1440x900-step2-clase.png), [subida](screenshots/level-up/r2-1440x900-wizard-step1.png) | Datos 5etools, `UntranslatedTag.tsx` infrautilizado, `CharacterCard.tsx:69` | **P1** · Medio |
| **G-07** | Unidades mezcladas: «Velocidad (pies) 30», «1,5 m», «9 metros (30 pies)», «60 pies (18 m)», «30 pies» en el creador. | [ficha mago](screenshots/character-sheet/r2-1440x900-wizard-spells.png) | `CombatBox.tsx:33`, sentidos, conjuros, `CharacterSummary.tsx` | **P1** · Medio |
| **G-08** | El rojo de marca significa a la vez acción primaria, peligro, dato (daño, ataque, «2024»), navegación activa, recordatorio («Te toca») y decoración (subrayados de título). | Ficha, compendio, campañas | Uso de `brand`/`brand-soft` en badges y números | P2 · Bajo |
| **G-09** | Tipografía: mezcla Literata/Plus Jakarta dentro del mismo bloque; MAYÚSCULAS en navegación, pestañas de ficha y botones; negrita excesiva en respuestas del asistente. | [campaña](screenshots/campaigns/r2-1440x900-dm-home.png), [ficha](screenshots/character-sheet/r2-1440x900-sheet-full.png), [asistente](screenshots/assistant/r2-1440x900-open-creator.png) | `Navbar.tsx`, `SheetTabs.tsx`, `Bbcode.tsx`, prompt | P2 · Bajo |
| **G-10** | Ilustraciones que cambian de significado (arte de Comunidad para Borradores) o se repiten (arte de D&D en banda editorial, noticia y sistema). | [portada](screenshots/home/r2-1440x900-public-full.png), [hub](screenshots/home/r2-1440x900-auth-full.png) | `homeImages.ts`, `HomeNews.tsx` | P2 · Bajo |
| **G-11** | «Próximamente/En desarrollo» domina: 5/6 sistemas, 4/11 accesos del sistema; menús y diálogos ponen Pathfinder antes que D&D 5.5. | [menú](screenshots/compendium/r2-1440x900-systems-menu.png), [detalle](screenshots/compendium/r2-1440x900-systems_dnd-2024.png) | `SystemsMenu.tsx`, `NewCharacterDialog.tsx`, `SystemsCarousel.tsx` | P2 · Bajo |
| **G-12** | Cuatro estilos de filtro/pestaña: pills rellenas rojas (personajes), pills con borde rojo (diario/campañas), segmentado (dotes), pestañas subrayadas (campaña/social) + selects. | Capturas de cada listado | `ListFilters.tsx` y variantes locales | P2 · Medio |
| **G-13** | Rutas: soft-404 en slugs erróneos (200 + «página perdida»), `/characters/new` sin sistema → 404. | [soft-404](screenshots/compendium/r2-1440x900-soft404-wrong-slug.png), [404](screenshots/character-creator/r2-1440x900-new-entry.png) | `systems/[system]/page.tsx`, `characters/new/page.tsx` | P2 · Bajo |
| **G-14** | Objetivos táctiles <24 px: 38 en la ficha de escritorio; 1–3 por página en móvil. | Medición DOM | Iconos de acción | P2 · Bajo |
| **G-15** | Cuatro variantes de anillo de foco (outline brand-soft, outline fg, outline blanco 2,4 px, sombra). | Recorrido con teclado | Estilos locales | P3 · Bajo |

## 6. Problemas de consistencia (resumen)

| Elemento | Variantes observadas | Propuesta |
|---|---|---|
| Contenedor | 632 / 1060 / 1080 / 1200 / 1240 / 1400 px | Tres tokens: `--w-read: 768px`, `--w-app: 1280px`, `--w-operate: 1440px`. |
| Cabecera de página | Banner ilustrado 300 px · `PageHeader` con miga roja · miga gris «‹» · título suelto | `PageHeader` único: miga completa + título + descripción + acción; banner ilustrado solo en Inicio y Resumen de campaña. |
| Filtros | Pills rellenas · pills con borde · segmentado · pestañas · selects | `SegmentedFilter` (estado/rol) + `Select` (sistema/orden) + `SearchField`. |
| Badges | «2024» rojo · «Próximamente» gris · «Diriges» contorno · «LVL» | Badge neutro por defecto; color solo semántico (éxito/aviso/peligro). |
| Rojo de marca | Acción · peligro · dato · activo · decoración | Acción primaria y estado activo; peligro con `danger`; datos en `fg`. |
| Unidades | m, pies, ambas | Preferencia única. |
| Idioma | Español + inglés sin marcar | Español; inglés marcado con `UntranslatedTag` y filtrable. |

## 7. Evaluación por secciones

| # | Sección | Visual | Jerarquía | Coherencia | Usabilidad | A11y | Responsive | Identidad | Acabado | Informe |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Inicio | 7,5 | 6 | 6 | 6 | 8 | 7,5 | 8,5 | 7 | [01-inicio](sections/01-inicio.md) |
| 2 | Autenticación | 6 | 8 | 6,5 | 7,5 | 7,5 | 8,5 | 5 | 7 | [02-autenticacion](sections/02-autenticacion.md) |
| 3 | Sistemas y compendio | 7 | 6,5 | 5 | 6 | 8 | 7,5 | 7,5 | 6 | [03-compendio](sections/03-compendio.md) |
| 4 | Mis personajes | 6,5 | 5 | 6 | 7 | 7 | 6,5 | 7 | 6,5 | [04-mis-personajes](sections/04-mis-personajes.md) |
| 5 | Creador de personajes | 7 | 5,5 | 6,5 | 6 | 7 | 5,5 | 7,5 | 6 | [05-creador](sections/05-creador-de-personajes.md) |
| 6 | Ficha de personaje | 7,5 | 6,5 | 6 | 7,5 | 7 | 6,5 | 7,5 | 7 | [06-ficha](sections/06-ficha-de-personaje.md) |
| 7 | Subida de nivel | 6,5 | 6 | 7 | 7 | 8 | 7 | 6 | 6 | [07-subida](sections/07-subida-de-nivel.md) |
| 8 | Campañas | 7,5 | 6,5 | 7 | 7,5 | 7,5 | 6,5 | 8 | 7 | [08-campanas](sections/08-campanas.md) |
| 9a | Social | 6,5 | 6 | 6 | 6,5 | 7,5 | 7,5 | 6,5 | 6,5 | [09 § A](sections/09-social-perfil-ajustes.md) |
| 9b | Perfil | 7 | 7 | 6,5 | 7,5 | 8 | 7,5 | 7 | 6,5 | [09 § B](sections/09-social-perfil-ajustes.md) |
| 9c | Ajustes | 7,5 | 8 | 7 | 8 | 8 | 8 | 6,5 | 7,5 | [09 § C](sections/09-social-perfil-ajustes.md) |
| 10 | Asistente de Rol | 7 | 6,5 | 7 | 5,5 | 6,5 | 6,5 | 6 | 6 | [10-asistente](sections/10-asistente-de-rol.md) |

### Hallazgos P1 por sección (resumen)

- **Inicio:** HOME-01 el hub no muestra personajes, campañas ni sesión reales.
- **Autenticación:** AUTH-01 «Recuperar contraseña» no usa `AuthField` (sin `aria-invalid`, foco ni borde de error).
- **Compendio:** COMP-01 inglés sin marcar; COMP-02 dotes (19.270 px) y trasfondos sin paginar; COMP-03 tablas de linaje aplanadas.
- **Mis personajes:** CHAR-01 borradores antes que personajes.
- **Creador:** CRE-01 fade bloqueado; CRE-02 sin revisión final; CRE-03 habilidades en `select`; CRE-05 descripción de clase en inglés; CRE-06 sin barra fija en móvil; CRE-08 unidades.
- **Ficha:** SHEET-01 fade; SHEET-02 unidades; SHEET-03 móvil sin priorizar; SHEET-10 asistente encima.
- **Subida de nivel:** LVL-01 27 opciones de multiclase con duplicados en inglés; LVL-03 fade.
- **Campañas:** CAMP-01 banner repetido en cada pestaña.
- **Asistente:** ASIS-01 panel encima del contenido; ASIS-02 conversación compartida entre borradores (`lib/shared/assistant.ts:124`); ASIS-03 respuesta errónea sin verificación.

## 8. Identidad visual y estética

Roll2Go **sí** transmite «rol de mesa» donde usa sus ilustraciones (portada, tarjetas temáticas, clases, campañas). Pierde personalidad en tres zonas que hoy se ven como un panel genérico: **autenticación**, **listados textuales** (dotes, trasfondos, notificaciones) y **el asistente** (icono de robot, burbujas de chatbot). Propuestas con valor real, no decorativo:

- **Un color por sección, siempre** (personajes morado, campañas rojo, social verde) en tarjetas del Inicio, cabecera compacta de la sección y acentos: orienta sin texto.
- **Retratos como dato**: retrato por defecto por clase/especie en lugar de iconos sobre cuadrado gris; la galería de personajes debe parecer una mesa de héroes ([prototipo](prototypes/inicio-con-sesion.html)).
- **Emblema propio para el asistente** (dado/sello Roll2Go) en vez del robot genérico.
- **Tipografía editorial en Read**: Literata solo para bloques de reglas/prosa claramente delimitados.
- **Movimiento con intención**: tirada de dado animada en la demo y en la ficha (con `prefers-reduced-motion`), y nada de entradas con opacidad en Operate.

## 9. Diseño responsive (síntesis)

| Resolución | Resultado |
|---|---|
| 2560×1440 | Sin desbordes; contenedores estrechos con mucho vacío, hero desalineado, asistente ampliado de 720 px en una esquina. |
| 1920×1080 · 1440×900 · 1280×800 | Correctos; FAB tapa contenido; barras de acción partidas en el creador. |
| 768×1024 | Tarjetas del Inicio en una columna de ~270 px cada una; mucho desplazamiento. |
| 390×844 | **0 desbordes horizontales** en todas las páginas medidas. Problemas de prioridad: sin contenido propio en el primer pliegue (Inicio, personajes, campaña), ficha con cabecera de identidad a pantalla completa, creador sin barra fija, pestañas de campaña cortadas sin indicio. |

## 10. Accesibilidad (síntesis)

- **axe-core (WCAG 2.2 A/AA)** en 18 páginas con sesión: 0 violaciones en 16; `color-contrast` en pills vacías de Mis personajes (2,54:1) y `definition-list`/`dlitem` en el Resumen de campaña.
- **Teclado:** «Saltar al contenido» presente; foco visible en todo lo recorrido (4 estilos distintos, G-15).
- **Pendientes manuales:** H1 de la ficha incluye el pronombre (SHEET-04); encabezados duplicados por versiones móvil/escritorio en el DOM (ficha, creador); recuperación de contraseña sin asociación de error (AUTH-01); asistente no modal en móvil y Escape no escalonado (ASIS-08/09); menú móvil sin mover el foco; objetivos <24 px (G-14).
- **No verificado:** lector de pantalla real, zoom 200 %/reflujo a 320 px, alto contraste de Windows.

## 11. Alcance, método y límites

- **Cuentas:** dos cuentas de pruebas proporcionadas por el usuario (director y jugadora); las credenciales no se incluyen en ningún documento.
- **Datos:** no se creó, editó ni borró nada. Única acción con efecto: **una pregunta enviada al asistente** desde la ficha de Theren Teinithra (queda en su historial de conversaciones).
- **No existen** en el producto y por tanto no se auditan: conjuros, objetos, criaturas, estados y reglas en el compendio; Lore y gestión de permisos en campañas; descubrimiento de grupos.
- **Pendientes de revisión:** verificación de correo y restablecimiento real; paso de conjuros del creador; pasos Conjuros/PG/Confirmar de la subida de nivel; asistente en modo jugador de campaña y modo ayuda con preguntas; perfil de desconocido con privacidad restringida; bloquear/desbloquear.
- **Consola del navegador:** durante toda la navegación solo se registraron dos errores, ambos los 404 provocados a propósito al probar rutas inexistentes.
- **Entorno de desarrollo:** el indicador «N» de Next.js aparece en las capturas y no es parte del producto. Tiempos de carga y la duración del fade (G-01) deben confirmarse en build de producción.
- **Capturas:** 129 PNG (~50 MB). Si se van a versionar, conviene convertirlas a WebP/JPEG.

## 12. Conclusiones

Roll2Go ya tiene lo difícil: reglas, datos, ficha y una identidad ilustrada. Para competir con D&D Beyond o Demiplane necesita **dejar de esconder su mejor contenido** y **hablar un único idioma visual**. La secuencia recomendada (detallada en el [plan](IMPLEMENTATION_PLAN.md)) es:

1. **Victorias rápidas (1–2 días):** G-01 fade, ASIS-02 clave por borrador, AUTH-01, CHAR-01, CAMP-01, G-13, G-03 para visitantes.
2. **Coherencia (1 semana):** tokens de contenedor, `PageHeader` y filtros únicos, uso del rojo, unidades y marcado de idioma.
3. **Rediseños de alto impacto (2–3 semanas):** Inicio con sesión, asistente acoplado, ficha móvil, revisión del creador, compendio agrupado.

Ningún hallazgo exige reescribir la arquitectura; la mayoría son decisiones de composición sobre componentes que ya existen.
