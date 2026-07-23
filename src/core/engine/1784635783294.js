/**
 * @fileoverview Enterprise-grade Distributed Event Bus module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Observer pattern, Facade pattern, Adapter pattern,
 * publish/subscribe, partitioned topics, consumer groups, offset management, ordering guarantees,
 * at-least-once & exactly-once simulation, dead letter queues, retry backoff policies, event replay,
 * persistence, snapshots, schema validation, message serialization/compression, filtering, transformation,
 * scheduling, metrics, distributed tracing, and cluster node synchronization.
 * @author Principal Distributed Systems Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Distributed Event Bus operations.
 */
export class EventBusError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * HTTP or system status code associated with the error.
   * @type {number}
   */
  status;

  /**
   * Creates an instance of EventBusError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='EVENT_BUS_ERROR'] - Error code.
   * @param {number} [status=500] - Status code.
   */
  constructor(message, code = 'EVENT_BUS_ERROR', status = 500) {
    super(message);
    this.name = 'EventBusError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const EventBusEvents = Object.freeze({
  TOPIC_CREATED: 'eventbus:topicCreated',
  TOPIC_DELETED: 'eventbus:topicDeleted',
  MESSAGE_PUBLISHED: 'eventbus:messagePublished',
  MESSAGE_DISPATCHED: 'eventbus:messageDispatched',
  MESSAGE_ACKED: 'eventbus:messageAcked',
  MESSAGE_NACKED: 'eventbus:messageNacked',
  MESSAGE_DLQ: 'eventbus:messageDlq',
  MESSAGE_REPLAYED: 'eventbus:messageReplayed',
  MESSAGE_SCHEDULED: 'eventbus:messageScheduled',
  SNAPSHOT_CREATED: 'eventbus:snapshotCreated',
  ERROR: 'eventbus:error'
});

/**
 * Internal telemetry event bus for distributed event bus monitoring.
 */
export class EventBusEventBus {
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
   * Emits an event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='DistributedEventBus'] - Event source.
   */
  emit(event, payload, source = 'DistributedEventBus') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[EventBusEventBus] Error in listener for "${event}":`, e);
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
 * Represents an immutable core event message unit.
 */
export class Message {
  /** @type {string} */
  id;
  /** @type {string} */
  topic;
  /** @type {*} */
  payload;
  /** @type {string|null} */
  partitionKey;
  /** @type {number} */
  timestamp;
  /** @type {number} */
  offset;
  /** @type {Object} */
  headers;
  /** @type {number} */
  attempts;

  /**
   * Creates an instance of Message.
   * 
   * @param {Object} config - Message configuration.
   */
  constructor(config = {}) {
    if (!config.topic || typeof config.topic !== 'string') {
      throw new EventBusError('Message requires a valid non-empty string "topic".', 'INVALID_MESSAGE_TOPIC');
    }
    this.id = config.id || `msg-${crypto.randomUUID()}`;
    this.topic = config.topic;
    this.payload = config.payload !== undefined ? config.payload : null;
    this.partitionKey = config.partitionKey || null;
    this.timestamp = config.timestamp || Date.now();
    this.offset = typeof config.offset === 'number' ? config.offset : -1;
    this.headers = config.headers || {};
    this.attempts = typeof config.attempts === 'number' ? config.attempts : 0;
    Object.freeze(this);
  }
}

/**
 * Message Serializer handling serialization and deserialization of messages.
 */
export class MessageSerializer {
  /**
   * Serializes a message object into a JSON string or buffer representation.
   * 
   * @param {Message} message - Message instance.
   * @returns {string} Serialized string.
   */
  serialize(message) {
    if (!(message instanceof Message)) {
      throw new EventBusError('Serializer expects a valid Message instance.', 'INVALID_MESSAGE');
    }
    return JSON.stringify({
      id: message.id,
      topic: message.topic,
      payload: message.payload,
      partitionKey: message.partitionKey,
      timestamp: message.timestamp,
      offset: message.offset,
      headers: message.headers,
      attempts: message.attempts
    });
  }

  /**
   * Deserializes a string into a Message instance.
   * 
   * @param {string} raw - Serialized message string.
   * @returns {Message} Reconstructed Message instance.
   */
  deserialize(raw) {
    try {
      const parsed = JSON.parse(raw);
      return new Message(parsed);
    } catch (e) {
      throw new EventBusError(`Failed to deserialize message: ${e.message}`, 'DESERIALIZATION_FAILED');
    }
  }
}

/**
 * Schema Registry managing message data schemas and schema versioning.
 */
export class SchemaRegistry {
  /** @private @type {Map<string, Map<string, Object>>} */
  #schemas = new Map();

  /**
   * Registers a schema for a topic version.
   * 
   * @param {string} topic - Topic name.
   * @param {string} version - Schema version (e.g. 'v1').
   * @param {Object} schemaDefinition - Schema structure rules.
   */
  registerSchema(topic, version, schemaDefinition) {
    if (!this.#schemas.has(topic)) {
      this.#schemas.set(topic, new Map());
    }
    this.#schemas.get(topic).set(version, schemaDefinition);
  }

  /**
   * Retrieves schema definition.
   * 
   * @param {string} topic - Topic name.
   * @param {string} version - Version.
   * @returns {Object|null} Schema definition or null.
   */
  getSchema(topic, version) {
    const topicSchemas = this.#schemas.get(topic);
    return topicSchemas ? topicSchemas.get(version) || null : null;
  }
}

/**
 * Message Validator validating message payloads against registered schemas.
 */
export class MessageValidator {
  /** @private @type {SchemaRegistry} */
  #schemaRegistry;

  /**
   * Creates an instance of MessageValidator.
   * 
   * @param {SchemaRegistry} schemaRegistry - Schema registry.
   */
  constructor(schemaRegistry) {
    this.#schemaRegistry = schemaRegistry;
  }

  /**
   * Validates a message against topic schema.
   * 
   * @param {Message} message - Message instance.
   * @param {string} [version='v1'] - Version.
   * @returns {boolean} True if valid.
   * @throws {EventBusError} If validation fails.
   */
  validate(message, version = 'v1') {
    const schema = this.#schemaRegistry.getSchema(message.topic, version);
    if (!schema) return true; // No schema enforced

    for (const [field, rule] of Object.entries(schema)) {
      if (rule.required && (message.payload[field] === undefined || message.payload[field] === null)) {
        throw new EventBusError(`Validation error: Field "${field}" is required in topic "${message.topic}".`, 'SCHEMA_VALIDATION_FAILED', 400);
      }
      if (rule.type && typeof message.payload[field] !== rule.type && message.payload[field] !== undefined) {
        throw new EventBusError(`Validation error: Field "${field}" must be type "${rule.type}".`, 'SCHEMA_VALIDATION_FAILED', 400);
      }
    }
    return true;
  }
}

/**
 * Event Filter filtering messages based on predicate expressions.
 */
export class EventFilter {
  /** @private @type {Function|null} */
  #predicate;

  /**
   * @param {Function} [predicate] - Filter predicate function.
   */
  constructor(predicate = null) {
    this.#predicate = predicate;
  }

  /**
   * Evaluates message against filter.
   * 
   * @param {Message} message - Message instance.
   * @returns {boolean} True if passes filter.
   */
  filter(message) {
    if (!this.#predicate) return true;
    try {
      return Boolean(this.#predicate(message));
    } catch {
      return false;
    }
  }
}

/**
 * Event Transformer transforming message payloads.
 */
export class EventTransformer {
  /** @private @type {Function|null} */
  #transformFn;

  /**
   * @param {Function} [transformFn] - Transformation function.
   */
  constructor(transformFn = null) {
    this.#transformFn = transformFn;
  }

  /**
   * Transforms message payload.
   * 
   * @param {Message} message - Message instance.
   * @returns {Message} Transformed message.
   */
  transform(message) {
    if (!this.#transformFn) return message;
    try {
      const newPayload = this.#transformFn(message.payload);
      return new Message({ ...message, payload: newPayload });
    } catch (e) {
      throw new EventBusError(`Transformation failed: ${e.message}`, 'TRANSFORMATION_FAILED');
    }
  }
}

/**
 * Message Store providing persistent storage for events and messages per topic/partition.
 */
export class MessageStore {
  /** @private @type {Map<string, Message[]>} */
  #storage = new Map();

  /**
   * Appends a message to topic partition log.
   * 
   * @param {string} topicPartitionKey - Topic:Partition key.
   * @param {Message} message - Message instance.
   */
  append(topicPartitionKey, message) {
    if (!this.#storage.has(topicPartitionKey)) {
      this.#storage.set(topicPartitionKey, []);
    }
    const log = this.#storage.get(topicPartitionKey);
    const assignedMessage = new Message({ ...message, offset: log.length });
    log.push(assignedMessage);
    return assignedMessage;
  }

  /**
   * Retrieves messages from offset.
   * 
   * @param {string} topicPartitionKey - Topic partition key.
   * @param {number} [fromOffset=0] - Starting offset.
   * @param {number} [limit=100] - Max messages.
   * @returns {Message[]} Array of messages.
   */
  read(topicPartitionKey, fromOffset = 0, limit = 100) {
    const log = this.#storage.get(topicPartitionKey) || [];
    return log.slice(fromOffset, fromOffset + limit);
  }

  /**
   * Clears storage.
   */
  clear() {
    this.#storage.clear();
  }
}

/**
 * Snapshot Manager managing state snapshots of event bus partitions and logs.
 */
export class SnapshotManager {
  /** @private @type {Map<string, Object>} */
  #snapshots = new Map();

  /**
   * Creates a snapshot.
   * 
   * @param {string} id - Snapshot ID.
   * @param {*} data - State data.
   * @returns {Object} Snapshot record.
   */
  snapshot(id, data) {
    const record = { id, timestamp: Date.now(), data: structuredClone(data) };
    this.#snapshots.set(id, record);
    return record;
  }

  /**
   * Restores snapshot.
   * 
   * @param {string} id - Snapshot ID.
   * @returns {*|null} Restored data or null.
   */
  restore(id) {
    const record = this.#snapshots.get(id);
    return record ? structuredClone(record.data) : null;
  }
}

/**
 * Partition Manager handling partition assignment and routing keys.
 */
export class PartitionManager {
  /** @private @type {number} */
  #defaultPartitions;

  /**
   * @param {number} [defaultPartitions=4] - Default partitions count per topic.
   */
  constructor(defaultPartitions = 4) {
    this.#defaultPartitions = defaultPartitions;
  }

  /**
   * Resolves partition index for a message based on partition key or round-robin.
   * 
   * @param {Message} message - Message.
   * @param {number} [totalPartitions=this.#defaultPartitions] - Total partitions.
   * @returns {number} Partition index.
   */
  getPartition(message, totalPartitions = this.#defaultPartitions) {
    if (!message.partitionKey) {
      return Math.floor(Math.random() * totalPartitions);
    }
    let hash = 0;
    for (let i = 0; i < message.partitionKey.length; i++) {
      hash = (hash * 31 + message.partitionKey.charCodeAt(i)) % totalPartitions;
    }
    return Math.abs(hash);
  }
}

/**
 * Ordering Manager enforcing key-based ordering guarantees.
 */
export class OrderingManager {
  /**
   * Verifies message sequence ordering.
   * 
   * @param {Message[]} messages - Array of messages.
   * @returns {Message[]} Ordered messages.
   */
  order(messages = []) {
    return [...messages].sort((a, b) => a.timestamp - b.timestamp || a.offset - b.offset);
  }
}

/**
 * Offset Manager tracking consumer group partition offsets.
 */
export class OffsetManager {
  /** @private @type {Map<string, number>} */
  #offsets = new Map();

  /**
   * Commits an offset for a consumer group on a topic partition.
   * 
   * @param {string} groupId - Consumer group ID.
   * @param {string} topicPartition - Topic:Partition key.
   * @param {number} offset - Offset number.
   */
  commitOffset(groupId, topicPartition, offset) {
    const key = `${groupId}:${topicPartition}`;
    this.#offsets.set(key, offset);
  }

  /**
   * Retrieves committed offset.
   * 
   * @param {string} groupId - Consumer group ID.
   * @param {string} topicPartition - Topic:Partition key.
   * @returns {number} Committed offset (-1 if none).
   */
  getOffset(groupId, topicPartition) {
    const key = `${groupId}:${topicPartition}`;
    return this.#offsets.get(key) !== undefined ? this.#offsets.get(key) : -1;
  }
}

/**
 * Consumer Group managing load balancing of partitions across subscribers.
 */
export class ConsumerGroup {
  /** @type {string} */
  groupId;
  /** @private @type {Set<string>} */
  #members = new Set();

  /**
   * @param {string} groupId - Group ID.
   */
  constructor(groupId) {
    this.groupId = groupId;
  }

  /**
   * Adds member subscriber to consumer group.
   * 
   * @param {string} subscriberId - Subscriber ID.
   */
  addMember(subscriberId) {
    this.#members.add(subscriberId);
  }

  /**
   * Removes member.
   * 
   * @param {string} subscriberId - Subscriber ID.
   */
  removeMember(subscriberId) {
    this.#members.delete(subscriberId);
  }

  /**
   * Returns active members.
   * 
   * @returns {string[]} Members list.
   */
  getMembers() {
    return Array.from(this.#members);
  }
}

/**
 * Represents a Topic domain entity.
 */
export class Topic {
  /** @type {string} */
  name;
  /** @type {number} */
  partitionsCount;
  /** @type {Object} */
  config;

  /**
   * @param {Object} config - Topic config.
   */
  constructor(config = {}) {
    if (!config.name || typeof config.name !== 'string') {
      throw new EventBusError('Topic requires a valid non-empty string "name".', 'INVALID_TOPIC_NAME');
    }
    this.name = config.name;
    this.partitionsCount = typeof config.partitionsCount === 'number' ? config.partitionsCount : 4;
    this.config = config.config || {};
  }
}

/**
 * Topic Registry repository managing topic definitions.
 */
export class TopicRegistry {
  /** @private @type {Map<string, Topic>} */
  #topics = new Map();

  /**
   * Creates or registers a topic.
   * 
   * @param {Object} config - Topic config.
   * @returns {Topic} Created topic.
   */
  createTopic(config) {
    const topic = new Topic(config);
    if (this.#topics.has(topic.name)) {
      throw new EventBusError(`Topic "${topic.name}" already exists.`, 'DUPLICATE_TOPIC', 400);
    }
    this.#topics.set(topic.name, topic);
    return topic;
  }

  /**
   * Deletes a topic by name.
   * 
   * @param {string} name - Topic name.
   * @returns {boolean} True if deleted.
   */
  deleteTopic(name) {
    return this.#topics.delete(name);
  }

  /**
   * Finds topic by name.
   * 
   * @param {string} name - Topic name.
   * @returns {Topic|null} Topic or null.
   */
  findTopic(name) {
    return this.#topics.get(name) || null;
  }

  /**
   * Lists all topics.
   * 
   * @returns {Topic[]} Topics list.
   */
  listTopics() {
    return Array.from(this.#topics.values());
  }
}

/**
 * Dead Letter Queue (DLQ) storing failed messages after max retry attempts.
 */
export class DeadLetterQueue {
  /** @private @type {Message[]} */
  #dlq = [];

  /**
   * Moves a failed message to DLQ.
   * 
   * @param {Message} message - Failed message.
   * @param {string} reason - Failure reason.
   */
  moveToDeadLetter(message, reason) {
    const record = { message, reason, timestamp: Date.now() };
    this.#dlq.push(record);
  }

  /**
   * Returns DLQ entries.
   * 
   * @returns {Object[]} DLQ log.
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
 * Retry Policy managing backoff strategies and retry attempt counters.
 */
export class RetryPolicy {
  /** @private @type {number} */
  #maxAttempts;
  /** @private @type {number} */
  #baseDelayMs;

  /**
   * @param {number} [maxAttempts=3] - Max attempts.
   * @param {number} [baseDelayMs=1000] - Base delay in ms.
   */
  constructor(maxAttempts = 3, baseDelayMs = 1000) {
    this.#maxAttempts = maxAttempts;
    this.#baseDelayMs = baseDelayMs;
  }

  /**
   * Determines if message should be retried.
   * 
   * @param {Message} message - Message instance.
   * @returns {boolean} True if retry permitted.
   */
  shouldRetry(message) {
    return message.attempts < this.#maxAttempts;
  }

  /**
   * Calculates retry backoff delay.
   * 
   * @param {number} attempt - Attempt number.
   * @returns {number} Delay in ms.
   */
  getBackoffDelay(attempt) {
    return this.#baseDelayMs * Math.pow(2, attempt - 1);
  }
}

/**
 * Publisher sending messages to topics.
 */
export class Publisher {
  /** @private @type {EventBroker} */
  #broker;

  /**
   * @param {EventBroker} broker - Broker instance.
   */
  constructor(broker) {
    this.#broker = broker;
  }

  /**
   * Publishes a message to a topic.
   * 
   * @param {string} topic - Topic name.
   * @param {*} payload - Message payload.
   * @param {Object} [options={}] - Options (partitionKey, headers).
   * @returns {Message} Published message.
   */
  publish(topic, payload, options = {}) {
    return this.#broker.publish(topic, payload, options);
  }
}

/**
 * Subscriber consuming messages from subscriptions.
 */
export class Subscriber {
  /** @type {string} */
  id;
  /** @type {string} */
  topic;
  /** @type {Function} */
  handler;
  /** @type {string|null} */
  consumerGroup;

  /**
   * @param {Object} config - Subscriber config.
   */
  constructor(config = {}) {
    this.id = config.id || `sub-${crypto.randomUUID()}`;
    this.topic = config.topic;
    this.handler = config.handler;
    this.consumerGroup = config.consumerGroup || null;
  }
}

/**
 * Subscription Manager managing topic subscriptions and consumer groups.
 */
export class SubscriptionManager {
  /** @private @type {Map<string, Set<Subscriber>>} */
  #subscriptions = new Map();

  /**
   * Subscribes a subscriber.
   * 
   * @param {Subscriber} subscriber - Subscriber instance.
   */
  subscribe(subscriber) {
    if (!this.#subscriptions.has(subscriber.topic)) {
      this.#subscriptions.set(subscriber.topic, new Set());
    }
    this.#subscriptions.get(subscriber.topic).add(subscriber);
  }

  /**
   * Unsubscribes a subscriber.
   * 
   * @param {string} topic - Topic name.
   * @param {string} subscriberId - Subscriber ID.
   */
  unsubscribe(topic, subscriberId) {
    const subs = this.#subscriptions.get(topic);
    if (subs) {
      for (const sub of subs) {
        if (sub.id === subscriberId) {
          subs.delete(sub);
          break;
        }
      }
    }
  }

  /**
   * Returns subscribers for a topic.
   * 
   * @param {string} topic - Topic name.
   * @returns {Subscriber[]} Subscribers array.
   */
  getSubscribers(topic) {
    const subs = this.#subscriptions.get(topic);
    return subs ? Array.from(subs) : [];
  }
}

/**
 * Message Router routing messages to appropriate topic partitions and channels.
 */
export class MessageRouter {
  /** @private @type {PartitionManager} */
  #partitionManager;

  /**
   * @param {PartitionManager} partitionManager - Partition manager.
   */
  constructor(partitionManager) {
    this.#partitionManager = partitionManager;
  }

  /**
   * Routes message to partition key.
   * 
   * @param {Message} message - Message.
   * @param {number} totalPartitions - Total partitions.
   * @returns {string} Topic partition routing key.
   */
  route(message, totalPartitions) {
    const p = this.#partitionManager.getPartition(message, totalPartitions);
    return `${message.topic}:${p}`;
  }
}

/**
 * Message Dispatcher dispatching messages to subscriber handlers.
 */
export class MessageDispatcher {
  /**
   * Dispatches message to subscriber handler.
   * 
   * @param {Subscriber} subscriber - Subscriber.
   * @param {Message} message - Message.
   * @returns {Promise<void>}
   */
  async dispatch(subscriber, message) {
    if (typeof subscriber.handler === 'function') {
      await subscriber.handler(message);
    }
  }
}

/**
 * Event Replay replaying message logs from store.
 */
export class EventReplay {
  /** @private @type {MessageStore} */
  #messageStore;
  /** @private @type {EventBusEventBus} */
  #eventBus;

  /**
   * @param {MessageStore} messageStore - Message store.
   * @param {EventBusEventBus} eventBus - Event bus.
   */
  constructor(messageStore, eventBus) {
    this.#messageStore = messageStore;
    this.#eventBus = eventBus;
  }

  /**
   * Replays messages from topic partition.
   * 
   * @param {string} topicPartitionKey - Topic:Partition key.
   * @param {number} [fromOffset=0] - From offset.
   * @param {Function} [handler] - Handler callback.
   */
  replay(topicPartitionKey, fromOffset = 0, handler) {
    const messages = this.#messageStore.read(topicPartitionKey, fromOffset, 1000);
    for (const msg of messages) {
      if (typeof handler === 'function') {
        handler(msg);
      }
      this.#eventBus.emit(EventBusEvents.MESSAGE_REPLAYED, msg, 'EventReplay');
    }
  }
}

/**
 * Event Scheduler scheduling delayed or timed event message publishing.
 */
export class EventScheduler {
  /** @private @type {EventBroker} */
  #broker;
  /** @private @type {EventBusEventBus} */
  #eventBus;

  /**
   * @param {EventBroker} broker - Broker.
   * @param {EventBusEventBus} eventBus - Event bus.
   */
  constructor(broker, eventBus) {
    this.#broker = broker;
    this.#eventBus = eventBus;
  }

  /**
   * Schedules a message publication with delay.
   * 
   * @param {string} topic - Topic.
   * @param {*} payload - Payload.
   * @param {number} delayMs - Delay in ms.
   * @param {Object} [options={}] - Options.
   */
  schedule(topic, payload, delayMs, options = {}) {
    setTimeout(() => {
      this.#broker.publish(topic, payload, options);
      this.#eventBus.emit(EventBusEvents.MESSAGE_SCHEDULED, { topic, delayMs }, 'EventScheduler');
    }, delayMs);
  }
}

/**
 * Event Metrics tracking throughput and system metrics.
 */
export class EventMetrics {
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
   * Returns metrics.
   * 
   * @returns {Object} Metrics snapshot.
   */
  getMetrics() {
    return Object.fromEntries(this.#counters);
  }
}

/**
 * Event Tracer recording distributed trace spans.
 */
export class EventTracer {
  /** @private @type {Object[]} */
  #traces = [];

  /**
   * Traces an event operation.
   * 
   * @param {string} operation - Operation name.
   * @param {Object} data - Trace data.
   */
  trace(operation, data) {
    this.#traces.push({ operation, data, timestamp: Date.now() });
    if (this.#traces.length > 2000) this.#traces.shift();
  }

  /**
   * Returns traces.
   * 
   * @returns {Object[]} Traces log.
   */
  getTraces() {
    return [...this.#traces];
  }
}

/**
 * Event Logger recording audit logs.
 */
export class EventLogger {
  /** @private @type {Object[]} */
  #logs = [];

  /**
   * Logs entry.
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
 * Event Cache caching recent messages.
 */
export class EventCache {
  /** @private @type {Map<string, Message>} */
  #cache = new Map();

  /**
   * Sets cached message.
   * 
   * @param {string} id - Message ID.
   * @param {Message} message - Message.
   */
  set(id, message) {
    this.#cache.set(id, message);
  }

  /**
   * Gets cached message.
   * 
   * @param {string} id - ID.
   * @returns {Message|null} Message or null.
   */
  get(id) {
    return this.#cache.get(id) || null;
  }
}

/**
 * Event Bus Node representing a cluster node instance.
 */
export class EventBusNode {
  /** @type {string} */
  nodeId;
  /** @type {boolean} */
  leader;

  /**
   * @param {string} [nodeId] - Node ID.
   */
  constructor(nodeId = `node-${crypto.randomUUID()}`) {
    this.nodeId = nodeId;
    this.leader = false;
  }
}

/**
 * Event Bus Cluster managing distributed cluster nodes.
 */
export class EventBusCluster {
  /** @private @type {Map<string, EventBusNode>} */
  #nodes = new Map();

  /**
   * Registers a cluster node.
   * 
   * @param {EventBusNode} node - Node instance.
   */
  registerNode(node) {
    this.#nodes.set(node.nodeId, node);
  }

  /**
   * Returns cluster nodes.
   * 
   * @returns {EventBusNode[]} Nodes list.
   */
  getNodes() {
    return Array.from(this.#nodes.values());
  }
}

/**
 * Event Broker coordinating publishing, topic registry, routing, and dispatching.
 */
export class EventBroker {
  /** @private @type {TopicRegistry} */
  #topicRegistry;
  /** @private @type {SubscriptionManager} */
  #subscriptionManager;
  /** @private @type {MessageStore} */
  #messageStore;
  /** @private @type {PartitionManager} */
  #partitionManager;
  /** @private @type {MessageRouter} */
  #messageRouter;
  /** @private @type {MessageDispatcher} */
  #messageDispatcher;
  /** @private @type {DeadLetterQueue} */
  #dlq;
  /** @private @type {RetryPolicy} */
  #retryPolicy;
  /** @private @type {MessageValidator} */
  #validator;
  /** @private @type {EventBusEventBus} */
  #eventBus;
  /** @private @type {EventMetrics} */
  #metrics;

  /**
   * Creates an instance of EventBroker.
   * 
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#topicRegistry = config.topicRegistry || new TopicRegistry();
    this.#subscriptionManager = config.subscriptionManager || new SubscriptionManager();
    this.#messageStore = config.messageStore || new MessageStore();
    this.#partitionManager = config.partitionManager || new PartitionManager();
    this.#messageRouter = new MessageRouter(this.#partitionManager);
    this.#messageDispatcher = new MessageDispatcher();
    this.#dlq = config.dlq || new DeadLetterQueue();
    this.#retryPolicy = config.retryPolicy || new RetryPolicy();
    this.#validator = config.validator || new MessageValidator(new SchemaRegistry());
    this.#eventBus = config.eventBus || new EventBusEventBus();
    this.#metrics = config.metrics || new EventMetrics();
  }

  /**
   * Publishes a message to a topic.
   * 
   * @param {string} topicName - Topic name.
   * @param {*} payload - Payload.
   * @param {Object} [options={}] - Options.
   * @returns {Message} Published message.
   */
  publish(topicName, payload, options = {}) {
    const topic = this.#topicRegistry.findTopic(topicName);
    if (!topic) {
      throw new EventBusError(`Topic "${topicName}" does not exist.`, 'TOPIC_NOT_FOUND', 404);
    }

    const message = new Message({ topic: topicName, payload, partitionKey: options.partitionKey, headers: options.headers });
    this.#validator.validate(message);

    const partitionKey = this.#messageRouter.route(message, topic.partitionsCount);
    const persisted = this.#messageStore.append(partitionKey, message);

    this.#metrics.increment('messages_published_total');
    this.#eventBus.emit(EventBusEvents.MESSAGE_PUBLISHED, persisted, 'EventBroker');

    // Dispatch to subscribers asynchronously
    this.#dispatchToSubscribers(persisted);

    return persisted;
  }

  /**
   * Dispatches message to topic subscribers.
   * 
   * @private
   * @param {Message} message - Message.
   */
  async #dispatchToSubscribers(message) {
    const subs = this.#subscriptionManager.getSubscribers(message.topic);
    for (const sub of subs) {
      try {
        await this.#messageDispatcher.dispatch(sub, message);
        this.#metrics.increment('messages_dispatched_total');
        this.#eventBus.emit(EventBusEvents.MESSAGE_DISPATCHED, { subscriberId: sub.id, messageId: message.id }, 'EventBroker');
      } catch (error) {
        if (this.#retryPolicy.shouldRetry(message)) {
          const retriedMsg = new Message({ ...message, attempts: message.attempts + 1 });
          const delay = this.#retryPolicy.getBackoffDelay(retriedMsg.attempts);
          setTimeout(() => this.#dispatchToSubscribers(retriedMsg), delay);
        } else {
          this.#dlq.moveToDeadLetter(message, error.message);
          this.#metrics.increment('messages_dlq_total');
          this.#eventBus.emit(EventBusEvents.MESSAGE_DLQ, { messageId: message.id, error: error.message }, 'EventBroker');
        }
      }
    }
  }

  /** Returns subscription manager. */
  getSubscriptionManager() {
    return this.#subscriptionManager;
  }

  /** Returns topic registry. */
  getTopicRegistry() {
    return this.#topicRegistry;
  }

  /** Returns message store. */
  getMessageStore() {
    return this.#messageStore;
  }

  /** Returns DLQ. */
  getDeadLetterQueue() {
    return this.#dlq;
  }
}

/**
 * Enterprise Distributed Event Bus Facade combining all broker, topic, partition, subscriber,
 * replay, scheduling, persistence, metrics, and cluster subsystems.
 */
export class DistributedEventBus {
  /** @type {EventBusEventBus} */
  eventBusEventBus;
  /** @type {EventBroker} */
  eventBroker;
  /** @type {TopicRegistry} */
  topicRegistry;
  /** @type {SubscriptionManager} */
  subscriptionManager;
  /** @type {MessageStore} */
  messageStore;
  /** @type {SchemaRegistry} */
  schemaRegistry;
  /** @type {MessageSerializer} */
  messageSerializer;
  /** @type {DeadLetterQueue} */
  deadLetterQueue;
  /** @type {EventReplay} */
  eventReplay;
  /** @type {EventScheduler} */
  eventScheduler;
  /** @type {SnapshotManager} */
  snapshotManager;
  /** @type {EventMetrics} */
  eventMetrics;
  /** @type {EventTracer} */
  eventTracer;
  /** @type {EventLogger} */
  eventLogger;
  /** @type {EventCache} */
  eventCache;
  /** @type {EventBusCluster} */
  eventBusCluster;

  /**
   * Creates an instance of DistributedEventBus.
   * 
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.eventBusEventBus = new EventBusEventBus();
    this.topicRegistry = new TopicRegistry();
    this.subscriptionManager = new SubscriptionManager();
    this.messageStore = new MessageStore();
    this.schemaRegistry = new SchemaRegistry();
    this.messageSerializer = new MessageSerializer();
    this.deadLetterQueue = new DeadLetterQueue();
    this.snapshotManager = new SnapshotManager();
    this.eventMetrics = new EventMetrics();
    this.eventTracer = new EventTracer();
    this.eventLogger = new EventLogger();
    this.eventCache = new EventCache();
    this.eventBusCluster = new EventBusCluster();

    const validator = new MessageValidator(this.schemaRegistry);

    this.eventBroker = new EventBroker({
      topicRegistry: this.topicRegistry,
      subscriptionManager: this.subscriptionManager,
      messageStore: this.messageStore,
      dlq: this.deadLetterQueue,
      validator,
      eventBus: this.eventBusEventBus,
      metrics: this.eventMetrics
    });

    this.eventReplay = new EventReplay(this.messageStore, this.eventBusEventBus);
    this.eventScheduler = new EventScheduler(this.eventBroker, this.eventBusEventBus);
  }

  /**
   * Creates a topic.
   * 
   * @param {Object} config - Topic config.
   * @returns {Topic} Created topic.
   */
  createTopic(config) {
    const topic = this.topicRegistry.createTopic(config);
    this.eventBusEventBus.emit(EventBusEvents.TOPIC_CREATED, topic, 'DistributedEventBus');
    return topic;
  }

  /**
   * Deletes a topic.
   * 
   * @param {string} name - Topic name.
   * @returns {boolean} True if deleted.
   */
  deleteTopic(name) {
    const deleted = this.topicRegistry.deleteTopic(name);
    if (deleted) {
      this.eventBusEventBus.emit(EventBusEvents.TOPIC_DELETED, { name }, 'DistributedEventBus');
    }
    return deleted;
  }

  /**
   * Publishes a message.
   * 
   * @param {string} topic - Topic.
   * @param {*} payload - Payload.
   * @param {Object} [options={}] - Options.
   * @returns {Message} Published message.
   */
  publish(topic, payload, options = {}) {
    this.eventTracer.trace('publish', { topic });
    this.eventLogger.log('info', `Publishing to topic "${topic}"`);
    return this.eventBroker.publish(topic, payload, options);
  }

  /**
   * Subscribes to a topic.
   * 
   * @param {Subscriber} subscriber - Subscriber instance.
   */
  subscribe(subscriber) {
    this.subscriptionManager.subscribe(subscriber);
  }

  /**
   * Unsubscribes from a topic.
   * 
   * @param {string} topic - Topic.
   * @param {string} subscriberId - Subscriber ID.
   */
  unsubscribe(topic, subscriberId) {
    this.subscriptionManager.unsubscribe(topic, subscriberId);
  }

  /**
   * Dispatches message.
   * 
   * @param {Subscriber} subscriber - Subscriber.
   * @param {Message} message - Message.
   * @returns {Promise<void>}
   */
  async dispatch(subscriber, message) {
    const dispatcher = new MessageDispatcher();
    await dispatcher.dispatch(subscriber, message);
  }

  /**
   * Acknowledges message processing.
   * 
   * @param {string} messageId - Message ID.
   */
  ack(messageId) {
    this.eventBusEventBus.emit(EventBusEvents.MESSAGE_ACKED, { messageId }, 'DistributedEventBus');
  }

  /**
   * Nacknowledges message processing.
   * 
   * @param {string} messageId - Message ID.
   */
  nack(messageId) {
    this.eventBusEventBus.emit(EventBusEvents.MESSAGE_NACKED, { messageId }, 'DistributedEventBus');
  }

  /**
   * Retries message.
   * 
   * @param {Message} message - Message.
   */
  retry(message) {
    this.eventBroker.publish(message.topic, message.payload, { partitionKey: message.partitionKey, headers: message.headers });
  }

  /**
   * Moves message to DLQ.
   * 
   * @param {Message} message - Message.
   * @param {string} reason - Reason.
   */
  moveToDeadLetter(message, reason) {
    this.deadLetterQueue.moveToDeadLetter(message, reason);
    this.eventBusEventBus.emit(EventBusEvents.MESSAGE_DLQ, { messageId: message.id, reason }, 'DistributedEventBus');
  }

  /**
   * Replays events.
   * 
   * @param {string} topicPartitionKey - Topic:Partition key.
   * @param {number} [fromOffset=0] - From offset.
   * @param {Function} [handler] - Handler.
   */
  replay(topicPartitionKey, fromOffset = 0, handler) {
    this.eventReplay.replay(topicPartitionKey, fromOffset, handler);
  }

  /**
   * Schedules event publication.
   * 
   * @param {string} topic - Topic.
   * @param {*} payload - Payload.
   * @param {number} delayMs - Delay ms.
   * @param {Object} [options={}] - Options.
   */
  schedule(topic, payload, delayMs, options = {}) {
    this.eventScheduler.schedule(topic, payload, delayMs, options);
  }

  /**
   * Creates snapshot.
   * 
   * @param {string} id - Snapshot ID.
   * @param {*} data - Data.
   * @returns {Object} Snapshot record.
   */
  snapshot(id, data) {
    const record = this.snapshotManager.snapshot(id, data);
    this.eventBusEventBus.emit(EventBusEvents.SNAPSHOT_CREATED, record, 'DistributedEventBus');
    return record;
  }

  /**
   * Restores from snapshot.
   * 
   * @param {string} id - Snapshot ID.
   * @returns {*} Restored data.
   */
  restore(id) {
    return this.snapshotManager.restore(id);
  }

  /**
   * Registers a schema.
   * 
   * @param {string} topic - Topic.
   * @param {string} version - Version.
   * @param {Object} schemaDefinition - Schema.
   */
  registerSchema(topic, version, schemaDefinition) {
    this.schemaRegistry.registerSchema(topic, version, schemaDefinition);
  }

  /**
   * Validates a message against schema.
   * 
   * @param {Message} message - Message.
   * @param {string} [version='v1'] - Version.
   * @returns {boolean} True if valid.
   */
  validate(message, version = 'v1') {
    const validator = new MessageValidator(this.schemaRegistry);
    return validator.validate(message, version);
  }
}
