# Subida de nivel

Ruta: `/characters/[id]/level-up` · Componentes: `app/components/characters/levelup/LevelUpWizard.tsx`, stepper compartido con el creador.

Recorrido real: Theren Teinithra, mago 1 → 2. Pasos: Clase → Rasgos → Pericia → Conjuros → PG → Confirmar. Se avanzó hasta «Pericia» (bloqueado por elección pendiente). **No se confirmó** la subida. **Pendiente de revisión:** pasos Conjuros, PG y Confirmar (comparación antes/después), que requieren completar elecciones.

## 1. Evaluación general

Flujo bien guiado: pasos bloqueados hasta completar requisitos, motivo explícito junto a «Siguiente» («Falta: elegir 1 opción en Académico») y resumen lateral. El primer paso, sin embargo, abruma: para el caso habitual (seguir con la misma clase) muestra 27 opciones de multiclase, incluidas clases homebrew en inglés duplicadas de las oficiales.

## 2. Aspectos positivos

- «Continuar con tu clase actual» preseleccionado y destacado ([paso 1](../screenshots/level-up/r2-1440x900-wizard-step1.png)).
- Requisitos de multiclase con valor actual («Fuerza 8/13») e icono de candado + texto, no solo color.
- Bloqueo con motivo explícito ([pericia](../screenshots/level-up/r2-1440x900-wizard-next2.png)).
- 0 violaciones axe.

## 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| LVL-01 | La lista de multiclase siempre visible: 27 tarjetas, con duplicados oficiales/homebrew («Druida/Druid», «Monje/Monk», «Paladín/Paladin», «Mago/Mage», «Pícaro/Rogue»), placeholders «?» como icono y nombres en inglés. | [paso 1](../screenshots/level-up/r2-1440x900-wizard-step1.png) | Carga cognitiva enorme para una decisión que el 90 % no toma; parece un error de datos. | `LevelUpWizard.tsx`; libros activos del personaje | **P1** · Bajo | Multiclase plegada tras «Añadir otra clase (multiclase)». Dentro, agrupar por libro, ocultar no elegibles tras un conmutador y marcar «EN» lo no traducido. |
| LVL-02 | El paso se llama «Pericia» en el stepper pero el título del contenido es «Académico» y la elección se hace en un `select` «Elige…». | [pericia](../screenshots/level-up/r2-1440x900-wizard-next2.png) | El usuario no relaciona el paso con la regla. | `LevelUpWizard.tsx` | P2 · Bajo | Título «Pericia (rasgo Académico)»; opciones como chips con la habilidad y el bonificador resultante («Historia +5 → +7»). |
| LVL-03 | El resumen lateral aparece atenuado (efecto `fade-up` retrasado) durante segundos. | [pericia](../screenshots/level-up/r2-1440x900-wizard-next2.png) | Parece deshabilitado. | Ver G-01 | P1 · Bajo | Igual que SHEET-01. |
| LVL-04 | Barra de acciones al final del contenido; con la lista de multiclase, «Siguiente» está a ~1.800 px. | [paso 1](../screenshots/level-up/r2-1440x900-wizard-step1.png) | Desplazamiento innecesario. | `LevelUpWizard.tsx` | P2 · Bajo | Barra sticky inferior compartida con el creador. |
| LVL-05 | El resumen dice «PG máximos 7 · aumento por elegir» pero no anticipa qué se gana (dado, media). | [pericia](../screenshots/level-up/r2-1440x900-wizard-next2.png) | Falta comparación antes/después durante el flujo. | Resumen lateral | P2 · Bajo | Tabla «Antes → Después» (nivel, PG, competencia, espacios de conjuro) siempre visible. |

## 4. Mejoras visuales y estéticas

- Clase actual como tarjeta grande con retrato y «Nivel 1 → 2» en `display`; multiclase como lista compacta.
- Iconos «?» sustituidos por la inicial de la clase sobre el color del libro.

## 5. Mejoras de experiencia de usuario

- Subida rápida: si el nivel no tiene elecciones, un único paso «Confirmar» con el resumen.
- Enlace «Información de la clase» abre el detalle en un panel, no en otra pestaña.

## 6. Propuesta de rediseño

Paso 1 = «Qué ganas en el nivel 2» (rasgos nuevos + elecciones pendientes), con «Cambiar a multiclase» como enlace secundario. Resumen sticky «Antes → Después».

## 7. Diseño responsive

| Resolución | Observación |
|---|---|
| 1440×900 | Correcto salvo LVL-04. |
| 768×1024 / 390×844 | Sin desbordes; resumen lateral oculto ([390](../screenshots/level-up/r2-390x844-step1.png), [768](../screenshots/level-up/r2-768x1024-step1.png)). |

## 8. Accesibilidad

- Stepper anuncia «(bloqueado hasta completar…)»: excelente.
- Placeholders «?» sin texto alternativo útil (el nombre está al lado, correcto).

## 9. Valoración (orientativa)

| Criterio | Nota | Justificación |
|---|---|---|
| Calidad visual | 6,5 | Correcta, lista abrumadora. |
| Jerarquía visual | 6 | Multiclase compite con lo principal. |
| Coherencia | 7 | Mismo stepper que el creador. |
| Usabilidad | 7 | Bloqueos bien explicados. |
| Accesibilidad | 8 | Estados de paso anunciados. |
| Responsive | 7 | Correcto. |
| Identidad visual | 6 | Placeholders genéricos. |
| Acabado profesional | 6 | Duplicados en inglés. |

## 10. Checklist

- [x] P1 LVL-01 Plegar multiclase y separar las no elegibles (Bajo) — hecho (Fase 0, 30-11-2026) · el marcado «EN» de las clases sin traducir queda para la Fase 1 (1.2)
- [x] P1 LVL-03 Fade (Bajo, junto a G-01) — hecho (Fase 0, 30-11-2026)
- [x] P2 LVL-02 Pericia con chips (Bajo) — hecho (01-12-2026)
- [x] P2 LVL-05 Antes → después siempre visible (Bajo) — hecho (Fase 3, 01-12-2026)
- [x] P2 LVL-04 (Bajo) — hecho (06-12-2026): barra pegada abajo
