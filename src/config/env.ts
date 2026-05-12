import z from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default(3000),
  
  // Redis Connection
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  
  // AI Providers (Optional for now, required for Phase 2/3)
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  
  // API Keys
  OPENROUTER_API_KEY: z.string().min(1),

  // Caching Config
  SIMILARITY_THRESHOLD: z.string().transform(Number).default(0.95),
});

// Validate immediately on startup
const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error("❌ Invalid environment variables:", _env.error.format());
  process.exit(1);
}

export const env = _env.data;