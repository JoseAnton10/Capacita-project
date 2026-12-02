# Capacita — Análisis del proyecto y propuesta de nuevas funcionalidades

Fecha: 18 de noviembre de 2026 · Contexto: Ingeniería de Software I, UNSAAC 2026-II

> **Cómo leer este documento.** Es un análisis de producto, no una decisión del equipo. Todo lo que aparece como
> "propuesta" está **pendiente de validación** y no tiene código de historia asignado (el informe pide no mezclar los
> conjuntos de 12, 17 CAP y 33 HU; el Product Owner decide dónde encajan). Las estimaciones de esfuerzo son mías y
> orientativas: **S** ≈ 1 día, **M** ≈ 2–4 días, **L** ≈ más de una semana de trabajo.

---

> **Avance (18 de noviembre de 2026).** El **paquete 2 "Descubrimiento rápido"** (A3, B2, B3) ya está implementado:
> filtro por fecha y ciudad, orden, paginación, agregar al calendario, compartir y "Guardados". Las demás propuestas
> siguen pendientes.
>
> **Avance (18 de noviembre de 2026, segundo).** El **paquete 5 "Confianza"** (D1 y C3) también está implementado:
> perfil público del capacitador o institución y ficha enriquecida del curso (sin foto para los docentes invitados).

## 1. Resumen ejecutivo

1. **Los 25 requisitos funcionales del informe (RF-01 a RF-25) están cubiertos.** Con una salvedad: RF-25
   (administración) se implementó como supervisión de solo lectura, porque el informe deja el alcance "por confirmar".
2. **Capacita ya supera a Eventbrite en lo que importa para una capacitación**: asistencia por sesión, certificado con QR
   y verificación pública, y valoraciones del curso. Eventbrite es una plataforma de venta de entradas a eventos; en lo
   que revisé no vi nada equivalente.
3. **Donde Eventbrite aventaja claramente** es en lo que rodea a la inscripción: avisos por correo, agregar al
   calendario y compartir, descubrimiento (fecha, orden, ciudad), copiar un evento, reembolsos configurables,
   lista de espera, check-in con QR, perfil público del organizador y cupones.
4. **Hay una deuda que conviene saldar antes de añadir cosas**: las reservas pendientes de pago no caducan (retienen el
   cupo para siempre), no hay límite de intentos de login, el catálogo no pagina y no existe ningún aviso al usuario.
5. **Recomendación de orden** (detalle en la sección 6): primero cerrar la deuda de integridad y seguridad; luego un
   paquete "alrededor de la inscripción" (correos, calendario, compartir, filtros); después funciones del docente
   (duplicar, horarios repetidos, exportar inscritos, reembolsos); y dejar para decidir con el equipo lo que cambia el
   alcance (pago real, modalidad en línea, cupones, equipos de organización).

---

## 2. Estado actual de Capacita

### 2.1 Cobertura del informe

| RF | Requisito | Estado | Dónde |
|---|---|---|---|
| 01–03 | Registro, inicio y cierre de sesión | Hecho | Acceso |
| 04 | Administrar perfil | Hecho | Mi perfil (nombre y apellidos; correo y rol fijos) |
| 05–07 | Catálogo, búsqueda, filtros | Hecho, **con huecos** (ver 2.3) | Catálogo |
| 08–10 | Detalle, ubicación y horarios, cupos | Hecho | Detalle con mapa |
| 11–12 | Solicitar inscripción y validar cupos | Hecho (transaccional, `FOR UPDATE`) | Inscripción |
| 13 | Registrar pagos | Hecho, **simulado** | Pago simulado `SIM-…` |
| 14 | Cancelaciones | Hecho, regla única | Mis inscripciones |
| 15–17 | Certificados: consultar, descargar, verificar | Hecho | PDF con QR y `/verificar` |
| 18 | Valorar | Hecho | Valoraciones 1–5 |
| 19–21 | Publicar, editar, ocultar, horarios, precios, cupos | Hecho | Mis capacitaciones |
| 22–24 | Inscritos, asistencia, métricas | Hecho | Seguimiento |
| 25 | Supervisión administrativa | **Parcial a propósito**: solo lectura + CSV | Administración |

Extras ya incluidos que el informe no exigía: portadas de curso, recuperación de contraseña (HU-04, propuesta) y
reportes CSV.

### 2.2 Flujo actual de creación de un curso (la contraparte directa de Eventbrite)

Un solo formulario largo con: nombre, descripción, temario, imagen de portada (JPG/PNG, 2 MB), categoría, tema, nivel,
capacidad máxima, precio, **lista de fechas y horarios (una por una)**, dirección y punto en el mapa. Se guarda como
borrador y se publica, oculta o republica después.

Lo que **no** tiene: copiar un curso anterior, generar horarios repetidos, resumen corto para tarjeta, agenda/temario
estructurado por sesión, instructores invitados, preguntas frecuentes, política de reembolso propia, vista previa
"como la verá el estudiante", ni ayuda de calidad (lista de verificación antes de publicar).

### 2.3 Brechas y deuda técnica detectadas (verificadas en el código)

| # | Hallazgo | Riesgo | Relación con el informe |
|---|---|---|---|
| D1 | **Las inscripciones pendientes de pago no caducan** y retienen el cupo indefinidamente | Un usuario puede bloquear cupos sin pagar; rompe el RNF de **integridad** | RF-12 |
| D2 | **No hay límite de intentos** en login ni en recuperación | Fuerza bruta; abuso del formulario de recuperación | RNF Seguridad |
| D3 | Al cambiar o restablecer la contraseña, **las sesiones abiertas siguen válidas** hasta 7 días | Una cuenta comprometida sigue accesible | RNF Seguridad |
| D4 | **No hay `helmet`** (cabeceras de seguridad) ni política de CORS más allá de un origen | Endurecimiento básico pendiente | RNF Seguridad |
| D5 | El **token se guarda en `localStorage`** | Un fallo XSS lo expone; alternativa: cookie `HttpOnly` | RNF Seguridad |
| D6 | **El catálogo no pagina**: devuelve todos los cursos publicados | Se vuelve lento con cientos de cursos | RNF Rendimiento y Escalabilidad |
| D7 | La API soporta filtrar por fecha (`desde`) pero **la pantalla no lo ofrece**; tampoco hay orden (próximos, precio, mejor valorados) | Descubrimiento pobre | RF-06/07 |
| D8 | **No existe ningún aviso al usuario** (correo ni dentro de la app) | El participante no se entera de cambios, cancelaciones ni certificados | Informe 12.1 ("Notificaciones" pendiente) |
| D9 | Solo hay pruebas de la API (138 comprobaciones); **ninguna del frontend** y **sin CI** | Regresiones visuales y de flujo sin detectar | Mantenibilidad |
| D10 | Las portadas subidas se guardan en disco local | Se pierden al desplegar sin volumen persistente | Despliegue por definir |
| D11 | **Accesibilidad no auditada** (contraste, teclado, lector de pantalla) | Incumple el RNF "Accesibilidad" sin evidencia | RNF Accesibilidad |
| D12 | Los RNF del informe **no tienen métricas verificables** | No se puede declarar cumplido ninguno | Informe sección 11 |

Decisiones y supuestos que siguen sin validar con el equipo: el 80 % de asistencia para certificar, que sea el
docente quien registra asistencia, la regla de valoración, el stack completo y el diseño de recuperación de contraseña.

---

## 3. Cómo funciona Eventbrite (Perú)

**Alcance y límites de lo que vi.** Revisé directamente: la página de inicio y de precios de eventbrite.com.pe, una
ficha pública de evento, un listado por ciudad, la página de funciones para organizadores y el artículo de ayuda de
eventos recurrentes. Otros datos (copiar evento, reembolsos, lista de espera, check-in) salen de resúmenes de búsqueda
sobre su centro de ayuda. **No creé cuenta ni usé su asistente de creación**: pide registrarse, y no lo hice. Por eso no
vi sus pantallas internas del editor, solo lo que documentan públicamente.

### 3.1 Cómo se crea un evento (según su documentación)

1. **Imágenes y video** (portada; en EE. UU. también video).
2. **Resumen del evento**: título y *resumen corto de hasta 140 caracteres*.
3. **Fecha, hora y lugar**: único o recurrente; presencial (sede), en línea o "por anunciar".
4. **Descripción** con bloques: texto, imágenes (JPG/PNG) y video incrustado de YouTube/Vimeo.
5. **Secciones extra**: *agenda* (título + hora de inicio y fin), *lineup/invitados* (foto, nombre, cargo, descripción),
   datos de utilidad (restricciones de edad, estacionamiento) y *preguntas frecuentes*.
6. **Entradas**: uno o varios tipos (gratis, de pago, donación); nombre, precio y cantidad; se pueden **copiar de otro
   evento**.
7. **Publicación**: revisar, elegir organizador, **público o privado** (privado = solo con enlace o contraseña),
   **política de reembolso**, categoría/subcategoría y hasta 10 etiquetas, colección; luego *Publicar*.
8. **Después**: formulario de pedido, correo de confirmación personalizado, datos de cobro y promoción.

### 3.2 ¿Qué "plantillas" tiene?

**No encontré un sistema de plantillas de evento.** Lo que ofrece en su lugar:

| Mecanismo | Qué hace | Límites que documenta |
|---|---|---|
| **Copiar evento** | Crea un evento nuevo con los mismos datos; se cambia título, resumen, fecha | No copia lista de espera, enlaces de seguimiento, correos a asistentes ni la página en línea; los asistentes tampoco |
| **Copiar tickets de otro evento** | Reutiliza tipos de entrada | — |
| **Evento recurrente** | Misma actividad repetida (clases, tours); el asistente elige fecha y luego entrada | Máx. 365 fechas; cada fecha tiene su propio inventario; no se debe crear un tipo de entrada por fecha (riesgo de sobreventa); no disponible con asientos numerados |
| **Un evento con varias fechas** | Un solo precio por asistir a todas las fechas | — |
| **Evento con entrada por franjas** | Reservar horario y escanear entradas en la puerta | — |
| **Redacción con IA** | Texto asistido para el evento y las campañas | Figura en su lista de funciones; no verifiqué si es de pago |

*Lectura para Capacita:* lo que Eventbrite llama "recurrente" es justo lo que hace falta aquí, y **copiar un curso
anterior** es lo más usado en la práctica. Una "plantilla" de curso puede ser más útil que la suya (ver propuesta P6).

### 3.3 Qué ve el asistente en la ficha pública

Portada grande; título; **organizador con reputación** (seguidores, número de eventos, años organizando, asistentes
totales) y botón *Seguir*; fecha y horario; lugar con *cómo llegar* (auto, transporte público, bicicleta, a pie);
**aspectos destacados** (duración, "en persona"); **política de reembolso visible**; resumen; botones *compartir* y
*favorito*; *Informar de este evento*; y una **barra fija inferior con "A partir de…" y el botón principal**.

### 3.4 Funciones para el organizador

| Área | Funciones (según su página de características) |
|---|---|
| **Entradas** | Gratis, de pago y donación; *early bird*; descuento por grupo; **códigos promocionales**; complementos (merchandising, extras); entradas personalizadas en PDF |
| **Registro** | **Formulario de pedido** personalizable (datos del comprador o de cada asistente + preguntas propias, p. ej. alergias o talla); correo de confirmación personalizado |
| **Operación** | **App de check-in con QR** (funciona sin conexión), búsqueda por nombre o correo, lista de asistentes en PDF, informe de check-ins en CSV/Excel; **lista de espera** con liberación manual; transferencias; reembolsos desde la app |
| **Política** | Reembolso: permitir (por defecto 7 días antes; configurable) o no permitir; **reembolsos automáticos** solo con su procesador de pago; si el evento se cancela el reembolso es obligatorio |
| **Reportes** | Ventas, tráfico de marketing, informes programados por correo, píxeles y enlaces de seguimiento |
| **Promoción** | Correo masivo, anuncios, colecciones de eventos, integraciones con redes y Zoom |
| **Equipo** | Acceso y permisos por rol (plan Professional) |

### 3.5 Modelo de negocio (útil para la sección "Lean Canvas" del informe)

Es **gratis para eventos gratuitos** y cobra por entrada de pago. En la página de precios de Perú figuran
Essentials ≈ 2 % + US$ 0,79 y Professional ≈ 3,7 % + US$ 1,79 por entrada, con la opción de trasladar la comisión al
comprador. En la ficha vi precios en dólares. **No pude confirmar** qué medios de pago acepta para organizadores
peruanos (Yape, Plin, soles); conviene verificarlo antes de usarlo como argumento.

---

## 4. Comparación funcional: Eventbrite vs Capacita

| Función | Eventbrite | Capacita hoy | Brecha |
|---|---|---|---|
| Asistencia por sesión | Check-in global del evento | **Sí, por sesión, con porcentaje** | Ventaja Capacita |
| Certificado verificable | No visto | **Sí (PDF + QR + `/verificar`)** | Ventaja Capacita |
| Valoraciones del curso | No visto | **Sí (1–5, comentario)** | Ventaja Capacita |
| Nivel, tema y temario | Categorías y etiquetas | Sí | Equivalente |
| Varias fechas por curso | Sí (recurrente / multifecha) | Sí, se agregan **una por una** | Falta generador de repeticiones |
| Copiar curso / evento | **Sí** | No | **Brecha** |
| Resumen corto, agenda, invitados, preguntas frecuentes | **Sí** | Solo descripción y temario | **Brecha** |
| Correo de confirmación y avisos | **Sí** | **No existe ningún aviso** | **Brecha alta** |
| Agregar al calendario / compartir / favorito | **Sí** | No | **Brecha** |
| Filtros por fecha, ciudad, orden | **Sí** | Sin fecha ni orden en pantalla | **Brecha** |
| Perfil público del organizador | **Sí, con reputación** | Solo el nombre | **Brecha** |
| Reembolso configurable | **Sí** | Regla única: cancela hasta el inicio | Brecha |
| Lista de espera | **Sí** | No (y el cupo pendiente no caduca) | Brecha |
| Check-in con QR | **Sí** | Asistencia manual | Brecha |
| Formulario de inscripción con preguntas | **Sí** | No | Brecha |
| Cupones, early bird, entrada de grupo | **Sí** | Un solo precio | Brecha (afecta alcance) |
| Público / privado, enlace con contraseña | **Sí** | Publicada / oculta / borrador | Brecha menor |
| Exportar asistentes | **Sí** (PDF, CSV) | Solo el admin exporta CSV | Brecha para el docente |
| Pago real | **Sí** | Simulado (decisión del informe) | Decisión del equipo |
| Evento en línea / híbrido | **Sí** | No (el informe fija presencial) | Fuera de concepto |
| Equipo con permisos | **Sí** (plan de pago) | Un docente por curso | Brecha futura |
| Anuncios y marketing | **Sí** | No | Fuera de alcance |

---

## 5. Propuestas de funcionalidad

Cada propuesta indica **necesidad**, **efecto sobre el alcance** y **riesgo**, como pide el informe (sección 19).
Las etiquetas "Dentro de" señalan si extiende un RF existente o si amplía el alcance.

### Bloque A — Cerrar la deuda (antes de añadir cosas)

**A1. Caducidad de reservas pendientes** · M · *Dentro de RF-12*
- *Necesidad:* hoy una reserva sin pagar bloquea el cupo para siempre.
- *Propuesta:* una reserva pendiente vence a los N minutos (p. ej. 30) y libera el cupo; la pantalla muestra una
  cuenta regresiva. Se resuelve al consultar (sin tareas programadas) o con un proceso periódico.
- *Alcance:* ninguno nuevo; protege el RNF de integridad. *Riesgo:* bajo.

**A2. Endurecimiento de seguridad** · M · *Dentro de los RNF de seguridad*
- Límite de intentos en login y recuperación; invalidar sesiones al cambiar la contraseña; `helmet`; evaluar cookie
  `HttpOnly` en lugar de `localStorage`.
- *Riesgo:* el cambio de cookie afecta el flujo de sesión; hacerlo con pruebas.

**A3. Paginación del catálogo y filtros completos** · S–M · *Dentro de RF-06/07*
- Paginación o "cargar más"; filtro por **fecha** (la API ya lo soporta), **orden** (próximos, precio, mejor
  valorados) y **zona/ciudad** (hoy solo hay dirección libre).
- *Alcance:* ninguno. Es la mejora de descubrimiento más barata.

**A4. Pruebas del frontend y CI** · M · *Mantenibilidad*
- Pruebas de los flujos críticos (registro, inscripción, certificado) y ejecución automática de lint, pruebas y build.

### Bloque B — Alrededor de la inscripción (mayor valor para el participante)

**B1. Avisos por correo** · M · *Informe 12.1 "Notificaciones" (pendiente)*
- Confirmación de inscripción, recordatorio 24 h antes, cancelación o cambio de horario, "ya puedes obtener tu
  certificado".
- *Decisión pendiente del equipo:* proveedor de correo. Se puede construir con **bandeja de salida simulada** (igual que
  la recuperación de contraseña) y conectar el proveedor después. *Riesgo:* medio (entregabilidad, plantillas).

**B2. Agregar al calendario y compartir** · S
- Botón "Agregar al calendario" (archivo `.ics` con todas las sesiones), copiar enlace y compartir por WhatsApp
  (canal dominante en el informe: "WhatsApp con participantes").
- *Alcance:* ninguno. Costo muy bajo para mucho valor.

**B3. Favoritos / guardar para después** · S · *Amplía RF-05*
- El visitante o participante guarda cursos; sección "Guardados". Requiere inicio de sesión.

**B4. Lista de espera** · M · *Extiende RF-12*
- Con cupos agotados, el participante se anota y se le avisa (B1) cuando se libera uno; plazo para confirmar.
- *Dependencias:* A1 (reservas que caducan) y B1 (avisos). Sin ellas la lista de espera no funciona bien.

**B5. Política de reembolso por curso** · M · *Extiende RF-14*
- El docente elige: reembolso hasta X días antes, o sin reembolso (salvo cancelación del curso). Se muestra en la
  ficha, como hace Eventbrite. Hoy la regla es única y fija.
- *Alcance:* modifica el modelo de pago simulado; sigue siendo simulación.

**B6. Preguntas personalizadas en la inscripción** · M · *Amplía RF-11*
- Campos opcionales por curso (documento de identidad para el certificado, institución, restricciones). Útil para el
  caso UNSAAC (código de estudiante, escuela profesional).
- *Riesgo:* datos personales; definir qué se guarda y por cuánto tiempo.

### Bloque C — Herramientas del docente

**C1. Duplicar capacitación** · S · *Extiende RF-19*
- Copia datos, portada y precio; el docente solo cambia las fechas. Es el equivalente de "copiar evento" y la forma
  natural de abrir nuevas ediciones de un mismo curso.

**C2. Generador de horarios repetidos (la "plantilla" propia de Capacita)** · S–M · *Extiende RF-21*
- "Repetir cada semana, N veces, los lunes y miércoles de 18:00 a 21:00" crea las sesiones de una vez. Hoy se agregan
  una por una.
- **Plantillas por tipo**: *taller de una sesión*, *curso semanal*, *intensivo de fin de semana*, que precargan
  duración, estructura de sesiones y texto guía.

**C3. Ficha enriquecida del curso** · M · *Amplía RF-08*
- Resumen corto para la tarjeta, **agenda por sesión** (temas de cada día), **docentes invitados** (foto, cargo),
  **preguntas frecuentes**, requisitos previos y "qué incluye".

**C4. Vista previa y lista de verificación antes de publicar** · S
- "Así lo verá el estudiante" y un chequeo (portada, horarios, ubicación, precio, descripción).

**C5. Exportar inscritos y lista de asistencia imprimible** · S · *Extiende RF-22*
- CSV y PDF para el docente. El informe cita explícitamente "hojas de cálculo" como dolor actual; esto lo resuelve
  sin obligar a salir de la plataforma.

**C6. Registro de asistencia por QR** · M · *Extiende RF-23*
- Cada inscrito tiene un QR; el docente lo escanea con el móvil al ingresar (como la app de check-in de Eventbrite).
  Mantiene el registro manual como respaldo.
- *Riesgo:* cámara y permisos del navegador; probar en móviles reales.

### Bloque D — Confianza y reputación

**D1. Perfil público del organizador** · M · *Amplía RF-04 y RF-05*
- Página con foto o logo, descripción, cursos publicados, **cursos dictados, alumnos formados y valoración
  promedio**. Es la prueba social que Eventbrite pone en cada ficha ("326 eventos · 19.1k asistentes").
- Permite distinguir **persona vs. institución**, tal como el informe habla de "capacitadores, empresas e
  instituciones".

**D2. Moderación y reportes** · M · *Resuelve parte de "alcance administrativo pendiente"*
- Botón "Reportar esta capacitación" y, en el panel de administración, suspender cuentas y ocultar cursos indebidos.
- *Requiere decisión del equipo*: hoy el administrador es solo lectura a propósito.

### Bloque E — Decisiones que cambian el alcance (no avanzar sin acuerdo)

| Propuesta | Por qué requiere decisión |
|---|---|
| **Pago real** | El informe dice que la pasarela está "por definir" y que no debe afirmarse que existe. Opciones locales a evaluar: Culqi, Niubiz, Izipay, Mercado Pago (las comisiones que vi varían entre fuentes; verificar con cada proveedor). Propongo aislar el pago tras una interfaz para cambiar de simulado a real sin reescribir. |
| **Cupones, early bird y entrada de grupo** | Cambian el modelo de precio (un solo precio hoy). Sentido si hay pago real. |
| **Curso en línea o híbrido** | El informe fija "principalmente presencial" y pide no tratarlo como LMS. Si se hace, que sea un campo opcional con enlace, no un reproductor de clases. |
| **Equipos de organización** (varios docentes por institución) | Cambia el modelo de usuarios; relevante para "empresas e instituciones". |
| **Marketing y anuncios** | Fuera del propósito académico. |

---

## 6. Orden recomendado

Criterio: primero lo que protege la integridad, luego lo que más valor da por esfuerzo, y al final lo que depende de
decisiones.

| Orden | Paquete | Contenido | Esfuerzo total | Por qué ahí |
|---|---|---|---|---|
| 1 | **Integridad y seguridad** | A1, A2 | ≈ 1 semana | Sin A1 el sistema permite bloquear cupos; sin A2 no es presentable fuera de pruebas |
| 2 | **Descubrimiento rápido** | A3, B2, B3 | ≈ 3–4 días | Barato y visible: filtros, orden, calendario, compartir, guardados |
| 3 | **Avisos** | B1 | ≈ 3 días | Habilita B4 y mejora todo el recorrido; empezar simulado |
| 4 | **Herramientas del docente** | C1, C2, C5, C4 | ≈ 1 semana | Reduce el trabajo manual que el informe señala como problema |
| 5 | **Confianza** | D1, C3 | ≈ 1 semana | Diferencia a Capacita en reputación del capacitador |
| 6 | **Operación avanzada** | B4, B5, B6, C6 | ≈ 1,5 semanas | Dependen de A1 y B1 |
| — | **Decisiones del equipo** | Bloque E, D2, A4 | — | Requieren acuerdo; A4 puede ir en paralelo |

El periodo del proyecto termina el 11 de enero de 2027. Con ritmo realista, los paquetes 1 a 3 caben con holgura; 4 y 5
son viables; el 6 es opcional. **Si hay que elegir solo cinco funciones**, mi selección es: **A1, A2, B1, B2 y C1**.

---

## 7. Preguntas abiertas para el equipo

1. ¿El administrador puede **suspender usuarios y ocultar cursos**, o solo supervisa?
2. ¿Qué **proveedor de correo** se usará (o se queda simulado para la entrega)?
3. ¿Habrá **pago real** dentro del periodo, y con qué proveedor?
4. ¿El **80 % de asistencia** para el certificado es la regla correcta? ¿Quién registra la asistencia?
5. ¿El organizador puede ser **institución** con varios docentes?
6. ¿Se aceptan cursos **híbridos**, o el producto se mantiene estrictamente presencial?
7. ¿Qué **métricas** se fijan para los RNF (p. ej. catálogo responde en menos de X segundos con N cursos)?

---

## 8. Fuentes

Leídas directamente en el navegador:
- [Eventbrite Perú — inicio](https://www.eventbrite.com.pe/)
- [Eventbrite Perú — precios para organizadores](https://www.eventbrite.com.pe/organizer/pricing/)
- [Eventbrite — todas las funciones para organizadores](https://www.eventbrite.com/organizer/features/all-features/)
- [Ayuda: configurar un evento recurrente](https://support.eventbrite.com/hc/en-us/articles/34862298844306-Set-up-a-recurring-event)
- [Ficha pública de un evento en Lima](https://www.eventbrite.com.pe/e/registro-conferencia-la-sal-2027-2002826896161)
- [Eventos de negocios en Lima](https://www.eventbrite.com.pe/b/peru--lima/business/)

Consultadas a través de resúmenes de búsqueda (conviene confirmar el detalle en la página):
- [Copiar un evento](https://www.eventbrite.com/help/en-us/articles/764450/how-to-copy-an-event-page/)
- [Política de reembolso](https://www.eventbrite.com/help/en-us/articles/130304/how-to-set-a-refund-policy/)
- [App de check-in](https://www.eventbrite.com/features/check-in-app/)
- [Lista de verificación para configurar un evento](https://www.eventbrite.com/l/event-setup-checklist)
- [Imprimir lista de check-in](https://www.eventbrite.com/help/en-us/articles/594538/how-to-print-a-check-in-list/)
