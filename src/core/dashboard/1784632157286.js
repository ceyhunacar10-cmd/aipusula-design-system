/**
 * @fileoverview Enterprise-grade Plugin SDK module providing a complete third-party extension platform
 * with sandboxed execution, metadata validation, dependency resolution, dynamic ES module loading,
 * registry management, lifecycle orchestration, and EventBus telemetry.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Plugin SDK operations.
 */
export class PluginSDKError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of PluginSDKError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='PLUGIN_SDK_ERROR'] - Error code.
   */
  constructor(message, code = 'PLUGIN_SDK_ERROR') {
    super(message);
    this.name = 'PluginSDKError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const PluginPermissions = Object.freeze({
  WIDGETS: 'widgets',
  COMMANDS: 'commands',
  STORAGE: 'storage',
  NETWORK: 'network',
  NOTIFICATIONS: 'notifications',
  FILESYSTEM: 'filesystem',
  CLIPBOARD: 'clipboard'
});

/**
 * @readonly
 * @enum {string}
 */
export const PluginCapabilities = Object.freeze({
  WIDGET_PROVIDER: 'WidgetProvider',
  COMMAND_PROVIDER: 'CommandProvider',
  THEME_PROVIDER: 'ThemeProvider',
  REALTIME: 'Realtime',
  BACKGROUND_TASK: 'BackgroundTask',
  MENU_PROVIDER: 'MenuProvider'
});

/**
 * @readonly
 * @enum {string}
 */
export const PluginEvents = Object.freeze({
  INSTALLED: 'plugin:installed',
  ENABLED: 'plugin:enabled',
  DISABLED: 'plugin:disabled',
  UPDATED: 'plugin:updated',
  UNINSTALLED: 'plugin:uninstalled',
  ERROR: 'plugin:error'
});

/**
 * Represents metadata configuration for a plugin extension.
 */
export class PluginMetadata {
  /**
   * Unique identifier of the plugin.
   * @type {string}
   */
  id;

  /**
   * Human-readable plugin name.
   * @type {string}
   */
  name;

  /**
   * Semantic version string.
   * @type {string}
   */
  version;

  /**
   * Author name or organization.
   * @type {string}
   */
  author;

  /**
   * Description of plugin functionality.
   * @type {string}
   */
  description;

  /**
   * Homepage URL.
   * @type {string|null}
   */
  homepage;

  /**
   * Software license identifier.
   * @type {string}
   */
  license;

  /**
   * Array of required permissions.
   * @type {string[]}
   */
  permissions;

  /**
   * Map or array of plugin dependency IDs and version requirements.
   * @type {Object|string[]}
   */
  dependencies;

  /**
   * Minimum framework version required.
   * @type {string}
   */
  minimumFrameworkVersion;

  /**
   * Array of supported capabilities.
   * @type {string[]}
   */
  capabilities;

  /**
   * Creates an instance of PluginMetadata.
   * 
   * @param {Object} config - Metadata configuration object.
   * @param {string} config.id - Unique ID.
   * @param {string} config.name - Name.
   * @param {string} [config.version='1.0.0'] - Version.
   * @param {string} [config.author='Unknown'] - Author.
   * @param {string} [config.description=''] - Description.
   * @param {string|null} [config.homepage=null] - Homepage.
   * @param {string} [config.license='MIT'] - License.
   * @param {string[]} [config.permissions=[]] - Permissions.
   * @param {Object|string[]} [config.dependencies={}] - Dependencies.
   * @param {string} [config.minimumFrameworkVersion='1.0.0'] - Min framework version.
   * @param {string[]} [config.capabilities=[]] - Capabilities.
   * @throws {PluginSDKError} If validation fails.
   */
  constructor(config = {}) {
    if (!config || typeof config.id !== 'string' || config.id.trim() === '') {
      throw new PluginSDKError('Plugin metadata requires a valid non-empty string "id".', 'INVALID_METADATA_ID');
    }
    if (!config.name || typeof config.name !== 'string' || config.name.trim() === '') {
      throw new PluginSDKError(`Plugin "${config.id}" requires a valid non-empty string "name".`, 'INVALID_METADATA_NAME');
    }

    this.id = config.id;
    this.name = config.name;
    this.version = config.version || '1.0.0';
    this.author = config.author || 'Unknown';
    this.description = config.description || '';
    this.homepage = config.homepage || null;
    this.license = config.license || 'MIT';
    this.permissions = Array.isArray(config.permissions) ? config.permissions : [];
    this.dependencies = config.dependencies || {};
    this.minimumFrameworkVersion = config.minimumFrameworkVersion || '1.0.0';
    this.capabilities = Array.isArray(config.capabilities) ? config.capabilities : [];
  }

  /**
   * Serializes metadata to a plain JSON object.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      version: this.version,
      author: this.author,
      description: this.description,
      homepage: this.homepage,
      license: this.license,
      permissions: this.permissions,
      dependencies: this.dependencies,
      minimumFrameworkVersion: this.minimumFrameworkVersion,
      capabilities: this.capabilities
    };
  }
}

/**
 * Encapsulates framework services injected into every plugin instance.
 */
export class PluginContext {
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
  #theme;
  /** @private @type {Object} */
  #notifications;
  /** @private @type {Object} */
  #websocket;
  /** @private @type {Object} */
  #logger;

  /**
   * Creates an instance of PluginContext.
   * 
   * @param {Object} config - Context dependencies.
   */
  constructor(config = {}) {
    this.#dashboard = config.dashboard || null;
    this.#eventBus = config.eventBus || null;
    this.#widgets = config.widgets || null;
    this.#commands = config.commands || null;
    this.#storage = config.storage || null;
    this.#theme = config.theme || null;
    this.#notifications = config.notifications || null;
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
  get theme() { return this.#theme; }
  /** @returns {Object|null} */
  get notifications() { return this.#notifications; }
  /** @returns {Object|null} */
  get websocket() { return this.#websocket; }
  /** @returns {Object} */
  get logger() { return this.#logger; }
}

/**
 * Validates plugin metadata, permissions against security policies, dependencies, and framework compatibility.
 */
export class PluginSandbox {
  /** @private @type {string} */
  #frameworkVersion;
  /** @private @type {Set<string>} */
  #allowedPermissions;

  /**
   * Creates an instance of PluginSandbox.
   * 
   * @param {string} [frameworkVersion='1.0.0'] - Current framework version.
   * @param {string[]} [allowedPermissions=Object.values(PluginPermissions)] - Permitted permissions set.
   */
  constructor(frameworkVersion = '1.0.0', allowedPermissions = Object.values(PluginPermissions)) {
    this.#frameworkVersion = frameworkVersion;
    this.#allowedPermissions = new Set(allowedPermissions);
  }

  /**
   * Validates plugin metadata against security and compatibility constraints.
   * 
   * @param {PluginMetadata} metadata - Plugin metadata.
   * @param {Function} [existsCheckFn] - Optional function to check if dependency exists.
   * @returns {boolean} True if validation passes.
   * @throws {PluginSDKError} If compatibility or security validation fails.
   */
  validate(metadata, existsCheckFn = null) {
    if (!(metadata instanceof PluginMetadata)) {
      throw new PluginSDKError('Sandbox validation failed: Invalid PluginMetadata instance.', 'SANDBOX_INVALID_METADATA');
    }

    if (this.#compareVersions(metadata.minimumFrameworkVersion, this.#frameworkVersion) > 0) {
      throw new PluginSDKError(`Plugin "${metadata.id}" requires framework version >= ${metadata.minimumFrameworkVersion}, but current is ${this.#frameworkVersion}.`, 'VERSION_INCOMPATIBLE');
    }

    for (const perm of metadata.permissions) {
      if (!this.#allowedPermissions.has(perm)) {
        throw new PluginSDKError(`Plugin "${metadata.id}" requests unauthorized permission: "${perm}".`, 'UNAUTHORIZED_PERMISSION');
      }
    }

    if (metadata.dependencies && existsCheckFn) {
      const depKeys = Array.isArray(metadata.dependencies) ? metadata.dependencies : Object.keys(metadata.dependencies);
      for (const depId of depKeys) {
        if (!existsCheckFn(depId)) {
          throw new PluginSDKError(`Plugin "${metadata.id}" missing required dependency: "${depId}".`, 'MISSING_DEPENDENCY');
        }
      }
    }

    return true;
  }

  /**
   * Compares two semantic version strings.
   * 
   * @private
   * @param {string} v1 - Version 1.
   * @param {string} v2 - Version 2.
   * @returns {number} 1 if v1 > v2, -1 if v1 < v2, 0 if equal.
   */
  #compareVersions(v1, v2) {
    const p1 = v1.split('.').map(Number);
    const p2 = v2.split('.').map(Number);
    for (let i = 0; i < Math.max(p1.length, p2.length); i++) {
      const n1 = p1[i] || 0;
      const n2 = p2[i] || 0;
      if (n1 > n2) return 1;
      if (n1 < n2) return -1;
    }
    return 0;
  }
}

/**
 * Abstract Base Plugin class providing the complete standard enterprise plugin lifecycle.
 */
export class BasePlugin {
  /** @private @type {PluginContext} */
  #context;
  /** @private @type {PluginMetadata} */
  #metadata;
  /** @private @type {string} */
  #state = 'CREATED';

  /**
   * Creates an instance of BasePlugin.
   * 
   * @param {PluginContext} context - Plugin context.
   * @param {PluginMetadata} metadata - Plugin metadata.
   * @throws {PluginSDKError} If context or metadata is invalid.
   */
  constructor(context, metadata) {
    if (!(context instanceof PluginContext)) {
      throw new PluginSDKError('BasePlugin requires a valid PluginContext instance.', 'INVALID_CONTEXT');
    }
    if (!(metadata instanceof PluginMetadata)) {
      throw new PluginSDKError('BasePlugin requires a valid PluginMetadata instance.', 'INVALID_METADATA');
    }
    this.#context = context;
    this.#metadata = metadata;
  }

  /** @returns {PluginContext} */
  get context() { return this.#context; }
  /** @returns {PluginMetadata} */
  get metadata() { return this.#metadata; }
  /** @returns {string} */
  get state() { return this.#state; }

  /** Lifecycle hook: Installed */
  onInstall() { this.#state = 'INSTALLED'; }

  /** Lifecycle hook: Enabled */
  onEnable() { this.#state = 'ENABLED'; }

  /** Lifecycle hook: Disabled */
  onDisable() { this.#state = 'DISABLED'; }

  /** Lifecycle hook: Updated */
  onUpdate(oldVersion, newVersion) { this.#state = 'UPDATED'; }

  /** Lifecycle hook: Uninstalled */
  onUninstall() { this.#state = 'UNINSTALLED'; }

  /** Lifecycle hook: Destroyed */
  onDestroy() { this.#state = 'DESTROYED'; }
}

/**
 * Enterprise Plugin Registry managing registration, duplication checks, and lookups.
 */
export class PluginRegistry {
  /** @private @type {Map<string, Object>} */
  #registry = new Map();

  /**
   * Registers a plugin definition entry.
   * 
   * @param {PluginMetadata} metadata - Plugin metadata.
   * @param {Function} pluginClass - Plugin class constructor extending BasePlugin.
   * @param {BasePlugin} [instance=null] - Instantiated plugin instance.
   * @returns {PluginMetadata} Registered metadata.
   * @throws {PluginSDKError} If already registered or invalid parameters.
   */
  register(metadata, pluginClass, instance = null) {
    if (!(metadata instanceof PluginMetadata)) {
      throw new PluginSDKError('Registry requires a valid PluginMetadata instance.', 'INVALID_METADATA');
    }
    if (this.#registry.has(metadata.id)) {
      throw new PluginSDKError(`Plugin with ID "${metadata.id}" is already registered.`, 'DUPLICATE_REGISTRATION');
    }
    if (typeof pluginClass !== 'function') {
      throw new PluginSDKError(`Plugin constructor for "${metadata.id}" must be a valid class.`, 'INVALID_PLUGIN_CLASS');
    }

    this.#registry.set(metadata.id, { metadata, pluginClass, instance });
    return metadata;
  }

  /**
   * Unregisters a plugin by ID.
   * 
   * @param {string} id - Plugin ID.
   * @returns {boolean} True if successfully removed.
   */
  unregister(id) {
    return this.#registry.delete(id);
  }

  /**
   * Finds a registered plugin entry by ID.
   * 
   * @param {string} id - Plugin ID.
   * @returns {Object|null} Entry object { metadata, pluginClass, instance } or null.
   */
  find(id) {
    return this.#registry.get(id) || null;
  }

  /**
   * Checks if a plugin is registered.
   * 
   * @param {string} id - Plugin ID.
   * @returns {boolean} True if exists.
   */
  exists(id) {
    return this.#registry.has(id);
  }

  /**
   * Lists all registered plugin metadata objects.
   * 
   * @returns {PluginMetadata[]} Array of metadata.
   */
  list() {
    return Array.from(this.#registry.values()).map(entry => entry.metadata);
  }

  /**
   * Updates instance reference for a registered plugin.
   * 
   * @param {string} id - Plugin ID.
   * @param {BasePlugin|null} instance - Plugin instance.
   */
  setInstance(id, instance) {
    const entry = this.#registry.get(id);
    if (entry) {
      entry.instance = instance;
    }
  }
}

/**
 * Enterprise Plugin Loader responsible for loading ES modules dynamically via import().
 */
export class PluginLoader {
  /** @private @type {PluginRegistry} */
  #registry;
  /** @private @type {PluginSandbox} */
  #sandbox;

  /**
   * Creates an instance of PluginLoader.
   * 
   * @param {PluginRegistry} registry - Plugin registry.
   * @param {PluginSandbox} sandbox - Plugin sandbox validator.
   */
  constructor(registry, sandbox) {
    if (!(registry instanceof PluginRegistry)) {
      throw new PluginSDKError('PluginLoader requires a valid PluginRegistry.', 'INVALID_REGISTRY');
    }
    if (!(sandbox instanceof PluginSandbox)) {
      throw new PluginSDKError('PluginLoader requires a valid PluginSandbox.', 'INVALID_SANDBOX');
    }
    this.#registry = registry;
    this.#sandbox = sandbox;
  }

  /**
   * Dynamically loads a plugin ES module from a URL or package path.
   * 
   * @param {string} url - Module URL.
   * @returns {Promise<PluginMetadata>} Registered metadata.
   * @throws {PluginSDKError} If loading, export, or sandbox validation fails.
   */
  async loadModule(url) {
    if (!url || typeof url !== 'string') {
      throw new PluginSDKError('loadModule requires a valid URL string.', 'INVALID_URL');
    }

    try {
      const module = await import(/* @vite-ignore */ url);
      const { metadata, default: pluginClass } = module;

      if (!metadata || !pluginClass) {
        throw new PluginSDKError(`Module at "${url}" must export "metadata" and a default plugin class.`, 'INVALID_MODULE_EXPORTS');
      }

      const meta = new PluginMetadata(metadata);
      this.#sandbox.validate(meta, (depId) => this.#registry.exists(depId));
      this.#registry.register(meta, pluginClass);
      return meta;
    } catch (error) {
      throw new PluginSDKError(`Failed to load plugin module from "${url}": ${error.message}`, 'MODULE_LOAD_FAILURE');
    }
  }
}

/**
 * Enterprise Plugin Factory responsible for instantiating plugins with dependency injection and security checks.
 */
export class PluginFactory {
  /** @private @type {PluginRegistry} */
  #registry;
  /** @private @type {PluginSandbox} */
  #sandbox;

  /**
   * Creates an instance of PluginFactory.
   * 
   * @param {PluginRegistry} registry - Plugin registry.
   * @param {PluginSandbox} sandbox - Plugin sandbox.
   */
  constructor(registry, sandbox) {
    if (!(registry instanceof PluginRegistry)) {
      throw new PluginSDKError('PluginFactory requires a valid PluginRegistry.', 'INVALID_REGISTRY');
    }
    if (!(sandbox instanceof PluginSandbox)) {
      throw new PluginSDKError('PluginFactory requires a valid PluginSandbox.', 'INVALID_SANDBOX');
    }
    this.#registry = registry;
    this.#sandbox = sandbox;
  }

  /**
   * Instantiates a registered plugin by ID.
   * 
   * @param {string} id - Plugin ID.
   * @param {PluginContext} context - Plugin context.
   * @returns {BasePlugin} Instantiated plugin instance.
   * @throws {PluginSDKError} If plugin not found or validation fails.
   */
  createPlugin(id, context) {
    const entry = this.#registry.find(id);
    if (!entry) {
      throw new PluginSDKError(`Plugin ID "${id}" not found in registry.`, 'PLUGIN_NOT_FOUND');
    }

    this.#sandbox.validate(entry.metadata, (depId) => this.#registry.exists(depId));

    const PluginClass = entry.pluginClass;
    const plugin = new PluginClass(context, entry.metadata);

    if (!(plugin instanceof BasePlugin)) {
      throw new PluginSDKError(`Plugin "${id}" must extend BasePlugin.`, 'INVALID_INHERITANCE');
    }

    this.#registry.setInstance(id, plugin);
    return plugin;
  }
}

/**
 * Enterprise Plugin Manager orchestrating the full installation, enabling, disabling, updating,
 * and uninstallation lifecycle for all plugins, integrating with EventBus telemetry.
 */
export class PluginManager {
  /** @private @type {PluginRegistry} */
  #registry;
  /** @private @type {PluginLoader} */
  #loader;
  /** @private @type {PluginFactory} */
  #factory;
  /** @private @type {PluginContext} */
  #context;
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {Object} */
  #logger;

  /**
   * Creates an instance of PluginManager.
   * 
   * @param {Object} config - Configuration object.
   * @param {PluginRegistry} config.registry - Plugin registry.
   * @param {PluginLoader} config.loader - Plugin loader.
   * @param {PluginFactory} config.factory - Plugin factory.
   * @param {PluginContext} config.context - Plugin context.
   * @param {Object} config.eventBus - EventBus instance.
   * @param {Object} [config.logger=console] - Logger interface.
   * @throws {PluginSDKError} If required dependencies are missing.
   */
  constructor(config = {}) {
    if (!config.registry || !config.loader || !config.factory || !config.context || !config.eventBus) {
      throw new PluginSDKError('Initialization failed: Missing required dependencies for PluginManager.', 'MISSING_DEPENDENCIES');
    }

    this.#registry = config.registry;
    this.#loader = config.loader;
    this.#factory = config.factory;
    this.#context = config.context;
    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;
  }

  /**
   * Installs a plugin from a module URL or registers a class directly.
   * 
   * @param {string|Function} urlOrClass - Module URL string or plugin class.
   * @param {PluginMetadata|Object} [metadata] - Required if registering class directly.
   * @returns {Promise<PluginMetadata>} Installed plugin metadata.
   */
  async install(urlOrClass, metadata = null) {
    try {
      let meta;
      if (typeof urlOrClass === 'string') {
        meta = await this.#loader.loadModule(urlOrClass);
      } else if (typeof urlOrClass === 'function' && metadata) {
        meta = metadata instanceof PluginMetadata ? metadata : new PluginMetadata(metadata);
        this.#registry.register(meta, urlOrClass);
      } else {
        throw new PluginSDKError('Invalid install parameters.', 'INVALID_INSTALL_PARAMS');
      }

      const entry = this.#registry.find(meta.id);
      if (entry && !entry.instance) {
        const plugin = this.#factory.createPlugin(meta.id, this.#context);
        plugin.onInstall();
      }

      this.#eventBus.emit(PluginEvents.INSTALLED, { plugin: meta.toJSON() }, 'PluginManager');
      return meta;
    } catch (error) {
      this.#logger.error('[PluginManager] Installation failed:', error);
      this.#eventBus.emit(PluginEvents.ERROR, { action: 'install', error: error.message }, 'PluginManager');
      throw error;
    }
  }

  /**
   * Enables an installed plugin by ID.
   * 
   * @param {string} id - Plugin ID.
   */
  enable(id) {
    try {
      const entry = this.#registry.find(id);
      if (!entry) {
        throw new PluginSDKError(`Plugin "${id}" not found for enabling.`, 'PLUGIN_NOT_FOUND');
      }

      let plugin = entry.instance;
      if (!plugin) {
        plugin = this.#factory.createPlugin(id, this.#context);
      }

      plugin.onEnable();
      this.#eventBus.emit(PluginEvents.ENABLED, { id }, 'PluginManager');
    } catch (error) {
      this.#logger.error(`[PluginManager] Failed to enable plugin "${id}":`, error);
      this.#eventBus.emit(PluginEvents.ERROR, { action: 'enable', id, error: error.message }, 'PluginManager');
      throw error;
    }
  }

  /**
   * Disables an active plugin by ID.
   * 
   * @param {string} id - Plugin ID.
   */
  disable(id) {
    try {
      const entry = this.#registry.find(id);
      if (!entry || !entry.instance) {
        return;
      }

      entry.instance.onDisable();
      this.#eventBus.emit(PluginEvents.DISABLED, { id }, 'PluginManager');
    } catch (error) {
      this.#logger.error(`[PluginManager] Failed to disable plugin "${id}":`, error);
      this.#eventBus.emit(PluginEvents.ERROR, { action: 'disable', id, error: error.message }, 'PluginManager');
      throw error;
    }
  }

  /**
   * Updates an existing plugin with a new module or class.
   * 
   * @param {string} id - Plugin ID.
   * @param {string|Function} newUrlOrClass - New module URL or plugin class.
   * @returns {Promise<PluginMetadata>} Updated metadata.
   */
  async update(id, newUrlOrClass) {
    try {
      const entry = this.#registry.find(id);
      if (!entry) {
        throw new PluginSDKError(`Plugin "${id}" not found for update.`, 'PLUGIN_NOT_FOUND');
      }

      const oldVersion = entry.metadata.version;
      this.disable(id);
      this.#registry.unregister(id);

      const newMeta = await this.install(newUrlOrClass);
      if (entry.instance && typeof entry.instance.onUpdate === 'function') {
        entry.instance.onUpdate(oldVersion, newMeta.version);
      }

      this.#eventBus.emit(PluginEvents.UPDATED, { id, version: newMeta.version }, 'PluginManager');
      return newMeta;
    } catch (error) {
      this.#logger.error(`[PluginManager] Failed to update plugin "${id}":`, error);
      this.#eventBus.emit(PluginEvents.ERROR, { action: 'update', id, error: error.message }, 'PluginManager');
      throw error;
    }
  }

  /**
   * Uninstalls and destroys a plugin completely by ID.
   * 
   * @param {string} id - Plugin ID.
   */
  uninstall(id) {
    try {
      const entry = this.#registry.find(id);
      if (!entry) return;

      if (entry.instance) {
        if (typeof entry.instance.onUninstall === 'function') entry.instance.onUninstall();
        if (typeof entry.instance.onDestroy === 'function') entry.instance.onDestroy();
      }

      this.#registry.unregister(id);
      this.#eventBus.emit(PluginEvents.UNINSTALLED, { id }, 'PluginManager');
    } catch (error) {
      this.#logger.error(`[PluginManager] Failed to uninstall plugin "${id}":`, error);
      this.#eventBus.emit(PluginEvents.ERROR, { action: 'uninstall', id, error: error.message }, 'PluginManager');
      throw error;
    }
  }
}
