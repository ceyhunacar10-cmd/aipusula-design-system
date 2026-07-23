/**
 * @fileoverview Enterprise-grade Notification Manager module providing toast notifications,
 * banners, alerts, progress indicators, priority queuing with overflow, auto-dismiss timers with pause/resume,
 * history tracking, ARIA accessibility compliance (live regions, role status/alert), batch DOM rendering via requestAnimationFrame,
 * and decoupled EventBus telemetry.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Notification Manager operations.
 */
export class NotificationError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of NotificationError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='NOTIFICATION_ERROR'] - Error code.
   */
  constructor(message, code = 'NOTIFICATION_ERROR') {
    super(message);
    this.name = 'NotificationError';
    this.code = code;
  }
}

/**
 * Represents an individual notification entity containing model state, metadata, and lifecycle properties.
 */
export class Notification {
  /**
   * Unique identifier of the notification.
   * @type {string}
   */
  id;

  /**
   * Notification type classification ('success', 'info', 'warning', 'error', 'loading', 'custom').
   * @type {string}
   */
  type;

  /**
   * Heading title of the notification.
   * @type {string}
   */
  title;

  /**
   * Detailed message content.
   * @type {string}
   */
  message;

  /**
   * Optional icon identifier or URL.
   * @type {string|null}
   */
  icon;

  /**
   * Priority ranking (higher numbers indicate higher priority).
   * @type {number}
   */
  priority;

  /**
   * Auto-dismiss duration in milliseconds (0 for persistent/indefinite).
   * @type {number}
   */
  duration;

  /**
   * Optional progress percentage (0 to 100).
   * @type {number|null}
   */
  progress;

  /**
   * Whether notification is persistent against auto-dismiss.
   * @type {boolean}
   */
  persistent;

  /**
   * Whether user can manually dismiss.
   * @type {boolean}
   */
  dismissible;

  /**
   * Optional group identifier for grouping notifications.
   * @type {string|null}
   */
  group;

  /**
   * Array of action button configurations.
   * @type {Array<Object>}
   */
  actions;

  /**
   * Creation timestamp in milliseconds.
   * @type {number}
   */
  timestamp;

  /**
   * Custom metadata payload.
   * @type {Object}
   */
  metadata;

  /**
   * Creates an instance of Notification.
   * 
   * @param {Object} [config={}] - Notification configuration.
   * @param {string} [config.id] - Unique ID.
   * @param {string} [config.type='info'] - Notification type.
   * @param {string} [config.title=''] - Title.
   * @param {string} [config.message=''] - Message.
   * @param {string|null} [config.icon=null] - Icon.
   * @param {number} [config.priority=0] - Priority level.
   * @param {number} [config.duration=5000] - Auto-dismiss duration.
   * @param {number|null} [config.progress=null] - Progress value.
   * @param {boolean} [config.persistent=false] - Persistent flag.
   * @param {boolean} [config.dismissible=true] - Dismissible flag.
   * @param {string|null} [config.group=null] - Group ID.
   * @param {Array<Object>} [config.actions=[]] - Actions.
   * @param {number} [config.timestamp] - Timestamp.
   * @param {Object} [config.metadata={}] - Metadata.
   */
  constructor(config = {}) {
    this.id = config.id || `notif-${crypto.randomUUID()}`;
    this.type = config.type || 'info';
    this.title = config.title || '';
    this.message = config.message || '';
    this.icon = config.icon || null;
    this.priority = typeof config.priority === 'number' ? config.priority : 0;
    this.duration = config.duration !== undefined ? config.duration : 5000;
    this.progress = config.progress !== undefined ? config.progress : null;
    this.persistent = Boolean(config.persistent);
    this.dismissible = config.dismissible !== undefined ? Boolean(config.dismissible) : true;
    this.group = config.group || null;
    this.actions = Array.isArray(config.actions) ? config.actions : [];
    this.timestamp = config.timestamp || Date.now();
    this.metadata = config.metadata || {};
  }

  /**
   * Serializes the notification model to a plain JSON object.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      id: this.id,
      type: this.type,
      title: this.title,
      message: this.message,
      icon: this.icon,
      priority: this.priority,
      duration: this.duration,
      progress: this.progress,
      persistent: this.persistent,
      dismissible: this.dismissible,
      group: this.group,
      actions: this.actions,
      timestamp: this.timestamp,
      metadata: this.metadata
    };
  }
}

/**
 * Enterprise Notification Queue managing FIFO ordering, priority sorting, max visible caps, and overflow.
 */
export class NotificationQueue {
  /**
   * Array of currently active visible notifications.
   * @private
   * @type {Notification[]}
   */
  #active = [];

  /**
   * Array of overflow notifications awaiting display slot.
   * @private
   * @type {Notification[]}
   */
  #overflow = [];

  /**
   * Maximum visible notifications allowed at once.
   * @private
   * @type {number}
   */
  #maxVisible;

  /**
   * Creates an instance of NotificationQueue.
   * 
   * @param {number} [maxVisible=5] - Max visible count.
   */
  constructor(maxVisible = 5) {
    this.#maxVisible = Math.max(1, maxVisible);
  }

  /**
   * Sets maximum visible limit.
   * 
   * @param {number} count - New count limit.
   */
  setMaxVisible(count) {
    this.#maxVisible = Math.max(1, count);
    this.process();
  }

  /**
   * Returns current max visible count.
   * 
   * @returns {number} Max visible limit.
   */
  getMaxVisible() {
    return this.#maxVisible;
  }

  /**
   * Enqueues a notification into the queue, sorting by priority and timestamp.
   * 
   * @param {Notification} notification - Notification instance.
   */
  enqueue(notification) {
    this.#overflow.push(notification);
    this.#sortOverflow();
    this.process();
  }

  /**
   * Sorts overflow queue by priority descending, then timestamp ascending (FIFO).
   * 
   * @private
   */
  #sortOverflow() {
    this.#overflow.sort((a, b) => {
      if (b.priority !== a.priority) {
        return b.priority - a.priority;
      }
      return a.timestamp - b.timestamp;
    });
  }

  /**
   * Processes queue overflow, promoting items into active view if slots are available.
   */
  process() {
    while (this.#active.length < this.#maxVisible && this.#overflow.length > 0) {
      const item = this.#overflow.shift();
      this.#active.push(item);
    }
  }

  /**
   * Removes a notification by ID from active or overflow collections.
   * 
   * @param {string} id - Notification ID.
   * @returns {Notification|null} Removed notification or null.
   */
  remove(id) {
    let index = this.#active.findIndex(n => n.id === id);
    if (index !== -1) {
      const removed = this.#active.splice(index, 1)[0];
      this.process();
      return removed;
    }
    index = this.#overflow.findIndex(n => n.id === id);
    if (index !== -1) {
      return this.#overflow.splice(index, 1)[0];
    }
    return null;
  }

  /**
   * Returns copy of active visible notifications.
   * 
   * @returns {Notification[]} Active notifications.
   */
  getActive() {
    return [...this.#active];
  }

  /**
   * Returns copy of overflow queued notifications.
   * 
   * @returns {Notification[]} Overflow notifications.
   */
  getOverflow() {
    return [...this.#overflow];
  }

  /**
   * Returns all managed notifications (active + overflow).
   * 
   * @returns {Notification[]} All notifications.
   */
  getAll() {
    return [...this.#active, ...this.#overflow];
  }

  /**
   * Clears all queued and active notifications.
   */
  clear() {
    this.#active = [];
    this.#overflow = [];
  }
}

/**
 * Enterprise Notification Renderer responsible for dynamic BEM DOM generation,
 * batching updates via requestAnimationFrame, and ARIA accessibility roles.
 */
export class NotificationRenderer {
  /**
   * Document or root element.
   * @private
   * @type {HTMLElement|Document}
   */
  #documentRoot;

  /**
   * Container DOM element.
   * @private
   * @type {HTMLElement|null}
   */
  #containerEl = null;

  /**
   * Screen position alignment ('top-right', 'top-left', 'bottom-right', 'bottom-left', 'top-center', 'bottom-center').
   * @private
   * @type {string}
   */
  #position;

  /**
   * Creates an instance of NotificationRenderer.
   * 
   * @param {HTMLElement|Document} documentRoot - Root element.
   * @param {string} [position='top-right'] - Position alignment.
   */
  constructor(documentRoot, position = 'top-right') {
    this.#documentRoot = documentRoot || document;
    this.#position = position;
    this.#initContainer();
  }

  /**
   * Initializes the notification container element.
   * 
   * @private
   */
  #initContainer() {
    const rootEl = this.#documentRoot.body || this.#documentRoot;
    if (!rootEl) return;

    this.#containerEl = rootEl.querySelector('.c-dashboard__notifications');
    if (!this.#containerEl) {
      this.#containerEl = document.createElement('div');
      this.#containerEl.className = `c-dashboard__notifications c-dashboard__notifications--${this.#position}`;
      this.#containerEl.setAttribute('role', 'region');
      this.#containerEl.setAttribute('aria-label', 'Notifications');
      this.#applyPositionStyles();
      rootEl.appendChild(this.#containerEl);
    }
  }

  /**
   * Applies inline positioning CSS rules.
   * 
   * @private
   */
  #applyPositionStyles() {
    if (!this.#containerEl) return;
    this.#containerEl.style.cssText = 'position: fixed; z-index: 9999; display: flex; flex-direction: column; gap: 8px; pointer-events: none; max-width: 420px; width: 100%; padding: 16px; box-sizing: border-box;';

    if (this.#position === 'top-right') {
      this.#containerEl.style.top = '0';
      this.#containerEl.style.right = '0';
    } else if (this.#position === 'top-left') {
      this.#containerEl.style.top = '0';
      this.#containerEl.style.left = '0';
    } else if (this.#position === 'bottom-right') {
      this.#containerEl.style.bottom = '0';
      this.#containerEl.style.right = '0';
    } else if (this.#position === 'bottom-left') {
      this.#containerEl.style.bottom = '0';
      this.#containerEl.style.left = '0';
    } else if (this.#position === 'top-center') {
      this.#containerEl.style.top = '0';
      this.#containerEl.style.left = '50%';
      this.#containerEl.style.transform = 'translateX(-50%)';
    } else if (this.#position === 'bottom-center') {
      this.#containerEl.style.bottom = '0';
      this.#containerEl.style.left = '50%';
      this.#containerEl.style.transform = 'translateX(-50%)';
    }
  }

  /**
   * Updates display position.
   * 
   * @param {string} position - New position.
   */
  setPosition(position) {
    this.#position = position;
    if (this.#containerEl) {
      this.#containerEl.className = `c-dashboard__notifications c-dashboard__notifications--${this.#position}`;
      this.#applyPositionStyles();
    }
  }

  /**
   * Renders active notifications into the DOM using requestAnimationFrame batching.
   * 
   * @param {Notification[]} notifications - Active notifications.
   * @param {Function} onDismiss - Dismiss callback.
   * @param {Function} onAction - Action callback.
   */
  render(notifications, onDismiss, onAction) {
    if (!this.#containerEl) return;

    window.requestAnimationFrame(() => {
      if (!this.#containerEl) return;
      this.#containerEl.innerHTML = '';
      const fragment = document.createDocumentFragment();

      for (const notif of notifications) {
        const el = document.createElement('div');
        el.className = `c-dashboard__alert c-dashboard__alert--${notif.type}`;
        el.style.pointerEvents = 'auto';

        const isAlert = notif.type === 'error' || notif.type === 'warning';
        el.setAttribute('role', isAlert ? 'alert' : 'status');
        el.setAttribute('aria-live', isAlert ? 'assertive' : 'polite');
        el.setAttribute('data-notification-id', notif.id);

        const contentWrap = document.createElement('div');
        contentWrap.className = 'c-dashboard__alert-content';

        if (notif.title) {
          const titleEl = document.createElement('div');
          titleEl.className = 'c-dashboard__alert-title';
          titleEl.textContent = notif.title;
          contentWrap.appendChild(titleEl);
        }

        const msgEl = document.createElement('div');
        msgEl.textContent = notif.message;
        contentWrap.appendChild(msgEl);

        if (notif.progress !== null && notif.progress !== undefined) {
          const progressWrap = document.createElement('div');
          progressWrap.className = 'c-dashboard__alert-progress';
          progressWrap.style.cssText = 'width: 100%; height: 4px; background: rgba(255,255,255,0.1); border-radius: 2px; margin-top: 8px; overflow: hidden;';

          const progressBar = document.createElement('div');
          progressBar.style.cssText = `width: ${Math.max(0, Math.min(100, notif.progress))}%; height: 100%; background: currentColor; transition: width 200ms ease;`;
          progressWrap.appendChild(progressBar);
          contentWrap.appendChild(progressWrap);
        }

        if (notif.actions && notif.actions.length > 0) {
          const actionsWrap = document.createElement('div');
          actionsWrap.className = 'c-dashboard__alert-actions';
          actionsWrap.style.cssText = 'display: flex; gap: 8px; margin-top: 8px;';

          for (const action of notif.actions) {
            const btn = document.createElement('button');
            btn.className = 'c-dashboard__btn c-dashboard__btn-secondary';
            btn.style.cssText = 'height: 28px; padding: 0 10px; font-size: 11px;';
            btn.textContent = action.label;
            btn.addEventListener('click', () => {
              if (typeof action.handler === 'function') action.handler(notif);
              if (onAction) onAction(notif.id, action);
            });
            actionsWrap.appendChild(btn);
          }
          contentWrap.appendChild(actionsWrap);
        }

        el.appendChild(contentWrap);

        if (notif.dismissible) {
          const dismissBtn = document.createElement('button');
          dismissBtn.className = 'c-dashboard__btn c-dashboard__btn-ghost c-dashboard__btn-icon';
          dismissBtn.setAttribute('aria-label', 'Dismiss notification');
          dismissBtn.style.cssText = 'width: 24px; height: 24px; min-width: 24px; margin-left: 8px; padding: 0;';
          dismissBtn.textContent = '×';
          dismissBtn.addEventListener('click', () => {
            if (onDismiss) onDismiss(notif.id);
          });
          el.appendChild(dismissBtn);
        }

        fragment.appendChild(el);
      }

      this.#containerEl.appendChild(fragment);
    });
  }

  /**
   * Destroys renderer container element.
   */
  destroy() {
    if (this.#containerEl && this.#containerEl.parentNode) {
      this.#containerEl.parentNode.removeChild(this.#containerEl);
      this.#containerEl = null;
    }
  }
}

/**
 * Enterprise Notification Manager coordinating queue processing, auto-dismiss timers,
 * pause/resume controls, history logging, and EventBus telemetry.
 */
export class NotificationManager {
  /**
   * Injected EventBus instance.
   * @private
   * @type {Object}
   */
  #eventBus;

  /**
   * Injected Logger interface.
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Root DOM target.
   * @private
   * @type {HTMLElement|Document}
   */
  #documentRoot;

  /**
   * Notification Queue instance.
   * @private
   * @type {NotificationQueue}
   */
  #queue;

  /**
   * Notification Renderer instance.
   * @private
   * @type {NotificationRenderer}
   */
  #renderer;

  /**
   * Notification history log array.
   * @private
   * @type {Object[]}
   */
  #history = [];

  /**
   * Map tracking auto-dismiss active timers.
   * @private
   * @type {Map<string, Object>}
   */
  #timers = new Map();

  /**
   * Maximum history size limit.
   * @private
   * @type {number}
   */
  #maxHistorySize = 100;

  /**
   * Creates an instance of NotificationManager.
   * 
   * @param {Object} config - Configuration object.
   * @param {Object} config.eventBus - Injected EventBus.
   * @param {Object} [config.logger=console] - Injected Logger.
   * @param {HTMLElement|Document} [config.documentRoot=document] - Root element.
   * @throws {NotificationError} If required EventBus is missing.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new NotificationError('Initialization failed: Injected "eventBus" is required.', 'MISSING_EVENT_BUS');
    }

    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;
    this.#documentRoot = config.documentRoot || (typeof document !== 'undefined' ? document : null);

    this.#queue = new NotificationQueue(5);
    this.#renderer = new NotificationRenderer(this.#documentRoot, 'top-right');
  }

  /**
   * Initializes the notification manager and emits telemetry.
   */
  initialize() {
    this.#eventBus.emit('notification:initialized', {}, 'NotificationManager');
  }

  /**
   * Sets or updates the logger interface.
   * 
   * @param {Object} logger - Logger interface.
   */
  setLogger(logger) {
    if (!logger || typeof logger.error !== 'function') {
      throw new NotificationError('Invalid logger interface provided.', 'INVALID_LOGGER');
    }
    this.#logger = logger;
  }

  /**
   * Sets maximum visible notifications.
   * 
   * @param {number} count - Max count.
   */
  setMaxVisible(count) {
    this.#queue.setMaxVisible(count);
    this.#refresh();
    this.#eventBus.emit('notification:queueChanged', { count: this.#queue.getAll().length }, 'NotificationManager');
  }

  /**
   * Sets screen display position alignment.
   * 
   * @param {string} position - Position name.
   */
  setPosition(position) {
    this.#renderer.setPosition(position);
  }

  /**
   * Shows a custom notification with configuration.
   * 
   * @param {Object} config - Notification configuration.
   * @returns {string} Unique notification ID.
   */
  show(config) {
    const notification = new Notification(config);
    this.#queue.enqueue(notification);
    this.#pushHistory(notification);

    if (notification.duration > 0 && !notification.persistent) {
      this.#startTimer(notification.id, notification.duration);
    }

    this.#refresh();
    this.#eventBus.emit('notification:shown', { notification: notification.toJSON() }, 'NotificationManager');
    this.#eventBus.emit('notification:queueChanged', { count: this.#queue.getAll().length }, 'NotificationManager');
    return notification.id;
  }

  /**
   * Displays a success notification.
   * 
   * @param {string} message - Message text.
   * @param {Object} [options={}] - Additional options.
   * @returns {string} Notification ID.
   */
  success(message, options = {}) {
    return this.show({ ...options, message, type: 'success', title: options.title || 'Success' });
  }

  /**
   * Displays an informational notification.
   * 
   * @param {string} message - Message text.
   * @param {Object} [options={}] - Additional options.
   * @returns {string} Notification ID.
   */
  info(message, options = {}) {
    return this.show({ ...options, message, type: 'info', title: options.title || 'Information' });
  }

  /**
   * Displays a warning notification.
   * 
   * @param {string} message - Message text.
   * @param {Object} [options={}] - Additional options.
   * @returns {string} Notification ID.
   */
  warning(message, options = {}) {
    return this.show({ ...options, message, type: 'warning', title: options.title || 'Warning', priority: 10 });
  }

  /**
   * Displays an error notification.
   * 
   * @param {string} message - Message text.
   * @param {Object} [options={}] - Additional options.
   * @returns {string} Notification ID.
   */
  error(message, options = {}) {
    return this.show({
      ...options,
      message,
      type: 'error',
      title: options.title || 'Error',
      priority: 20,
      persistent: options.persistent !== undefined ? options.persistent : true
    });
  }

  /**
   * Displays a loading notification.
   * 
   * @param {string} message - Message text.
   * @param {Object} [options={}] - Additional options.
   * @returns {string} Notification ID.
   */
  loading(message, options = {}) {
    return this.show({ ...options, message, type: 'loading', title: options.title || 'Loading...', persistent: true });
  }

  /**
   * Updates an existing notification.
   * 
   * @param {string} id - Notification ID.
   * @param {Object} updates - Properties to update.
   * @returns {Notification} Updated notification instance.
   * @throws {NotificationError} If notification is not found.
   */
  update(id, updates) {
    const all = this.#queue.getAll();
    const notif = all.find(n => n.id === id);
    if (!notif) {
      throw new NotificationError(`Notification with ID "${id}" not found.`, 'NOT_FOUND');
    }

    if (updates.title !== undefined) notif.title = updates.title;
    if (updates.message !== undefined) notif.message = updates.message;
    if (updates.type !== undefined) notif.type = updates.type;
    if (updates.progress !== undefined) notif.progress = updates.progress;
    if (updates.metadata !== undefined) notif.metadata = { ...notif.metadata, ...updates.metadata };

    this.#refresh();
    this.#eventBus.emit('notification:updated', { notification: notif.toJSON() }, 'NotificationManager');
    return notif;
  }

  /**
   * Dismisses a notification by ID.
   * 
   * @param {string} id - Notification ID.
   * @returns {boolean} True if successfully dismissed.
   */
  dismiss(id) {
    this.#clearTimer(id);
    const removed = this.#queue.remove(id);
    if (removed) {
      this.#refresh();
      this.#eventBus.emit('notification:dismissed', { id, notification: removed.toJSON() }, 'NotificationManager');
      this.#eventBus.emit('notification:queueChanged', { count: this.#queue.getAll().length }, 'NotificationManager');
    }
    return Boolean(removed);
  }

  /**
   * Dismisses and clears all notifications.
   */
  dismissAll() {
    for (const timer of this.#timers.values()) {
      clearTimeout(timer.timerId);
    }
    this.#timers.clear();
    this.#queue.clear();
    this.#refresh();
    this.#eventBus.emit('notification:cleared', {}, 'NotificationManager');
    this.#eventBus.emit('notification:queueChanged', { count: 0 }, 'NotificationManager');
  }

  /**
   * Pauses the auto-dismiss timer for a notification (e.g., on mouse hover).
   * 
   * @param {string} id - Notification ID.
   */
  pause(id) {
    const timerData = this.#timers.get(id);
    if (timerData && !timerData.paused) {
      clearTimeout(timerData.timerId);
      timerData.remaining -= (Date.now() - timerData.start);
      timerData.paused = true;
    }
  }

  /**
   * Resumes the auto-dismiss timer for a notification.
   * 
   * @param {string} id - Notification ID.
   */
  resume(id) {
    const timerData = this.#timers.get(id);
    if (timerData && timerData.paused && timerData.remaining > 0) {
      timerData.start = Date.now();
      timerData.paused = false;
      timerData.timerId = window.setTimeout(() => {
        this.dismiss(id);
      }, timerData.remaining);
    }
  }

  /**
   * Clears the notification history log.
   */
  clearHistory() {
    this.#history = [];
  }

  /**
   * Retrieves a notification instance by ID from queue or history.
   * 
   * @param {string} id - Notification ID.
   * @returns {Notification|Object|null} Notification object or null.
   */
  getNotification(id) {
    return this.#queue.getAll().find(n => n.id === id) || this.#history.find(n => n.id === id) || null;
  }

  /**
   * Returns active visible notifications.
   * 
   * @returns {Notification[]} Active notifications.
   */
  getNotifications() {
    return this.#queue.getActive();
  }

  /**
   * Returns notification history log.
   * 
   * @returns {Object[]} History records.
   */
  getHistory() {
    return [...this.#history];
  }

  /**
   * Destroys NotificationManager instance, clearing timers and DOM.
   */
  destroy() {
    this.dismissAll();
    if (this.#renderer) {
      this.#renderer.destroy();
    }
  }

  /**
   * Starts an auto-dismiss timer for a notification.
   * 
   * @private
   * @param {string} id - Notification ID.
   * @param {number} duration - Duration in ms.
   */
  #startTimer(id, duration) {
    const start = Date.now();
    const timerId = window.setTimeout(() => {
      this.dismiss(id);
    }, duration);

    this.#timers.set(id, { timerId, start, remaining: duration, paused: false });
  }

  /**
   * Clears an auto-dismiss timer.
   * 
   * @private
   * @param {string} id - Notification ID.
   */
  #clearTimer(id) {
    const timerData = this.#timers.get(id);
    if (timerData) {
      clearTimeout(timerData.timerId);
      this.#timers.delete(id);
    }
  }

  /**
   * Pushes notification to history log.
   * 
   * @private
   * @param {Notification} notification - Notification instance.
   */
  #pushHistory(notification) {
    this.#history.unshift(notification.toJSON());
    if (this.#history.length > this.#maxHistorySize) {
      this.#history.pop();
    }
  }

  /**
   * Refreshes DOM rendering with active queue items.
   * 
   * @private
   */
  #refresh() {
    const active = this.#queue.getActive();
    this.#renderer.render(
      active,
      (id) => this.dismiss(id),
      () => {}
    );
  }
}
