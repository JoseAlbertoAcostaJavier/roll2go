# Inicio (visitante y usuario con sesión)

Rutas: `/` · Componentes: `app/(main)/page.tsx`, `app/components/home/PublicHero.tsx`, `HubHero.tsx`, `HomeHub.tsx`, `FeatureCards.tsx`, `SystemsCarousel.tsx`, `EditorialSection.tsx`, `DiceDemo.tsx`, `HomeNews.tsx`, `FAQSection.tsx`, `FinalCTA.tsx`, `ScheduleSessionPicker.tsx`.

## 1. Evaluación general

El Inicio público es la página más cuidada de Roll2Go: ilustración a sangre, titular contundente y tres tarjetas temáticas con personalidad. Pero, a partir de la segunda pantalla, se convierte en una sucesión de bloques de igual peso (carrusel, banda editorial, demo de dados, noticias, FAQ, CTA final) que repiten el mismo mensaje y la misma ilustración. El Inicio con sesión hereda el esqueleto de la portada: dedica ~470 px a un saludo y no enseña **nada propio** del usuario (ni sus personajes ni su próxima partida), solo contadores y enlaces.

## 2. Aspectos positivos

- Hero público fuerte, legible en las seis resoluciones, con CTA primario y secundario claros ([1440](../screenshots/home/r2-1440x900-public-fold.png), [390](../screenshots/home/r2-390x844-public-fold.png)).
- Tarjetas temáticas (morado/rojo/verde) con retrato recortado: identidad propia, nada de «dashboard genérico».
- Demo de tirada sin registro: muestra el producto antes de pedir la cuenta.
- La tarjeta «Borradores — Retomar último borrador» del Inicio con sesión es exactamente el tipo de acceso que hace falta.
- Sin desbordamiento horizontal en ninguna resolución (medido: `scrollWidth == clientWidth`).
- axe-core: 0 violaciones WCAG A/AA en `/` con sesión.

## 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| HOME-01 | El Inicio con sesión no muestra contenido propio: ni retratos de personajes, ni campañas, ni la próxima sesión real. Solo un saludo gigante y tres tarjetas-enlace. | [1440 con sesión](../screenshots/home/r2-1440x900-auth-full.png) | El usuario recurrente (el caso más frecuente) siempre necesita un clic extra para llegar a su ficha. Es la función principal de un «hub». | `HubHero.tsx`, `HomeHub.tsx` | **P1** · Medio | Sustituir el hero por una franja compacta (≤160 px) y una rejilla «Tu mesa»: últimos 3 personajes con retrato, PV y botón «Abrir ficha»; campañas con próxima sesión; borrador más reciente. Ver [prototipo](../prototypes/inicio-con-sesion.html). |
| HOME-02 | Las ilustraciones cambian de significado entre portada y hub: el tabernero de «Comunidad» pasa a ilustrar «Borradores» y el color verde cambia de sección. | [público](../screenshots/home/r2-1440x900-public-full.png) vs [con sesión](../screenshots/home/r2-1440x900-auth-full.png) | Rompe la asociación color/imagen ↔ sección que el propio DESIGN.md intenta construir (Mis personajes = morado, Campañas = rojo, Social = verde). | `FeatureCards.tsx`, `homeImages.ts` | P2 · Bajo | Fijar una imagen y un color por sección y no reutilizarlos para otra cosa; «Borradores» debe vivir dentro de la tarjeta Personajes. |
| HOME-03 | El widget «Fijar sesión» del hub preselecciona una campaña arbitraria («prueba», sin jugadores) y ocupa una banda completa aunque no haya sesiones. | [1440 con sesión](../screenshots/home/r2-1440x900-auth-full.png) | Acción poco frecuente promocionada como si fuera la principal; riesgo de fijar sesión en la campaña equivocada. | `ScheduleSessionPicker.tsx` | P2 · Bajo | Mostrar las próximas sesiones confirmadas; si no hay, una línea con «Fijar sesión» que abra el selector sin preselección (o preseleccionar la campaña con actividad más reciente y jugadores). |
| HOME-04 | Página pública demasiado larga y redundante: 4.438 px a 1440 con dos CTA de registro, banda editorial y noticia que **repiten la misma ilustración** de D&D. | [1440 full](../screenshots/home/r2-1440x900-public-full.png), [noticia](../screenshots/home/r2-1440x900-public-news.png) | Fatiga y sensación de plantilla; la ilustración repetida resta valor a ambas piezas. | `EditorialSection.tsx`, `HomeNews.tsx`, `FinalCTA.tsx` | P2 · Bajo | Fusionar «Qué puedes hacer» y banda editorial; mover FAQ a una página o reducirla a 3 preguntas; no repetir portada si la noticia usa la imagen por defecto (usar `NewsCover` tipográfica). |
| HOME-05 | Carrusel «Explora los sistemas»: 5 de 6 tarjetas son «Próximamente». El único sistema jugable no destaca más que los demás. | [1440](../screenshots/home/r2-1440x900-public-full.png) | El visitante percibe un catálogo vacío; el CTA real (D&D 5.5) se diluye. | `SystemsCarousel.tsx` | P2 · Bajo | Tarjeta grande para D&D 5.5 con «Crear personaje» y una fila compacta «En desarrollo» (logos atenuados). |
| HOME-06 | La demo de dados es una tarjeta dentro de otra tarjeta con ~50 % de espacio vacío a la izquierda. | [noticias/dados](../screenshots/home/r2-1440x900-public-news.png) | Ruido visual; aspecto de formulario más que de juego. | `DiceDemo.tsx` | P3 · Bajo | Quitar el contenedor interior, mostrar el resultado con un dado grande (MaskIcon) y animación breve respetando `prefers-reduced-motion`. |
| HOME-07 | El botón flotante «Asistente» aparece a visitantes y tapa contenido (tarjeta Comunidad a 1440; título en 390). | [1440](../screenshots/home/r2-1440x900-public-fold.png) | Ruido para quien aún no puede usarlo; oclusión de contenido. | `OpenAssistantButton.tsx` | P2 · Bajo | Ocultarlo sin sesión o convertirlo en un enlace del hero «Pregunta al asistente». Ver G-03. |
| HOME-08 | Encabezados duplicados para lectores de pantalla: «Vampiro La Mascarada 5eVampiro», «DaggerheartDaggerheart» (logo + texto dentro del H3). | Árbol de encabezados extraído en navegador | El lector anuncia el nombre dos veces. | `SystemsCarousel.tsx` | P3 · Bajo | `alt=""` en el logo o `aria-hidden` en el texto duplicado; un único nombre accesible. |
| HOME-09 | A 2560 px el contenido se queda en ~1240 px centrado mientras el hero y el logo están a sangre: el logo (x=27) y el texto del hero (x=650) no comparten eje. | [2560](../screenshots/home/r2-2560x1440-public-fold.png) | Composición desequilibrada en monitores grandes. | `PublicHero.tsx`, contenedores | P3 · Bajo | Alinear el hero al mismo contenedor que el resto o ampliar el contenedor de Explore a ~1440 px en `2xl`. |

## 4. Mejoras visuales y estéticas

- **Jerarquía:** reducir el hero con sesión a `min-h-40` con saludo en `title` (20 px) y dedicar la primera pantalla a contenido.
- **Tarjetas temáticas:** mantener el color por sección (`--section-characters: #3b2a6b`, `--section-campaigns: #5a1d22`, `--section-social: #0f4a36`) también en los banners de cada sección.
- **Franja de piedra:** usarla solo en el Inicio público como firma; en el resto de banners es ruido (ver G-05).
- **Noticias:** si no hay portada propia, usar una composición tipográfica con el logo en lugar de reciclar arte.

## 5. Mejoras de experiencia de usuario

- Hub = «¿qué hago ahora?»: continuar borrador, abrir ficha de la campaña con sesión más próxima, responder a la sesión.
- Mostrar el estado de la próxima sesión y la asistencia confirmada directamente en el Inicio.
- Público: un único CTA de registro arriba y otro al final; eliminar redundancias intermedias.

## 6. Propuesta de rediseño

**Con sesión:** franja superior compacta (saludo + 2 CTA) → «Continuar» (personaje o borrador más reciente con retrato grande) → rejilla «Tus personajes» (3–4 tarjetas con PV/CA) → «Tus campañas» con próxima sesión y asistencia → noticias en una línea. Prototipo: [`prototypes/inicio-con-sesion.html`](../prototypes/inicio-con-sesion.html).

**Público:** hero → tres tarjetas → D&D 5.5 destacado + sistemas en desarrollo → demo de tirada → 3 FAQ → CTA final. ~2.600 px en lugar de 4.400.

## 7. Diseño responsive

| Resolución | Observación |
|---|---|
| 2560×1440 | Desalineación logo/hero/contenido; mucho espacio lateral ([captura](../screenshots/home/r2-2560x1440-public-fold.png)). |
| 1920×1080 | Correcto ([captura](../screenshots/home/r2-1920x1080-public-fold.png)). |
| 1440×900 | Correcto; FAB tapa la tarjeta Comunidad. |
| 1280×800 | Correcto ([captura](../screenshots/home/r2-1280x800-public-fold.png)). |
| 768×1024 | Las tarjetas temáticas pasan a una columna de ~270 px cada una: con sesión, la primera pantalla es solo saludo + una tarjeta ([captura](../screenshots/home/r2-768x1024-auth.png)). Usar 2 columnas desde 640 px. |
| 390×844 | Hero legible; dos CTA apilados correctos; nada de contenido propio en el primer pliegue ([captura](../screenshots/home/r2-390x844-auth.png)). |

## 8. Accesibilidad

- 0 violaciones axe (WCAG 2.2 A/AA) en `/` con sesión.
- HOME-08 (nombres duplicados).
- El slideshow del hero respeta `prefers-reduced-motion` (`globals.css:249`). Comprobar que existe control de pausa si la rotación supera 5 s (WCAG 2.2.2): no se ha encontrado botón de pausa.

## 9. Valoración (orientativa)

| Criterio | Nota | Justificación |
|---|---|---|
| Calidad visual | 7,5 | Hero y tarjetas de nivel profesional; resto más plano. |
| Jerarquía visual | 6 | Con sesión, lo más grande es el saludo, no la acción. |
| Coherencia | 6 | Imágenes y colores cambian de significado. |
| Usabilidad | 6 | Hub sin acceso directo a fichas. |
| Accesibilidad | 8 | Sin violaciones automáticas; falta pausa del carrusel. |
| Responsive | 7,5 | Sin desbordes; tablet desaprovechada. |
| Identidad visual | 8,5 | La parte más reconocible de Roll2Go. |
| Acabado profesional | 7 | Redundancias y arte repetido. |

## 10. Checklist

- [ ] P1 HOME-01 Hub con contenido propio (Medio) — descartado por el usuario (Fase 2): el Inicio no será un panel personal
- [x] P2 HOME-02 Una imagen y un color por sección (Bajo) — hecho (Fase 1, 30-11-2026) · «Borradores» pasa a la tarjeta Personajes y entra Comunidad
- [x] P2 HOME-03 Widget de sesión sin preselección arbitraria (Bajo) — hecho (06-12-2026)
- [x] P2 HOME-04 Acortar la portada pública (Bajo) — hecho (06-12-2026)
- [x] P2 HOME-05 D&D 5.5 destacado frente a «Próximamente» (Bajo) — hecho (06-12-2026)
- [ ] P2 HOME-07 FAB fuera para visitantes (Bajo) — descartado en la Fase 0: el asistente funciona sin sesión; se resolverá con el modo acoplado (ASIS-01)
- [x] P3 HOME-06 Demo de dados sin tarjeta anidada y con animación (Bajo) — hecho (Fase 3, 01-12-2026)
- [x] P3 HOME-08, HOME-09 (Bajo) — hecho (06-12-2026)
