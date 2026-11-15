# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Jugadores hispanohablantes de rol de mesa**, sobre todo de D&D 5.5 (2024). Su trabajo principal es crear un personaje, subirlo de nivel y consultar o actualizar su ficha (PV, conjuros, inventario, acciones). Lo hacen en dos escenas por igual: preparan con calma en el ordenador y juegan con el móvil o el portátil en la mesa, en plena partida.
- **Directores de juego (DM)**: crean y gestionan campañas, invitan a jugadores, revisan sus personajes y llevan el foro y el diario de la campaña.

## Product Purpose

Roll2Go es el nexo entre jugadores y directores de juego para crear personajes y organizar campañas de varios sistemas de rol, en español. El éxito es que un jugador tenga su ficha lista y correcta según las reglas sin papel y boli, y que la use en la mesa sin fricción. Es un Trabajo de Fin de Grado de Ingeniería Informática (UMA).

## Positioning

- **En español y gratis**: reglas de D&D 5.5 traducidas y todo el catálogo accesible sin muro de pago por manual (a diferencia de D&D Beyond).
- **Exportación gratuita a FoundryVTT**: cada personaje lleva un ID único para exportarlo a Foundry.
- **Asistente con IA** (Gemini) integrado para ayudar con las reglas y la creación.

## Operating Context

- Referentes que el público ya conoce: Nivel20, Pathbuilder y D&D Beyond.
- Contenido de reglas importado de 5etools (`npm run import:5etools`) y traducido (`lib/rules/i18n/`).
- La ficha se imprime y se exporta a PDF editable; la impresión sale en claro.
- Superficies: Inicio, sección «Sistemas» (catálogo de reglas por sistema: clases, especies…), Mis personajes (lista, creador, ficha, subida de nivel, PDF), Mis campañas (vista, personajes, miembros, foro, diario), social, mensajes, notificaciones, perfil, ajustes y administración.

## Capabilities and Constraints

- Stack: Next.js 16 (App Router, APIs distintas de versiones anteriores), React 19, Tailwind CSS 4 con tokens en `app/globals.css`, MongoDB/Mongoose.
- Sistemas: D&D 5.5 (2024) tiene creador completo; D&D 5e (2014), Pathfinder 2, Vampiro 5e, La Llamada de Cthulhu 7e y Daggerheart aparecen en el catálogo sin creador todavía.
- Terminología fija en español: ficha, personaje, campaña, director de juego, subir de nivel, conjuros, rasgos, trasfondo, especie, dotes.
- Idioma de la interfaz: español (`lang="es"`).
- Los estados activos aplican solos su efecto en las tiradas (p. ej. Derribado → desventaja en los ataques mientras dure); decidido el 2026-11-15.

## Brand Commitments

- Nombre y logotipo «Roll2Go» (con el dado en la «2»).
- Tema oscuro con la marca en rojo; los iconos propios de la ficha están en `public/assets/icons/` (la carpeta `light/` no se modifica).

## Evidence on Hand

- Retratos de clases y especies, imágenes y logotipos de sistemas en `public/assets/`.
- No hay testimonios, métricas de uso ni cifras de usuarios: no deben inventarse.

## Product Principles

1. La ficha manda: es la superficie que más se usa y debe leerse y operarse rápido tanto en el PC como en la mesa.
2. Reglas correctas antes que adornos: el producto solo vale si el personaje cumple las reglas del sistema.
3. Todo en español, claro y sin jerga técnica añadida.
4. Gratis y abierto: nada de muros de pago ni de llevar al usuario a otra plataforma salvo para exportar.

## Accessibility & Inclusion

Objetivo explícito: WCAG 2.1 nivel AA (contraste, navegación con teclado, foco visible, etiquetas para lectores de pantalla y movimiento reducido).
