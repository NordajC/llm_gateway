import { pipeline } from '@xenova/transformers';
import { parentPort } from 'node:worker_threads';

let extractor: any = null; // singleton pattern - only allows 1 instance of the extractor at a time
const model = 'Xenova/all-MiniLM-L6-v2';

export interface WorkerMessage {
    id : string,
    text: string
}

parentPort?.on('message', async (message: WorkerMessage) => {
    // checks if message object is there and if not just stops function and returns
    if (!message) return;

    try {
        // checks if extracter has already been initialised and if not then intialises pipeline
        if (extractor === null) {
            extractor = await pipeline('feature-extraction', model);
        }

        const res = await extractor(message.text, { pooling: 'mean', normalize: true });

        // 3. FIX: Use Array.from() 
        const vector = Array.from(res.data);

        // 4. Send Success
        parentPort?.postMessage({
            status: 'success',
            id: message.id,
            vector: vector
        });

    } catch (error) {
        // 5. FIX: Send Error with ID so we know who failed
        parentPort?.postMessage({
            status: 'error',
            id: message.id, 
            error: error
        });
    }
});