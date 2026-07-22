/**
 * AIPUSULA DESIGN SYSTEM
 * Module: DashboardEngine
 * Version: 3.0.0 (Production)
 * Description: Main orchestrator for the Enterprise Dashboard System. 
 * Features an IoC/DI Service Container, Advanced EventBus (Wildcards, once),
 * Plugin Lifecycle management, and dynamic module resolution.
 */

import { StateManager } from './StateManager.js';
import { CommandPalette } from './CommandPalette.js';
import { GridEngine } from './GridEngine.js';
import { ResizeEngine } from './ResizeEngine.js';
import { AutosaveManager } from './AutosaveManager.js';
import { KeyboardManager } from './KeyboardManager.js';
import { WidgetManager } from './WidgetManager.js';

/**
 * Standardized Event Constants
 */
export const DASHBOARD_EVENTS = {
    INIT: 'dashboard:initialized',
    ERROR: 'dashboard:error',
    PAUSED: 'dashboard:paused',
    RESUMED: 'dashboard:resumed',
    RESIZE: 'dashboard:resize',
    DESTROY: 'dashboard:destroy',
    LAYOUT_BEFORE_APPLY: 'layout:beforeApply',
    LAYOUT_APPLIED: 'layout:applied'
};

/**
 * Internal Logger for standardized console outputs
 */
export const Logger = {
    info: (message, ...args) => console.log(`[DashboardEngine] ${message}`, ...args),
    warn: (message, ...args) => console.warn(`[DashboardEngine] ${message}`, ...args),
    error: (message, ...args) => console.error(`[DashboardEngine] ${message}`, ...args)
};

/**
 * IoC / Dependency Injection Service Container
 * Manages singleton lifecycles and resolves module dependencies.
 */
export class ServiceContainer {
    constructor() {
        this._services = new Map();
        this._instances = new Map();
    }

    /**
     * Registers a service definition
     * @param {string} name - Service name
     * @param {Function} definition - Factory function receiving the container
     * @param {boolean} isSingleton - Whether to cache the instance
     */
    register(name, definition, isSingleton = true) {
        this._services.set(name, { definition, isSingleton });
        return this;
    }

    /**
     * Resolves and returns a service instance
     * @param {string} name - Service name
     * @returns {any}
     */
    resolve(name) {
        const service = this._services.get(name);
        if (!service) {
            throw new Error(`[ServiceContainer] Service not found: ${name}`);
        }

        if (service.isSingleton) {
            if (!this._instances.has(name)) {
                this._instances.set(name, service.definition(this));
            }
            return this._instances.get(name);
        }

        return service.definition(this);
    }

    has(name) {
        return this._services.has(name);
    }

    destroy() {
        this._services.clear();
        this._instances.clear();
    }
}

/**
 * Advanced Event Bus for Pub/Sub communication
 * Features: Microtask execution, Wildcards (*), once(), Max Listeners warning
 */
export class EventBus {
    constructor(maxListeners = 20) {
        this.listeners = new Map();
        this.maxListeners = maxListeners;
    }

    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }
        
        const eventListeners = this.listeners.get(event);
        
        if (eventListeners.size >= this.maxListeners) {
            Logger.warn(`Possible memory leak detected: ${eventListeners.size} listeners for '${event}'.`);
        }
        
        eventListeners.add(callback);
        
        // Return unsubscribe function
        return () => this.off(event, callback);
    }

    once(event, callback) {
        const wrapper = (payload) => {
            callback(payload);
            this.off(event, wrapper);
        };
        return this.on(event, wrapper);
    }

    off(event, callback) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).delete(callback);
            if (this.listeners.get(event).size === 0) {
                this.listeners.delete(event);
            }
        }
    }

    emit(event, payload = {}) {
        // Collect exact matches and wildcards (e.g., 'dashboard:*' and '*')
        const targets = new Set([event, '*']);
        const parts = event.split(':');
        if (parts.length > 1) {
            targets.add(`${parts[0]}:*`);
        }

        targets.forEach(target => {
            if (this.listeners.has(target)) {
                for (const callback of this.listeners.get(target)) {
                    queueMicrotask(() => {
                        try {
                            callback(payload);
                        } catch (error) {
                            Logger.error(`Error in listener for '${target}':`, error);
                        }
                    });
                }
            }
        });
    }

    destroy() {
        this.listeners.clear();
    }
}

/**
 * Core Dashboard Engine Orchestrator
 */
export default class DashboardEngine {
    constructor(rootElement, options = {}) {
        if (!rootElement) {
            throw new Error('[DashboardEngine] Root element is required.');
        }

        this.rootElement = rootElement;
        this.options = Object.assign({
            autosaveInterval: 30000,
            gridColumns: 12,
            enableSnap: true,
            readonly: false
        }, options);

        // Architecture Core
        this.events = new EventBus();
        this.container = new ServiceContainer();
        this.plugins = new Set();
        this.isInitialized = false;

        this._setupContainer();
        this._registerCoreModules();

        // Pre-bind global events
        this._boundHandleVisibilityChange = this._handleVisibilityChange.bind(this);
        this._boundHandleWindowResize = this._debounce(this._handleWindowResize.bind(this), 250);
    }

    /**
     * Seeds the DI Container with core engine properties
     * @private
     */
    _setupContainer() {
        this.container.register('root', () => this.rootElement);
        this.container.register('options', () => this.options);
        this.container.register('events', () => this.events);
        this.container.register('engine', () => this);
    }

    /**
     * Registers all internal modules into the DI Container
     * @private
     */
    _registerCoreModules() {
        this.container.register('StateManager', (c) => new StateManager(c));
        this.container.register('WidgetManager', (c) => new WidgetManager(c));
        this.container.register('CommandPalette', (c) => new CommandPalette(c));
        this.container.register('KeyboardManager', (c) => new KeyboardManager(c));
        
        if (!this.options.readonly) {
            this.container.register('GridEngine', (c) => new GridEngine(c));
            this.container.register('ResizeEngine', (c) => new ResizeEngine(c));
            this.container.register('AutosaveManager', (c) => new AutosaveManager(c, { interval: c.resolve('options').autosaveInterval }));
        }
    }

    /**
     * Complete Plugin Lifecycle Support
     * @param {Object} plugin 
     * @param {Object} pluginOptions 
     */
    use(plugin, pluginOptions = {}) {
        if (this.plugins.has(plugin)) {
            Logger.warn('Plugin already registered.');
            return this;
        }

        try {
            if (typeof plugin.install === 'function') {
                plugin.install(this.container, pluginOptions);
            }
            if (typeof plugin.enable === 'function') {
                plugin.enable();
            }
            this.plugins.add(plugin);
            Logger.info('Plugin registered and enabled.');
        } catch (error) {
            Logger.error('Failed to install plugin:', error);
        }

        return this;
    }

    /**
     * Initializes the dashboard
     */
    init() {
        if (this.isInitialized) return;

        try {
            this._bootModules();
            this._bindGlobalEvents();
            
            this.isInitialized = true;
            this.events.emit(DASHBOARD_EVENTS.INIT, { engine: this });
            
            Logger.info('Successfully initialized system.');
        } catch (error) {
            Logger.error('System initialization failed:', error);
            this.events.emit(DASHBOARD_EVENTS.ERROR, { phase: 'initialization', error });
        }
    }

    /**
     * Safely resolves and initializes a module from the DI Container
     * @private
     */
    _safeInitModule(serviceName) {
        if (!this.container.has(serviceName)) return;

        try {
            const module = this.container.resolve(serviceName);
            if (typeof module.init === 'function') {
                module.init();
            }
            // Attach to engine instance for legacy access / easy debugging
            const propertyName = serviceName.charAt(0).toLowerCase() + serviceName.slice(1);
            this[propertyName] = module;
            
            Logger.info(`Module loaded: ${serviceName}`);
        } catch (error) {
            Logger.error(`Failed to load module: ${serviceName}`, error);
            this.events.emit(DASHBOARD_EVENTS.ERROR, { phase: `init:${serviceName}`, error });
        }
    }

    /**
     * Boots all registered modules
     * @private
     */
    _bootModules() {
        this._safeInitModule('StateManager');
        this._safeInitModule('WidgetManager');
        
        if (!this.options.readonly) {
            this._safeInitModule('GridEngine');
            this._safeInitModule('ResizeEngine');
        }
        
        this._safeInitModule('CommandPalette');
        this._safeInitModule('KeyboardManager');
        
        if (!this.options.readonly) {
            this._safeInitModule('AutosaveManager');
        }
    }

    _bindGlobalEvents() {
        document.addEventListener('visibilitychange', this._boundHandleVisibilityChange);
        window.addEventListener('resize', this._boundHandleWindowResize);
    }

    _handleVisibilityChange() {
        this.events.emit(document.hidden ? DASHBOARD_EVENTS.PAUSED : DASHBOARD_EVENTS.RESUMED);
    }

    _handleWindowResize() {
        this.events.emit(DASHBOARD_EVENTS.RESIZE);
    }

    _debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    getLayout() {
        return this.gridEngine ? this.gridEngine.captureLayout() : [];
    }

    applyLayout(layoutConfig) {
        if (!this.gridEngine) return;
        this.events.emit(DASHBOARD_EVENTS.LAYOUT_BEFORE_APPLY, { layout: layoutConfig });
        this.gridEngine.applyLayout(layoutConfig);
        this.events.emit(DASHBOARD_EVENTS.LAYOUT_APPLIED, { layout: layoutConfig });
    }

    destroy() {
        this.events.emit(DASHBOARD_EVENTS.DESTROY);
        
        // Plugin Teardown Lifecycle
        this.plugins.forEach(plugin => {
            try {
                if (typeof plugin.disable === 'function') plugin.disable();
                if (typeof plugin.uninstall === 'function') plugin.uninstall(this.container);
            } catch (error) {
                Logger.error('Error during plugin teardown:', error);
            }
        });
        this.plugins.clear();

        // Module Teardown
        ['stateManager', 'commandPalette', 'gridEngine', 'resizeEngine', 'autosaveManager', 'keyboardManager', 'widgetManager'].forEach(module => {
            if (this[module] && typeof this[module].destroy === 'function') {
                this[module].destroy();
            }
        });

        // DOM Cleanup
        document.removeEventListener('visibilitychange', this._boundHandleVisibilityChange);
        window.removeEventListener('resize', this._boundHandleWindowResize);
        
        // Core Cleanup
        this.container.destroy();
        this.events.destroy();
        this.isInitialized = false;
        
        Logger.info('Destroyed and memory cleaned.');
    }
}