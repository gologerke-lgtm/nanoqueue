#!/usr/bin/env node
const { NanoQueue } = require('../index');

const [, , dbFile, cmd, type, jsonPayload, priority] = process.argv;
if (!dbFile || !cmd || dbFile === '--help') {
  console.log(`
NanoQueue v1.0.0 - Zero-Dependency Persistent Priority & Dead-Letter Queue

Usage:
  nanoqueue <queue.json> push <type> '<jsonPayload>' [priority]
  nanoqueue <queue.json> stats
  nanoqueue <queue.json> dlq
`);
  process.exit(0);
}

const q = new NanoQueue({ filePath: dbFile });
if (cmd === 'push') {
  const job = q.enqueue(type, jsonPayload ? JSON.parse(jsonPayload) : {}, { priority: Number(priority || 0) });
  console.log(`Enqueued job ${job.id} (priority=${job.priority})`);
} else if (cmd === 'stats') {
  console.log(JSON.stringify(q.stats(), null, 2));
} else if (cmd === 'dlq') {
  console.log(JSON.stringify(q.dlq, null, 2));
}
