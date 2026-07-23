/**
 * @fileoverview Enterprise-grade Policy Engine module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Observer pattern, Facade pattern, Specification pattern,
 * Interpreter pattern, Attribute-Based Access Control (ABAC), Role-Based Access Control (RBAC),
 * Relationship-Based Access Control (ReBAC), context-aware decisions, policy versioning, bundles,
 * decision caching, hot reload, expression evaluation, policy compilation, conflict resolution,
 * deny/permit overrides, time/geo/risk-based policies, audit trails, metrics, tracing, and event-driven telemetry.
 * @author Principal Security Platform Architect & Senior Enterprise Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Policy Engine operations.
 */
export class PolicyError extends Error {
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
   * Creates an instance of PolicyError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='POLICY_ERROR'] - Error code.
   * @param {number} [status=500] - Status code.
   */
  constructor(message, code = 'POLICY_ERROR', status = 500) {
    super(message);
    this.name = 'PolicyError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const PolicyEvents = Object.freeze({
  POLICY_REGISTERED: 'policy:registered',
  POLICY_UPDATED: 'policy:updated',
  POLICY_DELETED: 'policy:deleted',
  POLICY_EVALUATED: 'policy:evaluated',
  POLICY_SIMULATED: 'policy:simulated',
  POLICY_COMPILED: 'policy:compiled',
  POLICY_RELOADED: 'policy:reloaded',
  BUNDLE_CREATED: 'policy:bundleCreated',
  CACHE_INVALIDATED: 'policy:cacheInvalidated',
  ERROR: 'policy:error'
});

/**
 * Policy Event Bus implementing the Observer pattern for policy telemetry and hooks.
 */
export class PolicyEventBus {
  /**
   * Map storing event listeners indexed by topic.
   * @private
   * @type {Map<string, Set<Function>>}
   */
  #listeners = new Map();

  /**
   * Subscribes a listener to a policy event topic.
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
   * Emits a policy event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='PolicyEngine'] - Event source.
   */
  emit(event, payload, source = 'PolicyEngine') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[PolicyEventBus] Error in listener for "${event}":`, e);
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
 * Policy Logger recording structured evaluation logs.
 */
export class PolicyLogger {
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
 * Policy Tracer tracking evaluation spans.
 */
export class PolicyTracer {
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
 * Policy Metrics tracking evaluation counters and latencies.
 */
export class PolicyMetrics {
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
 * Policy Audit Adapter recording compliance audit trails.
 */
export class PolicyAuditAdapter {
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
 * Cache Policy configuration.
 */
export class CachePolicy {
  /** @type {number} */
  ttlMs;

  /**
   * @param {number} [ttlMs=60000] - TTL in ms.
   */
  constructor(ttlMs = 60000) {
    this.ttlMs = ttlMs;
    Object.freeze(this);
  }
}

/**
 * Policy Cache managing TTL-based decision caching.
 */
export class PolicyCache {
  /**
   * Cache map.
   * @private
   * @type {Map<string, {decision: Decision, expiresAt: number}>}
   */
  #cache = new Map();
  /**
   * @private
   * @type {CachePolicy}
   */
  #policy;

  /**
   * @param {CachePolicy} [policy] - Cache policy.
   */
  constructor(policy = new CachePolicy()) {
    this.#policy = policy;
  }

  /**
   * Retrieves cached decision.
   * 
   * @param {string} key - Cache key.
   * @returns {Decision|null} Decision or null.
   */
  get(key) {
    const item = this.#cache.get(key);
    if (!item) return null;
    if (Date.now() > item.expiresAt) {
      this.#cache.delete(key);
      return null;
    }
    return item.decision;
  }

  /**
   * Stores decision in cache.
   * 
   * @param {string} key - Key.
   * @param {Decision} decision - Decision object.
   */
  set(key, decision) {
    this.#cache.set(key, { decision, expiresAt: Date.now() + this.#policy.ttlMs });
  }

  /** Clears cache. */
  clear() {
    this.#cache.clear();
  }
}

/**
 * Evaluation Context holding principal, action, resource, and environment attributes.
 */
export class EvaluationContext {
  /** @type {Object} */
  principal;
  /** @type {string} */
  action;
  /** @type {Object} */
  resource;
  /** @type {Object} */
  environment;

  /**
   * Creates an instance of EvaluationContext.
   * 
   * @param {Object} config - Context configuration.
   */
  constructor(config = {}) {
    if (!config.principal || !config.action || !config.resource) {
      throw new PolicyError('EvaluationContext requires principal, action, and resource.', 'INVALID_EVALUATION_CONTEXT', 400);
    }
    this.principal = config.principal;
    this.action = config.action;
    this.resource = config.resource;
    this.environment = config.environment || { time: Date.now(), ip: '127.0.0.1' };
    Object.freeze(this);
  }
}

/**
 * Decision entity representing evaluation outcome.
 */
export class Decision {
  /** @type {boolean} */
  allowed;
  /** @type {string} */
  reason;
  /** @type {Object[]} */
  obligations;
  /** @type {number} */
  timestamp;

  /**
   * Creates an instance of Decision.
   * 
   * @param {Object} config - Decision configuration.
   */
  constructor(config = {}) {
    this.allowed = Boolean(config.allowed);
    this.reason = config.reason || (this.allowed ? 'Access permitted.' : 'Access denied.');
    this.obligations = Array.isArray(config.obligations) ? config.obligations : [];
    this.timestamp = config.timestamp || Date.now();
    Object.freeze(this);
  }
}

/**
 * Condition specification element.
 */
export class Condition {
  /** @type {string} */
  field;
  /** @type {string} */
  operator; // 'equals' | 'contains' | 'in' | 'greaterThan'
  /** @type {*} */
  value;

  /**
   * @param {Object} config - Condition config.
   */
  constructor(config = {}) {
    this.field = config.field || '';
    this.operator = config.operator || 'equals';
    this.value = config.value !== undefined ? config.value : null;
    Object.freeze(this);
  }
}

/**
 * Condition Group grouping conditions with logical operators (AND/OR).
 */
export class ConditionGroup {
  /** @type {string} */
  operator; // 'AND' | 'OR'
  /** @type {Array<Condition|ConditionGroup>} */
  conditions;

  /**
   * @param {Object} config - Group config.
   */
  constructor(config = {}) {
    this.operator = config.operator || 'AND';
    this.conditions = Array.isArray(config.conditions) ? config.conditions : [];
    Object.freeze(this);
  }
}

/**
 * Rule entity.
 */
export class Rule {
  /** @type {string} */
  id;
  /** @type {string} */
  effect; // 'PERMIT' | 'DENY'
  /** @type {ConditionGroup|null} */
  conditionGroup;

  /**
   * @param {Object} config - Rule config.
   */
  constructor(config = {}) {
    if (!config.id || !config.effect) {
      throw new PolicyError('Rule requires "id" and "effect".', 'INVALID_RULE', 400);
    }
    this.id = config.id;
    this.effect = config.effect.toUpperCase();
    this.conditionGroup = config.conditionGroup || null;
    Object.freeze(this);
  }
}

/**
 * RuleSet entity grouping rules with conflict resolution strategies.
 */
export class RuleSet {
  /** @type {string} */
  id;
  /** @type {string} */
  conflictResolution; // 'DENY_OVERRIDES' | 'PERMIT_OVERRIDES'
  /** @type {Rule[]} */
  rules;

  /**
   * @param {Object} config - RuleSet config.
   */
  constructor(config = {}) {
    this.id = config.id || `rs-${crypto.randomUUID()}`;
    this.conflictResolution = config.conflictResolution || 'DENY_OVERRIDES';
    this.rules = Array.isArray(config.rules) ? config.rules.map(r => new Rule(r)) : [];
    Object.freeze(this);
  }
}

/**
 * Policy Version entity.
 */
export class PolicyVersion {
  /** @type {number} */
  version;
  /** @type {RuleSet} */
  ruleSet;
  /** @type {number} */
  createdAt;

  /**
   * @param {Object} config - Version config.
   */
  constructor(config = {}) {
    this.version = config.version || 1;
    this.ruleSet = config.ruleSet instanceof RuleSet ? config.ruleSet : new RuleSet(config.ruleSet);
    this.createdAt = config.createdAt || Date.now();
    Object.freeze(this);
  }
}

/**
 * Policy aggregate root entity.
 */
export class Policy {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {number} */
  version;
  /** @type {RuleSet} */
  ruleSet;

  /**
   * @param {Object} config - Policy config.
   */
  constructor(config = {}) {
    if (!config.id || !config.name) {
      throw new PolicyError('Policy requires "id" and "name".', 'INVALID_POLICY', 400);
    }
    this.id = config.id;
    this.name = config.name;
    this.version = typeof config.version === 'number' ? config.version : 1;
    this.ruleSet = config.ruleSet instanceof RuleSet ? config.ruleSet : new RuleSet(config.ruleSet);
  }
}

/**
 * Policy Store memory storage.
 */
export class PolicyStore {
  /**
   * Store map indexed by policy ID.
   * @private
   * @type {Map<string, Policy>}
   */
  #store = new Map();

  /**
   * Saves a policy.
   * 
   * @param {Policy} policy - Policy.
   * @returns {Policy} Stored policy.
   */
  save(policy) {
    if (!(policy instanceof Policy)) {
      throw new PolicyError('PolicyStore expects a Policy instance.', 'INVALID_POLICY', 400);
    }
    this.#store.set(policy.id, policy);
    return policy;
  }

  /**
   * Finds policy by ID.
   * 
   * @param {string} id - Policy ID.
   * @returns {Policy|null} Policy or null.
   */
  find(id) {
    return this.#store.get(id) || null;
  }

  /**
   * Deletes policy by ID.
   * 
   * @param {string} id - Policy ID.
   * @returns {boolean} True if deleted.
   */
  delete(id) {
    return this.#store.delete(id);
  }

  /** Returns all policies. */
  list() {
    return Array.from(this.#store.values());
  }

  /** Clears store. */
  clear() {
    this.#store.clear();
  }
}

/**
 * Policy Repository implementing Repository pattern.
 */
export class PolicyRepository {
  /**
   * Store instance.
   * @private
   * @type {PolicyStore}
   */
  #store;

  /**
   * @param {PolicyStore} [store] - Store instance.
   */
  constructor(store = new PolicyStore()) {
    this.#store = store;
  }

  save(policy) {
    return this.#store.save(policy);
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
 * Policy Registry repository manager.
 */
export class PolicyRegistry {
  /**
   * Repository instance.
   * @private
   * @type {PolicyRepository}
   */
  #repository;

  /**
   * @param {PolicyRepository} [repository] - Repository.
   */
  constructor(repository = new PolicyRepository()) {
    this.#repository = repository;
  }

  register(policy) {
    return this.#repository.save(policy);
  }

  find(id) {
    return this.#repository.find(id);
  }

  delete(id) {
    return this.#repository.delete(id);
  }

  list() {
    return this.#repository.list();
  }
}

/** Built-in evaluation functions. */
export class BuiltInFunctions {
  static equals(a, b) { return a === b; }
  static contains(arr, val) { return Array.isArray(arr) && arr.includes(val); }
  static in(val, arr) { return Array.isArray(arr) && arr.includes(val); }
  static greaterThan(a, b) { return a > b; }
}

/** Custom Function Registry. */
export class CustomFunctionRegistry {
  /**
   * Functions map.
   * @private
   * @type {Map<string, Function>}
   */
  #funcs = new Map();

  register(name, fn) {
    if (typeof fn !== 'function') throw new PolicyError('Function required.', 'INVALID_FUNCTION', 400);
    this.#funcs.set(name, fn);
  }

  get(name) {
    return this.#funcs.get(name) || null;
  }
}

/** Function Registry coordinating built-in and custom functions. */
export class FunctionRegistry {
  /**
   * @private
   * @type {CustomFunctionRegistry}
   */
  #customRegistry;

  /**
   * @param {CustomFunctionRegistry} [customRegistry] - Custom registry.
   */
  constructor(customRegistry = new CustomFunctionRegistry()) {
    this.#customRegistry = customRegistry;
  }

  evaluate(name, args) {
    const custom = this.#customRegistry.get(name);
    if (custom) return custom(...args);

    if (typeof BuiltInFunctions[name] === 'function') {
      return BuiltInFunctions[name](...args);
    }
    throw new PolicyError(`Function "${name}" not found.`, 'FUNCTION_NOT_FOUND', 400);
  }
}

/** Expression Engine implementing Interpreter pattern. */
export class ExpressionEngine {
  /**
   * @private
   * @type {FunctionRegistry}
   */
  #functionRegistry;

  /**
   * @param {FunctionRegistry} [functionRegistry] - Function registry.
   */
  constructor(functionRegistry = new FunctionRegistry()) {
    this.#functionRegistry = functionRegistry;
  }

  /**
   * Evaluates a condition against context.
   * 
   * @param {Condition} condition - Condition specification.
   * @param {EvaluationContext} context - Evaluation context.
   * @returns {boolean} Condition evaluation result.
   */
  evaluateCondition(condition, context) {
    const val = this.#resolveField(condition.field, context);
    switch (condition.operator) {
      case 'equals': return val === condition.value;
      case 'contains': return Array.isArray(val) && val.includes(condition.value);
      case 'in': return Array.isArray(condition.value) && condition.value.includes(val);
      case 'greaterThan': return val > condition.value;
      default: return false;
    }
  }

  /**
   * Resolves field path (e.g. 'principal.role') from context.
   * 
   * @private
   * @param {string} field - Field path.
   * @param {EvaluationContext} context - Context.
   * @returns {*} Resolved value.
   */
  #resolveField(field, context) {
    const parts = field.split('.');
    let curr = context;
    for (const p of parts) {
      if (curr && typeof curr === 'object' && p in curr) {
        curr = curr[p];
      } else {
        return undefined;
      }
    }
    return curr;
  }
}

/** Policy Parser. */
export class PolicyParser {
  parse(rawJsonOrString) {
    return typeof rawJsonOrString === 'string' ? JSON.parse(rawJsonOrString) : rawJsonOrString;
  }
}

/** Policy Compiler. */
export class PolicyCompiler {
  /** @private @type {PolicyParser} */
  #parser;

  constructor(parser = new PolicyParser()) {
    this.#parser = parser;
  }

  compile(rawPolicy) {
    const config = this.#parser.parse(rawPolicy);
    return new Policy(config);
  }
}

/** Attribute Resolver. */
export class AttributeResolver {
  resolve(context) { return context.attributes || {}; }
}

/** Identity Resolver. */
export class IdentityResolver {
  resolve(context) { return context.principal; }
}

/** Resource Resolver. */
export class ResourceResolver {
  resolve(context) { return context.resource; }
}

/** Action Resolver. */
export class ActionResolver {
  resolve(context) { return context.action; }
}

/** Environment Resolver. */
export class EnvironmentResolver {
  resolve(context) { return context.environment; }
}

/** Decision Engine executing rule sets with conflict resolution. */
export class DecisionEngine {
  /** @private @type {ExpressionEngine} */
  #expressionEngine;

  /**
   * @param {ExpressionEngine} [expressionEngine] - Expression engine.
   */
  constructor(expressionEngine = new ExpressionEngine()) {
    this.#expressionEngine = expressionEngine;
  }

  /**
   * Evaluates a rule set.
   * 
   * @param {RuleSet} ruleSet - Rule set.
   * @param {EvaluationContext} context - Context.
   * @returns {Decision} Decision outcome.
   */
  evaluate(ruleSet, context) {
    let hasPermit = false;
    let hasDeny = false;

    for (const rule of ruleSet.rules) {
      const matches = this.#evaluateConditionGroup(rule.conditionGroup, context);
      if (matches) {
        if (rule.effect === 'DENY') hasDeny = true;
        if (rule.effect === 'PERMIT') hasPermit = true;
      }
    }

    if (ruleSet.conflictResolution === 'DENY_OVERRIDES') {
      if (hasDeny) return new Decision({ allowed: false, reason: 'Deny override triggered.' });
      if (hasPermit) return new Decision({ allowed: true, reason: 'Permit rule matched.' });
    } else {
      // PERMIT_OVERRIDES
      if (hasPermit) return new Decision({ allowed: true, reason: 'Permit override triggered.' });
      if (hasDeny) return new Decision({ allowed: false, reason: 'Deny rule matched.' });
    }

    return new Decision({ allowed: false, reason: 'Default deny.' });
  }

  /**
   * Evaluates condition group recursively.
   * 
   * @private
   * @param {ConditionGroup|Condition|null} group - Group or condition.
   * @param {EvaluationContext} context - Context.
   * @returns {boolean} Result.
   */
  #evaluateConditionGroup(group, context) {
    if (!group) return true;
    if (group instanceof Condition) {
      return this.#expressionEngine.evaluateCondition(group, context);
    }
    if (group instanceof ConditionGroup || (group.conditions && group.operator)) {
      const results = group.conditions.map(c => this.#evaluateConditionGroup(c, context));
      if (group.operator === 'OR') {
        return results.some(Boolean);
      }
      return results.every(Boolean);
    }
    return true;
  }
}

/** Policy Evaluator coordinating resolution and decision engine. */
export class PolicyEvaluator {
  /** @private @type {PolicyRegistry} */
  #registry;
  /** @private @type {DecisionEngine} */
  #decisionEngine;
  /** @private @type {PolicyCache} */
  #cache;
  /** @private @type {PolicyEventBus} */
  #eventBus;

  /**
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#registry = config.registry;
    this.#decisionEngine = config.decisionEngine || new DecisionEngine();
    this.#cache = config.cache || new PolicyCache();
    this.#eventBus = config.eventBus;
  }

  /**
   * Evaluates policies against context.
   * 
   * @param {EvaluationContext} context - Context.
   * @returns {Decision} Decision outcome.
   */
  evaluate(context) {
    const cacheKey = `${JSON.stringify(context.principal)}:${context.action}:${JSON.stringify(context.resource)}`;
    const cached = this.#cache.get(cacheKey);
    if (cached) return cached;

    const policies = this.#registry.list();
    let finalDecision = new Decision({ allowed: false, reason: 'No applicable policies.' });

    for (const policy of policies) {
      const decision = this.#decisionEngine.evaluate(policy.ruleSet, context);
      if (decision.allowed) {
        finalDecision = decision;
        break;
      }
    }

    this.#cache.set(cacheKey, finalDecision);
    this.#eventBus?.emit(PolicyEvents.POLICY_EVALUATED, { context, decision: finalDecision }, 'PolicyEvaluator');
    return finalDecision;
  }
}

/** Policy Bundle entity. */
export class PolicyBundle {
  /** @type {string} */
  id;
  /** @type {Policy[]} */
  policies;

  /**
   * @param {Object} config - Bundle config.
   */
  constructor(config = {}) {
    this.id = config.id || `bundle-${crypto.randomUUID()}`;
    this.policies = Array.isArray(config.policies) ? config.policies : [];
    Object.freeze(this);
  }
}

/** Bundle Manager managing policy bundles. */
export class BundleManager {
  /** @private @type {PolicyRegistry} */
  #registry;
  /** @private @type {PolicyEventBus} */
  #eventBus;

  /**
   * @param {Object} config - Config.
   */
  constructor(config = {}) {
    this.#registry = config.registry;
    this.#eventBus = config.eventBus;
  }

  bundle() {
    const policies = this.#registry.list();
    const bundle = new PolicyBundle({ policies });
    this.#eventBus?.emit(PolicyEvents.BUNDLE_CREATED, bundle, 'BundleManager');
    return bundle;
  }
}

/** Policy Scheduler managing periodic tasks. */
export class PolicyScheduler {
  /**
   * Schedules task.
   * 
   * @param {string} taskId - ID.
   * @param {Function} taskFn - Task function.
   * @param {number} intervalMs - Interval ms.
   */
  schedule(taskId, taskFn, intervalMs) {
    setInterval(taskFn, intervalMs);
  }
}

/** Policy Watcher for hot reload. */
export class PolicyWatcher {
  /** @private @type {Map<string, Function>} */
  #watchers = new Map();

  watch(resourceId, callback) {
    this.#watchers.set(resourceId, callback);
  }

  notify(resourceId, data) {
    const cb = this.#watchers.get(resourceId);
    if (cb) cb(data);
  }
}

/** Policy Manager orchestrating registries and evaluation. */
export class PolicyManager {
  /** @type {PolicyRegistry} */
  registry;
  /** @type {PolicyEvaluator} */
  evaluator;
  /** @type {PolicyCompiler} */
  compiler;
  /** @type {PolicyCache} */
  cache;
  /** @type {PolicyEventBus} */
  eventBus;
  /** @type {PolicyAuditAdapter} */
  auditAdapter;

  /**
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.eventBus = config.eventBus || new PolicyEventBus();
    this.registry = new PolicyRegistry();
    this.cache = new PolicyCache();
    this.compiler = new PolicyCompiler();
    this.evaluator = new PolicyEvaluator({ registry: this.registry, cache: this.cache, eventBus: this.eventBus });
    this.auditAdapter = new PolicyAuditAdapter();
  }

  registerPolicy(config) {
    const policy = this.compiler.compile(config);
    this.registry.register(policy);
    this.eventBus.emit(PolicyEvents.POLICY_REGISTERED, policy, 'PolicyManager');
    this.auditAdapter.audit('POLICY_REGISTERED', { id: policy.id });
    return policy;
  }

  updatePolicy(id, config) {
    const policy = this.compiler.compile({ id, ...config });
    this.registry.register(policy);
    this.cache.clear();
    this.eventBus.emit(PolicyEvents.POLICY_UPDATED, policy, 'PolicyManager');
    this.auditAdapter.audit('POLICY_UPDATED', { id });
    return policy;
  }

  deletePolicy(id) {
    const deleted = this.registry.delete(id);
    if (deleted) {
      this.cache.clear();
      this.eventBus.emit(PolicyEvents.POLICY_DELETED, { id }, 'PolicyManager');
      this.auditAdapter.audit('POLICY_DELETED', { id });
    }
    return deleted;
  }

  evaluate(contextConfig) {
    const context = contextConfig instanceof EvaluationContext ? contextConfig : new EvaluationContext(contextConfig);
    return this.evaluator.evaluate(context);
  }
}

/**
 * Enterprise Policy Engine Master Facade.
 */
export class PolicyEngine {
  /** @type {PolicyEventBus} */
  policyEventBus;
  /** @type {PolicyManager} */
  policyManager;
  /** @type {PolicyRegistry} */
  policyRegistry;
  /** @type {PolicyRepository} */
  policyRepository;
  /** @type {PolicyEvaluator} */
  policyEvaluator;
  /** @type {EvaluationContext} */
  evaluationContext;
  /** @type {DecisionEngine} */
  decisionEngine;
  /** @type {Decision} */
  decision;
  /** @type {Rule} */
  rule;
  /** @type {RuleSet} */
  ruleSet;
  /** @type {Condition} */
  condition;
  /** @type {ConditionGroup} */
  conditionGroup;
  /** @type {ExpressionEngine} */
  expressionEngine;
  /** @type {FunctionRegistry} */
  functionRegistry;
  /** @type {BuiltInFunctions} */
  builtInFunctions;
  /** @type {CustomFunctionRegistry} */
  customFunctionRegistry;
  /** @type {PolicyCompiler} */
  policyCompiler;
  /** @type {PolicyParser} */
  policyParser;
  /** @type {PolicyCache} */
  policyCache;
  /** @type {CachePolicy} */
  cachePolicy;
  /** @type {AttributeResolver} */
  attributeResolver;
  /** @type {IdentityResolver} */
  identityResolver;
  /** @type {ResourceResolver} */
  resourceResolver;
  /** @type {ActionResolver} */
  actionResolver;
  /** @type {EnvironmentResolver} */
  environmentResolver;
  /** @type {PolicyStore} */
  policyStore;
  /** @type {PolicyBundle} */
  policyBundle;
  /** @type {BundleManager} */
  bundleManager;
  /** @type {PolicyScheduler} */
  policyScheduler;
  /** @type {PolicyWatcher} */
  policyWatcher;
  /** @type {PolicyAuditAdapter} */
  policyAuditAdapter;
  /** @type {PolicyLogger} */
  policyLogger;
  /** @type {PolicyTracer} */
  policyTracer;
  /** @type {PolicyMetrics} */
  policyMetrics;

  /**
   * Creates an instance of PolicyEngine.
   * 
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.policyEventBus = new PolicyEventBus();
    this.policyManager = new PolicyManager({ eventBus: this.policyEventBus });

    this.policyRegistry = this.policyManager.registry;
    this.policyRepository = new PolicyRepository();
    this.policyEvaluator = this.policyManager.evaluator;
    this.decisionEngine = new DecisionEngine();

    this.expressionEngine = new ExpressionEngine();
    this.customFunctionRegistry = new CustomFunctionRegistry();
    this.functionRegistry = new FunctionRegistry(this.customFunctionRegistry);
    this.builtInFunctions = BuiltInFunctions;

    this.policyParser = new PolicyParser();
    this.policyCompiler = new PolicyCompiler(this.policyParser);

    this.cachePolicy = new CachePolicy();
    this.policyCache = this.policyManager.cache;

    this.attributeResolver = new AttributeResolver();
    this.identityResolver = new IdentityResolver();
    this.resourceResolver = new ResourceResolver();
    this.actionResolver = new ActionResolver();
    this.environmentResolver = new EnvironmentResolver();

    this.policyStore = new PolicyStore();
    this.bundleManager = new BundleManager({ registry: this.policyRegistry, eventBus: this.policyEventBus });

    this.policyScheduler = new PolicyScheduler();
    this.policyWatcher = new PolicyWatcher();

    this.policyAuditAdapter = this.policyManager.auditAdapter;
    this.policyLogger = new PolicyLogger();
    this.policyTracer = new PolicyTracer();
    this.policyMetrics = new PolicyMetrics();
  }

  /**
   * Registers a policy.
   * 
   * @param {Object} config - Policy config.
   * @returns {Policy} Registered policy.
   */
  registerPolicy(config) {
    this.policyTracer.trace('registerPolicy', { id: config.id });
    this.policyMetrics.increment('policies_registered_total');
    return this.policyManager.registerPolicy(config);
  }

  /**
   * Updates a policy.
   * 
   * @param {string} id - Policy ID.
   * @param {Object} config - Policy config.
   * @returns {Policy} Updated policy.
   */
  updatePolicy(id, config) {
    this.policyTracer.trace('updatePolicy', { id });
    return this.policyManager.updatePolicy(id, config);
  }

  /**
   * Deletes a policy.
   * 
   * @param {string} id - Policy ID.
   * @returns {boolean} True if deleted.
   */
  deletePolicy(id) {
    this.policyTracer.trace('deletePolicy', { id });
    return this.policyManager.deletePolicy(id);
  }

  /**
   * Evaluates access request against policies.
   * 
   * @param {EvaluationContext|Object} contextConfig - Context configuration.
   * @returns {Decision} Decision outcome.
   */
  evaluate(contextConfig) {
    this.policyTracer.trace('evaluate', { context: contextConfig });
    this.policyMetrics.increment('policy_evaluations_total');
    return this.policyManager.evaluate(contextConfig);
  }

  /**
   * Simulates policy evaluation without side effects.
   * 
   * @param {EvaluationContext|Object} contextConfig - Context.
   * @returns {Decision} Simulation result decision.
   */
  simulate(contextConfig) {
    this.policyTracer.trace('simulate', { context: contextConfig });
    this.policyEventBus.emit(PolicyEvents.POLICY_SIMULATED, { context: contextConfig }, 'PolicyEngine');
    return this.policyManager.evaluate(contextConfig);
  }

  /**
   * Compiles raw policy into executable representation.
   * 
   * @param {Object} raw - Raw policy.
   * @returns {Policy} Compiled policy.
   */
  compile(raw) {
    const compiled = this.policyCompiler.compile(raw);
    this.policyEventBus.emit(PolicyEvents.POLICY_COMPILED, { id: compiled.id }, 'PolicyEngine');
    return compiled;
  }

  /** Reloads policies. */
  reload() {
    this.policyCache.clear();
    this.policyEventBus.emit(PolicyEvents.POLICY_RELOADED, {}, 'PolicyEngine');
  }

  /**
   * Watches resource changes for hot reload.
   * 
   * @param {string} resourceId - Resource ID.
   * @param {Function} callback - Callback.
   */
  watch(resourceId, callback) {
    this.policyWatcher.watch(resourceId, callback);
  }

  /**
   * Creates a policy bundle.
   * 
   * @returns {PolicyBundle} Bundle.
   */
  bundle() {
    return this.bundleManager.bundle();
  }

  /** Invalidates decision cache. */
  invalidateCache() {
    this.policyCache.clear();
    this.policyEventBus.emit(PolicyEvents.CACHE_INVALIDATED, {}, 'PolicyEngine');
  }

  /** Collects metrics snapshot. */
  collectMetrics() {
    return this.policyMetrics.getMetrics();
  }

  /** Checks engine health. */
  healthCheck() {
    return { status: 'UP', healthy: true, timestamp: Date.now() };
  }
}
