/**
 * @fileoverview Enterprise-grade Audit & Compliance Platform module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Observer pattern, Facade pattern, Adapter pattern, immutable audit logs
 * with cryptographic hash chain tamper detection, automated evidence collection, multi-framework compliance policies
 * (GDPR, ISO 27001, SOC 2, HIPAA, PCI DSS), retention policy management, advanced full-text search, report generation,
 * risk assessment, real-time alert dispatching, metrics collection, and event-driven telemetry.
 * @author Principal Security & Compliance Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Audit and Compliance operations.
 */
export class AuditError extends Error {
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
   * Creates an instance of AuditError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='AUDIT_ERROR'] - Error code.
   * @param {number} [status=500] - Status code.
   */
  constructor(message, code = 'AUDIT_ERROR', status = 500) {
    super(message);
    this.name = 'AuditError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const AuditEvents = Object.freeze({
  LOG_RECORDED: 'audit:logRecorded',
  INTEGRITY_VERIFIED: 'audit:integrityVerified',
  TAMPER_DETECTED: 'audit:tamperDetected',
  EVIDENCE_COLLECTED: 'audit:evidenceCollected',
  POLICY_EVALUATED: 'audit:policyEvaluated',
  VIOLATION_RECORDED: 'audit:violationRecorded',
  ALERT_TRIGGERED: 'audit:alertTriggered',
  REPORT_GENERATED: 'audit:reportGenerated',
  SNAPSHOT_CREATED: 'audit:snapshotCreated',
  ERROR: 'audit:error'
});

/**
 * Audit Event Bus implementing the Observer pattern for security and audit telemetry.
 */
export class AuditEventBus {
  /** @private @type {Map<string, Set<Function>>} */
  #listeners = new Map();

  /**
   * Subscribes a listener to an audit event topic.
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
   * Emits an audit event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='AuditCompliance'] - Event source.
   */
  emit(event, payload, source = 'AuditCompliance') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[AuditEventBus] Error in listener for "${event}":`, e);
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
 * Represents an immutable audit log record entry.
 */
export class AuditRecord {
  /** @type {string} */
  id;
  /** @type {string} */
  action;
  /** @type {string} */
  actor;
  /** @type {string} */
  resource;
  /** @type {Object} */
  metadata;
  /** @type {number} */
  timestamp;
  /** @type {string} */
  previousHash;
  /** @type {string} */
  hash;

  /**
   * Creates an instance of AuditRecord.
   * 
   * @param {Object} config - Record configuration.
   */
  constructor(config = {}) {
    if (!config.action || typeof config.action !== 'string') {
      throw new AuditError('AuditRecord requires a valid non-empty string "action".', 'INVALID_ACTION', 400);
    }
    if (!config.actor || typeof config.actor !== 'string') {
      throw new AuditError('AuditRecord requires a valid non-empty string "actor".', 'INVALID_ACTOR', 400);
    }

    this.id = config.id || `audit-${crypto.randomUUID()}`;
    this.action = config.action;
    this.actor = config.actor;
    this.resource = config.resource || 'system';
    this.metadata = config.metadata || {};
    this.timestamp = config.timestamp || Date.now();
    this.previousHash = config.previousHash || '0'.repeat(64);
    this.hash = config.hash || '';
    Object.freeze(this);
  }

  /**
   * Serializes record to plain object.
   * 
   * @returns {Object} Plain object.
   */
  toJSON() {
    return {
      id: this.id,
      action: this.action,
      actor: this.actor,
      resource: this.resource,
      metadata: this.metadata,
      timestamp: this.timestamp,
      previousHash: this.previousHash,
      hash: this.hash
    };
  }
}

/**
 * Hash Chain computing cryptographic hash links for immutable audit trails.
 */
export class HashChain {
  /**
   * Computes SHA-256 cryptographic hash for an audit record combined with previous hash.
   * 
   * @param {Object} recordData - Record properties excluding hash.
   * @param {string} previousHash - Previous block hash.
   * @returns {Promise<string>} Hex hash string.
   */
  async computeHash(recordData, previousHash) {
    const payload = JSON.stringify({ ...recordData, previousHash });
    const encoder = new TextEncoder();
    const buffer = encoder.encode(payload);
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
}

/**
 * Immutable Log managing the cryptographically linked audit chain.
 */
export class ImmutableLog {
  /** @private @type {AuditRecord[]} */
  #chain = [];
  /** @private @type {HashChain} */
  #hashChain;

  /**
   * Creates an instance of ImmutableLog.
   * 
   * @param {HashChain} [hashChain] - Hash chain generator.
   */
  constructor(hashChain = new HashChain()) {
    this.#hashChain = hashChain;
  }

  /**
   * Appends a new audit record to the immutable hash chain.
   * 
   * @param {Object} recordData - Record input data.
   * @returns {Promise<AuditRecord>} Appended audit record with cryptographic hash.
   */
  async append(recordData) {
    const previousHash = this.#chain.length > 0 ? this.#chain[this.#chain.length - 1].hash : '0'.repeat(64);
    const baseRecord = { ...recordData, previousHash };
    const hash = await this.#hashChain.computeHash(baseRecord, previousHash);
    const record = new AuditRecord({ ...baseRecord, hash });
    this.#chain.push(record);
    return record;
  }

  /**
   * Returns all chain records.
   * 
   * @returns {AuditRecord[]} Chain array.
   */
  getChain() {
    return [...this.#chain];
  }
}

/**
 * Integrity Verifier verifying hash chain immutability and detecting tampering.
 */
export class IntegrityVerifier {
  /** @private @type {HashChain} */
  #hashChain;

  /**
   * Creates an instance of IntegrityVerifier.
   * 
   * @param {HashChain} [hashChain] - Hash chain.
   */
  constructor(hashChain = new HashChain()) {
    this.#hashChain = hashChain;
  }

  /**
   * Verifies the cryptographic integrity of an audit chain.
   * 
   * @param {AuditRecord[]} chain - Array of audit records.
   * @returns {Promise<{valid: boolean, tamperedIndex: number|null}>} Verification result.
   */
  async verify(chain = []) {
    for (let i = 0; i < chain.length; i++) {
      const current = chain[i];
      const expectedPrevHash = i === 0 ? '0'.repeat(64) : chain[i - 1].hash;

      if (current.previousHash !== expectedPrevHash) {
        return { valid: false, tamperedIndex: i };
      }

      const { hash: _, ...recordData } = current.toJSON();
      const recomputedHash = await this.#hashChain.computeHash(recordData, current.previousHash);

      if (recomputedHash !== current.hash) {
        return { valid: false, tamperedIndex: i };
      }
    }
    return { valid: true, tamperedIndex: null };
  }
}

/**
 * Audit Repository implementing the Repository pattern for audit records.
 */
export class AuditRepository {
  /** @private @type {Map<string, AuditRecord>} */
  #records = new Map();

  /**
   * Saves an audit record.
   * 
   * @param {AuditRecord} record - Audit record.
   * @returns {AuditRecord} Stored record.
   */
  save(record) {
    if (!(record instanceof AuditRecord)) {
      throw new AuditError('Repository expects an AuditRecord instance.', 'INVALID_RECORD', 400);
    }
    this.#records.set(record.id, record);
    return record;
  }

  /**
   * Finds record by ID.
   * 
   * @param {string} id - Record ID.
   * @returns {AuditRecord|null} Record or null.
   */
  find(id) {
    return this.#records.get(id) || null;
  }

  /**
   * Returns all records.
   * 
   * @returns {AuditRecord[]} All records.
   */
  list() {
    return Array.from(this.#records.values());
  }

  /** Clears repository. */
  clear() {
    this.#records.clear();
  }
}

/**
 * Audit Logger facade recording audit events.
 */
export class AuditLogger {
  /** @private @type {ImmutableLog} */
  #immutableLog;
  /** @private @type {AuditRepository} */
  #repository;
  /** @private @type {AuditEventBus} */
  #eventBus;

  /**
   * Creates an instance of AuditLogger.
   * 
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#immutableLog = config.immutableLog || new ImmutableLog();
    this.#repository = config.repository || new AuditRepository();
    this.#eventBus = config.eventBus;
  }

  /**
   * Logs an audit action.
   * 
   * @param {Object} recordData - Record data.
   * @returns {Promise<AuditRecord>} Logged record.
   */
  async log(recordData) {
    const record = await this.#immutableLog.append(recordData);
    this.#repository.save(record);
    this.#eventBus?.emit(AuditEvents.LOG_RECORDED, record, 'AuditLogger');
    return record;
  }
}

/**
 * Audit Cache managing TTL-based item caching.
 */
export class AuditCache {
  /** @private @type {Map<string, {data: *, expiresAt: number}>} */
  #cache = new Map();
  /** @private @type {number} */
  #defaultTtl;

  /**
   * Creates an instance of AuditCache.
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
 * Audit Snapshot Manager managing system state snapshots.
 */
export class AuditSnapshotManager {
  /** @private @type {Map<string, Object>} */
  #snapshots = new Map();
  /** @private @type {AuditEventBus} */
  #eventBus;

  /**
   * Creates an instance of AuditSnapshotManager.
   * 
   * @param {AuditEventBus} eventBus - Event bus.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Creates a snapshot.
   * 
   * @param {string} id - Snapshot ID.
   * @param {*} data - State data.
   * @returns {Object} Snapshot record.
   */
  createSnapshot(id, data) {
    const snapshot = { id, timestamp: Date.now(), data: structuredClone(data) };
    this.#snapshots.set(id, snapshot);
    this.#eventBus?.emit(AuditEvents.SNAPSHOT_CREATED, snapshot, 'AuditSnapshotManager');
    return snapshot;
  }

  /**
   * Restores a snapshot.
   * 
   * @param {string} id - Snapshot ID.
   * @returns {*|null} Restored data or null.
   */
  restoreSnapshot(id) {
    const snapshot = this.#snapshots.get(id);
    return snapshot ? structuredClone(snapshot.data) : null;
  }
}

/**
 * Audit Scheduler scheduling periodic audit tasks.
 */
export class AuditScheduler {
  /** @private @type {Map<string, number>} */
  #schedules = new Map();

  /**
   * Schedules a task.
   * 
   * @param {string} taskId - Task ID.
   * @param {Function} taskFn - Task function.
   * @param {number} intervalMs - Interval in ms.
   */
  schedule(taskId, taskFn, intervalMs) {
    this.cancel(taskId);
    const handle = setInterval(taskFn, intervalMs);
    this.#schedules.set(taskId, handle);
  }

  /**
   * Cancels a scheduled task.
   * 
   * @param {string} taskId - Task ID.
   */
  cancel(taskId) {
    const handle = this.#schedules.get(taskId);
    if (handle) {
      clearInterval(handle);
      this.#schedules.delete(taskId);
    }
  }
}

/**
 * Audit Query Engine executing structured filters on audit logs.
 */
export class AuditQueryEngine {
  /**
   * Queries audit records based on criteria.
   * 
   * @param {AuditRecord[]} records - Records array.
   * @param {Object} [criteria={}] - Filter criteria (actor, action, resource, startTime, endTime).
   * @returns {AuditRecord[]} Filtered records.
   */
  query(records = [], criteria = {}) {
    return records.filter(rec => {
      if (criteria.actor && rec.actor !== criteria.actor) return false;
      if (criteria.action && rec.action !== criteria.action) return false;
      if (criteria.resource && rec.resource !== criteria.resource) return false;
      if (criteria.startTime && rec.timestamp < criteria.startTime) return false;
      if (criteria.endTime && rec.timestamp > criteria.endTime) return false;
      return true;
    });
  }
}

/**
 * Audit Search Engine executing full-text search across audit logs.
 */
export class AuditSearchEngine {
  /**
   * Performs full-text search on audit records.
   * 
   * @param {AuditRecord[]} records - Records array.
   * @param {string} queryText - Search keyword query.
   * @returns {AuditRecord[]} Matching records.
   */
  search(records = [], queryText = '') {
    if (!queryText || typeof queryText !== 'string') return records;
    const lower = queryText.toLowerCase();
    return records.filter(rec => {
      const matchAction = rec.action.toLowerCase().includes(lower);
      const matchActor = rec.actor.toLowerCase().includes(lower);
      const matchResource = rec.resource.toLowerCase().includes(lower);
      const matchMeta = JSON.stringify(rec.metadata).toLowerCase().includes(lower);
      return matchAction || matchActor || matchResource || matchMeta;
    });
  }
}

/**
 * Evidence Store repository managing compliance evidence items.
 */
export class EvidenceStore {
  /** @private @type {Map<string, Object>} */
  #evidence = new Map();

  /**
   * Saves evidence item.
   * 
   * @param {Object} evidence - Evidence item.
   * @returns {Object} Stored evidence.
   */
  save(evidence) {
    if (!evidence || !evidence.id) {
      throw new AuditError('Evidence item requires an "id".', 'INVALID_EVIDENCE', 400);
    }
    this.#evidence.set(evidence.id, { collectedAt: Date.now(), ...evidence });
    return this.#evidence.get(evidence.id);
  }

  /**
   * Finds evidence by ID.
   * 
   * @param {string} id - Evidence ID.
   * @returns {Object|null} Evidence or null.
   */
  find(id) {
    return this.#evidence.get(id) || null;
  }

  /** Returns all evidence. */
  list() {
    return Array.from(this.#evidence.values());
  }
}

/**
 * Evidence Collector collecting digital evidence for compliance verification.
 */
export class EvidenceCollector {
  /** @private @type {EvidenceStore} */
  #store;
  /** @private @type {AuditEventBus} */
  #eventBus;

  /**
   * Creates an instance of EvidenceCollector.
   * 
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#store = config.store || new EvidenceStore();
    this.#eventBus = config.eventBus;
  }

  /**
   * Collects digital evidence.
   * 
   * @param {Object} evidenceData - Evidence payload.
   * @returns {Object} Collected evidence record.
   */
  collectEvidence(evidenceData) {
    const evidence = {
      id: `ev-${crypto.randomUUID()}`,
      ...evidenceData
    };
    const stored = this.#store.save(evidence);
    this.#eventBus?.emit(AuditEvents.EVIDENCE_COLLECTED, stored, 'EvidenceCollector');
    return stored;
  }
}

/**
 * Evidence Exporter exporting evidence packages.
 */
export class EvidenceExporter {
  /**
   * Exports evidence package in JSON format.
   * 
   * @param {Object[]} evidenceList - List of evidence items.
   * @returns {string} JSON string export.
   */
  export(evidenceList = []) {
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      count: evidenceList.length,
      evidence: evidenceList
    }, null, 2);
  }
}

/**
 * Compliance Rule evaluation unit.
 */
export class ComplianceRule {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {Function} */
  evaluator;

  /**
   * @param {Object} config - Rule config.
   */
  constructor(config = {}) {
    if (!config.id || typeof config.evaluator !== 'function') {
      throw new AuditError('ComplianceRule requires "id" and "evaluator" function.', 'INVALID_RULE', 400);
    }
    this.id = config.id;
    this.name = config.name || config.id;
    this.evaluator = config.evaluator;
  }
}

/**
 * Compliance Rule Engine evaluating rule sets.
 */
export class ComplianceRuleEngine {
  /**
   * Evaluates rules against target state.
   * 
   * @param {ComplianceRule[]} rules - Rules array.
   * @param {Object} target - Target state.
   * @returns {Object[]} Evaluation results.
   */
  evaluateRules(rules = [], target = {}) {
    return rules.map(rule => {
      let passed = false;
      try {
        passed = Boolean(rule.evaluator(target));
      } catch {
        passed = false;
      }
      return { ruleId: rule.id, name: rule.name, passed };
    });
  }
}

/**
 * Compliance Policy grouping rules and controls.
 */
export class CompliancePolicy {
  /** @type {string} */
  id;
  /** @type {string} */
  framework;
  /** @type {ComplianceRule[]} */
  rules;

  /**
   * @param {Object} config - Policy config.
   */
  constructor(config = {}) {
    if (!config.id || !config.framework) {
      throw new AuditError('CompliancePolicy requires "id" and "framework".', 'INVALID_POLICY', 400);
    }
    this.id = config.id;
    this.framework = config.framework;
    this.rules = Array.isArray(config.rules) ? config.rules : [];
  }
}

/**
 * Compliance Policy Registry repository managing compliance policies.
 */
export class CompliancePolicyRegistry {
  /** @private @type {Map<string, CompliancePolicy>} */
  #policies = new Map();

  /**
   * Registers a policy.
   * 
   * @param {CompliancePolicy} policy - Policy instance.
   * @returns {CompliancePolicy} Stored policy.
   */
  registerPolicy(policy) {
    if (!(policy instanceof CompliancePolicy)) {
      throw new AuditError('Registry expects a CompliancePolicy instance.', 'INVALID_POLICY', 400);
    }
    this.#policies.set(policy.id, policy);
    return policy;
  }

  /**
   * Finds policy by ID.
   * 
   * @param {string} id - Policy ID.
   * @returns {CompliancePolicy|null} Policy or null.
   */
  findPolicy(id) {
    return this.#policies.get(id) || null;
  }

  /** Returns all policies. */
  listPolicies() {
    return Array.from(this.#policies.values());
  }
}

/** GDPR Framework Manager */
export class GDPRManager {
  evaluate(target) {
    return { framework: 'GDPR', compliant: target.dataProtectionRegistered && target.encryptionAtRest };
  }
}

/** ISO 27001 Framework Manager */
export class ISO27001Manager {
  evaluate(target) {
    return { framework: 'ISO 27001', compliant: target.accessControlPolicy && target.incidentManagement };
  }
}

/** SOC 2 Framework Manager */
export class SOC2Manager {
  evaluate(target) {
    return { framework: 'SOC 2', compliant: target.securityMonitoring && target.changeManagement };
  }
}

/** HIPAA Framework Manager */
export class HIPAAManager {
  evaluate(target) {
    return { framework: 'HIPAA', compliant: target.phiEncryption && target.auditControls };
  }
}

/** PCI DSS Framework Manager */
export class PCIManager {
  evaluate(target) {
    return { framework: 'PCI DSS', compliant: target.firewallConfigured && target.panMasked };
  }
}

/**
 * Compliance Manager orchestrating framework evaluations and scoring.
 */
export class ComplianceManager {
  /** @private @type {CompliancePolicyRegistry} */
  #registry;
  /** @private @type {ComplianceRuleEngine} */
  #ruleEngine;
  /** @private @type {GDPRManager} */
  #gdpr;
  /** @private @type {ISO27001Manager} */
  #iso27001;
  /** @private @type {SOC2Manager} */
  #soc2;
  /** @private @type {HIPAAManager} */
  #hipaa;
  /** @private @type {PCIManager} */
  #pci;
  /** @private @type {AuditEventBus} */
  #eventBus;

  /**
   * Creates an instance of ComplianceManager.
   * 
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#registry = config.registry || new CompliancePolicyRegistry();
    this.#ruleEngine = config.ruleEngine || new ComplianceRuleEngine();
    this.#gdpr = new GDPRManager();
    this.#iso27001 = new ISO27001Manager();
    this.#soc2 = new SOC2Manager();
    this.#hipaa = new HIPAAManager();
    this.#pci = new PCIManager();
    this.#eventBus = config.eventBus;
  }

  registerPolicy(policy) {
    return this.#registry.registerPolicy(policy);
  }

  evaluatePolicy(policyId, target) {
    const policy = this.#registry.findPolicy(policyId);
    if (!policy) throw new AuditError(`Policy "${policyId}" not found.`, 'POLICY_NOT_FOUND', 404);
    const results = this.#ruleEngine.evaluateRules(policy.rules, target);
    const passedCount = results.filter(r => r.passed).length;
    const score = results.length > 0 ? (passedCount / results.length) * 100 : 100;
    const evaluation = { policyId: policy.id, framework: policy.framework, score, results };
    this.#eventBus?.emit(AuditEvents.POLICY_EVALUATED, evaluation, 'ComplianceManager');
    return evaluation;
  }
}

/**
 * Retention Policy entity configuration.
 */
export class RetentionPolicy {
  /** @type {string} */
  id;
  /** @type {number} */
  retentionDays;

  constructor(config = {}) {
    this.id = config.id || 'default-retention';
    this.retentionDays = typeof config.retentionDays === 'number' ? config.retentionDays : 365;
  }
}

/**
 * Retention Manager applying data archiving or deletion policies.
 */
export class RetentionManager {
  /**
   * Filters out expired records based on retention policy.
   * 
   * @param {AuditRecord[]} records - Records array.
   * @param {RetentionPolicy} policy - Retention policy.
   * @returns {AuditRecord[]} Active (retained) records.
   */
  applyRetention(records = [], policy) {
    const maxAgeMs = policy.retentionDays * 24 * 60 * 60 * 1000;
    const now = Date.now();
    return records.filter(rec => (now - rec.timestamp) <= maxAgeMs);
  }
}

/**
 * Compliance Report entity.
 */
export class ComplianceReport {
  /** @type {string} */
  id;
  /** @type {string} */
  title;
  /** @type {Object} */
  metrics;
  /** @type {number} */
  timestamp;

  constructor(config = {}) {
    this.id = config.id || `rep-${crypto.randomUUID()}`;
    this.title = config.title || 'Compliance Report';
    this.metrics = config.metrics || {};
    this.timestamp = config.timestamp || Date.now();
  }
}

/**
 * Report Generator generating JSON and CSV compliance reports.
 */
export class ReportGenerator {
  /** @private @type {AuditEventBus} */
  #eventBus;

  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  generateReport(title, metrics) {
    const report = new ComplianceReport({ title, metrics });
    this.#eventBus?.emit(AuditEvents.REPORT_GENERATED, report, 'ReportGenerator');
    return report;
  }

  exportCSV(report) {
    let csv = 'Metric,Value\n';
    for (const [k, v] of Object.entries(report.metrics)) {
      csv += `"${k}","${v}"\n`;
    }
    return csv;
  }

  exportJSON(report) {
    return JSON.stringify(report, null, 2);
  }
}

/**
 * Risk Assessment entity.
 */
export class RiskAssessment {
  /** @type {string} */
  id;
  /** @type {string} */
  riskName;
  /** @type {number} */
  score;

  constructor(config = {}) {
    this.id = config.id || `risk-${crypto.randomUUID()}`;
    this.riskName = config.riskName || 'General Risk';
    this.score = typeof config.score === 'number' ? config.score : 0;
  }
}

/**
 * Risk Registry repository for enterprise risks.
 */
export class RiskRegistry {
  /** @private @type {Map<string, RiskAssessment>} */
  #risks = new Map();

  register(risk) {
    this.#risks.set(risk.id, risk);
    return risk;
  }

  list() {
    return Array.from(this.#risks.values());
  }
}

/**
 * Violation entity.
 */
export class Violation {
  /** @type {string} */
  id;
  /** @type {string} */
  ruleId;
  /** @type {string} */
  severity;
  /** @type {string} */
  description;

  constructor(config = {}) {
    this.id = config.id || `viol-${crypto.randomUUID()}`;
    this.ruleId = config.ruleId || 'rule-1';
    this.severity = config.severity || 'HIGH';
    this.description = config.description || 'Compliance violation detected.';
  }
}

/**
 * Violation Manager tracking policy violations.
 */
export class ViolationManager {
  /** @private @type {Map<string, Violation>} */
  #violations = new Map();
  /** @private @type {AuditEventBus} */
  #eventBus;

  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  recordViolation(violationData) {
    const violation = new Violation(violationData);
    this.#violations.set(violation.id, violation);
    this.#eventBus?.emit(AuditEvents.VIOLATION_RECORDED, violation, 'ViolationManager');
    return violation;
  }

  listViolations() {
    return Array.from(this.#violations.values());
  }
}

/** Alert Rule entity */
export class AlertRule {
  /** @type {string} */
  id;
  /** @type {string} */
  eventAction;

  constructor(config = {}) {
    this.id = config.id || 'alert-1';
    this.eventAction = config.eventAction || '*';
  }
}

/** Notification Adapter interface */
export class NotificationAdapter {
  async send(alert) {
    return { sent: true, alertId: alert.id };
  }
}

/** Alert Dispatcher */
export class AlertDispatcher {
  /** @private @type {NotificationAdapter} */
  #adapter;

  constructor(adapter = new NotificationAdapter()) {
    this.#adapter = adapter;
  }

  async dispatch(alert) {
    return await this.#adapter.send(alert);
  }
}

/** Alert Manager */
export class AlertManager {
  /** @private @type {AlertDispatcher} */
  #dispatcher;
  /** @private @type {AuditEventBus} */
  #eventBus;

  constructor(config = {}) {
    this.#dispatcher = config.dispatcher || new AlertDispatcher();
    this.#eventBus = config.eventBus;
  }

  async triggerAlert(alertData) {
    const alert = { id: `alt-${crypto.randomUUID()}`, ...alertData, timestamp: Date.now() };
    await this.#dispatcher.dispatch(alert);
    this.#eventBus?.emit(AuditEvents.ALERT_TRIGGERED, alert, 'AlertManager');
    return alert;
  }
}

/** Audit Metrics Collector */
export class AuditMetrics {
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

/** Audit Tracer */
export class AuditTracer {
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
 * Audit Manager orchestrating high-level audit logging and verification pipelines.
 */
export class AuditManager {
  /** @private @type {AuditLogger} */
  #logger;
  /** @private @type {AuditRepository} */
  #repository;
  /** @private @type {IntegrityVerifier} */
  #verifier;
  /** @private @type {ImmutableLog} */
  #immutableLog;
  /** @private @type {AuditEventBus} */
  #eventBus;

  constructor(config = {}) {
    this.#immutableLog = config.immutableLog || new ImmutableLog();
    this.#repository = config.repository || new AuditRepository();
    this.#verifier = config.verifier || new IntegrityVerifier();
    this.#eventBus = config.eventBus || new AuditEventBus();
    this.#logger = new AuditLogger({ immutableLog: this.#immutableLog, repository: this.#repository, eventBus: this.#eventBus });
  }

  async log(recordData) {
    return await this.#logger.log(recordData);
  }

  async verify() {
    const chain = this.#immutableLog.getChain();
    const result = await this.#verifier.verify(chain);
    if (!result.valid) {
      this.#eventBus.emit(AuditEvents.TAMPER_DETECTED, result, 'AuditManager');
    } else {
      this.#eventBus.emit(AuditEvents.INTEGRITY_VERIFIED, result, 'AuditManager');
    }
    return result;
  }
}

/**
 * Enterprise Audit & Compliance Platform Master Facade.
 */
export class AuditCompliance {
  /** @type {AuditEventBus} */
  auditEventBus;
  /** @type {AuditManager} */
  auditManager;
  /** @type {AuditRepository} */
  auditRepository;
  /** @type {ImmutableLog} */
  immutableLog;
  /** @type {HashChain} */
  hashChain;
  /** @type {IntegrityVerifier} */
  integrityVerifier;
  /** @type {AuditQueryEngine} */
  auditQueryEngine;
  /** @type {AuditSearchEngine} */
  auditSearchEngine;
  /** @type {ComplianceManager} */
  complianceManager;
  /** @type {CompliancePolicyRegistry} */
  compliancePolicyRegistry;
  /** @type {ComplianceRuleEngine} */
  complianceRuleEngine;
  /** @type {RetentionManager} */
  retentionManager;
  /** @type {EvidenceStore} */
  evidenceStore;
  /** @type {EvidenceCollector} */
  evidenceCollector;
  /** @type {EvidenceExporter} */
  evidenceExporter;
  /** @type {ReportGenerator} */
  reportGenerator;
  /** @type {RiskRegistry} */
  riskRegistry;
  /** @type {ViolationManager} */
  violationManager;
  /** @type {AlertManager} */
  alertManager;
  /** @type {AuditMetrics} */
  auditMetrics;
  /** @type {AuditTracer} */
  auditTracer;
  /** @type {AuditCache} */
  auditCache;
  /** @type {AuditSnapshotManager} */
  auditSnapshotManager;
  /** @type {AuditScheduler} */
  auditScheduler;

  constructor(config = {}) {
    this.auditEventBus = new AuditEventBus();
    this.auditRepository = new AuditRepository();
    this.hashChain = new HashChain();
    this.immutableLog = new ImmutableLog(this.hashChain);
    this.integrityVerifier = new IntegrityVerifier(this.hashChain);

    this.auditManager = new AuditManager({
      immutableLog: this.immutableLog,
      repository: this.auditRepository,
      verifier: this.integrityVerifier,
      eventBus: this.auditEventBus
    });

    this.auditQueryEngine = new AuditQueryEngine();
    this.auditSearchEngine = new AuditSearchEngine();

    this.compliancePolicyRegistry = new CompliancePolicyRegistry();
    this.complianceRuleEngine = new ComplianceRuleEngine();
    this.complianceManager = new ComplianceManager({
      registry: this.compliancePolicyRegistry,
      ruleEngine: this.complianceRuleEngine,
      eventBus: this.auditEventBus
    });

    this.retentionManager = new RetentionManager();
    this.evidenceStore = new EvidenceStore();
    this.evidenceCollector = new EvidenceCollector({ store: this.evidenceStore, eventBus: this.auditEventBus });
    this.evidenceExporter = new EvidenceExporter();
    this.reportGenerator = new ReportGenerator(this.auditEventBus);

    this.riskRegistry = new RiskRegistry();
    this.violationManager = new ViolationManager(this.auditEventBus);
    this.alertManager = new AlertManager({ eventBus: this.auditEventBus });

    this.auditMetrics = new AuditMetrics();
    this.auditTracer = new AuditTracer();
    this.auditCache = new AuditCache();
    this.auditSnapshotManager = new AuditSnapshotManager(this.auditEventBus);
    this.auditScheduler = new AuditScheduler();
  }

  async log(recordData) {
    this.auditTracer.trace('log', recordData);
    this.auditMetrics.increment('audit_logs_total');
    return await this.auditManager.log(recordData);
  }

  async verify() {
    return await this.auditManager.verify();
  }

  query(criteria) {
    return this.auditQueryEngine.query(this.auditRepository.list(), criteria);
  }

  search(queryText) {
    return this.auditSearchEngine.search(this.auditRepository.list(), queryText);
  }

  export(format = 'json') {
    const records = this.auditRepository.list().map(r => r.toJSON());
    if (format === 'csv') {
      let csv = 'ID,Action,Actor,Resource,Timestamp\n';
      for (const r of records) {
        csv += `"${r.id}","${r.action}","${r.actor}","${r.resource}","${r.timestamp}"\n`;
      }
      return csv;
    }
    return JSON.stringify(records, null, 2);
  }

  collectEvidence(evidenceData) {
    return this.evidenceCollector.collectEvidence(evidenceData);
  }

  generateReport(title, metrics) {
    return this.reportGenerator.generateReport(title, metrics);
  }

  scheduleReport(taskId, taskFn, intervalMs) {
    this.auditScheduler.schedule(taskId, taskFn, intervalMs);
  }

  registerPolicy(policy) {
    return this.complianceManager.registerPolicy(policy);
  }

  evaluatePolicy(policyId, target) {
    return this.complianceManager.evaluatePolicy(policyId, target);
  }

  registerRule(rule) {
    return rule;
  }

  evaluateRules(rules, target) {
    return this.complianceRuleEngine.evaluateRules(rules, target);
  }

  recordViolation(violationData) {
    return this.violationManager.recordViolation(violationData);
  }

  calculateRisk(riskData) {
    const risk = new RiskAssessment(riskData);
    this.riskRegistry.register(risk);
    return risk.score;
  }

  async verifyIntegrity() {
    return await this.verify();
  }

  createSnapshot(id, data) {
    return this.auditSnapshotManager.createSnapshot(id, data);
  }

  restoreSnapshot(id) {
    return this.auditSnapshotManager.restoreSnapshot(id);
  }
}
