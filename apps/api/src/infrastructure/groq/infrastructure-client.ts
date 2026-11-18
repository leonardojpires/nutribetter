import Groq from 'groq-sdk';
import type { Environment } from '../config/infrastructure-env.js';

export function createGroqClient({ apiKey, model }: Environment['groq']) {
  if (!apiKey) throw new Error('Missing required environment variable: GROQ_API_KEY');

  return {
    client: new Groq({ apiKey, timeout: 15_000, maxRetries: 1 }),
    model,
  };
}
