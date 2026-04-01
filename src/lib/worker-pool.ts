import { Worker } from 'worker_threads';
import path, { resolve } from 'path';
import crypto from 'crypto'; //makes ID
import { rejects } from 'assert';

interface TaskPromise {
    resolve: (value: number[]) => void;
    reject: (reason?: any) => void;
}

class WorkerPool {
    // declaring fields of workerpool
    private worker: Worker;
    private pendingRequests: Map<String, TaskPromise> // maps each pending request with the promise of the task and its ID

    //creating constructor that creates a new worker form our embedding worker
    constructor() {
        this.worker = new Worker(path.join(__dirname, '../workers/embeddings.ts'), {
            execArgv: ['-r', 'ts-node/register']
        });
        this.pendingRequests = new Map();

        //create a listener to check if incoming request is 
        this.worker.on('message', (message: any) => {
            const { id, status, vector, error } = message;
            const task = this.pendingRequests.get(id);

            if (!task) return;

            if (status === 'success') {
                task?.resolve(vector);
            } else {
                task?.reject(error);
            }
            this.pendingRequests.delete(id); // Clean up the ticket
        });
    }

    public getEmbedding(text: string): Promise<number[]> {
        const id = crypto.randomUUID();

        return new Promise<number[]>((resolve, reject) => {
            try {
                this.pendingRequests.set(id, { resolve, reject })

                this.worker.postMessage({
                    id: id,
                    text: text
                })
            } catch (error) {
                reject(error)
                this.pendingRequests.delete(id);
            }
        })
    }
}



// Export the Single Instance
export const workerPool = new WorkerPool();