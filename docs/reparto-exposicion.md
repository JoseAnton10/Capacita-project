# Reparto de la exposición de Capacita

Presentación: `Capacita-presentacion.pdf` (12 diapositivas). Reparto **propuesto**: 3 diapositivas por integrante,
unos 3 minutos cada quien (12 minutos en total). Los bloques se pueden intercambiar; no es una asignación formal de
roles del proyecto, solo de la exposición.

| Integrante | Tema | Diapositivas |
|---|---|---|
| Dayana Angela Castilla Vargas | 1. Qué es Capacita y para quién | 1 Portada · 2 Contexto · 3 Actores y módulos |
| Elbert César Sánchez Chacón | 2. Cómo está construido | 4 Arquitectura · 5 Stack · 6 Principios SOLID |
| José Antonio Sullca Aquino | 3. Datos, garantías y forma de trabajo con Git | 7 Modelo de datos · 8 Reglas y calidad · 9 Flujo de ramas |
| Olave Gustavo Pantoja | 4. Metodología, avance y cierre | 10 Scrum · 11 Avance · 12 Resumen |

## Equilibrio de carga

Las diapositivas no pesan lo mismo: las de SOLID, reglas de negocio y flujo de ramas son las más densas y caen en los
temas 2 y 3. Para compensar, los temas 1 y 4 llevan una tarea extra:

- **Tema 1 (Dayana):** abre la exposición, presenta al equipo y reparte el turno de palabra.
- **Tema 4 (Olave):** cierra con las conclusiones y modera la ronda de preguntas.

## Qué debe dominar cada quien

### 1. Qué es Capacita y para quién (diapositivas 1 a 3)
- El problema: oferta de cursos repartida entre redes, grupos de mensajería y formularios; cupos, pagos y asistencia
  controlados a mano.
- La propuesta: un solo lugar, del descubrimiento al certificado.
- Los cuatro actores (visitante, participante, capacitador, administrador) y los siete módulos del informe.
- Alcance: capacitaciones principalmente presenciales; no es solo una plataforma de clases en línea.

Preguntas probables:
- ¿En qué se diferencia de una plataforma como Udemy o Platzi?
- ¿Quién usa el sistema y qué hace cada actor?

### 2. Cómo está construido (diapositivas 4 a 6)
- Las tres capas: cliente web (React + Vite), API REST (Node.js + Express) y datos (PostgreSQL + Prisma).
- El stack es una **propuesta** del equipo; el informe deja la decisión final pendiente de validar.
- Principios SOLID, con honestidad: S y O aplicados; L no aplica (no hay herencia); I y D parciales.
- La mejora de diseño pendiente: una interfaz para pagos y correo, que permita cambiar de proveedor.

Preguntas probables:
- ¿Por qué esas tecnologías y no otras?
- ¿Qué falta para cumplir mejor el principio de inversión de dependencias?

### 3. Datos, garantías y forma de trabajo con Git (diapositivas 7 a 9)
- La inscripción como eje del modelo: une al estudiante con la capacitación y de ella cuelgan pago, asistencia,
  certificado y valoración. Es única por estudiante y curso.
- Reglas: cupos sin sobreventa (transacción con bloqueo), pagos simulados, certificado con curso terminado y 80 % de
  asistencia, acceso por roles. Calidad: 259 pruebas automáticas de la API.
- Flujo de ramas (**propuesta**): una rama por historia (`feature/HU-xx`), pull request con revisión y verificación
  automática, squash merge a `main` y etiqueta por sprint.

Preguntas probables:
- ¿Cómo evitan que dos personas tomen el último cupo?
- ¿Por qué el flujo de ramas es una propuesta y no algo ya aplicado?

### 4. Metodología, avance y cierre (diapositivas 10 a 12)
- Scrum con Jira y Trello; Figma para prototipos; PlantUML para los diagramas.
- Periodo: 23 de septiembre de 2026 al 11 de enero de 2027; seis sprints propuestos (HU-01 a HU-33) con duración
  ajustable.
- Avance: 25 de 25 requisitos funcionales cubiertos. Siguiente: seguridad e integridad, avisos por correo, herramientas
  del docente.
- Decisiones por validar con el equipo: stack, umbral del 80 % de asistencia y alcance del administrador.

Preguntas probables:
- ¿Qué falta por hacer y en qué orden?
- ¿Qué decisiones dependen del equipo y no del código?
