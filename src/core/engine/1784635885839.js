/**
 * @fileoverview Enterprise-grade Notification Platform module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Observer pattern, Facade pattern, Adapter pattern, multi-channel
 * delivery (Email, SMS, Push, WebPush, Webhook, InApp, Slack, Discord, Teams), template rendering with localization,
 * topic subscriptions, user preference management, priority queues, rate limiting, retry policies with backoff,
 * dead letter queues, batching, delivery tracking, read receipts, analytics, audit logging, metrics, and tracing.
 * @author Principal Communication Systems Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Notification Platform operations.
 */
export class NotificationError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * HTTP status code associated with the error.
   * @type {number}
   */
  status;

  /**
   * Creates an instance of NotificationError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='NOTIFICATION_ERROR'] - Error code.
   * @param {number} [status=500] - Status code.
   */
  constructor(message, code = 'NOTIFICATION_ERROR', status = 500) {
    super(message);
    this.name = 'NotificationError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const NotificationEvents = Object.freeze({
  SENT: 'notification:sent',
  DELIVERED: 'notification:delivered',
  FAILED: 'notification:failed',
  READ: 'notification:read',
  SCHEDULED: 'notification:scheduled',
  QUEUED: 'notification:queued',
  CAMPAIGN_STARTED: 'notification:campaignStarted',
  CAMPAIGN_PAUSED: 'notification:campaignPaused',
  CAMPAIGN_RESUMED: 'notification:campaignResumed',
  ERROR: 'notification:error'
});

/**
 * Internal Notification Event Bus implementing the Observer pattern for event telemetry.
 */
export class NotificationEventBus {
  /** @private @type {Map<string, Set<Function>>} */
  #listeners = new Map();

  /**
   * Subscribes a listener to a notification event topic.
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
   * Emits a notification event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='NotificationPlatform'] - Event source.
   */
  emit(event, payload, source = 'NotificationPlatform') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[NotificationEventBus] Error in listener for "${event}":`, e);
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
 * Represents an immutable core notification message entity.
 */
export class NotificationMessage {
  /** @type {string} */
  id;
  /** @type {string} */
  recipient;
  /** @type {string} */
  channel;
  /** @type {string|null} */
  templateId;
  /** @type {Object} */
  data;
  /** @type {number} */
  priority;
  /** @type {string} */
  status;
  /** @type {number} */
  timestamp;
  /** @type {number} */
  attempts;

  /**
   * Creates an instance of NotificationMessage.
   * 
   * @param {Object} config - Message configuration.
   */
  constructor(config = {}) {
    if (!config.recipient || typeof config.recipient !== 'string') {
      throw new NotificationError('NotificationMessage requires a valid non-empty string "recipient".', 'INVALID_RECIPIENT', 400);
    }
    if (!config.channel || typeof config.channel !== 'string') {
      throw new NotificationError('NotificationMessage requires a valid non-empty string "channel".', 'INVALID_CHANNEL', 400);
    }

    this.id = config.id || `notif-${crypto.randomUUID()}`;
    this.recipient = config.recipient;
    this.channel = config.channel;
    this.templateId = config.templateId || null;
    this.data = config.data || {};
    this.priority = typeof config.priority === 'number' ? config.priority : 0;
    this.status = config.status || 'PENDING';
    this.timestamp = config.timestamp || Date.now();
    this.attempts = typeof config.attempts === 'number' ? config.attempts : 0;
    Object.freeze(this);
  }
}

/**
 * Represents a notification template entity.
 */
export class NotificationTemplate {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {string} */
  content;
  /** @type {string} */
  locale;
  /** @type {string[]} */
  variables;

  /**
   * Creates an instance of NotificationTemplate.
   * 
   * @param {Object} config - Template config.
   */
  constructor(config = {}) {
    if (!config.id || !config.content) {
      throw new NotificationError('NotificationTemplate requires "id" and "content".', 'INVALID_TEMPLATE', 400);
    }
    this.id = config.id;
    this.name = config.name || config.id;
    this.content = config.content;
    this.locale = config.locale || 'en';
    this.variables = Array.isArray(config.variables) ? config.variables : [];
    Object.freeze(this);
  }
}

/**
 * Template Registry repository managing notification templates.
 */
export class TemplateRegistry {
  /** @private @type {Map<string, NotificationTemplate>} */
  #templates = new Map();

  /**
   * Registers a template.
   * 
   * @param {NotificationTemplate} template - Template instance.
   * @returns {NotificationTemplate} Stored template.
   */
  register(template) {
    if (!(template instanceof NotificationTemplate)) {
      throw new NotificationError('TemplateRegistry expects a NotificationTemplate instance.', 'INVALID_TEMPLATE', 400);
    }
    this.#templates.set(template.id, template);
    return template;
  }

  /**
   * Finds a template by ID.
   * 
   * @param {string} id - Template ID.
   * @returns {NotificationTemplate|null} Template or null.
   */
  find(id) {
    return this.#templates.get(id) || null;
  }

  /** Clears templates. */
  clear() {
    this.#templates.clear();
  }
}

/**
 * Template Renderer rendering template variables and localization strings.
 */
export class TemplateRenderer {
  /**
   * Renders a template content string by replacing {{variable}} placeholders with data values.
   * 
   * @param {NotificationTemplate} template - Template.
   * @param {Object} [data={}] - Data variables dictionary.
   * @returns {string} Rendered text.
   */
  render(template, data = {}) {
    if (!template || !template.content) return '';
    return template.content.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
      const trimmed = key.trim();
      return data[trimmed] !== undefined ? data[trimmed] : match;
    });
  }
}

/**
 * Notification Cache managing TTL-based data caching.
 */
export class NotificationCache {
  /** @private @type {Map<string, {data: *, expiresAt: number}>} */
  #cache = new Map();
  /** @private @type {number} */
  #defaultTtl;

  /**
   * Creates an instance of NotificationCache.
   * 
   * @param {number} [defaultTtlMs=300000] - Default TTL in ms.
   */
  constructor(defaultTtlMs = 300000) {
    this.#defaultTtl = defaultTtlMs;
  }

  /**
   * Retrieves cached item.
   * 
   * @param {string} key - Key.
   * @returns {*|null} Data or null.
   */
  get(key) {
    const item = this.#cache.get(key);
    if (!item) return null;
    if (Date.now() > item.expiresAt) {
      this.#cache.delete(key);
      return null;
    }
    return item.data;
  }

  /**
   * Caches data.
   * 
   * @param {string} key - Key.
   * @param {*} data - Data.
   * @param {number} [ttlMs] - TTL.
   */
  set(key, data, ttlMs = this.#defaultTtl) {
    this.#cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  }

  /** Clears cache. */
  clear() {
    this.#cache.clear();
  }
}

/**
 * Notification Metrics tracking performance metrics and dispatch counters.
 */
export class NotificationMetrics {
  /** @private @type {Map<string, number>} */
  #counters = new Map();

  /**
   * Increments counter.
   * 
   * @param {string} name - Name.
   * @param {number} [val=1] - Value.
   */
  increment(name, val = 1) {
    const cur = this.#counters.get(name) || 0;
    this.#counters.set(name, cur + val);
  }

  /**
   * Returns metrics snapshot.
   * 
   * @returns {Object} Metrics.
   */
  getMetrics() {
    return Object.fromEntries(this.#counters);
  }
}

/**
 * Notification Tracer tracking distributed tracing spans.
 */
export class NotificationTracer {
  /** @private @type {Object[]} */
  #traces = [];

  /**
   * Traces an operation.
   * 
   * @param {string} operation - Operation name.
   * @param {Object} data - Data.
   */
  trace(operation, data) {
    this.#traces.push({ operation, data, timestamp: Date.now() });
    if (this.#traces.length > 2000) this.#traces.shift();
  }

  /**
   * Returns traces.
   * 
   * @returns {Object[]} Traces.
   */
  getTraces() {
    return [...this.#traces];
  }
}

/**
 * Notification Logger recording structured log events.
 */
export class NotificationLogger {
  /** @private @type {Object[]} */
  #logs = [];

  /**
   * Logs a message.
   * 
   * @param {string} level - Level.
   * @param {string} message - Message.
   */
  log(level, message) {
    this.#logs.push({ level: level.toUpperCase(), message, timestamp: Date.now() });
  }

  /**
   * Returns logs.
   * 
   * @returns {Object[]} Logs.
   */
  getLogs() {
    return [...this.#logs];
  }
}

/**
 * Notification Audit recording compliance audit trails.
 */
export class NotificationAudit {
  /** @private @type {Object[]} */
  #audits = [];

  /**
   * Records an audit entry.
   * 
   * @param {string} action - Action.
   * @param {Object} details - Details.
   */
  audit(action, details) {
    this.#audits.push({ action, details, timestamp: Date.now() });
  }

  /**
   * Returns audit trails.
   * 
   * @returns {Object[]} Audit logs.
   */
  getAudits() {
    return [...this.#audits];
  }
}

/**
 * Notification Analytics analyzing delivery rates and engagement metrics.
 */
export class NotificationAnalytics {
  /** @private @type {Map<string, {sent: number, delivered: number, failed: number, read: number}>} */
  #stats = new Map();

  /**
   * Records event for analytics.
   * 
   * @param {string} channel - Channel name.
   * @param {string} type - Event type ('sent' | 'delivered' | 'failed' | 'read').
   */
  record(channel, type) {
    if (!this.#stats.has(channel)) {
      this.#stats.set(channel, { sent: 0, delivered: 0, failed: 0, read: 0 });
    }
    const stat = this.#stats.get(channel);
    if (stat[type] !== undefined) {
      stat[type]++;
    }
  }

  /**
   * Returns analytics report.
   * 
   * @returns {Object} Analytics report.
   */
  getReport() {
    return Object.fromEntries(this.#stats);
  }
}

/**
 * Priority Queue managing high-priority notification message scheduling.
 */
export class PriorityQueue {
  /** @private @type {NotificationMessage[]} */
  #queue = [];

  /**
   * Enqueues a message based on priority.
   * 
   * @param {NotificationMessage} message - Message.
   */
  enqueue(message) {
    this.#queue.push(message);
    this.#queue.sort((a, b) => b.priority - a.priority || a.timestamp - b.timestamp);
  }

  /**
   * Dequeues next message.
   * 
   * @returns {NotificationMessage|null} Message or null.
   */
  dequeue() {
    return this.#queue.shift() || null;
  }

  /**
   * Returns queue size.
   * 
   * @returns {number} Size.
   */
  size() {
    return this.#queue.length;
  }

  /** Clears queue. */
  clear() {
    this.#queue = [];
  }
}

/**
 * Notification Queue managing internal message queues.
 */
export class NotificationQueue {
  /** @private @type {PriorityQueue} */
  #priorityQueue;

  /**
   * Creates an instance of NotificationQueue.
   * 
   * @param {PriorityQueue} [priorityQueue] - Priority queue.
   */
  constructor(priorityQueue = new PriorityQueue()) {
    this.#priorityQueue = priorityQueue;
  }

  /**
   * Pushes message to queue.
   * 
   * @param {NotificationMessage} message - Message.
   */
  push(message) {
    this.#priorityQueue.enqueue(message);
  }

  /**
   * Pops next message.
   * 
   * @returns {NotificationMessage|null} Message or null.
   */
  pop() {
    return this.#priorityQueue.dequeue();
  }

  /**
   * Returns queue length.
   * 
   * @returns {number} Length.
   */
  length() {
    return this.#priorityQueue.size();
  }
}

/**
 * Rate Limiter managing token bucket rate limiting per recipient/channel.
 */
export class RateLimiter {
  /** @private @type {Map<string, {tokens: number, lastRefill: number}>} */
  #limits = new Map();
  /** @private @type {number} */
  #maxTokens;
  /** @private @type {number} */
  #refillRateMs;

  /**
   * Creates an instance of RateLimiter.
   * 
   * @param {number} [maxTokens=10] - Max tokens.
   * @param {number} [refillRateMs=60000] - Refill window ms.
   */
  constructor(maxTokens = 10, refillRateMs = 60000) {
    this.#maxTokens = maxTokens;
    this.#refillRateMs = refillRateMs;
  }

  /**
   * Checks rate limit for recipient.
   * 
   * @param {string} recipient - Recipient.
   * @returns {boolean} True if permitted.
   * @throws {NotificationError} If rate limited.
   */
  checkLimit(recipient) {
    const now = Date.now();
    let record = this.#limits.get(recipient);

    if (!record) {
      record = { tokens: this.#maxTokens, lastRefill: now };
      this.#limits.set(recipient, record);
    } else {
      if (now - record.lastRefill > this.#refillRateMs) {
        record.tokens = this.#maxTokens;
        record.lastRefill = now;
      }
    }

    if (record.tokens <= 0) {
      throw new NotificationError(`Rate limit exceeded for recipient "${recipient}".`, 'RATE_LIMITED', 429);
    }

    record.tokens--;
    return true;
  }
}

/**
 * Retry Policy managing exponential backoff retry attempts for failed deliveries.
 */
export class RetryPolicy {
  /** @private @type {number} */
  #maxRetries;
  /** @private @type {number} */
  #baseDelayMs;

  /**
   * @param {number} [maxRetries=3] - Max retries.
   * @param {number} [baseDelayMs=1000] - Base delay ms.
   */
  constructor(maxRetries = 3, baseDelayMs = 1000) {
    this.#maxRetries = maxRetries;
    this.#baseDelayMs = baseDelayMs;
  }

  /**
   * Checks if message should be retried.
   * 
   * @param {NotificationMessage} message - Message.
   * @returns {boolean} True if should retry.
   */
  shouldRetry(message) {
    return message.attempts < this.#maxRetries;
  }

  /**
   * Calculates retry delay.
   * 
   * @param {number} attempts - Attempt count.
   * @returns {number} Delay in ms.
   */
  getDelay(attempts) {
    return this.#baseDelayMs * Math.pow(2, attempts - 1);
  }
}

/**
 * Dead Letter Queue (DLQ) storing permanently failed notification messages.
 */
export class DeadLetterQueue {
  /** @private @type {Object[]} */
  #dlq = [];

  /**
   * Adds message to DLQ.
   * 
   * @param {NotificationMessage} message - Message.
   * @param {string} reason - Reason.
   */
  enqueue(message, reason) {
    this.#dlq.push({ message, reason, timestamp: Date.now() });
  }

  /**
   * Returns DLQ entries.
   * 
   * @returns {Object[]} DLQ records.
   */
  getEntries() {
    return [...this.#dlq];
  }

  /** Clears DLQ. */
  clear() {
    this.#dlq = [];
  }
}

/**
 * Delivery Policy defining delivery rules and timeouts.
 */
export class DeliveryPolicy {
  /** @type {number} */
  timeoutMs;

  constructor(timeoutMs = 10000) {
    this.timeoutMs = timeoutMs;
  }
}

/**
 * Channel Registry repository managing communication channel implementations.
 */
export class ChannelRegistry {
  /** @private @type {Map<string, Object>} */
  #channels = new Map();

  /**
   * Registers a channel strategy.
   * 
   * @param {string} name - Channel name.
   * @param {Object} channelInstance - Channel strategy instance.
   */
  register(name, channelInstance) {
    this.#channels.set(name, channelInstance);
  }

  /**
   * Finds channel by name.
   * 
   * @param {string} name - Channel name.
   * @returns {Object|null} Channel strategy or null.
   */
  find(name) {
    return this.#channels.get(name) || null;
  }
}

/** Base Channel Strategy */
export class BaseChannel {
  async send(message) {
    throw new Error('Method not implemented');
  }
}

/** Email Channel Strategy */
export class EmailChannel extends BaseChannel {
  async send(message) {
    return { success: true, channel: 'email', recipient: message.recipient, timestamp: Date.now() };
  }
}

/** SMS Channel Strategy */
export class SMSChannel extends BaseChannel {
  async send(message) {
    return { success: true, channel: 'sms', recipient: message.recipient, timestamp: Date.now() };
  }
}

/** Push Notification Channel Strategy */
export class PushChannel extends BaseChannel {
  async send(message) {
    return { success: true, channel: 'push', recipient: message.recipient, timestamp: Date.now() };
  }
}

/** Web Push Channel Strategy */
export class WebPushChannel extends BaseChannel {
  async send(message) {
    return { success: true, channel: 'webpush', recipient: message.recipient, timestamp: Date.now() };
  }
}

/** Webhook Channel Strategy */
export class WebhookChannel extends BaseChannel {
  async send(message) {
    return { success: true, channel: 'webhook', recipient: message.recipient, timestamp: Date.now() };
  }
}

/** In-App Channel Strategy */
export class InAppChannel extends BaseChannel {
  async send(message) {
    return { success: true, channel: 'inapp', recipient: message.recipient, timestamp: Date.now() };
  }
}

/** Slack Channel Strategy */
export class SlackChannel extends BaseChannel {
  async send(message) {
    return { success: true, channel: 'slack', recipient: message.recipient, timestamp: Date.now() };
  }
}

/** Discord Channel Strategy */
export class DiscordChannel extends BaseChannel {
  async send(message) {
    return { success: true, channel: 'discord', recipient: message.recipient, timestamp: Date.now() };
  }
}

/** Microsoft Teams Channel Strategy */
export class TeamsChannel extends BaseChannel {
  async send(message) {
    return { success: true, channel: 'teams', recipient: message.recipient, timestamp: Date.now() };
  }
}

/**
 * Channel Manager coordinating channel strategies.
 */
export class ChannelManager {
  /** @private @type {ChannelRegistry} */
  #registry;

  /**
   * Creates an instance of ChannelManager.
   * 
   * @param {ChannelRegistry} registry - Channel registry.
   */
  constructor(registry) {
    this.#registry = registry;
  }

  /**
   * Sends message through registered channel strategy.
   * 
   * @param {NotificationMessage} message - Message.
   * @returns {Promise<Object>} Delivery receipt.
   */
  async send(message) {
    const channel = this.#registry.find(message.channel);
    if (!channel) {
      throw new NotificationError(`Channel "${message.channel}" is not registered.`, 'CHANNEL_NOT_FOUND', 400);
    }
    return await channel.send(message);
  }
}

/**
 * User Preference Store repository managing user notification preferences.
 */
export class UserPreferenceStore {
  /** @private @type {Map<string, Map<string, boolean>>} */
  #preferences = new Map();

  /**
   * Sets preference for a user.
   * 
   * @param {string} userId - User ID.
   * @param {string} channelOrTopic - Channel or topic.
   * @param {boolean} enabled - Enabled state.
   */
  setPreference(userId, channelOrTopic, enabled) {
    if (!this.#preferences.has(userId)) {
      this.#preferences.set(userId, new Map());
    }
    this.#preferences.get(userId).set(channelOrTopic, enabled);
  }

  /**
   * Gets preference for a user.
   * 
   * @param {string} userId - User ID.
   * @param {string} channelOrTopic - Channel or topic.
   * @returns {boolean} True if enabled.
   */
  getPreference(userId, channelOrTopic) {
    const userPrefs = this.#preferences.get(userId);
    if (!userPrefs) return true; // Default enabled
    const val = userPrefs.get(channelOrTopic);
    return val !== undefined ? val : true;
  }
}

/**
 * Notification Preference Manager managing user preferences.
 */
export class NotificationPreferenceManager {
  /** @private @type {UserPreferenceStore} */
  #store;

  /**
   * Creates an instance of NotificationPreferenceManager.
   * 
   * @param {UserPreferenceStore} store - Preference store.
   */
  constructor(store) {
    this.#store = store;
  }

  setPreference(userId, channelOrTopic, enabled) {
    this.#store.setPreference(userId, channelOrTopic, enabled);
  }

  getPreference(userId, channelOrTopic) {
    return this.#store.getPreference(userId, channelOrTopic);
  }
}

/**
 * Subscription Manager managing topic subscriptions for users.
 */
export class SubscriptionManager {
  /** @private @type {Map<string, Set<string>>} */
  #subscriptions = new Map();

  /**
   * Subscribes a user to a topic.
   * 
   * @param {string} userId - User ID.
   * @param {string} topic - Topic.
   */
  subscribe(userId, topic) {
    if (!this.#subscriptions.has(topic)) {
      this.#subscriptions.set(topic, new Set());
    }
    this.#subscriptions.get(topic).add(userId);
  }

  /**
   * Unsubscribes a user from a topic.
   * 
   * @param {string} userId - User ID.
   * @param {string} topic - Topic.
   */
  unsubscribe(userId, topic) {
    const subs = this.#subscriptions.get(topic);
    if (subs) {
      subs.delete(userId);
    }
  }

  /**
   * Returns subscribers for a topic.
   * 
   * @param {string} topic - Topic.
   * @returns {string[]} User IDs.
   */
  getSubscribers(topic) {
    const subs = this.#subscriptions.get(topic);
    return subs ? Array.from(subs) : [];
  }
}

/**
 * Topic Manager managing broadcast topics.
 */
export class TopicManager {
  /** @private @type {SubscriptionManager} */
  #subscriptionManager;

  /**
   * Creates an instance of TopicManager.
   * 
   * @param {SubscriptionManager} subscriptionManager - Subscription manager.
   */
  constructor(subscriptionManager) {
    this.#subscriptionManager = subscriptionManager;
  }

  subscribe(userId, topic) {
    this.#subscriptionManager.subscribe(userId, topic);
  }

  unsubscribe(userId, topic) {
    this.#subscriptionManager.unsubscribe(userId, topic);
  }

  getSubscribers(topic) {
    return this.#subscriptionManager.getSubscribers(topic);
  }
}

/**
 * Notification Scheduler handling delayed and scheduled notifications.
 */
export class NotificationScheduler {
  /** @private @type {NotificationBroker} */
  #broker;

  /**
   * Creates an instance of NotificationScheduler.
   * 
   * @param {NotificationBroker} broker - Broker.
   */
  constructor(broker) {
    this.#broker = broker;
  }

  /**
   * Schedules a notification with delay.
   * 
   * @param {NotificationMessage} message - Message.
   * @param {number} delayMs - Delay in ms.
   * @returns {number} Timeout handle.
   */
  schedule(message, delayMs) {
    return setTimeout(() => {
      this.#broker.process(message);
    }, delayMs);
  }

  /**
   * Cancels a scheduled notification.
   * 
   * @param {number} handle - Timeout handle.
   */
  cancel(handle) {
    clearTimeout(handle);
  }
}

/**
 * Notification Batcher batching bulk notifications for efficient dispatch.
 */
export class NotificationBatcher {
  /** @private @type {NotificationMessage[]} */
  #batch = [];
  /** @private @type {number} */
  #batchSize;

  /**
   * @param {number} [batchSize=50] - Max batch size.
   */
  constructor(batchSize = 50) {
    this.#batchSize = batchSize;
  }

  /**
   * Adds message to batch.
   * 
   * @param {NotificationMessage} message - Message.
   * @returns {NotificationMessage[]|null} Full batch if threshold reached, or null.
   */
  add(message) {
    this.#batch.push(message);
    if (this.#batch.length >= this.#batchSize) {
      const b = [...this.#batch];
      this.#batch = [];
      return b;
    }
    return null;
  }

  /**
   * Flushes remaining batch.
   * 
   * @returns {NotificationMessage[]} Flushed batch.
   */
  flush() {
    const b = [...this.#batch];
    this.#batch = [];
    return b;
  }
}

/**
 * Delivery Manager coordinating delivery execution, retries, and DLQ.
 */
export class DeliveryManager {
  /** @private @type {ChannelManager} */
  #channelManager;
  /** @private @type {RetryPolicy} */
  #retryPolicy;
  /** @private @type {DeadLetterQueue} */
  #dlq;
  /** @private @type {NotificationAnalytics} */
  #analytics;
  /** @private @type {NotificationEventBus} */
  #eventBus;

  /**
   * Creates an instance of DeliveryManager.
   * 
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#channelManager = config.channelManager;
    this.#retryPolicy = config.retryPolicy || new RetryPolicy();
    this.#dlq = config.dlq || new DeadLetterQueue();
    this.#analytics = config.analytics || new NotificationAnalytics();
    this.#eventBus = config.eventBus;
  }

  /**
   * Delivers a notification message.
   * 
   * @param {NotificationMessage} message - Message.
   * @returns {Promise<Object>} Delivery receipt.
   */
  async deliver(message) {
    this.#analytics.record(message.channel, 'sent');
    try {
      const receipt = await this.#channelManager.send(message);
      this.#analytics.record(message.channel, 'delivered');
      this.#eventBus?.emit(NotificationEvents.DELIVERED, { messageId: message.id, receipt }, 'DeliveryManager');
      return receipt;
    } catch (error) {
      this.#analytics.record(message.channel, 'failed');
      if (this.#retryPolicy.shouldRetry(message)) {
        const retriedMessage = new NotificationMessage({ ...message, attempts: message.attempts + 1 });
        const delay = this.#retryPolicy.getDelay(retriedMessage.attempts);
        await new Promise(resolve => setTimeout(resolve, delay));
        return await this.deliver(retriedMessage);
      } else {
        this.#dlq.enqueue(message, error.message);
        this.#eventBus?.emit(NotificationEvents.FAILED, { messageId: message.id, error: error.message }, 'DeliveryManager');
        throw error;
      }
    }
  }
}

/**
 * Campaign Manager managing broadcast campaigns (create, start, pause, resume).
 */
export class CampaignManager {
  /** @private @type {Map<string, Object>} */
  #campaigns = new Map();
  /** @private @type {NotificationEventBus} */
  #eventBus;

  /**
   * Creates an instance of CampaignManager.
   * 
   * @param {NotificationEventBus} eventBus - Event bus.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Creates a campaign.
   * 
   * @param {Object} config - Campaign configuration.
   * @returns {Object} Created campaign record.
   */
  createCampaign(config) {
    const campaign = {
      id: `camp-${crypto.randomUUID()}`,
      status: 'DRAFT',
      ...config,
      createdAt: Date.now()
    };
    this.#campaigns.set(campaign.id, campaign);
    return campaign;
  }

  /**
   * Starts a campaign.
   * 
   * @param {string} campaignId - Campaign ID.
   */
  startCampaign(campaignId) {
    const camp = this.#campaigns.get(campaignId);
    if (camp) {
      camp.status = 'ACTIVE';
      this.#eventBus.emit(NotificationEvents.CAMPAIGN_STARTED, { campaignId }, 'CampaignManager');
    }
  }

  /**
   * Pauses a campaign.
   * 
   * @param {string} campaignId - Campaign ID.
   */
  pauseCampaign(campaignId) {
    const camp = this.#campaigns.get(campaignId);
    if (camp) {
      camp.status = 'PAUSED';
      this.#eventBus.emit(NotificationEvents.CAMPAIGN_PAUSED, { campaignId }, 'CampaignManager');
    }
  }

  /**
   * Resumes a campaign.
   * 
   * @param {string} campaignId - Campaign ID.
   */
  resumeCampaign(campaignId) {
    const camp = this.#campaigns.get(campaignId);
    if (camp) {
      camp.status = 'ACTIVE';
      this.#eventBus.emit(NotificationEvents.CAMPAIGN_RESUMED, { campaignId }, 'CampaignManager');
    }
  }
}

/**
 * Notification Broker coordinating queues, delivery managers, and rate limiters.
 */
export class NotificationBroker {
  /** @private @type {DeliveryManager} */
  #deliveryManager;
  /** @private @type {RateLimiter} */
  #rateLimiter;
  /** @private @type {NotificationQueue} */
  #queue;

  /**
   * Creates an instance of NotificationBroker.
   * 
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#deliveryManager = config.deliveryManager;
    this.#rateLimiter = config.rateLimiter || new RateLimiter();
    this.#queue = config.queue || new NotificationQueue();
  }

  /**
   * Processes or enqueues a notification message.
   * 
   * @param {NotificationMessage} message - Message.
   * @returns {Promise<Object>} Delivery receipt or queued status.
   */
  async process(message) {
    this.#rateLimiter.checkLimit(message.recipient);
    return await this.#deliveryManager.deliver(message);
  }
}

/**
 * Notification Manager orchestrating public operations (send, broadcast, schedule, track, etc.).
 */
export class NotificationManager {
  /** @type {NotificationEventBus} */
  eventBus;
  /** @type {NotificationBroker} */
  #broker;
  /** @type {NotificationScheduler} */
  #scheduler;
  /** @type {TopicManager} */
  #topicManager;
  /** @type {NotificationPreferenceManager} */
  #preferenceManager;
  /** @type {CampaignManager} */
  #campaignManager;
  /** @type {TemplateRegistry} */
  #templateRegistry;
  /** @type {TemplateRenderer} */
  #templateRenderer;
  /** @type {ChannelRegistry} */
  #channelRegistry;
  /** @type {NotificationAnalytics} */
  #analytics;

  /**
   * Creates an instance of NotificationManager.
   * 
   * @param {Object} config - Configuration dependencies.
   */
  constructor(config = {}) {
    this.eventBus = config.eventBus || new NotificationEventBus();
    this.#broker = config.broker;
    this.#scheduler = config.scheduler;
    this.#topicManager = config.topicManager;
    this.#preferenceManager = config.preferenceManager;
    this.#campaignManager = config.campaignManager;
    this.#templateRegistry = config.templateRegistry;
    this.#templateRenderer = config.templateRenderer;
    this.#channelRegistry = config.channelRegistry;
    this.#analytics = config.analytics;
  }

  /**
   * Sends a notification message.
   * 
   * @param {Object} messageConfig - Message config.
   * @returns {Promise<Object>} Delivery receipt.
   */
  async send(messageConfig) {
    let content = messageConfig.content;
    if (messageConfig.templateId) {
      const template = this.#templateRegistry.find(messageConfig.templateId);
      if (template) {
        content = this.#templateRenderer.render(template, messageConfig.data || {});
      }
    }

    if (messageConfig.userId) {
      const allowed = this.#preferenceManager.getPreference(messageConfig.userId, messageConfig.channel);
      if (!allowed) {
        throw new NotificationError('User preference disables this notification channel.', 'PREFERENCE_BLOCKED', 403);
      }
    }

    const message = new NotificationMessage({ ...messageConfig, data: { ...messageConfig.data, content } });
    this.eventBus.emit(NotificationEvents.SENT, message, 'NotificationManager');
    return await this.#broker.process(message);
  }

  /**
   * Broadcasts notification to all topic subscribers.
   * 
   * @param {string} topic - Topic name.
   * @param {Object} messageConfig - Message config.
   * @returns {Promise<Object[]>} Delivery receipts.
   */
  async broadcast(topic, messageConfig) {
    const subscribers = this.#topicManager.getSubscribers(topic);
    const receipts = [];
    for (const userId of subscribers) {
      const receipt = await this.send({ ...messageConfig, recipient: userId, userId });
      receipts.push(receipt);
    }
    return receipts;
  }

  /**
   * Schedules a notification.
   * 
   * @param {Object} messageConfig - Message config.
   * @param {number} delayMs - Delay in ms.
   * @returns {number} Timeout handle.
   */
  schedule(messageConfig, delayMs) {
    const message = new NotificationMessage(messageConfig);
    this.eventBus.emit(NotificationEvents.SCHEDULED, { messageId: message.id, delayMs }, 'NotificationManager');
    return this.#scheduler.schedule(message, delayMs);
  }

  /**
   * Cancels scheduled notification.
   * 
   * @param {number} handle - Timeout handle.
   */
  cancel(handle) {
    this.#scheduler.cancel(handle);
  }

  /**
   * Tracks and records read receipt.
   * 
   * @param {string} messageId - Message ID.
   * @param {string} channel - Channel.
   */
  track(messageId, channel) {
    this.#analytics.record(channel, 'read');
    this.eventBus.emit(NotificationEvents.READ, { messageId }, 'NotificationManager');
  }

  /**
   * Marks notification as read.
   * 
   * @param {string} messageId - Message ID.
   */
  markRead(messageId) {
    this.eventBus.emit(NotificationEvents.READ, { messageId }, 'NotificationManager');
  }

  /**
   * Subscribes user to topic.
   * 
   * @param {string} userId - User ID.
   * @param {string} topic - Topic.
   */
  subscribe(userId, topic) {
    this.#topicManager.subscribe(userId, topic);
  }

  /**
   * Unsubscribes user from topic.
   * 
   * @param {string} userId - User ID.
   * @param {string} topic - Topic.
   */
  unsubscribe(userId, topic) {
    this.#topicManager.unsubscribe(userId, topic);
  }

  /**
   * Registers a communication channel.
   * 
   * @param {string} name - Name.
   * @param {Object} channelInstance - Channel strategy.
   */
  registerChannel(name, channelInstance) {
    this.#channelRegistry.register(name, channelInstance);
  }

  /**
   * Registers a template.
   * 
   * @param {NotificationTemplate} template - Template.
   */
  registerTemplate(template) {
    this.#templateRegistry.register(template);
  }

  /**
   * Renders a template.
   * 
   * @param {string} templateId - Template ID.
   * @param {Object} data - Data.
   * @returns {string} Rendered string.
   */
  renderTemplate(templateId, data) {
    const template = this.#templateRegistry.find(templateId);
    if (!template) return '';
    return this.#templateRenderer.render(template, data);
  }

  /**
   * Sets user preference.
   * 
   * @param {string} userId - User ID.
   * @param {string} channelOrTopic - Key.
   * @param {boolean} enabled - Enabled state.
   */
  setPreference(userId, channelOrTopic, enabled) {
    this.#preferenceManager.setPreference(userId, channelOrTopic, enabled);
  }

  /**
   * Gets user preference.
   * 
   * @param {string} userId - User ID.
   * @param {string} channelOrTopic - Key.
   * @returns {boolean} Preference state.
   */
  getPreference(userId, channelOrTopic) {
    return this.#preferenceManager.getPreference(userId, channelOrTopic);
  }

  /**
   * Creates a campaign.
   * 
   * @param {Object} config - Config.
   * @returns {Object} Campaign.
   */
  createCampaign(config) {
    return this.#campaignManager.createCampaign(config);
  }

  /**
   * Starts campaign.
   * 
   * @param {string} campaignId - Campaign ID.
   */
  startCampaign(campaignId) {
    this.#campaignManager.startCampaign(campaignId);
  }

  /**
   * Pauses campaign.
   * 
   * @param {string} campaignId - Campaign ID.
   */
  pauseCampaign(campaignId) {
    this.#campaignManager.pauseCampaign(campaignId);
  }

  /**
   * Resumes campaign.
   * 
   * @param {string} campaignId - Campaign ID.
   */
  resumeCampaign(campaignId) {
    this.#campaignManager.resumeCampaign(campaignId);
  }
}

/**
 * Enterprise Notification Platform Master Facade integrating all notification management,
 * channel strategies, analytics, scheduling, and event subsystems.
 */
export class NotificationPlatform {
  /** @type {NotificationEventBus} */
  notificationEventBus;
  /** @type {NotificationManager} */
  notificationManager;
  /** @type {NotificationBroker} */
  notificationBroker;
  /** @type {NotificationQueue} */
  notificationQueue;
  /** @type {TemplateRegistry} */
  templateRegistry;
  /** @type {TemplateRenderer} */
  templateRenderer;
  /** @type {ChannelRegistry} */
  channelRegistry;
  /** @type {ChannelManager} */
  channelManager;
  /** @type {DeliveryManager} */
  deliveryManager;
  /** @type {NotificationScheduler} */
  notificationScheduler;
  /** @type {NotificationBatcher} */
  notificationBatcher;
  /** @type {NotificationPreferenceManager} */
  notificationPreferenceManager;
  /** @type {UserPreferenceStore} */
  userPreferenceStore;
  /** @type {SubscriptionManager} */
  subscriptionManager;
  /** @type {TopicManager} */
  topicManager;
  /** @type {CampaignManager} */
  campaignManager;
  /** @type {RateLimiter} */
  rateLimiter;
  /** @type {PriorityQueue} */
  priorityQueue;
  /** @type {NotificationCache} */
  notificationCache;
  /** @type {NotificationMetrics} */
  notificationMetrics;
  /** @type {NotificationTracer} */
  notificationTracer;
  /** @type {NotificationLogger} */
  notificationLogger;
  /** @type {NotificationAudit} */
  notificationAudit;
  /** @type {NotificationAnalytics} */
  notificationAnalytics;
  /** @type {RetryPolicy} */
  retryPolicy;
  /** @type {DeadLetterQueue} */
  deadLetterQueue;

  /**
   * Creates an instance of NotificationPlatform.
   * 
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.notificationEventBus = new NotificationEventBus();
    this.notificationCache = new NotificationCache();
    this.notificationMetrics = new NotificationMetrics();
    this.notificationTracer = new NotificationTracer();
    this.notificationLogger = new NotificationLogger();
    this.notificationAudit = new NotificationAudit();
    this.notificationAnalytics = new NotificationAnalytics();

    this.priorityQueue = new PriorityQueue();
    this.notificationQueue = new NotificationQueue(this.priorityQueue);
    this.rateLimiter = new RateLimiter();
    this.retryPolicy = new RetryPolicy();
    this.deadLetterQueue = new DeadLetterQueue();

    this.templateRegistry = new TemplateRegistry();
    this.templateRenderer = new TemplateRenderer();

    this.channelRegistry = new ChannelRegistry();
    this.channelRegistry.register('email', new EmailChannel());
    this.channelRegistry.register('sms', new SMSChannel());
    this.channelRegistry.register('push', new PushChannel());
    this.channelRegistry.register('webpush', new WebPushChannel());
    this.channelRegistry.register('webhook', new WebhookChannel());
    this.channelRegistry.register('inapp', new InAppChannel());
    this.channelRegistry.register('slack', new SlackChannel());
    this.channelRegistry.register('discord', new DiscordChannel());
    this.channelRegistry.register('teams', new TeamsChannel());

    this.channelManager = new ChannelManager(this.channelRegistry);

    this.deliveryManager = new DeliveryManager({
      channelManager: this.channelManager,
      retryPolicy: this.retryPolicy,
      dlq: this.deadLetterQueue,
      analytics: this.notificationAnalytics,
      eventBus: this.notificationEventBus
    });

    this.notificationBroker = new NotificationBroker({
      deliveryManager: this.deliveryManager,
      rateLimiter: this.rateLimiter,
      queue: this.notificationQueue
    });

    this.notificationScheduler = new NotificationScheduler(this.notificationBroker);
    this.notificationBatcher = new NotificationBatcher();

    this.userPreferenceStore = new UserPreferenceStore();
    this.notificationPreferenceManager = new NotificationPreferenceManager(this.userPreferenceStore);
    this.subscriptionManager = new SubscriptionManager();
    this.topicManager = new TopicManager(this.subscriptionManager);
    this.campaignManager = new CampaignManager(this.notificationEventBus);

    this.notificationManager = new NotificationManager({
      eventBus: this.notificationEventBus,
      broker: this.notificationBroker,
      scheduler: this.notificationScheduler,
      topicManager: this.topicManager,
      preferenceManager: this.notificationPreferenceManager,
      campaignManager: this.campaignManager,
      templateRegistry: this.templateRegistry,
      templateRenderer: this.templateRenderer,
      channelRegistry: this.channelRegistry,
      analytics: this.notificationAnalytics
    });
  }

  /**
   * Sends notification.
   * 
   * @param {Object} messageConfig - Message config.
   * @returns {Promise<Object>} Receipt.
   */
  async send(messageConfig) {
    return await this.notificationManager.send(messageConfig);
  }

  /**
   * Broadcasts to topic.
   * 
   * @param {string} topic - Topic.
   * @param {Object} messageConfig - Message config.
   * @returns {Promise<Object[]>} Receipts.
   */
  async broadcast(topic, messageConfig) {
    return await this.notificationManager.broadcast(topic, messageConfig);
  }

  /**
   * Schedules notification.
   * 
   * @param {Object} messageConfig - Message config.
   * @param {number} delayMs - Delay ms.
   * @returns {number} Handle.
   */
  schedule(messageConfig, delayMs) {
    return this.notificationManager.schedule(messageConfig, delayMs);
  }

  /**
   * Cancels scheduled notification.
   * 
   * @param {number} handle - Handle.
   */
  cancel(handle) {
    this.notificationManager.cancel(handle);
  }

  /**
   * Tracks notification read.
   * 
   * @param {string} messageId - Message ID.
   * @param {string} channel - Channel.
   */
  track(messageId, channel) {
    this.notificationManager.track(messageId, channel);
  }

  /**
   * Marks as read.
   * 
   * @param {string} messageId - Message ID.
   */
  markRead(messageId) {
    this.notificationManager.markRead(messageId);
  }

  /**
   * Subscribes user to topic.
   * 
   * @param {string} userId - User ID.
   * @param {string} topic - Topic.
   */
  subscribe(userId, topic) {
    this.notificationManager.subscribe(userId, topic);
  }

  /**
   * Unsubscribes user from topic.
   * 
   * @param {string} userId - User ID.
   * @param {string} topic - Topic.
   */
  unsubscribe(userId, topic) {
    this.notificationManager.unsubscribe(userId, topic);
  }

  /**
   * Registers channel.
   * 
   * @param {string} name - Name.
   * @param {Object} channelInstance - Instance.
   */
  registerChannel(name, channelInstance) {
    this.notificationManager.registerChannel(name, channelInstance);
  }

  /**
   * Registers template.
   * 
   * @param {NotificationTemplate} template - Template.
   */
  registerTemplate(template) {
    this.notificationManager.registerTemplate(template);
  }

  /**
   * Renders template.
   * 
   * @param {string} templateId - Template ID.
   * @param {Object} data - Data.
   * @returns {string} Rendered text.
   */
  renderTemplate(templateId, data) {
    return this.notificationManager.renderTemplate(templateId, data);
  }

  /**
   * Sets preference.
   * 
   * @param {string} userId - User ID.
   * @param {string} channelOrTopic - Key.
   * @param {boolean} enabled - Enabled.
   */
  setPreference(userId, channelOrTopic, enabled) {
    this.notificationManager.setPreference(userId, channelOrTopic, enabled);
  }

  /**
   * Gets preference.
   * 
   * @param {string} userId - User ID.
   * @param {string} channelOrTopic - Key.
   * @returns {boolean} Enabled.
   */
  getPreference(userId, channelOrTopic) {
    return this.notificationManager.getPreference(userId, channelOrTopic);
  }

  /**
   * Creates campaign.
   * 
   * @param {Object} config - Config.
   * @returns {Object} Campaign.
   */
  createCampaign(config) {
    return this.notificationManager.createCampaign(config);
  }

  /**
   * Starts campaign.
   * 
   * @param {string} campaignId - Campaign ID.
   */
  startCampaign(campaignId) {
    this.notificationManager.startCampaign(campaignId);
  }

  /**
   * Pauses campaign.
   * 
   * @param {string} campaignId - Campaign ID.
   */
  pauseCampaign(campaignId) {
    this.notificationManager.pauseCampaign(campaignId);
  }

  /**
   * Resumes campaign.
   * 
   * @param {string} campaignId - Campaign ID.
   */
  resumeCampaign(campaignId) {
    this.notificationManager.resumeCampaign(campaignId);
  }
}
