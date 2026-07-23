/**
 * @fileoverview Enterprise Widget SDK module providing robust contracts, base classes,
 * lifecycle hooks, context injection, sandboxed permission validation, modular registry,
 * dynamic ES module loading, and factory instantiation for third-party dashboard widgets.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Widget SDK operations.
 */
export class WidgetSDKError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of WidgetSDKError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='WIDGET_SDK_ERROR'] - Error code.
   */
  constructor(message, code = 'WIDGET_SDK_ERROR') {
    super(message);
    this.name = 'WidgetSDKError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const WidgetPermissions = Object.freeze({
  STORAGE: 'storage',
  NETWORK: 'network',
  NOTIFICATIONS: 'notifications',
  COMMANDS: 'commands',
  CLIPBOARD: 'clipboard',
  FULLSCREEN: 'fullscreen',
  CAMERA: 'camera',
  MICROPHONE: 'microphone'
});

/**
 * @readonly
 * @enum {string}
 */
export const WidgetCapabilities = Object.freeze({
  RESIZABLE: 'Resizable',
  DRAGGABLE: 'Draggable',
  REALTIME: 'Realtime',
  OFFLINE: 'Offline',
  EXPORTABLE: 'Exportable',
  IMPORTABLE: 'Importable',
  SETTINGS: 'Settings'
});

/**
 * @readonly
 * @enum {string}
 */
export const WidgetEvents = Object.freeze({
  CREATED: 'widget:created',
  MOUNTED: 'widget:mounted',
  UPDATED: 'widget:updated',
  DESTROYED: 'widget:destroyed',
  ERROR: 'widget:error'
});

/**
 * Represents metadata configuration for a widget plugin or module.
 */
export class WidgetMetadata {
  /**
   * Unique identifier of the widget.
   * @type {string}
   */
  id;

  /**
   * Human-readable widget name.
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
   * Description of widget functionality.
   * @type {string}
   */
  description;

  /**
   * Category grouping.
   * @type {string}
   */
  category;

  /**
   * Icon identifier or URL.
   * @type {string|null}
   */
  icon;

  /**
   * Array of required permissions.
   * @type {string[]}
   */
  permissions;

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
   * Creates an instance of WidgetMetadata.
   * 
   * @param {Object} config - Metadata configuration object.
   * @param {string} config.id - Unique ID.
   * @param {string} config.name - Name.
   * @param {string} [config.version='1.0.0'] - Version.
   * @param {string} [config.author='Unknown'] - Author.
   * @param {string} [config.description=''] - Description.
   * @param {string} [config.category='General'] - Category.
   * @param {string|null} [config.icon=null] - Icon.
   * @param {string[]} [config.permissions=[]] - Permissions.
   * @param {string} [config.minimumFrameworkVersion='1.0.0'] - Min framework version.
   * @param {string[]} [config.capabilities=[]] - Capabilities.
   * @throws {WidgetSDKError} If validation fails.
   */
  constructor(config = {}) {
    if (!config || typeof config.id !== 'string' || config.id.trim() === '') {
      throw new WidgetSDKError('Widget metadata requires a valid non-empty string "id".', 'INVALID_METADATA_ID');
    }
    if (!config.name || typeof config.name !== 'string' || config.name.trim() === '') {
      throw new WidgetSDKError(`Widget "${config.id}" requires a valid non-empty string "name".`, 'INVALID_METADATA_NAME');
    }

    this.id = config.id;
    this.name = config.name;
    this.version = config.version || '1.0.0';
    this.author = config.author || 'Unknown';
    this.description = config.description || '';
    this.category = config.category || 'General';
    this.icon = config.icon || null;
    this.permissions = Array.isArray(config.permissions) ? config.permissions : [];
    this.minimumFrameworkVersion = config.minimumFrameworkVersion || '1.0.0';
    this.capabilities = Array.isArray(config.capabilities) ? config.capabilities : [];
  }

  /**
   * Serializes metadata to plain JSON object.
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
      category: this.category,
      icon: this.icon,
      permissions: this.permissions,
      minimumFrameworkVersion: this.minimumFrameworkVersion,
      capabilities: this.capabilities
    };
  }
}

/**
 * Encapsulates framework services injected into every widget instance.
 */
export class WidgetContext {
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {Object} */
  #dashboard;
  /** @private @type {Object} */
  #storage;
  /** @private @type {Object} */
  #theme;
  /** @private @type {Object} */
  #notification;
  /** @private @type {Object} */
  #websocket;
  /** @private @type {Object} */
  #commands;
  /** @private @type {Object} */
  #logger;

  /**
   * Creates an instance of WidgetContext.
   * 
   * @param {Object} config - Context dependencies.
   */
  constructor(config = {}) {
    this.#eventBus = config.eventBus || null;
    this.#dashboard = config.dashboard || null;
    this.#storage = config.storage || null;
    this.#theme = config.theme || null;
    this.#notification = config.notification || null;
    this.#websocket = config.websocket || null;
    this.#commands = config.commands || null;
    this.#logger = config.logger || console;
  }

  /** @returns {Object|null} */
  get eventBus() { return this.#eventBus; }
  /** @returns {Object|null} */
  get dashboard() { return this.#dashboard; }
  /** @returns {Object|null} */
  get storage() { return this.#storage; }
  /** @returns {Object|null} */
  get theme() { return this.#theme; }
  /** @returns {Object|null} */
  get notification() { return this.#notification; }
  /** @returns {Object|null} */
  get websocket() { return this.#websocket; }
  /** @returns {Object|null} */
  get commands() { return this.#commands; }
  /** @returns {Object} */
  get logger() { return this.#logger; }
}

/**
 * Validates widget metadata, permissions against security policies, and framework version compatibility.
 */
export class WidgetSandbox {
  /** @private @type {string} */
  #frameworkVersion;
  /** @private @type {Set<string>} */
  #allowedPermissions;

  /**
   * Creates an instance of WidgetSandbox.
   * 
   * @param {string} [frameworkVersion='1.0.0'] - Current framework version.
   * @param {string[]} [allowedPermissions=Object.values(WidgetPermissions)] - Permitted permissions set.
   */
  constructor(frameworkVersion = '1.0.0', allowedPermissions = Object.values(WidgetPermissions)) {
    this.#frameworkVersion = frameworkVersion;
    this.#allowedPermissions = new Set(allowedPermissions);
  }

  /**
   * Validates widget metadata against sandbox constraints.
   * 
   * @param {WidgetMetadata} metadata - Widget metadata.
   * @returns {boolean} True if validation passes.
   * @throws {WidgetSDKError} If compatibility or security validation fails.
   */
  validate(metadata) {
    if (!(metadata instanceof WidgetMetadata)) {
      throw new WidgetSDKError('Sandbox validation failed: Invalid WidgetMetadata instance.', 'SANDBOX_INVALID_METADATA');
    }

    if (this.#compareVersions(metadata.minimumFrameworkVersion, this.#frameworkVersion) > 0) {
      throw new WidgetSDKError(`Widget "${metadata.id}" requires framework version >= ${metadata.minimumFrameworkVersion}, but current is ${this.#frameworkVersion}.`, 'VERSION_INCOMPATIBLE');
    }

    for (const perm of metadata.permissions) {
      if (!this.#allowedPermissions.has(perm)) {
        throw new WidgetSDKError(`Widget "${metadata.id}" requests unauthorized permission: "${perm}".`, 'UNAUTHORIZED_PERMISSION');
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
 * Abstract Base Widget class providing the complete standard enterprise widget lifecycle.
 */
export class BaseWidget {
  /** @private @type {WidgetContext} */
  #context;
  /** @private @type {HTMLElement} */
  #container;
  /** @private @type {HTMLElement|null} */
  #element = null;
  /** @private @type {string} */
  #state = 'CREATED';

  /**
   * Creates an instance of BaseWidget.
   * 
   * @param {WidgetContext} context - Widget context.
   * @param {HTMLElement} container - DOM container element.
   * @throws {WidgetSDKError} If context or container is invalid.
   */
  constructor(context, container) {
    if (!(context instanceof WidgetContext)) {
      throw new WidgetSDKError('BaseWidget requires a valid WidgetContext instance.', 'INVALID_CONTEXT');
    }
    if (!(container instanceof HTMLElement)) {
      throw new WidgetSDKError('BaseWidget requires a valid HTMLElement container.', 'INVALID_CONTAINER');
    }
    this.#context = context;
    this.#container = container;
  }

  /** @returns {WidgetContext} */
  get context() { return this.#context; }
  /** @returns {HTMLElement} */
  get container() { return this.#container; }
  /** @returns {HTMLElement|null} */
  get element() { return this.#element; }
  /** @returns {string} */
  get state() { return this.#state; }

  /**
   * Sets the primary DOM element for the widget and appends to container.
   * 
   * @param {HTMLElement} el - Element.
   */
  setElement(el) {
    if (!(el instanceof HTMLElement)) {
      throw new WidgetSDKError('Widget element must be a valid HTMLElement.', 'INVALID_ELEMENT');
    }
    this.#element = el;
    this.#container.appendChild(el);
  }

  /** Lifecycle hook: Created */
  onCreate() {}

  /** Lifecycle hook: Mounted */
  onMount() { this.#state = 'MOUNTED'; }

  /** Lifecycle hook: Activated */
  onActivate() { this.#state = 'ACTIVE'; }

  /** Lifecycle hook: Deactivated */
  onDeactivate() { this.#state = 'INACTIVE'; }

  /** Lifecycle hook: Updated */
  onUpdate(props) {}

  /** Lifecycle hook: Resized */
  onResize(width, height) {}

  /** Lifecycle hook: Theme changed */
  onThemeChanged(theme) {}

  /** Lifecycle hook: Realtime message received */
  onRealtimeMessage(message) {}

  /** Lifecycle hook: Command invoked */
  onCommand(commandId, payload) {}

  /** Lifecycle hook: Paused */
  onPause() { this.#state = 'PAUSED'; }

  /** Lifecycle hook: Resumed */
  onResume() { this.#state = 'ACTIVE'; }

  /** Lifecycle hook: Destroyed */
  onDestroy() {
    if (this.#element && this.#element.parentNode) {
      this.#element.parentNode.removeChild(this.#element);
    }
    this.#state = 'DESTROYED';
  }
}

/**
 * Enterprise Widget Registry managing registration and lookup of widget definitions.
 */
export class WidgetRegistry {
  /** @private @type {Map<string, Object>} */
  #registry = new Map();

  /**
   * Registers a widget class with metadata.
   * 
   * @param {WidgetMetadata|Object} metadata - Metadata instance or config.
   * @param {Function} widgetClass - Widget class constructor extending BaseWidget.
   * @returns {WidgetMetadata} Registered metadata.
   * @throws {WidgetSDKError} If already registered or invalid class.
   */
  register(metadata, widgetClass) {
    const meta = metadata instanceof WidgetMetadata ? metadata : new WidgetMetadata(metadata);
    if (this.#registry.has(meta.id)) {
      throw new WidgetSDKError(`Widget with ID "${meta.id}" is already registered.`, 'DUPLICATE_REGISTRATION');
    }
    if (typeof widgetClass !== 'function') {
      throw new WidgetSDKError(`Widget constructor for "${meta.id}" must be a valid class.`, 'INVALID_WIDGET_CLASS');
    }

    this.#registry.set(meta.id, { metadata: meta, widgetClass });
    return meta;
  }

  /**
   * Unregisters a widget by ID.
   * 
   * @param {string} id - Widget ID.
   * @returns {boolean} True if successfully removed.
   */
  unregister(id) {
    return this.#registry.delete(id);
  }

  /**
   * Finds a registered widget entry by ID.
   * 
   * @param {string} id - Widget ID.
   * @returns {Object|null} Entry object { metadata, widgetClass } or null.
   */
  find(id) {
    return this.#registry.get(id) || null;
  }

  /**
   * Checks if a widget is registered.
   * 
   * @param {string} id - Widget ID.
   * @returns {boolean} True if exists.
   */
  exists(id) {
    return this.#registry.has(id);
  }

  /**
   * Lists all registered widget metadata objects.
   * 
   * @returns {WidgetMetadata[]} Array of metadata.
   */
  list() {
    return Array.from(this.#registry.values()).map(entry => entry.metadata);
  }
}

/**
 * Enterprise Widget Loader responsible for loading ES modules dynamically and registering them.
 */
export class WidgetLoader {
  /** @private @type {WidgetRegistry} */
  #registry;
  /** @private @type {WidgetSandbox} */
  #sandbox;

  /**
   * Creates an instance of WidgetLoader.
   * 
   * @param {WidgetRegistry} registry - Widget registry.
   * @param {WidgetSandbox} sandbox - Widget sandbox validator.
   */
  constructor(registry, sandbox) {
    if (!(registry instanceof WidgetRegistry)) {
      throw new WidgetSDKError('WidgetLoader requires a valid WidgetRegistry.', 'INVALID_REGISTRY');
    }
    if (!(sandbox instanceof WidgetSandbox)) {
      throw new WidgetSDKError('WidgetLoader requires a valid WidgetSandbox.', 'INVALID_SANDBOX');
    }
    this.#registry = registry;
    this.#sandbox = sandbox;
  }

  /**
   * Dynamically loads a widget ES module from a URL or package path.
   * 
   * @param {string} url - Module URL.
   * @returns {Promise<WidgetMetadata>} Registered metadata.
   * @throws {WidgetSDKError} If loading, export, or sandbox validation fails.
   */
  async loadModule(url) {
    if (!url || typeof url !== 'string') {
      throw new WidgetSDKError('loadModule requires a valid URL string.', 'INVALID_URL');
    }

    try {
      const module = await import(/* @vite-ignore */ url);
      const { metadata, default: widgetClass } = module;

      if (!metadata || !widgetClass) {
        throw new WidgetSDKError(`Module at "${url}" must export "metadata" and a default widget class.`, 'INVALID_MODULE_EXPORTS');
      }

      const meta = new WidgetMetadata(metadata);
      this.#sandbox.validate(meta);
      this.#registry.register(meta, widgetClass);
      return meta;
    } catch (error) {
      throw new WidgetSDKError(`Failed to load widget module from "${url}": ${error.message}`, 'MODULE_LOAD_FAILURE');
    }
  }
}

/**
 * Enterprise Widget Factory responsible for instantiating widgets with dependency injection and sandbox security checks.
 */
export class WidgetFactory {
  /** @private @type {WidgetRegistry} */
  #registry;
  /** @private @type {WidgetSandbox} */
  #sandbox;
  /** @private @type {Object|null} */
  #eventBus;

  /**
   * Creates an instance of WidgetFactory.
   * 
   * @param {WidgetRegistry} registry - Widget registry.
   * @param {WidgetSandbox} sandbox - Widget sandbox.
   * @param {Object} [eventBus=null] - EventBus instance.
   */
  constructor(registry, sandbox, eventBus = null) {
    if (!(registry instanceof WidgetRegistry)) {
      throw new WidgetSDKError('WidgetFactory requires a valid WidgetRegistry.', 'INVALID_REGISTRY');
    }
    if (!(sandbox instanceof WidgetSandbox)) {
      throw new WidgetSDKError('WidgetFactory requires a valid WidgetSandbox.', 'INVALID_SANDBOX');
    }
    this.#registry = registry;
    this.#sandbox = sandbox;
    this.#eventBus = eventBus;
  }

  /**
   * Creates and initializes a widget instance by ID.
   * 
   * @param {string} id - Widget ID.
   * @param {WidgetContext} context - Widget context.
   * @param {HTMLElement} container - DOM container element.
   * @returns {BaseWidget} Instantiated widget instance.
   * @throws {WidgetSDKError} If widget is not found or validation fails.
   */
  createWidget(id, context, container) {
    const entry = this.#registry.find(id);
    if (!entry) {
      throw new WidgetSDKError(`Widget ID "${id}" not found in registry.`, 'WIDGET_NOT_FOUND');
    }

    this.#sandbox.validate(entry.metadata);

    const WidgetClass = entry.widgetClass;
    const widget = new WidgetClass(context, container);

    if (!(widget instanceof BaseWidget)) {
      throw new WidgetSDKError(`Widget "${id}" must extend BaseWidget.`, 'INVALID_INHERITANCE');
    }

    widget.onCreate();
    if (this.#eventBus) {
      this.#eventBus.emit(WidgetEvents.CREATED, { id: entry.metadata.id }, 'WidgetFactory');
    }

    return widget;
  }
}
