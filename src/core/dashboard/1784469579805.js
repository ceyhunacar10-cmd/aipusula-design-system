/**
 * AIPUSULA DESIGN SYSTEM
 * Module: GridEngine
 * Version: 1.2.0 (Production)
 * Description: Advanced dashboard layout engine using Pointer Events for 60fps 
 * drag & drop, CSS Grid snapping, and cascading collision detection. 
 * Deeply integrated with StateManager and ServiceContainer.
 */

import { Logger } from './DashboardEngine.js';

/**
 * Configuration Constants
 */
const MAX_COLLISION_ITERATIONS = 100;

export class GridEngine {
    /**
     * Initializes the GridEngine via Dependency Injection Container
     * @param {import('./DashboardEngine.js').ServiceContainer} container - DI Container
     */
    constructor(container) {
        if (!container) throw new Error('[GridEngine] DI Container is required.');

        this.container = container;
        this.root = container.resolve('root');
        this.events = container.resolve('events');
        this.stateManager = container.resolve('StateManager');
        this.options = container.resolve('options');

        this.gridElement = this.root.querySelector('.c-dashboard__grid');
        if (!this.gridElement) {
            throw new Error('[GridEngine] Grid container (.c-dashboard__grid) not found.');
        }

        // Engine State
        this.columns = this.options.gridColumns || 12;
        this.rowHeight = this.options.rowHeight || 100; // Base row height in px
        this.gap = this.options.gridGap || 16; // Grid gap in px
        
        // Drag Interaction State
        this.dragState = {
            isDragging: false,
            widget: null,
            ghost: null,
            startX: 0,
            startY: 0,
            offsetX: 0,
            offsetY: 0,
            pointerId: null,
            rafId: null,
            ghostCol: 1,
            ghostRow: 1
        };

        // Bound Event Listeners for precise cleanup
        this._onPointerDown = this._handlePointerDown.bind(this);
        this._onPointerMove = this._handlePointerMove.bind(this);
        this._onPointerUp = this._handlePointerUp.bind(this);
        this._onKeyDown = this._handleKeyDown.bind(this);
        this._onStateChange = this._handleStateChange.bind(this);
        this._onResize = this._calculateGridMetrics.bind(this);
    }

    /**
     * Bootstraps the engine, binds events, and calculates initial metrics
     */
    init() {
        this._calculateGridMetrics();
        this._bindEvents();
        
        // Subscribe to state changes to apply layout updates (e.g., Undo/Redo)
        this.unsubscribeState = this.stateManager.subscribe(this._onStateChange);
        
        Logger.info(`Initialized with ${this.columns} columns.`);
        this.events.emit('gridEngine:initialized', { columns: this.columns });
    }

    /**
     * Binds DOM and Global events
     * @private
     */
    _bindEvents() {
        this.gridElement.addEventListener('pointerdown', this._onPointerDown);
        this.events.on('dashboard:resize', this._onResize);
    }

    /**
     * Calculates dynamic metrics based on current DOM dimensions
     * @private
     */
    _calculateGridMetrics() {
        const style = window.getComputedStyle(this.gridElement);
        this.gridWidth = this.gridElement.getBoundingClientRect().width;
        
        const cssGap = parseFloat(style.gap);
        this.gap = isNaN(cssGap) ? this.options.gridGap || 16 : cssGap;
        this.columnWidth = (this.gridWidth - (this.gap * (this.columns - 1))) / this.columns;
    }

    /**
     * ==========================================
     * POINTER EVENTS (DRAG & DROP)
     * ==========================================
     */

    _handlePointerDown(e) {
        // Only accept primary pointer (left click / touch)
        if (!e.isPrimary || e.button !== 0) return;

        const dragHandle = e.target.closest('.c-dashboard__widget-drag');
        if (!dragHandle) return;

        const widget = dragHandle.closest('.c-dashboard__widget');
        if (!widget) return;

        e.preventDefault();
        
        this.dragState.isDragging = true;
        this.dragState.widget = widget;
        this.dragState.pointerId = e.pointerId;
        
        // Calculate initial offsets relative to the grid
        const rect = widget.getBoundingClientRect();
        const gridRect = this.gridElement.getBoundingClientRect();
        
        this.dragState.startX = rect.left - gridRect.left;
        this.dragState.startY = rect.top - gridRect.top;
        this.dragState.offsetX = e.clientX - rect.left;
        this.dragState.offsetY = e.clientY - rect.top;

        // Visual preparation
        this._createGhost(widget);
        
        widget.style.position = 'absolute';
        widget.style.zIndex = '1000';
        widget.style.width = `${rect.width}px`;
        widget.style.height = `${rect.height}px`;
        widget.style.willChange = 'transform';
        widget.classList.add('is-dragging');

        // Apply initial transform
        this._updateWidgetTransform(this.dragState.startX, this.dragState.startY);

        // Bind transient events
        this.gridElement.setPointerCapture(e.pointerId);
        this.gridElement.addEventListener('pointermove', this._onPointerMove);
        this.gridElement.addEventListener('pointerup', this._onPointerUp);
        this.gridElement.addEventListener('pointercancel', this._onPointerUp);
        document.addEventListener('keydown', this._onKeyDown); // For Escape cancellation

        // Notify StateManager to begin batching DOM reflows
        this.stateManager.beginTransaction('WIDGET_MOVE');
        this.events.emit('gridEngine:dragStart', { widgetId: widget.dataset.widgetId });
    }

    _handlePointerMove(e) {
        if (!this.dragState.isDragging || e.pointerId !== this.dragState.pointerId) return;

        const gridRect = this.gridElement.getBoundingClientRect();
        const rawX = e.clientX - gridRect.left - this.dragState.offsetX;
        const rawY = e.clientY - gridRect.top - this.dragState.offsetY;

        if (this.dragState.rafId) cancelAnimationFrame(this.dragState.rafId);
        
        this.dragState.rafId = requestAnimationFrame(() => {
            this._updateWidgetTransform(rawX, rawY);
            this._updateGhostPosition(rawX, rawY);
        });
    }

    _handlePointerUp(e) {
        if (!this.dragState.isDragging || e.pointerId !== this.dragState.pointerId) return;

        if (this.dragState.rafId) cancelAnimationFrame(this.dragState.rafId);

        const { widget, ghost, ghostCol, ghostRow } = this.dragState;

        this._cleanupTransientEvents(e.pointerId);

        // Reset widget styles
        widget.classList.remove('is-dragging');
        widget.style.position = '';
        widget.style.zIndex = '';
        widget.style.width = '';
        widget.style.height = '';
        widget.style.transform = '';
        widget.style.willChange = '';

        // Apply final resolved coordinates
        widget.style.gridColumnStart = ghostCol;
        widget.style.gridRowStart = ghostRow;

        ghost.remove();

        // Save layout to state
        const newLayout = this.captureLayout();
        this.stateManager.set({ layout: newLayout });
        this.stateManager.commitTransaction();

        this.events.emit('gridEngine:dragEnd', { widgetId: widget.dataset.widgetId });
        this._resetDragState();
    }

    /**
     * Handles keyboard events during drag (e.g., Cancellation)
     */
    _handleKeyDown(e) {
        if (e.key === 'Escape' && this.dragState.isDragging) {
            this._cancelDrag();
        }
    }

    /**
     * Cancels the active drag, performs a rollback, and cleans up DOM.
     * @private
     */
    _cancelDrag() {
        if (this.dragState.rafId) cancelAnimationFrame(this.dragState.rafId);
        
        this._cleanupTransientEvents(this.dragState.pointerId);

        const { widget, ghost } = this.dragState;
        
        widget.classList.remove('is-dragging');
        widget.style.position = '';
        widget.style.zIndex = '';
        widget.style.width = '';
        widget.style.height = '';
        widget.style.transform = '';
        widget.style.willChange = '';

        if (ghost) ghost.remove();

        // Rollback transaction to revert any collision side-effects
        this.stateManager.rollbackTransaction();

        Logger.info('Drag operation canceled via Escape.');
        this.events.emit('gridEngine:dragCanceled', { widgetId: widget.dataset.widgetId });
        
        this._resetDragState();
    }

    /**
     * Cleans up listeners tied to an active drag
     */
    _cleanupTransientEvents(pointerId) {
        if (pointerId !== null) {
            try { this.gridElement.releasePointerCapture(pointerId); } catch(err) { /* ignore if already lost */ }
        }
        this.gridElement.removeEventListener('pointermove', this._onPointerMove);
        this.gridElement.removeEventListener('pointerup', this._onPointerUp);
        this.gridElement.removeEventListener('pointercancel', this._onPointerUp);
        document.removeEventListener('keydown', this._onKeyDown);
    }

    _resetDragState() {
        this.dragState = {
            isDragging: false,
            widget: null,
            ghost: null,
            startX: 0, startY: 0, offsetX: 0, offsetY: 0,
            pointerId: null, rafId: null,
            ghostCol: 1, ghostRow: 1
        };
    }

    /**
     * ==========================================
     * GHOST & VIRTUAL GRID COLLISION LOGIC
     * ==========================================
     */

    _createGhost(originalWidget) {
        const ghost = document.createElement('div');
        // Visual styles should now be handled via .c-dashboard__widget--ghost in Dashboard.css
        ghost.classList.add('c-dashboard__widget', 'c-dashboard__widget--empty', 'c-dashboard__widget--ghost');
        
        const rect = this._getGridRect(originalWidget);
        
        ghost.style.gridColumnStart = rect.c;
        ghost.style.gridColumnEnd = `span ${rect.w}`;
        ghost.style.gridRowStart = rect.r;
        ghost.style.gridRowEnd = `span ${rect.h}`;
        
        this.gridElement.appendChild(ghost);
        this.dragState.ghost = ghost;
        
        // Cache initial ghost coordinates
        this.dragState.ghostCol = rect.c;
        this.dragState.ghostRow = rect.r;
    }

    _updateWidgetTransform(x, y) {
        this.dragState.widget.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }

    _updateGhostPosition(x, y) {
        const boundedX = Math.max(0, Math.min(x, this.gridWidth - this.columnWidth));
        const boundedY = Math.max(0, y); 

        const targetCol = Math.round(boundedX / (this.columnWidth + this.gap)) + 1;
        const targetRow = Math.round(boundedY / (this.rowHeight + this.gap)) + 1;

        if (this.dragState.ghostCol !== targetCol || this.dragState.ghostRow !== targetRow) {
            this.dragState.ghostCol = targetCol;
            this.dragState.ghostRow = targetRow;
            
            this.dragState.ghost.style.gridColumnStart = targetCol;
            this.dragState.ghost.style.gridRowStart = targetRow;
            
            // Execute cascading grid collision resolution
            this._resolveGridCollisions();
        }
    }

    /**
     * Virtual Grid Layout Solver
     * Iteratively resolves intersections by pushing overlapping items downwards.
     * @private
     */
    _resolveGridCollisions() {
        const ghostRect = this._getGridRect(this.dragState.ghost);
        
        // Gather all static widgets
        const widgets = Array.from(this.gridElement.querySelectorAll('.c-dashboard__widget:not(.is-dragging):not(.c-dashboard__widget--empty)'));
        const layout = widgets.map(w => ({
            el: w,
            ...this._getGridRect(w)
        }));

        let hasCollisions = true;
        let safetyCounter = 0; // Prevent infinite loops in edge cases

        // Iterative cascading resolution (Gravity push-down)
        while (hasCollisions && safetyCounter < MAX_COLLISION_ITERATIONS) {
            hasCollisions = false;
            safetyCounter++;

            for (let i = 0; i < layout.length; i++) {
                const w = layout[i];
                
                // Check intersection with ghost
                if (this._isIntersecting(ghostRect, w)) {
                    w.r = ghostRect.r + ghostRect.h;
                    hasCollisions = true;
                }

                // Check intersection with other layout items
                for (let j = 0; j < layout.length; j++) {
                    if (i === j) continue;
                    const other = layout[j];

                    if (this._isIntersecting(w, other)) {
                        // Push the lower one further down
                        if (w.r <= other.r) {
                            other.r = w.r + w.h;
                        } else {
                            w.r = other.r + other.h;
                        }
                        hasCollisions = true;
                    }
                }
            }
        }

        if (safetyCounter >= MAX_COLLISION_ITERATIONS) {
            Logger.warn('Collision resolution hit iteration limit. Possible grid constraint conflict.');
        }

        // Apply resolved layout to DOM elements
        layout.forEach(w => {
            if (parseInt(w.el.style.gridRowStart, 10) !== w.r) {
                w.el.style.gridRowStart = w.r;
                w.el.classList.add('is-shifting');
                setTimeout(() => w.el.classList.remove('is-shifting'), 300);
            }
        });
    }

    /**
     * Extracts grid coordinates and spans (c, r, w, h) from a DOM element
     * @param {HTMLElement} el 
     */
    _getGridRect(el) {
        // We prefer inline styles if present (as they reflect active engine state)
        // Fallback to computed style if needed
        const getSpan = (val) => {
            if (!val || val === 'auto') return 1;
            if (val.includes('span')) return parseInt(val.replace('span', '').trim(), 10) || 1;
            return 1;
        };

        const style = el.style;
        const comp = window.getComputedStyle(el);

        const colStart = parseInt(style.gridColumnStart || comp.gridColumnStart, 10) || 1;
        const rowStart = parseInt(style.gridRowStart || comp.gridRowStart, 10) || 1;
        
        const colW = getSpan(style.gridColumnEnd || comp.gridColumnEnd);
        const rowH = getSpan(style.gridRowEnd || comp.gridRowEnd);

        return { c: colStart, r: rowStart, w: colW, h: rowH };
    }

    /**
     * Checks if two virtual grid rectangles intersect
     */
    _isIntersecting(a, b) {
        return (a.c < b.c + b.w) && 
               (a.c + a.w > b.c) && 
               (a.r < b.r + b.h) && 
               (a.r + a.h > b.r);
    }

    /**
     * ==========================================
     * PUBLIC API
     * ==========================================
     */

    captureLayout() {
        const layout = [];
        const widgets = this.gridElement.querySelectorAll('.c-dashboard__widget:not(.c-dashboard__widget--empty)');
        
        widgets.forEach((widget) => {
            const rect = this._getGridRect(widget);
            layout.push({
                id: widget.dataset.widgetId || widget.id,
                colStart: rect.c,
                colEnd: `span ${rect.w}`,
                rowStart: rect.r,
                rowEnd: `span ${rect.h}`
            });
        });

        return layout;
    }

    applyLayout(layoutConfig) {
        if (!Array.isArray(layoutConfig)) return;

        layoutConfig.forEach(config => {
            const widget = this.gridElement.querySelector(`[data-widget-id="${config.id}"], #${config.id}`);
            if (widget) {
                if (config.colStart) widget.style.gridColumnStart = config.colStart;
                if (config.colEnd) widget.style.gridColumnEnd = config.colEnd;
                if (config.rowStart) widget.style.gridRowStart = config.rowStart;
                if (config.rowEnd) widget.style.gridRowEnd = config.rowEnd;
            }
        });
    }

    _handleStateChange(state) {
        // Re-apply the DOM layout if the StateManager dictates a new truth (e.g. Undo/Redo)
        if (state && state.layout && !this.dragState.isDragging) {
            this.applyLayout(state.layout);
        }
    }

    destroy() {
        // 1. Remove Pointer/DOM bindings
        if (this.gridElement) {
            this.gridElement.removeEventListener('pointerdown', this._onPointerDown);
        }
        
        // 2. Remove transient bindings if destroy is called mid-drag
        this._cleanupTransientEvents(this.dragState.pointerId);
        
        // 3. Remove Global Events
        this.events.off('dashboard:resize', this._onResize);
        
        // 4. Cleanup Subscriptions
        if (typeof this.unsubscribeState === 'function') {
            this.unsubscribeState();
        }

        // 5. Cleanup pending frame requests
        if (this.dragState.rafId) cancelAnimationFrame(this.dragState.rafId);

        Logger.info('Destroyed and memory cleaned.');
    }
}
