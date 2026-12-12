const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class NanoQueue {
  constructor({ filePath = null, concurrency = 2, maxRetries = 2 } = {}) {
    this.filePath = filePath ? path.resolve(filePath) : null;
    this.concurrency = concurrency;
    this.maxRetries = maxRetries;
    this.pending = [];
    this.dlq = [];
    this.activeCount = 0;
    this.handlers = new Map();
    this.running = false;

    if (this.filePath && fs.existsSync(this.filePath)) {
      this._load();
    }
  }

  _persist() {
    if (!this.filePath) return;
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ pending: this.pending, dlq: this.dlq }, null, 2));
    fs.renameSync(tmp, this.filePath);
  }

  _load() {
    const data = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    this.pending = Array.isArray(data.pending) ? data.pending : [];
    this.dlq = Array.isArray(data.dlq) ? data.dlq : [];
  }

  register(type, handler) {
    this.handlers.set(type, handler);
  }

  _insert(job) {
    let lo = 0, hi = this.pending.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const cur = this.pending[mid];
      if (cur.priority > job.priority || (cur.priority === job.priority && cur.runAt <= job.runAt)) lo = mid + 1;
      else hi = mid;
    }
    this.pending.splice(lo, 0, job);
  }

  enqueue(type, payload = {}, { priority = 0, delayMs = 0, maxRetries = this.maxRetries } = {}) {
    const job = {
      id: crypto.randomUUID(),
      type,
      payload,
      priority,
      runAt: Date.now() + delayMs,
      attempts: 0,
      maxRetries,
      createdAt: new Date().toISOString()
    };
    this._insert(job);
    this._persist();
    if (this.running) this._drain();
    return job;
  }

  async _drain() {
    if (!this.running) return;
    while (this.activeCount < this.concurrency) {
      const now = Date.now();
      const idx = this.pending.findIndex((j) => j.runAt <= now);
      if (idx === -1) break;

      const [job] = this.pending.splice(idx, 1);
      this.activeCount++;
      this._execute(job).finally(() => {
        this.activeCount--;
        this._drain();
      });
    }
  }

  async _execute(job) {
    const handler = this.handlers.get(job.type);
    if (!handler) {
      this.dlq.push({ ...job, failedReason: `No handler for "${job.type}"`, failedAt: new Date().toISOString() });
      this._persist();
      return;
    }

    try {
      job.attempts++;
      await handler(job.payload, job);
      this._persist();
    } catch (err) {
      if (job.attempts <= job.maxRetries) {
        job.runAt = Date.now() + 25 * job.attempts;
        this._insert(job);
      } else {
        this.dlq.push({ ...job, failedReason: err.message, failedAt: new Date().toISOString() });
      }
      this._persist();
    }
  }

  start(pollMs = 20) {
    if (this.running) return;
    this.running = true;
    this._timer = setInterval(() => this._drain(), pollMs);
    this._timer.unref();
    this._drain();
  }

  stop() {
    this.running = false;
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  stats() {
    return {
      pending: this.pending.length,
      active: this.activeCount,
      dlq: this.dlq.length
    };
  }
}

module.exports = { NanoQueue };
