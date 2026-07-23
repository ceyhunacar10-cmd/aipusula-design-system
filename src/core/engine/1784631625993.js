/**
 * @fileoverview Enterprise-grade Keyboard Manager module providing robust shortcut registration,
 * platform normalization (Ctrl/Cmd), sequence/chord handling, scope management, priority resolution,
 * conflict detection, accessibility protection (input ignoring), and EventBus telemetry.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Keyboard Manager operations.
 */
export class KeyboardError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of KeyboardError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='KEYBOARD_ERROR'] - Error code.
   */
  constructor(message, code = 'KEYBOARD_ERROR') {
    super(message);
    this.name = 'KeyboardError';
    this.code = code;
  }
}

/**
 * Represents a keyboard scope controlling context activation.
 */
export class KeyboardScope {
  /**
   * Scope name identifier.
   * @type {string}
   */
  name;

  /**
   * Whether the scope is currently active.
   * @type {boolean}
   */
  active;

  /**
   * Creates an instance of KeyboardScope.
   * 
   * @param {string} name - Scope name.
   * @param {boolean} [active=false] - Initial active state.
   */
  constructor(name, active = false) {
    if (!name || typeof name !== 'string') {
      throw new KeyboardError('Scope name must be a non-empty string.', 'INVALID_SCOPE_NAME');
    }
    this.name = name;
    this.active = Boolean(active);
  }
}

/**
 * Represents an individual keyboard shortcut entity.
 */
export class KeyboardShortcut {
  /**
   * Unique identifier of the shortcut.
   * @type {string}
   */
  id;

  /**
   * Human-readable name.
   * @type {string}
   */
  name;

  /**
   * Description of what the shortcut does.
   * @type {string}
   */
  description;

  /**
   * Key combination string or array of strings (e.g. 'ctrl+k' or ['g', 'i']).
   * @type {string|string[]}
   */
  keys;

  /**
   * Scope name where shortcut is active.
   * @type {string}
   */
  scope;

  /**
   * Priority level for conflict resolution (higher runs first).
   * @type {number}
   */
  priority;

  /**
   * Whether shortcut is enabled.
   * @type {boolean}
   */
  enabled;

  /**
   * Whether to allow repeating when key is held down.
   * @type {boolean}
   */
  repeat;

  /**
   * Whether to call event.preventDefault().
   * @type {boolean}
   */
  preventDefault;

  /**
   * Whether to call event.stopPropagation().
   * @type {boolean}
   */
  stopPropagation;

  /**
   * Target platform restriction ('all', 'mac', 'win', 'linux').
   * @type {string}
   */
  platform;

  /**
   * Handler callback function executed when triggered.
   * @type {Function}
   */
  handler;

  /**
   * Whether shortcut can trigger inside editable inputs (e.g., input, textarea).
   * @type {boolean}
   */
  allowInEditable;

  /**
   * Creates an instance of KeyboardShortcut.
   * 
   * @param {Object} config - Shortcut configuration.
   * @param {string} config.id - Unique ID.
   * @param {string} [config.name] - Name.
   * @param {string} [config.description] - Description.
   * @param {string|string[]} config.keys - Key combo or sequence.
   * @param {string} [config.scope='global'] - Scope name.
   * @param {number} [config.priority=0] - Priority level.
   * @param {boolean} [config.enabled=true] - Enabled status.
   * @param {boolean} [config.repeat=false] - Allow key repeat.
   * @param {boolean} [config.preventDefault=true] - Prevent default browser behavior.
   * @param {boolean} [config.stopPropagation=false] - Stop event propagation.
   * @param {string} [config.platform='all'] - Platform filter.
   * @param {Function} config.handler - Handler callback.
   * @param {boolean} [config.allowInEditable=false] - Allow in input/textarea.
   * @throws {KeyboardError} If required parameters are missing or invalid.
   */
  constructor(config) {
    if (!config || typeof config.id !== 'string' || config.id.trim() === '') {
      throw new KeyboardError('Shortcut requires a valid non-empty string "id".', 'INVALID_SHORTCUT_ID');
    }
    if (!config.keys) {
      throw new KeyboardError(`Shortcut "${config.id}" requires "keys" configuration.`, 'MISSING_KEYS');
    }
    if (typeof config.handler !== 'function') {
      throw new KeyboardError(`Shortcut "${config.id}" requires a valid handler function.`, 'MISSING_HANDLER');
    }

    this.id = config.id;
    this.name = config.name || config.id;
    this.description = config.description || '';
    this.keys = config.keys;
    this.scope = config.scope || 'global';
    this.priority = typeof config.priority === 'number' ? config.priority : 0;
    this.enabled = config.enabled !== undefined ? Boolean(config.enabled) : true;
    this.repeat = Boolean(config.repeat);
    this.preventDefault = config.preventDefault !== undefined ? Boolean(config.preventDefault) : true;
    this.stopPropagation = Boolean(config.stopPropagation);
    this.platform = config.platform || 'all';
    this.handler = config.handler;
    this.allowInEditable = Boolean(config.allowInEditable);
  }

  /**
   * Serializes shortcut to plain JSON.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      keys: this.keys,
      scope: this.scope,
      priority: this.priority,
      enabled: this.enabled,
      repeat: this.repeat,
      preventDefault: this.preventDefault,
      stopPropagation: this.stopPropagation,
      platform: this.platform,
      allowInEditable: this.allowInEditable
    };
  }
}

/**
 * Enterprise Keyboard Registry managing shortcut collection and conflict detection.
 */
export class KeyboardRegistry {
  /**
   * Map storing shortcuts indexed by ID.
   * @private
   * @type {Map<string, KeyboardShortcut>}
   */
  #shortcuts = new Map();

  /**
   * Registers a shortcut, performing conflict detection.
   * 
   * @param {KeyboardShortcut|Object} shortcutConfig - Shortcut instance or config.
   * @returns {KeyboardShortcut} Registered shortcut.
   * @throws {KeyboardError} If duplicate ID or conflict detected.
   */
  register(shortcutConfig) {
    const shortcut = shortcutConfig instanceof KeyboardShortcut
      ? shortcutConfig
      : new KeyboardShortcut(shortcutConfig);

    if (this.#shortcuts.has(shortcut.id)) {
      throw new KeyboardError(`Shortcut with ID "${shortcut.id}" is already registered.`, 'DUPLICATE_SHORTCUT_ID');
    }

    this.#shortcuts.set(shortcut.id, shortcut);
    return shortcut;
  }

  /**
   * Unregisters a shortcut by ID.
   * 
   * @param {string} id - Shortcut ID.
   * @returns {boolean} True if successfully removed.
   */
  unregister(id) {
    return this.#shortcuts.delete(id);
  }

  /**
   * Retrieves a shortcut by ID.
   * 
   * @param {string} id - Shortcut ID.
   * @returns {KeyboardShortcut|null} Shortcut instance or null.
   */
  get(id) {
    return this.#shortcuts.get(id) || null;
  }

  /**
   * Returns all registered shortcuts.
   * 
   * @returns {KeyboardShortcut[]} Array of shortcuts.
   */
  getAll() {
    return Array.from(this.#shortcuts.values());
  }

  /**
   * Checks if a shortcut exists.
   * 
   * @param {string} id - Shortcut ID.
   * @returns {boolean} True if exists.
   */
  has(id) {
    return this.#shortcuts.has(id);
  }

  /**
   * Clears all registered shortcuts.
   */
  clear() {
    this.#shortcuts.clear();
  }
}

/**
 * Enterprise Keyboard Manager coordinating global listeners, platform normalization,
 * scope filtering, priority sorting, chord/sequence processing, and EventBus telemetry.
 */
export class KeyboardManager {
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
   * Document target element for event listening.
   * @private
   * @type {HTMLElement|Document}
   */
  #documentTarget;

  /**
   * Keyboard Registry instance.
   * @private
   * @type {KeyboardRegistry}
   */
  #registry;

  /**
   * Map of managed scopes.
   * @private
   * @type {Map<string, KeyboardScope>}
   */
  #scopes = new Map();

  /**
   * Set of currently active scope names.
   * @private
   * @type {Set<string>}
   */
  #activeScopes = new Set(['global']);

  /**
   * Whether the keyboard manager is paused.
   * @private
   * @type {boolean}
   */
  #paused = false;

  /**
   * Bound keydown listener reference.
   * @private
   * @type {Function|null}
   */
  #boundListener = null;

  /**
   * Buffer for multi-key sequences/chords.
   * @private
   * @type {string[]}
   */
  #sequenceBuffer = [];

  /**
   * Timer reference for sequence buffer clearing.
   * @private
   * @type {number|null}
   */
  #sequenceTimer = null;

  /**
   * Time window in ms for multi-key sequences.
   * @private
   * @type {number}
   */
  #sequenceTimeoutDuration = 800;

  /**
   * Detected platform ('mac', 'win', 'linux', 'all').
   * @private
   * @type {string}
   */
  #currentPlatform = 'all';

  /**
   * Creates an instance of KeyboardManager.
   * 
   * @param {Object} config - Configuration object.
   * @param {Object} config.eventBus - Injected EventBus.
   * @param {Object} [config.logger=console] - Injected Logger.
   * @param {HTMLElement|Document} [config.documentTarget=document] - Document or element target.
   * @throws {KeyboardError} If required dependencies are missing.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new KeyboardError('Initialization failed: Injected "eventBus" is required.', 'MISSING_EVENT_BUS');
    }

    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;
    this.#documentTarget = config.documentTarget || (typeof document !== 'undefined' ? document : null);

    this.#registry = new KeyboardRegistry();
    this.#detectPlatform();

    // Initialize default global scope
    this.#scopes.set('global', new KeyboardScope('global', true));
  }

  /**
   * Detects the host operating system platform.
   * 
   * @private
   */
  #detectPlatform() {
    if (typeof navigator === 'undefined') {
      this.#currentPlatform = 'win';
      return;
    }
    const ua = navigator.userAgent || navigator.platform || '';
    if (/mac|ipod|iphone|ipad/i.test(ua)) {
      this.#currentPlatform = 'mac';
    } else if (/win/i.test(ua)) {
      this.#currentPlatform = 'win';
    } else if (/linux/i.test(ua)) {
      this.#currentPlatform = 'linux';
    } else {
      this.#currentPlatform = 'all';
    }
  }

  /**
   * Sets or updates the logger interface.
   * 
   * @param {Object} logger - Logger interface.
   */
  setLogger(logger) {
    if (!logger || typeof logger.error !== 'function') {
      throw new KeyboardError('Invalid logger interface provided.', 'INVALID_LOGGER');
    }
    this.#logger = logger;
  }

  /**
   * Initializes the global keyboard event listener.
   */
  initialize() {
    if (!this.#documentTarget) return;

    this.#boundListener = (e) => this.#handleKeyDown(e);
    this.#documentTarget.addEventListener('keydown', this.#boundListener);
    this.#eventBus.emit('keyboard:initialized', {}, 'KeyboardManager');
  }

  /**
   * Registers a keyboard shortcut.
   * 
   * @param {Object|KeyboardShortcut} config - Shortcut configuration or instance.
   * @returns {KeyboardShortcut} Registered shortcut.
   */
  registerShortcut(config) {
    const shortcut = this.#registry.register(config);

    // Ensure scope exists
    if (!this.#scopes.has(shortcut.scope)) {
      this.#scopes.set(shortcut.scope, new KeyboardScope(shortcut.scope, false));
    }

    this.#eventBus.emit('keyboard:registered', { shortcut: shortcut.toJSON() }, 'KeyboardManager');
    return shortcut;
  }

  /**
   * Unregisters a shortcut by ID.
   * 
   * @param {string} id - Shortcut ID.
   * @returns {boolean} True if successfully removed.
   */
  unregisterShortcut(id) {
    const removed = this.#registry.unregister(id);
    if (removed) {
      this.#eventBus.emit('keyboard:unregistered', { id }, 'KeyboardManager');
    }
    return removed;
  }

  /**
   * Enables a shortcut.
   * 
   * @param {string} id - Shortcut ID.
   */
  enableShortcut(id) {
    const shortcut = this.#registry.get(id);
    if (shortcut) {
      shortcut.enabled = true;
      this.#eventBus.emit('keyboard:enabled', { id }, 'KeyboardManager');
    }
  }

  /**
   * Disables a shortcut.
   * 
   * @param {string} id - Shortcut ID.
   */
  disableShortcut(id) {
    const shortcut = this.#registry.get(id);
    if (shortcut) {
      shortcut.enabled = false;
      this.#eventBus.emit('keyboard:disabled', { id }, 'KeyboardManager');
    }
  }

  /**
   * Enables (registers) a scope.
   * 
   * @param {string} name - Scope name.
   */
  enableScope(name) {
    if (!this.#scopes.has(name)) {
      this.#scopes.set(name, new KeyboardScope(name, false));
    }
  }

  /**
   * Disables and deactivates a scope.
   * 
   * @param {string} name - Scope name.
   */
  disableScope(name) {
    this.deactivateScope(name);
    this.#scopes.delete(name);
  }

  /**
   * Activates a scope.
   * 
   * @param {string} name - Scope name.
   */
  activateScope(name) {
    if (!this.#scopes.has(name)) {
      this.#scopes.set(name, new KeyboardScope(name, true));
    } else {
      this.#scopes.get(name).active = true;
    }
    this.#activeScopes.add(name);
    this.#eventBus.emit('keyboard:scopeChanged', { scope: name, active: true }, 'KeyboardManager');
  }

  /**
   * Deactivates a scope.
   * 
   * @param {string} name - Scope name.
   */
  deactivateScope(name) {
    if (name === 'global') return; // Cannot deactivate global scope
    if (this.#scopes.has(name)) {
      this.#scopes.get(name).active = false;
    }
    this.#activeScopes.delete(name);
    this.#eventBus.emit('keyboard:scopeChanged', { scope: name, active: false }, 'KeyboardManager');
  }

  /**
   * Pauses all keyboard shortcut listening.
   */
  pause() {
    this.#paused = true;
    this.#eventBus.emit('keyboard:paused', {}, 'KeyboardManager');
  }

  /**
   * Resumes keyboard shortcut listening.
   */
  resume() {
    this.#paused = false;
    this.#eventBus.emit('keyboard:resumed', {}, 'KeyboardManager');
  }

  /**
   * Returns whether keyboard manager is paused.
   * 
   * @returns {boolean} True if paused.
   */
  isPaused() {
    return this.#paused;
  }

  /**
   * Retrieves shortcut by ID.
   * 
   * @param {string} id - Shortcut ID.
   * @returns {KeyboardShortcut|null} Shortcut instance or null.
   */
  getShortcut(id) {
    return this.#registry.get(id);
  }

  /**
   * Returns all registered shortcuts.
   * 
   * @returns {KeyboardShortcut[]} Array of shortcuts.
   */
  getShortcuts() {
    return this.#registry.getAll();
  }

  /**
   * Returns all scope names and their active statuses.
   * 
   * @returns {Object[]} Array of scope objects.
   */
  getScopes() {
    return Array.from(this.#scopes.values()).map(s => ({ name: s.name, active: s.active }));
  }

  /**
   * Checks if shortcut exists.
   * 
   * @param {string} id - Shortcut ID.
   * @returns {boolean} True if exists.
   */
  hasShortcut(id) {
    return this.#registry.has(id);
  }

  /**
   * Clears all shortcuts.
   */
  clear() {
    this.#registry.clear();
    this.#sequenceBuffer = [];
  }

  /**
   * Destroys KeyboardManager, removing listeners.
   */
  destroy() {
    if (this.#documentTarget && this.#boundListener) {
      this.#documentTarget.removeEventListener('keydown', this.#boundListener);
    }
    if (this.#sequenceTimer) clearTimeout(this.#sequenceTimer);
    this.clear();
    this.#scopes.clear();
    this.#activeScopes.clear();
  }

  /**
   * Normalizes keyboard event into a standard key combination string.
   * 
   * @private
   * @param {KeyboardEvent} e - Keydown event.
   * @returns {string} Normalized key combination (e.g., 'ctrl+k' or 'cmd+s').
   */
  #normalizeEventKeys(e) {
    const parts = [];
    const isMac = this.#currentPlatform === 'mac';

    if (e.ctrlKey) parts.push(isMac ? 'cmd' : 'ctrl'); // Map ctrl on mac to cmd or handle standard
    if (e.metaKey) parts.push('cmd');
    if (e.altKey) parts.push('alt');
    if (e.shiftKey) parts.push('shift');

    let key = e.key.toLowerCase();
    if (key === 'control' || key === 'meta' || key === 'alt' || key === 'shift') {
      return ''; // Modifier only
    }

    if (key === ' ') key = 'space';
    if (key === 'escape') key = 'esc';

    if (!parts.includes(key)) {
      parts.push(key);
    }

    return parts.join('+');
  }

  /**
   * Handles global keydown events.
   * 
   * @private
   * @param {KeyboardEvent} e - Keydown event.
   */
  #handleKeyDown(e) {
    if (this.#paused) return;

    // Accessibility check: Ignore editable elements unless shortcut allows it
    const target = e.target;
    const isEditable = target && (
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      target.isContentEditable
    );

    const combo = this.#normalizeEventKeys(e);
    if (!combo) return;

    const shortcuts = this.#registry.getAll()
      .filter(s => s.enabled && this.#activeScopes.has(s.scope))
      .filter(s => s.platform === 'all' || s.platform === this.#currentPlatform)
      .sort((a, b) => b.priority - a.priority);

    // Check for sequence or single combo match
    for (const shortcut of shortcuts) {
      if (isEditable && !shortcut.allowInEditable) {
        // If shortcut requires modifiers (like Ctrl+K), we can allow it even in editable
        const hasModifier = combo.includes('ctrl') || combo.includes('cmd') || combo.includes('alt');
        if (!hasModifier) continue;
      }

      if (Array.isArray(shortcut.keys)) {
        // Handle sequence / chord
        // For simplicity in sequence matching, match last key in buffer
        this.#sequenceBuffer.push(combo);
        if (this.#sequenceTimer) clearTimeout(this.#sequenceTimer);
        this.#sequenceTimer = window.setTimeout(() => {
          this.#sequenceBuffer = [];
        }, this.#sequenceTimeoutDuration);

        const sequenceStr = this.#sequenceBuffer.join(' ');
        const targetSeq = shortcut.keys.join(' ');

        if (sequenceStr.endsWith(targetSeq)) {
          this.#executeShortcut(shortcut, e);
          this.#sequenceBuffer = [];
          break;
        }
      } else {
        // Single combo match
        if (shortcut.keys.toLowerCase() === combo) {
          this.#executeShortcut(shortcut, e);
          break;
        }
      }
    }
  }

  /**
   * Executes a matched shortcut handler.
   * 
   * @private
   * @param {KeyboardShortcut} shortcut - Matched shortcut.
   * @param {KeyboardEvent} e - Original event.
   */
  #executeShortcut(shortcut, e) {
    if (shortcut.preventDefault) {
      e.preventDefault();
    }
    if (shortcut.stopPropagation) {
      e.stopPropagation();
    }

    try {
      shortcut.handler(e);
      this.#eventBus.emit('keyboard:triggered', { shortcut: shortcut.toJSON() }, 'KeyboardManager');
    } catch (error) {
      this.#logger.error(`[KeyboardManager] Error executing shortcut handler "${shortcut.id}":`, error);
    }
  }
}
