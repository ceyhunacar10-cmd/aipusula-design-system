/**
 * @fileoverview Enterprise Widget Manager module v2.0 providing advanced lifecycle hooks,
 * decoupled logging, batch operations, iterator support, robust state handling, and secure ID generation.
 * @author Principal Software Architect
 * @version 2.0.0
 */

import { globalEventBus } from './event-bus.js';

/**
 * @readonly
 * @enum {string}
 */
export const WidgetState = {
  INITIALIZED: 'INITIALIZED',
  ACTIVE: 'ACTIVE',
  REFRESHING: 'REFRESHING',
  DESTROYED: 'DESTROYED'
};

/**
 * Represents an individual dashboard widget entity wrapping its configuration, state, and DOM node.
 */
export class Widget {
  /**
   * Unique identifier of the widget.
   * @type {string}
   */
  id;

  /**
   * Title of the widget.
   * @type {string}
   */
  title;

  /**
   * Associated DOM element (.c-dashboard__widget).
   * @type {HTMLElement}
   */
  element;

  /**
   * Type classification of the widget.
   * @type {string}
   */
  type;

  /**
   * Current operational state of the widget.
   * @type {WidgetState}
   */
  state;

  /**
   * Grid coordinate position.
   * @type {Object}
   */
  position;

  /**
   * Widget dimensions.
   * @type {Object}
   */
  size;

  /**
   * Whether the widget is locked against modification or drag.
   * @type {boolean}
   */
  locked;

  /**
   * Whether the widget is minimized.
   * @type {boolean}
   */
  minimized;

  /**
   * Whether the widget is maximized.
   * @type {boolean}
   */
  maximized;

  /**
   * Whether the widget is visible in the viewport.
   * @type {boolean}
   */
  visible;

  /**
   * Whether the widget is enabled for interaction and live updates.
   * @type {boolean}
   */
  enabled;

  /**
   * Custom metadata payload associated with the widget.
   * @type {Object}
   */
  metadata;

  /**
   * Custom asynchronous refresh function for data fetching.
   * @type {Function|null}
   */
  #refreshFn;

  /**
   * Lifecycle hooks mapping.
   * @type {Object}
   */
  hooks;

  /**
   * Timestamp when the widget was created.
   * @type {number}
   */
  createdAt;

  /**
   * Timestamp when the widget was last updated.
   * @type {number}
   */
  updatedAt;

  /**
   * Creates an instance of Widget.
   * 
   * @param {Object} config - Widget configuration object.
   * @param {string} [config.id] - Unique widget ID (auto-generated via crypto.randomUUID() if omitted).
   * @param {string} [config.title='Untitled Widget'] - Widget title.
   * @param {HTMLElement} config.element - DOM element.
   * @param {string} [config.type='standard'] - Widget type.
   * @param {Object} [config.position={}] - Grid position.
   * @param {Object} [config.size={}] - Widget dimensions.
   * @param {boolean} [config.locked=false] - Lock status.
   * @param {boolean} [config.minimized=false] - Minimized status.
   * @param {boolean} [config.maximized=false] - Maximized status.
   * @param {boolean} [config.visible=true] - Visibility status.
   * @param {boolean} [config.enabled=true] - Enabled status.
   * @param {Object} [config.metadata={}] - Custom metadata.
   * @param {Function} [config.refreshFn=null] - Custom refresh handler.
   * @param {Object} [config.hooks={}] - Lifecycle hooks (beforeUpdate, afterUpdate, etc.).
   * @throws {TypeError} If required element is missing or invalid.
   */
  constructor(config) {
    if (!config || !(config.element instanceof HTMLElement)) {
      throw new TypeError('[Widget] Initialization failed: A valid HTMLElement is required.');
    }

    const now = Date.now();

    this.id = config.id || `widget-${crypto.randomUUID()}`;
    this.title = config.title || config.element.getAttribute('data-widget-title') || 'Untitled Widget';
    this.element = config.element;
    this.type = config.type || config.element.getAttribute('data-widget-type') || 'standard';
    this.state = WidgetState.INITIALIZED;
    this.position = config.position || {};
    this.size = config.size || {};
    this.locked = Boolean(config.locked || this.element.classList.contains('is-locked'));
    this.minimized = Boolean(config.minimized || this.element.classList.contains('is-minimized'));
    this.maximized = Boolean(config.maximized || this.element.classList.contains('is-maximized'));
    this.visible = config.visible !== undefined ? Boolean(config.visible) : !this.element.hasAttribute('hidden');
    this.enabled = config.enabled !== undefined ? Boolean(config.enabled) : !this.element.classList.contains('is-disabled');
    this.metadata = config.metadata || {};
    this.#refreshFn = typeof config.refreshFn === 'function' ? config.refreshFn : null;
    this.hooks = config.hooks || {};
    this.createdAt = now;
    this.updatedAt = now;

    this.element.setAttribute('data-widget-id', this.id);
  }

  /**
   * Updates widget properties and executes lifecycle hooks.
   * 
   * @param {Object} partialConfig - Partial configuration object to merge.
   */
  update(partialConfig) {
    if (!partialConfig || typeof partialConfig !== 'object') {
      throw new TypeError('[Widget] Update failed: partialConfig must be a valid object.');
    }

    if (typeof this.hooks.beforeUpdate === 'function') {
      this.hooks.beforeUpdate(this, partialConfig);
    }

    if (partialConfig.title !== undefined) this.title = partialConfig.title;
    if (partialConfig.type !== undefined) this.type = partialConfig.type;
    if (partialConfig.position !== undefined) this.position = { ...this.position, ...partialConfig.position };
    if (partialConfig.size !== undefined) this.size = { ...this.size, ...partialConfig.size };
    if (partialConfig.metadata !== undefined) this.metadata = { ...this.metadata, ...partialConfig.metadata };
    
    if (partialConfig.locked !== undefined) {
      this.locked = Boolean(partialConfig.locked);
      this.locked ? this.element.classList.add('is-locked') : this.element.classList.remove('is-locked');
    }

    if (partialConfig.minimized !== undefined) {
      this.minimized = Boolean(partialConfig.minimized);
      this.minimized ? this.element.classList.add('is-minimized') : this.element.classList.remove('is-minimized');
    }

    if (partialConfig.maximized !== undefined) {
      this.maximized = Boolean(partialConfig.maximized);
      this.maximized ? this.element.classList.add('is-maximized') : this.element.classList.remove('is-maximized');
    }

    if (partialConfig.visible !== undefined) {
      this.visible = Boolean(partialConfig.visible);
      this.visible ? this.element.removeAttribute('hidden') : this.element.setAttribute('hidden', '');
    }

    if (partialConfig.enabled !== undefined) {
      this.enabled = Boolean(partialConfig.enabled);
      this.enabled ? this.element.classList.remove('is-disabled') : this.element.classList.add('is-disabled');
    }

    if (partialConfig.state !== undefined) {
      this.state = partialConfig.state;
    }

    this.updatedAt = Date.now();

    if (typeof this.hooks.afterUpdate === 'function') {
      this.hooks.afterUpdate(this);
    }
  }

  /**
   * Refreshes the widget data using the assigned custom refresh function or fallback promise.
   * 
   * @returns {Promise<void>} Resolves when refresh completes.
   */
  async refresh() {
    this.state = WidgetState.REFRESHING;
    try {
      if (this.#refreshFn) {
        await this.#refreshFn(this);
      } else {
        await Promise.resolve();
      }
      this.state = WidgetState.ACTIVE;
    } catch (error) {
      this.state = WidgetState.ACTIVE;
      throw error;
    }
  }

  /**
   * Serializes the widget model into a plain JSON object.
   * 
   * @returns {Object} Plain object representation of the widget.
   */
  toJSON() {
    return {
      id: this.id,
      title: this.title,
      type: this.type,
      state: this.state,
      position: this.position,
      size: this.size,
      locked: this.locked,
      minimized: this.minimized,
      maximized: this.maximized,
      visible: this.visible,
      enabled: this.enabled,
      metadata: this.metadata,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

/**
 * Enterprise Widget Manager orchestrating creation, lifecycle, batch operations, and iterable collections.
 */
export class WidgetManager {
  /**
   * Map storing all registered widgets indexed by their ID for O(1) lookups.
   * @private
   * @type {Map<string, Widget>}
   */
  #widgets = new Map();

  /**
   * Reference to the EventBus instance.
   * @private
   * @type {EventBus}
   */
  #eventBus;

  /**
   * Reference to the logger interface.
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Creates an instance of WidgetManager.
   * 
   * @param {EventBus} [eventBus=globalEventBus] - The event bus instance.
   * @param {Object} [logger=console] - Logger interface.
   */
  constructor(eventBus = globalEventBus, logger = console) {
    if (!eventBus) {
      throw new Error('[WidgetManager] Initialization failed: EventBus instance is required.');
    }
    this.#eventBus = eventBus;
    this.#logger = logger;
  }

  /**
   * Makes WidgetManager iterable for direct `for (const widget of widgetManager)` loops.
   * 
   * @returns {Iterator<Widget>} Iterator over registered widget instances.
   */
  [Symbol.iterator]() {
    return this.#widgets.values()[Symbol.iterator]();
  }

  /**
   * Registers a new widget into the manager.
   * 
   * @param {Object|Widget} widgetConfigOrInstance - Widget configuration object or Widget instance.
   * @returns {Widget} The registered Widget instance.
   * @throws {Error} If ID already exists or validation fails.
   */
  registerWidget(widgetConfigOrInstance) {
    const widget = widgetConfigOrInstance instanceof Widget 
      ? widgetConfigOrInstance 
      : new Widget(widgetConfigOrInstance);

    if (this.#widgets.has(widget.id)) {
      throw new Error(`[WidgetManager] Registration failed: Widget with ID "${widget.id}" already exists.`);
    }

    if (typeof widget.hooks.beforeRegister === 'function') {
      widget.hooks.beforeRegister(widget);
    }

    widget.state = WidgetState.ACTIVE;
    this.#widgets.set(widget.id, widget);

    if (typeof widget.hooks.afterRegister === 'function') {
      widget.hooks.afterRegister(widget);
    }

    this.#eventBus.emit('widget:registered', { widget: widget.toJSON() }, 'WidgetManager');
    return widget;
  }

  /**
   * Unregisters a widget from the manager without destroying its DOM node.
   * 
   * @param {string} id - The widget ID.
   * @returns {boolean} True if successfully unregistered, false if not found.
   */
  unregisterWidget(id) {
    if (!this.#widgets.has(id)) return false;

    const widget = this.#widgets.get(id);
    this.#widgets.delete(id);

    this.#eventBus.emit('widget:removed', { id, widget: widget.toJSON() }, 'WidgetManager');
    return true;
  }

  /**
   * Retrieves a widget instance by its unique ID in O(1) time complexity.
   * 
   * @param {string} id - The widget ID.
   * @returns {Widget|null} The Widget instance or null if not found.
   */
  getWidget(id) {
    return this.#widgets.get(id) || null;
  }

  /**
   * Returns an array of all registered widget instances.
   * 
   * @returns {Widget[]} Array of all widgets.
   */
  getWidgets() {
    return Array.from(this.#widgets.values());
  }

  /**
   * Checks whether a widget with the specified ID exists.
   * 
   * @param {string} id - The widget ID.
   * @returns {boolean} True if the widget exists.
   */
  hasWidget(id) {
    return this.#widgets.has(id);
  }

  /**
   * Refreshes a specific widget.
   * 
   * @param {string} id - The widget ID.
   * @returns {Promise<void>} Resolves when refresh completes.
   * @throws {Error} If widget is not found.
   */
  async refreshWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Refresh failed: Widget with ID "${id}" not found.`);
    }

    await widget.refresh();
    this.#eventBus.emit('widget:refreshed', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Refreshes all registered widgets asynchronously.
   * 
   * @returns {Promise<void>} Resolves when all widgets have been refreshed.
   */
  async refreshAll() {
    const refreshPromises = [];
    for (const id of this.#widgets.keys()) {
      refreshPromises.push(
        this.refreshWidget(id).catch(err => {
          this.#logger.error(`[WidgetManager] Error refreshing widget "${id}":`, err);
        })
      );
    }
    await Promise.all(refreshPromises);
  }

  /**
   * Refreshes a batch of specified widget IDs.
   * 
   * @param {string[]} ids - Array of widget IDs.
   * @returns {Promise<void>} Resolves when batch refresh completes.
   */
  async refreshWidgets(ids) {
    await Promise.all(ids.map(id => this.refreshWidget(id)));
  }

  /**
   * Destroys a widget, removing its DOM node and unregistering it.
   * 
   * @param {string} id - The widget ID.
   * @returns {boolean} True if successfully destroyed.
   */
  destroyWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) return false;

    if (typeof widget.hooks.beforeDestroy === 'function') {
      widget.hooks.beforeDestroy(widget);
    }

    widget.state = WidgetState.DESTROYED;
    if (widget.element && widget.element.parentNode) {
      widget.element.remove();
    }

    if (typeof widget.hooks.afterDestroy === 'function') {
      widget.hooks.afterDestroy(widget);
    }

    this.#widgets.delete(id);
    this.#eventBus.emit('widget:destroyed', { id, widget: widget.toJSON() }, 'WidgetManager');
    return true;
  }

  /**
   * Destroys all registered widgets.
   */
  destroyAll() {
    const ids = Array.from(this.#widgets.keys());
    for (const id of ids) {
      this.destroyWidget(id);
    }
  }

  /**
   * Destroys a batch of widget IDs.
   * 
   * @param {string[]} ids - Array of widget IDs.
   */
  destroyWidgets(ids) {
    for (const id of ids) {
      this.destroyWidget(id);
    }
  }

  /**
   * Locks a widget.
   * 
   * @param {string} id - The widget ID.
   */
  lockWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Lock failed: Widget with ID "${id}" not found.`);
    }

    widget.update({ locked: true });
    this.#eventBus.emit('widget:locked', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Locks a batch of widget IDs.
   * 
   * @param {string[]} ids - Array of widget IDs.
   */
  lockWidgets(ids) {
    for (const id of ids) {
      this.lockWidget(id);
    }
  }

  /**
   * Unlocks a widget.
   * 
   * @param {string} id - The widget ID.
   */
  unlockWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Unlock failed: Widget with ID "${id}" not found.`);
    }

    widget.update({ locked: false });
    this.#eventBus.emit('widget:unlocked', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Unlocks a batch of widget IDs.
   * 
   * @param {string[]} ids - Array of widget IDs.
   */
  unlockWidgets(ids) {
    for (const id of ids) {
      this.unlockWidget(id);
    }
  }

  /**
   * Minimizes a widget.
   * 
   * @param {string} id - The widget ID.
   */
  minimizeWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Minimize failed: Widget with ID "${id}" not found.`);
    }

    widget.update({ minimized: true });
    this.#eventBus.emit('widget:minimized', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Maximizes a widget.
   * 
   * @param {string} id - The widget ID.
   */
  maximizeWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Maximize failed: Widget with ID "${id}" not found.`);
    }

    widget.update({ maximized: true });
    this.#eventBus.emit('widget:maximized', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Hides a widget.
   * 
   * @param {string} id - The widget ID.
   */
  hideWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Hide failed: Widget with ID "${id}" not found.`);
    }

    widget.update({ visible: false });
    this.#eventBus.emit('widget:hidden', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Shows a widget.
   * 
   * @param {string} id - The widget ID.
   */
  showWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Show failed: Widget with ID "${id}" not found.`);
    }

    widget.update({ visible: true });
    this.#eventBus.emit('widget:shown', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Enables a widget.
   * 
   * @param {string} id - The widget ID.
   */
  enableWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Enable failed: Widget with ID "${id}" not found.`);
    }

    widget.update({ enabled: true });
    this.#eventBus.emit('widget:enabled', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Disables a widget.
   * 
   * @param {string} id - The widget ID.
   */
  disableWidget(id) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Disable failed: Widget with ID "${id}" not found.`);
    }

    widget.update({ enabled: false });
    this.#eventBus.emit('widget:disabled', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Updates widget properties.
   * 
   * @param {string} id - The widget ID.
   * @param {Object} partialConfig - Partial configuration object.
   */
  updateWidget(id, partialConfig) {
    const widget = this.getWidget(id);
    if (!widget) {
      throw new Error(`[WidgetManager] Update failed: Widget with ID "${id}" not found.`);
    }

    widget.update(partialConfig);
    this.#eventBus.emit('widget:updated', { id, widget: widget.toJSON() }, 'WidgetManager');
  }

  /**
   * Batch updates multiple widgets.
   * 
   * @param {Array<{id: string, config: Object}>} updates - Array of updates.
   */
  updateWidgets(updates) {
    for (const { id, config } of updates) {
      this.updateWidget(id, config);
    }
  }

  /**
   * Automatically discovers and registers all DOM elements matching .c-dashboard__widget within a root element.
   * 
   * @param {ParentNode} [root=document] - Root element to query within.
   * @returns {Widget[]} Array of newly discovered and registered widgets.
   */
  discoverDOMWidgets(root = document) {
    const elements = root.querySelectorAll('.c-dashboard__widget');
    const discovered = [];

    for (const el of elements) {
      const id = el.getAttribute('data-widget-id') || `widget-${crypto.randomUUID()}`;
      if (!this.hasWidget(id)) {
        try {
          const widget = this.registerWidget({ id, element: el });
          discovered.push(widget);
        } catch (error) {
          this.#logger.error(`[WidgetManager] Failed to auto-register discovered widget element:`, error);
        }
      }
    }

    return discovered;
  }
}
