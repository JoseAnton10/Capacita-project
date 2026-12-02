# Capacita

Plataforma web de gestión de capacitaciones (principalmente presenciales).
Proyecto de Ingeniería de Software I — UNSAAC 2026-II. Contexto completo en `contexto/Informe_Maestro_CAPACITA.pdf`.

## Stack (propuesta pendiente de confirmar con el equipo)

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + Vite, React Router, Leaflet (mapas con OpenStreetMap) |
| Backend | Node.js + Express 5, JWT, bcryptjs, zod |
| Base de datos | PostgreSQL + Prisma 6 |

## Estructura

```
backend/    API REST (src/), esquema y migraciones (prisma/), scripts (scripts/)
frontend/   Aplicación React (src/pages, src/components, src/lib)
docs/estilo Prototipos HTML/CSS que definen el estilo visual (referencia, no se ejecuta)
contexto/   Informe maestro del proyecto
```

## Ejecutar en desarrollo

Requisito: Node.js 22 o superior. No hace falta instalar PostgreSQL: el proyecto trae uno local solo para desarrollo.

1. **Instalar dependencias** (una vez):
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
2. **Variables de entorno** (una vez): copia `backend/.env.example` a `backend/.env` y cambia `JWT_SECRET` por un valor aleatorio largo.
3. **Cada vez**, en tres terminales:
   ```bash
   cd backend && npm run db:dev      # base de datos local (puerto 5433)
   cd backend && npm run dev         # API en http://localhost:3000
   cd frontend && npm run dev        # sitio en http://localhost:5173
   ```
4. **Primera vez**, con la base encendida: `cd backend && npx prisma migrate dev && npm run db:seed`.
   El seed es repetible: vuelve a dejar los datos demo en su estado inicial.

### Cuentas demo (ficticias, clave `Demo12345!`)

| Rol (en pantalla) | Correo |
|---|---|
| Estudiante | `participante@demo.capacita`, `participante2@demo.capacita` |
| Docente | `capacitador@demo.capacita` (y otros tres docentes) |
| Administrador | `admin@demo.capacita` |

### Pruebas de la API

Con base de datos y API encendidas: `cd backend && npm run probar` (259 comprobaciones; crea datos temporales y los borra).

En producción se usa un PostgreSQL administrado (Neon, Supabase…) a través de `DATABASE_URL`.

## Estado de implementación

| Bloque | Funcionalidad | Estado |
|---|---|---|
| Acceso | Registro (HU-01), inicio de sesión (HU-02), registro exitoso, cierre de sesión | Hecho |
| 1. Gestión | El docente crea, edita, publica, oculta y republica capacitaciones, con horarios, capacidad, precio y ubicación en mapa | Hecho |
| 2. Exploración | Catálogo (HU-07) con búsqueda, categoría, tema, nivel, precio, ciudad y fecha; orden (próximas, recientes, precio, mejor valoradas) y paginación; detalle con fechas, mapa, cupos y duración | Hecho |
| 2b. Descubrimiento | Guardar capacitaciones ("Guardados"), agregar al calendario (`.ics`) y compartir por enlace o WhatsApp | Hecho |
| 2c. Confianza | Perfil público del capacitador o institución (foto, presentación, reputación y cursos) y ficha enriquecida del curso (resumen, qué incluye, requisitos, agenda por sesión, docentes invitados, preguntas frecuentes) | Hecho |
| 3. Inscripción | Reserva de cupo con validación transaccional, pago simulado, cancelación y reembolso simulado, "Mis inscripciones" | Hecho |
| 4. Seguimiento | Lista de inscritos con estado y pago, asistencia por sesión (registro y corrección), métricas del docente; el estudiante ve su asistencia | Hecho |
| 5. Certificación | Certificado en PDF con QR y código, verificación pública (`/verificar`), valoraciones de 1 a 5 con comentario, promedio en catálogo y detalle | Hecho |
| 6. Administración | Panel de supervisión (solo lectura): resumen general, usuarios, capacitaciones (incluye borradores), operaciones, y reportes CSV con los mismos filtros | Hecho |
| 7. Perfil | "Mi perfil" (editar nombre y apellidos, cambiar contraseña) y recuperación de contraseña por enlace de un solo uso (HU-04, propuesta) | Hecho |

## Decisiones y notas

- **Nombres de roles:** el diseño usa Estudiante / Docente / Administrador; el informe y la base de datos, Participante / Capacitador / Administrador. En pantalla se ve lo del diseño.
- **Administrador:** no se ofrece en el registro (nadie debe autoasignarse ese rol); las cuentas de administrador se crean aparte.
- **Login con rol:** el diseño pide elegir el rol al ingresar; debe coincidir con el de la cuenta.
- **Cupos:** una inscripción pendiente de pago retiene el cupo. Aún no caduca automáticamente.
- **Asistencia (supuestos por validar con el equipo):** la registra el docente, sesión por sesión, solo para inscripciones confirmadas y solo cuando la sesión ya inició. "Sin registrar" y "ausente" son estados distintos. El porcentaje se calcula sobre las sesiones ya realizadas.
- **Certificado (supuesto por validar):** se obtiene con inscripción confirmada, capacitación terminada (todas las sesiones finalizaron) y al menos **80 %** de asistencia sobre el total de sesiones (el umbral está en `backend/src/lib/progreso.js`). Lo solicita el propio estudiante y es idempotente. El PDF y la verificación son públicos por código (no adivinable); la verificación muestra nombre, curso y fechas, nunca el correo.
- **Valoración (supuesto por validar):** una por inscripción, editable, solo cuando la capacitación terminó; no exige un mínimo de asistencia. En páginas públicas el autor se muestra abreviado ("Luis C."); el docente ve el nombre completo.
- **Portadas:** el docente sube una imagen PNG o JPG (máx. 2 MB) al crear o editar una capacitación; si no hay, se muestra el color e ícono de su categoría. Los archivos se guardan en `backend/uploads/portadas` (no va al repositorio; en producción `UPLOADS_DIR` debe apuntar a un volumen persistente o cambiarse por almacenamiento externo). Los 8 cursos demo traen ilustraciones propias en `backend/prisma/portadas-demo/`, que el seed asigna solo.
- **Catálogo (orden y páginas):** por defecto "Próximas primero": las que aún no empiezan, de la más cercana a la más lejana, y al final las que ya empezaron o terminaron. Se muestran 12 por página (máximo 48 por petición) con "Cargar más". El filtro de fecha busca capacitaciones con **alguna sesión** dentro del rango. La ciudad es un campo opcional que completa el docente al crear o editar; en las capacitaciones que ya existían se dedujo del último tramo de la dirección ("..., Cusco").
- **Guardados:** solo los estudiantes guardan capacitaciones; un visitante es llevado a iniciar sesión. Si un curso se oculta o vuelve a borrador deja de verse en "Guardados" y reaparece si se republica.
- **Calendario:** el archivo `.ics` incluye solo las sesiones que aún no terminaron, con las horas en UTC (cada calendario las muestra en la zona del usuario). Es público, igual que el detalle.
- **Compartir:** el enlace es el del detalle (`/capacitaciones/<id>`). Como el sitio es una aplicación de una sola página, WhatsApp u otras redes no mostrarán imagen ni título de vista previa hasta que se agregue renderizado en servidor o etiquetas Open Graph.
- **Datos demo:** dos cursos demo están en otras ciudades (Ciberseguridad en Lima, Diseño UX/UI en Arequipa, con dirección ficticia) para poder probar el filtro de ciudad; Ana ya tiene dos capacitaciones guardadas.
- **Perfil público del capacitador:** página `/organizadores/<id>`, abierta a visitantes. Muestra nombre, foto o logo, presentación, tipo (docente o institución), sus capacitaciones **publicadas** y su reputación. Nunca expone el correo. El capacitador lo edita en "Mi perfil". Una institución se muestra con el nombre de su organización en catálogo, detalle, inscripciones y certificados; una persona, con su nombre.
- **Métricas del perfil (definiciones):** "Ya dictadas" = capacitaciones publicadas cuyas sesiones ya terminaron; "Estudiantes inscritos" = personas distintas con inscripción confirmada en sus cursos publicados (no significa que hayan completado el curso); la valoración es el promedio de todas las valoraciones de sus cursos publicados. Las reseñas muestran al autor abreviado ("Luis C.").
- **Fotos de perfil:** se guardan en `backend/uploads/perfiles` (JPG o PNG, máx. 2 MB), igual que las portadas, y heredan su límite: en producción hay que usar un volumen persistente (`UPLOADS_DIR`) o almacenamiento externo.
- **Ficha del curso (todo opcional):** resumen de hasta 140 caracteres (se ve en la tarjeta y es buscable), "qué incluye" y requisitos (uno por línea), tema de cada sesión, hasta 6 docentes invitados (nombre, cargo y presentación) y hasta 10 preguntas frecuentes. **Los docentes invitados no tienen foto**: se muestran con sus iniciales. Al editar un curso, el formulario siempre envía la ficha completa; lo que se deje vacío se borra.
- **Datos demo del perfil y la ficha:** los perfiles de los capacitadores (incluido el "Centro Andino de Ciberseguridad", institución ficticia), sus presentaciones y las fichas de los 8 cursos son texto de demostración inventado; las imágenes están en `backend/prisma/perfiles-demo/` y el seed las asigna solo.
- **Datos demo:** "Redacción Profesional" es un curso terminado: Ana (3 de 3) puede obtener el certificado y valorar; Luis (1 de 3) no llega al 80 % y ya dejó una valoración.
- **PDF:** lleva la nota "Proyecto académico — UNSAAC 2026-II" para no confundirlo con un documento real. El QR apunta a `FRONTEND_URL/verificar/<código>`; en producción hay que configurar esa variable.
- **Administración (alcance acotado a propósito):** el informe dice que el alcance de la gestión administrativa de usuarios "requiere confirmación", así que el panel es **solo de supervisión y reportes** (RF-25): no suspende, edita ni elimina usuarios ni capacitaciones. Si el equipo decide que sí, se añade (por ejemplo, suspender cuentas u ocultar una capacitación indebida).
- **Reportes CSV:** usuarios, capacitaciones y operaciones; incluyen BOM (Excel respeta las tildes), neutralizan fórmulas en celdas escritas por usuarios y nunca incluyen contraseñas. Los importes se rotulan como simulados.
- **Edición de horarios:** al editar una capacitación se conservan los horarios existentes (y su asistencia); no se puede quitar un horario que ya tiene asistencia registrada.
- **Cancelación:** una vez que la capacitación inicia, el estudiante ya no puede cancelar (la API lo rechaza y la pantalla oculta el botón).
- **Dato demo:** "Excel Aplicado a Reportes" es un curso ya iniciado, con asistencia de la primera sesión registrada y la segunda pendiente, para probar el seguimiento.
- **Pagos simulados:** no hay pasarela real (decisión del informe). El comprobante `SIM-…` es ficticio.
- **Diseño:** las cifras del panel de marca (capacitaciones y cupos) salen de la base de datos real, no son las del prototipo. El texto del tercer beneficio ("Tu perfil y tus datos siempre actualizados") es el del prototipo original y ya es cierto.
- **Recuperación de contraseña (propuesta, HU-04 sigue "pendiente en análisis UML"):** el usuario pide un enlace con su correo; el enlace vence en 30 minutos, es de un solo uso, un enlace nuevo invalida el anterior y en la base solo se guarda su hash. La respuesta es la misma exista o no el correo. **No hay correo real:** con `CORREO_SIMULADO=true` (valor por defecto fuera de producción) el "correo" se muestra en la pantalla y en la consola del servidor; en producción hay que conectar un proveedor de correo (por definir) y desactivar esa variable.
- **Perfil:** se editan nombre y apellidos; el correo (identifica la cuenta) y el rol no se pueden cambiar.
- **Limitaciones conocidas de seguridad:** al cambiar o restablecer la contraseña, las sesiones ya abiertas siguen válidas hasta que vence su token (7 días); y no hay límite de intentos en el inicio de sesión ni en la recuperación. Conviene resolverlo antes de un uso real.
- **Ubicación:** el docente marca el punto en el mapa con un clic; no hay geocodificación automática de direcciones.
