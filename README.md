# NanoQueue v1.0.0

Zero-dependency persistent Node.js priority job queue, worker concurrency pool, and dead-letter queue (DLQ).

## Features
- **Priority & Delayed Scheduling:** Executes high-priority jobs first and supports `delayMs` deferred execution.
- **Atomic Disk Persistence:** Snapshots pending and dead-letter queues via `.tmp` atomic rename for crash recovery.
- **Automatic Retries & Dead-Letter Queue:** Retries transient failures and isolates exhausted jobs with error diagnostics.

## Quick Start
    node bin/nanoqueue.js ./jobs.json push send-email '{"to":"dev@example.com"}' 10
    node bin/nanoqueue.js ./jobs.json stats
    npm test && npm run bench
