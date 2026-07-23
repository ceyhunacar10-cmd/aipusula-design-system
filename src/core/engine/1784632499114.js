/**
 * @fileoverview Enterprise-grade Window Manager module implementing Domain-Driven Design (DDD),
 * Repository pattern, Command pattern, Observer pattern, z-index stack management, focus tracking,
 * multi-dock layout positioning (Left, Right, Top, Bottom, Center, Tabbed, Floating), window virtualization,
 * and event-driven telemetry.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Window Manager operations.
 */
export class WindowError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of WindowError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='WINDOW_ERROR'] - Error code.
   */
  constructor(message, code = 'WINDOW_ERROR') {
    super(message);
    this.name = 'WindowError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const WindowState = Object.freeze({
  CLOSED: 'CLOSED',
  OPEN: 'OPEN',
  MINIMIZED: 'MINIMIZED',
  MAXIMIZED: 'MAXIMIZED',
  FULLSCREEN: 'FULLSCREEN',
  FLOATING: 'FLOATING',
  DOCKED: 'DOCKED'
});

/**
 * @readonly
 * @enum {string}
 */
export const WindowDockPosition = Object.freeze({
  LEFT: 'Left',
  RIGHT: 'Right',
  TOP: 'Top',
  BOTTOM: 'Bottom',
  CENTER: 'Center',
  TABBED: 'Tabbed',
  FLOATING: 'Floating'
});

/**
 * @readonly
 * @enum {string}
 */
export const WindowLayoutType = Object.freeze({
  GRID: 'Grid',
  DOCK: 'Dock',
  SPLIT: 'Split',
  TABBED: 'Tabbed',
  FLOATING: 'Floating'
});

/**
 * @readonly
 * @enum {string}
 */
export const WindowEvents = Object.freeze({
  CREATED: 'window:created',
  OPENED: 'window:opened',
  CLOSED: 'window:closed',
  DESTROYED: 'window:destroyed',
  FOCUSED: 'window:focused',
  BLURRED: 'window:blurred',
  MOVED: 'window:moved',
  RESIZED: 'window:resized',
  MAXIMIZED: 'window:maximized',
  MINIMIZED: 'window:minimized',
  RESTORED: 'window:restored',
  FULLSCREEN: 'window:fullscreen',
  DOCKED: 'window:docked',
  UNDOCKED: 'window:undocked'
});

/**
 * Manages global window stacking order and Z-indices.
 */
export class WindowZIndexManager {
  /** @private @type {number} */
  #baseZIndex = 1000;
  /** @private @type {string[]} */
  #stack = [];

  /**
   * Brings a window ID to the top of the z-index stack.
   * 
   * @param {string} id - Window ID.
   */
  bringToFront(id) {
    this.#stack = this.#stack.filter(item => item !== id);
    this.#stack.push(id);
  }

  /**
   * Sends a window ID to the bottom of the z-index stack.
   * 
   * @param {string} id - Window ID.
   */
  sendToBack(id) {
    this.#stack = this.#stack.filter(item => item !== id);
    this.#stack.unshift(id);
  }

  /**
   * Computes z-index for a window based on its position in the stack.
   * 
   * @param {string} id - Window ID.
   * @returns {number} Computed z-index.
   */
  getZIndex(id) {
    const index = this.#stack.indexOf(id);
    return index !== -1 ? this.#baseZIndex + index : this.#baseZIndex;
  }

  /**
   * Removes a window from the stack.
   * 
   * @param {string} id - Window ID.
   */
  remove(id) {
    this.#stack = this.#stack.filter(item => item !== id);
  }
}

/**
 * Manages active and focused window state.
 */
export class WindowFocusManager {
  /** @private @type {string|null} */
  #activeWindowId = null;

  /**
   * Sets the currently active/focused window ID.
   * 
   * @param {string|null} id - Window ID or null.
   */
  setActiveWindow(id) {
    this.#activeWindowId = id;
  }

  /**
   * Returns the currently active window ID.
   * 
   * @returns {string|null} Active window ID or null.
   */
  getActiveWindowId() {
    return this.#activeWindowId;
  }
}

/**
 * Manages docking positions and layouts for windows.
 */
export class WindowDockManager {
  /** @private @type {Map<string, string>} */
  #dockStates = new Map();

  /**
   * Docks a window to a specific position.
   * 
   * @param {string} id - Window ID.
   * @param {WindowDockPosition|string} position - Dock position.
   */
  dock(id, position) {
    this.#dockStates.set(id, position);
  }

  /**
   * Undocks a window (makes it floating).
   * 
   * @param {string} id - Window ID.
   */
  undock(id) {
    this.#dockStates.set(id, WindowDockPosition.FLOATING);
  }

  /**
   * Returns the dock position for a window.
   * 
   * @param {string} id - Window ID.
   * @returns {string} Dock position.
   */
  getDockPosition(id) {
    return this.#dockStates.get(id) || WindowDockPosition.FLOATING;
  }
}

/**
 * Manages overall window layouts (Grid, Dock, Split, Tabbed, Floating).
 */
export class WindowLayout {
  /** @type {WindowLayoutType|string} */
  type;
  /** @type {Object} */
  config;

  /**
   * Creates an instance of WindowLayout.
   * 
   * @param {Object} [config={}] - Layout configuration.
   */
  constructor(config = {}) {
    this.type = config.type || WindowLayoutType.DOCK;
    this.config = config.config || {};
  }
}

/**
 * Enterprise Window Registry implementing the Repository Pattern.
 */
export class WindowRegistry {
  /** @private @type {Map<string, Window>} */
  #windows = new Map();

  /**
   * Registers a window entity.
   * 
   * @param {Window} window - Window instance.
   * @returns {Window} Registered window.
   */
  add(window) {
    if (this.#windows.has(window.id)) {
      throw new WindowError(`Window with ID "${window.id}" already exists.`, 'DUPLICATE_ID');
    }
    this.#windows.set(window.id, window);
    return window;
  }

  /**
   * Removes a window by ID.
   * 
   * @param {string} id - Window ID.
   * @returns {boolean} True if removed.
   */
  remove(id) {
    return this.#windows.delete(id);
  }

  /**
   * Finds a window by ID.
   * 
   * @param {string} id - Window ID.
   * @returns {Window|null} Window instance or null.
   */
  find(id) {
    return this.#windows.get(id) || null;
  }

  /**
   * Returns all registered windows.
   * 
   * @returns {Window[]} Array of windows.
   */
  list() {
    return Array.from(this.#windows.values());
  }

  /**
   * Clears registry.
   */
  clear() {
    this.#windows.clear();
  }
}

/**
 * Represents the core Domain Model Entity for a window.
 */
export class Window {
  /** @type {string} */
  id;
  /** @type {string} */
  title;
  /** @type {string|null} */
  icon;
  /** @type {WindowState} */
  state;
  /** @type {{x: number, y: number, width: number, height: number}} */
  bounds;
  /** @type {string|null} */
  workspaceId;
  /** @type {number} */
  zIndex;
  /** @type {string|null} */
  parent;
  /** @type {string[]} */
  children;
  /** @type {Object} */
  metadata;

  /** @private @type {WindowManager} */
  #manager;
  /** @private @type {{x: number, y: number, width: number, height: number}} */
  #previousBounds;

  /**
   * Creates an instance of Window.
   * 
   * @param {Object} config - Window configuration.
   * @param {WindowManager} manager - WindowManager orchestrator reference.
   */
  constructor(config = {}, manager) {
    if (!config.id || typeof config.id !== 'string') {
      throw new WindowError('Window requires a valid non-empty string "id".', 'INVALID_ID');
    }
    if (!config.title || typeof config.title !== 'string') {
      throw new WindowError('Window requires a valid non-empty string "title".', 'INVALID_TITLE');
    }

    this.id = config.id;
    this.title = config.title;
    this.icon = config.icon || null;
    this.state = config.state || WindowState.CLOSED;
    this.bounds = config.bounds || { x: 0, y: 0, width: 800, height: 600 };
    this.workspaceId = config.workspaceId || null;
    this.zIndex = config.zIndex || 1000;
    this.parent = config.parent || null;
    this.children = Array.isArray(config.children) ? [...config.children] : [];
    this.metadata = config.metadata || {};

    this.#manager = manager;
    this.#previousBounds = { ...this.bounds };
  }

  /** Opens the window. */
  open() {
    this.state = WindowState.OPEN;
    this.#manager.notifyEvent(WindowEvents.OPENED, { window: this.toJSON() });
  }

  /** Closes the window. */
  close() {
    this.state = WindowState.CLOSED;
    this.#manager.notifyEvent(WindowEvents.CLOSED, { window: this.toJSON() });
  }

  /** Destroys the window completely. */
  destroy() {
    this.close();
    this.#manager.destroyWindow(this.id);
    this.#manager.notifyEvent(WindowEvents.DESTROYED, { id: this.id });
  }

  /** Focuses the window. */
  focus() {
    this.#manager.focusWindow(this.id);
    this.#manager.notifyEvent(WindowEvents.FOCUSED, { id: this.id });
  }

  /** Blurs the window. */
  blur() {
    this.#manager.notifyEvent(WindowEvents.BLURRED, { id: this.id });
  }

  /**
   * Moves the window to new coordinates.
   * 
   * @param {number} x - X coordinate.
   * @param {number} y - Y coordinate.
   */
  move(x, y) {
    this.bounds.x = x;
    this.bounds.y = y;
    this.#manager.notifyEvent(WindowEvents.MOVED, { id: this.id, bounds: this.bounds });
  }

  /**
   * Resizes the window.
   * 
   * @param {number} width - Width.
   * @param {number} height - Height.
   */
  resize(width, height) {
    this.bounds.width = Math.max(100, width);
    this.bounds.height = Math.max(100, height);
    this.#manager.notifyEvent(WindowEvents.RESIZED, { id: this.id, bounds: this.bounds });
  }

  /** Maximizes the window. */
  maximize() {
    this.#previousBounds = { ...this.bounds };
    this.state = WindowState.MAXIMIZED;
    this.#manager.notifyEvent(WindowEvents.MAXIMIZED, { id: this.id });
  }

  /** Minimizes the window. */
  minimize() {
    this.state = WindowState.MINIMIZED;
    this.#manager.notifyEvent(WindowEvents.MINIMIZED, { id: this.id });
  }

  /** Restores window from minimized/maximized state. */
  restore() {
    this.bounds = { ...this.#previousBounds };
    this.state = WindowState.OPEN;
    this.#manager.notifyEvent(WindowEvents.RESTORED, { id: this.id });
  }

  /** Toggles or sets fullscreen state. */
  fullscreen() {
    this.state = WindowState.FULLSCREEN;
    this.#manager.notifyEvent(WindowEvents.FULLSCREEN, { id: this.id });
  }

  /**
   * Docks the window.
   * 
   * @param {string} position - Dock position.
   */
  dock(position) {
    this.state = WindowState.DOCKED;
    this.#manager.dockWindow(this.id, position);
    this.#manager.notifyEvent(WindowEvents.DOCKED, { id: this.id, position });
  }

  /** Undocks the window. */
  undock() {
    this.state = WindowState.FLOATING;
    this.#manager.undockWindow(this.id);
    this.#manager.notifyEvent(WindowEvents.UNDOCKED, { id: this.id });
  }

  /** Brings window to front. */
  bringToFront() {
    this.zIndex = this.#manager.bringToFront(this.id);
  }

  /** Sends window to back. */
  sendToBack() {
    this.zIndex = this.#manager.sendToBack(this.id);
  }

  /**
   * Serializes window to plain JSON.
   * 
   * @returns {Object} Plain object.
   */
  toJSON() {
    return {
      id: this.id,
      title: this.title,
      icon: this.icon,
      state: this.state,
      bounds: this.bounds,
      workspaceId: this.workspaceId,
      zIndex: this.zIndex,
      parent: this.parent,
      children: this.children,
      metadata: this.metadata
    };
  }
}

/**
 * Enterprise Window Manager orchestrator coordinating registry, focus, z-index, docking, layout, and EventBus telemetry.
 */
export class WindowManager {
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {WindowRegistry} */
  #registry;
  /** @private @type {WindowZIndexManager} */
  #zIndexManager;
  /** @private @type {WindowFocusManager} */
  #focusManager;
  /** @private @type {WindowDockManager} */
  #dockManager;
  /** @private @type {WindowLayout} */
  #layout;
  /** @private @type {Object} */
  #logger;

  /**
   * Creates an instance of WindowManager.
   * 
   * @param {Object} config - Configuration dependencies.
   * @param {Object} config.eventBus - EventBus instance.
   * @param {Object} [config.logger=console] - Logger interface.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new WindowError('WindowManager requires an injected "eventBus".', 'MISSING_EVENT_BUS');
    }
    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;

    this.#registry = new WindowRegistry();
    this.#zIndexManager = new WindowZIndexManager();
    this.#focusManager = new WindowFocusManager();
    this.#dockManager = new WindowDockManager();
    this.#layout = new WindowLayout();
  }

  /**
   * Creates and registers a new window.
   * 
   * @param {Object} config - Window configuration.
   * @returns {Window} Created window instance.
   */
  create(config) {
    try {
      const window = new Window(config, this);
      this.#registry.add(window);
      this.#zIndexManager.bringToFront(window.id);
      window.zIndex = this.#zIndexManager.getZIndex(window.id);

      this.#eventBus.emit(WindowEvents.CREATED, { window: window.toJSON() }, 'WindowManager');
      return window;
    } catch (error) {
      this.#logger.error('[WindowManager] Window creation failed:', error);
      throw error;
    }
  }

  /**
   * Opens a window by ID.
   * 
   * @param {string} id - Window ID.
   * @returns {Window} Opened window.
   */
  open(id) {
    const window = this.#registry.find(id);
    if (!window) {
      throw new WindowError(`Window "${id}" not found.`, 'NOT_FOUND');
    }
    window.open();
    this.focusWindow(id);
    return window;
  }

  /**
   * Closes a window by ID.
   * 
   * @param {string} id - Window ID.
   */
  close(id) {
    const window = this.#registry.find(id);
    if (window) {
      window.close();
      if (this.#focusManager.getActiveWindowId() === id) {
        this.#focusManager.setActiveWindow(null);
      }
    }
  }

  /**
   * Destroys a window by ID.
   * 
   * @param {string} id - Window ID.
   */
  destroyWindow(id) {
    this.#zIndexManager.remove(id);
    this.#registry.remove(id);
  }

  /**
   * Focuses a window.
   * 
   * @param {string} id - Window ID.
   */
  focusWindow(id) {
    const window = this.#registry.find(id);
    if (window) {
      this.#focusManager.setActiveWindow(id);
      window.zIndex = this.#zIndexManager.getZIndex(id);
    }
  }

  /**
   * Brings window to front and updates z-index.
   * 
   * @param {string} id - Window ID.
   * @returns {number} New z-index.
   */
  bringToFront(id) {
    this.#zIndexManager.bringToFront(id);
    const window = this.#registry.find(id);
    if (window) {
      window.zIndex = this.#zIndexManager.getZIndex(id);
    }
    return this.#zIndexManager.getZIndex(id);
  }

  /**
   * Sends window to back and updates z-index.
   * 
   * @param {string} id - Window ID.
   * @returns {number} New z-index.
   */
  sendToBack(id) {
    this.#zIndexManager.sendToBack(id);
    const window = this.#registry.find(id);
    if (window) {
      window.zIndex = this.#zIndexManager.getZIndex(id);
    }
    return this.#zIndexManager.getZIndex(id);
  }

  /**
   * Docks a window.
   * 
   * @param {string} id - Window ID.
   * @param {string} position - Position.
   */
  dockWindow(id, position) {
    this.#dockManager.dock(id, position);
  }

  /**
   * Undocks a window.
   * 
   * @param {string} id - Window ID.
   */
  undockWindow(id) {
    this.#dockManager.undock(id);
  }

  /**
   * Notifies EventBus of window events.
   * 
   * @param {string} event - Event name.
   * @param {Object} payload - Event payload.
   */
  notifyEvent(event, payload) {
    this.#eventBus.emit(event, payload, 'WindowManager');
  }

  /**
   * Returns window registry instance.
   * 
   * @returns {WindowRegistry} Registry.
   */
  getRegistry() {
    return this.#registry;
  }
}
