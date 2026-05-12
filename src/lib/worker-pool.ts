import { Worker } from 'worker_threads';
import path from 'path';
import crypto from 'crypto'; //makes ID

interface TaskPromise {
    resolve: (value: number[]) => void;
    reject: (reason?: any) => void;
}

class WorkerPool {
    // declaring fields of workerpool
    private worker!: Worker;
    private pendingRequests: Map<string, TaskPromise> // maps each pending request with the promise of the task and its ID

    //creating constructor that creates a new worker form our embedding worker
    constructor() {
        this.pendingRequests = new Map();
        this.initWorker();
    }

    private initWorker() {
        const isProd = process.env.NODE_ENV === 'production';
        const workerPath = isProd
            ? path.join(__dirname, '../workers/embeddings.js')
            : path.join(__dirname, '../workers/embeddings.ts');

        this.worker = new Worker(workerPath, {
            execArgv: isProd ? [] : ['-r', 'ts-node/register']
        });

        //listener to check if incoming request is 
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

        //listener to check for errors
        this.worker.on('error', (err) => {

            this.pendingRequests.forEach(element => {
                element.reject(new Error("Worker crashed unexpectedly"))
            });
            
            console.error("Worker emitted an error:", err);
        })

        this.worker.on('exit', (code) => {
            // 1. Log the appropriate message
            if (code !== 0) {
                console.error(`Worker crashed with exit code: ${code}`);
            } else {
                console.warn(`Worker exited unexpectedly with code 0 (clean shutdown)`);
            }

            // 2. Clean up hanging requests (Runs every time!)
            this.pendingRequests.forEach(element => {
                element.reject(new Error("Worker thread died unexpectedly. Please retry."));
            });
            this.pendingRequests.clear();

            // 3. Self-Heal (Runs every time!)
            console.log("Rebooting worker thread...");
            this.initWorker();
        })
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