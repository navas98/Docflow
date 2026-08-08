export default () => ({
  nodeEnv: process.env.NODE_ENV,
  port: parseInt(process.env.PORT ?? '3000', 10),

  mongodbUri: process.env.MONGODB_URI,

  redis: {
    host: process.env.REDIS_HOST,
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },

  documentStoragePath: process.env.DOCUMENT_STORAGE_PATH,
  maxFileSizeMb: parseInt(process.env.MAX_FILE_SIZE_MB ?? '20', 10),

  workerConcurrency: parseInt(process.env.WORKER_CONCURRENCY ?? '2', 10),
  maxProcessingAttempts: parseInt(
    process.env.MAX_PROCESSING_ATTEMPTS ?? '3',
    10,
  ),
  processingBackoffMs: parseInt(
    process.env.PROCESSING_BACKOFF_MS ?? '3000',
    10,
  ),

  frontendOrigin: process.env.FRONTEND_ORIGIN,
});
