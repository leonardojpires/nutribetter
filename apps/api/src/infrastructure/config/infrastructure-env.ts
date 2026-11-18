export interface Environment {
  readonly nodeEnv: 'development' | 'production' | 'test';
  readonly host: string;
  readonly port: number;
  readonly webOrigin: string;
  readonly allowedWebOrigins: readonly string[];
  readonly crossSiteCookies: boolean;
  readonly groq: {
    readonly apiKey: string | undefined;
    readonly model: string;
  };
}

// Use the local development port when API_PORT is unset or blank.
function readPort(rawValue: string | undefined): number {
  if (!rawValue?.trim()) return 3000;

  const value = Number(rawValue);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error('API_PORT must be an integer between 1 and 65535');
  }

  return value;
}

export function readDatabaseUrl(source: NodeJS.ProcessEnv = process.env): string {
  // The API and the SQL runner both connect to the configured MySQL database.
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
  // Reject an unknown environment before applying the server defaults.
  const nodeEnv = source.NODE_ENV ?? 'development';
  if (nodeEnv !== 'development' && nodeEnv !== 'production' && nodeEnv !== 'test') {
    throw new Error('NODE_ENV must be development, production, or test');
  }

  const webOrigin = readWebOrigin(source.WEB_ORIGIN?.trim() || 'http://localhost:5173');
  const extraOrigins = (source.WEB_ALLOWED_ORIGINS ?? '').split(',').map((value) => value.trim()).filter(Boolean);
  const localOrigins = nodeEnv === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'];
  const configuredOrigins = source.WEB_ORIGIN?.trim() || nodeEnv !== 'production' ? [webOrigin] : [];

  return {
    nodeEnv,
    host: source.API_HOST?.trim() || '0.0.0.0',
    port: readPort(source.API_PORT?.trim() || source.PORT),
    webOrigin,
    allowedWebOrigins: [...new Set([...configuredOrigins, ...localOrigins, ...extraOrigins.map(readWebOrigin)])],
    crossSiteCookies: source.CROSS_SITE_COOKIES === 'true',
    groq: {
      apiKey: source.GROQ_API_KEY?.trim() || undefined,
      model: source.GROQ_MODEL?.trim() || 'openai/gpt-oss-20b',
    },
  };
}

function readWebOrigin(value: string): string {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== value.replace(/\/$/, '')) {
    throw new Error('Frontend origins must be HTTP or HTTPS URLs without paths, credentials or query parameters.');
  }
  return url.origin;
}
