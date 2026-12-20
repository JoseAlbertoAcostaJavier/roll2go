# Autenticación

Rutas: `/sign_in`, `/sign_up`, `/forgot_password`, `/reset_password`, `/verify`, `/verify/confirm` · Componentes: `app/components/auth/*`, `app/components/layout/AuthShell.tsx`.

## 1. Evaluación general

Formularios correctos, bien etiquetados y con validación accesible en acceso y registro. Visualmente son una tarjeta neutra sobre un degradado: funcionan, pero no se parecen a la portada que acaba de convencer al usuario. La recuperación de contraseña se comporta distinto que los otros dos formularios.

## 2. Aspectos positivos

- Etiquetas reales, `autocomplete` correctos (`username`, `current-password`, `new-password`, `email`) y `aria-invalid` + `aria-describedby` enlazando el error (medido en navegador).
- Al enviar vacío, el foco va al primer campo con error y los mensajes son concretos («Escribe tu correo o tu nombre de usuario»).
- «Mantener la sesión iniciada» explica la duración y el riesgo en ordenadores compartidos.
- `?next=` conserva el destino tras iniciar sesión (redirigido desde `/characters`).
- Estado de carga del botón visible ([captura](../screenshots/authentication/r2-1440x900-sign_in-loading.png)).

## 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| AUTH-01 | «Recuperar contraseña» no sigue el patrón de validación: el campo no recibe `aria-invalid` ni `aria-describedby`, el borde no se pone rojo, el foco se queda en el botón y el error usa otro tamaño de texto. | [captura](../screenshots/authentication/r2-1440x900-forgot_password-empty-submit.png) vs [registro](../screenshots/authentication/r2-1440x900-sign_up-empty-submit.png) | El usuario de lector de pantalla no sabe qué campo falla; incoherencia visible. | `ForgotPasswordForm.tsx:57-72` (no usa `AuthField`) | **P1** · Bajo | Migrar a `AuthField` como `LoginForm`/`RegisterForm`. |
| AUTH-02 | Los requisitos de la contraseña no se muestran antes de escribir; en registro solo aparecen tras el error. | [registro vacío](../screenshots/authentication/r2-1440x900-sign_up-empty-submit.png) | Prueba y error; abandono en el registro. | `RegisterForm.tsx` | P2 · Bajo | Lista de requisitos bajo el campo que se marca en vivo (texto + icono, no solo color). |
| AUTH-03 | Pantallas sin identidad: tarjeta gris centrada con mucho vacío lateral a 1440. Ninguna ilustración ni referencia a lo que se va a hacer. | [acceso 1440](../screenshots/authentication/r2-1440x900-sign_in.png) | Salto de calidad percibida entre portada y acceso; menor confianza. | `AuthShell.tsx` | P2 · Medio | Diseño partido en escritorio: ilustración del hero (misma que portada) a la izquierda con un mensaje de valor, formulario a la derecha; en móvil, solo formulario con una franja ilustrada superior. |
| AUTH-04 | El registro pide «Repite la contraseña» además del ojo para mostrarla. | [registro](../screenshots/authentication/r2-1440x900-sign_up.png) | Un campo más en el paso de más abandono. | `RegisterForm.tsx` | P3 · Bajo | Con el botón de mostrar contraseña presente, eliminar la confirmación (patrón recomendado por GOV.UK/NN/g). |
| AUTH-05 | Espacio vertical irregular en el registro: hueco extra bajo el error de «Contraseña» que no existe en el resto de campos. | [registro con errores](../screenshots/authentication/r2-1440x900-sign_up-empty-submit.png) | Detalle de acabado. | `RegisterForm.tsx` (hueco reservado de un indicador) | P3 · Bajo | Reservar el hueco solo cuando haya indicador visible. |

## 4. Mejoras visuales y estéticas

- Fondo: sustituir el degradado rojizo genérico por la ilustración del hero con `mask-image: linear-gradient(to right, #000 40%, transparent)`.
- Título con `headline` (32 px) y una línea de valor («Tus personajes te esperan»).
- Mantener el botón primario a ancho completo (correcto).

## 5. Mejoras de experiencia de usuario

- Enlace «¿Has olvidado tu contraseña?» rellena el correo si ya se escribió en acceso.
- Tras «Enviar enlace», pantalla de confirmación con el correo enmascarado y botón para reenviar con temporizador.
- No se ha probado el flujo de verificación real (requiere correo): **pendiente de revisión**.

## 6. Propuesta de rediseño

Layout 50/50 en ≥1024 px: izquierda ilustración + 3 beneficios en una línea; derecha formulario de 400 px. En móvil, formulario a pantalla completa con logo. Mismo componente `AuthField` en los cuatro formularios.

## 7. Diseño responsive

| Resolución | Observación |
|---|---|
| 1440×900 | Tarjeta de 440 px en un lienzo vacío. |
| 390×844 | Correcto; formulario cómodo y objetivos ≥44 px ([acceso](../screenshots/authentication/r2-390x844-sign_in.png), [registro](../screenshots/authentication/r2-390x844-sign_up.png)). |

Las demás resoluciones no se capturaron: el layout es una tarjeta centrada sin puntos de ruptura relevantes.

## 8. Accesibilidad

- AUTH-01 es el único fallo relevante (WCAG 3.3.1 y 4.1.2 en la práctica).
- Contraste de los mensajes de error (`danger #f56464` sobre `panel`) correcto.

## 9. Valoración (orientativa)

| Criterio | Nota | Justificación |
|---|---|---|
| Calidad visual | 6 | Limpio pero anodino. |
| Jerarquía visual | 8 | Una acción clara por pantalla. |
| Coherencia | 6,5 | Recuperación distinta del resto. |
| Usabilidad | 7,5 | Errores claros, requisitos ocultos. |
| Accesibilidad | 7,5 | Excelente salvo AUTH-01. |
| Responsive | 8,5 | Sin problemas. |
| Identidad visual | 5 | No transmite rol de mesa. |
| Acabado profesional | 7 | Pequeños desajustes. |

## 10. Checklist

- [x] P1 AUTH-01 Unificar validación en recuperación (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P2 AUTH-02 Requisitos de contraseña visibles (Bajo) — falso positivo: la pista ya se mostraba antes de escribir
- [x] P2 AUTH-03 Layout ilustrado (Medio) — hecho (Fase 2, 30-11-2026)
- [x] P3 AUTH-04, AUTH-05 (Bajo) — hecho (06-12-2026)
