/**
 * AIPUSULA DESIGN SYSTEM
 * Module: WidgetManager
 * Version: 1.0.0 (Production)
 * Description: Centralized lifecycle management for dashboard widgets.
 * Handles registration, creation, deletion, duplication, and DOM reconciliation 
 * synchronized with StateManager and EventBus.
 */

import { Logger } from './DashboardEngine.js';

export class WidgetManager {
    /**
     * Initializes the WidgetManager via Dependency Injection Container
     * @param {import('./DashboardEngine.js').ServiceContainer} container - DI Container
     */
    constructor(container) {
        if (!container) throw new Error('[WidgetManager] DI Container is required.');

        this.container = container;
        this.root = container.resolve('root');
        this.events = container.resolve('events');
        this.stateManager = container.resolve('StateManager');
        
        // Resolve GridEngine for triggering layout updates after widget creation
        this.gridEngine = container.has('GridEngine') ? container.resolve('GridEngine') : null;

        this.gridElement = this.root.querySelector('.c-dashboard__grid');
        if (!this.gridElement) {
            throw new Error('[WidgetManager] Grid container (.c-dashboard__grid) not found.');
        }

        // Widget Registry: Stores blueprints/factories for different widget types
        this.registry = new Map();
        
        // Active Widgets Map: Tracks currently mounted widget DOM instances
        this.activeWidgets = new Map();

        // Bindings
        this._onStateChange = this._handleStateChange.bind(this);
    }

    /**
     * Bootstraps the manager and subscribes to state changes
     */
    init() {
        this.unsubscribeState = this.stateManager.subscribe(this._onStateChange);
        
        // Initial reconciliation if state already has widgets
        const initialState = this.stateManager.get();
        if (initialState && initialState.widgets) {
            this._reconcileDOM(initialState.widgets);
        }

        Logger.info('Initialized WidgetManager.');
        this.events.emit('widgetManager:initialized');
    }

    /**
     * ==========================================
     * WIDGET REGISTRY
     * ==========================================
     */

    /**
     * Registers a new widget type with its render and behavior logic
     * @param {string} type - Unique identifier for the widget type (e.g., 'line-chart')
     * @param {Object} definition - Factory functions and metadata
     */
    registerWidgetType(type, definition) {
        if (!type || !definition) {
            Logger.error('Invalid widget registration definition.');
            return;
        }
        
        if (this.registry.has(type)) {
            Logger.warn(`Widget type "${type}" is already registered. Overwriting.`);
        }

        this.registry.set(type, {
            renderContent: definition.renderContent || (() => '<div>Empty Widget</div>'),
            onMount: definition.onMount || null,
            onUnmount: definition.onUnmount || null,
            defaultSpanCol: definition.defaultSpanCol || 4,
            defaultSpanRow: definition.defaultSpanRow || 4,
            title: definition.title || 'Untitled Widget'
        });

        Logger.info(`Registered widget type: ${type}`);
    }

    /**
     * ==========================================
     * LIFECYCLE API (CREATE, REMOVE, DUPLICATE)
     * ==========================================
     */

    /**
     * Creates a new widget, appends to DOM, and updates state
     * @param {string} type - Registered widget type
     * @param {Object} [config={}] - Custom overrides (title, spans, state data)
     * @returns {string|null} - The newly created widget ID
     */
    createWidget(type, config = {}) {
        if (!this.registry.has(type)) {
            Logger.error(`Cannot create widget. Type "${type}" is not registered.`);
            return null;
        }

        const blueprint = this.registry.get(type);
        const widgetId = config.id || this._generateId();
        
        const widgetData = {
            id: widgetId,
            type: type,
            title: config.title || blueprint.title,
            data: config.data || {},
            // Grid Engine handles layout, but we define initial sizes here
            spanCol: config.spanCol || blueprint.defaultSpanCol,
            spanRow: config.spanRow || blueprint.defaultSpanRow
        };

        this.stateManager.beginTransaction('WIDGET_CREATE');
        
        const currentState = this.stateManager.get();
        const currentWidgets = currentState.widgets ? [...currentState.widgets] : [];
        
        currentWidgets.push(widgetData);
        
        this.stateManager.set({ widgets: currentWidgets });
        this.stateManager.commitTransaction();

        this.events.emit('widgetManager:created', { widgetId, type });
        
        // Force a layout capture in GridEngine if newly inserted
        if (this.gridEngine && typeof this.gridEngine.captureLayout === 'function') {
            const newLayout = this.gridEngine.captureLayout();
            this.stateManager.set({ layout: newLayout });
        }

        return widgetId;
    }

    /**
     * Removes a widget from state and DOM
     * @param {string} widgetId 
     */
    removeWidget(widgetId) {
        const currentState = this.stateManager.get();
        if (!currentState.widgets) return;

        const widgetExists = currentState.widgets.some(w => w.id === widgetId);
        if (!widgetExists) return;

        this.stateManager.beginTransaction('WIDGET_REMOVE');

        const updatedWidgets = currentState.widgets.filter(w => w.id !== widgetId);
        this.stateManager.set({ widgets: updatedWidgets });

        // Update Layout State to remove the orphaned layout data
        if (currentState.layout) {
            const updatedLayout = currentState.layout.filter(l => l.id !== widgetId);
            this.stateManager.set({ layout: updatedLayout });
        }

        this.stateManager.commitTransaction();
        this.events.emit('widgetManager:removed', { widgetId });
    }

    /**
     * Duplicates an existing widget directly adjacent to it
     * @param {string} widgetId 
     */
    duplicateWidget(widgetId) {
        const currentState = this.stateManager.get();
        if (!currentState.widgets) return;

        const sourceWidget = currentState.widgets.find(w => w.id === widgetId);
        if (!sourceWidget) {
            Logger.error(`Cannot duplicate. Widget ${widgetId} not found.`);
            return;
        }

        // Clone config, generating a new ID and appending "Copy" to title
        const cloneConfig = {
            ...sourceWidget,
            id: this._generateId(),
            title: `${sourceWidget.title} (Copy)`,
            data: JSON.parse(JSON.stringify(sourceWidget.data)) // Deep clone state
        };

        this.createWidget(cloneConfig.type, cloneConfig);
        this.events.emit('widgetManager:duplicated', { sourceId: widgetId, newId: cloneConfig.id });
    }

    /**
     * Clears all widgets from the dashboard
     */
    clearAll() {
        this.stateManager.beginTransaction('WIDGET_CLEAR_ALL');
        this.stateManager.set({ widgets: [], layout: [] });
        this.stateManager.commitTransaction();
        
        Logger.info('Cleared all widgets.');
        this.events.emit('widgetManager:cleared');
    }

    /**
     * ==========================================
     * DOM RECONCILIATION & RENDERING
     * ==========================================
     */

    /**
     * Synchronizes the DOM with the state.widgets array.
     * Crucial for Undo/Redo support.
     * @private
     * @param {Array} stateWidgets 
     */
    _reconcileDOM(stateWidgets) {
        const stateWidgetIds = new Set(stateWidgets.map(w => w.id));
        const domWidgetIds = new Set(this.activeWidgets.keys());

        // 1. Remove widgets that exist in DOM but not in state (e.g., Undo a creation)
        for (const domId of domWidgetIds) {
            if (!stateWidgetIds.has(domId)) {
                this._unmountWidgetDOM(domId);
            }
        }

        // 2. Add or Update widgets that exist in state
        stateWidgets.forEach(widgetData => {
            if (!domWidgetIds.has(widgetData.id)) {
                // Mount new widget (e.g., Redo a creation)
                this._mountWidgetDOM(widgetData);
            } else {
                // Update existing widget content/title if necessary
                this._updateWidgetDOM(widgetData);
            }
        });
    }

    /**
     * Physically constructs and mounts the widget into the Grid container
     * @private
     */
    _mountWidgetDOM(widgetData) {
        const blueprint = this.registry.get(widgetData.type);
        if (!blueprint) {
            Logger.error(`Cannot mount widget ${widgetData.id}. Unknown type: ${widgetData.type}`);
            return;
        }

        // Create Container
        const el = document.createElement('div');
        el.className = 'c-dashboard__widget';
        el.dataset.widgetId = widgetData.id;
        el.dataset.widgetType = widgetData.type;

        // Ensure minimal CSS Grid styles are applied for GridEngine/ResizeEngine
        el.style.gridColumnEnd = `span ${widgetData.spanCol}`;
        el.style.gridRowEnd = `span ${widgetData.spanRow}`;

        // Construct HTML Skeleton
        el.innerHTML = `
            <div class="c-dashboard__widget-header c-dashboard__widget-drag">
                <span class="c-dashboard__widget-title">${this._escapeHTML(widgetData.title)}</span>
                <div class="c-dashboard__widget-actions">
                    <button class="c-btn-icon js-widget-remove" aria-label="Remove Widget">&times;</button>
                </div>
            </div>
            <div class="c-dashboard__widget-content">
                ${blueprint.renderContent(widgetData.data)}
            </div>
            <div class="c-dashboard__widget-resizer"></div>
        `;

        // Bind internal DOM actions
        const removeBtn = el.querySelector('.js-widget-remove');
        if (removeBtn) {
            removeBtn.addEventListener('click', () => this.removeWidget(widgetData.id));
        }

        this.gridElement.appendChild(el);
        this.activeWidgets.set(widgetData.id, el);

        // Execute lifecycle hook
        if (typeof blueprint.onMount === 'function') {
            try {
                blueprint.onMount(el, widgetData.data);
            } catch (err) {
                Logger.error(`Error in onMount hook for widget ${widgetData.id}:`, err);
            }
        }
    }

    /**
     * Safely unmounts and removes a widget from the DOM
     * @private
     */
    _unmountWidgetDOM(widgetId) {
        const el = this.activeWidgets.get(widgetId);
        if (!el) return;

        const widgetType = el.dataset.widgetType;
        const blueprint = this.registry.get(widgetType);

        // Execute lifecycle hook
        if (blueprint && typeof blueprint.onUnmount === 'function') {
            try {
                blueprint.onUnmount(el);
            } catch (err) {
                Logger.error(`Error in onUnmount hook for widget ${widgetId}:`, err);
            }
        }

        el.remove();
        this.activeWidgets.delete(widgetId);
    }

    /**
     * Updates an existing widget's DOM (e.g., title changes) without full re-render
     * @private
     */
    _updateWidgetDOM(widgetData) {
        const el = this.activeWidgets.get(widgetData.id);
        if (!el) return;

        const titleEl = el.querySelector('.c-dashboard__widget-title');
        if (titleEl && titleEl.textContent !== widgetData.title) {
            titleEl.textContent = widgetData.title;
        }

        // Data-driven content updates would be handled here via a generic interface 
        // or re-triggering renderContent if data hash changes.
    }

    /**
     * Reacts to global StateManager updates
     * @private
     */
    _handleStateChange(state) {
        if (state && state.widgets) {
            this._reconcileDOM(state.widgets);
        }
    }

    /**
     * ==========================================
     * UTILITIES
     * ==========================================
     */

    _generateId() {
        return 'w_' + Math.random().toString(36).substring(2, 9);
    }

    _escapeHTML(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    /**
     * Cleanup resources
     */
    destroy() {
        if (typeof this.unsubscribeState === 'function') {
            this.unsubscribeState();
        }

        // Cleanly unmount all active widgets to fire their destructors
        const activeIds = Array.from(this.activeWidgets.keys());
        activeIds.forEach(id => this._unmountWidgetDOM(id));

        this.registry.clear();
        this.activeWidgets.clear();

        Logger.info('Destroyed WidgetManager and unmounted all widgets.');
    }
}
