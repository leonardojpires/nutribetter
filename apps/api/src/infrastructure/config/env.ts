export interface Environment {
  readonly nodeEnv: 'development' | 'production' | 'test';
  readonly host: string;
  readonly port: number;
  readonly webOrigin: string;
  readonly groq: {
    readonly apiKey: string;
    readonly model: string;
  };
}

function requiredString(source: NodeJS.ProcessEnv, key: string): string {
  const value = source[key]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

function positivePort(source: NodeJS.ProcessEnv, key: string, fallback: number): number {
  const rawValue = source[key];
  if (rawValue === undefined || rawValue.trim() === '') return fallback;
  const value = Number(rawValue);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${key} must be an integer between 1 and 65535`);
  }
  return value;
}

export function readDatabaseUrl(source: NodeJS.ProcessEnv = process.env): string {
  const url = source.DATABASE_URL?.trim();
  if (!url) throw new Error('Missing required environment variable: DATABASE_URL');
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'mysql:') throw new Error();
    return url;
  } catch {
    throw new Error('DATABASE_URL must be a valid mysql:// connection string');
  }
}

export function readEnvironment(source: NodeJS.ProcessEnv = process.env): Environment {
  const nodeEnv = source.NODE_ENV ?? 'development';
  if (nodeEnv !== 'development' && nodeEnv !== 'production' && nodeEnv !== 'test') {
    throw new Error('NODE_ENV must be development, production, or test');
  }

  return {
    nodeEnv,
    host: source.API_HOST?.trim() || '127.0.0.1',
    port: positivePort(source, 'API_PORT', 3000),
    webOrigin: source.WEB_ORIGIN?.trim() || 'http://localhost:5173',
    groq: {
      apiKey: requiredString(source, 'GROQ_API_KEY'),
      model: source.GROQ_MODEL?.trim() || 'openai/gpt-oss-20b',
    },
  };
}
