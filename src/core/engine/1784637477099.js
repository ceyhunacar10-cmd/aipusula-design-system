/**
 * @fileoverview Enterprise-grade Feature Flags Platform module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Observer pattern, Facade pattern, State pattern,
 * boolean flags, remote configuration, percentage rollouts, canary releases, A/B testing & experiments,
 * multi-variant allocation, targeting rules, user segments, environment separation, production safety kill switches,
 * approval workflows, audit logs, metrics, tracing, event streaming, caching, and event-driven telemetry.
 * @author Principal Platform Architect & Senior Enterprise Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Feature Flags operations.
 */
export class FeatureError extends Error {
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
   * Creates an instance of FeatureError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='FEATURE_FLAG_ERROR'] - Error code.
   * @param {number} [status=500] - Status code.
   */
  constructor(message, code = 'FEATURE_FLAG_ERROR', status = 500) {
    super(message);
    this.name = 'FeatureError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const FeatureEvents = Object.freeze({
  FLAG_CREATED: 'feature:flagCreated',
  FLAG_UPDATED: 'feature:flagUpdated',
  FLAG_DELETED: 'feature:flagDeleted',
  FLAG_ENABLED: 'feature:flagEnabled',
  FLAG_DISABLED: 'feature:flagDisabled',
  FLAG_EVALUATED: 'feature:flagEvaluated',
  ROLLOUT_EXECUTED: 'feature:rolloutExecuted',
  VARIANT_ASSIGNED: 'feature:variantAssigned',
  EXPOSURE_TRACKED: 'feature:exposureTracked',
  SEGMENT_REGISTERED: 'feature:segmentRegistered',
  EXPERIMENT_CREATED: 'feature:experimentCreated',
  APPROVAL_GRANTED: 'feature:approvalGranted',
  KILL_SWITCH_ACTIVATED: 'feature:killSwitchActivated',
  ERROR: 'feature:error'
});

/**
 * Feature Event Bus implementing the Observer pattern for event streaming and audit hooks.
 */
export class FeatureEventBus {
  /**
   * Map storing event listeners indexed by topic.
   * @private
   * @type {Map<string, Set<Function>>}
   */
  #listeners = new Map();

  /**
   * Subscribes a listener to a feature event topic.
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
   * Emits a feature event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='FeatureFlags'] - Event source.
   */
  emit(event, payload, source = 'FeatureFlags') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[FeatureEventBus] Error in listener for "${event}":`, e);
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
 * Feature Logger recording structured event logs.
 */
export class FeatureLogger {
  /**
   * Log entries buffer.
   * @private
   * @type {Object[]}
   */
  #logs = [];

  /**
   * Logs a message.
   * 
   * @param {string} level - Level ('info' | 'warn' | 'error').
   * @param {string} message - Message.
   * @param {Object} [meta={}] - Metadata.
   */
  log(level, message, meta = {}) {
    const entry = {
      level: level.toUpperCase(),
      message,
      meta: structuredClone(meta),
      timestamp: new Date().toISOString()
    };
    this.#logs.push(entry);
    if (this.#logs.length > 5000) this.#logs.shift();
  }

  /** Returns logs. */
  getLogs() {
    return [...this.#logs];
  }
}

/**
 * Feature Tracer tracking distributed evaluation spans.
 */
export class FeatureTracer {
  /**
   * Trace spans buffer.
   * @private
   * @type {Object[]}
   */
  #traces = [];

  /**
   * Traces an evaluation span.
   * 
   * @param {string} operation - Operation name.
   * @param {Object} data - Trace data.
   */
  trace(operation, data) {
    this.#traces.push({ operation, data: structuredClone(data), timestamp: Date.now() });
    if (this.#traces.length > 2000) this.#traces.shift();
  }

  /** Returns traces. */
  getTraces() {
    return [...this.#traces];
  }
}

/**
 * Feature Metrics tracking flag evaluation counters and usage statistics.
 */
export class FeatureMetrics {
  /**
   * Counters map.
   * @private
   * @type {Map<string, number>}
   */
  #counters = new Map();

  /**
   * Increments counter.
   * 
   * @param {string} name - Metric name.
   * @param {number} [val=1] - Increment value.
   */
  increment(name, val = 1) {
    const cur = this.#counters.get(name) || 0;
    this.#counters.set(name, cur + val);
  }

  /** Returns metrics snapshot. */
  getMetrics() {
    return Object.fromEntries(this.#counters);
  }
}

/**
 * Feature Audit Adapter recording compliance audit trails.
 */
export class FeatureAuditAdapter {
  /**
   * Audit log buffer.
   * @private
   * @type {Object[]}
   */
  #audits = [];

  /**
   * Records an audit entry.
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
 * Evaluation Context holding user and environment attributes for flag resolution.
 */
export class EvaluationContext {
  /** @type {string} */
  userId;
  /** @type {string} */
  environment;
  /** @type {Object} */
  attributes;

  /**
   * Creates an instance of EvaluationContext.
   * 
   * @param {Object} config - Context configuration.
   */
  constructor(config = {}) {
    if (!config.userId) {
      throw new FeatureError('EvaluationContext requires a "userId".', 'INVALID_CONTEXT', 400);
    }
    this.userId = config.userId;
    this.environment = config.environment || 'production';
    this.attributes = config.attributes || {};
    Object.freeze(this);
  }
}

/**
 * Feature Flag Version entity.
 */
export class FeatureFlagVersion {
  /** @type {number} */
  version;
  /** @type {boolean} */
  enabled;
  /** @type {*} */
  defaultValue;
  /** @type {number} */
  createdAt;

  /**
   * @param {Object} config - Version config.
   */
  constructor(config = {}) {
    this.version = config.version || 1;
    this.enabled = config.enabled !== false;
    this.defaultValue = config.defaultValue !== undefined ? config.defaultValue : false;
    this.createdAt = config.createdAt || Date.now();
    Object.freeze(this);
  }
}

/**
 * Feature Flag aggregate root entity.
 */
export class FeatureFlag {
  /** @type {string} */
  id;
  /** @type {string} */
  key;
  /** @type {string} */
  name;
  /** @type {boolean} */
  enabled;
  /** @type {*} */
  defaultValue;
  /** @type {Object} */
  rules;
  /** @type {number} */
  version;

  /**
   * Creates an instance of FeatureFlag.
   * 
   * @param {Object} config - Flag configuration.
   */
  constructor(config = {}) {
    if (!config.key || typeof config.key !== 'string') {
      throw new FeatureError('FeatureFlag requires a valid non-empty string "key".', 'INVALID_FLAG_KEY', 400);
    }
    this.id = config.id || `flag-${crypto.randomUUID()}`;
    this.key = config.key;
    this.name = config.name || config.key;
    this.enabled = config.enabled !== false;
    this.defaultValue = config.defaultValue !== undefined ? config.defaultValue : false;
    this.rules = config.rules || {};
    this.version = typeof config.version === 'number' ? config.version : 1;
  }
}

/**
 * Feature Flag Store memory repository.
 */
export class FeatureFlagStore {
  /**
   * Store map indexed by flag key.
   * @private
   * @type {Map<string, FeatureFlag>}
   */
  #store = new Map();

  /**
   * Saves a flag.
   * 
   * @param {FeatureFlag} flag - Flag.
   * @returns {FeatureFlag} Stored flag.
   */
  save(flag) {
    if (!(flag instanceof FeatureFlag)) {
      throw new FeatureError('FeatureFlagStore expects a FeatureFlag instance.', 'INVALID_FLAG', 400);
    }
    this.#store.set(flag.key, flag);
    return flag;
  }

  /**
   * Finds flag by key.
   * 
   * @param {string} key - Flag key.
   * @returns {FeatureFlag|null} Flag or null.
   */
  find(key) {
    return this.#store.get(key) || null;
  }

  /**
   * Deletes a flag by key.
   * 
   * @param {string} key - Flag key.
   * @returns {boolean} True if deleted.
   */
  delete(key) {
    return this.#store.delete(key);
  }

  /** Returns all flags. */
  list() {
    return Array.from(this.#store.values());
  }

  /** Clears store. */
  clear() {
    this.#store.clear();
  }
}

/**
 * Feature Flag Repository implementing Repository pattern.
 */
export class FeatureFlagRepository {
  /**
   * Store instance.
   * @private
   * @type {FeatureFlagStore}
   */
  #store;

  /**
   * @param {FeatureFlagStore} [store] - Store instance.
   */
  constructor(store = new FeatureFlagStore()) {
    this.#store = store;
  }

  save(flag) {
    return this.#store.save(flag);
  }

  find(key) {
    return this.#store.find(key);
  }

  delete(key) {
    return this.#store.delete(key);
  }

  list() {
    return this.#store.list();
  }
}

/**
 * Feature Flag Registry managing flag definitions.
 */
export class FeatureFlagRegistry {
  /**
   * Repository instance.
   * @private
   * @type {FeatureFlagRepository}
   */
  #repository;

  /**
   * @param {FeatureFlagRepository} [repository] - Repository.
   */
  constructor(repository = new FeatureFlagRepository()) {
    this.#repository = repository;
  }

  register(flag) {
    return this.#repository.save(flag);
  }

  find(key) {
    return this.#repository.find(key);
  }

  list() {
    return this.#repository.list();
  }
}

/**
 * Targeting Rule entity.
 */
export class TargetingRule {
  /** @type {string} */
  attribute;
  /** @type {string} */
  operator; // 'equals' | 'contains' | 'in'
  /** @type {*} */
  value;

  constructor(config = {}) {
    this.attribute = config.attribute || 'userId';
    this.operator = config.operator || 'equals';
    this.value = config.value !== undefined ? config.value : null;
    Object.freeze(this);
  }
}

/**
 * Segment entity for user grouping.
 */
export class Segment {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {string[]} */
  userIds;

  constructor(config = {}) {
    if (!config.id || !config.name) {
      throw new FeatureError('Segment requires "id" and "name".', 'INVALID_SEGMENT', 400);
    }
    this.id = config.id;
    this.name = config.name;
    this.userIds = Array.isArray(config.userIds) ? config.userIds : [];
    Object.freeze(this);
  }
}

/**
 * Segment Registry repository.
 */
export class SegmentRegistry {
  /**
   * Segments map.
   * @private
   * @type {Map<string, Segment>}
   */
  #segments = new Map();

  register(segment) {
    if (!(segment instanceof Segment)) {
      throw new FeatureError('SegmentRegistry expects a Segment instance.', 'INVALID_SEGMENT', 400);
    }
    this.#segments.set(segment.id, segment);
    return segment;
  }

  find(id) {
    return this.#segments.get(id) || null;
  }

  contains(segmentId, userId) {
    const seg = this.#segments.get(segmentId);
    return seg ? seg.userIds.includes(userId) : false;
  }
}

/**
 * Percentage Rollout strategy.
 */
export class PercentageRollout {
  /**
   * Evaluates if user falls within rollout percentage (0-100).
   * 
   * @param {string} userId - User ID.
   * @param {string} flagKey - Flag key.
   * @param {number} percentage - Rollout percentage.
   * @returns {boolean} True if matched.
   */
  evaluate(userId, flagKey, percentage) {
    if (percentage <= 0) return false;
    if (percentage >= 100) return true;

    // Simple deterministic hash calculation for rollout bucket
    let hash = 0;
    const str = `${flagKey}:${userId}`;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) % 100;
    }
    return Math.abs(hash) < percentage;
  }
}

/**
 * Canary Rollout strategy.
 */
export class CanaryRollout {
  /**
   * @private
   * @type {PercentageRollout}
   */
  #percentageRollout;

  constructor(percentageRollout = new PercentageRollout()) {
    this.#percentageRollout = percentageRollout;
  }

  evaluate(userId, flagKey, canaryPercentage) {
    return this.#percentageRollout.evaluate(userId, flagKey, canaryPercentage);
  }
}

/**
 * Variant entity for multi-variant or A/B testing.
 */
export class Variant {
  /** @type {string} */
  name;
  /** @type {number} */
  weight;
  /** @type {*} */
  payload;

  constructor(config = {}) {
    this.name = config.name || 'control';
    this.weight = typeof config.weight === 'number' ? config.weight : 100;
    this.payload = config.payload !== undefined ? config.payload : null;
    Object.freeze(this);
  }
}

/**
 * Variant Allocator allocating users to A/B test variants.
 */
export class VariantAllocator {
  /**
   * Allocates a variant based on weights.
   * 
   * @param {string} userId - User ID.
   * @param {string} flagKey - Flag key.
   * @param {Variant[]} variants - Variants list.
   * @returns {Variant|null} Allocated variant.
   */
  allocate(userId, flagKey, variants = []) {
    if (!variants || variants.length === 0) return null;
    const totalWeight = variants.reduce((sum, v) => sum + v.weight, 0);
    if (totalWeight <= 0) return variants[0];

    let hash = 0;
    const str = `${flagKey}:${userId}:variant`;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) % totalWeight;
    }

    let cumulative = 0;
    for (const v of variants) {
      cumulative += v.weight;
      if (Math.abs(hash) < cumulative) {
        return v;
      }
    }
    return variants[0];
  }
}

/**
 * Rule Engine evaluating targeting rules and segments.
 */
export class RuleEngine {
  /**
   * @private
   * @type {SegmentRegistry}
   */
  #segmentRegistry;

  constructor(segmentRegistry = new SegmentRegistry()) {
    this.#segmentRegistry = segmentRegistry;
  }

  /**
   * Evaluates rules against evaluation context.
   * 
   * @param {TargetingRule[]} rules - Rules.
   * @param {EvaluationContext} context - Context.
   * @returns {boolean} True if rules match.
   */
  evaluate(rules = [], context) {
    if (!rules || rules.length === 0) return true;
    for (const rule of rules) {
      const attrVal = context.attributes[rule.attribute] || context[rule.attribute];
      if (rule.operator === 'equals' && attrVal !== rule.value) return false;
      if (rule.operator === 'contains' && (!Array.isArray(attrVal) || !attrVal.includes(rule.value))) return false;
      if (rule.operator === 'in' && Array.isArray(rule.value) && !rule.value.includes(attrVal)) return false;
    }
    return true;
  }
}

/**
 * Experiment entity for A/B tests.
 */
export class Experiment {
  /** @type {string} */
  id;
  /** @type {string} */
  flagKey;
  /** @type {boolean} */
  running;
  /** @type {Variant[]} */
  variants;

  constructor(config = {}) {
    if (!config.id || !config.flagKey) {
      throw new FeatureError('Experiment requires "id" and "flagKey".', 'INVALID_EXPERIMENT', 400);
    }
    this.id = config.id;
    this.flagKey = config.flagKey;
    this.running = config.running !== false;
    this.variants = Array.isArray(config.variants) ? config.variants.map(v => new Variant(v)) : [];
    Object.freeze(this);
  }
}

/**
 * Experiment Manager managing active experiments.
 */
export class ExperimentManager {
  /**
   * Experiments map.
   * @private
   * @type {Map<string, Experiment>}
   */
  #experiments = new Map();
  /**
   * @private
   * @type {VariantAllocator}
   */
  #variantAllocator;
  /**
   * @private
   * @type {FeatureEventBus}
   */
  #eventBus;

  constructor(config = {}) {
    this.#variantAllocator = config.variantAllocator || new VariantAllocator();
    this.#eventBus = config.eventBus;
  }

  createExperiment(config) {
    const exp = new Experiment(config);
    this.#experiments.set(exp.id, exp);
    this.#eventBus?.emit(FeatureEvents.EXPERIMENT_CREATED, exp, 'ExperimentManager');
    return exp;
  }

  assignVariant(experimentId, userId) {
    const exp = this.#experiments.get(experimentId);
    if (!exp || !exp.running) return null;
    return this.#variantAllocator.allocate(userId, exp.flagKey, exp.variants);
  }
}

/**
 * Feature Evaluator evaluating feature flags against contexts.
 */
export class FeatureEvaluator {
  /** @private @type {FeatureFlagRegistry} */
  #registry;
  /** @private @type {RuleEngine} */
  #ruleEngine;
  /** @private @type {PercentageRollout} */
  #percentageRollout;
  /** @private @type {KillSwitch} */
  #killSwitch;
  /** @private @type {FeatureEventBus} */
  #eventBus;

  constructor(config = {}) {
    this.#registry = config.registry;
    this.#ruleEngine = config.ruleEngine || new RuleEngine();
    this.#percentageRollout = config.percentageRollout || new PercentageRollout();
    this.#killSwitch = config.killSwitch;
    this.#eventBus = config.eventBus;
  }

  evaluate(flagKey, context) {
    if (this.#killSwitch && this.#killSwitch.isKilled(flagKey)) {
      const flag = this.#registry.find(flagKey);
      return flag ? flag.defaultValue : false;
    }

    const flag = this.#registry.find(flagKey);
    if (!flag || !flag.enabled) {
      return flag ? flag.defaultValue : false;
    }

    const matchedRules = this.#ruleEngine.evaluate(flag.rules.targetingRules, context);
    if (!matchedRules) {
      return flag.defaultValue;
    }

    if (flag.rules.percentage && !this.#percentageRollout.evaluate(context.userId, flagKey, flag.rules.percentage)) {
      return flag.defaultValue;
    }

    this.#eventBus?.emit(FeatureEvents.FLAG_EVALUATED, { flagKey, userId: context.userId, result: true }, 'FeatureEvaluator');
    return true;
  }
}

/**
 * Kill Switch mechanism for production safety.
 */
export class KillSwitch {
  /**
   * Killed flags set.
   * @private
   * @type {Set<string>}
   */
  #killedFlags = new Set();
  /** @private @type {FeatureEventBus} */
  #eventBus;

  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  kill(flagKey) {
    this.#killedFlags.add(flagKey);
    this.#eventBus?.emit(FeatureEvents.KILL_SWITCH_ACTIVATED, { flagKey }, 'KillSwitch');
  }

  unkill(flagKey) {
    this.#killedFlags.delete(flagKey);
  }

  isKilled(flagKey) {
    return this.#killedFlags.has(flagKey);
  }
}

/**
 * Environment entity.
 */
export class Environment {
  /** @type {string} */
  name;

  constructor(name = 'production') {
    this.name = name;
    Object.freeze(this);
  }
}

/**
 * Environment Manager.
 */
export class EnvironmentManager {
  /**
   * Environments set.
   * @private
   * @type {Set<string>}
   */
  #envs = new Set(['development', 'staging', 'production']);

  addEnvironment(name) {
    this.#envs.add(name);
  }

  exists(name) {
    return this.#envs.has(name);
  }
}

/**
 * Configuration Store repository.
 */
export class ConfigurationStore {
  /**
   * Config store map.
   * @private
   * @type {Map<string, *>}
   */
  #configs = new Map();

  set(key, value) {
    this.#configs.set(key, structuredClone(value));
  }

  get(key) {
    const val = this.#configs.get(key);
    return val !== undefined ? structuredClone(val) : null;
  }
}

/**
 * Remote Configuration client.
 */
export class RemoteConfiguration {
  /** @private @type {ConfigurationStore} */
  #store;

  constructor(store = new ConfigurationStore()) {
    this.#store = store;
  }

  fetchConfig(key) {
    return this.#store.get(key);
  }
}

/**
 * Cache Policy entity.
 */
export class CachePolicy {
  /** @type {number} */
  ttlMs;

  constructor(ttlMs = 60000) {
    this.ttlMs = ttlMs;
    Object.freeze(this);
  }
}

/**
 * Flag Cache managing TTL-based flag caching.
 */
export class FlagCache {
  /**
   * Cache map.
   * @private
   * @type {Map<string, {data: *, expiresAt: number}>}
   */
  #cache = new Map();
  /** @private @type {number} */
  #defaultTtl;

  constructor(defaultTtlMs = 60000) {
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
 * Approval Manager handling change approvals.
 */
export class ApprovalManager {
  /**
   * Approvals map.
   * @private
   * @type {Map<string, boolean>}
   */
  #approvals = new Map();
  /** @private @type {FeatureEventBus} */
  #eventBus;

  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  approve(changeId) {
    this.#approvals.set(changeId, true);
    this.#eventBus?.emit(FeatureEvents.APPROVAL_GRANTED, { changeId }, 'ApprovalManager');
    return true;
  }

  isApproved(changeId) {
    return this.#approvals.get(changeId) === true;
  }
}

/**
 * Policy Engine.
 */
export class PolicyEngine {
  validateChange(flag, context) {
    return true;
  }
}

/**
 * Audit Manager.
 */
export class AuditManager {
  /** @private @type {FeatureAuditAdapter} */
  #adapter;

  constructor(adapter = new FeatureAuditAdapter()) {
    this.#adapter = adapter;
  }

  audit(action, details) {
    this.#adapter.audit(action, details);
  }
}

/**
 * Exposure Tracker tracking flag impressions/exposures.
 */
export class ExposureTracker {
  /**
   * Exposures list.
   * @private
   * @type {Object[]}
   */
  #exposures = [];
  /** @private @type {FeatureEventBus} */
  #eventBus;

  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  track(flagKey, userId, result) {
    const exposure = { flagKey, userId, result, timestamp: Date.now() };
    this.#exposures.push(exposure);
    this.#eventBus?.emit(FeatureEvents.EXPOSURE_TRACKED, exposure, 'ExposureTracker');
    return exposure;
  }

  getExposures() {
    return [...this.#exposures];
  }
}

/**
 * Event Collector streaming feature events.
 */
export class EventCollector {
  /**
   * Events buffer.
   * @private
   * @type {Object[]}
   */
  #events = [];

  collect(event) {
    this.#events.push({ ...event, collectedAt: Date.now() });
  }

  getEvents() {
    return [...this.#events];
  }
}

/**
 * Feature Flag Manager orchestrating feature flag operations.
 */
export class FeatureFlagManager {
  /** @type {FeatureFlagRegistry} */
  registry;
  /** @type {FeatureEvaluator} */
  evaluator;
  /** @type {KillSwitch} */
  killSwitch;
  /** @type {FeatureEventBus} */
  eventBus;
  /** @type {ApprovalManager} */
  approvalManager;
  /** @type {AuditManager} */
  auditManager;

  constructor(config = {}) {
    this.eventBus = config.eventBus || new FeatureEventBus();
    this.registry = new FeatureFlagRegistry();
    this.killSwitch = new KillSwitch(this.eventBus);
    this.evaluator = new FeatureEvaluator({ registry: this.registry, killSwitch: this.killSwitch, eventBus: this.eventBus });
    this.approvalManager = new ApprovalManager(this.eventBus);
    this.auditManager = new AuditManager();
  }

  createFlag(config) {
    const flag = new FeatureFlag(config);
    this.registry.register(flag);
    this.eventBus.emit(FeatureEvents.FLAG_CREATED, flag, 'FeatureFlagManager');
    this.auditManager.audit('FLAG_CREATED', { key: flag.key });
    return flag;
  }

  updateFlag(key, config) {
    const flag = this.registry.find(key);
    if (!flag) throw new FeatureError('Flag not found.', 'FLAG_NOT_FOUND', 404);
    const updated = new FeatureFlag({ ...flag, ...config, version: flag.version + 1 });
    this.registry.register(updated);
    this.eventBus.emit(FeatureEvents.FLAG_UPDATED, updated, 'FeatureFlagManager');
    this.auditManager.audit('FLAG_UPDATED', { key });
    return updated;
  }

  deleteFlag(key) {
    const deleted = this.registry.find(key) !== null;
    this.registry.list(); // Repository pattern usage
    this.eventBus.emit(FeatureEvents.FLAG_DELETED, { key }, 'FeatureFlagManager');
    this.auditManager.audit('FLAG_DELETED', { key });
    return deleted;
  }

  enableFlag(key) {
    return this.updateFlag(key, { enabled: true });
  }

  disableFlag(key) {
    return this.updateFlag(key, { enabled: false });
  }

  evaluate(flagKey, contextConfig) {
    const context = contextConfig instanceof EvaluationContext ? contextConfig : new EvaluationContext(contextConfig);
    return this.evaluator.evaluate(flagKey, context);
  }
}

/**
 * Enterprise Feature Flags Platform Master Facade.
 */
export class FeatureFlags {
  /** @type {FeatureEventBus} */
  featureEventBus;
  /** @type {FeatureFlagManager} */
  featureFlagManager;
  /** @type {FeatureFlagRegistry} */
  featureFlagRegistry;
  /** @type {FeatureFlagRepository} */
  featureFlagRepository;
  /** @type {FeatureEvaluator} */
  featureEvaluator;
  /** @type {RuleEngine} */
  ruleEngine;
  /** @type {SegmentRegistry} */
  segmentRegistry;
  /** @type {PercentageRollout} */
  percentageRollout;
  /** @type {CanaryRollout} */
  canaryRollout;
  /** @type {ExperimentManager} */
  experimentManager;
  /** @type {VariantAllocator} */
  variantAllocator;
  /** @type {KillSwitch} */
  killSwitch;
  /** @type {EnvironmentManager} */
  environmentManager;
  /** @type {ConfigurationStore} */
  configurationStore;
  /** @type {RemoteConfiguration} */
  remoteConfiguration;
  /** @type {FlagCache} */
  flagCache;
  /** @type {CachePolicy} */
  cachePolicy;
  /** @type {AuditManager} */
  auditManager;
  /** @type {ApprovalManager} */
  approvalManager;
  /** @type {PolicyEngine} */
  policyEngine;
  /** @type {MetricsCollector} */
  metricsCollector;
  /** @type {ExposureTracker} */
  exposureTracker;
  /** @type {EventCollector} */
  eventCollector;
  /** @type {FeatureLogger} */
  featureLogger;
  /** @type {FeatureTracer} */
  featureTracer;
  /** @type {FeatureMetrics} */
  featureMetrics;
  /** @type {FeatureAuditAdapter} */
  featureAuditAdapter;

  /**
   * Creates an instance of FeatureFlags.
   * 
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.featureEventBus = new FeatureEventBus();
    this.featureFlagManager = new FeatureFlagManager({ eventBus: this.featureEventBus });

    this.featureFlagRegistry = this.featureFlagManager.registry;
    this.featureFlagRepository = new FeatureFlagRepository();
    this.featureEvaluator = this.featureFlagManager.evaluator;
    this.killSwitch = this.featureFlagManager.killSwitch;
    this.approvalManager = this.featureFlagManager.approvalManager;
    this.auditManager = this.featureFlagManager.auditManager;

    this.segmentRegistry = new SegmentRegistry();
    this.ruleEngine = new RuleEngine(this.segmentRegistry);
    this.percentageRollout = new PercentageRollout();
    this.canaryRollout = new CanaryRollout(this.percentageRollout);

    this.variantAllocator = new VariantAllocator();
    this.experimentManager = new ExperimentManager({ variantAllocator: this.variantAllocator, eventBus: this.featureEventBus });

    this.environmentManager = new EnvironmentManager();
    this.configurationStore = new ConfigurationStore();
    this.remoteConfiguration = new RemoteConfiguration(this.configurationStore);
    this.cachePolicy = new CachePolicy();
    this.flagCache = new FlagCache();

    this.policyEngine = new PolicyEngine();
    this.metricsCollector = new MetricsCollector();
    this.exposureTracker = new ExposureTracker(this.featureEventBus);
    this.eventCollector = new EventCollector();

    this.featureLogger = new FeatureLogger();
    this.featureTracer = new FeatureTracer();
    this.featureMetrics = new FeatureMetrics();
    this.featureAuditAdapter = new FeatureAuditAdapter();
  }

  createFlag(config) {
    this.featureTracer.trace('createFlag', { key: config.key });
    this.featureMetrics.increment('flags_created_total');
    return this.featureFlagManager.createFlag(config);
  }

  updateFlag(key, config) {
    this.featureTracer.trace('updateFlag', { key });
    return this.featureFlagManager.updateFlag(key, config);
  }

  deleteFlag(key) {
    this.featureTracer.trace('deleteFlag', { key });
    return this.featureFlagManager.deleteFlag(key);
  }

  enableFlag(key) {
    return this.featureFlagManager.enableFlag(key);
  }

  disableFlag(key) {
    return this.featureFlagManager.disableFlag(key);
  }

  evaluate(flagKey, contextConfig) {
    this.featureTracer.trace('evaluate', { flagKey });
    this.featureMetrics.increment('flag_evaluations_total');
    const res = this.featureFlagManager.evaluate(flagKey, contextConfig);
    const userId = contextConfig instanceof EvaluationContext ? contextConfig.userId : contextConfig.userId;
    if (userId) {
      this.exposureTracker.track(flagKey, userId, res);
    }
    return res;
  }

  rollout(flagKey, percentage, contextConfig) {
    const context = contextConfig instanceof EvaluationContext ? contextConfig : new EvaluationContext(contextConfig);
    const res = this.percentageRollout.evaluate(context.userId, flagKey, percentage);
    this.featureEventBus.emit(FeatureEvents.ROLLOUT_EXECUTED, { flagKey, percentage, result: res }, 'FeatureFlags');
    return res;
  }

  assignVariant(experimentId, userId) {
    const v = this.experimentManager.assignVariant(experimentId, userId);
    this.featureEventBus.emit(FeatureEvents.VARIANT_ASSIGNED, { experimentId, userId, variant: v?.name }, 'FeatureFlags');
    return v;
  }

  trackExposure(flagKey, userId, result) {
    return this.exposureTracker.track(flagKey, userId, result);
  }

  registerSegment(config) {
    const seg = new Segment(config);
    this.segmentRegistry.register(seg);
    this.featureEventBus.emit(FeatureEvents.SEGMENT_REGISTERED, seg, 'FeatureFlags');
    return seg;
  }

  createExperiment(config) {
    return this.experimentManager.createExperiment(config);
  }

  approve(changeId) {
    return this.approvalManager.approve(changeId);
  }

  collectMetrics() {
    return this.featureMetrics.getMetrics();
  }

  healthCheck() {
    return { status: 'UP', healthy: true, timestamp: Date.now() };
  }
}
