# Mis campañas e interior de una campaña

Rutas: `/campaigns`, `/campaigns/new`, `/campaigns/[id]` (Resumen), `/characters`, `/log` (Diario y sesiones), `/forum`, `/forum/[postId]`, `/members`, `/edit` (Ajustes), `/join/[code]` · Componentes: `app/components/campaigns/*`, `app/components/forum/*`, `app/(main)/campaigns/[id]/(view)/layout.tsx`.

Vistas probadas: **director** (cyclado, campaña Galatea) y **jugadora** (Ana, misma campaña, con otra sesión). Funcionalidades solicitadas que **no existen**: Lore, gestión de permisos por rol, «libros permitidos» como sección propia (aparece como «Reglas de mesa › Libros»). Sesiones = filtro del Diario (`?v=sessions`); Notas privadas = «Notas del DM» y notas privadas del diario.

## 1. Evaluación general

Es una de las áreas mejor resueltas: portada de mesa con banner, pestañas claras (Resumen, Personajes, Diario, Foro, Participantes), «Pantalla del DM» con valores de mesa, próxima sesión con asistencia, diario con cronología y visibilidad por entrada, y foro con hilos, reacciones e incrustaciones. Los problemas son de jerarquía (banner repetido en cada pestaña, alertas en rojo para tareas normales), de acciones destructivas a la vista y de una vista de jugador poco aprovechada.

## 2. Aspectos positivos

- Pestañas con contador y cabecera de campaña consistente ([resumen DM](../screenshots/campaigns/r2-1440x900-dm-home.png)).
- «Pantalla del DM»: tabla PV/CA/percepción/perspicacia/CD con conmutador tabla/tarjetas ([personajes](../screenshots/campaigns/r2-1440x900-dm-characters.png)).
- Pendientes de personaje con atajo para escribir al jugador.
- Diario con filtros Todo/Sesiones/Mis notas, cronología y visibilidad «Pública / Privada · su autor y tú» explícita ([diario](../screenshots/campaigns/r2-1440x900-dm-log.png)).
- Foro con respuestas numeradas, «En respuesta a», reacciones, editor con vista previa y guía de formato ([hilo](../screenshots/campaigns/r2-1440x900-player-forum-thread.png)).
- La jugadora no ve Ajustes ni Pantalla del DM; sí «Mi ficha · Beleth» ([vista jugadora](../screenshots/campaigns/r2-1440x900-player-home.png)).

## 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| CAMP-01 | El banner de campaña (~230 px) se repite en todas las pestañas. | [diario](../screenshots/campaigns/r2-1440x900-dm-log.png), [personajes](../screenshots/campaigns/r2-1440x900-dm-characters.png) | En Diario, Foro o Personajes el contenido empieza en y≈460; en móvil, después de una pantalla entera ([móvil](../screenshots/campaigns/r2-390x844-dm-home.png)). | `(view)/layout.tsx` | **P1** · Bajo | Banner completo solo en Resumen; en el resto, cabecera compacta de 72 px (miniatura + nombre + pestañas) que puede ser sticky. |
| CAMP-02 | «Abandonar campaña» como enlace rojo suelto en la barra lateral del Resumen del jugador, junto a «Reglas de mesa». Pide confirmación (`ConfirmAction`), pero es lo más llamativo de la columna. | [vista jugadora](../screenshots/campaigns/r2-1440x900-player-home.png) | Una acción destructiva poco frecuente compite visualmente con la información de la mesa. | `campaigns/[id]/(view)/page.tsx:292-298` | P2 · Bajo | Moverla a un menú «⋯» de la cabecera o al final de Participantes, manteniendo la confirmación. |
| CAMP-03 | «Te toca» usa el estilo de alerta de error (fondo y borde rojos) para un recordatorio normal («Jules aún no tiene personaje»). | [resumen DM](../screenshots/campaigns/r2-1440x900-dm-home.png) | Alarma innecesaria; desgasta el rojo como señal de peligro. | `campaigns/[id]/(view)/page.tsx` | P2 · Bajo | Tarjeta neutra o `warning` con icono de lista y verbo («Recordar a Jules»). |
| CAMP-04 | «Pantalla del DM» aparece dos veces en el Resumen (cabecera y bloque «El grupo»); «Mi ficha» del DM se mezcla con sus acciones de director. | [resumen DM](../screenshots/campaigns/r2-1440x900-dm-home.png) | Redundancia y confusión de roles. | `(view)/layout.tsx:102`, `page.tsx:143` | P2 · Bajo | Cabecera: Ajustes + menú. «Pantalla del DM» solo en «El grupo». «Mi ficha» solo si el DM juega con un PJ, en otra zona. |
| CAMP-05 | La vista de jugador es una versión recortada de la del DM: no hay nada específico para el jugador (estado de su ficha, «¿vas a la próxima sesión?», notas propias, último resumen dirigido a él). | [vista jugadora](../screenshots/campaigns/r2-1440x900-player-home.png) | La campaña no da motivo al jugador para volver. | `page.tsx` | P2 · Medio | Bloque «Tu personaje en Galatea» (retrato, PV, nivel, botón ficha) + «Próxima sesión: ¿asistes?» + «Tus notas». |
| CAMP-06 | Listado de campañas: portada de reserva «PR» (iniciales) sobre gris; dos sistemas de filtro (select «Activas» + pills Todas/Dirijo/Juego). | [lista](../screenshots/campaigns/r2-1440x900-list.png) | Aspecto de prototipo; filtros redundantes. | `CampaignCard.tsx`, `campaigns/page.tsx` | P2 · Bajo | Portada por defecto ilustrada según sistema (`public/assets/systems/*.webp`); un solo control segmentado + búsqueda. |
| CAMP-07 | «Sobre la campaña» mezcla Plus Jakarta (resumen) y Literata en negrita (descripción) en tamaños distintos; el «Leer más» corta a mitad de línea con degradado. | [resumen DM](../screenshots/campaigns/r2-1440x900-dm-home.png) | Lectura irregular. | `ReadMore.tsx`, `Bbcode.tsx` | P3 · Bajo | Resumen como `lead` y cuerpo en Literata regular 17 px; el BBCode no debería forzar negrita global. |
| CAMP-08 | Pestañas de campaña en móvil se cortan («Diari…») sin indicio de desplazamiento. | [móvil](../screenshots/campaigns/r2-390x844-dm-home.png) | Foro y Participantes se descubren tarde. | `CampaignTabs.tsx` | P2 · Bajo | Máscara de degradado en el borde y desplazar la pestaña activa a la vista; o menú «Más». |
| CAMP-09 | Diario: «Borrar» en rojo al mismo nivel que «Editar» en cada entrada; pills de filtro con un tercer estilo (borde rojo). | [diario](../screenshots/campaigns/r2-1440x900-dm-log.png) | Riesgo de borrado accidental (aunque se confirme) y otra variante de filtro. | `LogEntryForm.tsx`, página de diario | P3 · Bajo | Borrar dentro de un menú «⋯»; filtro con el componente común (G-12). |
| CAMP-10 | Mención «@anneta» en el foro sin enlace ni resaltado. | [hilo](../screenshots/campaigns/r2-1440x900-player-forum-thread.png) | La mención no se distingue del texto. | `ForumMessage.tsx`, `Bbcode.tsx` | P3 · Bajo | Renderizar menciones como `UserLink` con estilo de chip. |
| CAMP-11 | axe: `definition-list`/`dlitem` (estructura `dl` inválida) en el Resumen. | axe en `/campaigns/[id]` | Lectores de pantalla no asocian términos y definiciones. | Bloque «Reglas de mesa» | P2 · Bajo | `dt`/`dd` como hijos directos de `dl` (o envolver en `div` permitido dentro de `dl`). |

## 4. Mejoras visuales y estéticas

- Banner con más altura solo en Resumen y retrato de la campaña superpuesto al borde inferior (patrón de World Anvil/Discord).
- «El grupo» como tarjetas de personaje con retrato grande y barra de PV: es la «mesa».
- Cronología del diario más rica: número de sesión grande, fecha, resumen de una línea.

## 5. Mejoras de experiencia de usuario

- Asistencia a la próxima sesión en una acción desde el Inicio y desde la campaña.
- Al crear una campaña, asistente de 2 pasos (Lo básico → Invitar) con el enlace de invitación al final ([crear](../screenshots/campaigns/r2-1440x900-new.png)).
- Ajustes de campaña con navegación lateral por secciones (ya tiene «Zona de peligro», bien separada: [ajustes](../screenshots/campaigns/r2-1440x900-dm-edit.png)).

## 6. Propuesta de rediseño

Resumen = «La mesa»: banner → próxima sesión (asistencia de cada jugador con avatar) → el grupo (tarjetas con PV) → previamente en… → sobre la campaña. Lateral: notas del DM / tus notas, reglas de mesa, participantes. Pestañas internas con cabecera compacta sticky.

## 7. Diseño responsive

| Resolución | Observación |
|---|---|
| 1440×900 | Correcto, banner repetido. |
| 768×1024 | Correcto ([resumen](../screenshots/campaigns/r2-768x1024-dm-home.png), [personajes](../screenshots/campaigns/r2-768x1024-dm-characters.png)). |
| 390×844 | Botones de cabecera en dos filas, pestañas cortadas; la tabla del DM pasa a tarjetas ([personajes](../screenshots/campaigns/r2-390x844-dm-characters.png)). |

## 8. Accesibilidad

- CAMP-11 (`dl` inválido). Resto de páginas de campaña: 0 violaciones axe.
- Tabla del DM con `caption` accesible (`PartyTable.tsx:15`): bien.

## 9. Valoración (orientativa)

| Criterio | Nota | Justificación |
|---|---|---|
| Calidad visual | 7,5 | Banner y portada de mesa con carácter. |
| Jerarquía visual | 6,5 | Banner repetido, alertas rojas. |
| Coherencia | 7 | Pestañas coherentes; filtros no. |
| Usabilidad | 7,5 | Flujos completos para el DM. |
| Accesibilidad | 7,5 | Un fallo estructural. |
| Responsive | 6,5 | Cabecera y pestañas en móvil. |
| Identidad visual | 8 | Se siente «mesa de rol». |
| Acabado profesional | 7 | Detalles de rol y destructivos. |

## 10. Checklist

- [x] P1 CAMP-01 Banner solo en Resumen (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P2 CAMP-11 `dl` válido en el Resumen (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P2 CAMP-03 «Te toca» en tono de aviso (Bajo) — hecho (Fase 1, 30-11-2026)
- [x] P2 CAMP-02 «Abandonar campaña» en un menú (Bajo) — hecho (01-12-2026)
- [x] P2 CAMP-06 Filtro único y portada por defecto (Bajo) — hecho (01-12-2026)
- [x] P2 CAMP-08 Pista de desplazamiento en pestañas (Bajo) — hecho (degradado y pestaña activa a la vista; Fase 3 lo extiende a las tablas)
- [x] P2 CAMP-04 (Bajo) — hecho (06-12-2026)
- [x] P2 CAMP-05 Vista de jugador propia (Medio) — hecho (Fase 2, 30-11-2026) · falta la asistencia desde el bloque
- [x] P3 CAMP-07 Descripción de campaña en la letra de la interfaz (Bajo) — hecho (01-12-2026)
- [x] P3 CAMP-10 Menciones como enlaces (Bajo) — hecho (Fase 3, 01-12-2026)
- [x] P3 CAMP-09 (Bajo) — hecho (06-12-2026): menú «⋯» y chip común
