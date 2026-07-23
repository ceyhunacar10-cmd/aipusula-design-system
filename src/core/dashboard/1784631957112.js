/**
 * @fileoverview Enterprise Dashboard Orchestrator module uniting EventBus, WidgetManager,
 * LayoutManager, StorageManager, ThemeManager, KeyboardManager, NotificationManager, WebSocketManager,
 * CommandRegistry, CommandExecutor, CommandHistory, and CommandPalette into a unified, modular architecture.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * @readonly
 * @enum {string}
 */
export const DashboardState = Object.freeze({
  CREATED: 'CREATED',
  INITIALIZING: 'INITIALIZING',
  READY: 'READY',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
  SHUTDOWN: 'SHUTDOWN',
  DESTROYED: 'DESTROYED'
});

/**
 * @readonly
 */
export const DashboardVersion = Object.freeze({
  VERSION: '1.0.0',
  CODENAME: 'AIPUSULA Enterprise'
});

/**
 * Custom enterprise error class for Dashboard orchestration failures.
 */
export class DashboardError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of DashboardError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='DASHBOARD_ERROR'] - Error code.
   */
  constructor(message, code = 'DASHBOARD_ERROR') {
    super(message);
    this.name = 'DashboardError';
    this.code = code;
  }
}

/**
 * Enterprise Dashboard orchestrator managing the full application lifecycle and coordinating framework services.
 */
export class Dashboard {
  /**
   * EventBus service instance.
   * @private
   * @type {Object}
   */
  #eventBus;

  /**
   * WidgetManager service instance.
   * @private
   * @type {Object}
   */
  #widgetManager;

  /**
   * LayoutManager service instance.
   * @private
   * @type {Object}
   */
  #layoutManager;

  /**
   * StorageManager service instance.
   * @private
   * @type {Object}
   */
  #storageManager;

  /**
   * ThemeManager service instance.
   * @private
   * @type {Object}
   */
  #themeManager;

  /**
   * KeyboardManager service instance.
   * @private
   * @type {Object}
   */
  #keyboardManager;

  /**
   * NotificationManager service instance.
   * @private
   * @type {Object}
   */
  #notificationManager;

  /**
   * WebSocketManager service instance.
   * @private
   * @type {Object}
   */
  #webSocketManager;

  /**
   * CommandExecutor service instance.
   * @private
   * @type {Object}
   */
  #commandExecutor;

  /**
   * CommandRegistry service instance.
   * @private
   * @type {Object}
   */
  #commandRegistry;

  /**
   * CommandHistory service instance.
   * @private
   * @type {Object}
   */
  #commandHistory;

  /**
   * CommandPalette service instance.
   * @private
   * @type {Object}
   */
  #commandPalette;

  /**
   * Logger interface.
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Current lifecycle state of the dashboard.
   * @private
   * @type {DashboardState}
   */
  #state = DashboardState.CREATED;

  /**
   * Creates an instance of Dashboard.
   * 
   * @param {Object} config - Dependency injection configuration object.
   * @param {Object} config.eventBus - EventBus instance.
   * @param {Object} config.widgetManager - WidgetManager instance.
   * @param {Object} config.layoutManager - LayoutManager instance.
   * @param {Object} config.storageManager - StorageManager instance.
   * @param {Object} config.themeManager - ThemeManager instance.
   * @param {Object} config.keyboardManager - KeyboardManager instance.
   * @param {Object} config.notificationManager - NotificationManager instance.
   * @param {Object} config.webSocketManager - WebSocketManager instance.
   * @param {Object} config.commandExecutor - CommandExecutor instance.
   * @param {Object} config.commandRegistry - CommandRegistry instance.
   * @param {Object} config.commandHistory - CommandHistory instance.
   * @param {Object} config.commandPalette - CommandPalette instance.
   * @param {Object} [config.logger=console] - Logger interface.
   * @throws {DashboardError} If mandatory services are missing.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new DashboardError('Initialization failed: "eventBus" is required.', 'MISSING_DEPENDENCY');
    }

    this.#eventBus = config.eventBus;
    this.#widgetManager = config.widgetManager || null;
    this.#layoutManager = config.layoutManager || null;
    this.#storageManager = config.storageManager || null;
    this.#themeManager = config.themeManager || null;
    this.#keyboardManager = config.keyboardManager || null;
    this.#notificationManager = config.notificationManager || null;
    this.#webSocketManager = config.webSocketManager || null;
    this.#commandExecutor = config.commandExecutor || null;
    this.#commandRegistry = config.commandRegistry || null;
    this.#commandHistory = config.commandHistory || null;
    this.#commandPalette = config.commandPalette || null;
    this.#logger = config.logger || console;

    this.#setState(DashboardState.CREATED);
    this.#eventBus.emit('dashboard:created', { version: DashboardVersion.VERSION }, 'Dashboard');
  }

  /**
   * Updates the internal dashboard state and emits telemetry.
   * 
   * @private
   * @param {DashboardState} newState - New lifecycle state.
   */
  #setState(newState) {
    this.#state = newState;
    const eventName = `dashboard:${newState.toLowerCase()}`;
    this.#eventBus.emit(eventName, { state: newState, timestamp: Date.now() }, 'Dashboard');
  }

  /**
   * Initializes all underlying subsystem modules.
   * 
   * @returns {Promise<void>} Resolves when initialization completes.
   */
  async initialize() {
    if (this.#state !== DashboardState.CREATED && this.#state !== DashboardState.SHUTDOWN) {
      return;
    }

    this.#setState(DashboardState.INITIALIZING);

    try {
      if (this.#themeManager && typeof this.#themeManager.initialize === 'function') {
        await this.#themeManager.initialize();
      }
      if (this.#notificationManager && typeof this.#notificationManager.initialize === 'function') {
        this.#notificationManager.initialize();
      }
      if (this.#keyboardManager && typeof this.#keyboardManager.initialize === 'function') {
        this.#keyboardManager.initialize();
      }
      if (this.#webSocketManager && typeof this.#webSocketManager.initialize === 'function') {
        this.#webSocketManager.initialize();
      }

      this.#setState(DashboardState.READY);
    } catch (error) {
      this.#logger.error('[Dashboard] Initialization failed:', error);
      throw new DashboardError(`Initialization error: ${error.message}`, 'INITIALIZATION_FAILED');
    }
  }

  /**
   * Boots the dashboard into a running state, restoring saved state and starting real-time connection.
   * 
   * @returns {Promise<void>} Resolves when boot completes.
   */
  async boot() {
    if (this.#state !== DashboardState.READY && this.#state !== DashboardState.PAUSED) {
      await this.initialize();
    }

    try {
      this.restore();
      if (this.#widgetManager && typeof this.#widgetManager.discoverDOMWidgets === 'function') {
        this.#widgetManager.discoverDOMWidgets();
      }

      this.#setState(DashboardState.RUNNING);
    } catch (error) {
      this.#logger.error('[Dashboard] Boot failed:', error);
      throw new DashboardError(`Boot error: ${error.message}`, 'BOOT_FAILED');
    }
  }

  /**
   * Shuts down the dashboard, persisting state and disconnecting services.
   */
  shutdown() {
    if (this.#state === DashboardState.SHUTDOWN || this.#state === DashboardState.DESTROYED) {
      return;
    }

    try {
      this.save();
      this.disconnectRealtime();

      if (this.#keyboardManager && typeof this.#keyboardManager.pause === 'function') {
        this.#keyboardManager.pause();
      }

      this.#setState(DashboardState.SHUTDOWN);
    } catch (error) {
      this.#logger.error('[Dashboard] Shutdown error:', error);
      throw new DashboardError(`Shutdown error: ${error.message}`, 'SHUTDOWN_FAILED');
    }
  }

  /**
   * Restarts the dashboard framework.
   * 
   * @returns {Promise<void>} Resolves when restart completes.
   */
  async restart() {
    this.shutdown();
    await this.boot();
  }

  /**
   * Saves dashboard state, layout, widgets, preferences, and theme through StorageManager.
   */
  save() {
    if (!this.#storageManager) return;

    try {
      if (this.#layoutManager && typeof this.#storageManager.saveLayout === 'function') {
        this.#storageManager.saveLayout(this.#layoutManager);
      }
      if (this.#widgetManager && typeof this.#storageManager.saveWidgets === 'function') {
        this.#storageManager.saveWidgets(this.#widgetManager);
      }
      if (this.#themeManager && typeof this.#storageManager.saveTheme === 'function') {
        const theme = this.#themeManager.getTheme();
        if (theme) this.#storageManager.saveTheme(theme.name);
      }
    } catch (error) {
      this.#logger.error('[Dashboard] Failed to save dashboard state:', error);
    }
  }

  /**
   * Restores dashboard state, layout, widgets, and theme from StorageManager.
   */
  restore() {
    if (!this.#storageManager) return;

    try {
      if (this.#widgetManager && typeof this.#storageManager.loadWidgets === 'function') {
        this.#storageManager.loadWidgets(this.#widgetManager);
      }
      if (this.#layoutManager && typeof this.#storageManager.loadLayout === 'function') {
        ['desktop', 'tablet', 'mobile'].forEach(bp => {
          this.#storageManager.loadLayout(this.#layoutManager, bp);
        });
      }
      if (this.#themeManager && typeof this.#storageManager.loadTheme === 'function') {
        const savedTheme = this.#storageManager.loadTheme();
        if (savedTheme) {
          const themeName = typeof savedTheme === 'string' ? savedTheme : savedTheme.mode;
          if (this.#themeManager.themeExists(themeName)) {
            this.#themeManager.setTheme(themeName);
          }
        }
      }
    } catch (error) {
      this.#logger.error('[Dashboard] Failed to restore dashboard state:', error);
    }
  }

  /**
   * Loads widgets (auto-discovering from DOM).
   * 
   * @param {ParentNode} [root=document] - Root element.
   * @returns {Object[]} Loaded widgets.
   */
  load(root = document) {
    if (this.#widgetManager && typeof this.#widgetManager.discoverDOMWidgets === 'function') {
      return this.#widgetManager.discoverDOMWidgets(root);
    }
    return [];
  }

  /**
   * Resets dashboard storage and state to factory defaults.
   */
  reset() {
    if (this.#storageManager && typeof this.#storageManager.clear === 'function') {
      this.#storageManager.clear();
    }
    if (this.#themeManager && typeof this.#themeManager.reset === 'function') {
      this.#themeManager.reset();
    }
    if (this.#widgetManager && typeof this.#widgetManager.destroyAll === 'function') {
      this.#widgetManager.destroyAll();
    }
  }

  /**
   * Registers a new widget.
   * 
   * @param {Object} config - Widget configuration.
   * @returns {Object} Registered widget instance.
   */
  registerWidget(config) {
    if (!this.#widgetManager) {
      throw new DashboardError('WidgetManager service is not available.', 'SERVICE_NOT_AVAILABLE');
    }
    return this.#widgetManager.registerWidget(config);
  }

  /**
   * Removes a widget by ID.
   * 
   * @param {string} id - Widget ID.
   * @returns {boolean} True if successfully removed.
   */
  removeWidget(id) {
    if (!this.#widgetManager) return false;
    return this.#widgetManager.destroyWidget(id);
  }

  /**
   * Registers a command into CommandRegistry.
   * 
   * @param {Object} config - Command configuration.
   * @returns {Object} Registered command instance.
   */
  registerCommand(config) {
    if (!this.#commandRegistry) {
      throw new DashboardError('CommandRegistry service is not available.', 'SERVICE_NOT_AVAILABLE');
    }
    return this.#commandRegistry.register(config);
  }

  /**
   * Executes a command via CommandExecutor.
   * 
   * @param {string} commandId - Command ID.
   * @param {Object} [context={}] - Execution context.
   * @returns {Promise<*>} Execution result.
   */
  async executeCommand(commandId, context = {}) {
    if (!this.#commandExecutor) {
      throw new DashboardError('CommandExecutor service is not available.', 'SERVICE_NOT_AVAILABLE');
    }
    return await this.#commandExecutor.execute(commandId, context);
  }

  /**
   * Registers a keyboard shortcut via KeyboardManager.
   * 
   * @param {Object} config - Shortcut configuration.
   * @returns {Object} Registered shortcut instance.
   */
  registerShortcut(config) {
    if (!this.#keyboardManager) {
      throw new DashboardError('KeyboardManager service is not available.', 'SERVICE_NOT_AVAILABLE');
    }
    return this.#keyboardManager.registerShortcut(config);
  }

  /**
   * Sets active theme via ThemeManager.
   * 
   * @param {string} name - Theme name.
   */
  setTheme(name) {
    if (!this.#themeManager) {
      throw new DashboardError('ThemeManager service is not available.', 'SERVICE_NOT_AVAILABLE');
    }
    this.#themeManager.setTheme(name);
  }

  /**
   * Returns current active theme definition.
   * 
   * @returns {Object|null} Theme definition or null.
   */
  getTheme() {
    if (!this.#themeManager) return null;
    return this.#themeManager.getTheme();
  }

  /**
   * Shows a notification via NotificationManager.
   * 
   * @param {Object} config - Notification configuration.
   * @returns {string} Notification ID.
   */
  showNotification(config) {
    if (!this.#notificationManager) {
      throw new DashboardError('NotificationManager service is not available.', 'SERVICE_NOT_AVAILABLE');
    }
    return this.#notificationManager.show(config);
  }

  /**
   * Connects real-time WebSocket connection.
   * 
   * @returns {Promise<void>} Resolves when connected.
   */
  async connectRealtime() {
    if (!this.#webSocketManager) {
      throw new DashboardError('WebSocketManager service is not available.', 'SERVICE_NOT_AVAILABLE');
    }
    await this.#webSocketManager.connect();
  }

  /**
   * Disconnects real-time WebSocket connection.
   */
  disconnectRealtime() {
    if (this.#webSocketManager && typeof this.#webSocketManager.disconnect === 'function') {
      this.#webSocketManager.disconnect();
    }
  }

  /**
   * Emits an event via EventBus.
   * 
   * @param {string} event - Event name.
   * @param {*} [data] - Event payload.
   * @param {string} [source='Dashboard'] - Event source.
   */
  emit(event, data, source = 'Dashboard') {
    this.#eventBus.emit(event, data, source);
  }

  /**
   * Subscribes a listener to an event topic via EventBus.
   * 
   * @param {string} event - Event name.
   * @param {Function} callback - Callback handler.
   * @returns {Function} Unsubscription function.
   */
  on(event, callback) {
    return this.#eventBus.on(event, callback);
  }

  /**
   * Unsubscribes a listener from an event topic via EventBus.
   * 
   * @param {string} event - Event name.
   * @param {Function} callback - Callback handler.
   */
  off(event, callback) {
    this.#eventBus.off(event, callback);
  }

  /**
   * Returns framework version information.
   * 
   * @returns {Object} Version details.
   */
  getVersion() {
    return { ...DashboardVersion };
  }

  /**
   * Returns a map or object containing all registered framework services.
   * 
   * @returns {Object} Services object.
   */
  getServices() {
    return {
      eventBus: this.#eventBus,
      widgetManager: this.#widgetManager,
      layoutManager: this.#layoutManager,
      storageManager: this.#storageManager,
      themeManager: this.#themeManager,
      keyboardManager: this.#keyboardManager,
      notificationManager: this.#notificationManager,
      webSocketManager: this.#webSocketManager,
      commandExecutor: this.#commandExecutor,
      commandRegistry: this.#commandRegistry,
      commandHistory: this.#commandHistory,
      commandPalette: this.#commandPalette
    };
  }

  /**
   * Completely destroys dashboard instance, services, and event listeners.
   */
  destroy() {
    this.shutdown();

    if (this.#widgetManager && typeof this.#widgetManager.destroyAll === 'function') {
      this.#widgetManager.destroyAll();
    }
    if (this.#keyboardManager && typeof this.#keyboardManager.destroy === 'function') {
      this.#keyboardManager.destroy();
    }
    if (this.#notificationManager && typeof this.#notificationManager.destroy === 'function') {
      this.#notificationManager.destroy();
    }
    if (this.#webSocketManager && typeof this.#webSocketManager.destroy === 'function') {
      this.#webSocketManager.destroy();
    }
    if (this.#commandPalette && typeof this.#commandPalette.destroy === 'function') {
      this.#commandPalette.destroy();
    }
    if (this.#themeManager && typeof this.#themeManager.destroy === 'function') {
      this.#themeManager.destroy();
    }
    if (this.#eventBus && typeof this.#eventBus.clear === 'function') {
      this.#eventBus.clear();
    }

    this.#setState(DashboardState.DESTROYED);
  }
}
