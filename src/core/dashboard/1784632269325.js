/**
 * @fileoverview Enterprise Extension API module serving as the official public facade for third-party extensions,
 * encapsulating internal framework services behind stable contracts, enforcing permission policies,
 * managing dynamic ES module loading, extension lifecycles, and EventBus telemetry.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Extension API operations.
 */
export class ExtensionError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of ExtensionError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='EXTENSION_ERROR'] - Error code.
   */
  constructor(message, code = 'EXTENSION_ERROR') {
    super(message);
    this.name = 'ExtensionError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const ExtensionPermissions = Object.freeze({
  WIDGETS: 'widgets',
  COMMANDS: 'commands',
  STORAGE: 'storage',
  NETWORK: 'network',
  NOTIFICATIONS: 'notifications',
  MENUS: 'menus',
  VIEWS: 'views',
  THEMES: 'themes',
  REALTIME: 'realtime'
});

/**
 * @readonly
 * @enum {string}
 */
export const ExtensionCapabilities = Object.freeze({
  PANELS: 'Panels',
  VIEWS: 'Views',
  MENUS: 'Menus',
  WIDGETS: 'Widgets',
  REALTIME: 'Realtime',
  COMMANDS: 'Commands',
  THEMES: 'Themes',
  STATUS_BAR: 'StatusBar',
  NOTIFICATIONS: 'Notifications'
});

/**
 * @readonly
 * @enum {string}
 */
export const ExtensionEvents = Object.freeze({
  LOADED: 'extension:loaded',
  ACTIVATED: 'extension:activated',
  DEACTIVATED: 'extension:deactivated',
  DISPOSED: 'extension:disposed',
  ERROR: 'extension:error'
});

/**
 * Represents the structured manifest configuration for an extension.
 */
export class ExtensionManifest {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {string} */
  version;
  /** @type {string} */
  author;
  /** @type {string} */
  publisher;
  /** @type {string|null} */
  homepage;
  /** @type {string} */
  license;
  /** @type {string[]} */
  permissions;
  /** @type {Object|string[]} */
  dependencies;
  /** @type {Object} */
  engines;
  /** @type {string[]} */
  categories;
  /** @type {string[]} */
  keywords;
  /** @type {string} */
  minimumFrameworkVersion;

  /**
   * Creates an instance of ExtensionManifest.
   * 
   * @param {Object} config - Manifest configuration object.
   * @throws {ExtensionError} If validation fails.
   */
  constructor(config = {}) {
    if (!config || typeof config.id !== 'string' || config.id.trim() === '') {
      throw new ExtensionError('Extension manifest requires a valid non-empty string "id".', 'INVALID_MANIFEST_ID');
    }
    if (!config.name || typeof config.name !== 'string' || config.name.trim() === '') {
      throw new ExtensionError(`Extension "${config.id}" requires a valid non-empty string "name".`, 'INVALID_MANIFEST_NAME');
    }
    if (!config.publisher || typeof config.publisher !== 'string' || config.publisher.trim() === '') {
      throw new ExtensionError(`Extension "${config.id}" requires a valid non-empty string "publisher".`, 'INVALID_MANIFEST_PUBLISHER');
    }

    this.id = config.id;
    this.name = config.name;
    this.version = config.version || '1.0.0';
    this.author = config.author || 'Unknown';
    this.publisher = config.publisher;
    this.homepage = config.homepage || null;
    this.license = config.license || 'MIT';
    this.permissions = Array.isArray(config.permissions) ? config.permissions : [];
    this.dependencies = config.dependencies || {};
    this.engines = config.engines || { framework: '>=1.0.0' };
    this.categories = Array.isArray(config.categories) ? config.categories : [];
    this.keywords = Array.isArray(config.keywords) ? config.keywords : [];
    this.minimumFrameworkVersion = config.minimumFrameworkVersion || '1.0.0';
  }

  /**
   * Serializes manifest to a plain JSON object.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      version: this.version,
      author: this.author,
      publisher: this.publisher,
      homepage: this.homepage,
      license: this.license,
      permissions: this.permissions,
      dependencies: this.dependencies,
      engines: this.engines,
      categories: this.categories,
      keywords: this.keywords,
      minimumFrameworkVersion: this.minimumFrameworkVersion
    };
  }
}

/**
 * Encapsulates public service interfaces exposed to extension contexts.
 */
export class ExtensionContext {
  /** @private @type {Object} */
  #dashboard;
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {Object} */
  #widgets;
  /** @private @type {Object} */
  #commands;
  /** @private @type {Object} */
  #storage;
  /** @private @type {Object} */
  #themes;
  /** @private @type {Object} */
  #notifications;
  /** @private @type {Object} */
  #keyboard;
  /** @private @type {Object} */
  #websocket;
  /** @private @type {Object} */
  #logger;

  /**
   * Creates an instance of ExtensionContext.
   * 
   * @param {Object} config - Context configuration dependencies.
   */
  constructor(config = {}) {
    this.#dashboard = config.dashboard || null;
    this.#eventBus = config.eventBus || null;
    this.#widgets = config.widgets || null;
    this.#commands = config.commands || null;
    this.#storage = config.storage || null;
    this.#themes = config.themes || null;
    this.#notifications = config.notifications || null;
    this.#keyboard = config.keyboard || null;
    this.#websocket = config.websocket || null;
    this.#logger = config.logger || console;
  }

  /** @returns {Object|null} */
  get dashboard() { return this.#dashboard; }
  /** @returns {Object|null} */
  get eventBus() { return this.#eventBus; }
  /** @returns {Object|null} */
  get widgets() { return this.#widgets; }
  /** @returns {Object|null} */
  get commands() { return this.#commands; }
  /** @returns {Object|null} */
  get storage() { return this.#storage; }
  /** @returns {Object|null} */
  get themes() { return this.#themes; }
  /** @returns {Object|null} */
  get notifications() { return this.#notifications; }
  /** @returns {Object|null} */
  get keyboard() { return this.#keyboard; }
  /** @returns {Object|null} */
  get websocket() { return this.#websocket; }
  /** @returns {Object} */
  get logger() { return this.#logger; }
}

/**
 * Official Public Facade (Extension API) enforcing permissions and delegating to internal framework services safely.
 */
export class ExtensionAPI {
  /** @private @type {ExtensionManifest} */
  #manifest;
  /** @private @type {ExtensionContext} */
  #context;
  /** @private @type {Set<string>} */
  #permissionsSet;
  /** @private @type {Array<Function>} */
  #disposables = [];
  /** @private @type {boolean} */
  #disposed = false;

  /**
   * Creates an instance of ExtensionAPI.
   * 
   * @param {ExtensionManifest} manifest - Extension manifest.
   * @param {ExtensionContext} context - Extension context.
   */
  constructor(manifest, context) {
    this.#manifest = manifest;
    this.#context = context;
    this.#permissionsSet = new Set(manifest.permissions);
  }

  /**
   * Asserts whether the extension holds a specific permission.
   * 
   * @private
   * @param {string} permission - Required permission.
   * @throws {ExtensionError} If permission is missing.
   */
  #assertPermission(permission) {
    if (this.#disposed) {
      throw new ExtensionError(`Extension "${this.#manifest.id}" has been disposed. API calls are prohibited.`, 'EXTENSION_DISPOSED');
    }
    if (!this.#permissionsSet.has(permission)) {
      throw new ExtensionError(`Extension "${this.#manifest.id}" lacks required permission: "${permission}".`, 'PERMISSION_DENIED');
    }
  }

  /**
   * Registers a cleanup disposable function.
   * 
   * @private
   * @param {Function} disposeFn - Cleanup callback.
   */
  #trackDisposable(disposeFn) {
    if (typeof disposeFn === 'function') {
      this.#disposables.push(disposeFn);
    }
  }

  /**
   * Registers a custom widget.
   * 
   * @param {Object} widgetConfig - Widget definition.
   * @returns {Object} Registered widget reference.
   */
  registerWidget(widgetConfig) {
    this.#assertPermission(ExtensionPermissions.WIDGETS);
    if (!this.#context.widgets || typeof this.#context.widgets.registerWidget !== 'function') {
      throw new ExtensionError('Widget service is not available.', 'SERVICE_UNAVAILABLE');
    }
    const registered = this.#context.widgets.registerWidget(widgetConfig);
    this.#trackDisposable(() => this.#context.widgets.destroyWidget(widgetConfig.id));
    return registered;
  }

  /**
   * Registers a command.
   * 
   * @param {Object} commandConfig - Command definition.
   * @returns {Object} Registered command reference.
   */
  registerCommand(commandConfig) {
    this.#assertPermission(ExtensionPermissions.COMMANDS);
    if (!this.#context.commands || typeof this.#context.commands.register !== 'function') {
      throw new ExtensionError('Command service is not available.', 'SERVICE_UNAVAILABLE');
    }
    const registered = this.#context.commands.register(commandConfig);
    this.#trackDisposable(() => this.#context.commands.unregister(commandConfig.id));
    return registered;
  }

  /**
   * Registers a theme definition.
   * 
   * @param {Object} themeConfig - Theme definition.
   * @returns {Object} Registered theme reference.
   */
  registerTheme(themeConfig) {
    this.#assertPermission(ExtensionPermissions.THEMES);
    if (!this.#context.themes || typeof this.#context.themes.registerTheme !== 'function') {
      throw new ExtensionError('Theme service is not available.', 'SERVICE_UNAVAILABLE');
    }
    const registered = this.#context.themes.registerTheme(themeConfig);
    this.#trackDisposable(() => this.#context.themes.unregisterTheme(themeConfig.name));
    return registered;
  }

  /**
   * Registers a keyboard shortcut.
   * 
   * @param {Object} shortcutConfig - Shortcut definition.
   * @returns {Object} Registered shortcut reference.
   */
  registerShortcut(shortcutConfig) {
    this.#assertPermission(ExtensionPermissions.COMMANDS);
    if (!this.#context.keyboard || typeof this.#context.keyboard.registerShortcut !== 'function') {
      throw new ExtensionError('Keyboard service is not available.', 'SERVICE_UNAVAILABLE');
    }
    const registered = this.#context.keyboard.registerShortcut(shortcutConfig);
    this.#trackDisposable(() => this.#context.keyboard.unregisterShortcut(shortcutConfig.id));
    return registered;
  }

  /**
   * Registers a menu contribution.
   * 
   * @param {Object} menuConfig - Menu configuration.
   * @returns {Object} Contribution reference.
   */
  registerMenu(menuConfig) {
    this.#assertPermission(ExtensionPermissions.MENUS);
    this.#context.logger.info(`[ExtensionAPI] Extension "${this.#manifest.id}" registered menu:`, menuConfig);
    return menuConfig;
  }

  /**
   * Registers a dashboard panel.
   * 
   * @param {Object} panelConfig - Panel configuration.
   * @returns {Object} Panel reference.
   */
  registerPanel(panelConfig) {
    this.#assertPermission(ExtensionPermissions.VIEWS);
    this.#context.logger.info(`[ExtensionAPI] Extension "${this.#manifest.id}" registered panel:`, panelConfig);
    return panelConfig;
  }

  /**
   * Registers a view contribution.
   * 
   * @param {Object} viewConfig - View configuration.
   * @returns {Object} View reference.
   */
  registerView(viewConfig) {
    this.#assertPermission(ExtensionPermissions.VIEWS);
    this.#context.logger.info(`[ExtensionAPI] Extension "${this.#manifest.id}" registered view:`, viewConfig);
    return viewConfig;
  }

  /**
   * Registers a status bar item.
   * 
   * @param {Object} itemConfig - Status bar item config.
   * @returns {Object} Status bar item reference.
   */
  registerStatusBarItem(itemConfig) {
    this.#assertPermission(ExtensionPermissions.NOTIFICATIONS);
    this.#context.logger.info(`[ExtensionAPI] Extension "${this.#manifest.id}" registered status bar item:`, itemConfig);
    return itemConfig;
  }

  /**
   * Registers a notification provider.
   * 
   * @param {Object} providerConfig - Provider config.
   * @returns {Object} Provider reference.
   */
  registerNotificationProvider(providerConfig) {
    this.#assertPermission(ExtensionPermissions.NOTIFICATIONS);
    this.#context.logger.info(`[ExtensionAPI] Extension "${this.#manifest.id}" registered notification provider:`, providerConfig);
    return providerConfig;
  }

  /**
   * Registers a real-time WebSocket channel subscription.
   * 
   * @param {string} channel - Channel name.
   * @param {Function} handler - Message handler.
   * @returns {Function} Unsubscription function.
   */
  registerRealtimeChannel(channel, handler) {
    this.#assertPermission(ExtensionPermissions.REALTIME);
    if (!this.#context.websocket || typeof this.#context.websocket.subscribe !== 'function') {
      throw new ExtensionError('WebSocket service is not available.', 'SERVICE_UNAVAILABLE');
    }
    const unsubscribe = this.#context.websocket.subscribe(channel, handler);
    this.#trackDisposable(unsubscribe);
    return unsubscribe;
  }

  /**
   * Disposes of all resources and registrations associated with this extension API instance.
   */
  dispose() {
    if (this.#disposed) return;
    for (const disposeFn of this.#disposables) {
      try {
        disposeFn();
      } catch (e) {
        this.#context.logger.error(`[ExtensionAPI] Error during disposal for extension "${this.#manifest.id}":`, e);
      }
    }
    this.#disposables = [];
    this.#disposed = true;
  }
}

/**
 * Abstract Base Extension class implementing standard extension lifecycle hooks.
 */
export class Extension {
  /** @private @type {ExtensionManifest} */
  #manifest;
  /** @private @type {ExtensionAPI} */
  #api;
  /** @private @type {string} */
  #state = 'CREATED';

  /**
   * Creates an instance of Extension.
   * 
   * @param {ExtensionManifest} manifest - Extension manifest.
   * @param {ExtensionAPI} api - Extension API facade.
   * @throws {ExtensionError} If arguments are invalid.
   */
  constructor(manifest, api) {
    if (!(manifest instanceof ExtensionManifest)) {
      throw new ExtensionError('Extension requires a valid ExtensionManifest.', 'INVALID_MANIFEST');
    }
    if (!(api instanceof ExtensionAPI)) {
      throw new ExtensionError('Extension requires a valid ExtensionAPI instance.', 'INVALID_API');
    }
    this.#manifest = manifest;
    this.#api = api;
  }

  /** @returns {ExtensionManifest} */
  get manifest() { return this.#manifest; }
  /** @returns {ExtensionAPI} */
  get api() { return this.#api; }
  /** @returns {string} */
  get state() { return this.#state; }

  /** Lifecycle hook: Load */
  onLoad() { this.#state = 'LOADED'; }

  /** Lifecycle hook: Activate */
  onActivate() { this.#state = 'ACTIVATED'; }

  /** Lifecycle hook: Deactivate */
  onDeactivate() {
    this.#api.dispose();
    this.#state = 'DEACTIVATED';
  }

  /** Lifecycle hook: Unload */
  onUnload() { this.#state = 'UNLOADED'; }
}

/**
 * Enterprise Extension Registry managing storage and lookups of registered extensions.
 */
export class ExtensionRegistry {
  /** @private @type {Map<string, Object>} */
  #registry = new Map();

  /**
   * Registers an extension entry.
   * 
   * @param {ExtensionManifest} manifest - Extension manifest.
   * @param {Function} extensionClass - Extension class constructor.
   * @param {Extension} [instance=null] - Instantiated extension.
   * @returns {ExtensionManifest} Registered manifest.
   * @throws {ExtensionError} If duplicate registration.
   */
  register(manifest, extensionClass, instance = null) {
    if (!(manifest instanceof ExtensionManifest)) {
      throw new ExtensionError('Registry requires a valid ExtensionManifest.', 'INVALID_MANIFEST');
    }
    if (this.#registry.has(manifest.id)) {
      throw new ExtensionError(`Extension with ID "${manifest.id}" is already registered.`, 'DUPLICATE_REGISTRATION');
    }
    if (typeof extensionClass !== 'function') {
      throw new ExtensionError(`Extension constructor for "${manifest.id}" must be a valid class.`, 'INVALID_CLASS');
    }

    this.#registry.set(manifest.id, { manifest, extensionClass, instance });
    return manifest;
  }

  /**
   * Unregisters an extension by ID.
   * 
   * @param {string} id - Extension ID.
   * @returns {boolean} True if successfully removed.
   */
  unregister(id) {
    return this.#registry.delete(id);
  }

  /**
   * Finds a registered extension entry by ID.
   * 
   * @param {string} id - Extension ID.
   * @returns {Object|null} Entry object { manifest, extensionClass, instance } or null.
   */
  find(id) {
    return this.#registry.get(id) || null;
  }

  /**
   * Checks if an extension is registered.
   * 
   * @param {string} id - Extension ID.
   * @returns {boolean} True if exists.
   */
  exists(id) {
    return this.#registry.has(id);
  }

  /**
   * Lists all registered extension manifests.
   * 
   * @returns {ExtensionManifest[]} Array of manifests.
   */
  list() {
    return Array.from(this.#registry.values()).map(entry => entry.manifest);
  }

  /**
   * Sets instance reference for an extension.
   * 
   * @param {string} id - Extension ID.
   * @param {Extension|null} instance - Extension instance.
   */
  setInstance(id, instance) {
    const entry = this.#registry.get(id);
    if (entry) {
      entry.instance = instance;
    }
  }
}

/**
 * Enterprise Extension Loader responsible for dynamic ES module importing.
 */
export class ExtensionLoader {
  /** @private @type {ExtensionRegistry} */
  #registry;

  /**
   * Creates an instance of ExtensionLoader.
   * 
   * @param {ExtensionRegistry} registry - Extension registry.
   */
  constructor(registry) {
    if (!(registry instanceof ExtensionRegistry)) {
      throw new ExtensionError('ExtensionLoader requires a valid ExtensionRegistry.', 'INVALID_REGISTRY');
    }
    this.#registry = registry;
  }

  /**
   * Dynamically loads an extension ES module from a URL or package path.
   * 
   * @param {string} url - Module URL.
   * @returns {Promise<ExtensionManifest>} Registered manifest.
   * @throws {ExtensionError} If loading fails.
   */
  async loadModule(url) {
    if (!url || typeof url !== 'string') {
      throw new ExtensionError('loadModule requires a valid URL string.', 'INVALID_URL');
    }

    try {
      const module = await import(/* @vite-ignore */ url);
      const { manifest, default: extensionClass } = module;

      if (!manifest || !extensionClass) {
        throw new ExtensionError(`Module at "${url}" must export "manifest" and a default extension class.`, 'INVALID_EXPORTS');
      }

      const mani = new ExtensionManifest(manifest);
      this.#registry.register(mani, extensionClass);
      return mani;
    } catch (error) {
      throw new ExtensionError(`Failed to load extension module from "${url}": ${error.message}`, 'MODULE_LOAD_FAILURE');
    }
  }
}

/**
 * Enterprise Extension Factory responsible for instantiating extensions with Facade API and Context injection.
 */
export class ExtensionFactory {
  /** @private @type {ExtensionRegistry} */
  #registry;

  /**
   * Creates an instance of ExtensionFactory.
   * 
   * @param {ExtensionRegistry} registry - Extension registry.
   */
  constructor(registry) {
    if (!(registry instanceof ExtensionRegistry)) {
      throw new ExtensionError('ExtensionFactory requires a valid ExtensionRegistry.', 'INVALID_REGISTRY');
    }
    this.#registry = registry;
  }

  /**
   * Creates and initializes an extension instance by ID.
   * 
   * @param {string} id - Extension ID.
   * @param {ExtensionContext} context - Extension context.
   * @returns {Extension} Instantiated extension.
   * @throws {ExtensionError} If extension not found.
   */
  createExtension(id, context) {
    const entry = this.#registry.find(id);
    if (!entry) {
      throw new ExtensionError(`Extension ID "${id}" not found in registry.`, 'EXTENSION_NOT_FOUND');
    }

    const api = new ExtensionAPI(entry.manifest, context);
    const ExtensionClass = entry.extensionClass;
    const extension = new ExtensionClass(entry.manifest, api);

    if (!(extension instanceof Extension)) {
      throw new ExtensionError(`Extension "${id}" must extend Extension base class.`, 'INVALID_INHERITANCE');
    }

    this.#registry.setInstance(id, extension);
    return extension;
  }
}
