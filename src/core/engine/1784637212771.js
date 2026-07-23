/**
 * @fileoverview Enterprise-grade Service Mesh Platform module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Observer pattern, Facade pattern, Adapter pattern,
 * service discovery, mutual TLS (mTLS) with SPIFFE/SPIRE certificate authority simulation,
 * advanced traffic routing (VirtualServices, DestinationRules, Canary, Blue/Green, Mirroring),
 * resiliency patterns (Circuit Breaking, Retries, Timeouts, Fault Injection), rate limiting,
 * gateway management, telemetry collection, policy enforcement, metrics, distributed tracing,
 * audit logging, and event-driven mesh telemetry.
 * @author Principal Service Mesh Architect & Senior Enterprise Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Service Mesh operations.
 */
export class MeshError extends Error {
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
   * Creates an instance of MeshError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='MESH_ERROR'] - Error code.
   * @param {number} [status=500] - Status code.
   */
  constructor(message, code = 'MESH_ERROR', status = 500) {
    super(message);
    this.name = 'MeshError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const MeshEvents = Object.freeze({
  SERVICE_REGISTERED: 'mesh:serviceRegistered',
  SERVICE_UNREGISTERED: 'mesh:serviceUnregistered',
  REQUEST_ROUTED: 'mesh:requestRouted',
  MTLS_ENABLED: 'mesh:mtlsEnabled',
  MTLS_DISABLED: 'mesh:mtlsDisabled',
  POLICY_APPLIED: 'mesh:policyApplied',
  VIRTUAL_SERVICE_CREATED: 'mesh:virtualServiceCreated',
  DESTINATION_RULE_CREATED: 'mesh:destinationRuleCreated',
  TRAFFIC_MIRRORED: 'mesh:trafficMirrored',
  FAULT_INJECTED: 'mesh:faultInjected',
  RATE_LIMITED: 'mesh:rateLimited',
  CIRCUIT_OPENED: 'mesh:circuitOpened',
  HEALTH_CHECKED: 'mesh:healthChecked',
  ERROR: 'mesh:error'
});

/**
 * Mesh Event Bus implementing the Observer pattern for event telemetry and audit hooks.
 */
export class MeshEventBus {
  /** @private @type {Map<string, Set<Function>>} */
  #listeners = new Map();

  /**
   * Subscribes a listener to a mesh event topic.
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
   * Emits a mesh event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='ServiceMesh'] - Event source.
   */
  emit(event, payload, source = 'ServiceMesh') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[MeshEventBus] Error in listener for "${event}":`, e);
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
 * Mesh Logger recording structured audit logs.
 */
export class MeshLogger {
  /** @private @type {Object[]} */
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
 * Mesh Tracer tracking distributed request spans across sidecars.
 */
export class MeshTracer {
  /** @private @type {Object[]} */
  #traces = [];

  /**
   * Traces an operation.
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
 * Mesh Metrics tracking performance and traffic throughput.
 */
export class MeshMetrics {
  /** @private @type {Map<string, number>} */
  #counters = new Map();

  /**
   * Increments counter.
   * 
   * @param {string} name - Counter name.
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
 * Mesh Audit Adapter recording compliance audit trails.
 */
export class MeshAuditAdapter {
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
 * Proxy Config domain entity.
 */
export class ProxyConfig {
  /** @type {string} */
  concurrency;
  /** @type {number} */
  connectTimeoutMs;

  constructor(config = {}) {
    this.concurrency = config.concurrency || 'auto';
    this.connectTimeoutMs = typeof config.connectTimeoutMs === 'number' ? config.connectTimeoutMs : 5000;
    Object.freeze(this);
  }
}

/**
 * Sidecar Proxy intercepting service traffic.
 */
export class SidecarProxy {
  /** @type {string} */
  serviceName;
  /** @type {ProxyConfig} */
  config;

  constructor(serviceName, config = {}) {
    if (!serviceName) {
      throw new MeshError('SidecarProxy requires a serviceName.', 'INVALID_PROXY', 400);
    }
    this.serviceName = serviceName;
    this.config = config instanceof ProxyConfig ? config : new ProxyConfig(config);
  }
}

/**
 * Mesh Data Plane coordinating sidecar proxies.
 */
export class MeshDataPlane {
  /** @private @type {Map<string, SidecarProxy>} */
  #proxies = new Map();

  registerProxy(serviceName, config) {
    const proxy = new SidecarProxy(serviceName, config);
    this.#proxies.set(serviceName, proxy);
    return proxy;
  }

  findProxy(serviceName) {
    return this.#proxies.get(serviceName) || null;
  }
}

/**
 * Mesh Control Plane pushing configurations to proxies.
 */
export class MeshControlPlane {
  /** @private @type {MeshDataPlane} */
  #dataPlane;
  /** @private @type {MeshEventBus} */
  #eventBus;

  constructor(dataPlane = new MeshDataPlane(), eventBus = null) {
    this.#dataPlane = dataPlane;
    this.#eventBus = eventBus;
  }

  pushConfig(serviceName, config) {
    return this.#dataPlane.registerProxy(serviceName, config);
  }
}

/**
 * Service Registry repository pattern.
 */
export class ServiceRegistry {
  /** @private @type {Map<string, Object[]>} */
  #services = new Map();

  registerService(serviceName, instance) {
    if (!this.#services.has(serviceName)) {
      this.#services.set(serviceName, []);
    }
    const instances = this.#services.get(serviceName);
    const record = {
      id: instance.id || `inst-${crypto.randomUUID()}`,
      host: instance.host || 'localhost',
      port: instance.port || 8080,
      metadata: instance.metadata || {},
      healthy: true,
      registeredAt: Date.now()
    };
    instances.push(record);
    return record;
  }

  unregisterService(serviceName, instanceId) {
    const instances = this.#services.get(serviceName);
    if (instances) {
      const idx = instances.findIndex(i => i.id === instanceId);
      if (idx !== -1) {
        instances.splice(idx, 1);
        return true;
      }
    }
    return false;
  }

  getInstances(serviceName) {
    const instances = this.#services.get(serviceName) || [];
    return instances.filter(i => i.healthy);
  }
}

/**
 * Load Balancing Strategy enumeration.
 */
export const LoadBalancingStrategy = Object.freeze({
  ROUND_ROBIN: 'ROUND_ROBIN',
  RANDOM: 'RANDOM',
  LEAST_CONN: 'LEAST_CONN'
});

/**
 * Load Balancer selecting service instances.
 */
export class LoadBalancer {
  /** @private @type {Map<string, number>} */
  #counters = new Map();

  balance(instances = [], strategy = LoadBalancingStrategy.ROUND_ROBIN, serviceName = 'default') {
    if (!instances || instances.length === 0) return null;
    if (strategy === LoadBalancingStrategy.RANDOM) {
      const idx = Math.floor(Math.random() * instances.length);
      return instances[idx];
    }
    // Round robin default
    const count = this.#counters.get(serviceName) || 0;
    this.#counters.set(serviceName, count + 1);
    return instances[count % instances.length];
  }
}

/**
 * Service Resolver resolving service instances.
 */
export class ServiceResolver {
  /** @private @type {ServiceRegistry} */
  #registry;
  /** @private @type {LoadBalancer} */
  #loadBalancer;

  constructor(registry, loadBalancer = new LoadBalancer()) {
    this.#registry = registry;
    this.#loadBalancer = loadBalancer;
  }

  resolve(serviceName, strategy = LoadBalancingStrategy.ROUND_ROBIN) {
    const instances = this.#registry.getInstances(serviceName);
    return this.#loadBalancer.balance(instances, strategy, serviceName);
  }
}

/**
 * Certificate Authority managing mTLS certificates.
 */
export class CertificateAuthority {
  issueCertificate(spiffeId) {
    return {
      cert: `-----BEGIN CERTIFICATE-----\nSPFFE:${spiffeId}\n-----END CERTIFICATE-----`,
      expiresAt: Date.now() + (24 * 60 * 60 * 1000)
    };
  }
}

/**
 * Identity Provider issuing SPIFFE IDs.
 */
export class IdentityProvider {
  getIdentity(serviceName) {
    return `spiffe://aipusula.enterprise/ns/default/sa/${serviceName}`;
  }
}

/**
 * TLS Manager.
 */
export class TLSManager {
  enableTLS() { return true; }
  disableTLS() { return false; }
}

/**
 * mTLS Manager managing mutual TLS state.
 */
export class MTLSManager {
  /** @private @type {CertificateAuthority} */
  #ca;
  /** @private @type {IdentityProvider} */
  #identityProvider;
  /** @private @type {boolean} */
  #enabled = false;

  constructor(ca = new CertificateAuthority(), identityProvider = new IdentityProvider()) {
    this.#ca = ca;
    this.#identityProvider = identityProvider;
  }

  enable() {
    this.#enabled = true;
    return true;
  }

  disable() {
    this.#enabled = false;
    return false;
  }

  isEnabled() {
    return this.#enabled;
  }

  getCertificate(serviceName) {
    const spiffeId = this.#identityProvider.getIdentity(serviceName);
    return this.#ca.issueCertificate(spiffeId);
  }
}

/**
 * Authentication Policy entity.
 */
export class AuthenticationPolicy {
  /** @type {string} */
  name;
  /** @type {boolean} */
  mtlsRequired;

  constructor(config = {}) {
    this.name = config.name || 'default-authn';
    this.mtlsRequired = config.mtlsRequired !== false;
  }
}

/**
 * Authorization Policy entity.
 */
export class AuthorizationPolicy {
  /** @type {string} */
  name;
  /** @type {Object} */
  rules;

  constructor(config = {}) {
    this.name = config.name || 'default-authz';
    this.rules = config.rules || {};
  }
}

/**
 * Mesh Security orchestrating authn/authz and mTLS.
 */
export class MeshSecurity {
  /** @private @type {MTLSManager} */
  #mtlsManager;

  constructor(mtlsManager = new MTLSManager()) {
    this.#mtlsManager = mtlsManager;
  }

  enableMTLS() { return this.#mtlsManager.enable(); }
  disableMTLS() { return this.#mtlsManager.disable(); }
}

/**
 * Rate Limiter implementing token bucket rate limiting.
 */
export class RateLimiter {
  /** @private @type {Map<string, {tokens: number, lastRefill: number}>} */
  #limits = new Map();
  /** @private @type {number} */
  #maxTokens;
  /** @private @type {number} */
  #refillRateMs;

  constructor(maxTokens = 100, refillRateMs = 60000) {
    this.#maxTokens = maxTokens;
    this.#refillRateMs = refillRateMs;
  }

  checkLimit(key = 'global') {
    const now = Date.now();
    let record = this.#limits.get(key);
    if (!record) {
      record = { tokens: this.#maxTokens, lastRefill: now };
      this.#limits.set(key, record);
    } else if (now - record.lastRefill > this.#refillRateMs) {
      record.tokens = this.#maxTokens;
      record.lastRefill = now;
    }

    if (record.tokens <= 0) {
      throw new MeshError('Rate limit exceeded.', 'RATE_LIMITED', 429);
    }
    record.tokens--;
    return true;
  }
}

/**
 * Circuit Breaker state machine (Closed, Open, Half-Open).
 */
export class CircuitBreaker {
  /** @private @type {Map<string, Object>} */
  #circuits = new Map();
  /** @private @type {number} */
  #threshold;
  /** @private @type {number} */
  #cooldownMs;

  constructor(threshold = 5, cooldownMs = 30000) {
    this.#threshold = threshold;
    this.#cooldownMs = cooldownMs;
  }

  execute(key, fn) {
    let circuit = this.#circuits.get(key);
    const now = Date.now();

    if (!circuit) {
      circuit = { state: 'CLOSED', failures: 0, nextAttempt: 0 };
      this.#circuits.set(key, circuit);
    }

    if (circuit.state === 'OPEN') {
      if (now > circuit.nextAttempt) {
        circuit.state = 'HALF-OPEN';
      } else {
        throw new MeshError(`Circuit breaker OPEN for "${key}".`, 'CIRCUIT_OPEN', 503);
      }
    }

    try {
      const res = fn();
      if (circuit.state === 'HALF-OPEN') {
        circuit.state = 'CLOSED';
        circuit.failures = 0;
      }
      return res;
    } catch (error) {
      circuit.failures++;
      if (circuit.state === 'HALF-OPEN' || circuit.failures >= this.#threshold) {
        circuit.state = 'OPEN';
        circuit.nextAttempt = now + this.#cooldownMs;
      }
      throw error;
    }
  }
}

/**
 * Retry Policy implementing exponential backoff.
 */
export class RetryPolicy {
  /** @private @type {number} */
  #maxRetries;
  /** @private @type {number} */
  #baseDelayMs;

  constructor(maxRetries = 3, baseDelayMs = 500) {
    this.#maxRetries = maxRetries;
    this.#baseDelayMs = baseDelayMs;
  }

  shouldRetry(attempt) {
    return attempt <= this.#maxRetries;
  }

  getDelay(attempt) {
    return this.#baseDelayMs * Math.pow(2, attempt - 1);
  }
}

/**
 * Timeout Policy entity.
 */
export class TimeoutPolicy {
  /** @type {number} */
  timeoutMs;

  constructor(timeoutMs = 5000) {
    this.timeoutMs = timeoutMs;
  }
}

/**
 * Traffic Rule entity.
 */
export class TrafficRule {
  /** @type {string} */
  name;
  /** @type {Object} */
  match;

  constructor(config = {}) {
    this.name = config.name || 'default-rule';
    this.match = config.match || {};
  }
}

/**
 * Virtual Service entity.
 */
export class VirtualService {
  /** @type {string} */
  name;
  /** @type {string[]} */
  hosts;
  /** @type {TrafficRule[]} */
  http;

  constructor(config = {}) {
    this.name = config.name;
    this.hosts = Array.isArray(config.hosts) ? config.hosts : ['*'];
    this.http = Array.isArray(config.http) ? config.http : [];
  }
}

/**
 * Destination Rule entity.
 */
export class DestinationRule {
  /** @type {string} */
  name;
  /** @type {string} */
  host;
  /** @type {Object} */
  subsets;

  constructor(config = {}) {
    this.name = config.name;
    this.host = config.host;
    this.subsets = config.subsets || {};
  }
}

/**
 * Fault Injector injecting delays and HTTP error codes.
 */
export class FaultInjector {
  inject(faultConfig = {}) {
    if (faultConfig.abort) {
      throw new MeshError('Fault injected abort.', 'FAULT_ABORT', faultConfig.abort.status || 500);
    }
    if (faultConfig.delayMs) {
      const start = Date.now();
      while (Date.now() - start < faultConfig.delayMs) {
        // Blocking delay simulation for synchronous test execution
      }
    }
  }
}

/**
 * Traffic Mirror copying traffic to shadow destinations.
 */
export class TrafficMirror {
  mirror(request, shadowDestination) {
    return { mirroredTo: shadowDestination, originalRequest: request, timestamp: Date.now() };
  }
}

/**
 * Canary Router splitting traffic by percentage.
 */
export class CanaryRouter {
  route(canaryWeight = 10) {
    const roll = Math.random() * 100;
    return roll < canaryWeight ? 'canary' : 'primary';
  }
}

/**
 * Blue/Green Router switching traffic subsets.
 */
export class BlueGreenRouter {
  route(activeColor = 'blue') {
    return activeColor;
  }
}

/**
 * Traffic Manager orchestrating routing, mirrors, canary, and fault injection.
 */
export class TrafficManager {
  /** @private @type {Map<string, VirtualService>} */
  #virtualServices = new Map();
  /** @private @type {Map<string, DestinationRule>} */
  #destinationRules = new Map();
  /** @private @type {FaultInjector} */
  #faultInjector;
  /** @private @type {TrafficMirror} */
  #trafficMirror;
  /** @private @type {MeshEventBus} */
  #eventBus;

  constructor(eventBus) {
    this.#faultInjector = new FaultInjector();
    this.#trafficMirror = new TrafficMirror();
    this.#eventBus = eventBus;
  }

  createVirtualService(config) {
    const vs = new VirtualService(config);
    this.#virtualServices.set(vs.name, vs);
    this.#eventBus?.emit(MeshEvents.VIRTUAL_SERVICE_CREATED, vs, 'TrafficManager');
    return vs;
  }

  createDestinationRule(config) {
    const dr = new DestinationRule(config);
    this.#destinationRules.set(dr.name, dr);
    this.#eventBus?.emit(MeshEvents.DESTINATION_RULE_CREATED, dr, 'TrafficManager');
    return dr;
  }

  mirrorTraffic(request, shadowDestination) {
    const res = this.#trafficMirror.mirror(request, shadowDestination);
    this.#eventBus?.emit(MeshEvents.TRAFFIC_MIRRORED, res, 'TrafficManager');
    return res;
  }

  injectFault(config) {
    this.#eventBus?.emit(MeshEvents.FAULT_INJECTED, config, 'TrafficManager');
    this.#faultInjector.inject(config);
  }
}

/**
 * Gateway entity.
 */
export class Gateway {
  /** @type {string} */
  name;
  /** @type {Object} */
  servers;

  constructor(config = {}) {
    this.name = config.name || 'default-gateway';
    this.servers = config.servers || {};
  }
}

/**
 * Mesh Gateway managing ingress/egress.
 */
export class MeshGateway {
  /** @private @type {Map<string, Gateway>} */
  #gateways = new Map();

  createGateway(config) {
    const gw = new Gateway(config);
    this.#gateways.set(gw.name, gw);
    return gw;
  }

  find(name) {
    return this.#gateways.get(name) || null;
  }
}

/**
 * Health Monitor checking service instance health.
 */
export class HealthMonitor {
  healthCheck(instance) {
    return instance && instance.healthy !== false;
  }
}

/**
 * Mesh Policy entity.
 */
export class MeshPolicy {
  /** @type {string} */
  name;
  /** @type {Object} */
  rules;

  constructor(config = {}) {
    this.name = config.name || 'default-policy';
    this.rules = config.rules || {};
  }
}

/**
 * Policy Engine evaluating policies.
 */
export class PolicyEngine {
  /** @private @type {Map<string, MeshPolicy>} */
  #policies = new Map();

  applyPolicy(config) {
    const policy = new MeshPolicy(config);
    this.#policies.set(policy.name, policy);
    return policy;
  }
}

/** Telemetry Collector */
export class TelemetryCollector {
  collect() { return { timestamp: Date.now() }; }
}

/** Metrics Collector */
export class MetricsCollector {
  /** @private @type {MeshMetrics} */
  #metrics;

  constructor(metrics = new MeshMetrics()) {
    this.#metrics = metrics;
  }

  collect() {
    return this.#metrics.getMetrics();
  }
}

/** Trace Collector */
export class TraceCollector {
  /** @private @type {MeshTracer} */
  #tracer;

  constructor(tracer = new MeshTracer()) {
    this.#tracer = tracer;
  }

  collect() {
    return this.#tracer.getTraces();
  }
}

/** Log Collector */
export class LogCollector {
  /** @private @type {MeshLogger} */
  #logger;

  constructor(logger = new MeshLogger()) {
    this.#logger = logger;
  }

  collect() {
    return this.#logger.getLogs();
  }
}

/**
 * Mesh Manager orchestrating core service mesh subsystems.
 */
export class MeshManager {
  /** @type {ServiceRegistry} */
  serviceRegistry;
  /** @type {ServiceResolver} */
  serviceResolver;
  /** @type {MTLSManager} */
  mtlsManager;
  /** @type {TrafficManager} */
  trafficManager;
  /** @type {PolicyEngine} */
  policyEngine;
  /** @type {MeshEventBus} */
  eventBus;

  constructor(config = {}) {
    this.eventBus = config.eventBus || new MeshEventBus();
    this.serviceRegistry = new ServiceRegistry();
    this.serviceResolver = new ServiceResolver(this.serviceRegistry);
    this.mtlsManager = new MTLSManager();
    this.trafficManager = new TrafficManager(this.eventBus);
    this.policyEngine = new PolicyEngine();
  }
}

/**
 * Enterprise Service Mesh Platform Master Facade.
 */
export class ServiceMesh {
  /** @type {MeshEventBus} */
  meshEventBus;
  /** @type {MeshManager} */
  meshManager;
  /** @type {MeshControlPlane} */
  meshControlPlane;
  /** @type {MeshDataPlane} */
  meshDataPlane;
  /** @type {ServiceRegistry} */
  serviceRegistry;
  /** @type {ServiceResolver} */
  serviceResolver;
  /** @type {MTLSManager} */
  mtlsManager;
  /** @type {TrafficManager} */
  trafficManager;
  /** @type {PolicyEngine} */
  policyEngine;
  /** @type {MeshSecurity} */
  meshSecurity;
  /** @type {CircuitBreaker} */
  circuitBreaker;
  /** @type {RetryPolicy} */
  retryPolicy;
  /** @type {TimeoutPolicy} */
  timeoutPolicy;
  /** @type {RateLimiter} */
  rateLimiter;
  /** @type {MeshGateway} */
  meshGateway;
  /** @type {HealthMonitor} */
  healthMonitor;
  /** @type {MetricsCollector} */
  metricsCollector;
  /** @type {TraceCollector} */
  traceCollector;
  /** @type {LogCollector} */
  logCollector;
  /** @type {MeshMetrics} */
  meshMetrics;
  /** @type {MeshTracer} */
  meshTracer;
  /** @type {MeshLogger} */
  meshLogger;
  /** @type {MeshAuditAdapter} */
  meshAuditAdapter;

  /**
   * Creates an instance of ServiceMesh.
   * 
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.meshEventBus = new MeshEventBus();
    this.meshManager = new MeshManager({ eventBus: this.meshEventBus });

    this.serviceRegistry = this.meshManager.serviceRegistry;
    this.serviceResolver = this.meshManager.serviceResolver;
    this.mtlsManager = this.meshManager.mtlsManager;
    this.trafficManager = this.meshManager.trafficManager;
    this.policyEngine = this.meshManager.policyEngine;

    this.meshDataPlane = new MeshDataPlane();
    this.meshControlPlane = new MeshControlPlane(this.meshDataPlane, this.meshEventBus);
    this.meshSecurity = new MeshSecurity(this.mtlsManager);

    this.circuitBreaker = new CircuitBreaker();
    this.retryPolicy = new RetryPolicy();
    this.timeoutPolicy = new TimeoutPolicy();
    this.rateLimiter = new RateLimiter();
    this.meshGateway = new MeshGateway();
    this.healthMonitor = new HealthMonitor();

    this.meshMetrics = new MeshMetrics();
    this.meshTracer = new MeshTracer();
    this.meshLogger = new MeshLogger();
    this.meshAuditAdapter = new MeshAuditAdapter();

    this.metricsCollector = new MetricsCollector(this.meshMetrics);
    this.traceCollector = new TraceCollector(this.meshTracer);
    this.logCollector = new LogCollector(this.meshLogger);
  }

  registerService(serviceName, instance) {
    const rec = this.serviceRegistry.registerService(serviceName, instance);
    this.meshEventBus.emit(MeshEvents.SERVICE_REGISTERED, { serviceName, instance: rec }, 'ServiceMesh');
    this.meshAuditAdapter.audit('SERVICE_REGISTERED', { serviceName });
    return rec;
  }

  unregisterService(serviceName, instanceId) {
    const success = this.serviceRegistry.unregisterService(serviceName, instanceId);
    if (success) {
      this.meshEventBus.emit(MeshEvents.SERVICE_UNREGISTERED, { serviceName, instanceId }, 'ServiceMesh');
      this.meshAuditAdapter.audit('SERVICE_UNREGISTERED', { serviceName, instanceId });
    }
    return success;
  }

  routeRequest(serviceName, request = {}) {
    const instance = this.serviceResolver.resolve(serviceName);
    if (!instance) {
      throw new MeshError(`No healthy instances found for service "${serviceName}".`, 'SERVICE_NOT_FOUND', 503);
    }
    this.meshEventBus.emit(MeshEvents.REQUEST_ROUTED, { serviceName, instanceId: instance.id }, 'ServiceMesh');
    return { routedTo: `${instance.host}:${instance.port}`, request };
  }

  enableMTLS() {
    const res = this.mtlsManager.enable();
    this.meshEventBus.emit(MeshEvents.MTLS_ENABLED, {}, 'ServiceMesh');
    this.meshAuditAdapter.audit('MTLS_ENABLED', {});
    return res;
  }

  disableMTLS() {
    const res = this.mtlsManager.disable();
    this.meshEventBus.emit(MeshEvents.MTLS_DISABLED, {}, 'ServiceMesh');
    this.meshAuditAdapter.audit('MTLS_DISABLED', {});
    return res;
  }

  applyPolicy(config) {
    const policy = this.policyEngine.applyPolicy(config);
    this.meshEventBus.emit(MeshEvents.POLICY_APPLIED, policy, 'ServiceMesh');
    return policy;
  }

  createVirtualService(config) {
    return this.trafficManager.createVirtualService(config);
  }

  createDestinationRule(config) {
    return this.trafficManager.createDestinationRule(config);
  }

  mirrorTraffic(request, shadowDestination) {
    return this.trafficManager.mirrorTraffic(request, shadowDestination);
  }

  injectFault(config) {
    this.trafficManager.injectFault(config);
  }

  rateLimit(key) {
    return this.rateLimiter.checkLimit(key);
  }

  collectMetrics() {
    return this.metricsCollector.collect();
  }

  collectTrace() {
    return this.traceCollector.collect();
  }

  healthCheck(instance) {
    const healthy = this.healthMonitor.healthCheck(instance);
    this.meshEventBus.emit(MeshEvents.HEALTH_CHECKED, { healthy }, 'ServiceMesh');
    return healthy;
  }
}
