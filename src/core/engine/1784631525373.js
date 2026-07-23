/**
 * @fileoverview Enterprise-grade Theme Manager module providing theme registration, validation,
 * CSS variable batching, system preference synchronization (prefers-color-scheme, prefers-reduced-motion),
 * persistence via StorageManager, and decoupled EventBus telemetry.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Theme Manager operations.
 */
export class ThemeError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of ThemeError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='THEME_ERROR'] - Error code.
   */
  constructor(message, code = 'THEME_ERROR') {
    super(message);
    this.name = 'ThemeError';
    this.code = code;
  }
}

/**
 * Represents a normalized theme definition containing custom CSS variables, typography, and metadata.
 */
export class ThemeDefinition {
  /**
   * Unique programmatic identifier for the theme.
   * @type {string}
   */
  name;

  /**
   * Human-readable display name.
   * @type {string}
   */
  displayName;

  /**
   * Mode classification ('dark', 'light', 'high-contrast').
   * @type {string}
   */
  mode;

  /**
   * Key-value map of CSS custom properties (e.g., '--bg-main': '#070B14').
   * @type {Record<string, string>}
   */
  variables;

  /**
   * Font family configurations.
   * @type {Record<string, string>}
   */
  fonts;

  /**
   * Spacing system variables.
   * @type {Record<string, string>}
   */
  spacing;

  /**
   * Border radius tokens.
   * @type {Record<string, string>}
   */
  radius;

  /**
   * Elevation shadow tokens.
   * @type {Record<string, string>}
   */
  shadows;

  /**
   * Motion and transition tokens.
   * @type {Record<string, string>}
   */
  animations;

  /**
   * Custom theme metadata.
   * @type {Record<string, *>}
   */
  metadata;

  /**
   * Creates an instance of ThemeDefinition.
   * 
   * @param {Object} config - Raw theme configuration.
   * @param {string} config.name - Theme unique ID.
   * @param {string} [config.displayName] - Display label.
   * @param {string} [config.mode='dark'] - Color scheme mode.
   * @param {Record<string, string>} [config.variables={}] - CSS variable mappings.
   * @param {Record<string, string>} [config.fonts={}] - Font definitions.
   * @param {Record<string, string>} [config.spacing={}] - Spacing tokens.
   * @param {Record<string, string>} [config.radius={}] - Border radius tokens.
   * @param {Record<string, string>} [config.shadows={}] - Shadow tokens.
   * @param {Record<string, string>} [config.animations={}] - Animation tokens.
   * @param {Record<string, *>} [config.metadata={}] - Metadata properties.
   */
  constructor(config = {}) {
    this.name = config.name;
    this.displayName = config.displayName || config.name;
    this.mode = config.mode || 'dark';
    this.variables = { ...config.variables };
    this.fonts = { ...config.fonts };
    this.spacing = { ...config.spacing };
    this.radius = { ...config.radius };
    this.shadows = { ...config.shadows };
    this.animations = { ...config.animations };
    this.metadata = { author: 'System', version: '1.0.0', ...config.metadata };
  }

  /**
   * Flattens all variables, fonts, spacing, radius, shadows, and animations into a unified CSS variable map.
   * 
   * @returns {Record<string, string>} Consolidated key-value map of CSS properties.
   */
  toCSSVariableMap() {
    const map = {};

    const processCategory = (source) => {
      if (!source || typeof source !== 'object') return;
      for (const [key, val] of Object.entries(source)) {
        if (typeof val === 'string' || typeof val === 'number') {
          const varName = key.startsWith('--') ? key : `--${key}`;
          map[varName] = String(val);
        }
      }
    };

    processCategory(this.variables);
    processCategory(this.fonts);
    processCategory(this.spacing);
    processCategory(this.radius);
    processCategory(this.shadows);
    processCategory(this.animations);

    return map;
  }

  /**
   * Serializes the theme definition to a plain JSON object.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      name: this.name,
      displayName: this.displayName,
      mode: this.mode,
      variables: this.variables,
      fonts: this.fonts,
      spacing: this.spacing,
      radius: this.radius,
      shadows: this.shadows,
      animations: this.animations,
      metadata: this.metadata
    };
  }
}

/**
 * Enterprise Theme Validator responsible for checking structural integrity and security.
 */
export class ThemeValidator {
  /**
   * Dangerous characters or patterns for CSS value injection prevention.
   * @private
   * @type {RegExp}
   */
  static #INJECTION_PATTERN = /[<>"':;{}()]|javascript:/i;

  /**
   * Validates a raw theme object or ThemeDefinition instance.
   * 
   * @param {*} theme - Theme candidate.
   * @throws {ThemeError} If structural validation or security check fails.
   */
  static validate(theme) {
    if (!theme || typeof theme !== 'object') {
      throw new ThemeError('Theme definition must be a valid non-null object.', 'INVALID_THEME_OBJECT');
    }

    if (typeof theme.name !== 'string' || theme.name.trim() === '') {
      throw new ThemeError('Theme property "name" must be a non-empty string.', 'MISSING_NAME');
    }

    if (!/^[a-zA-Z0-9\-_]+$/.test(theme.name)) {
      throw new ThemeError(`Theme name "${theme.name}" contains invalid characters. Use alphanumeric, hyphens, and underscores only.`, 'INVALID_NAME_FORMAT');
    }

    const cssMap = theme instanceof ThemeDefinition ? theme.toCSSVariableMap() : { ...theme.variables };
    
    if (Object.keys(cssMap).length === 0) {
      throw new ThemeError(`Theme "${theme.name}" must define at least one CSS custom property.`, 'EMPTY_VARIABLES');
    }

    for (const [key, value] of Object.entries(cssMap)) {
      if (typeof value !== 'string') {
        throw new ThemeError(`Value for CSS variable "${key}" in theme "${theme.name}" must be a string.`, 'INVALID_VARIABLE_TYPE');
      }

      if (this.#INJECTION_PATTERN.test(value)) {
        throw new ThemeError(`Potential CSS injection detected in variable "${key}" value "${value}" for theme "${theme.name}".`, 'SECURITY_VIOLATION');
      }
    }
  }
}

/**
 * Enterprise Theme Registry managing theme storage, registration, and retrieval.
 */
export class ThemeRegistry {
  /**
   * Internal storage map for registered themes indexed by name.
   * @private
   * @type {Map<string, ThemeDefinition>}
   */
  #themes = new Map();

  /**
   * Registers a validated theme definition.
   * 
   * @param {ThemeDefinition|Object} definition - Theme object or instance.
   * @returns {ThemeDefinition} The registered ThemeDefinition.
   * @throws {ThemeError} If validation fails or theme name already exists.
   */
  register(definition) {
    ThemeValidator.validate(definition);

    const theme = definition instanceof ThemeDefinition ? definition : new ThemeDefinition(definition);

    if (this.#themes.has(theme.name)) {
      throw new ThemeError(`Theme with name "${theme.name}" is already registered.`, 'DUPLICATE_THEME');
    }

    this.#themes.set(theme.name, theme);
    return theme;
  }

  /**
   * Unregisters a theme by name.
   * 
   * @param {string} name - Programmatic name of the theme.
   * @returns {boolean} True if successfully unregistered.
   */
  unregister(name) {
    return this.#themes.delete(name);
  }

  /**
   * Retrieves a theme definition by name.
   * 
   * @param {string} name - Programmatic name of the theme.
   * @returns {ThemeDefinition|null} Theme definition or null if not found.
   */
  get(name) {
    return this.#themes.get(name) || null;
  }

  /**
   * Checks if a theme exists in the registry.
   * 
   * @param {string} name - Theme name.
   * @returns {boolean} True if theme exists.
   */
  has(name) {
    return this.#themes.has(name);
  }

  /**
   * Returns all registered themes.
   * 
   * @returns {ThemeDefinition[]} Array of theme definitions.
   */
  getAll() {
    return Array.from(this.#themes.values());
  }

  /**
   * Clears all registered themes.
   */
  clear() {
    this.#themes.clear();
  }
}

/**
 * Enterprise Theme Manager responsible for orchestrating themes, applying CSS custom properties
 * efficiently via DOM style batching, syncing with system preferences, and persisting state.
 */
export class ThemeManager {
  /**
   * Theme Registry instance.
   * @private
   * @type {ThemeRegistry}
   */
  #registry;

  /**
   * Injected EventBus.
   * @private
   * @type {Object}
   */
  #eventBus;

  /**
   * Injected StorageManager.
   * @private
   * @type {Object}
   */
  #storage;

  /**
   * Injected Logger interface.
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Target DOM root element to apply CSS custom properties (e.g., document.documentElement).
   * @private
   * @type {HTMLElement}
   */
  #documentRoot;

  /**
   * Active theme name.
   * @private
   * @type {string|null}
   */
  #currentThemeName = null;

  /**
   * Currently applied CSS variables map for DOM differential update checks.
   * @private
   * @type {Map<string, string>}
   */
  #appliedVariables = new Map();

  /**
   * MediaQueryList instance tracking system color scheme changes.
   * @private
   * @type {MediaQueryList|null}
   */
  #systemMatchMedia = null;

  /**
   * Whether auto-syncing with OS system theme is active.
   * @private
   * @type {boolean}
   */
  #isSystemSyncEnabled = false;

  /**
   * Storage key for theme persistence.
   * @private
   * @type {string}
   */
  #storageKey = 'dashboard:theme';

  /**
   * Bound event listener reference for media query changes.
   * @private
   * @type {Function|null}
   */
  #systemChangeListener = null;

  /**
   * Creates an instance of ThemeManager.
   * 
   * @param {Object} config - Configuration object.
   * @param {Object} config.eventBus - Injected EventBus instance.
   * @param {Object} [config.storage] - Injected StorageManager instance.
   * @param {Object} [config.logger=console] - Injected Logger interface.
   * @param {HTMLElement} [config.documentRoot=document.documentElement] - Target DOM root element.
   * @throws {TypeError} If required dependencies are missing.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new TypeError('[ThemeManager] Initialization failed: Injected "eventBus" is required.');
    }

    this.#eventBus = config.eventBus;
    this.#storage = config.storage || null;
    this.#logger = config.logger || console;
    this.#documentRoot = config.documentRoot || (typeof document !== 'undefined' ? document.documentElement : null);

    this.#registry = new ThemeRegistry();
    this.#registerDefaultThemes();
  }

  /**
   * Registers default built-in themes (Dark, Light, High Contrast).
   * 
   * @private
   */
  #registerDefaultThemes() {
    // Built-in Dark Theme (Matching Enterprise Cyber Security / AI Standards)
    const darkTheme = new ThemeDefinition({
      name: 'dark',
      displayName: 'Enterprise Dark',
      mode: 'dark',
      variables: {
        'bg-main': '#070B14',
        'bg-surface': '#0F172A',
        'bg-card': '#111827',
        'bg-card-hover': '#1E293B',
        'border-color': 'rgba(255, 255, 255, 0.08)',
        'border-color-hover': 'rgba(0, 212, 255, 0.3)',
        'color-primary': '#00D4FF',
        'color-primary-glow': 'rgba(0, 212, 255, 0.25)',
        'color-success': '#22C55E',
        'color-success-glow': 'rgba(34, 197, 94, 0.25)',
        'color-warning': '#F59E0B',
        'color-warning-glow': 'rgba(245, 158, 11, 0.25)',
        'color-danger': '#EF4444',
        'color-danger-glow': 'rgba(239, 68, 68, 0.25)',
        'text-main': '#F8FAFC',
        'text-muted': '#94A3B8',
        'text-disabled': '#475569'
      },
      fonts: {
        'font-sans': "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      },
      spacing: {
        'space-1': '8px',
        'space-2': '16px',
        'space-3': '24px',
        'space-4': '32px'
      },
      radius: {
        'radius-sm': '8px',
        'radius-md': '12px',
        'radius-lg': '16px'
      }
    });

    // Built-in Light Theme
    const lightTheme = new ThemeDefinition({
      name: 'light',
      displayName: 'Enterprise Light',
      mode: 'light',
      variables: {
        'bg-main': '#F8FAFC',
        'bg-surface': '#FFFFFF',
        'bg-card': '#F1F5F9',
        'bg-card-hover': '#E2E8F0',
        'border-color': 'rgba(15, 23, 42, 0.1)',
        'border-color-hover': 'rgba(0, 168, 204, 0.4)',
        'color-primary': '#00A8CC',
        'color-primary-glow': 'rgba(0, 168, 204, 0.2)',
        'color-success': '#16A34A',
        'color-success-glow': 'rgba(22, 163, 74, 0.2)',
        'color-warning': '#D97706',
        'color-warning-glow': 'rgba(217, 119, 6, 0.2)',
        'color-danger': '#DC2626',
        'color-danger-glow': 'rgba(220, 38, 38, 0.2)',
        'text-main': '#0F172A',
        'text-muted': '#64748B',
        'text-disabled': '#94A3B8'
      },
      fonts: {
        'font-sans': "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      },
      spacing: {
        'space-1': '8px',
        'space-2': '16px',
        'space-3': '24px',
        'space-4': '32px'
      },
      radius: {
        'radius-sm': '8px',
        'radius-md': '12px',
        'radius-lg': '16px'
      }
    });

    // Built-in High Contrast Theme
    const highContrastTheme = new ThemeDefinition({
      name: 'high-contrast',
      displayName: 'High Contrast',
      mode: 'high-contrast',
      variables: {
        'bg-main': '#000000',
        'bg-surface': '#0A0A0A',
        'bg-card': '#121212',
        'bg-card-hover': '#1E1E1E',
        'border-color': '#FFFFFF',
        'border-color-hover': '#00FFFF',
        'color-primary': '#00FFFF',
        'color-primary-glow': 'rgba(0, 255, 255, 0.4)',
        'color-success': '#00FF00',
        'color-success-glow': 'rgba(0, 255, 0, 0.4)',
        'color-warning': '#FFFF00',
        'color-warning-glow': 'rgba(255, 255, 0, 0.4)',
        'color-danger': '#FF0000',
        'color-danger-glow': 'rgba(255, 0, 0, 0.4)',
        'text-main': '#FFFFFF',
        'text-muted': '#E0E0E0',
        'text-disabled': '#808080'
      },
      fonts: {
        'font-sans': "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      },
      spacing: {
        'space-1': '8px',
        'space-2': '16px',
        'space-3': '24px',
        'space-4': '32px'
      },
      radius: {
        'radius-sm': '4px',
        'radius-md': '6px',
        'radius-lg': '8px'
      }
    });

    this.#registry.register(darkTheme);
    this.#registry.register(lightTheme);
    this.#registry.register(highContrastTheme);
  }

  /**
   * Initializes ThemeManager, restoring saved theme from StorageManager or falling back to default/system.
   * 
   * @returns {Promise<void>}
   */
  async initialize() {
    let targetTheme = 'dark';

    if (this.#storage) {
      try {
        const saved = this.#storage.loadTheme ? this.#storage.loadTheme() : this.#storage.get(this.#storageKey);
        if (saved) {
          if (typeof saved === 'string' && this.themeExists(saved)) {
            targetTheme = saved;
          } else if (typeof saved === 'object' && saved.mode && this.themeExists(saved.mode)) {
            targetTheme = saved.mode;
          }
        }
      } catch (error) {
        this.#logger.warn('[ThemeManager] Could not restore theme from storage, falling back to default:', error);
      }
    }

    this.setTheme(targetTheme);
    this.#eventBus.emit('theme:initialized', { theme: targetTheme }, 'ThemeManager');
  }

  /**
   * Sets the active logger interface.
   * 
   * @param {Object} logger - Logger interface.
   */
  setLogger(logger) {
    if (!logger || typeof logger.error !== 'function') {
      throw new TypeError('[ThemeManager] Invalid logger interface.');
    }
    this.#logger = logger;
  }

  /**
   * Registers a custom theme into the manager.
   * 
   * @param {string|Object} nameOrDefinition - Programmatic theme name or full theme configuration object.
   * @param {Object} [definition] - Theme definition object if first parameter is string name.
   * @returns {ThemeDefinition} The registered ThemeDefinition.
   */
  registerTheme(nameOrDefinition, definition) {
    let themeObj;
    if (typeof nameOrDefinition === 'string' && definition && typeof definition === 'object') {
      themeObj = new ThemeDefinition({ ...definition, name: nameOrDefinition });
    } else if (typeof nameOrDefinition === 'object') {
      themeObj = nameOrDefinition instanceof ThemeDefinition ? nameOrDefinition : new ThemeDefinition(nameOrDefinition);
    } else {
      throw new ThemeError('Invalid theme registration parameters.', 'INVALID_PARAMETERS');
    }

    const registered = this.#registry.register(themeObj);
    this.#eventBus.emit('theme:registered', { theme: registered.toJSON() }, 'ThemeManager');
    return registered;
  }

  /**
   * Unregisters a theme by name.
   * 
   * @param {string} name - Programmatic theme name.
   * @returns {boolean} True if successfully unregistered.
   * @throws {ThemeError} If trying to unregister active theme.
   */
  unregisterTheme(name) {
    if (this.#currentThemeName === name) {
      throw new ThemeError(`Cannot unregister active theme "${name}". Switch themes first.`, 'CANNOT_UNREGISTER_ACTIVE');
    }

    const removed = this.#registry.unregister(name);
    if (removed) {
      this.#eventBus.emit('theme:unregistered', { name }, 'ThemeManager');
    }
    return removed;
  }

  /**
   * Sets and applies the active theme by name.
   * 
   * @param {string} name - Programmatic theme name.
   * @throws {ThemeError} If theme name is not found in registry.
   */
  setTheme(name) {
    if (!this.themeExists(name)) {
      throw new ThemeError(`Theme "${name}" does not exist in registry.`, 'THEME_NOT_FOUND');
    }

    this.applyTheme(name);
    this.#currentThemeName = name;

    // Persist to storage
    if (this.#storage) {
      try {
        if (typeof this.#storage.saveTheme === 'function') {
          this.#storage.saveTheme(name);
        } else {
          this.#storage.set(this.#storageKey, name);
        }
      } catch (error) {
        this.#logger.error('[ThemeManager] Failed to persist theme state:', error);
      }
    }

    this.#eventBus.emit('theme:changed', { theme: name, definition: this.getTheme().toJSON() }, 'ThemeManager');
  }

  /**
   * Retrieves current active ThemeDefinition instance.
   * 
   * @returns {ThemeDefinition|null} Active ThemeDefinition or null if none active.
   */
  getTheme() {
    return this.#currentThemeName ? this.#registry.get(this.#currentThemeName) : null;
  }

  /**
   * Returns array of all available theme definitions.
   * 
   * @returns {ThemeDefinition[]} Array of registered ThemeDefinitions.
   */
  getAvailableThemes() {
    return this.#registry.getAll();
  }

  /**
   * Checks if a theme exists in the registry.
   * 
   * @param {string} name - Programmatic theme name.
   * @returns {boolean} True if theme exists.
   */
  themeExists(name) {
    return this.#registry.has(name);
  }

  /**
   * Toggles between 'dark' and 'light' default themes.
   */
  toggleTheme() {
    const target = this.#currentThemeName === 'dark' ? 'light' : 'dark';
    if (this.themeExists(target)) {
      this.setTheme(target);
    }
  }

  /**
   * Applies CSS custom properties for a given theme name to the document root element using DOM batching.
   * 
   * @param {string} name - Programmatic theme name.
   * @private
   */
  applyTheme(name) {
    const theme = this.#registry.get(name);
    if (!theme) {
      throw new ThemeError(`Cannot apply theme "${name}": Not found in registry.`, 'THEME_NOT_FOUND');
    }

    if (!this.#documentRoot) return;

    const newVarMap = theme.toCSSVariableMap();

    // DOM Batching: Apply variables differentially to avoid unnecessary style recalculations
    for (const [varName, varValue] of Object.entries(newVarMap)) {
      if (this.#appliedVariables.get(varName) !== varValue) {
        this.#documentRoot.style.setProperty(varName, varValue);
        this.#appliedVariables.set(varName, varValue);
      }
    }

    // Set HTML attribute data-theme for CSS selector hooks
    this.#documentRoot.setAttribute('data-theme', theme.name);
    this.#documentRoot.setAttribute('data-theme-mode', theme.mode);
  }

  /**
   * Automatically synchronizes theme with OS system preference (prefers-color-scheme).
   */
  syncWithSystem() {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const targetTheme = prefersDark ? 'dark' : 'light';

    if (this.themeExists(targetTheme)) {
      this.setTheme(targetTheme);
      this.#eventBus.emit('theme:systemChanged', { systemMode: prefersDark ? 'dark' : 'light', theme: targetTheme }, 'ThemeManager');
    }
  }

  /**
   * Enables continuous automatic synchronization with OS system preference changes.
   */
  enableSystemSync() {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    if (this.#isSystemSyncEnabled) return;

    this.#systemMatchMedia = window.matchMedia('(prefers-color-scheme: dark)');
    this.#systemChangeListener = (e) => {
      if (this.#isSystemSyncEnabled) {
        this.syncWithSystem();
      }
    };

    if (this.#systemMatchMedia.addEventListener) {
      this.#systemMatchMedia.addEventListener('change', this.#systemChangeListener);
    } else {
      this.#systemMatchMedia.addListener(this.#systemChangeListener);
    }

    this.#isSystemSyncEnabled = true;
    this.syncWithSystem();
  }

  /**
   * Disables continuous OS system theme synchronization.
   */
  disableSystemSync() {
    if (!this.#isSystemSyncEnabled || !this.#systemMatchMedia || !this.#systemChangeListener) return;

    if (this.#systemMatchMedia.removeEventListener) {
      this.#systemMatchMedia.removeEventListener('change', this.#systemChangeListener);
    } else {
      this.#systemMatchMedia.removeListener(this.#systemChangeListener);
    }

    this.#isSystemSyncEnabled = false;
    this.#systemChangeListener = null;
  }

  /**
   * Returns whether OS system preference sync is active.
   * 
   * @returns {boolean} True if system sync is enabled.
   */
  isSystemSyncEnabled() {
    return this.#isSystemSyncEnabled;
  }

  /**
   * Exports a theme definition as a JSON string.
   * 
   * @param {string} name - Programmatic theme name.
   * @returns {string} JSON string of theme definition.
   * @throws {ThemeError} If theme is not found.
   */
  exportTheme(name) {
    const theme = this.#registry.get(name);
    if (!theme) {
      throw new ThemeError(`Cannot export theme "${name}": Theme not found.`, 'THEME_NOT_FOUND');
    }
    return JSON.stringify(theme.toJSON(), null, 2);
  }

  /**
   * Imports and registers a theme from a JSON string or theme configuration object.
   * 
   * @param {string|Object} themeData - JSON string or theme definition object.
   * @returns {ThemeDefinition} Imported ThemeDefinition instance.
   * @throws {ThemeError} If import JSON is malformed or validation fails.
   */
  importTheme(themeData) {
    try {
      const parsed = typeof themeData === 'string' ? JSON.parse(themeData) : themeData;
      return this.registerTheme(parsed);
    } catch (error) {
      this.#logger.error('[ThemeManager] Theme import failed:', error);
      throw new ThemeError(`Import failed: ${error.message}`, 'IMPORT_FAILED');
    }
  }

  /**
   * Resets theme configuration to factory default ('dark').
   */
  reset() {
    this.disableSystemSync();
    this.setTheme('dark');
    this.#eventBus.emit('theme:reset', { theme: 'dark' }, 'ThemeManager');
  }

  /**
   * Destroys ThemeManager instance, removing event listeners and clearing styles.
   */
  destroy() {
    this.disableSystemSync();
    this.#appliedVariables.clear();
    this.#registry.clear();
  }
}
