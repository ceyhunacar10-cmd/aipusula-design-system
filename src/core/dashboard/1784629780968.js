/**
 * @fileoverview Enterprise-grade EventBus implementation featuring safe snapshot iteration,
 * wildcard and dot-namespace routing, asynchronous event dispatching, sticky state caching,
 * memory leak protection (max listeners), structured event telemetry objects, and custom logging support.
 * @author Principal Frontend Architect
 * @version 2.0.0
 */

export class EventBus {
  /**
   * Internal storage for event listeners mapped by topic or wildcard pattern.
   * @private
   * @type {Map<string, Set<Function>>}
   */
  #listeners = new Map();

  /**
   * Storage for sticky events to replay state to late subscribers.
   * @private
   * @type {Map<string, Object>}
   */
  #stickyEvents = new Map();

  /**
   * Maximum listener threshold before emitting memory leak warnings.
   * @private
   * @type {number}
   */
  #maxListeners = 100;

  /**
   * Logger interface instance (conforms to console or custom enterprise logger).
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Creates an instance of EventBus.
   * 
   * @param {Object} [logger=console] - Enterprise logger interface.
   */
  constructor(logger = console) {
    this.#logger = logger;
  }

  /**
   * Sets the maximum listener threshold for memory leak detection.
   * 
   * @param {number} count - Maximum allowed listeners per topic.
   */
  setMaxListeners(count) {
    if (typeof count !== 'number' || count < 0) {
      throw new TypeError('Max listeners must be a non-negative number.');
    }
    this.#maxListeners = count;
  }

  /**
   * Subscribes a callback function to a specific event topic, namespace, or wildcard pattern.
   * 
   * @param {string} event - The target event name, namespace, or wildcard (e.g., 'widget:created', 'widget.*').
   * @param {Function} callback - The handler function executed when the event is emitted.
   * @param {Object} [options={}] - Subscription configuration options.
   * @param {boolean} [options.sticky=false] - If true, immediately invokes callback with the last sticky event payload.
   * @returns {Function} An unsubscription function to remove the listener.
   * @throws {TypeError} If event is not a string or callback is not a function.
   */
  on(event, callback, options = { sticky: false }) {
    if (typeof event !== 'string' || event.trim() === '') {
      throw new TypeError('Event name must be a non-empty string.');
    }
    if (typeof callback !== 'function') {
      throw new TypeError('Event callback must be a valid function.');
    }

    if (!this.#listeners.has(event)) {
      this.#listeners.set(event, new Set());
    }

    const listeners = this.#listeners.get(event);
    
    if (listeners.size >= this.#maxListeners) {
      this.#logger.warn(`[EventBus] MaxListenersExceededWarning: Possible memory leak detected. Event "${event}" has ${listeners.size} listeners (max: ${this.#maxListeners}).`);
    }

    listeners.add(callback);

    // Replay sticky event data if requested and available
    if (options.sticky && this.#stickyEvents.has(event)) {
      const stickyEventObj = this.#stickyEvents.get(event);
      try {
        callback(stickyEventObj);
      } catch (error) {
        this.#logger.error(`[EventBus] Error in sticky listener for event "${event}":`, error);
      }
    }

    return () => this.off(event, callback);
  }

  /**
   * Unsubscribes a callback function from a specific event topic.
   * 
   * @param {string} event - The target event name.
   * @param {Function} callback - The handler function to remove.
   */
  off(event, callback) {
    if (!this.#listeners.has(event)) return;

    const listeners = this.#listeners.get(event);
    listeners.delete(callback);

    if (listeners.size === 0) {
      this.#listeners.delete(event);
    }
  }

  /**
   * Synchronously emits an event, notifying all exact match and wildcard/namespace subscribers 
   * with a standardized event telemetry object.
   * 
   * @param {string} event - The target event name.
   * @param {*} [payload=null] - Optional payload data.
   * @param {string} [source='system'] - Source identifier for telemetry tracking.
   */
  emit(event, payload = null, source = 'system') {
    const eventObject = {
      event,
      timestamp: Date.now(),
      payload,
      source
    };

    const targetListeners = this.#resolveListeners(event);
    for (const callback of targetListeners) {
      try {
        callback(eventObject);
      } catch (error) {
        this.#logger.error(`[EventBus] Error in listener for event "${event}":`, error);
      }
    }
  }

  /**
   * Asynchronously emits an event, awaiting all asynchronous and synchronous listener handlers.
   * 
   * @param {string} event - The target event name.
   * @param {*} [payload=null] - Optional payload data.
   * @param {string} [source='system'] - Source identifier for telemetry tracking.
   * @returns {Promise<void>} A promise that resolves when all listener handlers complete.
   */
  async emitAsync(event, payload = null, source = 'system') {
    const eventObject = {
      event,
      timestamp: Date.now(),
      payload,
      source
    };

    const targetListeners = this.#resolveListeners(event);
    const executionPromises = [];

    for (const callback of targetListeners) {
      try {
        const result = callback(eventObject);
        if (result instanceof Promise) {
          executionPromises.push(
            result.catch(error => {
              this.#logger.error(`[EventBus] Async error in listener for event "${event}":`, error);
            })
          );
        }
      } catch (error) {
        this.#logger.error(`[EventBus] Error in async listener for event "${event}":`, error);
      }
    }

    await Promise.all(executionPromises);
  }

  /**
   * Emits a sticky event that is cached and automatically replayed to any future subscribers.
   * 
   * @param {string} event - The target event name.
   * @param {*} [payload=null] - Optional payload data.
   * @param {string} [source='system'] - Source identifier.
   */
  stickyEmit(event, payload = null, source = 'system') {
    const eventObject = {
      event,
      timestamp: Date.now(),
      payload,
      source
    };
    this.#stickyEvents.set(event, eventObject);
    this.emit(event, payload, source);
  }

  /**
   * Subscribes to an event once; the listener is automatically removed after the first invocation.
   * 
   * @param {string} event - The target event name.
   * @param {Function} callback - The handler function.
   * @returns {Function} An unsubscription function.
   */
  once(event, callback) {
    const wrapper = (eventObject) => {
      this.off(event, wrapper);
      callback(eventObject);
    };
    return this.on(event, wrapper);
  }

  /**
   * Resolves exact and wildcard/namespace listeners using array snapshot iteration for safety.
   * 
   * @private
   * @param {string} event - The emitted event name.
   * @returns {Set<Function>} A set of unique callback functions to execute.
   */
  #resolveListeners(event) {
    const collectedListeners = new Set();

    for (const [pattern, callbacks] of this.#listeners.entries()) {
      if (this.#matchPattern(pattern, event)) {
        // Safe snapshot iteration prevents modification side-effects during iteration
        const snapshot = [...callbacks];
        for (const callback of snapshot) {
          collectedListeners.add(callback);
        }
      }
    }

    return collectedListeners;
  }

  /**
   * Matches event patterns supporting exact strings, colons, and dot-notation wildcards.
   * 
   * @private
   * @param {string} pattern - Subscribed pattern (e.g., 'widget:*', 'widget.*', 'widget:created').
   * @param {string} event - Emitted event name.
   * @returns {boolean} True if pattern matches event.
   */
  #matchPattern(pattern, event) {
    if (pattern === event) return true;
    if (pattern === '*') return true;

    if (pattern.endsWith(':*')) {
      const prefix = pattern.slice(0, -1);
      return event.startsWith(prefix);
    }

    if (pattern.endsWith('.*')) {
      const prefix = pattern.slice(0, -1);
      return event.startsWith(prefix);
    }

    return false;
  }

  /**
   * Clears all registered event listeners and sticky event caches.
   */
  clear() {
    this.#listeners.clear();
    this.#stickyEvents.clear();
  }

  /**
   * Returns the count of active listeners for a given event topic or pattern.
   * 
   * @param {string} event - The event name or pattern.
   * @returns {number} The number of active subscribers.
   */
  listenerCount(event) {
    return this.#listeners.has(event) ? this.#listeners.get(event).size : 0;
  }
}

/**
 * Singleton instance of EventBus for global dashboard orchestration.
 * @type {EventBus}
 */
export const globalEventBus = new EventBus();
