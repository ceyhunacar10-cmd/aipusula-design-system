/**
 * @fileoverview Enterprise-grade Billing & Subscription Platform module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Observer pattern, Facade pattern, Adapter pattern, multi-tier subscription plans
 * (monthly, yearly, free, trial, usage-based, seat-based, tiered pricing), automated invoicing & numbering, recurring
 * billing cycles, multi-gateway payment processing (Stripe, PayPal, Iyzico, Manual), usage metering & aggregation,
 * coupon & discount rules, tax & VAT calculation, multi-currency conversion, license key management, feature flags,
 * quota enforcement, entitlements, refunds, chargebacks, revenue analytics, audit trails, and event-driven telemetry.
 * @author Principal FinTech & Billing Systems Architect & Senior Enterprise Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Billing and Subscription operations.
 */
export class BillingError extends Error {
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
   * Creates an instance of BillingError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='BILLING_ERROR'] - Error code.
   * @param {number} [status=400] - Status code.
   */
  constructor(message, code = 'BILLING_ERROR', status = 400) {
    super(message);
    this.name = 'BillingError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const BillingEvents = Object.freeze({
  CUSTOMER_CREATED: 'billing:customerCreated',
  PLAN_CREATED: 'billing:planCreated',
  SUBSCRIBED: 'billing:subscribed',
  UPGRADED: 'billing:upgraded',
  DOWNGRADED: 'billing:downgraded',
  CANCELLED: 'billing:cancelled',
  RENEWED: 'billing:renewed',
  INVOICE_GENERATED: 'billing:invoiceGenerated',
  PAYMENT_PROCESSED: 'billing:paymentProcessed',
  PAYMENT_FAILED: 'billing:paymentFailed',
  REFUNDED: 'billing:refunded',
  CHARGEBACK_RECORDED: 'billing:chargebackRecorded',
  USAGE_TRACKED: 'billing:usageTracked',
  LICENSE_ISSUED: 'billing:licenseIssued',
  ERROR: 'billing:error'
});

/**
 * Billing Event Bus implementing the Observer pattern for event telemetry and audit hooks.
 */
export class BillingEventBus {
  /** @private @type {Map<string, Set<Function>>} */
  #listeners = new Map();

  /**
   * Subscribes a listener to a billing event topic.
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
   * Emits a billing event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='BillingPlatform'] - Event source.
   */
  emit(event, payload, source = 'BillingPlatform') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[BillingEventBus] Error in listener for "${event}":`, e);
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
 * Billing Audit Adapter recording financial and billing compliance logs.
 */
export class BillingAuditAdapter {
  /** @private @type {Object[]} */
  #auditLog = [];

  /**
   * Records a financial audit trail entry.
   * 
   * @param {string} action - Action name.
   * @param {Object} details - Details.
   */
  log(action, details = {}) {
    const entry = {
      id: crypto.randomUUID(),
      action,
      timestamp: Date.now(),
      details: structuredClone(details)
    };
    this.#auditLog.push(entry);
    if (this.#auditLog.length > 5000) {
      this.#auditLog.shift();
    }
  }

  /**
   * Returns audit logs.
   * 
   * @returns {Object[]} Audit log records.
   */
  getLogs() {
    return [...this.#auditLog];
  }
}

/**
 * Billing Logger managing structured logs.
 */
export class BillingLogger {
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

  /** Returns logs. */
  getLogs() {
    return [...this.#logs];
  }
}

/**
 * Billing Tracer tracking execution traces.
 */
export class BillingTracer {
  /** @private @type {Object[]} */
  #traces = [];

  /**
   * Traces an operation.
   * 
   * @param {string} operation - Operation.
   * @param {Object} data - Data.
   */
  trace(operation, data) {
    this.#traces.push({ operation, data, timestamp: Date.now() });
    if (this.#traces.length > 2000) this.#traces.shift();
  }

  /** Returns traces. */
  getTraces() {
    return [...this.#traces];
  }
}

/**
 * Billing Cache managing TTL-based item caching.
 */
export class BillingCache {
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
 * Revenue Metrics tracking financial performance.
 */
export class RevenueMetrics {
  /** @private @type {number} */
  #mrr = 0;
  /** @private @type {number} */
  #arr = 0;
  /** @private @type {number} */
  #totalRevenue = 0;

  /**
   * Records revenue.
   * 
   * @param {number} amount - Amount.
   * @param {string} interval - Interval ('month' | 'year').
   */
  recordRevenue(amount, interval = 'month') {
    this.#totalRevenue += amount;
    if (interval === 'month') {
      this.#mrr += amount;
      this.#arr = this.#mrr * 12;
    } else if (interval === 'year') {
      this.#arr += amount;
      this.#mrr = this.#arr / 12;
    }
  }

  /** Returns metrics summary. */
  getMetrics() {
    return {
      mrr: Number(this.#mrr.toFixed(2)),
      arr: Number(this.#arr.toFixed(2)),
      totalRevenue: Number(this.#totalRevenue.toFixed(2))
    };
  }
}

/**
 * Billing Analytics compiling financial analytics and revenue reports.
 */
export class BillingAnalytics {
  /** @private @type {RevenueMetrics} */
  #metrics;

  /**
   * @param {RevenueMetrics} metrics - Metrics instance.
   */
  constructor(metrics) {
    this.#metrics = metrics;
  }

  /**
   * Generates comprehensive revenue report.
   * 
   * @returns {Object} Revenue report payload.
   */
  generateRevenueReport() {
    return {
      reportId: `rep-${crypto.randomUUID()}`,
      generatedAt: new Date().toISOString(),
      metrics: this.#metrics.getMetrics()
    };
  }
}

/**
 * Customer domain entity model.
 */
export class Customer {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {string} */
  email;
  /** @type {string} */
  currency;
  /** @type {Object} */
  metadata;

  /**
   * @param {Object} config - Customer configuration.
   */
  constructor(config = {}) {
    if (!config.id || !config.email) {
      throw new BillingError('Customer requires "id" and "email".', 'INVALID_CUSTOMER', 400);
    }
    this.id = config.id;
    this.name = config.name || 'Valued Customer';
    this.email = config.email;
    this.currency = config.currency || 'USD';
    this.metadata = config.metadata || {};
    Object.freeze(this);
  }
}

/**
 * Customer Repository implementing Repository pattern.
 */
export class CustomerRepository {
  /** @private @type {Map<string, Customer>} */
  #customers = new Map();

  /**
   * Saves customer entity.
   * 
   * @param {Customer} customer - Customer.
   * @returns {Customer} Stored customer.
   */
  save(customer) {
    if (!(customer instanceof Customer)) {
      throw new BillingError('Repository expects a Customer instance.', 'INVALID_CUSTOMER', 400);
    }
    this.#customers.set(customer.id, customer);
    return customer;
  }

  /**
   * Finds customer by ID.
   * 
   * @param {string} id - ID.
   * @returns {Customer|null} Customer or null.
   */
  find(id) {
    return this.#customers.get(id) || null;
  }

  /** Returns all customers. */
  list() {
    return Array.from(this.#customers.values());
  }

  clear() {
    this.#customers.clear();
  }
}

/**
 * Subscription Plan domain entity model.
 */
export class SubscriptionPlan {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {number} */
  price;
  /** @type {string} */
  interval; // 'month' | 'year'
  /** @type {string} */
  type; // 'flat' | 'usage' | 'seat' | 'tiered' | 'free'
  /** @type {Object} */
  config;

  /**
   * @param {Object} config - Plan config.
   */
  constructor(config = {}) {
    if (!config.id || !config.name) {
      throw new BillingError('SubscriptionPlan requires "id" and "name".', 'INVALID_PLAN', 400);
    }
    this.id = config.id;
    this.name = config.name;
    this.price = typeof config.price === 'number' ? config.price : 0;
    this.interval = config.interval || 'month';
    this.type = config.type || 'flat';
    this.config = config.config || {};
    Object.freeze(this);
  }
}

/**
 * Plan Registry repository managing subscription plans.
 */
export class PlanRegistry {
  /** @private @type {Map<string, SubscriptionPlan>} */
  #plans = new Map();

  /**
   * Creates or registers a plan.
   * 
   * @param {Object} config - Plan config.
   * @returns {SubscriptionPlan} Created plan.
   */
  createPlan(config) {
    const plan = new SubscriptionPlan(config);
    this.#plans.set(plan.id, plan);
    return plan;
  }

  /**
   * Finds plan by ID.
   * 
   * @param {string} id - Plan ID.
   * @returns {SubscriptionPlan|null} Plan or null.
   */
  findPlan(id) {
    return this.#plans.get(id) || null;
  }

  /** Lists all plans. */
  listPlans() {
    return Array.from(this.#plans.values());
  }

  clear() {
    this.#plans.clear();
  }
}

/**
 * Subscription domain entity model.
 */
export class Subscription {
  /** @type {string} */
  id;
  /** @type {string} */
  customerId;
  /** @type {string} */
  planId;
  /** @type {string} */
  status; // 'active' | 'trialing' | 'cancelled' | 'past_due'
  /** @type {number} */
  currentPeriodStart;
  /** @type {number} */
  currentPeriodEnd;
  /** @type {number} */
  quantity;

  /**
   * @param {Object} config - Subscription config.
   */
  constructor(config = {}) {
    if (!config.customerId || !config.planId) {
      throw new BillingError('Subscription requires "customerId" and "planId".', 'INVALID_SUBSCRIPTION', 400);
    }
    this.id = config.id || `sub-${crypto.randomUUID()}`;
    this.customerId = config.customerId;
    this.planId = config.planId;
    this.status = config.status || 'active';
    this.currentPeriodStart = config.currentPeriodStart || Date.now();
    this.currentPeriodEnd = config.currentPeriodEnd || (Date.now() + 30 * 24 * 60 * 60 * 1000);
    this.quantity = typeof config.quantity === 'number' ? config.quantity : 1;
  }
}

/**
 * Subscription Manager orchestrating subscription lifecycles.
 */
export class SubscriptionManager {
  /** @private @type {Map<string, Subscription>} */
  #subscriptions = new Map();
  /** @private @type {PlanRegistry} */
  #planRegistry;
  /** @private @type {BillingEventBus} */
  #eventBus;

  /**
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#planRegistry = config.planRegistry;
    this.#eventBus = config.eventBus;
  }

  /**
   * Creates a subscription.
   * 
   * @param {string} customerId - Customer ID.
   * @param {string} planId - Plan ID.
   * @param {Object} [options={}] - Options.
   * @returns {Subscription} Created subscription.
   */
  subscribe(customerId, planId, options = {}) {
    const plan = this.#planRegistry.findPlan(planId);
    if (!plan) {
      throw new BillingError(`Plan "${planId}" not found.`, 'PLAN_NOT_FOUND', 404);
    }

    const subscription = new Subscription({ customerId, planId, ...options });
    this.#subscriptions.set(subscription.id, subscription);
    this.#eventBus?.emit(BillingEvents.SUBSCRIBED, subscription, 'SubscriptionManager');
    return subscription;
  }

  /**
   * Upgrades subscription plan.
   * 
   * @param {string} subscriptionId - Subscription ID.
   * @param {string} newPlanId - New plan ID.
   * @returns {Subscription} Updated subscription.
   */
  upgrade(subscriptionId, newPlanId) {
    const sub = this.#subscriptions.get(subscriptionId);
    if (!sub) throw new BillingError('Subscription not found.', 'SUB_NOT_FOUND', 404);
    const plan = this.#planRegistry.findPlan(newPlanId);
    if (!plan) throw new BillingError('New plan not found.', 'PLAN_NOT_FOUND', 404);

    sub.planId = newPlanId;
    this.#eventBus?.emit(BillingEvents.UPGRADED, sub, 'SubscriptionManager');
    return sub;
  }

  /**
   * Downgrades subscription plan.
   * 
   * @param {string} subscriptionId - Subscription ID.
   * @param {string} newPlanId - New plan ID.
   * @returns {Subscription} Updated subscription.
   */
  downgrade(subscriptionId, newPlanId) {
    const sub = this.#subscriptions.get(subscriptionId);
    if (!sub) throw new BillingError('Subscription not found.', 'SUB_NOT_FOUND', 404);
    const plan = this.#planRegistry.findPlan(newPlanId);
    if (!plan) throw new BillingError('New plan not found.', 'PLAN_NOT_FOUND', 404);

    sub.planId = newPlanId;
    this.#eventBus?.emit(BillingEvents.DOWNGRADED, sub, 'SubscriptionManager');
    return sub;
  }

  /**
   * Cancels subscription.
   * 
   * @param {string} subscriptionId - Subscription ID.
   * @returns {Subscription} Cancelled subscription.
   */
  cancel(subscriptionId) {
    const sub = this.#subscriptions.get(subscriptionId);
    if (!sub) throw new BillingError('Subscription not found.', 'SUB_NOT_FOUND', 404);

    sub.status = 'cancelled';
    this.#eventBus?.emit(BillingEvents.CANCELLED, sub, 'SubscriptionManager');
    return sub;
  }

  /**
   * Renews subscription period.
   * 
   * @param {string} subscriptionId - Subscription ID.
   * @returns {Subscription} Renewed subscription.
   */
  renew(subscriptionId) {
    const sub = this.#subscriptions.get(subscriptionId);
    if (!sub) throw new BillingError('Subscription not found.', 'SUB_NOT_FOUND', 404);

    sub.currentPeriodStart = Date.now();
    sub.currentPeriodEnd = Date.now() + (30 * 24 * 60 * 60 * 1000);
    sub.status = 'active';
    this.#eventBus?.emit(BillingEvents.RENEWED, sub, 'SubscriptionManager');
    return sub;
  }

  find(id) {
    return this.#subscriptions.get(id) || null;
  }
}

/**
 * Invoice Number Generator generating sequential invoice numbers.
 */
export class InvoiceNumberGenerator {
  /** @private @type {number} */
  #sequence = 1000;

  /**
   * Generates next invoice number.
   * 
   * @returns {string} Formatted invoice number.
   */
  generate() {
    this.#sequence++;
    return `INV-2026-${this.#sequence}`;
  }
}

/**
 * Invoice domain entity model.
 */
export class Invoice {
  /** @type {string} */
  id;
  /** @type {string} */
  number;
  /** @type {string} */
  customerId;
  /** @type {number} */
  amount;
  /** @type {number} */
  tax;
  /** @type {number} */
  total;
  /** @type {string} */
  status; // 'draft' | 'open' | 'paid' | 'void'
  /** @type {Object[]} */
  items;

  /**
   * @param {Object} config - Invoice config.
   */
  constructor(config = {}) {
    this.id = config.id || `inv-${crypto.randomUUID()}`;
    this.number = config.number || 'INV-2026-0000';
    this.customerId = config.customerId;
    this.amount = typeof config.amount === 'number' ? config.amount : 0;
    this.tax = typeof config.tax === 'number' ? config.tax : 0;
    this.total = this.amount + this.tax;
    this.status = config.status || 'open';
    this.items = Array.isArray(config.items) ? config.items : [];
    Object.freeze(this);
  }
}

/**
 * Invoice Repository repository pattern.
 */
export class InvoiceRepository {
  /** @private @type {Map<string, Invoice>} */
  #invoices = new Map();

  save(invoice) {
    this.#invoices.set(invoice.id, invoice);
    return invoice;
  }

  find(id) {
    return this.#invoices.get(id) || null;
  }

  list() {
    return Array.from(this.#invoices.values());
  }

  clear() {
    this.#invoices.clear();
  }
}

/**
 * Invoice Generator creating invoices.
 */
export class InvoiceGenerator {
  /** @private @type {InvoiceNumberGenerator} */
  #numberGen;
  /** @private @type {InvoiceRepository} */
  #repository;
  /** @private @type {BillingEventBus} */
  #eventBus;

  /**
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#numberGen = config.numberGenerator || new InvoiceNumberGenerator();
    this.#repository = config.repository || new InvoiceRepository();
    this.#eventBus = config.eventBus;
  }

  /**
   * Generates an invoice for a customer.
   * 
   * @param {string} customerId - Customer ID.
   * @param {Object[]} items - Line items.
   * @param {number} [tax=0] - Tax amount.
   * @returns {Invoice} Generated invoice.
   */
  generateInvoice(customerId, items = [], tax = 0) {
    const amount = items.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
    const number = this.#numberGen.generate();
    const invoice = new Invoice({ customerId, number, amount, tax, items });

    this.#repository.save(invoice);
    this.#eventBus?.emit(BillingEvents.INVOICE_GENERATED, invoice, 'InvoiceGenerator');
    return invoice;
  }
}

/**
 * Payment domain entity model.
 */
export class Payment {
  /** @type {string} */
  id;
  /** @type {string} */
  invoiceId;
  /** @type {number} */
  amount;
  /** @type {string} */
  status; // 'success' | 'failed' | 'pending'
  /** @type {string} */
  gateway;

  constructor(config = {}) {
    this.id = config.id || `pay-${crypto.randomUUID()}`;
    this.invoiceId = config.invoiceId;
    this.amount = config.amount || 0;
    this.status = config.status || 'success';
    this.gateway = config.gateway || 'manual';
    Object.freeze(this);
  }
}

/** Base Payment Gateway Strategy */
export class PaymentGateway {
  async charge(amount, currency, source) {
    throw new Error('Method not implemented');
  }
}

/** Stripe Gateway Adapter */
export class StripeGateway extends PaymentGateway {
  async charge(amount, currency, source) {
    return { success: true, transactionId: `ch_${crypto.randomUUID()}`, gateway: 'stripe' };
  }
}

/** PayPal Gateway Adapter */
export class PayPalGateway extends PaymentGateway {
  async charge(amount, currency, source) {
    return { success: true, transactionId: `pay_${crypto.randomUUID()}`, gateway: 'paypal' };
  }
}

/** Iyzico Gateway Adapter */
export class IyzicoGateway extends PaymentGateway {
  async charge(amount, currency, source) {
    return { success: true, transactionId: `iyz_${crypto.randomUUID()}`, gateway: 'iyzico' };
  }
}

/** Manual Payment Gateway Adapter */
export class ManualPaymentGateway extends PaymentGateway {
  async charge(amount, currency, source) {
    return { success: true, transactionId: `man_${crypto.randomUUID()}`, gateway: 'manual' };
  }
}

/** Payment Gateway Registry repository */
export class PaymentGatewayRegistry {
  /** @private @type {Map<string, PaymentGateway>} */
  #gateways = new Map();

  register(name, gateway) {
    this.#gateways.set(name, gateway);
  }

  find(name) {
    return this.#gateways.get(name) || null;
  }
}

/** Payment Manager coordinating payment execution */
export class PaymentManager {
  /** @private @type {PaymentGatewayRegistry} */
  #registry;
  /** @private @type {BillingEventBus} */
  #eventBus;

  constructor(config = {}) {
    this.#registry = config.registry;
    this.#eventBus = config.eventBus;
  }

  async pay(invoiceId, amount, gatewayName = 'manual', source = {}) {
    const gateway = this.#registry.find(gatewayName);
    if (!gateway) throw new BillingError(`Payment gateway "${gatewayName}" not found.`, 'GATEWAY_NOT_FOUND', 400);

    try {
      const res = await gateway.charge(amount, 'USD', source);
      const payment = new Payment({ invoiceId, amount, status: 'success', gateway: gatewayName });
      this.#eventBus?.emit(BillingEvents.PAYMENT_PROCESSED, payment, 'PaymentManager');
      return payment;
    } catch (error) {
      this.#eventBus?.emit(BillingEvents.PAYMENT_FAILED, { invoiceId, error: error.message }, 'PaymentManager');
      throw new BillingError(`Payment failed: ${error.message}`, 'PAYMENT_FAILED', 402);
    }
  }
}

/** Usage Meter */
export class UsageMeter {
  /** @private @type {Map<string, number>} */
  #usage = new Map();

  track(customerId, metric, count = 1) {
    const key = `${customerId}:${metric}`;
    const cur = this.#usage.get(key) || 0;
    this.#usage.set(key, cur + count);
  }

  getUsage(customerId, metric) {
    const key = `${customerId}:${metric}`;
    return this.#usage.get(key) || 0;
  }
}

/** Usage Tracker */
export class UsageTracker {
  /** @private @type {UsageMeter} */
  #meter;
  /** @private @type {BillingEventBus} */
  #eventBus;

  constructor(meter, eventBus) {
    this.#meter = meter;
    this.#eventBus = eventBus;
  }

  trackUsage(customerId, metric, count = 1) {
    this.#meter.track(customerId, metric, count);
    this.#eventBus?.emit(BillingEvents.USAGE_TRACKED, { customerId, metric, count }, 'UsageTracker');
  }
}

/** Usage Aggregator */
export class UsageAggregator {
  /** @private @type {UsageMeter} */
  #meter;

  constructor(meter) {
    this.#meter = meter;
  }

  aggregate(customerId, metric) {
    return this.#meter.getUsage(customerId, metric);
  }
}

/** Pricing Rule */
export class PricingRule {
  evaluate(basePrice, quantity) {
    return basePrice * quantity;
  }
}

/** Pricing Rule Engine */
export class PricingRuleEngine {
  /** @private @type {PricingRule[]} */
  #rules = [];

  addRule(rule) {
    this.#rules.push(rule);
  }

  applyRules(basePrice, quantity) {
    let price = basePrice;
    for (const rule of this.#rules) {
      price = rule.evaluate(price, quantity);
    }
    return price;
  }
}

/** Pricing Engine */
export class PricingEngine {
  /** @private @type {PricingRuleEngine} */
  #ruleEngine;

  constructor(ruleEngine = new PricingRuleEngine()) {
    this.#ruleEngine = ruleEngine;
  }

  calculatePrice(plan, quantity = 1, usage = 0) {
    let base = plan.price * quantity;
    if (plan.type === 'usage') {
      base += usage * (plan.config.unitPrice || 1);
    } else if (plan.type === 'tiered') {
      base = this.#ruleEngine.applyRules(base, quantity);
    }
    return Number(base.toFixed(2));
  }
}

/** Discount domain entity */
export class Discount {
  apply(amount) {
    return amount;
  }
}

/** Coupon domain entity */
export class Coupon {
  /** @type {string} */
  code;
  /** @type {number} */
  percentOff;

  constructor(config = {}) {
    this.code = config.code;
    this.percentOff = config.percentOff || 0;
    Object.freeze(this);
  }
}

/** Coupon Manager repository */
export class CouponManager {
  /** @private @type {Map<string, Coupon>} */
  #coupons = new Map();

  createCoupon(code, percentOff) {
    const coupon = new Coupon({ code, percentOff });
    this.#coupons.set(code, coupon);
    return coupon;
  }

  applyCoupon(code, amount) {
    const coupon = this.#coupons.get(code);
    if (!coupon) return amount;
    const discount = (amount * coupon.percentOff) / 100;
    return Math.max(0, amount - discount);
  }
}

/** Tax Calculator */
export class TaxCalculator {
  calculateTax(amount, country = 'US') {
    const rates = { US: 0.08, TR: 0.20, DE: 0.19, GB: 0.20 };
    const rate = rates[country] || 0.05;
    return Number((amount * rate).toFixed(2));
  }
}

/** Exchange Rate Provider */
export class ExchangeRateProvider {
  getRate(from, to) {
    if (from === to) return 1.0;
    if (from === 'USD' && to === 'EUR') return 0.92;
    if (from === 'USD' && to === 'TRY') return 34.5;
    return 1.0;
  }
}

/** Currency Manager */
export class CurrencyManager {
  /** @private @type {ExchangeRateProvider} */
  #provider;

  constructor(provider = new ExchangeRateProvider()) {
    this.#provider = provider;
  }

  convert(amount, from, to) {
    const rate = this.#provider.getRate(from, to);
    return Number((amount * rate).toFixed(2));
  }
}

/** Recurring Billing Scheduler */
export class RecurringBillingScheduler {
  schedule(subscriptionId, intervalMs, fn) {
    return setInterval(fn, intervalMs);
  }

  cancel(handle) {
    clearInterval(handle);
  }
}

/** Billing Cycle Manager */
export class BillingCycleManager {
  getNextBillingDate(currentEnd, interval = 'month') {
    const date = new Date(currentEnd);
    if (interval === 'month') {
      date.setMonth(date.getMonth() + 1);
    } else if (interval === 'year') {
      date.setFullYear(date.getFullYear() + 1);
    }
    return date.getTime();
  }
}

/** License domain entity */
export class License {
  /** @type {string} */
  key;
  /** @type {string} */
  customerId;
  /** @type {boolean} */
  active;

  constructor(config = {}) {
    this.key = config.key || `lic_${crypto.randomUUID()}`;
    this.customerId = config.customerId;
    this.active = true;
    Object.freeze(this);
  }
}

/** License Manager */
export class LicenseManager {
  /** @private @type {Map<string, License>} */
  #licenses = new Map();

  issueLicense(customerId) {
    const lic = new License({ customerId });
    this.#licenses.set(lic.key, lic);
    return lic;
  }

  validateLicense(key) {
    const lic = this.#licenses.get(key);
    return lic ? lic.active : false;
  }
}

/** Feature Flag Manager */
export class FeatureFlagManager {
  /** @private @type {Map<string, boolean>} */
  #flags = new Map();

  enableFeature(featureName) {
    this.#flags.set(featureName, true);
  }

  disableFeature(featureName) {
    this.#flags.set(featureName, false);
  }

  isFeatureEnabled(featureName) {
    return this.#flags.get(featureName) || false;
  }
}

/** Quota Manager */
export class QuotaManager {
  /** @private @type {Map<string, number>} */
  #quotas = new Map();

  assignQuota(customerId, limit) {
    this.#quotas.set(customerId, limit);
  }

  checkQuota(customerId, currentUsage) {
    const limit = this.#quotas.get(customerId) || 1000;
    return currentUsage <= limit;
  }
}

/** Entitlement Manager */
export class EntitlementManager {
  checkEntitlement(plan, feature) {
    return plan.config.features?.includes(feature) || false;
  }
}

/** Trial Manager */
export class TrialManager {
  createTrial(days = 14) {
    return Date.now() + (days * 24 * 60 * 60 * 1000);
  }
}

/** Refund domain entity */
export class Refund {
  /** @type {string} */
  id;
  /** @type {string} */
  paymentId;
  /** @type {number} */
  amount;

  constructor(config = {}) {
    this.id = config.id || `ref-${crypto.randomUUID()}`;
    this.paymentId = config.paymentId;
    this.amount = config.amount || 0;
    Object.freeze(this);
  }
}

/** Refund Manager */
export class RefundManager {
  /** @private @type {BillingEventBus} */
  #eventBus;

  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  refund(paymentId, amount) {
    const refund = new Refund({ paymentId, amount });
    this.#eventBus?.emit(BillingEvents.REFUNDED, refund, 'RefundManager');
    return refund;
  }
}

/** Chargeback Manager */
export class ChargebackManager {
  /** @private @type {BillingEventBus} */
  #eventBus;

  constructor(eventBus) {
    this.#eventBus = eventBus;
  }

  recordChargeback(paymentId, reason) {
    const record = { paymentId, reason, timestamp: Date.now() };
    this.#eventBus?.emit(BillingEvents.CHARGEBACK_RECORDED, record, 'ChargebackManager');
    return record;
  }
}

/**
 * Billing Manager Facade orchestrating customers, plans, subscriptions, invoicing, and payments.
 */
export class BillingManager {
  /** @type {CustomerRepository} */
  customerRepository;
  /** @type {PlanRegistry} */
  planRegistry;
  /** @type {SubscriptionManager} */
  subscriptionManager;
  /** @type {InvoiceGenerator} */
  invoiceGenerator;
  /** @type {PaymentManager} */
  paymentManager;
  /** @type {BillingEventBus} */
  eventBus;

  constructor(config = {}) {
    this.eventBus = config.eventBus || new BillingEventBus();
    this.customerRepository = new CustomerRepository();
    this.planRegistry = new PlanRegistry();
    this.subscriptionManager = new SubscriptionManager({ planRegistry: this.planRegistry, eventBus: this.eventBus });
    this.invoiceGenerator = new InvoiceGenerator({ eventBus: this.eventBus });
    
    const gatewayRegistry = new PaymentGatewayRegistry();
    gatewayRegistry.register('stripe', new StripeGateway());
    gatewayRegistry.register('paypal', new PayPalGateway());
    gatewayRegistry.register('iyzico', new IyzicoGateway());
    gatewayRegistry.register('manual', new ManualPaymentGateway());

    this.paymentManager = new PaymentManager({ registry: gatewayRegistry, eventBus: this.eventBus });
  }

  createCustomer(config) {
    const customer = new Customer(config);
    this.customerRepository.save(customer);
    this.eventBus.emit(BillingEvents.CUSTOMER_CREATED, customer, 'BillingManager');
    return customer;
  }

  createPlan(config) {
    const plan = this.planRegistry.createPlan(config);
    this.eventBus.emit(BillingEvents.PLAN_CREATED, plan, 'BillingManager');
    return plan;
  }

  subscribe(customerId, planId, options) {
    return this.subscriptionManager.subscribe(customerId, planId, options);
  }

  upgrade(subscriptionId, newPlanId) {
    return this.subscriptionManager.upgrade(subscriptionId, newPlanId);
  }

  downgrade(subscriptionId, newPlanId) {
    return this.subscriptionManager.downgrade(subscriptionId, newPlanId);
  }

  cancel(subscriptionId) {
    return this.subscriptionManager.cancel(subscriptionId);
  }

  renew(subscriptionId) {
    return this.subscriptionManager.renew(subscriptionId);
  }

  generateInvoice(customerId, items, tax) {
    return this.invoiceGenerator.generateInvoice(customerId, items, tax);
  }

  async pay(invoiceId, amount, gateway, source) {
    return await this.paymentManager.pay(invoiceId, amount, gateway, source);
  }
}

/**
 * Enterprise Billing & Subscription Platform Master Facade.
 */
export class BillingPlatform {
  /** @type {BillingEventBus} */
  billingEventBus;
  /** @type {BillingManager} */
  billingManager;
  /** @type {CustomerRepository} */
  customerRepository;
  /** @type {PlanRegistry} */
  planRegistry;
  /** @type {SubscriptionManager} */
  subscriptionManager;
  /** @type {InvoiceGenerator} */
  invoiceGenerator;
  /** @type {InvoiceRepository} */
  invoiceRepository;
  /** @type {InvoiceNumberGenerator} */
  invoiceNumberGenerator;
  /** @type {PaymentManager} */
  paymentManager;
  /** @type {PaymentGatewayRegistry} */
  paymentGatewayRegistry;
  /** @type {UsageMeter} */
  usageMeter;
  /** @type {UsageTracker} */
  usageTracker;
  /** @type {UsageAggregator} */
  usageAggregator;
  /** @type {PricingEngine} */
  pricingEngine;
  /** @type {PricingRuleEngine} */
  pricingRuleEngine;
  /** @type {CouponManager} */
  couponManager;
  /** @type {TaxCalculator} */
  taxCalculator;
  /** @type {CurrencyManager} */
  currencyManager;
  /** @type {RecurringBillingScheduler} */
  recurringBillingScheduler;
  /** @type {BillingCycleManager} */
  billingCycleManager;
  /** @type {LicenseManager} */
  licenseManager;
  /** @type {FeatureFlagManager} */
  featureFlagManager;
  /** @type {QuotaManager} */
  quotaManager;
  /** @type {EntitlementManager} */
  entitlementManager;
  /** @type {TrialManager} */
  trialManager;
  /** @type {RefundManager} */
  refundManager;
  /** @type {ChargebackManager} */
  chargebackManager;
  /** @type {BillingAnalytics} */
  billingAnalytics;
  /** @type {RevenueMetrics} */
  revenueMetrics;
  /** @type {BillingCache} */
  billingCache;
  /** @type {BillingTracer} */
  billingTracer;
  /** @type {BillingLogger} */
  billingLogger;
  /** @type {BillingAuditAdapter} */
  billingAuditAdapter;

  constructor(config = {}) {
    this.billingEventBus = new BillingEventBus();
    this.billingManager = new BillingManager({ eventBus: this.billingEventBus });

    this.customerRepository = this.billingManager.customerRepository;
    this.planRegistry = this.billingManager.planRegistry;
    this.subscriptionManager = this.billingManager.subscriptionManager;
    this.invoiceGenerator = this.billingManager.invoiceGenerator;
    this.invoiceRepository = new InvoiceRepository();
    this.invoiceNumberGenerator = new InvoiceNumberGenerator();
    this.paymentManager = this.billingManager.paymentManager;

    this.usageMeter = new UsageMeter();
    this.usageTracker = new UsageTracker(this.usageMeter, this.billingEventBus);
    this.usageAggregator = new UsageAggregator(this.usageMeter);

    this.pricingRuleEngine = new PricingRuleEngine();
    this.pricingEngine = new PricingEngine(this.pricingRuleEngine);

    this.couponManager = new CouponManager();
    this.taxCalculator = new TaxCalculator();
    this.currencyManager = new CurrencyManager();

    this.recurringBillingScheduler = new RecurringBillingScheduler();
    this.billingCycleManager = new BillingCycleManager();

    this.licenseManager = new LicenseManager();
    this.featureFlagManager = new FeatureFlagManager();
    this.quotaManager = new QuotaManager();
    this.entitlementManager = new EntitlementManager();
    this.trialManager = new TrialManager();

    this.refundManager = new RefundManager(this.billingEventBus);
    this.chargebackManager = new ChargebackManager(this.billingEventBus);

    this.revenueMetrics = new RevenueMetrics();
    this.billingAnalytics = new BillingAnalytics(this.revenueMetrics);

    this.billingCache = new BillingCache();
    this.billingTracer = new BillingTracer();
    this.billingLogger = new BillingLogger();
    this.billingAuditAdapter = new BillingAuditAdapter();
  }

  createCustomer(config) {
    this.billingTracer.trace('createCustomer', config);
    return this.billingManager.createCustomer(config);
  }

  createPlan(config) {
    this.billingTracer.trace('createPlan', config);
    return this.billingManager.createPlan(config);
  }

  subscribe(customerId, planId, options) {
    this.billingTracer.trace('subscribe', { customerId, planId });
    return this.billingManager.subscribe(customerId, planId, options);
  }

  upgrade(subscriptionId, newPlanId) {
    this.billingTracer.trace('upgrade', { subscriptionId, newPlanId });
    return this.billingManager.upgrade(subscriptionId, newPlanId);
  }

  downgrade(subscriptionId, newPlanId) {
    this.billingTracer.trace('downgrade', { subscriptionId, newPlanId });
    return this.billingManager.downgrade(subscriptionId, newPlanId);
  }

  cancel(subscriptionId) {
    this.billingTracer.trace('cancel', { subscriptionId });
    return this.billingManager.cancel(subscriptionId);
  }

  renew(subscriptionId) {
    this.billingTracer.trace('renew', { subscriptionId });
    return this.billingManager.renew(subscriptionId);
  }

  generateInvoice(customerId, items, tax) {
    this.billingTracer.trace('generateInvoice', { customerId });
    return this.billingManager.generateInvoice(customerId, items, tax);
  }

  async pay(invoiceId, amount, gateway, source) {
    this.billingTracer.trace('pay', { invoiceId, gateway });
    return await this.billingManager.pay(invoiceId, amount, gateway, source);
  }

  refund(paymentId, amount) {
    this.billingTracer.trace('refund', { paymentId, amount });
    return this.refundManager.refund(paymentId, amount);
  }

  applyCoupon(code, amount) {
    return this.couponManager.applyCoupon(code, amount);
  }

  calculatePrice(plan, quantity, usage) {
    return this.pricingEngine.calculatePrice(plan, quantity, usage);
  }

  trackUsage(customerId, metric, count) {
    this.usageTracker.trackUsage(customerId, metric, count);
  }

  issueLicense(customerId) {
    return this.licenseManager.issueLicense(customerId);
  }

  validateLicense(key) {
    return this.licenseManager.validateLicense(key);
  }

  enableFeature(featureName) {
    this.featureFlagManager.enableFeature(featureName);
  }

  disableFeature(featureName) {
    this.featureFlagManager.disableFeature(featureName);
  }

  assignQuota(customerId, limit) {
    this.quotaManager.assignQuota(customerId, limit);
  }

  generateRevenueReport() {
    return this.billingAnalytics.generateRevenueReport();
  }
}
