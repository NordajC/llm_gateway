import { findSimilar, redis, initRedis, closeRedis } from '../src/lib/cache';

async function main() {
    await initRedis();

    // 1. Create Index (if not exists) - simplifying for test
    try {
        await redis.call(
            'FT.CREATE', 'idx:llm_cache',
            'ON', 'HASH',
            'PREFIX', '1', 'llm:',
            'SCHEMA',
            'prompt_vector', 'VECTOR', 'HNSW', '6', 'TYPE', 'FLOAT32', 'DIM', '4', 'DISTANCE_METRIC', 'COSINE',
            'response_text', 'TEXT'
        );
        console.log('Created index');
    } catch (e: any) {
        if (e.message.includes('Index already exists')) {
            console.log('Index already exists');
        } else {
            console.error('Error creating index:', e);
        }
    }

    // 2. Insert a dummy record
    // Vector of 4 dimensions for testing
    const testVector = [0.1, 0.1, 0.1, 0.1];
    const float32 = new Float32Array(testVector);
    const blob = Buffer.from(float32.buffer);

    await redis.hset('llm:test', {
        prompt_vector: blob,
        response_text: 'Test Response',
        score: 1.0 // Dummy field
    });
    console.log('Inserted test record');

    // 3. Search with similar vector (exact match)
    console.log('Searching with exact match...');
    const result1 = await findSimilar(testVector);
    console.log('Result 1 (Expect match):', result1);

    // 4. Search with dissimilar vector
    // [1, 0, 0, 0] vs [0.1, 0.1, 0.1, 0.1] -> Cosine distance will be high
    console.log('Searching with dissimilar vector...');
    const dissimilarVector = [0.9, -0.9, 0.5, -0.5];
    const result2 = await findSimilar(dissimilarVector);
    console.log('Result 2 (Expect null):', result2);

    await closeRedis();
}

main().catch(console.error);
