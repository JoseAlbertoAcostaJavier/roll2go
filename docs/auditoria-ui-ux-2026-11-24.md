⚠️ DEGRADED: single-context. Los dos subagentes autorizados se detuvieron por límite de uso antes de entregar sus informes. Las conclusiones siguientes proceden de la revisión del agente principal; no representan una validación independiente doble.

# Auditoría UI/UX de Roll2Go

Fecha: 24 de noviembre de 2026. Alcance: interfaz, navegación, incorporación, formularios, creación y gestión de personajes, campañas, ficha, mensajería, asistente, accesibilidad y experiencia móvil. Revisión sin modificar la aplicación.

## Dictamen

Roll2Go tiene una identidad reconocible y una base de interacción cuidada. Su principal deuda de experiencia es la continuidad: conservar el trabajo, la intención y el contexto cuando el usuario cambia de pantalla o aparece un error. Conviene resolverla antes de emprender un rediseño visual.

No se ha confirmado ningún P0. Se identifica un P1 de protección del trabajo y cuatro grupos P2 prioritarios. No se han medido conversión, satisfacción ni tiempos con usuarios reales: las valoraciones heurísticas no son métricas de negocio.

## Evidencia y límites

- **Observado en navegador:** portada en escritorio y a 390 × 844; navegación desplegable de sistemas, foco inicial y cierre con Escape; acceso en móvil y envío vacío, con errores visibles y foco trasladado al primer campo.
- **Revisión estática:** componentes y rutas de autenticación, formularios de personajes/campañas, borradores, ficha y filtros, mensajería, asistente, listados y elementos compartidos. PRODUCT.md y DESIGN.md aportaron el contexto del producto.
- **No verificado en ejecución:** recorridos privados completos, registro real y correo, sesión caducada, conversaciones pobladas, fallos de red provocados, lector de pantalla, zoom y reflujo a 320 px, contraste medido y dispositivos físicos. Los efectos descritos a partir del código se identifican como tales.
- La ampliación posterior de la navegación quedó impedida por fallos del servidor local y de conexión del navegador. Son límites de esta comprobación, no defectos de producción demostrados.
- No se crearon cuentas, enviaron mensajes ni consumieron respuestas del proveedor de IA.

## Fortalezas que conservar

1. **Identidad visual:** tema oscuro, rojo de marca e ilustración fantástica coherentes con el público. La portada presenta una jerarquía clara y los CTA se adaptaron correctamente al ancho móvil observado. No hay motivo demostrado para sustituir esta dirección por una plantilla genérica.
2. **Buenas bases de interacción:** el acceso muestra errores junto a los campos, enfoca el primero y explica la opción de recordar la sesión. Hay etiquetas, controles nativos, estados vacíos con salida y componentes compartidos reutilizables.
3. **Protecciones ya existentes:** creación y subida de nivel disponen de borradores; las pestañas de ficha tienen semántica y navegación de teclado. Estas soluciones sirven de referencia interna para mejorar las pantallas menos consistentes.

## Heurísticas de Nielsen

Escala de calidad: 0 ausente, 1 débil, 2 parcial, 3 sólida con lagunas, 4 especialmente resuelta. Puntuación orientativa de las superficies revisadas, no certificación.

| Heurística | Nota / 4 | Justificación |
|---|---:|---|
| Visibilidad del estado | 3 | Cargas y errores presentes; la mensajería puede quedar desactualizada sin indicarlo. |
| Correspondencia con el mundo real | 3 | Vocabulario apropiado para rol; decisiones de reglas pueden resultar densas para principiantes. |
| Control y libertad | 2 | Cancelación y cierres disponibles; protección irregular del trabajo sin guardar. |
| Consistencia | 3 | Sistema visual coherente; diferencias entre formularios al gestionar errores y salidas. |
| Prevención de errores | 2 | Borradores y confirmaciones en algunos flujos, ausentes o parciales en otros. |
| Reconocimiento frente a recuerdo | 2 | Búsquedas útiles; falta una muestra concreta del producto y algunos contextos se reinician. |
| Flexibilidad y eficiencia | 3 | Filtros, agrupación y pestañas útiles; desplazamientos y reinicios interrumpen tareas. |
| Estética y diseño minimalista | 3 | Jerarquía e identidad claras; la portada dedica más espacio a ambientación que a demostrar la ficha. |
| Reconocimiento y recuperación de errores | 2 | Mensajes visibles, pero reintento y recuperación de sesión incompletos. |
| Ayuda y documentación | 2 | FAQ y asistente disponibles; falta orientación contextual en decisiones y fallos concretos. |
| **Total orientativo** | **25 / 40** | La continuidad de tareas concentra la oportunidad de mejora. |

## Cinco prioridades

### 1. P1 — Proteger el trabajo al abandonar una edición

**Evidencia estática:** `app/components/characters/CharacterEditForm.tsx` mantiene los cambios en estado local y no incorpora guardia de salida ni borrador. Su enlace Cancelar abandona la edición. `app/components/campaigns/CampaignForm.tsx` cubre beforeunload y su propio Cancelar, pero esa protección no cubre por sí sola los enlaces de navegación cliente. `app/components/campaigns/DmNotes.tsx` no persiste el contenido en edición como borrador. El hook de cuenta `app/components/account/useUnsavedChanges.ts` demuestra que ya existe un patrón parcial reutilizable.

**Consecuencia:** un jugador puede perder una historia larga o un director sus notas al navegar sin guardar. El problema no afecta de la misma manera al creador ni a la subida de nivel, que sí tienen borradores.

**Recomendación:** acordar un comportamiento común para formularios largos: detectar cambios, distinguir Guardar/Descartar/Seguir editando y recuperar borradores cuando proceda. Cubrir enlaces internos, Cancelar, Atrás y recarga; no dar por suficiente beforeunload. Si se usan borradores locales, definir su eliminación y aislamiento entre usuarios.

**Criterio de aceptación:** redactar contenido, salir por cada vía y regresar sin pérdida silenciosa. Tras guardar, no debe aparecer una advertencia falsa. Ante sesión caducada, explicar lo ocurrido y permitir autenticarse conservando el trabajo. El manejo genérico de respuestas no satisfactorias del formulario actual no ofrece ese recorrido específico; no se simuló una caducidad real.

### 2. P2 — Mantener la intención al pasar del acceso al registro

**Evidencia estática:** la página de acceso interpreta `next`, pero `app/components/auth/LoginForm.tsx` enlaza a `/sign_up` sin transportarlo. `RegisterForm.tsx` lleva a verificación con el correo y `VerifyPending.tsx`/`VerifyConfirm.tsx` devuelven al acceso genérico.

**Consecuencia:** quien llega intentando crear un personaje o seguir una invitación puede terminar el alta sin volver a esa tarea. La autenticación funciona como una interrupción del recorrido.

**Recomendación:** conservar un destino interno validado durante registro, verificación y acceso; acompañarlo de contexto visible, por ejemplo «Entra para continuar con tu personaje». Mantener la validación de destinos seguros.

**Criterio de aceptación:** comenzar una tarea protegida sin cuenta, registrarse, verificar y entrar devuelve a la tarea original. Comprobar también la vuelta de registro a acceso y los destinos inválidos. No se ejecutó un registro real durante esta auditoría.

### 3. P2 — Hacer que los errores conduzcan a una recuperación concreta

**Evidencia estática:** `CharacterEditForm.tsx:57` desplaza la vista al error, pero no mueve el foco al control. `fields/FieldError.tsx` usa role alert, aunque no proporciona por sí mismo una asociación persistente entre el mensaje y el campo; algunos campos de edición carecen de aria-invalid/aria-describedby. El acceso y el formulario de campaña ofrecen patrones más completos.

En `app/components/chat/ChatAssistant.tsx`, la pregunta se añade al historial y el campo se vacía antes de recibir respuesta. Un fallo invita a intentarlo de nuevo sin una acción explícita de reintento. La pregunta sigue visible: no se considera pérdida del mensaje. Existe un límite de espera de 40 segundos, pero falta una salida visible para cancelar la espera.

**Recomendación:** unificar errores de campo con identificadores, asociaciones y foco al primer campo inválido o a un resumen accesible. Para el asistente, ofrecer Reintentar sobre la pregunta fallida y Cancelar mientras espera, sin duplicar la pregunta en el historial.

**Criterio de aceptación:** completar y corregir el formulario solo con teclado; el control anuncia su error al recibir foco. Un fallo del asistente permite repetir la petición sin reescribirla y sin duplicar mensajes.

### 4. P2 — Conservar el contexto durante la partida

**Evidencia estática:** `app/components/characters/sheet/SheetTabs.tsx` reinicia los filtros al cambiar de pestaña. `app/components/ui/viewParams.tsx` mantiene la vista en memoria. No se considera un defecto que Atrás abandone la ficha en lugar de recorrer cada pestaña: es una decisión explícita del producto. La mejora propuesta es recordar por separado el estado útil de cada pestaña.

`app/components/social/ChatThread.tsx:62–66` desplaza al final cuando cambia la colección de mensajes, aunque el usuario esté leyendo mensajes anteriores. La consulta periódica omite errores sin ofrecer un estado persistente de conexión.

**Consecuencia:** alternar conjuros e inventario puede obligar a repetir búsquedas; recibir un mensaje puede interrumpir la lectura; una conversación aparentemente tranquila puede estar desactualizada.

**Recomendación:** preservar filtros por pestaña durante la sesión. Desplazar el chat automáticamente solo cuando el usuario esté cerca del final o envíe su propio mensaje; en otro caso, mostrar «N mensajes nuevos». Tras fallos repetidos, indicar conexión interrumpida y recuperación.

**Criterio de aceptación:** volver a una pestaña conserva su consulta y filtros; leer el historial no cambia de posición al recibir mensajes; la desconexión sostenida resulta distinguible de la ausencia de mensajes nuevos.

### 5. P2 — Mostrar el producto antes de pedir el registro

**Observado en navegador:** la portada transmite aventura con claridad, pero el primer bloque presenta ilustración, promesa general y «Empieza tu aventura», sin mostrar la ficha que justifica esa promesa. El acceso a una demostración real del trabajo principal no queda resuelto por la ambientación.

**Interpretación de diseño:** un principiante puede entender la temática antes que el beneficio práctico o el alcance actual de los sistemas. Es una hipótesis de comprensión, no una caída de conversión medida.

**Recomendación:** conservar el hero y añadir una ficha de ejemplo de solo lectura con acciones representativas, como consultar conjuros, gestionar puntos de golpe y ver una exportación. Hacer explícito el siguiente paso del CTA, por ejemplo «Crear mi personaje», e indicar con claridad qué sistema está disponible hoy. Evitar promesas de funcionalidades aún no disponibles.

**Criterio de aceptación:** una prueba breve con usuarios nuevos permite explicar qué pueden hacer, qué sistema usar y qué ocurrirá al pulsar el CTA sin explorar toda la portada.

## Observaciones adicionales

| Prioridad | Hallazgo y evidencia | Mejora propuesta |
|---|---|---|
| P2 | `auth/LegalNote.tsx:6–13` devuelve null porque las rutas de términos y privacidad no están configuradas. | Dar acceso a información real sobre uso de datos desde el registro. Es una observación de transparencia, no una conclusión jurídica. |
| P2 | `characters/creator/OptionFilterBar.tsx:54` incluye un botón size-8, de 32 px. | Ampliar el área interactiva de controles secundarios hacia los 44 px previstos por el diseño y comprobar separación. El tamaño por sí solo no prueba incumplimiento de WCAG 2.1 AA. |
| P2, casos de gran volumen | `app/(main)/characters/page.tsx:27,139–141` limita a 100 y pide buscar por nombre para encontrar el resto. | Ofrecer paginación o Cargar más: buscar exige recordar el nombre del elemento oculto. |
| P3 | El menú de sistemas enfoca primero Pathfinder 2, marcado En desarrollo, antes del sistema disponible. El carrusel de inicio sí prioriza D&D 2024. | Poner sistemas disponibles primero y separar los próximos. No se observó una falsa promesa de disponibilidad: los futuros están etiquetados. |
| P3, hipótesis | Los resúmenes técnicos de clases ayudan al jugador experto más que al principiante. | Añadir descripciones breves de estilo de juego y complejidad, conservando búsqueda y elección completa. Validar antes de simplificar reglas o eliminar opciones. |

## Accesibilidad y adaptación móvil

La portada y el acceso fueron legibles a 390 px en las pantallas observadas; los CTA se redistribuyeron y no se observó recorte horizontal en esas vistas. Esto no acredita todas las rutas, estados ni anchos.

Son positivos el foco al fallar el acceso, el cierre con Escape del menú, los controles nativos y la navegación de teclado de las pestañas revisada en código. La prioridad está en igualar el comportamiento de los formularios, asociar errores y ampliar controles pequeños.

No se emite un certificado WCAG. Quedan pendientes mediciones de contraste sobre fondos e imágenes, recorrido con lector de pantalla, zoom/reflujo, foco en todos los diálogos y pruebas completas de las pantallas privadas en móvil. El nombre accesible del acceso móvil y los identificadores de título del componente de dados ya están corregidos en el código actual; no se repiten como defectos abiertos de la auditoría técnica anterior.

## Carga cognitiva, personas y recorrido emocional

- **Persona nueva en rol:** la ambientación atrae, pero puede necesitar una ficha de ejemplo y orientación sobre clases antes de asumir el coste del registro. La pérdida de destino durante el alta añade incertidumbre.
- **Director que prepara una campaña:** necesita confiar en que un cambio de pantalla no borre textos largos. Este riesgo pesa más que un ajuste decorativo.
- **Jugador en móvil durante una sesión:** busca consultas rápidas y continuidad entre secciones. Reiniciar filtros o mover la conversación mientras lee añade trabajo ajeno a la partida.

La carga intrínseca del creador viene de las reglas del juego; búsquedas, agrupación y borradores la moderan. No conviene imponer un límite arbitrario de opciones. Sí conviene reducir la carga añadida por reconstruir contexto y recuperarse de errores.

Recorrido evaluado: atracción visual sólida → necesidad de prueba concreta del producto → interrupción potencial en registro → mayor confianza en el creador por sus borradores → confianza desigual al editar contenido existente → fricción durante cambios de contexto y fallos. Las emociones descritas son inferencias de evaluación, no testimonios recogidos.

## Orden de actuación y comprobación

1. Protección de edición y recuperación de sesión: evitar pérdida de trabajo.
2. Continuidad de registro y validación accesible: hacer completables las tareas.
3. Contexto de ficha, mensajes y reintento del asistente: reducir interrupciones durante el uso.
4. Demostración del producto, orden de sistemas y orientación para principiantes: mejorar comprensión.

Para cerrar los hallazgos, preparar cuentas de prueba con personaje, campaña y conversación. Ejecutar los criterios de aceptación anteriores en escritorio y móvil, incluyendo teclado, navegación atrás y red interrumpida. Después contrastar comprensión del inicio y creación con usuarios nuevos. No se asignan mejoras porcentuales sin medición.

## Notas de ejecución

- Objetivo: repositorio Roll2Go, superficie principal `app`. Slug formal no generado: el comando de almacenamiento de la herramienta no estuvo disponible.
- Independencia: dos subagentes iniciados con autorización; ambos finalizaron por límite de uso sin informes utilizables. Evaluación final de un solo contexto.
- Detector Impeccable: intento real con `detect --json app/components`, fallido por motor no instalado/permisos de caché. No se informa resultado limpio.
- Auditoría estricta auxiliar: se interrumpió sin obtener resultado; no aporta conclusiones.
- Navegador: comprobaciones públicas parciales descritas arriba. Sin overlay ni navegación autenticada completa.
- Exclusiones: backend, seguridad y rendimiento profundo pertenecen a la auditoría técnica separada; fallos del entorno local no se imputan al producto. No se configuró una lista formal de supresiones del detector.
- Limpieza: servidores temporales detenidos y viewport restaurado. Aplicación sin modificaciones por esta auditoría.
- Persistencia: este documento es un informe del repositorio; no se generó snapshot formal de Impeccable ni comparación de tendencia.

## Decisiones propuestas para la siguiente intervención

1. ¿Qué resultado priorizar: **proteger ediciones** (recomendado), **completar incorporación** o **agilizar el uso durante la partida**?
2. ¿Qué alcance aplicar primero: **correcciones funcionales conservando el diseño** (recomendado) o **correcciones más una ficha de demostración en portada**?
