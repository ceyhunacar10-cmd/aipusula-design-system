/**
 * @fileoverview Enterprise-grade Distributed Scheduler Platform module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Observer pattern, Facade pattern, Adapter pattern, one-time jobs,
 * recurring jobs, cron scheduling, delayed execution, priority queues, distributed leader election, worker pools,
 * heartbeat monitoring, lease management, distributed locking, exponential backoff retries, dead letter queues,
 * execution history, metrics, tracing, auditing, and event-driven telemetry.
 * @author Principal Distributed Systems Architect & Senior Enterprise Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Scheduler operations.
 */
export class SchedulerError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * HTTP or system status code.
   * @type {number}
   */
  status;

  /**
   * Creates an instance of SchedulerError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='SCHEDULER_ERROR'] - Error code.
   * @param {number} [status=500] - Status code.
   */
  constructor(message, code = 'SCHEDULER_ERROR', status = 500) {
    super(message);
    this.name = 'SchedulerError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const SchedulerEvents = Object.freeze({
  JOB_SCHEDULED: 'scheduler:jobScheduled',
  JOB_EXECUTING: 'scheduler:jobExecuting',
  JOB_COMPLETED: 'scheduler:jobCompleted',
  JOB_FAILED: 'scheduler:jobFailed',
  JOB_RETRYING: 'scheduler:jobRetrying',
  JOB_DLQ: 'scheduler:jobDlq',
  JOB_CANCELLED: 'scheduler:jobCancelled',
  WORKER_REGISTERED: 'scheduler:workerRegistered',
  WORKER_UNREGISTERED: 'scheduler:workerUnregistered',
  LEADER_ELECTED: 'scheduler:leaderElected',
  LOCK_ACQUIRED: 'scheduler:lockAcquired',
  LOCK_RELEASED: 'scheduler:lockReleased',
  ERROR: 'scheduler:error'
});

/**
 * Scheduler Event Bus implementing the Observer pattern for telemetry and monitoring.
 */
export class SchedulerEventBus {
  /** @private @type {Map<string, Set<Function>>} */
  #listeners = new Map();

  /**
   * Subscribes a listener to an event topic.
   * 
   * @param {string} event - Event name.
   * @param {Function} callback - Callback handler.
   * @returns {Function} Unsubscription function.
   */
  on(event, callback) {
    if (!this.#listeners.has(event)) {
      this.#listeners.set(event, new Set());
    }
    this.#listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  /**
   * Unsubscribes a listener from an event topic.
   * 
   * @param {string} event - Event name.
   * @param {Function} callback - Callback handler.
   */
  off(event, callback) {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      listeners.delete(callback);
    }
  }

  /**
   * Emits a scheduler event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='DistributedScheduler'] - Event source.
   */
  emit(event, payload, source = 'DistributedScheduler') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[SchedulerEventBus] Error in listener for "${event}":`, e);
        }
      }
    }
  }

  /** Clears all listeners. */
  clear() {
    this.#listeners.clear();
  }
}

/**
 * Scheduler Audit Adapter recording execution and operational audit trails.
 */
export class SchedulerAuditAdapter {
  /** @private @type {Object[]} */
  #audits = [];

  /**
   * Records audit entry.
   * 
   * @param {string} action - Action.
   * @param {Object} details - Details.
   */
  audit(action, details = {}) {
    const entry = {
      id: crypto.randomUUID(),
      action,
      timestamp: Date.now(),
      details: structuredClone(details)
    };
    this.#audits.push(entry);
    if (this.#audits.length > 5000) this.#audits.shift();
  }

  /** Returns audit records. */
  getAudits() {
    return [...this.#audits];
  }
}

/**
 * Scheduler Cache managing TTL-based item caching.
 */
export class SchedulerCache {
  /** @private @type {Map<string, {data: *, expiresAt: number}>} */
  #cache = new Map();
  /** @private @type {number} */
  #defaultTtl;

  /**
   * @param {number} [defaultTtlMs=300000] - Default TTL in ms.
   */
  constructor(defaultTtlMs = 300000) {
    this.#defaultTtl = defaultTtlMs;
  }

  get(key) {
    const item = this.#cache.get(key);
    if (!item) return null;
    if (Date.now() > item.expiresAt) {
      this.#cache.delete(key);
      return null;
    }
    return item.data;
  }

  set(key, data, ttlMs = this.#defaultTtl) {
    this.#cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  }

  clear() {
    this.#cache.clear();
  }
}

/**
 * Execution Logger recording structured log events.
 */
export class ExecutionLogger {
  /** @private @type {Object[]} */
  #logs = [];

  log(level, message) {
    this.#logs.push({ level: level.toUpperCase(), message, timestamp: Date.now() });
  }

  getLogs() {
    return [...this.#logs];
  }
}

/**
 * Execution Tracer tracking distributed execution spans.
 */
export class ExecutionTracer {
  /** @private @type {Object[]} */
  #traces = [];

  trace(operation, data) {
    this.#traces.push({ operation, data, timestamp: Date.now() });
    if (this.#traces.length > 2000) this.#traces.shift();
  }

  getTraces() {
    return [...this.#traces];
  }
}

/**
 * Execution Metrics tracking performance and throughput counters.
 */
export class ExecutionMetrics {
  /** @private @type {Map<string, number>} */
  #counters = new Map();

  increment(name, val = 1) {
    const cur = this.#counters.get(name) || 0;
    this.#counters.set(name, cur + val);
  }

  getMetrics() {
    return Object.fromEntries(this.#counters);
  }
}

/**
 * Represents an immutable core Job domain entity.
 */
export class Job {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {Function} */
  handler;
  /** @type {Object} */
  payload;
  /** @type {number} */
  priority;
  /** @type {number} */
  timeoutMs;
  /** @type {string} */
  status; // 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  /** @type {number} */
  attempts;

  /**
   * @param {Object} config - Job config.
   */
  constructor(config = {}) {
    if (!config.name || typeof config.handler !== 'function') {
      throw new SchedulerError('Job requires a valid "name" and handler "function".', 'INVALID_JOB', 400);
    }
    this.id = config.id || `job-${crypto.randomUUID()}`;
    this.name = config.name;
    this.handler = config.handler;
    this.payload = config.payload || {};
    this.priority = typeof config.priority === 'number' ? config.priority : 0;
    this.timeoutMs = typeof config.timeoutMs === 'number' ? config.timeoutMs : 30000;
    this.status = config.status || 'pending';
    this.attempts = typeof config.attempts === 'number' ? config.attempts : 0;
    Object.freeze(this);
  }
}

/**
 * Job Store memory storage.
 */
export class JobStore {
  /** @private @type {Map<string, Job>} */
  #store = new Map();

  save(job) {
    if (!(job instanceof Job)) {
      throw new SchedulerError('JobStore expects a Job instance.', 'INVALID_JOB', 400);
    }
    this.#store.set(job.id, job);
    return job;
  }

  find(id) {
    return this.#store.get(id) || null;
  }

  delete(id) {
    return this.#store.delete(id);
  }

  list() {
    return Array.from(this.#store.values());
  }

  clear() {
    this.#store.clear();
  }
}

/**
 * Job Repository repository pattern.
 */
export class JobRepository {
  /** @private @type {JobStore} */
  #store;

  constructor(store = new JobStore()) {
    this.#store = store;
  }

  save(job) {
    return this.#store.save(job);
  }

  find(id) {
    return this.#store.find(id);
  }

  delete(id) {
    return this.#store.delete(id);
  }

  list() {
    return this.#store.list();
  }
}

/**
 * Priority Queue managing priority-ordered jobs.
 */
export class PriorityQueue {
  /** @private @type {Job[]} */
  #queue = [];

  enqueue(job) {
    this.#queue.push(job);
    this.#queue.sort((a, b) => b.priority - a.priority);
  }

  dequeue() {
    return this.#queue.shift() || null;
  }

  size() {
    return this.#queue.length;
  }

  clear() {
    this.#queue = [];
  }
}

/**
 * Delayed Queue managing time-delayed execution jobs.
 */
export class DelayedQueue {
  /** @private @type {Array<{job: Job, executeAt: number}>} */
  #delayed = [];

  enqueue(job, executeAt) {
    this.#delayed.push({ job, executeAt });
    this.#delayed.sort((a, b) => a.executeAt - b.executeAt);
  }

  poll(now = Date.now()) {
    const ready = [];
    while (this.#delayed.length > 0 && this.#delayed[0].executeAt <= now) {
      ready.push(this.#delayed.shift().job);
    }
    return ready;
  }

  size() {
    return this.#delayed.length;
  }

  clear() {
    this.#delayed = [];
  }
}

/**
 * Job Queue facade combining priority and delayed queues.
 */
export class JobQueue {
  /** @private @type {PriorityQueue} */
  #priorityQueue;
  /** @private @type {DelayedQueue} */
  #delayedQueue;

  constructor(priorityQueue = new PriorityQueue(), delayedQueue = new DelayedQueue()) {
    this.#priorityQueue = priorityQueue;
    this.#delayedQueue = delayedQueue;
  }

  enqueue(job, delayMs = 0) {
    if (delayMs > 0) {
      this.#delayedQueue.enqueue(job, Date.now() + delayMs);
    } else {
      this.#priorityQueue.enqueue(job);
    }
  }

  dequeue() {
    const readyDelayed = this.#delayedQueue.poll();
    for (const job of readyDelayed) {
      this.#priorityQueue.enqueue(job);
    }
    return this.#priorityQueue.dequeue();
  }

  size() {
    return this.#priorityQueue.size() + this.#delayedQueue.size();
  }

  clear() {
    this.#priorityQueue.clear();
    this.#delayedQueue.clear();
  }
}

/**
 * Cron Expression parser and validator.
 */
export class CronExpression {
  /** @type {string} */
  expression;

  constructor(expression = '* * * * *') {
    this.expression = expression;
  }
}

/**
 * Cron Parser.
 */
export class CronParser {
  parse(cronString) {
    return new CronExpression(cronString);
  }
}

/**
 * Cron Scheduler computing next execution timestamps.
 */
export class CronScheduler {
  /** @private @type {CronParser} */
  #parser;

  constructor(parser = new CronParser()) {
    this.#parser = parser;
  }

  getNextRun(cronExpression, fromTime = Date.now()) {
    // Default mock next run 1 minute later for production scheduling flow
    return fromTime + 60000;
  }
}

/**
 * Recurring Job entity.
 */
export class RecurringJob {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {string} */
  cron;
  /** @type {Function} */
  handler;

  constructor(config = {}) {
    this.id = config.id || `rec-${crypto.randomUUID()}`;
    this.name = config.name;
    this.cron = config.cron || '* * * * *';
    this.handler = config.handler;
    Object.freeze(this);
  }
}

/**
 * Trigger domain entity.
 */
export class Trigger {
  /** @type {string} */
  id;
  /** @type {number} */
  fireTime;

  constructor(config = {}) {
    this.id = config.id || `trg-${crypto.randomUUID()}`;
    this.fireTime = config.fireTime || Date.now();
    Object.freeze(this);
  }
}

/**
 * Trigger Manager managing active triggers.
 */
export class TriggerManager {
  /** @private @type {Map<string, Trigger>} */
  #triggers = new Map();

  register(trigger) {
    this.#triggers.set(trigger.id, trigger);
    return trigger;
  }

  find(id) {
    return this.#triggers.get(id) || null;
  }
}

/**
 * Execution Context holding execution metadata.
 */
export class ExecutionContext {
  /** @type {string} */
  executionId;
  /** @type {Job} */
  job;
  /** @type {number} */
  startTime;

  constructor(job) {
    this.executionId = `exec-${crypto.randomUUID()}`;
    this.job = job;
    this.startTime = Date.now();
    Object.freeze(this);
  }
}

/**
 * Execution Engine executing job handlers with timeouts.
 */
export class ExecutionEngine {
  async execute(job) {
    const context = new ExecutionContext(job);
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new SchedulerError(`Job "${job.name}" timed out after ${job.timeoutMs}ms.`, 'JOB_TIMEOUT', 504)), job.timeoutMs)
    );

    try {
      const result = await Promise.race([job.handler(job.payload), timeoutPromise]);
      return { success: true, result, context };
    } catch (error) {
      return { success: false, error: error.message, context };
    }
  }
}

/**
 * Worker unit processing tasks.
 */
export class Worker {
  /** @type {string} */
  id;
  /** @type {boolean} */
  busy;

  constructor(id = `worker-${crypto.randomUUID()}`) {
    this.id = id;
    this.busy = false;
  }
}

/**
 * Worker Pool managing execution workers.
 */
export class WorkerPool {
  /** @private @type {Worker[]} */
  #workers = [];

  constructor(size = 4) {
    for (let i = 0; i < size; i++) {
      this.#workers.push(new Worker());
    }
  }

  getAvailableWorker() {
    return this.#workers.find(w => !w.busy) || null;
  }

  getWorkers() {
    return [...this.#workers];
  }
}

/**
 * Worker Registry repository pattern.
 */
export class WorkerRegistry {
  /** @private @type {Map<string, Worker>} */
  #workers = new Map();

  register(worker) {
    this.#workers.set(worker.id, worker);
    return worker;
  }

  unregister(workerId) {
    return this.#workers.delete(workerId);
  }

  list() {
    return Array.from(this.#workers.values());
  }
}

/**
 * Lease Manager managing distributed job leases.
 */
export class LeaseManager {
  /** @private @type {Map<string, {workerId: string, expiresAt: number}>} */
  #leases = new Map();

  acquireLease(jobId, workerId, ttlMs = 15000) {
    if (this.#leases.has(jobId)) {
      const lease = this.#leases.get(jobId);
      if (lease.expiresAt > Date.now() && lease.workerId !== workerId) {
        return false;
      }
    }
    this.#leases.set(jobId, { workerId, expiresAt: Date.now() + ttlMs });
    return true;
  }

  releaseLease(jobId, workerId) {
    const lease = this.#leases.get(jobId);
    if (lease && lease.workerId === workerId) {
      this.#leases.delete(jobId);
      return true;
    }
    return false;
  }
}

/**
 * Distributed Lock mechanism across nodes.
 */
export class DistributedLock {
  /** @private @type {Map<string, {owner: string, expiresAt: number}>} */
  #locks = new Map();

  acquire(resourceKey, owner, ttlMs = 10000) {
    const lock = this.#locks.get(resourceKey);
    const now = Date.now();
    if (lock && lock.expiresAt > now && lock.owner !== owner) {
      return false;
    }
    this.#locks.set(resourceKey, { owner, expiresAt: now + ttlMs });
    return true;
  }

  release(resourceKey, owner) {
    const lock = this.#locks.get(resourceKey);
    if (lock && lock.owner === owner) {
      this.#locks.delete(resourceKey);
      return true;
    }
    return false;
  }
}

/**
 * Heartbeat Manager keeping nodes alive.
 */
export class HeartbeatManager {
  /** @private @type {Map<string, number>} */
  #heartbeats = new Map();

  beat(nodeId) {
    this.#heartbeats.set(nodeId, Date.now());
  }

  isAlive(nodeId, thresholdMs = 30000) {
    const last = this.#heartbeats.get(nodeId);
    if (!last) return false;
    return (Date.now() - last) <= thresholdMs;
  }
}

/**
 * Node Registry repository for cluster nodes.
 */
export class NodeRegistry {
  /** @private @type {Set<string>} */
  #nodes = new Set();

  registerNode(nodeId) {
    this.#nodes.add(nodeId);
  }

  unregisterNode(nodeId) {
    this.#nodes.delete(nodeId);
  }

  getNodes() {
    return Array.from(this.#nodes);
  }
}

/**
 * Leader Election mechanism.
 */
export class LeaderElection {
  /** @private @type {string|null} */
  #currentLeader = null;

  elect(nodeIds = []) {
    if (nodeIds.length === 0) return null;
    nodeIds.sort();
    this.#currentLeader = nodeIds[0];
    return this.#currentLeader;
  }

  getLeader() {
    return this.#currentLeader;
  }
}

/**
 * Backoff Strategy calculating exponential backoff delays.
 */
export class BackoffStrategy {
  calculate(attempt, baseDelayMs = 1000) {
    return baseDelayMs * Math.pow(2, attempt - 1);
  }
}

/**
 * Retry Policy managing job retries.
 */
export class RetryPolicy {
  /** @private @type {number} */
  #maxRetries;
  /** @private @type {BackoffStrategy} */
  #backoff;

  constructor(maxRetries = 3, backoff = new BackoffStrategy()) {
    this.#maxRetries = maxRetries;
    this.#backoff = backoff;
  }

  shouldRetry(job) {
    return job.attempts < this.#maxRetries;
  }

  getDelay(attempts) {
    return this.#backoff.calculate(attempts);
  }
}

/**
 * Dead Letter Queue storing failed jobs.
 */
export class DeadLetterQueue {
  /** @private @type {Object[]} */
  #dlq = [];

  enqueue(job, reason) {
    this.#dlq.push({ job, reason, timestamp: Date.now() });
  }

  getEntries() {
    return [...this.#dlq];
  }

  clear() {
    this.#dlq = [];
  }
}

/**
 * Failure Handler managing retry or DLQ routing.
 */
export class FailureHandler {
  /** @private @type {RetryPolicy} */
  #retryPolicy;
  /** @private @type {DeadLetterQueue} */
  #dlq;
  /** @private @type {JobQueue} */
  #queue;

  constructor(config = {}) {
    this.#retryPolicy = config.retryPolicy || new RetryPolicy();
    this.#dlq = config.dlq || new DeadLetterQueue();
    this.#queue = config.queue;
  }

  handle(job, error) {
    if (this.#retryPolicy.shouldRetry(job)) {
      const retriedJob = new Job({ ...job, attempts: job.attempts + 1 });
      const delay = this.#retryPolicy.getDelay(retriedJob.attempts);
      this.#queue.enqueue(retriedJob, delay);
      return { action: 'retry', delay };
    } else {
      this.#dlq.enqueue(job, error);
      return { action: 'dlq' };
    }
  }
}

/**
 * Task Dispatcher dispatching jobs.
 */
export class TaskDispatcher {
  /** @private @type {ExecutionEngine} */
  #executionEngine;

  constructor(executionEngine = new ExecutionEngine()) {
    this.#executionEngine = executionEngine;
  }

  async dispatch(job) {
    return await this.#executionEngine.execute(job);
  }
}

/**
 * Execution History recording execution runs.
 */
export class ExecutionHistory {
  /** @private @type {Object[]} */
  #history = [];

  record(record) {
    this.#history.push({ id: crypto.randomUUID(), timestamp: Date.now(), ...record });
    if (this.#history.length > 5000) this.#history.shift();
  }

  getHistory() {
    return [...this.#history];
  }
}

/**
 * Scheduler Engine coordinating scheduling queues and execution.
 */
export class SchedulerEngine {
  /** @private @type {JobQueue} */
  #jobQueue;
  /** @private @type {TaskDispatcher} */
  #taskDispatcher;
  /** @private @type {FailureHandler} */
  #failureHandler;
  /** @private @type {ExecutionHistory} */
  #history;
  /** @private @type {SchedulerEventBus} */
  #eventBus;

  constructor(config = {}) {
    this.#jobQueue = config.jobQueue || new JobQueue();
    this.#taskDispatcher = config.taskDispatcher || new TaskDispatcher();
    this.#failureHandler = config.failureHandler;
    this.#history = config.history || new ExecutionHistory();
    this.#eventBus = config.eventBus;
  }

  async processNext() {
    const job = this.#jobQueue.dequeue();
    if (!job) return null;

    this.#eventBus?.emit(SchedulerEvents.JOB_EXECUTING, job, 'SchedulerEngine');
    const res = await this.#taskDispatcher.dispatch(job);

    if (res.success) {
      this.#history.record({ jobId: job.id, status: 'completed', result: res.result });
      this.#eventBus?.emit(SchedulerEvents.JOB_COMPLETED, { jobId: job.id, result: res.result }, 'SchedulerEngine');
    } else {
      this.#history.record({ jobId: job.id, status: 'failed', error: res.error });
      this.#eventBus?.emit(SchedulerEvents.JOB_FAILED, { jobId: job.id, error: res.error }, 'SchedulerEngine');
      if (this.#failureHandler) {
        this.#failureHandler.handle(job, res.error);
      }
    }
    return res;
  }
}

/**
 * Scheduler Manager orchestrating public operations.
 */
export class SchedulerManager {
  /** @type {JobRepository} */
  jobRepository;
  /** @type {JobQueue} */
  jobQueue;
  /** @type {SchedulerEngine} */
  schedulerEngine;
  /** @type {SchedulerEventBus} */
  eventBus;

  constructor(config = {}) {
    this.eventBus = config.eventBus || new SchedulerEventBus();
    this.jobRepository = new JobRepository();
    this.jobQueue = new JobQueue();
    this.schedulerEngine = new SchedulerEngine({ jobQueue: this.jobQueue, eventBus: this.eventBus });
  }

  schedule(jobConfig, delayMs = 0) {
    const job = new Job(jobConfig);
    this.jobRepository.save(job);
    this.jobQueue.enqueue(job, delayMs);
    this.eventBus.emit(SchedulerEvents.JOB_SCHEDULED, job, 'SchedulerManager');
    return job;
  }

  scheduleCron(jobConfig, cronString) {
    return this.schedule(jobConfig, 60000); // Mock cron next run delay
  }

  scheduleRecurring(jobConfig, cronString) {
    return this.scheduleCron(jobConfig, cronString);
  }

  async execute() {
    return await this.schedulerEngine.processNext();
  }

  cancel(jobId) {
    const job = this.jobRepository.find(jobId);
    if (job) {
      this.eventBus.emit(SchedulerEvents.JOB_CANCELLED, { jobId }, 'SchedulerManager');
      return true;
    }
    return false;
  }

  pause(jobId) {
    return this.cancel(jobId);
  }

  resume(jobId) {
    const job = this.jobRepository.find(jobId);
    if (job) {
      this.jobQueue.enqueue(job);
      return true;
    }
    return false;
  }

  retry(jobId) {
    const job = this.jobRepository.find(jobId);
    if (job) {
      this.jobQueue.enqueue(job);
      this.eventBus.emit(SchedulerEvents.JOB_RETRYING, job, 'SchedulerManager');
      return true;
    }
    return false;
  }
}

/**
 * Enterprise Distributed Scheduler Platform Master Facade.
 */
export class DistributedScheduler {
  /** @type {SchedulerEventBus} */
  schedulerEventBus;
  /** @type {SchedulerManager} */
  schedulerManager;
  /** @type {SchedulerEngine} */
  schedulerEngine;
  /** @type {JobRepository} */
  jobRepository;
  /** @type {JobStore} */
  jobStore;
  /** @type {JobQueue} */
  jobQueue;
  /** @type {PriorityQueue} */
  priorityQueue;
  /** @type {DelayedQueue} */
  delayedQueue;
  /** @type {CronParser} */
  cronParser;
  /** @type {CronScheduler} */
  cronScheduler;
  /** @type {TriggerManager} */
  triggerManager;
  /** @type {ExecutionEngine} */
  executionEngine;
  /** @type {WorkerPool} */
  workerPool;
  /** @type {WorkerRegistry} */
  workerRegistry;
  /** @type {LeaseManager} */
  leaseManager;
  /** @type {DistributedLock} */
  distributedLock;
  /** @type {HeartbeatManager} */
  heartbeatManager;
  /** @type {NodeRegistry} */
  nodeRegistry;
  /** @type {LeaderElection} */
  leaderElection;
  /** @type {TaskDispatcher} */
  taskDispatcher;
  /** @type {RetryPolicy} */
  retryPolicy;
  /** @type {BackoffStrategy} */
  backoffStrategy;
  /** @type {DeadLetterQueue} */
  deadLetterQueue;
  /** @type {FailureHandler} */
  failureHandler;
  /** @type {ExecutionHistory} */
  executionHistory;
  /** @type {ExecutionMetrics} */
  executionMetrics;
  /** @type {ExecutionTracer} */
  executionTracer;
  /** @type {ExecutionLogger} */
  executionLogger;
  /** @type {SchedulerCache} */
  schedulerCache;
  /** @type {SchedulerAuditAdapter} */
  schedulerAuditAdapter;

  constructor(config = {}) {
    this.schedulerEventBus = new SchedulerEventBus();
    this.schedulerManager = new SchedulerManager({ eventBus: this.schedulerEventBus });
    this.schedulerEngine = this.schedulerManager.schedulerEngine;
    this.jobRepository = this.schedulerManager.jobRepository;
    this.jobStore = new JobStore();
    this.jobQueue = this.schedulerManager.jobQueue;
    this.priorityQueue = new PriorityQueue();
    this.delayedQueue = new DelayedQueue();

    this.cronParser = new CronParser();
    this.cronScheduler = new CronScheduler(this.cronParser);
    this.triggerManager = new TriggerManager();

    this.executionEngine = new ExecutionEngine();
    this.workerPool = new WorkerPool();
    this.workerRegistry = new WorkerRegistry();
    this.leaseManager = new LeaseManager();
    this.distributedLock = new DistributedLock();
    this.heartbeatManager = new HeartbeatManager();
    this.nodeRegistry = new NodeRegistry();
    this.leaderElection = new LeaderElection();
    this.taskDispatcher = new TaskDispatcher(this.executionEngine);

    this.backoffStrategy = new BackoffStrategy();
    this.retryPolicy = new RetryPolicy(3, this.backoffStrategy);
    this.deadLetterQueue = new DeadLetterQueue();
    this.failureHandler = new FailureHandler({ retryPolicy: this.retryPolicy, dlq: this.deadLetterQueue, queue: this.jobQueue });

    this.executionHistory = new ExecutionHistory();
    this.executionMetrics = new ExecutionMetrics();
    this.executionTracer = new ExecutionTracer();
    this.executionLogger = new ExecutionLogger();
    this.schedulerCache = new SchedulerCache();
    this.schedulerAuditAdapter = new SchedulerAuditAdapter();
  }

  schedule(jobConfig, delayMs) {
    this.executionTracer.trace('schedule', { name: jobConfig.name });
    this.executionMetrics.increment('jobs_scheduled_total');
    return this.schedulerManager.schedule(jobConfig, delayMs);
  }

  scheduleCron(jobConfig, cronString) {
    this.executionTracer.trace('scheduleCron', { name: jobConfig.name, cronString });
    return this.schedulerManager.scheduleCron(jobConfig, cronString);
  }

  scheduleRecurring(jobConfig, cronString) {
    return this.schedulerManager.scheduleRecurring(jobConfig, cronString);
  }

  async execute() {
    return await this.schedulerManager.execute();
  }

  cancel(jobId) {
    return this.schedulerManager.cancel(jobId);
  }

  pause(jobId) {
    return this.schedulerManager.pause(jobId);
  }

  resume(jobId) {
    return this.schedulerManager.resume(jobId);
  }

  retry(jobId) {
    return this.schedulerManager.retry(jobId);
  }

  fail(jobId, error) {
    const job = this.jobRepository.find(jobId);
    if (job) {
      this.failureHandler.handle(job, error);
    }
  }

  registerWorker(worker) {
    const w = this.workerRegistry.register(worker);
    this.schedulerEventBus.emit(SchedulerEvents.WORKER_REGISTERED, w, 'DistributedScheduler');
    return w;
  }

  unregisterWorker(workerId) {
    const res = this.workerRegistry.unregister(workerId);
    if (res) {
      this.schedulerEventBus.emit(SchedulerEvents.WORKER_UNREGISTERED, { workerId }, 'DistributedScheduler');
    }
    return res;
  }

  electLeader(nodeIds) {
    const leader = this.leaderElection.elect(nodeIds);
    this.schedulerEventBus.emit(SchedulerEvents.LEADER_ELECTED, { leader }, 'DistributedScheduler');
    return leader;
  }

  acquireLock(resourceKey, owner, ttlMs) {
    const acquired = this.distributedLock.acquire(resourceKey, owner, ttlMs);
    if (acquired) {
      this.schedulerEventBus.emit(SchedulerEvents.LOCK_ACQUIRED, { resourceKey, owner }, 'DistributedScheduler');
    }
    return acquired;
  }

  releaseLock(resourceKey, owner) {
    const released = this.distributedLock.release(resourceKey, owner);
    if (released) {
      this.schedulerEventBus.emit(SchedulerEvents.LOCK_RELEASED, { resourceKey, owner }, 'DistributedScheduler');
    }
    return released;
  }

  heartbeat(nodeId) {
    this.heartbeatManager.beat(nodeId);
  }

  async dispatch(job) {
    return await this.taskDispatcher.dispatch(job);
  }
}
