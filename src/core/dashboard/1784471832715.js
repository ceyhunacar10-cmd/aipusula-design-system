/**
 * AIPUSULA DESIGN SYSTEM
 * Module: SelectionManager
 * Version: 1.3.0 (Production)
 * Description: Enterprise-grade centralized selection management system for dashboard widgets.
 * Features: High-performance marque selection, range selection (Shift+Click), 
 * robust history tracking, keyboard navigation, and optimized DOM interactions.
 */

import { Logger } from './DashboardEngine.js';

/**
 * Configuration Constants
 * @constant {Object}
 */
const SELECTION_CONFIG = Object.freeze({
    MODIFIERS: {
        MULTI: 'ctrlKey',
        RANGE: 'shiftKey'
    },
    CSS: {
        MARQUEE: 'c-selection-marquee',
        SELECTED: 'is-selected'
    },
    ARIA: {
        SELECTED: 'aria-selected'
    }
});

export class SelectionManager {
    /**
     * @param {import('./DashboardEngine.js').ServiceContainer} container
     */
    constructor(container) {
        if (!container) throw new Error('[SelectionManager] DI Container is required.');

        this.container = container;
        this.events = container.resolve('events');
        this.stateManager = container.resolve('StateManager');
        this.focusManager = container.resolve('FocusManager');
        this.widgetManager = container.resolve('WidgetManager');
        this.shortcutManager = container.resolve('ShortcutManager');

        this.gridElement = document.querySelector('.c-dashboard__grid');
        if (!this.gridElement) {
            throw new Error('[SelectionManager] Grid element not found.');
        }

        this.state = {
            selectedWidgets: new Set(),
            activeWidget: null,
            anchorWidget: null,
            selectionBox: { startX: 0, startY: 0, endX: 0, endY: 0 },
            isSelecting: false,
            isLocked: false,
            selectionHistory: [],
            _rafId: null
        };

        this.elements = { marquee: null };

        // Bind event handlers
        this._onPointerDown = this._handlePointerDown.bind(this);
        this._onPointerMove = this._handlePointerMove.bind(this);
        this._onPointerUp = this._handlePointerUp.bind(this);
        this._onWidgetRemoved = this._handleWidgetRemoved.bind(this);
        this._onKeyDown = this._handleKeyDown.bind(this);
    }

    /**
     * Initializes the manager
     */
    init() {
        this._buildMarqueeDOM();
        this._bindEvents();
        this._registerShortcuts();

        this.events.on('widgetManager:removed', this._onWidgetRemoved);

        Logger.info('SelectionManager v1.3.0 initialized.');
        this.events.emit('selectionManager:initialized');
    }

    /**
     * ==========================================
     * PUBLIC API
     * ==========================================
     */

    select(widgetId, append = false) {
        if (this.state.isLocked || !widgetId) return;
        
        if (!append) this.clear();
        
        this.state.selectedWidgets.add(widgetId);
        this.state.activeWidget = widgetId;
        this.state.anchorWidget = widgetId;

        this._applyDOMSelection();
        this._updateFocus(widgetId);
        
        this.events.emit('selectionManager:selected', { widgetId });
        this.events.emit('selectionManager:changed', { selection: Array.from(this.state.selectedWidgets) });
    }

    selectMultiple(widgetIds) {
        if (this.state.isLocked) return;
        
        widgetIds.forEach(id => {
            if (id) this.state.selectedWidgets.add(id);
        });

        this._applyDOMSelection();
        this.events.emit('selectionManager:changed', { selection: Array.from(this.state.selectedWidgets) });
    }

    toggle(widgetId) {
        if (this.state.selectedWidgets.has(widgetId)) {
            this.deselect(widgetId);
        } else {
            this.select(widgetId, true);
        }
    }

    deselect(widgetId) {
        if (this.state.selectedWidgets.delete(widgetId)) {
            if (this.state.activeWidget === widgetId) this.state.activeWidget = null;
            this._applyDOMSelection();
            this.events.emit('selectionManager:deselected', { widgetId });
            this.events.emit('selectionManager:changed', { selection: Array.from(this.state.selectedWidgets) });
        }
    }

    clear() {
        if (this.state.selectedWidgets.size === 0) return;
        
        this.state.selectedWidgets.clear();
        this.state.activeWidget = null;
        this.state.anchorWidget = null;
        
        this._applyDOMSelection();
        this.events.emit('selectionManager:cleared');
        this.events.emit('selectionManager:changed', { selection: [] });
    }

    selectAll() {
        this.selectMultiple(this._getAllWidgetIds());
    }

    invertSelection() {
        const all = this._getAllWidgetIds();
        const next = new Set();
        all.forEach(id => { if (!this.state.selectedWidgets.has(id)) next.add(id); });

        this.clear();
        this.selectMultiple(Array.from(next));
    }

    saveSelection(reason = 'USER_ACTION', type = 'SNAPSHOT') {
        this.state.selectionHistory.push({
            timestamp: Date.now(),
            selection: new Set(this.state.selectedWidgets),
            reason,
            type,
            userAction: true
        });
        
        if (this.state.selectionHistory.length > 50) this.state.selectionHistory.shift();
    }

    restoreSelection() {
        const entry = this.state.selectionHistory.pop();
        if (!entry) return;
        
        this.state.selectedWidgets = new Set(entry.selection);
        this._applyDOMSelection();
    }

    /**
     * ==========================================
     * INTERNAL LOGIC
     * ==========================================
     */

    _handlePointerDown(e) {
        const widgetEl = e.target.closest('.c-dashboard__widget');
        
        if (widgetEl) {
            const widgetId = widgetEl.dataset.widgetId;
            const isMulti = e[SELECTION_CONFIG.MODIFIERS.MULTI];
            const isRange = e[SELECTION_CONFIG.MODIFIERS.RANGE];

            // Capture pointer for reliable selection interaction
            this.gridElement.setPointerCapture(e.pointerId);

            if (isRange && this.state.anchorWidget) {
                this._selectRange(this.state.anchorWidget, widgetId);
            } else if (isMulti) {
                this.toggle(widgetId);
            } else {
                this.select(widgetId);
            }
        } else {
            this.clear();
            this.startMarquee(e.clientX, e.clientY);
        }
    }

    _handlePointerMove(e) {
        if (!this.state.isSelecting) return;
        
        if (this.state._rafId) cancelAnimationFrame(this.state._rafId);
        this.state._rafId = requestAnimationFrame(() => {
            this.updateMarquee(e.clientX, e.clientY);
        });
    }

    _handlePointerUp(e) {
        this.gridElement.releasePointerCapture(e.pointerId);
        if (this.state.isSelecting) this.finishMarquee();
    }

    _handleKeyDown(e) {
        const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
        if (!arrows.includes(e.key)) return;
        
        const all = this._getAllWidgetElements();
        const active = this.state.activeWidget || all[0]?.dataset.widgetId;
        const currentIndex = all.findIndex(el => el.dataset.widgetId === active);
        
        let nextIndex = currentIndex;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIndex = Math.min(all.length - 1, currentIndex + 1);
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIndex = Math.max(0, currentIndex - 1);
        
        const nextId = all[nextIndex]?.dataset.widgetId;
        if (nextId) {
            e.preventDefault();
            if (e.shiftKey) this.select(nextId, true);
            else this.select(nextId);
        }
    }

    _selectRange(anchorId, targetId) {
        const all = this._getAllWidgetElements();
        const anchorIdx = all.findIndex(el => el.dataset.widgetId === anchorId);
        const targetIdx = all.findIndex(el => el.dataset.widgetId === targetId);

        if (anchorIdx === -1 || targetIdx === -1) return;

        const start = Math.min(anchorIdx, targetIdx);
        const end = Math.max(anchorIdx, targetIdx);
        
        this.clear();
        const rangeIds = [];
        for (let i = start; i <= end; i++) {
            rangeIds.push(all[i].dataset.widgetId);
        }
        this.selectMultiple(rangeIds);
    }

    _getAllWidgetElements() {
        return Array.from(this.gridElement.querySelectorAll('.c-dashboard__widget'));
    }

    _getAllWidgetIds() {
        return this._getAllWidgetElements().map(el => el.dataset.widgetId);
    }

    _bindEvents() {
        this.gridElement.addEventListener('pointerdown', this._onPointerDown);
        document.addEventListener('pointermove', this._onPointerMove);
        document.addEventListener('pointerup', this._onPointerUp);
        document.addEventListener('keydown', this._onKeyDown);
    }

    _handleWidgetRemoved(data) {
        this.deselect(data.widgetId);
        if (this.state.anchorWidget === data.widgetId) this.state.anchorWidget = null;
    }

    _registerShortcuts() {
        this.shortcutManager.register('ctrl+a', () => this.selectAll(), { context: 'dashboard' });
        this.shortcutManager.register('ctrl+d', () => this.clear(), { context: 'dashboard' });
        this.shortcutManager.register('delete', () => this._deleteSelection(), { context: 'dashboard' });
        this.shortcutManager.register('backspace', () => this._deleteSelection(), { context: 'dashboard' });
        this.shortcutManager.register('escape', () => this.clear(), { context: 'dashboard' });
    }

    _deleteSelection() {
        this.saveSelection('DELETE_ACTION', 'COMMAND');
        this.state.selectedWidgets.forEach(id => this.widgetManager.removeWidget(id));
        this.clear();
    }

    _applyDOMSelection() {
        const widgets = this.gridElement.querySelectorAll('.c-dashboard__widget');
        widgets.forEach(el => {
            const isSelected = this.state.selectedWidgets.has(el.dataset.widgetId);
            el.classList.toggle(SELECTION_CONFIG.CSS.SELECTED, isSelected);
            el.setAttribute(SELECTION_CONFIG.ARIA.SELECTED, isSelected);
        });
    }

    _updateFocus(widgetId) {
        const el = this.gridElement.querySelector(`[data-widget-id="${widgetId}"]`);
        if (el) this.focusManager.focus(el);
    }

    _buildMarqueeDOM() {
        const el = document.createElement('div');
        el.className = SELECTION_CONFIG.CSS.MARQUEE;
        el.style.cssText = 'position:fixed;display:none;pointer-events:none;z-index:9999;';
        document.body.appendChild(el);
        this.elements = { marquee: el };
    }

    startMarquee(x, y) {
        this.state.isSelecting = true;
        this.state.selectionBox = { startX: x, startY: y, endX: x, endY: y };
        this.events.emit('selectionManager:marqueeStarted');
    }

    updateMarquee(x, y) {
        this.state.selectionBox.endX = x;
        this.state.selectionBox.endY = y;
        this._updateMarqueeDOM();
        this._resolveMarqueeSelection();
        this.events.emit('selectionManager:marqueeUpdated');
    }

    finishMarquee() {
        if (!this.state.isSelecting) return;
        this.state.isSelecting = false;
        this.elements.marquee.style.display = 'none';
        this.events.emit('selectionManager:marqueeFinished');
    }

    _updateMarqueeDOM() {
        const { startX, startY, endX, endY } = this.state.selectionBox;
        const left = Math.min(startX, endX);
        const top = Math.min(startY, endY);
        const width = Math.abs(startX - endX);
        const height = Math.abs(startY - endY);

        const el = this.elements.marquee;
        el.style.display = 'block';
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.style.width = `${width}px`;
        el.style.height = `${height}px`;
    }

    _resolveMarqueeSelection() {
        const { startX, startY, endX, endY } = this.state.selectionBox;
        const rect = {
            left: Math.min(startX, endX),
            top: Math.min(startY, endY),
            right: Math.max(startX, endX),
            bottom: Math.max(startY, endY)
        };

        const widgets = this.gridElement.querySelectorAll('.c-dashboard__widget');
        const nextSelection = new Set();

        widgets.forEach(el => {
            const wRect = el.getBoundingClientRect();
            if (!(wRect.right < rect.left || wRect.left > rect.right || wRect.bottom < rect.top || wRect.top > rect.bottom)) {
                nextSelection.add(el.dataset.widgetId);
            }
        });

        this.state.selectedWidgets = nextSelection;
        this._applyDOMSelection();
    }

    destroy() {
        if (this.state._rafId) cancelAnimationFrame(this.state._rafId);
        
        this.gridElement.removeEventListener('pointerdown', this._onPointerDown);
        document.removeEventListener('pointermove', this._onPointerMove);
        document.removeEventListener('pointerup', this._onPointerUp);
        document.removeEventListener('keydown', this._onKeyDown);
        
        this.events.off('widgetManager:removed', this._onWidgetRemoved);
        
        if (this.elements.marquee) this.elements.marquee.remove();
        
        this.state.selectedWidgets.clear();
        this.state.selectionHistory = [];
        
        Logger.info('SelectionManager destroyed.');
        this.events.emit('selectionManager:destroyed');
    }
}
