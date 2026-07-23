/**
 * @fileoverview Enterprise-grade Monitoring & Observability Engine module implementing
 * Domain-Driven Design (DDD), Repository pattern, Strategy pattern, Observer pattern, OpenTelemetry-ready
 * distributed tracing, Prometheus-compatible metrics, structured JSON logging, health checks, alerting,
 * SLO error budget tracking, telemetry collection, and event-driven telemetry dispatch.
 * @author Principal Observability Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Monitoring and Observability operations.
 */
export class MonitoringError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of MonitoringError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='MONITORING_ERROR'] - Error code.
   */
  constructor(message, code = 'MONITORING_ERROR') {
    super(message);
    this.name = 'MonitoringError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const MonitoringEvents = Object.freeze({
  METRIC_RECORDED: 'monitoring:metricRecorded',
  LOG_EMITTED: 'monitoring:logEmitted',
  SPAN_STARTED: 'monitoring:spanStarted',
  SPAN_FINISHED: 'monitoring:spanFinished',
  HEALTH_CHECKED: 'monitoring:healthChecked',
  ALERT_TRIGGERED: 'monitoring:alertTriggered',
  ALERT_RESOLVED: 'monitoring:alertResolved',
  SLO_CALCULATED: 'monitoring:sloCalculated',
  TELEMETRY_EXPORTED: 'monitoring:telemetryExported'
});

/**
 * Event Bus implementing the Observer pattern for monitoring telemetry.
 */
export class MonitoringEventBus {
  /**
   * Map storing event listeners indexed by topic.
   * @private
   * @type {Map<string, Set<Function>>}
   */
  #listeners = new Map();

  /**
   * Subscribes a listener to a monitoring event topic.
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
   * Emits a monitoring event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='MonitoringEngine'] - Event source.
   */
  emit(event, payload, source = 'MonitoringEngine') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[MonitoringEventBus] Error in listener for "${event}":`, e);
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
 * Metrics Manager recording Prometheus-compatible counters, gauges, and histograms.
 */
export class MetricsManager {
  /** @private @type {Map<string, Object>} */
  #metrics = new Map();
  /** @private @type {MonitoringEventBus} */
  #eventBus;

  /**
   * Creates an instance of MetricsManager.
   * 
   * @param {MonitoringEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Increments or records a metric value.
   * 
   * @param {string} name - Metric name.
   * @param {number} [value=1] - Metric value.
   * @param {Object} [labels={}] - Dimensional labels.
   * @param {string} [type='counter'] - Metric type ('counter' | 'gauge' | 'histogram').
   */
  record(name, value = 1, labels = {}, type = 'counter') {
    const key = `${name}:${JSON.stringify(labels)}`;
    let metric = this.#metrics.get(key);
    if (!metric) {
      metric = { name, value: 0, labels, type, count: 0, sum: 0 };
      this.#metrics.set(key, metric);
    }

    if (type === 'counter') {
      metric.value += value;
    } else if (type === 'gauge') {
      metric.value = value;
    } else if (type === 'histogram') {
      metric.count++;
      metric.sum += value;
      metric.value = value;
    }

    this.#eventBus.emit(MonitoringEvents.METRIC_RECORDED, metric, 'MetricsManager');
  }

  /**
   * Returns all recorded metrics.
   * 
   * @returns {Object[]} Array of metrics.
   */
  getMetrics() {
    return Array.from(this.#metrics.values());
  }

  /** Clears metrics. */
  clear() {
    this.#metrics.clear();
  }
}

/**
 * Structured Logger generating JSON log events.
 */
export class StructuredLogger {
  /** @private @type {MonitoringEventBus} */
  #eventBus;
  /** @private @type {string} */
  #serviceName;

  /**
   * Creates an instance of StructuredLogger.
   * 
   * @param {MonitoringEventBus} eventBus - Event bus instance.
   * @param {string} [serviceName='dashboard-service'] - Service identifier.
   */
  constructor(eventBus, serviceName = 'dashboard-service') {
    this.#eventBus = eventBus;
    this.#serviceName = serviceName;
  }

  /**
   * Emits a structured log message.
   * 
   * @param {string} level - Log level ('debug' | 'info' | 'warn' | 'error').
   * @param {string} message - Log message.
   * @param {Object} [meta={}] - Metadata payload.
   */
  log(level, message, meta = {}) {
    const record = {
      timestamp: new Date().toISOString(),
      service: this.#serviceName,
      level: level.toUpperCase(),
      message,
      ...meta
    };
    this.#eventBus.emit(MonitoringEvents.LOG_EMITTED, record, 'StructuredLogger');
  }

  /** @param {string} msg, @param {Object} [meta] */
  debug(msg, meta) { this.log('debug', msg, meta); }
  /** @param {string} msg, @param {Object} [meta] */
  info(msg, meta) { this.log('info', msg, meta); }
  /** @param {string} msg, @param {Object} [meta] */
  warn(msg, meta) { this.log('warn', msg, meta); }
  /** @param {string} msg, @param {Object} [meta] */
  error(msg, meta) { this.log('error', msg, meta); }
}

/**
 * Represents an individual distributed tracing span.
 */
export class SpanManager {
  /** @type {string} */
  traceId;
  /** @type {string} */
  spanId;
  /** @type {string|null} */
  parentSpanId;
  /** @type {string} */
  name;
  /** @type {number} */
  startTime;
  /** @type {number|null} */
  endTime;
  /** @type {Object} */
  attributes;
  /** @type {boolean} */
  finished;

  /**
   * Creates an instance of SpanManager.
   * 
   * @param {Object} config - Span configuration.
   */
  constructor(config = {}) {
    this.traceId = config.traceId || crypto.randomUUID();
    this.spanId = config.spanId || crypto.randomUUID();
    this.parentSpanId = config.parentSpanId || null;
    this.name = config.name || 'operation';
    this.startTime = performance.now();
    this.endTime = null;
    this.attributes = config.attributes || {};
    this.finished = false;
  }

  /** Finishes the span. */
  finish() {
    this.endTime = performance.now();
    this.finished = true;
  }

  /**
   * Serializes span to JSON.
   * 
   * @returns {Object} Plain object.
   */
  toJSON() {
    return {
      traceId: this.traceId,
      spanId: this.spanId,
      parentSpanId: this.parentSpanId,
      name: this.name,
      startTime: this.startTime,
      endTime: this.endTime,
      duration: this.endTime !== null ? this.endTime - this.startTime : null,
      attributes: this.attributes,
      finished: this.finished
    };
  }
}

/**
 * Trace Manager handling OpenTelemetry-ready distributed tracing.
 */
export class TraceManager {
  /** @private @type {Map<string, SpanManager>} */
  #activeSpans = new Map();
  /** @private @type {Object[]} */
  #completedSpans = [];
  /** @private @type {MonitoringEventBus} */
  #eventBus;

  /**
   * Creates an instance of TraceManager.
   * 
   * @param {MonitoringEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Creates a new span.
   * 
   * @param {string} name - Span name.
   * @param {string|null} [parentSpanId=null] - Parent span ID.
   * @param {Object} [attributes={}] - Attributes.
   * @returns {SpanManager} Created span instance.
   */
  createSpan(name, parentSpanId = null, attributes = {}) {
    const span = new SpanManager({ name, parentSpanId, attributes });
    this.#activeSpans.set(span.spanId, span);
    this.#eventBus.emit(MonitoringEvents.SPAN_STARTED, span.toJSON(), 'TraceManager');
    return span;
  }

  /**
   * Finishes a span by ID.
   * 
   * @param {string} spanId - Span ID.
   */
  finishSpan(spanId) {
    const span = this.#activeSpans.get(spanId);
    if (span) {
      span.finish();
      this.#activeSpans.delete(spanId);
      this.#completedSpans.push(span);
      if (this.#completedSpans.length > 1000) this.#completedSpans.shift();
      this.#eventBus.emit(MonitoringEvents.SPAN_FINISHED, span.toJSON(), 'TraceManager');
    }
  }

  /**
   * Returns completed spans.
   * 
   * @returns {Object[]} Completed spans.
   */
  getCompletedSpans() {
    return this.#completedSpans.map(s => s.toJSON());
  }
}

/**
 * Performance Monitor tracking resource metrics and execution times.
 */
export class PerformanceMonitor {
  /** @private @type {MetricsManager} */
  #metricsManager;

  /**
   * Creates an instance of PerformanceMonitor.
   * 
   * @param {MetricsManager} metricsManager - Metrics manager.
   */
  constructor(metricsManager) {
    this.#metricsManager = metricsManager;
  }

  /**
   * Monitors performance of an asynchronous operation function.
   * 
   * @param {string} name - Operation metric name.
   * @param {Function} fn - Async operation function.
   * @returns {Promise<*>} Result of operation.
   */
  async monitor(name, fn) {
    const start = performance.now();
    try {
      const result = await fn();
      const duration = performance.now() - start;
      this.#metricsManager.record(`perf_${name}_duration_ms`, duration, {}, 'histogram');
      this.#metricsManager.record(`perf_${name}_success_total`, 1, {}, 'counter');
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      this.#metricsManager.record(`perf_${name}_duration_ms`, duration, {}, 'histogram');
      this.#metricsManager.record(`perf_${name}_error_total`, 1, {}, 'counter');
      throw error;
    }
  }
}

/**
 * Health Check Manager registering and executing liveness/readiness probes.
 */
export class HealthCheckManager {
  /** @private @type {Map<string, Function>} */
  #checks = new Map();
  /** @private @type {MonitoringEventBus} */
  #eventBus;

  /**
   * Creates an instance of HealthCheckManager.
   * 
   * @param {MonitoringEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Registers a health check probe.
   * 
   * @param {string} name - Probe name.
   * @param {Function} checkFn - Async check function returning boolean or status object.
   */
  register(name, checkFn) {
    if (typeof checkFn === 'function') {
      this.#checks.set(name, checkFn);
    }
  }

  /**
   * Executes all health check probes.
   * 
   * @returns {Promise<Object>} Health status report.
   */
  async checkHealth() {
    const results = {};
    let overallHealthy = true;

    for (const [name, fn] of this.#checks.entries()) {
      try {
        const healthy = await fn();
        results[name] = { healthy: Boolean(healthy), timestamp: Date.now() };
        if (!healthy) overallHealthy = false;
      } catch (e) {
        results[name] = { healthy: false, error: e.message, timestamp: Date.now() };
        overallHealthy = false;
      }
    }

    const report = { status: overallHealthy ? 'UP' : 'DOWN', checks: results, timestamp: Date.now() };
    this.#eventBus.emit(MonitoringEvents.HEALTH_CHECKED, report, 'HealthCheckManager');
    return report;
  }
}

/**
 * Alert Manager evaluating rules and dispatching alerts.
 */
export class AlertManager {
  /** @private @type {Map<string, Object>} */
  #alerts = new Map();
  /** @private @type {MonitoringEventBus} */
  #eventBus;

  /**
   * Creates an instance of AlertManager.
   * 
   * @param {MonitoringEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Creates and triggers an alert.
   * 
   * @param {string} id - Alert ID.
   * @param {string} message - Alert message.
   * @param {string} [severity='WARNING'] - Severity level.
   * @returns {Object} Alert record.
   */
  createAlert(id, message, severity = 'WARNING') {
    const alert = { id, message, severity, status: 'FIRING', timestamp: Date.now() };
    this.#alerts.set(id, alert);
    this.#eventBus.emit(MonitoringEvents.ALERT_TRIGGERED, alert, 'AlertManager');
    return alert;
  }

  /**
   * Resolves an alert by ID.
   * 
   * @param {string} id - Alert ID.
   */
  resolveAlert(id) {
    const alert = this.#alerts.get(id);
    if (alert) {
      alert.status = 'RESOLVED';
      alert.resolvedAt = Date.now();
      this.#alerts.delete(id);
      this.#eventBus.emit(MonitoringEvents.ALERT_RESOLVED, alert, 'AlertManager');
    }
  }

  /**
   * Returns active alerts.
   * 
   * @returns {Object[]} Active alerts.
   */
  getActiveAlerts() {
    return Array.from(this.#alerts.values());
  }
}

/**
 * SLO Manager calculating Service Level Objectives and error budgets.
 */
export class SLOManager {
  /** @private @type {MonitoringEventBus} */
  #eventBus;

  /**
   * Creates an instance of SLOManager.
   * 
   * @param {MonitoringEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Calculates SLO error budget compliance.
   * 
   * @param {string} sloName - SLO identifier.
   * @param {number} totalRequests - Total request count.
   * @param {number} failedRequests - Failed request count.
   * @param {number} [targetPercentage=99.9] - Target SLO percentage.
   * @returns {Object} SLO report.
   */
  calculateSLO(sloName, totalRequests, failedRequests, targetPercentage = 99.9) {
    const successCount = Math.max(0, totalRequests - failedRequests);
    const actualPercentage = totalRequests > 0 ? (successCount / totalRequests) * 100 : 100;
    const compliant = actualPercentage >= targetPercentage;

    const report = {
      sloName,
      totalRequests,
      failedRequests,
      actualPercentage: Number(actualPercentage.toFixed(4)),
      targetPercentage,
      compliant,
      timestamp: Date.now()
    };

    this.#eventBus.emit(MonitoringEvents.SLO_CALCULATED, report, 'SLOManager');
    return report;
  }
}

/**
 * Exporter Manager formatting telemetry for OpenTelemetry, Prometheus, and Grafana.
 */
export class ExporterManager {
  /**
   * Exports metrics in Prometheus text exposition format.
   * 
   * @param {Object[]} metrics - Metrics array.
   * @returns {string} Prometheus formatted string.
   */
  exportPrometheus(metrics) {
    let output = '';
    for (const m of metrics) {
      const labelStr = Object.entries(m.labels).map(([k, v]) => `${k}="${v}"`).join(',');
      const fullLabels = labelStr ? `{${labelStr}}` : '';
      output += `# TYPE ${m.name} ${m.type}\n`;
      output += `${m.name}${fullLabels} ${m.value}\n`;
    }
    return output;
  }

  /**
   * Exports telemetry in OpenTelemetry JSON format.
   * 
   * @param {Object} telemetry - Telemetry bundle.
   * @returns {string} JSON export.
   */
  exportOpenTelemetry(telemetry) {
    return JSON.stringify({
      resourceMetrics: [],
      resourceSpans: telemetry.spans || [],
      resourceLogs: telemetry.logs || []
    }, null, 2);
  }
}

/**
 * Telemetry Collector aggregating metrics, logs, and traces.
 */
export class TelemetryCollector {
  /** @private @type {MetricsManager} */
  #metricsManager;
  /** @private @type {TraceManager} */
  #traceManager;

  /**
   * Creates an instance of TelemetryCollector.
   * 
   * @param {MetricsManager} metricsManager - Metrics manager.
   * @param {TraceManager} traceManager - Trace manager.
   */
  constructor(metricsManager, traceManager) {
    this.#metricsManager = metricsManager;
    this.#traceManager = traceManager;
  }

  /**
   * Collects current aggregated telemetry bundle.
   * 
   * @returns {Object} Telemetry bundle.
   */
  collect() {
    return {
      metrics: this.#metricsManager.getMetrics(),
      spans: this.#traceManager.getCompletedSpans(),
      timestamp: Date.now()
    };
  }
}

/**
 * Enterprise Monitoring Engine facade orchestrating all observability and monitoring subsystems.
 */
export class MonitoringEngine {
  /** @type {MonitoringEventBus} */
  monitoringEventBus;
  /** @type {MetricsManager} */
  metricsManager;
  /** @type {StructuredLogger} */
  structuredLogger;
  /** @type {TraceManager} */
  traceManager;
  /** @type {PerformanceMonitor} */
  performanceMonitor;
  /** @type {HealthCheckManager} */
  healthCheckManager;
  /** @type {AlertManager} */
  alertManager;
  /** @type {SLOManager} */
  sloManager;
  /** @type {ExporterManager} */
  exporterManager;
  /** @type {TelemetryCollector} */
  telemetryCollector;

  /**
   * Creates an instance of MonitoringEngine.
   * 
   * @param {Object} [config={}] - Configuration options.
   */
  constructor(config = {}) {
    this.monitoringEventBus = new MonitoringEventBus();
    this.metricsManager = new MetricsManager(this.monitoringEventBus);
    this.structuredLogger = new StructuredLogger(this.monitoringEventBus, config.serviceName);
    this.traceManager = new TraceManager(this.monitoringEventBus);
    this.performanceMonitor = new PerformanceMonitor(this.metricsManager);
    this.healthCheckManager = new HealthCheckManager(this.monitoringEventBus);
    this.alertManager = new AlertManager(this.monitoringEventBus);
    this.sloManager = new SLOManager(this.monitoringEventBus);
    this.exporterManager = new ExporterManager();
    this.telemetryCollector = new TelemetryCollector(this.metricsManager, this.traceManager);
  }

  /**
   * Collects telemetry data bundle.
   * 
   * @returns {Object} Collected telemetry.
   */
  collect() {
    return this.telemetryCollector.collect();
  }

  /**
   * Records a metric.
   * 
   * @param {string} name - Name.
   * @param {number} [value=1] - Value.
   * @param {Object} [labels={}] - Labels.
   * @param {string} [type='counter'] - Type.
   */
  record(name, value = 1, labels = {}, type = 'counter') {
    this.metricsManager.record(name, value, labels, type);
  }

  /**
   * Traces an asynchronous operation.
   * 
   * @param {string} name - Span name.
   * @param {Function} fn - Function.
   * @returns {Promise<*>} Result.
   */
  async trace(name, fn) {
    const span = this.createSpan(name);
    try {
      const res = await fn();
      this.finishSpan(span.spanId);
      return res;
    } catch (error) {
      this.finishSpan(span.spanId);
      throw error;
    }
  }

  /**
   * Creates a tracing span.
   * 
   * @param {string} name - Span name.
   * @param {string|null} [parentId=null] - Parent span ID.
   * @returns {SpanManager} Span instance.
   */
  createSpan(name, parentId = null) {
    return this.traceManager.createSpan(name, parentId);
  }

  /**
   * Finishes a tracing span.
   * 
   * @param {string} spanId - Span ID.
   */
  finishSpan(spanId) {
    this.traceManager.finishSpan(spanId);
  }

  /**
   * Monitors performance of an operation.
   * 
   * @param {string} name - Name.
   * @param {Function} fn - Function.
   * @returns {Promise<*>} Result.
   */
  async monitor(name, fn) {
    return await this.performanceMonitor.monitor(name, fn);
  }

  /**
   * Checks overall system health.
   * 
   * @returns {Promise<Object>} Health report.
   */
  async checkHealth() {
    return await this.healthCheckManager.checkHealth();
  }

  /**
   * Creates and triggers an alert.
   * 
   * @param {string} id - Alert ID.
   * @param {string} message - Message.
   * @param {string} [severity='WARNING'] - Severity.
   * @returns {Object} Alert record.
   */
  createAlert(id, message, severity = 'WARNING') {
    return this.alertManager.createAlert(id, message, severity);
  }

  /**
   * Resolves an alert.
   * 
   * @param {string} id - Alert ID.
   */
  resolveAlert(id) {
    this.alertManager.resolveAlert(id);
  }

  /**
   * Calculates SLO compliance.
   * 
   * @param {string} sloName - SLO name.
   * @param {number} total - Total requests.
   * @param {number} failed - Failed requests.
   * @param {number} [target=99.9] - Target percentage.
   * @returns {Object} SLO report.
   */
  calculateSLO(sloName, total, failed, target = 99.9) {
    return this.sloManager.calculateSLO(sloName, total, failed, target);
  }

  /**
   * Exports telemetry in requested format ('prometheus' | 'opentelemetry').
   * 
   * @param {string} [format='prometheus'] - Export format.
   * @returns {string} Formatted telemetry output.
   */
  export(format = 'prometheus') {
    const telemetry = this.collect();
    if (format === 'prometheus') {
      return this.exporterManager.exportPrometheus(telemetry.metrics);
    }
    return this.exporterManager.exportOpenTelemetry({ spans: telemetry.spans });
  }
}
