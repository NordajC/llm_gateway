import Redis from 'ioredis';
import { env } from '../config/env';

// 1. Create the Redis Client
// We use 'lazyConnect: true' so we can handle the connection manually
export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  retryStrategy: (times) => {
    // Retry connection up to 5 times, waiting 2 seconds between attempts
    if (times > 5) return null;
    return 2000;
  }
});

// 2. Initialize Function
export async function initRedis() {
  try {
    await redis.connect();
    console.log('✅ Connected to Redis Stack');

    // Test the connection with a Ping
    await redis.ping();

    // Setup the Vector Index (We will fill this logic in later)
    // await createVectorIndex(); 

  } catch (err) {
    console.error('❌ Redis Connection Failed:', err);
    // If Redis is essential, we might want to exit: process.exit(1)
    // For now, we just log it.
  }
}

// src/lib/cache.ts

export async function initCache() {
  try {
    // Attempt to create the index
    await redis.call(
      'FT.CREATE', 'idx:llm_cache',       // Index name
      'ON', 'HASH',                       // Data type
      'PREFIX', '1', 'cache:entry:',      // IMPORTANT: Must match your key names!
      'SCHEMA',
      'prompt_vector', 'VECTOR', 'HNSW', '6', 'TYPE', 'FLOAT32', 'DIM', '384', 'DISTANCE_METRIC', 'COSINE',
      'response_text', 'TEXT'
    );
    console.log('✅ Created Redis Search Index "idx:llm_cache"');
  } catch (e: any) {
    if (e.message.includes('Index already exists')) {
      // This is fine, it just means we restarted the server
      console.log('ℹ️  Redis Index already exists');
    } else {
      console.error('❌ Failed to create Redis Index:', e);
    }
  }
}

// 3. Cleanup Function (Graceful Shutdown)
export async function closeRedis() {
  await redis.quit();
}

export async function findSimilar(vector: Array<number>): Promise<any> {
  try {
    // Convert the vector to a Float32Array and then to a Buffer
    const floatArray = new Float32Array(vector);
    const blob = Buffer.from(floatArray.buffer);

    //query results using the search function, at index llm cache
    // notice that there is a score column, this acts as a temp store that exists for milliseconds only
    const rawResult = await redis.call(
      'FT.SEARCH',
      'idx:llm_cache',
      `*=>[KNN 1 @prompt_vector $BLOB AS score]`,
      'PARAMS', '2',
      'BLOB', blob,
      'RETURN', '3', 'response_text', 'model', 'score',
      'DIALECT', '2'
    ) as any[];

    // rawResult format: [count, key, [field1, val1, field2, val2, ...]]
    if (!rawResult || rawResult[0] === 0) return null;

    // The first result is at index 2 (index 0 is count, index 1 is key)
    // But wait, with DIALECT 2, it returns: [count, key1, [fields1], key2, [fields2]...]
    // So for 1 result: [1, "key", ["response_text", "text", "score", "0.01"]]

    const fields = rawResult[2] as string[];

    // Parse fields array into an object
    const resultObj: any = {};
    for (let i = 0; i < fields.length; i += 2) {
      resultObj[fields[i]] = fields[i + 1];
    }

    const score = parseFloat(resultObj.score);

    // Check threshold (0.05 similarity distance)
    if (score <= 0.15) {
      return {
        response_text: resultObj.response_text,
        model: resultObj.model,
        score: score
      };
    } else {
      return null
    }

  } catch (error) {
    console.error("Redis Search Error:", error);
    return null;
  }
}

// save cache to redis
export async function saveToCache(prompt_text: string, prompt_vector: Array<number>, response_text: string, model: string, ttl_seconds: number): Promise<any> {
  const id = crypto.randomUUID(); //creates a cache entry id
  const float32 = new Float32Array(prompt_vector); // create var to store prompt vector to a float array to later change types into blob
  const blob = Buffer.from(float32.buffer); // conver the vector to a blob, allowing it to be proccessed by redis

  try {
    const pipeline = redis.pipeline();
    pipeline.hset(`cache:entry:${id}`, {
      id: id,
      prompt_vector: blob,
      prompt_text: prompt_text,
      response_text: response_text,
      model: model,
    });

    pipeline.expire(`cache:entry:${id}`, ttl_seconds || 604800);

    await pipeline.exec();
  } catch (error) {
    console.log(error)
    return error
  }
}
