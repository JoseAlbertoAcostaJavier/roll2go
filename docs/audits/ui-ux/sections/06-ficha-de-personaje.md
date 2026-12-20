# Ficha de personaje

Ruta: `/characters/[id]` · Componentes: `app/components/characters/sheet/*` (`SheetLayout.tsx`, `SheetHeader.tsx`, `HpBox.tsx`, `AbilityStrip.tsx`, `SkillsBox.tsx`, `CombatBox.tsx`, `ActionsTab.tsx`, `SheetTabs.tsx`, `ResourcesBox.tsx`, `InventoryTable.tsx`, …).

Personajes probados: Borin Prueba (guerrero 2, en campaña) y Theren Teinithra (mago 1). No se modificaron PV, recursos ni inventario.

## 1. Evaluación general

La ficha es el producto: densa, completa y bien organizada en escritorio, con tiradas, ventaja/desventaja, recursos con contadores y pestañas (Combate, Conjuros, Inventario, Rasgos y dotes, Notas, Trasfondo). Está a la altura funcional de las referencias. Sus problemas son de **velocidad percibida**, **coherencia de unidades** y **prioridad en móvil**: tarda ~2,7 s en hacerse visible, mezcla pies y metros, y en el teléfono la cabecera de identidad ocupa la primera pantalla entera.

## 2. Aspectos positivos

- Disposición de tres columnas a 1440: habilidades · pestañas · recursos/defensas/estados/sentidos ([ficha completa](../screenshots/character-sheet/r2-1440x900-sheet-full.png)).
- PV con barra, temporales, daño/curación y descansos agrupados.
- Selector Normal/Ventaja/Desventaja siempre visible.
- Conjuros: CD, modificador y ataque arriba; «Preparados 0/4»; filtros; componentes V/S/M y concentración ([conjuros](../screenshots/character-sheet/r2-1440x900-wizard-spells.png)).
- En móvil, mini-barra «PG 7/7 · CA 12» siempre a mano ([móvil](../screenshots/character-sheet/r2-390x844-wizard-fold.png)).
- 0 violaciones axe; todos los botones tienen nombre accesible (263 botones, 0 sin etiqueta).
- A 2560 la ficha se limita a ~1400 px: no se estira ([2560](../screenshots/character-sheet/r2-2560x1440-wizard-fold.png)).

## 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| SHEET-01 | El cuerpo de la ficha está a opacidad 0 durante ~2,7 s tras cargar (medido: la animación permanece en `currentTime 0` 9 muestras seguidas de 300 ms). Solo se ven la cabecera atenuada y PV. | [primer render](../screenshots/character-sheet/r2-1440x900-sheet-fold.png) | En plena partida, la ficha «no está». Contradice el modo Operate («mínima animación»). | `SheetLayout.tsx:110,115,121` (`animate-fade-up`) + `globals.css:49` (`backwards`). Observado en `next dev`: **verificar en producción**. | **P1** · Bajo | Eliminar `animate-fade-up` de la ficha. Si se quiere transición, solo `translate` sin opacidad inicial. |
| SHEET-02 | Unidades mezcladas: «Velocidad (pies) 30», alcances «1,5 m», «9 metros (30 pies)», «Visión en la oscuridad 60 pies (18 m)», «120 pies (36 m)». | [conjuros](../screenshots/character-sheet/r2-1440x900-wizard-spells.png), [ficha](../screenshots/character-sheet/r2-1440x900-sheet-full.png) | Errores de cálculo en mesa; columnas de alcance que se parten en 2–3 líneas. | `CombatBox.tsx:33`, `SensesBox.tsx`, formateo de alcance en conjuros | **P1** · Medio | Preferencia de usuario «Metros / Pies» (por defecto metros, la edición española) aplicada en un único formateador; nunca ambas a la vez. |
| SHEET-03 | En móvil la cabecera de identidad (retrato, nombre, pronombre, clase, experiencia, campaña, inspiración, iniciativa) ocupa todo el primer pliegue; PV empieza en y≈580 y características/habilidades mucho más abajo (ficha de 4.367 px). | [móvil](../screenshots/character-sheet/r2-390x844-wizard-fold.png), [móvil completo](../screenshots/character-sheet/r2-390x844-wizard-full.png) | La tarea más frecuente en mesa (tirar una habilidad, mirar CA, gastar un espacio) exige desplazarse. | `SheetHeader.tsx`, `SheetLayout.tsx` | **P1** · Medio | Cabecera compacta en móvil (retrato 48 px + nombre + «Mago 1»); experiencia, campaña y pronombre a una pestaña «Personaje». Navegación inferior por pestañas fija (Combate · Habilidades · Conjuros · Inventario · Más). |
| SHEET-04 | El pronombre forma parte del H1 («Borin Prueba Ella») y aparece como texto de 11 px de bajo contraste junto al nombre. | Árbol de encabezados | El lector anuncia «Borin Prueba Ella» como nombre. | `SheetHeader.tsx` | P2 · Bajo | Sacar el pronombre del `h1` y mostrarlo en la línea de metadatos. |
| SHEET-05 | 38 controles de menos de 24×24 px (iconos de imprimir/editar/borrar, «+» de secciones, engranajes) en escritorio. | Medido en navegador | WCAG 2.5.8 (24 px mínimo) y fallos de pulsación en portátil táctil. | Varios componentes de la ficha | P2 · Bajo | `min-h-6 min-w-6` (24 px) en escritorio y 44 px en `pointer: coarse`. |
| SHEET-06 | Rojo de marca para el daño («2d6+3»), para el ataque («+5»), para las salvaciones competentes y para los puntos de competencia en habilidades. | [ficha](../screenshots/character-sheet/r2-1440x900-sheet-full.png) | El rojo ya significa marca, acción y peligro; aquí también «dato». Pierde capacidad de alerta (p. ej. PV bajos). | `statUi.tsx`, `rolls.tsx` | P2 · Bajo | Números en `fg`; tirada como botón con borde/hover; competencia con punto relleno neutro; rojo reservado a peligro/PV críticos. |
| SHEET-07 | Inspiración e Iniciativa tienen el mismo aspecto (botón contorneado en mayúsculas) aunque una es un estado on/off y la otra una tirada. | [ficha](../screenshots/character-sheet/r2-1440x900-sheet-full.png) | Ambigüedad: ¿Inspiración se tira o se activa? | `InspirationBox.tsx`, `SheetHeader.tsx` | P2 · Bajo | Inspiración como interruptor con estado visible (icono relleno/vacío); Iniciativa como `StatCard` tirable igual que CA. |
| SHEET-08 | La sección de acciones repite texto largo de reglas en cada fila («Usar Abrojos», «Verter Aceite»…) a 14 px en la columna central. | [ficha](../screenshots/character-sheet/r2-1440x900-sheet-full.png) | Ruido en la pestaña más usada; las acciones del personaje quedan entre acciones genéricas de objetos. | `ActionsTab.tsx` | P2 · Medio | Mostrar una línea (nombre + coste + usos) y la descripción en `StatDialog` o desplegable; agrupar «Acciones de objetos» plegadas por defecto. |
| SHEET-09 | Títulos de panel con subrayado rojo corto (Habilidades, Recursos, Defensas, Estados…) en cada caja. | [ficha](../screenshots/character-sheet/r2-1440x900-sheet-full.png) | Decoración repetida que compite con los datos. | Componentes de panel | P3 · Bajo | Quitar el subrayado; jerarquía por peso y espaciado. |
| SHEET-10 | FAB del asistente tapa el panel «Defensas/Estados» a 1440 y abierto cubre PV y la columna de recursos. | [ficha](../screenshots/character-sheet/r2-1440x900-sheet-full.png), [asistente abierto](../screenshots/assistant/r2-1440x900-open-sheet.png) | Oculta información que el usuario consulta mientras pregunta. | Ver ASIS-01 y G-03 | P1 · Medio | Panel acoplado que reduce el ancho de la ficha. |

## 4. Mejoras visuales y estéticas

- Tipografía numérica tabular (`font-variant-numeric: tabular-nums`) en todas las columnas de números.
- Cabecera de ficha con el color de la clase en el borde del retrato y fondo de panel neutro (sin el rojo de la campaña).
- Pestañas en mayúsculas → sentence case 15 px (Combate, Conjuros…), coherente con el resto de pestañas de la app.

## 5. Mejoras de experiencia de usuario

- «Modo partida»: ocultar edición y mostrar acciones rápidas (tirar, gastar, descansar) con objetivos de 44 px.
- Historial de tiradas accesible (ya existe `DiceRoller`), visible en un toast agrupado.
- Deshacer en daño/curación (snackbar «Deshacer −5 PG»).

## 6. Propuesta de rediseño

Escritorio: mantener las 3 columnas, compactar la cabecera a una franja de 96 px (retrato, nombre, clase/nivel, Inspiración, Iniciativa, PV, CA, Velocidad) y liberar la primera pantalla para características + pestañas. Móvil: franja fija con PV/CA/Inspiración + pestañas inferiores; cabecera ampliada solo en «Personaje».

## 7. Diseño responsive

| Resolución | Observación |
|---|---|
| 2560×1440 | Centrada a ~1400 px, correcta. |
| 1920×1080 / 1440×900 | Correctas; columnas de alcance se parten por las unidades dobles. |
| 768×1024 | 2 columnas; cabecera alta ([captura](../screenshots/character-sheet/r2-768x1024-wizard-fold.png)). |
| 390×844 | Sin desbordes (`scrollWidth` = 390); priorización inadecuada (SHEET-03). |

## 8. Accesibilidad

- SHEET-04 (nombre accesible del H1), SHEET-05 (objetivos táctiles).
- Encabezados H3 duplicados («Habilidades», «Herramientas», «Recursos»… dos veces): versiones móvil/escritorio ambas en el DOM. Usar una sola estructura o `hidden` real.

## 9. Valoración (orientativa)

| Criterio | Nota | Justificación |
|---|---|---|
| Calidad visual | 7,5 | Densa y ordenada. |
| Jerarquía visual | 6,5 | Rojo en todo; cabecera dominante en móvil. |
| Coherencia | 6 | Unidades mixtas, controles parecidos con funciones distintas. |
| Usabilidad | 7,5 | Muy completa; carga invisible. |
| Accesibilidad | 7 | Buen etiquetado; objetivos pequeños. |
| Responsive | 6,5 | Funciona, prioriza mal en móvil. |
| Identidad visual | 7,5 | Iconografía propia. |
| Acabado profesional | 7 | Detalles de unidades y decoración. |

## 10. Checklist

- [x] P1 SHEET-01 Quitar fade de entrada (Bajo) — hecho (Fase 0, 30-11-2026) · falta confirmarlo en build de producción
- [x] P1 SHEET-02 Unidad única (Medio) — hecho (Fase 1, 30-11-2026) · pies por defecto, metros en Ajustes › Preferencias; falta el texto largo de reglas
- [x] P1 SHEET-03 Ficha móvil priorizada (Medio) — hecho (Fase 2, 30-11-2026)
- [x] P1 SHEET-10 Asistente acoplado (Medio) — hecho (Fase 2, 30-11-2026)
- [x] P2 SHEET-04 Pronombre fuera del H1 (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P2 SHEET-06 Uso del rojo (Bajo) — revisado en la Fase 1: se mantiene en ataque y daño porque son botones de tirada (DESIGN.md §2.4)
- [x] P2 SHEET-05 Objetivos < 24 px (Bajo) — hecho (01-12-2026) · solo fallaba el enlace de la campaña; el resto eran falsos positivos
- [x] P2 SHEET-07 (Bajo), SHEET-08 (Medio) — hecho (06-12-2026)
- [x] P3 SHEET-09 (Bajo) — hecho (06-12-2026)
