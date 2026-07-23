/**
 * AIPUSULA DESIGN SYSTEM
 * Module: SelectionToolbar
 * Version: 1.11.0 (Production)
 * Description: Enterprise-grade toolbar with history support and command-integrated layout actions.
 */

export class SelectionToolbar {
    constructor(container) {
        this.container = container;
        this.events = container.resolve('events');
        this.selectionManager = container.resolve('SelectionManager');
        this.undoManager = container.resolve('UndoManager');
        this.layoutService = container.resolve('LayoutService');
        
        this.services = new Map([
            ['selectionManager', this.selectionManager],
            ['undoManager', this.undoManager],
            ['layoutService', this.layoutService]
        ]);

        this.rootElement = null;
        this._initialized = false;
        
        this._onClick = this._handleClick.bind(this);
        this._onSelectionChanged = this._handleSelectionChanged.bind(this);
        this._onHistoryChanged = this._handleHistoryChanged.bind(this);
    }

    init() {
        if (this._initialized) return;
        if (!this._render()) return;
        
        this._bindEvents();
        this.events.on('selectionManager:changed', this._onSelectionChanged);
        this.events.on('undoManager:changed', this._onHistoryChanged);
        
        this._initialized = true;
    }

    _createButton(config) {
        const btn = document.createElement('button');
        btn.className = `c-btn ${config.danger ? 'c-btn--danger' : ''}`;
        btn.dataset.action = config.action;
        btn.dataset.service = config.service;
        btn.textContent = config.label;
        btn.setAttribute('aria-label', config.label);
        if (config.disabled) btn.disabled = true;
        return btn;
    }

    _render() {
        const header = document.querySelector('.c-dashboard__header');
        if (!header) return false;

        this.rootElement = document.createElement('div');
        this.rootElement.className = 'c-selection-toolbar';
        this.rootElement.setAttribute('role', 'toolbar');
        this.rootElement.setAttribute('aria-label', 'Selection Actions');

        const configs = [
            { label: 'Select All', action: 'selectAll', service: 'selectionManager' },
            { label: 'Clear', action: 'clear', service: 'selectionManager', disabled: true },
            { label: 'Duplicate', action: 'duplicateSelection', service: 'selectionManager', disabled: true },
            { label: 'Undo', action: 'undo', service: 'undoManager', disabled: true },
            { label: 'Redo', action: 'redo', service: 'undoManager', disabled: true },
            { label: 'Auto-Align', action: 'align', service: 'layoutService' },
            { label: 'Delete Selected', action: 'deleteSelection', service: 'selectionManager', danger: true, disabled: true }
        ];

        configs.forEach(c => this.rootElement.appendChild(this._createButton(c)));
        header.appendChild(this.rootElement);
        return true;
    }

    _bindEvents() {
        if (!this.rootElement) return;
        this.rootElement.addEventListener('click', this._onClick);
    }

    _handleClick(e) {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        
        const action = btn.dataset.action;
        const serviceKey = btn.dataset.service;
        const service = this.services.get(serviceKey);

        if (service && typeof service[action] === 'function') {
            service[action]();
        }
    }

    _handleSelectionChanged(data) {
        if (!this.rootElement) return;
        const hasSelection = data.selection.length > 0;
        const btns = this.rootElement.querySelectorAll('[data-service="selectionManager"]');
        btns.forEach(b => {
            if (b.dataset.action === 'deleteSelection' || b.dataset.action === 'clear' || b.dataset.action === 'duplicateSelection') {
                b.disabled = !hasSelection;
            }
        });
    }

    _handleHistoryChanged(data) {
        if (!this.rootElement) return;
        const undoBtn = this.rootElement.querySelector('[data-action="undo"]');
        const redoBtn = this.rootElement.querySelector('[data-action="redo"]');
        
        if (undoBtn) undoBtn.disabled = !data.canUndo;
        if (redoBtn) redoBtn.disabled = !data.canRedo;
    }

    destroy() {
        if (!this._initialized) return;

        this.events.off('selectionManager:changed', this._onSelectionChanged);
        this.events.off('undoManager:changed', this._onHistoryChanged);
        
        if (this.rootElement) {
            this.rootElement.removeEventListener('click', this._onClick);
            if (this.rootElement.parentNode) {
                this.rootElement.parentNode.removeChild(this.rootElement);
            }
            this.rootElement = null;
        }
        
        this.selectionManager = null;
        this.undoManager = null;
        this.layoutService = null;
        this.events = null;
        this.services.clear();
        this._initialized = false;
    }
}
