# Auditoría de Roll2Go

Fecha: 24 de noviembre de 2026. Estado local de trabajo, con cambios sin confirmar y modificaciones concurrentes durante la revisión.

Roll2Go tiene una arquitectura reconocible y una cobertura amplia de reglas de negocio, pero presenta fallos importantes en la gestión de sesiones y el borrado de cuentas. Recomiendo resolver los P1 antes de una publicación abierta. No se ha identificado un P0 con la evidencia disponible.

## Alcance y verificaciones

Revisión de autenticación, autorización, cuentas, límites de peticiones, asistente, catálogo, persistencia, componentes compartidos, navegación pública, accesibilidad, configuración y pruebas. Se han consultado las instrucciones del repositorio, PRODUCT.md, DESIGN.md y la documentación local de Next.js 16.3.7.

| Comprobación | Resultado |
| --- | --- |
| `npm test` | 136 archivos y 1.578 pruebas aprobados; 16,26 segundos |
| `npx tsc --noEmit --incremental false` | Termina correctamente, sin errores |
| `npm run lint` | Emite 628 errores y 7.345 advertencias al incluir archivos de `.claude/worktrees`, incluso compilados de `.next`; no representa 628 errores del código principal |
| Lint limitado a carpetas fuente | Los intentos no entregaron un resultado final durante la revisión y se interrumpieron; no se declara el código principal libre de errores de lint |
| `npm run build` | No completa: no puede descargar las tres familias de Google Fonts desde este entorno |
| `npm audit --json` | No obtiene resultados: resolución DNS fallida para registry.npmjs.org |
| Navegador local | Portada, tirada de dados, registro, redirección de `/characters/new`, sistema D&D 2024 y listado de clases comprobados |
| Móvil | Inspección a 390 píxeles; catálogo legible, sin desbordamiento horizontal en la muestra; enlace de login sin nombre accesible |
| Contraseñas | Reproducción local de truncamiento bcrypt con dos contraseñas diferentes de 37 caracteres y 73 bytes |

La revisión de navegador se hizo sin sesión autenticada. Los flujos privados se revisaron mediante código y pruebas existentes, no mediante una partida completa. No se modificaron cuentas, mensajes ni datos de negocio. No se certifican producción, WCAG AA completa, Core Web Vitals, restauración de copias de seguridad ni ausencia de vulnerabilidades en dependencias. El detector de Impeccable no pudo arrancar por falta de su motor; se realizó inspección manual. El servidor local ya estaba activo.

## Integridad de la implementación

La separación entre `app`, servicios de `lib/server`, modelos y reglas puras es coherente con el producto. ESLint contiene restricciones para conservarla. La identidad oscura, los tokens, los componentes reutilizables y la terminología de rol son consistentes en la muestra.

El proxy en `app/components/proxy.ts` está fuera de la ubicación reconocida por Next.js, pero `eslint.config.mjs:28` documenta que permanece desactivado deliberadamente. `requireUser`, `requireAdmin` y las verificaciones de API constituyen la protección efectiva. La redirección del creador funciona. No es un hallazgo de acceso indebido. Conviene retirar o documentar mejor el archivo obsoleto, cuyo matcher incluye `/personajes` en vez de `/characters`.

Valoración orientativa de interfaz, no certificación ni puntuación global de seguridad:

| Dimensión | Puntuación | Evidencia y límite |
| --- | --- | --- |
| Accesibilidad | 2/4 | Etiquetas, salto al contenido y foco compartido; fallo real de nombre accesible y asociación ambigua de encabezados |
| Rendimiento | 2/4 | Caché del catálogo e imágenes con Next; gestión de timeout del asistente mejorable; sin mediciones de producción |
| Adaptación móvil | 3/4 | Catálogo y formularios adaptados en la muestra de 390 px; no verificados todos los flujos privados |
| Tematización | 3/4 | Tokens y tema oscuro intencional; no se exige un tema claro ajeno al producto |
| Integridad | 3/4 | Capas y componentes coherentes; documentación y validaciones con divergencias |
| Total provisional | 13/20 | Aceptable con trabajo significativo; condicionado por el alcance de la muestra |

## Hallazgos prioritarios

14 hallazgos: 5 P1, 8 P2 y 1 P3. P1 requiere atención antes de publicar; P2 corresponde a la siguiente iteración; P3 es mantenimiento documental.

### 1. P1 La recuperación de contraseña no revoca sesiones anteriores

**Ubicación:** `lib/server/auth/emailTokens.ts`, función `resetPassword`, aproximadamente línea 108; contraste con `lib/server/account/settings.ts:168` y `lib/server/auth/auth.ts:37`.

La recuperación cambia `passwordHash` y consume el token, pero no actualiza `sessionsValidFrom` ni invalida la caché de sesión. Un JWT conseguido antes de la recuperación conserva su validez hasta su vencimiento, que puede ser de 30 días. Esto afecta precisamente al flujo utilizado para recuperar una cuenta comprometida. El cambio de contraseña desde ajustes sí contiene un mecanismo de revocación.

**Corrección:** compartir la operación de actualización de contraseña y revocación entre ambos flujos, invalidar la caché y definir la propagación entre instancias. **Aceptación:** un token emitido antes del reset recibe 401 después; el token de recuperación sigue siendo de un solo uso. Hallazgo comprobado por código, sin cambiar contraseñas reales.

### 2. P1 Las APIs pueden aceptar la sesión de una cuenta eliminada

**Ubicación:** `lib/server/auth/ban.ts:24`, `lib/server/auth/auth.ts:35`, `lib/server/campaigns/campaignApi.ts:24`, `app/api/characters/drafts/route.ts:10`.

Cuando `User.findById` devuelve null, `sessionState` construye `{ banned: false, validFrom: null }`. `verifySession` acepta ese resultado. Las APIs que usan `sessionOf` no vuelven necesariamente a comprobar la existencia de la cuenta: crear un borrador independiente, por ejemplo, solo exige un identificador de propietario. Borrar la cookie en el navegador que elimina la cuenta no invalida una copia anterior del JWT.

**Impacto:** una credencial de una cuenta eliminada puede continuar realizando operaciones y crear datos huérfanos. **Corrección:** rechazar explícitamente usuarios inexistentes, estados inválidos y errores de verificación sensibles; invalidar la caché al borrar. **Aceptación:** todas las APIs protegidas devuelven 401 para el JWT conservado de un usuario eliminado, también tras expirar la caché. Inferencia directa del flujo de código; no se eliminó una cuenta real para explotarlo.

### 3. P1 Borrar una cuenta conserva sus borradores

**Ubicación:** `lib/server/account/accountCleanup.ts:47`, `lib/models/CharacterDraft.ts:8`.

`deleteUserData` borra personajes, imágenes y otras entidades, pero no importa ni elimina `CharacterDraft`. Estos documentos conservan propietario y hasta 200.000 caracteres del formulario. Tampoco se limpia `nextSession.rsvp` en campañas ajenas al retirar al usuario de `members`.

**Impacto:** borrado incompleto y referencias persistentes a usuarios inexistentes. **Corrección:** añadir borradores y referencias de asistencia al inventario de eliminación; hacer la limpieza reintentable. **Aceptación:** una prueba con cuenta, borrador y RSVP comprueba su ausencia tras la eliminación. Los tests de cuenta actuales sustituyen `accountCleanup` por un mock y no detectan esta omisión.

### 4. P1 El control de abuso permite continuar cuando falla

**Ubicación:** `lib/server/rateLimit.ts:49`, `app/api/chat/route.ts:96`.

Si falla el contador, `rateLimit` devuelve `ok: true`. El asistente público puede continuar hacia Gemini aunque el almacenamiento del límite no funcione. El mismo helper protege autenticación y otras operaciones.

**Impacto:** pérdida de protección y posible consumo no acotado del servicio de IA durante fallos del contador. Además, `getClientIp` confía en la primera IP de `x-forwarded-for`: su fiabilidad depende de que el proxy de despliegue reescriba esa cabecera. La falsificación en producción no está demostrada.

**Corrección:** fallo cerrado o límite de emergencia para acciones sensibles/costosas, cuotas por cuenta cuando proceda y contrato explícito con el proxy. **Aceptación:** simular un fallo del contador impide llamar a Gemini; comprobar cabeceras desde el punto de entrada real. No se realizaron pruebas de carga ni peticiones facturables.

### 5. P1 El enlace de login móvil carece de nombre accesible

**Ubicación:** `app/components/layout/Navbar.tsx:367`.

El texto usa `hidden sm:inline`, el icono lleva `aria-hidden="true"` y el enlace no tiene `aria-label`. A 390 px el árbol de accesibilidad muestra únicamente la URL. Un lector de pantalla no recibe el propósito del control.

**Corrección:** conservar texto para tecnologías de asistencia con `sr-only sm:not-sr-only` o añadir nombre accesible al enlace. **Aceptación:** el control se anuncia como «Iniciar sesión» tanto en móvil como en escritorio. Referencia: [WCAG 2.1, nombre, función y valor](https://www.w3.org/WAI/WCAG21/Understanding/name-role-value.html). Comando sugerido: `$impeccable harden`.

### 6. P2 Las políticas de contraseña divergen entre flujos

**Ubicación:** `lib/server/account/settings.ts:165`, `app/api/auth/reset_password/route.ts:28`, `lib/shared/authRules.ts:41`.

El registro comprueba bytes UTF-8 y contraseñas comunes; ajustes y recuperación comprueban de 8 a 72 caracteres. bcrypt solo utiliza los primeros 72 bytes. Se reprodujo que `"é".repeat(36) + "A"` y la variante terminada en `B` validan contra el mismo hash: ambas tienen 37 caracteres y 73 bytes.

**Corrección:** reutilizar `passwordError` y la misma política en todos los formularios y rutas. **Aceptación:** rechazar entradas de más de 72 bytes en los tres flujos y verificar contraseñas comunes de forma consistente. La reproducción se hizo con valores artificiales locales.

### 7. P2 JSON válido pero con forma incorrecta produce errores 500

**Ubicación:** `app/api/auth/sign_in/route.ts:21`, `app/api/auth/sign_up/route.ts:24`, `app/api/chat/route.ts:110` y `:144`.

Los bloques try/catch capturan errores de parseo, pero `null` es JSON válido. Después se accede a `body.identifier`, `body.username` o `body.campaignId` sin comprobar que el cuerpo sea un objeto. En el chat, un elemento null dentro de `messages` rompe el filtro al consultar `m.role`.

**Corrección:** validar primero el esquema de cuerpo y elementos, con límites antes de procesar arrays completos. **Aceptación:** `null`, arrays y `messages: [null]` reciben 400 estructurado; no provocan excepciones sin manejar ni llamadas al proveedor. Hallazgo de análisis estático, sin enviar estos cuerpos al servidor activo.

### 8. P2 El timeout de Gemini no cancela la solicitud anterior

**Ubicación:** `app/api/chat/route.ts:15` y `:62`.

`withTimeout` rechaza la promesa local tras nueve segundos, pero no aborta la petición de `generateContent`. El siguiente modelo puede arrancar mientras el anterior sigue trabajando. `maxDuration = 30` tampoco incluye un presupuesto explícito para la fase previa de base de datos y límites. La configuración no fija un máximo de tokens de salida.

**Impacto:** peticiones simultáneas residuales, gasto y tiempos difíciles de acotar cuando el proveedor está lento. **Corrección:** cancelación soportada por el SDK/transporte, presupuesto temporal global y límite de salida. **Aceptación:** una prueba con proveedor lento verifica cancelación antes del fallback y máximo de llamadas/tokens. No se midió facturación real. Comando sugerido: `$impeccable optimize`.

### 9. P2 Falta información de privacidad visible en registro y asistente

**Ubicación:** `app/components/auth/LegalNote.tsx:6`, `app/(main)/layout.tsx:49`, `lib/server/campaigns/campaignContext.ts:55`.

Las rutas de condiciones y privacidad son null y el componente no muestra contenido. El pie reserva esas páginas para el futuro. Si el DM pregunta con contexto de campaña, el servidor incluye sus notas privadas en el contenido enviado a Gemini; la interfaz del chat inspeccionada no explica ese destino ni permite excluir esas notas.

**Impacto:** el usuario no dispone de una explicación accesible de qué datos se tratan y qué se envía al proveedor. **Corrección:** publicar información ajustada al tratamiento real y hacer visible/seleccionable el contexto compartido. **Aceptación:** enlaces funcionales desde el registro y explicación del envío antes de activar contexto privado. Es un hallazgo de transparencia del producto, no una conclusión jurídica. Comando sugerido: `$impeccable clarify`.

### 10. P2 El lint del proyecto incluye worktrees y compilados ajenos

**Ubicación:** `eslint.config.mjs:65`, script `lint` de `package.json`.

Los ignores cubren `.next/**` del nivel principal, pero el comando sin argumentos recorre `.claude/worktrees/.../.next/...`. La salida observada acumula miles de diagnósticos de copias y archivos generados, vuelve lenta la comprobación y oculta los problemas relevantes.

**Corrección:** excluir explícitamente worktrees y artefactos anidados o delimitar las carpetas fuente del script. **Aceptación:** `npm run lint` solo analiza los archivos de este checkout y devuelve un resultado reproducible. No se deben corregir los compilados señalados.

### 11. P2 Dos encabezados comparten el identificador dice-title

**Ubicación:** `app/components/home/DiceDemo.tsx:6` y `app/components/ui/DiceRoller.tsx:46`.

La portada contiene «Prueba una tirada» y «Tirar dados» con el mismo id. Ambas secciones usan `aria-labelledby="dice-title"`; el árbol observado denomina también la sección interior «Prueba una tirada», perdiendo su título propio.

**Corrección:** usar IDs únicos con `useId` o pasar el identificador al componente reutilizable. **Aceptación:** las referencias ARIA resuelven al encabezado esperado en una página con una o varias instancias. No se trata el mero ID duplicado como fallo automático de 4.1.1: la [aclaración actual del W3C](https://www.w3.org/WAI/WCAG21/Understanding/parsing.html) pide evaluar su efecto. Comando sugerido: `$impeccable harden`.

### 12. P2 Falta una estrategia SEO explícita para páginas públicas

**Ubicación:** `app/layout.tsx:13` y árbol de rutas `app`.

Hay títulos por página y descripción global, pero no se encontraron sitemap, robots ni configuración de canonical/Open Graph en `app`. Los catálogos usan parámetros como `book`, por lo que hace falta decidir qué URLs representan contenido distinto y cuáles son variantes de navegación.

**Impacto:** descubrimiento y presentación al compartir menos controlados; no implica que el sitio no pueda indexarse. **Corrección:** definir URL de producción, sitemap de contenido público, canonical por contenido y metadatos sociales. No excluir indiscriminadamente `book`: puede identificar una edición distinta. **Aceptación:** comprobar el HTML y las URLs emitidas en un despliegue de producción. Comando sugerido: `$impeccable harden`.

### 13. P2 La suite no prueba los límites críticos de integración

**Ubicación:** `vitest.config.mts:13`, `tests/server/account.test.ts:22`, `tests/server/sessions.test.ts:6`.

Las 1.578 pruebas aportan cobertura real de reglas y servicios, pero las de cuenta sustituyen la limpieza por un mock y las de sesión sustituyen `sessionState`. Esas sustituciones explican por qué pasan sin detectar los hallazgos 1–3. La configuración solo ejecuta tests TypeScript en entorno Node; no se encontró una suite E2E configurada en los scripts del proyecto.

**Corrección:** añadir pruebas de integración de reset/revocación, borrado completo y usuario inexistente, más recorridos de navegador para creador, subida de nivel, permisos de campaña y PDF. **Aceptación:** los casos reproducen los fallos antes de corregirlos y comprueban el comportamiento público después; incluir al menos dos sesiones y roles DM/jugador.

### 14. P3 La documentación promete exportación Foundry sin flujo verificado

**Ubicación:** `README.md:4` y sección Positioning de `PRODUCT.md`.

Ambos documentos presentan la exportación a Foundry como capacidad disponible. La interfaz pública observada anuncia PDF y las rutas de personajes revisadas incluyen exportación PDF; no se localizó una salida equivalente hacia Foundry. `lib/rules/import/foundry.ts` corresponde a importación, no demuestra exportación de personajes.

**Corrección:** documentar dónde está el flujo si existe fuera de este árbol, o marcarlo como previsto y alinear README/PRODUCT con lo publicado. **Aceptación:** cada capacidad anunciada enlaza a un recorrido funcional o está identificada como futura. No se atribuye esta promesa a la portada actual. Comando sugerido: `$impeccable clarify`.

## Observaciones condicionadas y comprobaciones pendientes

- **Imágenes:** `app/api/images/[id]/route.ts:3` devuelve imágenes por identificador sin autorización y con caché pública de un año. Es coherente con avatares públicos, pero debe confirmarse que también sea la política deseada para imágenes de personajes/campañas. Conocer un ID permite recuperar la imagen; no se demostró enumeración ni exposición de texto privado. Si deben ser privadas, separar almacenamiento/rutas y revisar caché.
- **Cabeceras:** `next.config.ts` no declara cabeceras de seguridad. Comprobar CSP, protección frente a framing, HSTS y políticas de referencia en el despliegue real: un proxy externo puede aportarlas. La ausencia en ese archivo no demuestra ausencia en producción.
- **Rendimiento:** existen banners PNG de alrededor de 1 MB, pero el tamaño en disco no equivale a la transferencia con `next/image`. Medir LCP, INP, CLS, tamaño de JS y consultas de base de datos en producción antes de atribuir lentitud. Una advertencia LCP del navegador no se convierte aquí en defecto confirmado: la portada usa `preload` y cambió durante la revisión.
- **Compilación:** obtener un build completo con acceso a fuentes; valorar fuentes locales para reproducibilidad. El fallo de red observado no prueba un fallo de despliegue.
- **Operación:** verificar secretos, TLS, índices reales, backups/restauración, observabilidad y alertas de cuota en el entorno de alojamiento. No se accedió a su infraestructura.
- **Accesibilidad:** ampliar a teclado completo, lectores de pantalla, 320 px, zoom al 200–400 %, contraste calculado y los formularios privados. Los tokens y los componentes accesibles no certifican todas sus combinaciones.
- **Concurrencia:** el árbol cambió durante el trabajo en archivos de inicio, carrusel y diseño. Repetir las comprobaciones relevantes sobre un commit estable antes de cerrar una publicación.

## Prácticas que conviene conservar

- Reglas del juego separadas de persistencia y framework, con una suite considerable.
- Autorización de escritura de personajes mediante `loadForWrite` y comprobaciones de propietario/miembro en servicios de campaña.
- Cookies de sesión HttpOnly, SameSite=Lax y Secure en producción; hash bcrypt y consumo atómico del token de recuperación.
- Respuestas de autenticación deliberadamente genéricas y comparación con hash ficticio para usuarios inexistentes.
- Comprobación de firmas de imagen, rechazo de SVG subidos y `nosniff` en respuestas de imagen.
- Renderizado BBCode mediante estructura y protocolos permitidos, en lugar de insertar HTML arbitrario.
- Idioma `es`, salto al contenido, foco visible, formularios etiquetados y utilidades de gestión de foco.
- Catálogo cacheado y restricciones de libros comprobadas en servidor.
- Secciones todavía incompletas señalizadas como «Próximamente» en el catálogo.

## Orden de actuación

1. Corregir recuperación y validación de sesiones; comprobarlas con tokens previos y cuentas eliminadas.
2. Completar eliminación de datos y endurecer el control de abuso.
3. Resolver nombre accesible móvil, cuerpos JSON y política compartida de contraseñas.
4. Cancelar llamadas del asistente y explicar el contexto enviado al proveedor.
5. Recuperar un lint fiable; ejecutar integración/E2E y build en un entorno con red.
6. Completar SEO, metadatos, documentación y mediciones de producción.

Para los cambios de interfaz: `$impeccable harden`, `$impeccable clarify`, `$impeccable optimize` y finalmente `$impeccable polish`. Repetir `$impeccable audit` sobre la versión corregida. Las correcciones pueden abordarse juntas o en el orden anterior; esta auditoría no las aplica.
