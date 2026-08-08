# Plan de ejecución — DocFlow MVP

Desglose en fases del plan descrito en [readme.md](readme.md), con la capa de dominio, tests dirigidos y decisiones de arquitectura ya incorporadas. Cada fase termina en un estado verificable antes de pasar a la siguiente.

## Convención de commits

Un commit por fase (Conventional Commits), usando el entregable de la fase como cuerpo del mensaje. Tipos a usar:

* `feat:` — nueva funcionalidad (Fases 0, 2-9).
* `test:` — cuando el commit es solo tests añadidos sobre código ya commiteado.
* `docs:` — cambios de README/plan/documentación (Fase 11).
* `chore:` — configuración e infraestructura sin lógica de negocio (parte de la Fase 0, Docker Compose de la Fase 9).

Formato:

```text
<tipo>(<alcance>): <resumen en imperativo>

<qué entrega este commit, 1-2 líneas>
```

Ejemplos por fase:

```text
chore(setup): inicializar backend, frontend y docker-compose base
feat(domain): modelar entidad Document y puertos de repositorio/storage/cola
feat(documents): implementar subida de PDF con validación de tipo y tamaño
feat(documents): añadir CRUD de listado, detalle y borrado con índices
feat(processing): integrar pdf-parse y cola BullMQ para encolar procesamiento
feat(worker): procesar documentos de forma asíncrona con reintentos automáticos
feat(documents): añadir reintento manual de documentos fallidos
feat(frontend): pantalla principal con subida y listado de documentos
feat(frontend): pantalla de detalle con polling de estado
chore(docker): completar docker-compose con todos los servicios y volúmenes
test(integration): cubrir flujo end-to-end de subida y procesamiento
docs: documentar arquitectura, decisiones técnicas y demo
```

Si una fase se divide en sub-commits (p. ej. Fase 5 en "worker básico" + "reintentos y logging"), usar el mismo alcance y diferenciar el resumen: `feat(worker): implementar consumo básico de la cola` / `feat(worker): añadir reintentos, logging y manejo de errores`.

---

## Fase 0 — Setup del proyecto

* Crear `backend` (NestJS + TypeScript) y `frontend` (React + TS + Vite).
* Crear `docker-compose.yml` con MongoDB y Redis.
* Configurar variables de entorno (`.env.example` en backend y frontend).
* Configurar Mongoose, BullMQ (sin procesamiento todavía), Swagger, CORS, `ValidationPipe`.
* Implementar `GET /health`.

**Entregable:** backend y frontend arrancan; MongoDB y Redis están disponibles; `/health` responde `ok`.

---

## Fase 1 — Dominio y persistencia

* Crear la entidad de dominio `Document` y `DocumentStatus`, sin dependencias de NestJS/Mongoose.
* Definir los puertos: `DocumentRepositoryPort`, `StoragePort`, `QueuePort`.
* Implementar `MongoDocumentRepository` (infraestructura) sobre el schema de Mongoose.
* Test unitario de dominio: transiciones de estado válidas e inválidas.

**Entregable:** la API puede crear y consultar documentos en MongoDB a través del repositorio, con el dominio desacoplado de Mongoose.

---

## Fase 2 — Subida de PDFs

* Implementar `LocalStorageAdapter` sobre `StoragePort`.
* Implementar `UploadDocumentUseCase`: valida tipo PDF y tamaño máximo, guarda el archivo, crea el registro en estado `PENDING`.
* Endpoint `POST /documents`.
* Test unitario de aplicación: rechazo de archivo no-PDF y de archivo demasiado grande.

**Entregable:** subir un PDF válido crea el archivo en disco y el registro en Mongo con estado `PENDING`; un archivo inválido se rechaza.

---

## Fase 3 — CRUD mínimo

* Endpoints `GET /documents`, `GET /documents/:id`, `DELETE /documents/:id`.
* `DELETE` borra registro Mongo y archivo físico.
* Añadir índices `status` y `createdAt` al schema.

**Entregable:** listar, consultar y eliminar documentos funciona correctamente, incluida la limpieza del archivo físico.

---

## Fase 4 — Procesamiento de PDF y cola

* Servicio de extracción con `pdf-parse` (páginas, palabras, caracteres).
* `BullMqQueueAdapter` sobre `QueuePort`; cola `document-processing`, job `process-document` (3 intentos, backoff exponencial).
* `ProcessDocumentUseCase`: valida que el documento no esté `PROCESSING` ni `COMPLETED`, encola el trabajo.
* Endpoint `POST /documents/:id/process`.

**Entregable:** la API puede encolar un trabajo en Redis sin bloquear la petición.

---

## Fase 5 — Worker

* Proceso independiente (`worker.ts`) que consume `document-processing`.
* Flujo: `PENDING → PROCESSING` → procesar PDF → guardar resultados → `COMPLETED`; en error, reintentos automáticos → `FAILED`.
* Registrar intentos, fechas de inicio/fin, duración y error final.
* Test unitario de aplicación: `ProcessDocumentUseCase`/worker marca `FAILED` tras agotar los reintentos (con adapters en memoria).

**Entregable — fin del bloque backend:** flujo completo verificable por Swagger/Postman: subir → `PENDING` → procesar → `PROCESSING` → `COMPLETED` con resultados guardados. **No avanzar al frontend hasta que esto funcione.**

---

## Fase 6 — Reintento manual

* `RetryDocumentUseCase`: solo si `status === FAILED`; limpia el error, vuelve a `PENDING`, reencola.
* Endpoint `POST /documents/:id/retry`.

**Entregable:** un documento fallido puede reprocesarse desde la API.

---

## Fase 7 — Frontend: cliente y pantalla principal

* Cliente HTTP (`documents-api.ts`) para los 6 endpoints.
* Pantalla `/`: selector y subida de PDF, listado de documentos con estado.

**Entregable:** se puede subir un PDF desde el navegador y verlo aparecer en la lista.

---

## Fase 8 — Frontend: detalle y polling

* Pantalla `/documents/:id`: metadatos, resultados, intentos, error; acciones válidas según estado (`Procesar`, `Reintentar`, `Eliminar`).
* Polling cada 3s mientras el estado sea `PENDING`/`PROCESSING`, con TanStack Query; se detiene en `COMPLETED`/`FAILED`.

**Entregable:** el detalle se actualiza solo hasta llegar a un estado final, sin refrescos manuales.

---

## Fase 9 — Estilos y Docker Compose completo

* Estilos mínimos (tarjetas, tipografía legible, responsive básico) sin animaciones ni temas.
* Completar `docker-compose.yml`: frontend, api, worker, mongodb, redis, con volúmenes persistentes.

**Entregable:** `docker compose up --build` levanta todo el sistema accesible en `localhost:5173`/`3000`/`3000/docs`.

---

## Fase 10 — Verificación end-to-end y tests de integración

* Recorrido manual completo: subir → `PENDING` → procesar → `PROCESSING` → `COMPLETED` → ver resultados → eliminar.
* Casos borde: PDF inválido, documento inexistente, archivo físico eliminado, Redis caído.
* Test de integración (Mongo/Redis reales vía Docker): flujo `POST /documents` → `POST /documents/:id/process` → `COMPLETED`.

**Entregable:** criterios de aceptación del README cumplidos.

---

## Fase 11 — Documentación y demo

* Revisar README (instrucciones de arranque reproducibles).
* Grabar demo de 60-90s: subida, `PENDING`, `PROCESSING`, `COMPLETED`, vistazo a Mongo/Redis/Swagger, diagrama de arquitectura.

**Entregable:** proyecto listo para enviar, ejecutable siguiendo solo el README.

---

## Si falta tiempo, recortar en este orden

1. Tests de integración de la Fase 10 (dejar solo los unitarios de dominio/aplicación).
2. Diseño responsive detallado.
3. Swagger completo.
4. Reintento manual (Fase 6).
5. Dockerización del frontend.

**No recortar:** cola, worker, MongoDB, estados, procesamiento real del PDF, frontend mínimo, la separación domain/application/infrastructure (es la señal de arquitectura más visible del proyecto).
