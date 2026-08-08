import { plainToInstance } from 'class-transformer';
import { IsEnum, IsInt, IsString, Min, validateSync } from 'class-validator';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment;

  @IsInt()
  PORT: number;

  @IsString()
  MONGODB_URI: string;

  @IsString()
  REDIS_HOST: string;

  @IsInt()
  REDIS_PORT: number;

  @IsString()
  DOCUMENT_STORAGE_PATH: string;

  @IsInt()
  @Min(1)
  MAX_FILE_SIZE_MB: number;

  @IsInt()
  @Min(1)
  WORKER_CONCURRENCY: number;

  @IsInt()
  @Min(1)
  MAX_PROCESSING_ATTEMPTS: number;

  @IsInt()
  @Min(0)
  PROCESSING_BACKOFF_MS: number;

  @IsString()
  FRONTEND_ORIGIN: string;
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(errors.toString());
  }

  return validatedConfig;
}
