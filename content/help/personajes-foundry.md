---
type: platform-help
title: Exportar un personaje a FoundryVTT
section: personajes
slug: foundry
status: published
keywords: foundry, foundryvtt, foundry vtt, exportar, exportar personaje, importar en foundry, actualizar desde foundry, clave de actualización, módulo, enlace del personaje, dnd5e, mesa virtual
links: characters
reviewed: 2026-12-23
---
Los personajes de D&D 2024 se pueden llevar a FoundryVTT con el módulo gratuito **Roll2Go Importer** (sistema dnd5e 6.1).

La primera vez, instala el módulo: en la ficha pulsa **Exportar a FoundryVTT**, abre **Cómo instalar el módulo**, copia la
dirección y pégala en «Manifest URL» al instalar un módulo en FoundryVTT. Después, activa Roll2Go Importer en tu mundo.

Para importar el personaje:

1. En la ficha de Roll2Go, pulsa **Exportar a FoundryVTT**, **Crear enlace** y **Copiar**. Solo puede hacerlo su dueño.
2. En FoundryVTT, abre una ficha de personaje vacía y pulsa el icono de Roll2Go de la cabecera.
3. Pega el enlace, marca lo que quieres importar y pulsa **Importar personaje**.

Al terminar, el módulo dice qué rasgos hay que aplicar a mano y si algún valor no coincide.

- Si FoundryVTT no puede conectar con Roll2Go, pulsa **Descargar archivo** en la misma ventana e impórtalo en la pestaña **Avanzado**.
- El enlace no caduca. Quien lo tenga puede leer la ficha: con **Anular** deja de funcionar y con **Generar otro** se cambia.

Para actualizar un personaje ya importado (por ejemplo, al subir de nivel), abre el icono de Roll2Go en su ficha de
FoundryVTT y pulsa **Actualizar personaje**. Se conservan el daño, lo gastado y lo que hayas añadido o editado en FoundryVTT.

Para devolver a Roll2Go lo que cambió en la mesa (PG, usos, espacios, estados, monedas, PX, conjuros preparados y equipo):

1. En **Exportar a FoundryVTT**, marca **Permitir actualizar esta ficha desde Foundry** y copia la clave. Solo se muestra
   una vez; al desmarcar la casilla deja de funcionar.
2. En FoundryVTT, pega la clave en la pestaña **Avanzado** y pulsa **Guardar la clave**.
3. En la pestaña **Actualizar Roll2Go**, revisa los cambios y pulsa **Actualizar Roll2Go**. El nivel, la clase y los rasgos
   no se pueden cambiar desde FoundryVTT.
