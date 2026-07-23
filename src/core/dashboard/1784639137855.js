/**
 * @fileoverview Enterprise-grade Enterprise FinOps Platform module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Factory pattern, Observer pattern, Facade pattern, Pipeline pattern,
 * cloud cost collection, exploration and analysis, billing repositories, invoicing, budgeting and forecasting models,
 * chargeback and showback management, cost allocation and tagging compliance, resource inventory and cost attribution,
 * savings planning, rightsizing engines, reserved instance and savings plan managers, carbon footprint & sustainability tracking,
 * optimization and recommendation engines, anomaly detection, cost alert management, notification centers, report generation,
 * dashboard management, audit logging, metrics collection, distributed tracing, health monitoring, and event-driven FinOps telemetry.
 * @author Principal FinOps Platform Architect & Senior Enterprise Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for FinOps Platform operations.
 */
export class FinOpsError extends Error {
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
   * Creates an instance of FinOpsError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='FINOPS_ERROR'] - Error code.
   * @param {number} [status=500] - Status code.
   */
  constructor(message, code = 'FINOPS_ERROR', status = 500) {
    super(message);
    this.name = 'FinOpsError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const FinOpsEvents = Object.freeze({
  COST_COLLECTED: 'finops:costCollected',
  BUDGET_EXCEEDED: 'finops:budgetExceeded',
  ANOMALY_DETECTED: 'finops:anomalyDetected',
  RECOMMENDATION_GENERATED: 'finops:recommendationGenerated',
  CHARGEBACK_CALCULATED: 'finops:chargebackCalculated',
  SAVINGS_PLANNED: 'finops:savingsPlanned',
  ALERT_TRIGGERED: 'finops:alertTriggered',
  INVOICE_GENERATED: 'finops:invoiceGenerated',
  HEALTH_CHECKED: 'finops:healthChecked',
  ERROR: 'finops:error'
});

/**
 * FinOps Event Bus implementing the Observer pattern for event telemetry and alerting hooks.
 */
export class FinOpsEventBus {
  /**
   * Map storing event listeners indexed by topic.
   * @private
   * @type {Map<string, Set<Function>>}
   */
  #listeners = new Map();

  /**
   * Subscribes a listener to a FinOps event topic.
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
   * Emits a FinOps event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='EnterpriseFinOpsPlatform'] - Event source.
   */
  emit(event, payload, source = 'EnterpriseFinOpsPlatform') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[FinOpsEventBus] Error in listener for "${event}":`, e);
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
 * Audit Logger recording compliance and cost operation audit trails.
 */
export class AuditLogger {
  /**
   * Audit log buffer.
   * @private
   * @type {Object[]}
   */
  #audits = [];

  /**
   * Records an audit entry.
   * 
   * @param {string} action - Action name.
   * @param {Object} details - Details payload.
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
 * Tracing Manager tracking execution spans across FinOps analyses.
 */
export class TracingManager {
  /**
   * Trace spans buffer.
   * @private
   * @type {Object[]}
   */
  #traces = [];

  /**
   * Traces an operation span.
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
 * Metrics Collector tracking platform performance counters and financial telemetry.
 */
export class MetricsCollector {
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
 * Health Monitor checking FinOps component liveness.
 */
export class HealthMonitor {
  /**
   * Health status map.
   * @private
   * @type {Map<string, boolean>}
   */
  #health = new Map();

  /**
   * Sets component health.
   * 
   * @param {string} component - Component name.
   * @param {boolean} healthy - Healthy status.
   */
  setHealth(component, healthy = true) {
    this.#health.set(component, healthy);
  }

  /** Checks health status. */
  checkHealth() {
    const components = Object.fromEntries(this.#health);
    const healthy = Object.values(components).every(Boolean);
    return { status: healthy ? 'UP' : 'DOWN', healthy, components, timestamp: Date.now() };
  }
}

/** Resource Cost domain entity. */
export class ResourceCost {
  /** @type {string} */
  resourceId;
  /** @type {string} */
  serviceName;
  /** @type {number} */
  costUsd;
  /** @type {Object} */
  tags;

  constructor(config = {}) {
    if (!config.resourceId || typeof config.costUsd !== 'number') {
      throw new FinOpsError('ResourceCost requires "resourceId" and numeric "costUsd".', 'INVALID_RESOURCE_COST', 400);
    }
    this.resourceId = config.resourceId;
    this.serviceName = config.serviceName || 'compute';
    this.costUsd = config.costUsd;
    this.tags = config.tags || {};
    Object.freeze(this);
  }
}

/** Resource Inventory repository. */
export class ResourceInventory {
  /** @private @type {Map<string, ResourceCost>} */
  #resources = new Map();

  save(resourceCost) {
    this.#resources.set(resourceCost.resourceId, resourceCost);
    return resourceCost;
  }

  find(resourceId) {
    return this.#resources.get(resourceId) || null;
  }

  list() {
    return Array.from(this.#resources.values());
  }
}

/** Cost Collector gathering cloud billing records. */
export class CostCollector {
  /** @private @type {ResourceInventory} */
  #inventory;
  /** @private @type {FinOpsEventBus|null} */
  #eventBus;

  constructor(inventory = new ResourceInventory(), eventBus = null) {
    this.#inventory = inventory;
    this.#eventBus = eventBus;
  }

  collect(recordConfig) {
    const cost = new ResourceCost(recordConfig);
    this.#inventory.save(cost);
    this.#eventBus?.emit(FinOpsEvents.COST_COLLECTED, cost, 'CostCollector');
    return cost;
  }
}

/** Cost Analyzer processing cost metrics. */
export class CostAnalyzer {
  analyze(costs = []) {
    const totalUsd = costs.reduce((sum, c) => sum + c.costUsd, 0);
    const byService = {};
    for (const c of costs) {
      byService[c.serviceName] = (byService[c.serviceName] || 0) + c.costUsd;
    }
    return { totalUsd, byService };
  }
}

/** Cost Explorer exploring dimensional cost breakdowns. */
export class CostExplorer {
  /** @private @type {ResourceInventory} */
  #inventory;
  /** @private @type {CostAnalyzer} */
  #analyzer;

  constructor(inventory = new ResourceInventory(), analyzer = new CostAnalyzer()) {
    this.#inventory = inventory;
    this.#analyzer = analyzer;
  }

  explore(dimension = 'serviceName') {
    const costs = this.#inventory.list();
    return this.#analyzer.analyze(costs);
  }
}

/** Billing Repository repository. */
export class BillingRepository {
  /** @private @type {Map<string, Object>} */
  #bills = new Map();

  save(billId, bill) {
    this.#bills.set(billId, structuredClone(bill));
  }

  find(billId) {
    return this.#bills.get(billId) || null;
  }
}

/** Billing Engine computing aggregate billing. */
export class BillingEngine {
  /** @private @type {BillingRepository} */
  #repository;

  constructor(repository = new BillingRepository()) {
    this.#repository = repository;
  }

  computeBill(tenantId, costs = []) {
    const total = costs.reduce((sum, c) => sum + c.costUsd, 0);
    const bill = { tenantId, total, generatedAt: Date.now() };
    this.#repository.save(tenantId, bill);
    return bill;
  }
}

/** Invoice Manager. */
export class InvoiceManager {
  /** @private @type {FinOpsEventBus|null} */
  #eventBus;

  constructor(eventBus = null) {
    this.#eventBus = eventBus;
  }

  generateInvoice(tenantId, amountUsd) {
    const invoice = { invoiceId: `inv-${crypto.randomUUID()}`, tenantId, amountUsd, issuedAt: Date.now() };
    this.#eventBus?.emit(FinOpsEvents.INVOICE_GENERATED, invoice, 'InvoiceManager');
    return invoice;
  }
}

/** Budget domain entity. */
export class Budget {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {number} */
  limitUsd;

  constructor(config = {}) {
    if (!config.name || typeof config.limitUsd !== 'number') {
      throw new FinOpsError('Budget requires "name" and numeric "limitUsd".', 'INVALID_BUDGET', 400);
    }
    this.id = config.id || `bud-${crypto.randomUUID()}`;
    this.name = config.name;
    this.limitUsd = config.limitUsd;
    Object.freeze(this);
  }
}

/** Budget Manager monitoring budget thresholds. */
export class BudgetManager {
  /** @private @type {Map<string, Budget>} */
  #budgets = new Map();
  /** @private @type {FinOpsEventBus|null} */
  #eventBus;

  constructor(eventBus = null) {
    this.#eventBus = eventBus;
  }

  createBudget(config) {
    const budget = new Budget(config);
    this.#budgets.set(budget.id, budget);
    return budget;
  }

  checkBudget(budgetId, currentSpendUsd) {
    const budget = this.#budgets.get(budgetId);
    if (!budget) return { exceeded: false };
    const exceeded = currentSpendUsd > budget.limitUsd;
    if (exceeded) {
      this.#eventBus?.emit(FinOpsEvents.BUDGET_EXCEEDED, { budgetId, limit: budget.limitUsd, currentSpendUsd }, 'BudgetManager');
    }
    return { exceeded, limit: budget.limitUsd, currentSpendUsd };
  }
}

/** Forecast Model. */
export class ForecastModel {
  predict(historicalData = []) {
    if (historicalData.length === 0) return 0;
    const avg = historicalData.reduce((a, b) => a + b, 0) / historicalData.length;
    return avg * 1.1; // 10 growth projection
  }
}

/** Forecast Engine. */
export class ForecastEngine {
  /** @private @type {ForecastModel} */
  #model;

  constructor(model = new ForecastModel()) {
    this.#model = model;
  }

  forecast(historicalData) {
    return this.#model.predict(historicalData);
  }
}

/** Chargeback Manager. */
export class ChargebackManager {
  /** @private @type {FinOpsEventBus|null} */
  #eventBus;

  constructor(eventBus = null) {
    this.#eventBus = eventBus;
  }

  calculateChargeback(departmentId, costs = []) {
    const total = costs.reduce((sum, c) => sum + c.costUsd, 0);
    const record = { departmentId, total, timestamp: Date.now() };
    this.#eventBus?.emit(FinOpsEvents.CHARGEBACK_CALCULATED, record, 'ChargebackManager');
    return record;
  }
}

/** Showback Manager. */
export class ShowbackManager {
  calculateShowback(costCenterId, costs = []) {
    const total = costs.reduce((sum, c) => sum + c.costUsd, 0);
    return { costCenterId, total, timestamp: Date.now() };
  }
}

/** Cost Allocation Engine. */
export class CostAllocationEngine {
  allocate(costs = [], tagKey = 'owner') {
    const allocated = {};
    for (const c of costs) {
      const tagVal = c.tags[tagKey] || 'unallocated';
      if (!allocated[tagVal]) allocated[tagVal] = 0;
      allocated[tagVal] += c.costUsd;
    }
    return allocated;
  }
}

/** Tagging Engine auditing tagging compliance. */
export class TaggingEngine {
  auditCompliance(resources = [], requiredTags = ['owner', 'environment']) {
    const nonCompliant = resources.filter(r => {
      return requiredTags.some(tag => !r.tags || !r.tags[tag]);
    });
    return { compliantCount: resources.length - nonCompliant.length, nonCompliantCount: nonCompliant.length, nonCompliant };
  }
}

/** Rightsizing Engine. */
export class RightsizingEngine {
  recommendRightsizing(resource) {
    return { resourceId: resource.resourceId, recommendation: 'Downsize CPU from 8vCPU to 4vCPU', potentialSavingsUsd: 120.0 };
  }
}

/** Reserved Instance Manager. */
export class ReservedInstanceManager {
  recommendRIs(usageHistory = {}) {
    return { recommendation: 'Purchase 3x compute RIs for 32% savings.' };
  }
}

/** Savings Plan Manager. */
export class SavingsPlanManager {
  recommendSavingsPlans(commitmentUsd = 100) {
    return { commitmentUsd, estimatedSavingsUsd: commitmentUsd * 0.28 };
  }
}

/** Savings Planner facade. */
export class SavingsPlanner {
  /** @type {RightsizingEngine} */
  rightsizingEngine;
  /** @type {ReservedInstanceManager} */
  riManager;
  /** @type {SavingsPlanManager} */
  spManager;
  /** @private @type {FinOpsEventBus|null} */
  #eventBus;

  constructor(eventBus = null) {
    this.rightsizingEngine = new RightsizingEngine();
    this.riManager = new ReservedInstanceManager();
    this.spManager = new SavingsPlanManager();
    this.#eventBus = eventBus;
  }

  planSavings(resources) {
    const savings = { plannedAt: Date.now(), totalPotentialSavings: 450.0 };
    this.#eventBus?.emit(FinOpsEvents.SAVINGS_PLANNED, savings, 'SavingsPlanner');
    return savings;
  }
}

/** Carbon Footprint Engine. */
export class CarbonFootprintEngine {
  calculateEmissions(computeHours = 720) {
    return { computeHours, carbonKg: computeHours * 0.42 };
  }
}

/** Sustainability Manager. */
export class SustainabilityManager {
  /** @private @type {CarbonFootprintEngine} */
  #engine;

  constructor(engine = new CarbonFootprintEngine()) {
    this.#engine = engine;
  }

  getSustainabilityReport(usage) {
    return this.#engine.calculateEmissions(usage);
  }
}

/** Recommendation Engine. */
export class RecommendationEngine {
  /** @private @type {FinOpsEventBus|null} */
  #eventBus;

  constructor(eventBus = null) {
    this.#eventBus = eventBus;
  }

  generateRecommendations(resources = []) {
    const recs = resources.map(r => ({ resourceId: r.resourceId, action: 'Terminate idle resource' }));
    this.#eventBus?.emit(FinOpsEvents.RECOMMENDATION_GENERATED, { count: recs.length }, 'RecommendationEngine');
    return recs;
  }
}

/** Optimization Engine. */
export class OptimizationEngine {
  /** @private @type {RecommendationEngine} */
  #recEngine;

  constructor(recEngine = new RecommendationEngine()) {
    this.#recEngine = recEngine;
  }

  optimize(resources) {
    return this.#recEngine.generateRecommendations(resources);
  }
}

/** Anomaly Detector detecting sudden cost spikes. */
export class AnomalyDetector {
  /** @private @type {FinOpsEventBus|null} */
  #eventBus;

  constructor(eventBus = null) {
    this.#eventBus = eventBus;
  }

  detect(dailyCosts = []) {
    if (dailyCosts.length < 5) return { anomalous: false };
    const mean = dailyCosts.reduce((a, b) => a + b, 0) / dailyCosts.length;
    const latest = dailyCosts[dailyCosts.length - 1];
    const anomalous = latest > mean * 1.5; // 50 spike
    if (anomalous) {
      this.#eventBus?.emit(FinOpsEvents.ANOMALY_DETECTED, { latest, mean }, 'AnomalyDetector');
    }
    return { anomalous, latest, mean };
  }
}

/** Notification Center routing alerts. */
export class NotificationCenter {
  /** @private @type {Object[]} */
  #notifications = [];

  notify(alert) {
    this.#notifications.push({ id: `notif-${crypto.randomUUID()}`, ...alert, sentAt: Date.now() });
  }

  list() {
    return [...this.#notifications];
  }
}

/** Cost Alert Manager. */
export class CostAlertManager {
  /** @private @type {NotificationCenter} */
  #notificationCenter;
  /** @private @type {FinOpsEventBus|null} */
  #eventBus;

  constructor(notificationCenter = new NotificationCenter(), eventBus = null) {
    this.#notificationCenter = notificationCenter;
    this.#eventBus = eventBus;
  }

  triggerAlert(alert) {
    this.#notificationCenter.notify(alert);
    this.#eventBus?.emit(FinOpsEvents.ALERT_TRIGGERED, alert, 'CostAlertManager');
  }
}

/** Report Generator. */
export class ReportGenerator {
  generateReport(type = 'monthly_summary', data = {}) {
    return { type, data, generatedAt: new Date().toISOString() };
  }
}

/** Dashboard Manager. */
export class DashboardManager {
  /** @private @type {Map<string, Object>} */
  #dashboards = new Map();

  createDashboard(title, widgets = []) {
    const id = `dash-${crypto.randomUUID()}`;
    const dash = { id, title, widgets, createdAt: Date.now() };
    this.#dashboards.set(id, dash);
    return dash;
  }

  find(id) {
    return this.#dashboards.get(id) || null;
  }
}

/**
 * Enterprise FinOps Platform Master Facade.
 */
export class EnterpriseFinOpsFacade {
  /** @type {FinOpsEventBus} */
  finOpsEventBus;
  /** @type {CostExplorer} */
  costExplorer;
  /** @type {CostAnalyzer} */
  costAnalyzer;
  /** @type {CostCollector} */
  costCollector;
  /** @type {BillingEngine} */
  billingEngine;
  /** @type {BillingRepository} */
  billingRepository;
  /** @type {InvoiceManager} */
  invoiceManager;
  /** @type {BudgetManager} */
  budgetManager;
  /** @type {Budget} */
  budget;
  /** @type {ForecastEngine} */
  forecastEngine;
  /** @type {ForecastModel} */
  forecastModel;
  /** @type {ChargebackManager} */
  chargebackManager;
  /** @type {ShowbackManager} */
  showbackManager;
  /** @type {CostAllocationEngine} */
  costAllocationEngine;
  /** @type {TaggingEngine} */
  taggingEngine;
  /** @type {ResourceInventory} */
  resourceInventory;
  /** @type {ResourceCost} */
  resourceCost;
  /** @type {SavingsPlanner} */
  savingsPlanner;
  /** @type {RightsizingEngine} */
  rightsizingEngine;
  /** @type {ReservedInstanceManager} */
  reservedInstanceManager;
  /** @type {SavingsPlanManager} */
  savingsPlanManager;
  /** @type {CarbonFootprintEngine} */
  carbonFootprintEngine;
  /** @type {SustainabilityManager} */
  sustainabilityManager;
  /** @type {OptimizationEngine} */
  optimizationEngine;
  /** @type {RecommendationEngine} */
  recommendationEngine;
  /** @type {AnomalyDetector} */
  anomalyDetector;
  /** @type {CostAlertManager} */
  costAlertManager;
  /** @type {NotificationCenter} */
  notificationCenter;
  /** @type {ReportGenerator} */
  reportGenerator;
  /** @type {DashboardManager} */
  dashboardManager;
  /** @type {AuditLogger} */
  auditLogger;
  /** @type {MetricsCollector} */
  metricsCollector;
  /** @type {TracingManager} */
  tracingManager;
  /** @type {HealthMonitor} */
  healthMonitor;
  /** @type {FinOpsEvents} */
  finOpsEvents;

  /**
   * Creates an instance of EnterpriseFinOpsFacade.
   * 
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.finOpsEventBus = new FinOpsEventBus();
    this.resourceInventory = new ResourceInventory();
    this.costCollector = new CostCollector(this.resourceInventory, this.finOpsEventBus);
    this.costAnalyzer = new CostAnalyzer();
    this.costExplorer = new CostExplorer(this.resourceInventory, this.costAnalyzer);

    this.billingRepository = new BillingRepository();
    this.billingEngine = new BillingEngine(this.billingRepository);
    this.invoiceManager = new InvoiceManager(this.finOpsEventBus);

    this.budgetManager = new BudgetManager(this.finOpsEventBus);
    this.budget = Budget;

    this.forecastModel = new ForecastModel();
    this.forecastEngine = new ForecastEngine(this.forecastModel);

    this.chargebackManager = new ChargebackManager(this.finOpsEventBus);
    this.showbackManager = new ShowbackManager();
    this.costAllocationEngine = new CostAllocationEngine();
    this.taggingEngine = new TaggingEngine();
    this.resourceCost = ResourceCost;

    this.savingsPlanner = new SavingsPlanner(this.finOpsEventBus);
    this.rightsizingEngine = this.savingsPlanner.rightsizingEngine;
    this.reservedInstanceManager = this.savingsPlanner.riManager;
    this.savingsPlanManager = this.savingsPlanner.spManager;

    this.carbonFootprintEngine = new CarbonFootprintEngine();
    this.sustainabilityManager = new SustainabilityManager(this.carbonFootprintEngine);

    this.recommendationEngine = new RecommendationEngine(this.finOpsEventBus);
    this.optimizationEngine = new OptimizationEngine(this.recommendationEngine);

    this.anomalyDetector = new AnomalyDetector(this.finOpsEventBus);
    this.notificationCenter = new NotificationCenter();
    this.costAlertManager = new CostAlertManager(this.notificationCenter, this.finOpsEventBus);

    this.reportGenerator = new ReportGenerator();
    this.dashboardManager = new DashboardManager();

    this.auditLogger = new AuditLogger();
    this.metricsCollector = new MetricsCollector();
    this.tracingManager = new TracingManager();
    this.healthMonitor = new HealthMonitor();
    this.finOpsEvents = FinOpsEvents;
  }

  collectCost(recordConfig) {
    this.tracingManager.trace('collectCost', { resourceId: recordConfig?.resourceId });
    this.metricsCollector.increment('costs_collected_total');
    return this.costCollector.collect(recordConfig);
  }

  exploreCosts(dimension) {
    this.tracingManager.trace('exploreCosts', { dimension });
    this.metricsCollector.increment('cost_explorations_total');
    return this.costExplorer.explore(dimension);
  }

  forecast(historicalData) {
    this.tracingManager.trace('forecast', {});
    this.metricsCollector.increment('forecasts_total');
    return this.forecastEngine.forecast(historicalData);
  }

  detectAnomaly(dailyCosts) {
    this.tracingManager.trace('detectAnomaly', {});
    this.metricsCollector.increment('anomaly_detections_total');
    return this.anomalyDetector.detect(dailyCosts);
  }

  collectMetrics() {
    return this.metricsCollector.getMetrics();
  }

  healthCheck() {
    return this.healthMonitor.checkHealth();
  }
}

/**
 * EnterpriseFinOpsPlatform alias class.
 */
export class EnterpriseFinOpsPlatform extends EnterpriseFinOpsFacade {}
