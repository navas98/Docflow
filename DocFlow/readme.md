# DocFlow MVP

DocFlow es una aplicación Full Stack para subir y procesar documentos PDF mediante una arquitectura asíncrona basada en colas y workers.

La API recibe el documento y responde sin esperar a que termine su procesamiento. Un worker independiente extrae las estadísticas del PDF y guarda los resultados en MongoDB, mientras el frontend muestra el estado actualizado.

## Objetivo del MVP

Construir en dos días una demostración funcional que permita:

1. Subir un archivo PDF.
2. Guardarlo localmente.
3. Registrar sus datos en MongoDB.
4. Enviar su procesamiento a una cola.
5. Procesarlo mediante un worker.
6. Extraer el número de páginas, palabras y caracteres.
7. Consultar su estado.
8. Mostrar los resultados en un frontend.
9. Reintentar un procesamiento fallido.
10. Eliminar el documento.

La prioridad es completar el flujo de principio a fin:

```text
Subir PDF
    ↓
Guardar documento
    ↓
Registrar en MongoDB
    ↓
Añadir trabajo a BullMQ
    ↓
Procesar con un worker
    ↓
Guardar resultados
    ↓
Mostrar resultados en React
```

---

## Problema que resuelve

Procesar un PDF directamente dentro de una petición HTTP puede bloquear la API durante varios segundos.

```text
Usuario → API → Procesar PDF → Guardar → Responder
```

DocFlow separa la recepción del archivo de su procesamiento:

```text
Usuario
   ↓
Frontend React
   ↓
API NestJS
   ├── MongoDB
   └── Redis/BullMQ
          ↓
        Worker
          ↓
    Procesamiento PDF
          ↓
       MongoDB
```

La API responde inmediatamente después de encolar el trabajo. El procesamiento pesado se ejecuta independientemente.

---

## Ventajas principales

* La API no queda bloqueada procesando PDFs.
* Los trabajos fallidos pueden reintentarse.
* La concurrencia de los workers puede limitarse.
* MongoDB conserva el estado y los resultados.
* La API y el worker pueden escalarse por separado.
* El frontend permite observar el procesamiento.
* La arquitectura puede evolucionar hacia S3 y SQS.

---

## Stack tecnológico

### Backend

* Node.js
* TypeScript
* NestJS
* MongoDB
* Mongoose
* Redis
* BullMQ
* `pdf-parse`
* Multer
* Swagger
* `class-validator`
* `class-transformer`

### Frontend

* React
* TypeScript
* Vite
* React Router
* TanStack Query
* Fetch API

### Infraestructura

* Docker
* Docker Compose

---

## Alcance del MVP

### Incluido

* Subida de un único PDF.
* Validación básica del archivo.
* Almacenamiento local.
* Persistencia en MongoDB.
* Cola de trabajos con BullMQ.
* Worker independiente.
* Estados persistentes.
* Reintentos automáticos.
* Reintento manual.
* Listado de documentos.
* Pantalla de detalle.
* Polling desde el frontend.
* Eliminación de documentos.
* Swagger básico.
* Docker Compose.

### Fuera del MVP

* Inteligencia artificial.
* Autenticación.
* Usuarios y permisos.
* Detección de duplicados mediante SHA-256.
* Procesamiento por lotes.
* WebSockets.
* OCR.
* Miniaturas de páginas.
* AWS S3.
* AWS SQS.
* Métricas con Prometheus.
* Arquitectura de microservicios.
* Diseño visual avanzado.
* Despliegue en producción.
* Cobertura completa de tests (sí se incluyen tests dirigidos, ver [Estrategia de tests](#estrategia-de-tests)).

La detección mediante SHA-256 puede añadirse si se termina antes el flujo principal, pero no debe bloquear la entrega del MVP.

---

## Estructura del proyecto

```text
docflow/
├── backend/
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   │
│   │   ├── config/
│   │   │   ├── configuration.ts
│   │   │   └── env.validation.ts
│   │   │
│   │   ├── health/
│   │   │   ├── health.controller.ts
│   │   │   └── health.module.ts
│   │   │
│   │   ├── documents/
│   │   │   ├── dto/
│   │   │   ├── schemas/
│   │   │   ├── documents.controller.ts
│   │   │   ├── documents.service.ts
│   │   │   ├── documents.processor.ts
│   │   │   └── documents.module.ts
│   │   │
│   │   └── worker.ts
│   │
│   ├── storage/
│   │   └── documents/
│   │
│   ├── test/
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── documents-api.ts
│   │   ├── components/
│   │   │   ├── DocumentUploader.tsx
│   │   │   ├── DocumentCard.tsx
│   │   │   ├── DocumentList.tsx
│   │   │   └── DocumentStatus.tsx
│   │   ├── pages/
│   │   │   ├── HomePage.tsx
│   │   │   └── DocumentPage.tsx
│   │   ├── types/
│   │   │   └── document.ts
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── styles.css
│   │
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

Esta estructura está simplificada para el MVP, pero mantiene una separación mínima de responsabilidades dentro de `documents/`:

* **Dominio**: entidad `Document` y reglas de transición de estado, sin dependencias de NestJS ni de Mongoose.
* **Aplicación**: casos de uso (`UploadDocumentUseCase`, `ProcessDocumentUseCase`, `RetryDocumentUseCase`) que orquestan el dominio a través de interfaces (puertos).
* **Infraestructura**: implementaciones concretas de esas interfaces — `MongoDocumentRepository`, `LocalStorageAdapter`, `BullMqQueueAdapter` — inyectadas en los casos de uso.

No es una Clean Architecture completa (no hay mappers ni DTOs en cada capa), pero sí evita que el dominio dependa directamente de Mongoose o del sistema de archivos, de forma que:

* `StorageAdapter` se puede sustituir por una implementación S3 sin tocar los casos de uso.
* `DocumentRepository` se puede testear con una implementación en memoria, sin levantar MongoDB.

```text
documents/
├── domain/
│   ├── document.entity.ts
│   ├── document-status.ts
│   └── ports/
│       ├── document-repository.port.ts
│       ├── storage.port.ts
│       └── queue.port.ts
├── application/
│   ├── upload-document.use-case.ts
│   ├── process-document.use-case.ts
│   └── retry-document.use-case.ts
├── infrastructure/
│   ├── mongo-document.repository.ts
│   ├── local-storage.adapter.ts
│   └── bullmq-queue.adapter.ts
├── dto/
├── schemas/
├── documents.controller.ts
├── documents.processor.ts
└── documents.module.ts
```

---

## Estrategia de tests

No se busca cobertura completa, sino testear con criterio los puntos donde un fallo es más caro: la subida de archivos y las transiciones de estado.

* **Dominio** (unitarios, sin infraestructura): transiciones de estado válidas e inválidas (`PENDING → PROCESSING → COMPLETED`, rechazo de `COMPLETED → PROCESSING`, `FAILED → PENDING` solo vía retry).
* **Aplicación** (unitarios, con adapters en memoria): `UploadDocumentUseCase` rechaza archivos que no son PDF o superan el tamaño máximo; `ProcessDocumentUseCase` marca `FAILED` tras agotar los reintentos.
* **Integración** (uno o dos, con Mongo/Redis reales vía Docker): flujo completo `POST /documents` → `POST /documents/:id/process` → estado `COMPLETED`.

Esta selección demuestra dónde priorizar testing en un flujo transaccional real, sin invertir el tiempo del MVP en cobertura exhaustiva.

---

## Modelo de documento

```typescript
export enum DocumentStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

export interface StudyDocument {
  id: string;

  originalFilename: string;
  storedFilename: string;
  filePath: string;

  mimeType: string;
  fileSize: number;

  status: DocumentStatus;

  results?: {
    pages: number;
    words: number;
    characters: number;
    processingTimeMs: number;
  };

  processing: {
    attempts: number;
    startedAt?: Date;
    completedAt?: Date;
    failedAt?: Date;
  };

  error?: {
    message: string;
  };

  createdAt: Date;
  updatedAt: Date;
}
```

### Índices

* `status`: el listado y el polling filtran/ordenan constantemente por estado; sin índice, cada `GET /documents` con muchos registros degrada linealmente.
* `createdAt` (descendente): el listado por defecto se ordena por fecha de creación.

---

## Estados del documento

```text
PENDING
PROCESSING
COMPLETED
FAILED
```

### Flujo correcto

```text
PENDING → PROCESSING → COMPLETED
```

### Flujo con error

```text
PENDING → PROCESSING → FAILED
```

### Reintento manual

```text
FAILED → PENDING → PROCESSING
```

---

## API REST

### Comprobar el estado de la API

```http
GET /health
```

Respuesta:

```json
{
  "status": "ok"
}
```

### Subir un PDF

```http
POST /documents
```

Tipo de contenido:

```text
multipart/form-data
```

Campo:

```text
file
```

Respuesta:

```json
{
  "id": "document-id",
  "originalFilename": "apuntes.pdf",
  "status": "PENDING",
  "createdAt": "2026-08-08T10:00:00.000Z"
}
```

### Listar documentos

```http
GET /documents
```

### Consultar un documento

```http
GET /documents/:id
```

### Enviar un documento a procesamiento

```http
POST /documents/:id/process
```

Respuesta:

```json
{
  "id": "document-id",
  "status": "PENDING",
  "message": "Document queued for processing"
}
```

### Reintentar un documento fallido

```http
POST /documents/:id/retry
```

Solo puede ejecutarse cuando el documento se encuentra en estado `FAILED`.

### Eliminar un documento

```http
DELETE /documents/:id
```

Debe eliminar:

* El registro de MongoDB.
* El archivo almacenado localmente.

---

## Variables de entorno

### Backend

Crear `backend/.env.example`:

```env
NODE_ENV=development
PORT=3000

MONGODB_URI=mongodb://mongodb:27017/docflow

REDIS_HOST=redis
REDIS_PORT=6379

DOCUMENT_STORAGE_PATH=/app/storage/documents
MAX_FILE_SIZE_MB=20

WORKER_CONCURRENCY=2
MAX_PROCESSING_ATTEMPTS=3
PROCESSING_BACKOFF_MS=3000

FRONTEND_ORIGIN=http://localhost:5173
```

### Frontend

Crear `frontend/.env.example`:

```env
VITE_API_BASE_URL=http://localhost:3000
```

---

# Plan de desarrollo en dos días

## Día 1: backend y procesamiento

### Paso 1. Crear los proyectos

Crear el backend:

```bash
npx @nestjs/cli new backend
```

Crear el frontend:

```bash
npm create vite@latest frontend -- --template react-ts
```

Crear en la raíz:

```text
docker-compose.yml
```

Añadir inicialmente:

* MongoDB.
* Redis.

### Resultado esperado

* El backend arranca.
* El frontend arranca.
* MongoDB está disponible.
* Redis está disponible.

---

### Paso 2. Configurar el backend

Configurar:

* Variables de entorno.
* Validación global de DTOs.
* CORS.
* Swagger.
* Conexión con MongoDB.
* Conexión con Redis.
* Endpoint `GET /health`.

Swagger debe estar disponible en:

```text
http://localhost:3000/docs
```

### Resultado esperado

La API arranca y puede conectarse a MongoDB y Redis.

---

### Paso 3. Crear el modelo de MongoDB

Crear el esquema `Document`.

Campos obligatorios:

* Nombre original.
* Nombre almacenado.
* Ruta.
* Tipo MIME.
* Tamaño.
* Estado.
* Resultados.
* Intentos.
* Error.
* Fechas.

El estado inicial será:

```text
PENDING
```

### Resultado esperado

La API puede crear y consultar documentos en MongoDB.

---

### Paso 4. Implementar la subida de PDFs

Crear:

```http
POST /documents
```

Validaciones mínimas:

* Debe enviarse un archivo.
* Debe tener tipo PDF.
* No debe superar el tamaño máximo.

El archivo se guardará en:

```text
backend/storage/documents/
```

MongoDB guardará sus metadatos.

### Resultado esperado

Al subir un PDF:

1. Se almacena el archivo.
2. Se crea un registro en MongoDB.
3. El estado inicial es `PENDING`.

---

### Paso 5. Implementar el CRUD mínimo

Crear:

```http
GET /documents
GET /documents/:id
DELETE /documents/:id
```

Al eliminar un documento deben borrarse:

* El registro de MongoDB.
* El archivo físico.

### Resultado esperado

La API permite listar, consultar y eliminar documentos.

---

### Paso 6. Implementar el procesador de PDFs

Crear un servicio que utilice `pdf-parse`.

```typescript
export interface PdfResult {
  pages: number;
  words: number;
  characters: number;
}
```

El servicio debe:

1. Leer el archivo.
2. Extraer el texto.
3. Obtener el número de páginas.
4. Calcular palabras.
5. Calcular caracteres.

### Resultado esperado

Un PDF puede procesarse desde un servicio del backend.

---

### Paso 7. Crear la cola de BullMQ

Nombre de la cola:

```text
document-processing
```

Nombre del trabajo:

```text
process-document
```

Configuración:

```typescript
{
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 3000
  },
  removeOnComplete: true,
  removeOnFail: false
}
```

### Resultado esperado

La API puede añadir trabajos a Redis.

---

### Paso 8. Crear el worker

El worker debe ejecutarse como un proceso independiente.

Flujo:

```text
Recibir trabajo
    ↓
Buscar documento
    ↓
Cambiar a PROCESSING
    ↓
Procesar PDF
    ↓
Guardar resultados
    ↓
Cambiar a COMPLETED
```

En caso de error:

```text
Procesamiento
    ↓
Error
    ↓
Reintentos automáticos
    ↓
FAILED
```

El worker debe registrar:

* Número de intento.
* Fecha de inicio.
* Fecha de finalización.
* Duración.
* Error final.

### Resultado esperado

El procesamiento funciona sin ejecutarse dentro de la petición HTTP.

---

### Paso 9. Crear el endpoint de procesamiento

Crear:

```http
POST /documents/:id/process
```

El endpoint debe:

1. Comprobar que el documento existe.
2. Comprobar que no está procesándose.
3. Comprobar que no está completado.
4. Añadir el trabajo a BullMQ.
5. Responder inmediatamente.

### Resultado esperado al terminar el día 1

Debe funcionar este flujo mediante Swagger o Postman:

```text
Subir PDF
    ↓
Documento PENDING
    ↓
Solicitar procesamiento
    ↓
Worker procesa
    ↓
Documento COMPLETED
    ↓
Resultados guardados
```

No empieces el frontend hasta que este flujo funcione.

---

## Día 2: frontend, integración y presentación

### Paso 10. Crear el cliente HTTP

Implementar funciones para consumir:

```http
POST   /documents
GET    /documents
GET    /documents/:id
POST   /documents/:id/process
POST   /documents/:id/retry
DELETE /documents/:id
```

Configurar:

```env
VITE_API_BASE_URL=http://localhost:3000
```

---

### Paso 11. Crear la pantalla principal

Ruta:

```text
/
```

Debe incluir:

* Título DocFlow.
* Breve descripción.
* Selector de PDF.
* Botón para subir.
* Lista de documentos.
* Estado de cada documento.
* Botón para abrir el detalle.

Ejemplo:

```text
DocFlow

Procesamiento asíncrono de documentos PDF

[ Seleccionar PDF ] [ Subir ]

Documentos

apuntes.pdf
Estado: Completado
12 páginas
1.493 palabras

[ Ver detalle ]
```

---

### Paso 12. Crear la pantalla de detalle

Ruta:

```text
/documents/:id
```

Debe mostrar:

* Nombre.
* Tamaño.
* Estado.
* Número de páginas.
* Número de palabras.
* Número de caracteres.
* Tiempo de procesamiento.
* Intentos realizados.
* Mensaje de error.

Acciones:

* Procesar.
* Reintentar.
* Eliminar.
* Volver al listado.

Mostrar únicamente las acciones válidas para el estado actual.

---

### Paso 13. Implementar polling

Mientras el estado sea:

```text
PENDING
PROCESSING
```

consultar:

```http
GET /documents/:id
```

cada tres segundos.

Detener el polling cuando el estado sea:

```text
COMPLETED
FAILED
```

Utilizar TanStack Query.

---

### Paso 14. Implementar reintento manual

Crear en el backend:

```http
POST /documents/:id/retry
```

Solo debe funcionar cuando:

```text
status === FAILED
```

El endpoint debe:

1. Limpiar el error.
2. Cambiar el estado a `PENDING`.
3. Añadir un nuevo trabajo a BullMQ.

En el frontend debe aparecer un botón `Reintentar` para los documentos fallidos.

---

### Paso 15. Añadir estilos mínimos

El diseño debe ser sencillo:

* Fondo claro.
* Contenedor central.
* Tarjetas.
* Tipografía legible.
* Botones claros.
* Estados visibles.
* Diseño adaptable a móvil.

No dedicar tiempo a:

* Animaciones.
* Modo oscuro.
* Librerías visuales grandes.
* Landing page.
* Sistema de temas.

---

### Paso 16. Completar Docker Compose

Docker Compose debe levantar:

```text
frontend
api
worker
mongodb
redis
```

Comando esperado:

```bash
docker compose up --build
```

Servicios:

```text
Frontend: http://localhost:5173
API:      http://localhost:3000
Swagger:  http://localhost:3000/docs
```

Añadir volúmenes persistentes para:

* MongoDB.
* Documentos subidos.

---

### Paso 17. Comprobar el flujo completo

Realizar manualmente esta demostración:

1. Abrir el frontend.
2. Subir un PDF.
3. Comprobar que aparece como `PENDING`.
4. Pulsar `Procesar`.
5. Ver el estado `PROCESSING`.
6. Esperar al polling.
7. Ver el estado `COMPLETED`.
8. Consultar páginas, palabras y caracteres.
9. Eliminar el documento.

También comprobar:

* Rechazo de un archivo no PDF.
* Error al consultar un documento inexistente.
* Eliminación del archivo físico.
* Comportamiento cuando Redis no está disponible.

---

## Orden obligatorio de prioridad

```text
1. Backend y MongoDB
2. Subida de PDF
3. Procesamiento con pdf-parse
4. Redis y BullMQ
5. Worker
6. Estados persistentes
7. Endpoint de procesamiento
8. Frontend principal
9. Pantalla de detalle
10. Polling
11. Reintento manual
12. Docker Compose
13. README y capturas
```

Si falta tiempo, recorta en este orden:

1. Tests del frontend.
2. Diseño responsive detallado.
3. Swagger completo.
4. Reintento manual.
5. Dockerización del frontend.

No recortes:

* Cola.
* Worker.
* MongoDB.
* Estados.
* Procesamiento real del PDF.
* Frontend mínimo.

---

## Comandos principales

### Desarrollo local del backend

```bash
cd backend
npm install
npm run start:dev
```

### Ejecutar el worker

```bash
cd backend
npm run start:worker
```

El script deberá añadirse a `package.json` según el archivo utilizado para iniciar el worker.

### Desarrollo local del frontend

```bash
cd frontend
npm install
npm run dev
```

### Levantar MongoDB y Redis

```bash
docker compose up mongodb redis
```

### Levantar todo el proyecto

```bash
docker compose up --build
```

### Ejecutar tests del backend

```bash
cd backend
npm test
```

### Ejecutar lint

```bash
cd backend
npm run lint

cd ../frontend
npm run lint
```

---

## Criterios de aceptación

El MVP se considera terminado cuando:

* El usuario puede subir un PDF.
* El documento queda registrado en MongoDB.
* La API responde antes de procesar el archivo.
* BullMQ registra el trabajo.
* El worker procesa el PDF.
* Los estados cambian correctamente.
* Se guardan páginas, palabras y caracteres.
* El frontend muestra documentos y resultados.
* El polling actualiza el estado.
* Los errores básicos se muestran correctamente.
* El proyecto puede ejecutarse siguiendo el README.

---

## Demostración recomendada

Grabar un vídeo de entre 60 y 90 segundos:

1. Mostrar el frontend.
2. Subir un PDF.
3. Enseñar el estado `PENDING`.
4. Iniciar el procesamiento.
5. Enseñar `PROCESSING`.
6. Mostrar el resultado final.
7. Mostrar brevemente MongoDB, Redis o Swagger.
8. Terminar enseñando el diagrama de arquitectura.

---

## Mejoras futuras

Después del MVP se podrían añadir:

* SHA-256 para detectar duplicados.
* Descarga del documento original.
* Procesamiento por lotes.
* Miniaturas de las páginas.
* Barra de progreso.
* WebSockets.
* Almacenamiento en AWS S3.
* Cola con AWS SQS.
* Varios workers.
* Logs estructurados.
* Métricas con Prometheus.
* Tests de integración.
* Autenticación.
* Historial de procesamiento.

---

## Decisiones técnicas

### ¿Por qué BullMQ?

BullMQ permite gestionar trabajos asíncronos, reintentos, backoff y concurrencia utilizando Redis.

### ¿Por qué MongoDB?

El documento contiene metadatos, estados y resultados que pueden guardarse de forma sencilla en una única entidad.

### ¿Por qué separar API y worker?

La API se encarga de recibir peticiones y el worker de ejecutar tareas pesadas. Esta separación permite que ambos componentes escalen independientemente.

### ¿Por qué almacenamiento local?

Para un MVP de dos días es la alternativa más rápida. El almacenamiento queda preparado para sustituirse en el futuro por S3.

### ¿Por qué polling?

Es más sencillo de implementar que WebSockets y suficiente para mostrar el progreso de un procesamiento corto.

---

## Qué cambiaría en producción

El MVP prioriza velocidad de entrega en dos días. En un entorno real, con el mismo diseño de dominio, cambiarían principalmente los adapters:

* **Almacenamiento**: `LocalStorageAdapter` → `S3StorageAdapter`. Como el dominio depende de `StoragePort` y no del sistema de archivos, el cambio no toca casos de uso ni controladores.
* **Cola**: BullMQ/Redis funciona bien a la escala del MVP. Con más volumen o necesidad de desacoplar completamente API y worker en servicios independientes, migraría a SQS + Lambda o ECS, reutilizando `QueuePort`.
* **Observabilidad**: añadiría logs estructurados (correlación por `documentId`) y métricas de cola (tiempo en `PENDING`, tasa de reintentos, duración de procesamiento) para detectar degradación antes de que afecte a los usuarios, en vez de depender de errores reportados manualmente.
* **Datos**: el modelo actual es una única colección; con más volumen evaluaría separar `results` en una colección propia si el documento crece demasiado, y añadiría índices compuestos según los patrones de consulta reales del listado.
* **Tests**: la suite crecería de la selección dirigida actual hacia cobertura de los flujos de reintento y concurrencia (dos workers procesando el mismo documento), que es donde suelen aparecer los bugs de producción en sistemas de colas.

---

## Prompt inicial para Claude Code

```text
Lee completamente el README.md antes de modificar el proyecto.

Vamos a desarrollar el MVP de DocFlow en dos días.

Implementa únicamente los pasos 1 y 2 del Día 1:

1. Crear los proyectos backend y frontend.
2. Configurar el backend y la infraestructura inicial.

Debes:

- Crear backend con NestJS y TypeScript.
- Crear frontend con React, TypeScript y Vite.
- Configurar MongoDB y Redis en Docker Compose.
- Configurar variables de entorno.
- Configurar Mongoose.
- Configurar BullMQ sin crear todavía el procesamiento.
- Configurar Swagger.
- Configurar CORS.
- Configurar ValidationPipe.
- Implementar GET /health.
- Crear los archivos .env.example.
- Comprobar que backend y frontend compilan.

No implementes todavía:

- Subida de archivos.
- Modelo Document.
- Procesamiento PDF.
- Worker.
- Pantallas del frontend.
- Funcionalidades de pasos posteriores.

Antes de escribir código:

1. Indica las dependencias necesarias.
2. Indica los archivos que crearás o modificarás.
3. Señala posibles problemas técnicos.

Al terminar:

1. Ejecuta build.
2. Ejecuta lint.
3. Ejecuta los tests existentes.
4. Corrige los errores relacionados con esta fase.
5. Resume los archivos creados y modificados.
6. Indica los comandos ejecutados.
7. Detente.

No continúes con el siguiente paso.
```
