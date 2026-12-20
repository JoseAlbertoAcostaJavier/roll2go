# Social, Perfil y Ajustes de cuenta

Tres secciones relacionadas, auditadas por separado dentro de este documento.

---

## A. Social y comunidad

Rutas: `/social` (Mi círculo, Explorar jugadores, Solicitudes), `/messages`, `/messages/[username]`, `/notifications` · Componentes: `app/components/social/*`, `app/components/notifications/*`, `layout/MessagesButton.tsx`.
**No existen:** descubrimiento de usuarios por afinidad, búsqueda de grupos/campañas abiertas. La lista «Bloqueados» existe en Mi círculo (`social/page.tsx:181-200`, plegable, con desbloqueo confirmado) pero solo se renderiza cuando hay al menos un bloqueo; la cuenta de pruebas no tenía ninguno. Pendiente de revisión en navegador: bloquear/desbloquear (no se ejecutó para no alterar datos).

### 1. Evaluación general
Social es correcto pero pequeño para el espacio que ocupa: un banner de 300 px encima de tres tarjetas de amigo. «Explorar jugadores» no explora: es un buscador que exige saber el nombre de usuario. Mensajería y notificaciones funcionan con un diseño sobrio y claro.

### 2. Aspectos positivos
- Tarjetas de amigo con enviar mensaje y menú ([social](../screenshots/social/r2-1440x900-social.png)).
- «Busco grupo» con explicación de dónde se ve y quién lo ve: privacidad transparente.
- Solicitudes recibidas/enviadas con cancelar ([solicitudes](../screenshots/social/r2-1440x900-requests.png)).
- Mensajes: separadores de día, «Leído», «Tú:» en la lista, enlace al perfil ([hilo](../screenshots/social/r2-1440x900-messages-thread.png)).
- Búsqueda que nunca expone correos ni usuarios con bloqueo (texto de ayuda explícito).

### 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| SOC-01 | «Explorar jugadores» es solo un buscador por nombre; no hay descubrimiento (jugadores que buscan grupo, campañas abiertas, amigos de amigos). | [explorar](../screenshots/social/r2-1440x900-explore.png) | La promesa «Encuentra a tu mesa» de la portada no se cumple. | `UserSearch.tsx` | P2 · Alto (producto) | Fase 1: renombrar a «Buscar jugadores». Fase 2: listado opt-in «Buscan grupo» con sistemas favoritos y zona horaria. |
| SOC-02 | Banner de 300 px para una página con poco contenido. | [social](../screenshots/social/r2-1440x900-social.png) | Igual que G-05. | Banner de sección | P2 · Bajo | Cabecera compacta. |
| SOC-03 | Notificaciones: contenedor de 632 px (el más estrecho de la app) y estado vacío mínimo, sin enlace a preferencias. | [notificaciones](../screenshots/social/r2-1440x900-notifications.png) | Incoherencia de anchos (G-04); callejón sin salida. | `notifications/page.tsx` | P3 · Bajo | Ancho de lectura común (768) + enlace «Configurar avisos». |
| SOC-04 | La lista de bloqueados solo vive al final de Mi círculo y desaparece si está vacía; Ajustes › Privacidad la menciona pero no enlaza a ella. | Código `social/page.tsx:181`; `ProfileForm.tsx:656` | Quien busca «cómo desbloquear» en Ajustes no la encuentra. | `ProfileForm.tsx`, `social/page.tsx` | P3 · Bajo | Enlace «Gestionar bloqueados» desde Ajustes › Privacidad. |
| SOC-05 | La página de mensajes muestra el pie de página bajo el chat y el chat no ocupa la altura disponible en escritorio. | [hilo](../screenshots/social/r2-1440x900-messages-thread.png) | Doble scroll y sensación de página web en vez de aplicación de mensajería. | `MessagesShell.tsx` | P3 · Bajo | `height: calc(100dvh - header)` sin footer en `/messages`. |

### 4–6. Mejoras visuales, UX y rediseño
Social como «tablón de la taberna»: cabecera compacta, a la izquierda Mi círculo (con estado «Busca grupo» y última actividad), a la derecha «Disponibilidad» y sugerencias. Mensajes a altura completa, burbujas agrupadas por autor y minuto.

### 7. Responsive
Sin desbordes a 390/768 en mensajes ([390](../screenshots/social/r2-390x844-messages-thread.png), [768](../screenshots/social/r2-768x1024-messages-thread.png)). Menú móvil correcto visualmente (`aria-expanded` en el botón, `Navbar.tsx:311`), pero sin contención del foco ([menú móvil](../screenshots/home/r2-390x844-mobile-menu.png)): al abrirlo el foco se queda en el botón y `Navbar.tsx` no usa `useFocusTrap` ni `inert`, así que el contenido atenuado de detrás sigue en el orden de tabulación (deducido del código; no recorrido con teclado). Patrón de disclosure aceptable si se mueve el foco al primer enlace.

### 8. Accesibilidad
0 violaciones axe en `/social`, `/messages/[u]`, `/notifications`. Menú móvil: ver arriba (P2).

### 9. Valoración (orientativa)
Calidad visual 6,5 · Jerarquía 6 · Coherencia 6 · Usabilidad 6,5 · Accesibilidad 7,5 · Responsive 7,5 · Identidad 6,5 · Acabado 6,5. Funciona; le falta la capa de «comunidad».

### 10. Checklist
- [x] P2 SOC-02 Cabecera compacta (Bajo) — hecho (Fase 1, 30-11-2026)
- [ ] P2 SOC-01 (fase 1 Bajo / fase 2 Alto), menú móvil con gestión de foco — en espera (01-12-2026): se replantea como buscador de campañas y marketplace de libros
- [x] P3 SOC-03, SOC-04, SOC-05 — hecho (Fase 3, 01-12-2026): «Configurar avisos», «Gestionar bloqueados» y mensajes sin pie a altura completa

---

## B. Perfil

Rutas: `/profile` (propio), `/users/[username]` (otros; el propio redirige a `/profile`) · Componentes: `account/ProfileView.tsx`, `ProfilePreview.tsx`, `social/ProfileActions.tsx`, `LfgToggle.tsx`.
Probado: perfil propio, perfil de un amigo (Ana viendo a cyclado). **Pendiente:** perfil de un desconocido con privacidad restringida (no había un usuario sin relación con perfil privado identificable sin alterar datos).

### 1. Evaluación general
Perfil con portada, avatar, «Buscando grupo», juegos favoritos, experiencia, personajes recientes y amigos. «Ver como visitante» es una función excelente. Composición algo desequilibrada y portada con recorte poco afortunado.

### 2. Aspectos positivos
- «Ver como visitante» y «Editar perfil» ([propio](../screenshots/profile/r2-1440x900-profile.png)).
- Desde otro usuario: «Enviar mensaje» + menú ([amigo](../screenshots/profile/r2-1440x900-other-user.png)).
- Indicador «Buscando grupo» visible.

### 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|
| PROF-01 | La portada se recorta sobre la cara (solo ojos/cejas) y el contenedor (~1060 px) no coincide con el resto. | [propio](../screenshots/profile/r2-1440x900-profile.png) | Aspecto descuidado; el usuario no controla el encuadre. | P2 · Medio | Recortador de portada (ya existe `ImageCropper.tsx`) con proporción fija 4:1 y punto focal. |
| PROF-02 | «Personajes recientes» muestra tarjetas de texto con placeholders; no hay «personajes destacados» elegidos por el usuario. | [propio](../screenshots/profile/r2-1440x900-profile.png) | El perfil no luce lo mejor del jugador. | P2 · Medio | «Destacados» (hasta 3, elegidos) con retrato grande. |
| PROF-03 | Pronombre y ubicación como texto pequeño con iconos ambiguos. | [propio](../screenshots/profile/r2-1440x900-profile.png) | Lectura lenta. | P3 · Bajo | Fila de metadatos con etiquetas («Él · Málaga · Desde oct. 2026»). |

### 4–6. Rediseño
Portada 4:1 a ancho de contenedor, avatar superpuesto, nombre + estado de grupo, acciones a la derecha; debajo, «Destacados», «Juega a» (logos de sistemas) y amigos.

### 7. Responsive
Sin desbordes a 390/768 ([390](../screenshots/profile/r2-390x844-profile.png)).

### 8. Accesibilidad
0 violaciones axe.

### 9. Valoración (orientativa)
Calidad visual 7 · Jerarquía 7 · Coherencia 6,5 · Usabilidad 7,5 · Accesibilidad 8 · Responsive 7,5 · Identidad 7 · Acabado 6,5.

### 10. Checklist
- [x] P2 PROF-01, PROF-02 (Medio) — hecho (Fase 3, 01-12-2026): encuadre ya existente; hasta 3 personajes destacados con retrato grande
- [x] P3 PROF-03 (Bajo) — hecho (06-12-2026)

---

## C. Ajustes de cuenta

Rutas: `/settings/profile` (Información pública, Perfil de jugador, Apariencia, Privacidad), `/settings/account`, `/settings/notifications`, `/settings/assistant`, `/settings/delete` · Componentes: `account/*`, `layout/SettingsNav.tsx`.

### 1. Evaluación general
Los ajustes son de los más maduros: navegación lateral con subsecciones, vista previa en vivo del perfil, contadores de caracteres, «La ven: todos. Cambiar», barra de guardado y borrado de cuenta separado con explicación de lo que se pierde.

### 2. Aspectos positivos
- Vista previa «con los cambios sin guardar» ([perfil](../screenshots/settings/r2-1440x900-profile.png)).
- Borrado de cuenta en página propia con «Qué se borrará para siempre» ([borrar](../screenshots/settings/r2-1440x900-delete.png)).
- Preferencias del asistente y conversaciones en su propia sección ([asistente](../screenshots/settings/r2-1440x900-assistant.png)).

### 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|
| SET-01 | «Guardar cambios» deshabilitado se pinta en rojo apagado de muy bajo contraste, sin texto que explique por qué. | [perfil](../screenshots/settings/r2-1440x900-profile.png) | Parece roto; contraste insuficiente para leer la etiqueta. | P2 · Bajo | Estado deshabilitado neutro (`bg-panel-raised text-muted`) + «Sin cambios». |
| SET-02 | No existe sección de preferencias de juego/interfaz (unidades, tirada por defecto, movimiento reducido, densidad de la ficha). | Navegación de ajustes | Problemas como G-07 no tienen dónde resolverse. | P2 · Medio | Sección «Preferencias» (unidades m/pies, idioma de contenido, animaciones). |
| SET-03 | Ajustes usa el ancho y la estructura propios (navegación lateral + 700 px) distintos del resto de la app. | [perfil](../screenshots/settings/r2-1440x900-profile.png) | Aceptable (patrón estándar de ajustes); solo alinear el contenedor exterior al común. | P3 · Bajo | Contenedor 1280 con columna de 720. |

### 4–6. Rediseño
Mantener la estructura. Añadir «Preferencias» y el enlace a «Bloqueados» (SOC-04). Unificar estados deshabilitados.

### 7. Responsive
Sin desbordes a 390/768; 2–3 controles <24 px ([390](../screenshots/settings/r2-390x844-profile.png), [768](../screenshots/settings/r2-768x1024-profile.png)).

### 8. Accesibilidad
0 violaciones axe en `/settings/profile`. SET-01 (contraste de deshabilitado: no exigible por WCAG, pero recomendable).

### 9. Valoración (orientativa)
Calidad visual 7,5 · Jerarquía 8 · Coherencia 7 · Usabilidad 8 · Accesibilidad 8 · Responsive 8 · Identidad 6,5 · Acabado 7,5.

### 10. Checklist
- [x] P2 SET-02 Sección «Preferencias» con la unidad de distancia (Medio) — hecho (Fase 1, 30-11-2026)
- [x] P2 SET-01 (Bajo) — hecho (Fase 3, 01-12-2026): «Sin cambios» en neutro
- [x] P3 SET-03 (Bajo) — hecho (06-12-2026): 1280 con columna de 720
