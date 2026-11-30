# Ayuda de Roll2Go

Artículos de ayuda que usa el Asistente de Rol cuando le preguntan por el funcionamiento de la web (intención
«ayuda de Roll2Go»). No se indexan en Atlas: el servidor los lee de aquí y elige los pertinentes para cada pregunta, así
que sirven para cualquier sistema de rol. También pueden alimentar un futuro centro de ayuda.

Cabecera de cada artículo:

```markdown
---
type: platform-help
title: Crear un personaje
section: personajes
slug: crear-personaje
status: published
keywords: crear personaje, nuevo personaje, creador
links: characters
reviewed: 2026-11-25
---
```

- `type`: `platform-help` (los resúmenes de `content/reglas` usan `rule-summary`). Un artículo con otro tipo no se usa
  como ayuda.
- `status`: solo se usan los `published`.
- `links`: claves de páginas de `lib/shared/help/routes.ts` (separadas por comas). Solo se enlazan páginas que existen;
  un test comprueba que cada clave existe y que cada ruta tiene su página en `app/`.
- Escribe pasos reales, con los nombres de los botones tal como aparecen. Si la interfaz cambia, actualiza el artículo
  y su `reviewed`.

Este README no se usa como ayuda.
