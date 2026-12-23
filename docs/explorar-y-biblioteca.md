# Explorar, reclutamiento y biblioteca comunitaria

Documento de arquitectura para las funciones planificadas que **aún no están implementadas**. Fija cómo encajan con lo
que ya existe, para que el rediseño actual (Perfil, Ajustes, Social) no tenga que rehacerse cuando lleguen.

Roll2Go se apoya en tres pilares: **Comunidad** (encontrar personas: Social), **Campañas** (encontrar aventuras:
Explorar › Campañas) y **Contenido** (descubrir y crear reglas: Explorar › Libros y Mi biblioteca).

## 1. Navegación

| Sección | Para qué | Estado |
| --- | --- | --- |
| Inicio | Tu actividad y lo pendiente | Existe |
| Sistemas | Catálogo de reglas y libros oficiales referenciados | Existe |
| Mis personajes | Tus fichas | Existe |
| Mis campañas | Campañas que diriges o en las que juegas; gestión del reclutamiento | Existe (sin reclutamiento) |
| **Explorar** | Campañas que buscan jugadores y libros de la comunidad | Planificada |
| Social | Personas: amigos, solicitudes, buscador de jugadores, mensajes | Existe (rediseñada) |

- **Explorar no se añade al menú hasta que tenga contenido real.** Un enlace a una página vacía parece una función
  rota. Cuando llegue, va entre «Mis campañas» y «Social» (`app/(main)/layout.tsx` y `Navbar.tsx`), con dos apartados
  por enlace (`/explore?tab=campaigns|books`), igual que Social.
- Social no busca campañas y Explorar no busca personas: cada sección resuelve una tarea.
- «Mi biblioteca» (libros guardados, propios, borradores) vive bajo Sistemas o el perfil, no en Explorar.

## 2. Campañas públicas y reclutamiento

Contrato en `lib/shared/campaignDiscovery.ts` (con pruebas en `tests/shared/campaignDiscovery.test.ts`):

- **Visibilidad** (`listing`): `private` (por defecto) · `unlisted` (accesible por enlace, fuera de Explorar) ·
  `public` (puede aparecer en Explorar).
- **Reclutamiento** («Busco jugadores», propiedad de la campaña): abierto/cerrado, máximo de jugadores, modalidad,
  idioma, experiencia, formato.
- **Regla:** una campaña aparece en Explorar solo si es pública, recluta y le quedan plazas (`isDiscoverable`). Las
  campañas existentes no tienen el campo y `listingOf` las trata como privadas: **nada se publica automáticamente**.

### Cambios de backend pendientes

1. `Campaign`: `listing`, `recruitment` (subdocumento), `genres[]`, `schedule` (día, frecuencia, franja) y
   `requirements` (texto). Índice `{ listing: 1, "recruitment.open": 1, systemId: 1 }`.
2. Colección `CampaignApplication` (campaña, solicitante, personaje propuesto opcional, mensaje, estado
   `pending|accepted|declined|withdrawn`). Reutiliza el patrón de `CampaignInvite` y las notificaciones existentes.
3. Consulta pública paginada que **solo** devuelva campos públicos (portada, nombre, sistema, DM, descripción corta,
   plazas, modalidad, idioma, próxima sesión si existe) y excluya campañas de usuarios con bloqueo mutuo.
4. Apartado «Reclutamiento» en el formulario de campaña, separado de la configuración básica.
5. Al aceptar una solicitud: añadir a `members` y, si hay personaje propuesto, pasar por las reglas de libros
   permitidos (`restrictBooks` / `allowedBooks`) que ya aplica `lib/server/campaigns/campaignEligibility.ts`.

### Filtros previstos

Sistema y edición, idioma, online/presencial, experiencia, campaña/one-shot, frecuencia, horario, género, preferencias
de juego y «con plazas libres». **Sin filtro de precio** mientras no existan partidas de pago. Reutilizar
`ListFilters` (búsqueda, filtros y orden por URL) y los chips de `formStyles` (`chip` / `chipActive`).

### Tarjeta de campaña

Ya existe `app/components/campaigns/CampaignCard.tsx` para «Mis campañas». La tarjeta pública es una variante
(editorial, DESIGN.md 7.4) con: portada, nombre, sistema, DM, descripción breve, plazas libres, modalidad, idioma,
próxima sesión y estado de reclutamiento **en texto** (no solo color).

## 3. Biblioteca comunitaria

Tres espacios distintos:

| Espacio | Contenido | Base actual |
| --- | --- | --- |
| Catálogo de sistemas | Libros oficiales referenciados por metadatos; no implica ofrecer copia | `Book` con `owner: null` |
| Libros de la comunidad | Contenido original publicado por usuarios | `Book` con `owner` y `visibility: "public"` |
| Mi biblioteca | Guardados, propios, borradores y publicados | Falta la colección de guardados |

Lo que **ya existe** y se aprovecha:

- `Book.license.type`: `own` (creación propia), `srd` (CC BY 4.0, con atribución) y `official` (protegido: nunca
  publicable por un usuario).
- `BookEntry`: contenido **estructurado** por tipo (`ENTRY_KINDS`: especies, clases, subclases, dotes, conjuros,
  objetos…), con `parent` para dependencias (subclase → clase) y `superseded` para versiones: los personajes que usan
  una versión anterior la siguen leyendo.
- `Campaign.allowedBooks`: las campañas ya eligen libros.
- Libros propios desde la web: crear, editar, imagen, edición de reglas, archivar o borrar, y cuatro accesos (`private`,
  `link`, `friends`, `public`; `lib/shared/bookAccess.ts`). Verlos no es usarlos.
- Importar contenido de 5etools en un libro propio (`lib/rules/import/`, `lib/server/books/bookImport.ts`), siempre privado.
- `Campaign.sharedBooks`: libros propios que el director comparte con la mesa.

Lo que falta:

1. **Versionado explícito**: `Book.version` y que personajes y campañas guarden `{ book, version }`. Publicar una
   versión nueva marca las entradas anteriores como `superseded` en lugar de modificarlas; un personaje nunca cambia
   por una actualización del autor.
2. **Estados de publicación**: `draft → published → withdrawn`, además de `visibility` (privado, por enlace,
   público). Solo `license.type: "own"` o `"srd"` con atribución pueden ser públicos (validación en servidor).
3. **Validación** de cada `BookEntry` con los esquemas de `lib/rules/schemas.ts` antes de publicar, y comprobación de
   dependencias (una subclase necesita su clase, en el mismo libro o en uno declarado como dependencia).
4. **Moderación**: denuncias (`Report`), retirada por admin y registro de motivo. Reutiliza la zona de admin.
5. **Permisos** separados: ver, usar en personajes/campañas, editar, publicar.
6. Editor en cinco pasos (Create, DESIGN.md 7.8): información básica · contenido · configuración (visibilidad,
   licencia, permisos) · vista previa · guardar borrador o publicar.

Compras y ventas quedan fuera: el inicio es contenido original y gratuito.

## 4. Conexiones con lo existente

| Sección | Conexión futura |
| --- | --- |
| Perfil | Pestañas «Campañas públicas» que dirige y «Libros publicados» |
| Perfil de jugador | Juegos favoritos y «Busco grupo» (ya existen) |
| Social | Buscador de jugadores (ya existe); enlace a sus campañas públicas desde el perfil |
| Mis campañas | Activar reclutamiento y gestionar solicitudes |
| Crear campaña | Elegir libros oficiales y comunitarios compatibles (`allowedBooks`) |
| Mis personajes | Opciones de libros comunitarios autorizados, fijadas a su versión |
| Sistemas | Biblioteca de libros relacionada con cada sistema |

## 5. Componentes reutilizables

Existentes: `ListFilters` (filtros y chips), `Pagination`, `CampaignCard`, `CatalogCard`, `Avatar`, `ConfirmAction`,
`Dialog`, `SaveBar` + `useUnsavedChanges`, `ProfileHeaderPreview` / `PrivacyPreview`, `FriendActions`, `PersonMenu`.
Por crear cuando haga falta (no antes): `CampaignDiscoveryCard`, `BookCard`, `VisibilitySelector` (compartido por
campañas y libros, con las opciones de `CAMPAIGN_LISTINGS`) y `ApplicationCard`.

## 6. Orden propuesto

1. Reclutamiento y visibilidad en campañas (backend + formulario).
2. Solicitudes de acceso y aprobación de personajes.
3. Explorar › Campañas con filtros básicos (sistema, idioma, modalidad, plazas).
4. Versionado y estados de publicación de `Book`; editor de libros en borrador.
5. Explorar › Libros y Mi biblioteca.
6. Uso de libros comunitarios en el creador de personajes y en campañas.
7. Valoraciones, seguir autores y, si se decide, ventas.
