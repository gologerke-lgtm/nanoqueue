const { performance } = require('perf_hooks');
const { NanoQueue } = require('./index');

const N = 25_000;
const q = new NanoQueue();
const t0 = performance.now();
for (let i = 0; i < N; i++) {
  q.enqueue('task', { i }, { priority: i % 10 });
}
const t1 = performance.now();
console.log(`Priority Enqueue: ${Math.round(N / ((t1 - t0) / 1000)).toLocaleString()} jobs/sec`);
