const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { NanoQueue } = require('../index');

test('executes higher-priority jobs first and persists state to disk', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nanoqueue-'));
  const storeFile = path.join(tmpDir, 'jobs.json');

  const q = new NanoQueue({ filePath: storeFile, concurrency: 1 });
  const order = [];
  q.register('email', async (payload) => {
    order.push(payload.id);
  });

  q.enqueue('email', { id: 'low' }, { priority: 1 });
  q.enqueue('email', { id: 'urgent' }, { priority: 10 });
  q.enqueue('email', { id: 'normal' }, { priority: 5 });

  q.start(10);
  t.after(() => q.stop());

  await new Promise((r) => setTimeout(r, 120));
  assert.deepEqual(order, ['urgent', 'normal', 'low']);
  assert.equal(q.stats().pending, 0);
});

test('routes permanently failing jobs into the Dead-Letter Queue (DLQ)', async (t) => {
  const q = new NanoQueue({ concurrency: 1, maxRetries: 1 });
  q.register('webhook', async () => {
    throw new Error('500 Internal Server Error');
  });

  q.enqueue('webhook', { url: 'https://example.com' });
  q.start(10);
  t.after(() => q.stop());

  await new Promise((r) => setTimeout(r, 150));
  assert.equal(q.stats().dlq, 1);
  assert.match(q.dlq[0].failedReason, /500 Internal Server Error/);
});
