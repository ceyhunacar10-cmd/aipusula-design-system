/**
 * @fileoverview Enterprise-grade Analytics Engine module implementing Domain-Driven Design (DDD),
 * Strategy pattern, Repository pattern, Observer pattern, real-time event pipelines, user journey tracking,
 * conversion funnels, N-day retention analysis, cohort tracking, statistical anomaly detection,
 * trend estimation, KPI tracking, and automated executive report generation.
 * @author Principal Data & Analytics Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Analytics Engine operations.
 */
export class AnalyticsError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of AnalyticsError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='ANALYTICS_ERROR'] - Error code.
   */
  constructor(message, code = 'ANALYTICS_ERROR') {
    super(message);
    this.name = 'AnalyticsError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const AnalyticsEvents = Object.freeze({
  EVENT_COLLECTED: 'analytics:eventCollected',
  EVENT_PROCESSED: 'analytics:eventProcessed',
  SESSION_STARTED: 'analytics:sessionStarted',
  SESSION_ENDED: 'analytics:sessionEnded',
  FUNNEL_ANALYZED: 'analytics:funnelAnalyzed',
  RETENTION_CALCULATED: 'analytics:retentionCalculated',
  TREND_DETECTED: 'analytics:trendDetected',
  ANOMALY_DETECTED: 'analytics:anomalyDetected',
  KPI_UPDATED: 'analytics:kpiUpdated',
  REPORT_GENERATED: 'analytics:reportGenerated'
});

/**
 * Analytics Event Bus implementing the Observer pattern for event telemetry and analytical triggers.
 */
export class AnalyticsEventBus {
  /**
   * Map storing event listeners indexed by topic.
   * @private
   * @type {Map<string, Set<Function>>}
   */
  #listeners = new Map();

  /**
   * Subscribes a listener to an analytics event topic.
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
   * Emits an analytics event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='AnalyticsEngine'] - Event source.
   */
  emit(event, payload, source = 'AnalyticsEngine') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[AnalyticsEventBus] Error in listener for "${event}":`, e);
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
 * Event Collector capturing, normalizing, and stamping incoming telemetry events.
 */
export class EventCollector {
  /** @private @type {AnalyticsEventBus} */
  #eventBus;

  /**
   * Creates an instance of EventCollector.
   * 
   * @param {AnalyticsEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Collects and enriches a raw telemetry event.
   * 
   * @param {Object} rawEventData - Raw telemetry payload.
   * @returns {Object} Enriched analytics event.
   * @throws {AnalyticsError} If event structure is invalid.
   */
  collect(rawEventData) {
    if (!rawEventData || typeof rawEventData.name !== 'string') {
      throw new AnalyticsError('Event payload requires a valid non-empty string "name".', 'INVALID_EVENT_NAME');
    }

    const event = {
      id: rawEventData.id || `evt-${crypto.randomUUID()}`,
      name: rawEventData.name,
      userId: rawEventData.userId || 'anonymous',
      sessionId: rawEventData.sessionId || 'session-global',
      properties: rawEventData.properties || {},
      timestamp: rawEventData.timestamp || Date.now()
    };

    this.#eventBus.emit(AnalyticsEvents.EVENT_COLLECTED, event, 'EventCollector');
    return event;
  }
}

/**
 * Event Pipeline validating, transforming, and routing raw collected events.
 */
export class EventPipeline {
  /** @private @type {Array<Function>} */
  #middlewares = [];
  /** @private @type {AnalyticsEventBus} */
  #eventBus;

  /**
   * Creates an instance of EventPipeline.
   * 
   * @param {AnalyticsEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Adds a transformation or validation middleware function to the pipeline.
   * 
   * @param {Function} middlewareFn - Middleware function receiving event object.
   */
  use(middlewareFn) {
    if (typeof middlewareFn === 'function') {
      this.#middlewares.push(middlewareFn);
    }
  }

  /**
   * Processes an event through all registered pipeline stages.
   * 
   * @param {Object} event - Enriched telemetry event.
   * @returns {Object} Processed event payload.
   */
  process(event) {
    let processed = structuredClone(event);
    for (const middleware of this.#middlewares) {
      processed = middleware(processed);
      if (!processed) {
        throw new AnalyticsError(`Event "${event.id}" rejected by processing pipeline.`, 'PIPELINE_REJECTION');
      }
    }

    this.#eventBus.emit(AnalyticsEvents.EVENT_PROCESSED, processed, 'EventPipeline');
    return processed;
  }
}

/**
 * Session Analytics tracking session duration, active sessions, and bounce rate metrics.
 */
export class SessionAnalytics {
  /** @private @type {Map<string, Object>} */
  #sessions = new Map();
  /** @private @type {AnalyticsEventBus} */
  #eventBus;

  /**
   * Creates an instance of SessionAnalytics.
   * 
   * @param {AnalyticsEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Starts or updates a user session tracking record.
   * 
   * @param {string} userId - User ID.
   * @param {string} sessionId - Session ID.
   * @returns {Object} Session details.
   */
  startSession(userId, sessionId) {
    const session = {
      sessionId,
      userId,
      startTime: Date.now(),
      lastActivity: Date.now(),
      eventCount: 0
    };
    this.#sessions.set(sessionId, session);
    this.#eventBus.emit(AnalyticsEvents.SESSION_STARTED, session, 'SessionAnalytics');
    return session;
  }

  /**
   * Records user activity event in session.
   * 
   * @param {string} sessionId - Session ID.
   */
  recordActivity(sessionId) {
    const session = this.#sessions.get(sessionId);
    if (session) {
      session.lastActivity = Date.now();
      session.eventCount++;
    }
  }

  /**
   * Ends an active user session.
   * 
   * @param {string} sessionId - Session ID.
   * @returns {Object|null} Ended session details or null.
   */
  endSession(sessionId) {
    const session = this.#sessions.get(sessionId);
    if (session) {
      session.endTime = Date.now();
      session.durationMs = session.endTime - session.startTime;
      this.#sessions.delete(sessionId);
      this.#eventBus.emit(AnalyticsEvents.SESSION_ENDED, session, 'SessionAnalytics');
      return session;
    }
    return null;
  }

  /**
   * Returns total active sessions count.
   * 
   * @returns {number} Active sessions count.
   */
  getActiveSessionCount() {
    return this.#sessions.size;
  }
}

/**
 * Behavior Analyzer tracking user interaction paths, event frequency, and engagement metrics.
 */
export class BehaviorAnalyzer {
  /**
   * Analyzes user journey event sequence paths.
   * 
   * @param {Object[]} events - Array of events for a user.
   * @returns {Object} Path analysis summary.
   */
  analyzePath(events = []) {
    const sorted = [...events].sort((a, b) => a.timestamp - b.timestamp);
    const path = sorted.map(e => e.name);
    const transitions = {};

    for (let i = 0; i < path.length - 1; i++) {
      const from = path[i];
      const to = path[i + 1];
      const key = `${from} -> ${to}`;
      transitions[key] = (transitions[key] || 0) + 1;
    }

    return {
      totalEvents: sorted.length,
      sequence: path,
      commonTransitions: transitions
    };
  }
}

/**
 * Funnel Analyzer calculating step-by-step conversion and drop-off rates.
 */
export class FunnelAnalyzer {
  /** @private @type {AnalyticsEventBus} */
  #eventBus;

  /**
   * Creates an instance of FunnelAnalyzer.
   * 
   * @param {AnalyticsEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Analyzes step conversion across a defined event sequence.
   * 
   * @param {Object[]} events - Event log collection.
   * @param {string[]} steps - Ordered array of step event names (e.g., ['page_view', 'add_to_cart', 'checkout']).
   * @returns {Object} Conversion funnel metrics.
   */
  analyzeFunnel(events = [], steps = []) {
    if (!Array.isArray(steps) || steps.length === 0) {
      throw new AnalyticsError('Funnel analysis requires at least one step defined in "steps".', 'INVALID_FUNNEL_STEPS');
    }

    const stepCounts = new Map(steps.map(s => [s, 0]));
    const usersByStep = new Map(steps.map(s => [s, new Set()]));

    for (const evt of events) {
      if (stepCounts.has(evt.name)) {
        usersByStep.get(evt.name).add(evt.userId);
      }
    }

    const metrics = [];
    let previousCount = 0;

    steps.forEach((step, index) => {
      const userCount = usersByStep.get(step).size;
      const conversionRate = index === 0 ? 100 : (previousCount > 0 ? (userCount / previousCount) * 100 : 0);
      const dropOffRate = 100 - conversionRate;

      metrics.push({
        step,
        users: userCount,
        conversionRate: Number(conversionRate.toFixed(2)),
        dropOffRate: Number(dropOffRate.toFixed(2))
      });

      previousCount = userCount;
    });

    const funnelResult = { steps: metrics, totalFunnelConversion: steps.length > 0 ? Number(((metrics[metrics.length - 1].users / Math.max(1, metrics[0].users)) * 100).toFixed(2)) : 0 };
    this.#eventBus.emit(AnalyticsEvents.FUNNEL_ANALYZED, funnelResult, 'FunnelAnalyzer');
    return funnelResult;
  }
}

/**
 * Retention Analyzer computing N-day user retention matrices.
 */
export class RetentionAnalyzer {
  /** @private @type {AnalyticsEventBus} */
  #eventBus;

  /**
   * Creates an instance of RetentionAnalyzer.
   * 
   * @param {AnalyticsEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Calculates retention matrix for user event cohorts.
   * 
   * @param {Object[]} events - Event dataset.
   * @param {number} [retentionDays=7] - Days window to evaluate.
   * @returns {Object} Retention matrix data.
   */
  calculateRetention(events = [], retentionDays = 7) {
    const userFirstSeen = new Map();
    const userActiveDays = new Map();

    for (const evt of events) {
      const day = Math.floor(evt.timestamp / (24 * 60 * 60 * 1000));
      if (!userFirstSeen.has(evt.userId)) {
        userFirstSeen.set(evt.userId, day);
        userActiveDays.set(evt.userId, new Set([day]));
      } else {
        userActiveDays.get(evt.userId).add(day);
      }
    }

    const totalUsers = userFirstSeen.size;
    const retentionByDay = Array(retentionDays).fill(0);

    for (const [userId, firstDay] of userFirstSeen.entries()) {
      const activeDays = userActiveDays.get(userId);
      for (let d = 0; d < retentionDays; d++) {
        if (activeDays.has(firstDay + d)) {
          retentionByDay[d]++;
        }
      }
    }

    const retentionPercentages = retentionByDay.map(count => Number(((count / Math.max(1, totalUsers)) * 100).toFixed(2)));
    const result = { totalUsers, retentionDays, percentages: retentionPercentages };
    this.#eventBus.emit(AnalyticsEvents.RETENTION_CALCULATED, result, 'RetentionAnalyzer');
    return result;
  }
}

/**
 * Cohort Analyzer grouping users by sign-up or attribute windows.
 */
export class CohortAnalyzer {
  /**
   * Groups users into analytical cohorts based on attribute or timestamp.
   * 
   * @param {Object[]} users - Array of user objects.
   * @param {string} groupByProperty - Property name to group by (e.g., 'signupMonth', 'country').
   * @returns {Object} Grouped cohort map.
   */
  analyzeCohort(users = [], groupByProperty = 'cohort') {
    const cohorts = {};
    for (const user of users) {
      const key = user[groupByProperty] || 'Unassigned';
      if (!cohorts[key]) cohorts[key] = [];
      cohorts[key].push(user);
    }
    return cohorts;
  }
}

/**
 * Realtime Analytics tracking active users and sliding window event counts.
 */
export class RealtimeAnalytics {
  /** @private @type {Map<string, number>} */
  #activeUsers = new Map();

  /**
   * Tracks user active pulse.
   * 
   * @param {string} userId - User ID.
   */
  trackActiveUser(userId) {
    this.#activeUsers.set(userId, Date.now());
  }

  /**
   * Returns current active users count in sliding window duration.
   * 
   * @param {number} [windowMs=300000] - Window in ms (default 5 minutes).
   * @returns {number} Active user count.
   */
  getRealtimeActiveUsers(windowMs = 300000) {
    const now = Date.now();
    let count = 0;
    for (const [userId, lastSeen] of this.#activeUsers.entries()) {
      if (now - lastSeen <= windowMs) {
        count++;
      } else {
        this.#activeUsers.delete(userId);
      }
    }
    return count;
  }
}

/**
 * Trend Analyzer estimating linear trends and moving averages.
 */
export class TrendAnalyzer {
  /** @private @type {AnalyticsEventBus} */
  #eventBus;

  /**
   * Creates an instance of TrendAnalyzer.
   * 
   * @param {AnalyticsEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Detects numerical trend direction over a time series dataset.
   * 
   * @param {number[]} dataPoints - Numerical data points series.
   * @returns {Object} Trend direction ('UPWARD' | 'DOWNWARD' | 'STABLE') and slope.
   */
  detectTrend(dataPoints = []) {
    if (dataPoints.length < 2) {
      return { direction: 'STABLE', slope: 0 };
    }

    const n = dataPoints.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;

    for (let x = 0; x < n; x++) {
      const y = dataPoints[x];
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
    }

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    let direction = 'STABLE';
    if (slope > 0.05) direction = 'UPWARD';
    else if (slope < -0.05) direction = 'DOWNWARD';

    const result = { direction, slope: Number(slope.toFixed(4)) };
    this.#eventBus.emit(AnalyticsEvents.TREND_DETECTED, result, 'TrendAnalyzer');
    return result;
  }
}

/**
 * Anomaly Detector using Z-score statistical outlier detection algorithms.
 */
export class AnomalyDetector {
  /** @private @type {AnalyticsEventBus} */
  #eventBus;

  /**
   * Creates an instance of AnomalyDetector.
   * 
   * @param {AnalyticsEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Detects statistical anomalies in numerical series using Z-Score thresholding.
   * 
   * @param {number[]} dataPoints - Time series numbers.
   * @param {number} [thresholdZ=2.0] - Z-Score threshold.
   * @returns {Object[]} Array of detected anomalies { index, value, zScore }.
   */
  detectAnomaly(dataPoints = [], thresholdZ = 2.0) {
    if (dataPoints.length < 3) return [];

    const mean = dataPoints.reduce((a, b) => a + b, 0) / dataPoints.length;
    const variance = dataPoints.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / dataPoints.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev === 0) return [];

    const anomalies = [];
    dataPoints.forEach((val, idx) => {
      const zScore = Math.abs((val - mean) / stdDev);
      if (zScore >= thresholdZ) {
        const item = { index: idx, value: val, zScore: Number(zScore.toFixed(2)) };
        anomalies.push(item);
        this.#eventBus.emit(AnalyticsEvents.ANOMALY_DETECTED, item, 'AnomalyDetector');
      }
    });

    return anomalies;
  }
}

/**
 * KPI Engine tracking Business Intelligence targets and metrics status.
 */
export class KPIEngine {
  /** @private @type {Map<string, Object>} */
  #kpis = new Map();
  /** @private @type {AnalyticsEventBus} */
  #eventBus;

  /**
   * Creates an instance of KPIEngine.
   * 
   * @param {AnalyticsEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Calculates KPI progress against target.
   * 
   * @param {string} name - KPI metric name.
   * @param {number} current - Current value.
   * @param {number} target - Target goal value.
   * @returns {Object} KPI status record.
   */
  calculateKPI(name, current, target) {
    const progressPercentage = target > 0 ? (current / target) * 100 : 0;
    let status = 'ON_TRACK';
    if (progressPercentage < 50) status = 'BEHIND';
    else if (progressPercentage < 85) status = 'AT_RISK';

    const kpiRecord = {
      name,
      current,
      target,
      progressPercentage: Number(progressPercentage.toFixed(2)),
      status,
      timestamp: Date.now()
    };

    this.#kpis.set(name, kpiRecord);
    this.#eventBus.emit(AnalyticsEvents.KPI_UPDATED, kpiRecord, 'KPIEngine');
    return kpiRecord;
  }
}

/**
 * Report Generator creating executive business intelligence summaries.
 */
export class ReportGenerator {
  /** @private @type {AnalyticsEventBus} */
  #eventBus;

  /**
   * Creates an instance of ReportGenerator.
   * 
   * @param {AnalyticsEventBus} eventBus - Event bus instance.
   */
  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  /**
   * Generates a structured executive analytics report.
   * 
   * @param {string} title - Report title.
   * @param {Object} metrics - Key analytics metrics payload.
   * @returns {Object} Structured report.
   */
  generateReport(title, metrics) {
    const report = {
      id: `rep-${crypto.randomUUID()}`,
      title,
      generatedAt: new Date().toISOString(),
      metrics: structuredClone(metrics)
    };

    this.#eventBus.emit(AnalyticsEvents.REPORT_GENERATED, report, 'ReportGenerator');
    return report;
  }
}

/**
 * Dashboard Aggregator compiling multiple analytical views into unified dashboard payloads.
 */
export class DashboardAggregator {
  /**
   * Aggregates multiple analytical outputs into a single dashboard payload.
   * 
   * @param {Object} views - Named analytical metric components.
   * @returns {Object} Combined dashboard state object.
   */
  aggregate(views = {}) {
    return {
      dashboardId: `dash-${crypto.randomUUID()}`,
      timestamp: Date.now(),
      views: structuredClone(views)
    };
  }
}

/**
 * Enterprise Analytics Engine facade orchestrating real-time collection, pipelines, session tracking,
 * behavior analysis, funnels, retention, trends, anomaly detection, KPIs, and reports.
 */
export class AnalyticsEngine {
  /** @type {AnalyticsEventBus} */
  analyticsEventBus;
  /** @type {EventCollector} */
  eventCollector;
  /** @type {EventPipeline} */
  eventPipeline;
  /** @type {SessionAnalytics} */
  sessionAnalytics;
  /** @type {BehaviorAnalyzer} */
  behaviorAnalyzer;
  /** @type {FunnelAnalyzer} */
  funnelAnalyzer;
  /** @type {RetentionAnalyzer} */
  retentionAnalyzer;
  /** @type {CohortAnalyzer} */
  cohortAnalyzer;
  /** @type {RealtimeAnalytics} */
  realtimeAnalytics;
  /** @type {TrendAnalyzer} */
  trendAnalyzer;
  /** @type {AnomalyDetector} */
  anomalyDetector;
  /** @type {KPIEngine} */
  kpiEngine;
  /** @type {ReportGenerator} */
  reportGenerator;
  /** @type {DashboardAggregator} */
  dashboardAggregator;

  /**
   * Creates an instance of AnalyticsEngine.
   */
  constructor() {
    this.analyticsEventBus = new AnalyticsEventBus();
    this.eventCollector = new EventCollector(this.analyticsEventBus);
    this.eventPipeline = new EventPipeline(this.analyticsEventBus);
    this.sessionAnalytics = new SessionAnalytics(this.analyticsEventBus);
    this.behaviorAnalyzer = new BehaviorAnalyzer();
    this.funnelAnalyzer = new FunnelAnalyzer(this.analyticsEventBus);
    this.retentionAnalyzer = new RetentionAnalyzer(this.analyticsEventBus);
    this.cohortAnalyzer = new CohortAnalyzer();
    this.realtimeAnalytics = new RealtimeAnalytics();
    this.trendAnalyzer = new TrendAnalyzer(this.analyticsEventBus);
    this.anomalyDetector = new AnomalyDetector(this.analyticsEventBus);
    this.kpiEngine = new KPIEngine(this.analyticsEventBus);
    this.reportGenerator = new ReportGenerator(this.analyticsEventBus);
    this.dashboardAggregator = new DashboardAggregator();
  }

  /**
   * Collects raw telemetry event.
   * 
   * @param {Object} rawData - Raw telemetry data.
   * @returns {Object} Collected event.
   */
  collect(rawData) {
    const collected = this.eventCollector.collect(rawData);
    this.realtimeAnalytics.trackActiveUser(collected.userId);
    this.sessionAnalytics.recordActivity(collected.sessionId);
    return collected;
  }

  /**
   * Processes event through analytics pipeline.
   * 
   * @param {Object} event - Enriched event object.
   * @returns {Object} Processed event.
   */
  process(event) {
    return this.eventPipeline.process(event);
  }

  /**
   * Analyzes conversion funnel or behavior path.
   * 
   * @param {Object[]} events - Event collection.
   * @param {string[]} steps - Funnel step names.
   * @returns {Object} Funnel analysis results.
   */
  analyze(events, steps) {
    return this.funnelAnalyzer.analyzeFunnel(events, steps);
  }

  /**
   * Calculates retention metrics or KPI.
   * 
   * @param {Object[]} events - Event collection.
   * @param {number} days - Retention window days.
   * @returns {Object} Retention report.
   */
  calculate(events, days) {
    return this.retentionAnalyzer.calculateRetention(events, days);
  }

  /**
   * Aggregates analytics views for dashboard display.
   * 
   * @param {Object} views - Analytics views object.
   * @returns {Object} Aggregated dashboard payload.
   */
  aggregate(views) {
    return this.dashboardAggregator.aggregate(views);
  }

  /**
   * Generates a structured analytics report.
   * 
   * @param {string} title - Report title.
   * @param {Object} metrics - Report metrics payload.
   * @returns {Object} Formatted report.
   */
  generateReport(title, metrics) {
    return this.reportGenerator.generateReport(title, metrics);
  }

  /**
   * Detects numerical trend from time series points.
   * 
   * @param {number[]} points - Data points series.
   * @returns {Object} Trend result.
   */
  detectTrend(points) {
    return this.trendAnalyzer.detectTrend(points);
  }

  /**
   * Detects statistical anomalies in numerical series.
   * 
   * @param {number[]} points - Time series values.
   * @param {number} [threshold=2.0] - Z-Score threshold.
   * @returns {Object[]} Detected anomaly points.
   */
  detectAnomaly(points, threshold) {
    return this.anomalyDetector.detectAnomaly(points, threshold);
  }
}
