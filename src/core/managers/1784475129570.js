/**
 * AIPUSULA DESIGN SYSTEM
 * Module: SelectionToolbar
 * Version: 2.2.1 (Production)
 * Description: Enterprise-grade toolbar with finalized dependency validation and state synchronization.
 */

export class SelectionToolbar {
    constructor(container) {
        if (!container) throw new Error('[SelectionToolbar] DI Container required.');

        this.container = container;
        this.events = container.resolve('events');
        this.logger = container.resolve('Logger');
        this.selectionManager = container.resolve('SelectionManager');
        this.undoManager = container.resolve('UndoManager');
        this.layoutService = container.resolve('LayoutService');
        this.clipboardService = container.resolve('ClipboardService');
        this.exportService = container.resolve('ExportService');

        const deps = [
            { name: 'events', val: this.events },
            { name: 'Logger', val: this.logger },
            { name: 'SelectionManager', val: this.selectionManager },
            { name: 'UndoManager', val: this.undoManager },
            { name: 'LayoutService', val: this.layoutService },
            { name: 'ClipboardService', val: this.clipboardService },
            { name: 'ExportService', val: this.exportService }
        ];

        deps.forEach(dep => {
            if (!dep.val) throw new Error(`[SelectionToolbar] Required service ${dep.name} missing.`);
        });

        this.services = new Map([
            ['selectionManager', this.selectionManager],
            ['undoManager', this.undoManager],
            ['layoutService', this.layoutService],
            ['clipboardService', this.clipboardService],
            ['exportService', this.exportService]
        ]);

        this.rootElement = null;
        this._initialized = false;
        
        this._onClick = this._handleClick.bind(this);
        this._handlers = {
            selection: this._updateSelectionState.bind(this),
            history: this._updateHistoryState.bind(this),
            clipboard: this._updateClipboardState.bind(this),
            exportCompleted: this._handleExportCompleted.bind(this),
            exportError: this._handleExportError.bind(this)
        };
    }

    init() {
        if (this._initialized) return;
        if (!this._render()) return;
        
        this._bindEvents();
        this._syncInitialState();
        
        this._initialized = true;
    }

    _bindEvents() {
        if (!this.rootElement) return;
        this.rootElement.addEventListener('click', this._onClick);
        
        this.events.on('selectionManager:changed', this._handlers.selection);
        this.events.on('undoManager:changed', this._handlers.history);
        this.events.on('clipboard:changed', this._handlers.clipboard);
        this.events.on('export:completed', this._handlers.exportCompleted);
        this.events.on('export:error', this._handlers.exportError);
    }

    _syncInitialState() {
        this._updateSelectionState({ selection: this.selectionManager.getSelection() });
        this._updateHistoryState({ 
            canUndo: this.undoManager.canUndo(), 
            canRedo: this.undoManager.canRedo() 
        });
        this._updateClipboardState({ hasData: this.clipboardService.hasData() });
    }

    _render() {
        const header = document.querySelector('.c-dashboard__header');
        if (!header) return false;

        this.rootElement = document.createElement('div');
        this.rootElement.className = 'c-selection-toolbar';
        this.rootElement.setAttribute('role', 'toolbar');
        this.rootElement.setAttribute('aria-label', 'Dashboard Actions');

        const buttons = [
            { label: 'Select All', action: 'selectAll', service: 'selectionManager' },
            { label: 'Clear', action: 'clear', service: 'selectionManager', disabled: true },
            { label: 'Copy', action: 'copySelection', service: 'selectionManager', disabled: true },
            { label: 'Paste', action: 'paste', service: 'clipboardService', disabled: true },
            { label: 'Duplicate', action: 'duplicateSelection', service: 'selectionManager', disabled: true },
            { label: 'Delete', action: 'deleteSelection', service: 'selectionManager', danger: true, disabled: true },
            { label: 'Auto Align', action: 'align', service: 'layoutService', disabled: true },
            { label: 'Download', action: 'export', service: 'exportService', disabled: true },
            { label: 'Undo', action: 'undo', service: 'undoManager', disabled: true },
            { label: 'Redo', action: 'redo', service: 'undoManager', disabled: true }
        ];

        buttons.forEach(btnConfig => {
            this.rootElement.appendChild(this._createButton(btnConfig));
        });

        header.appendChild(this.rootElement);
        return true;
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

    _handleClick(e) {
        const btn = e.target.closest('[data-action]');
        if (!btn || btn.disabled) return;
        
        const action = btn.dataset.action;
        const service = this.services.get(btn.dataset.service);

        if (service && typeof service[action] === 'function') {
            service[action]();
        }
    }

    _updateSelectionState(data) {
        if (!this.rootElement) return;
        const hasSelection = data.selection?.length > 0;
        const selectionBtns = ['copySelection', 'duplicateSelection', 'deleteSelection', 'align', 'export', 'clear'];
        
        this.rootElement.querySelectorAll('[data-service="selectionManager"], [data-service="layoutService"], [data-service="exportService"]')
            .forEach(btn => {
                if (selectionBtns.includes(btn.dataset.action)) {
                    btn.disabled = !hasSelection;
                }
            });
    }

    _updateHistoryState(data) {
        if (!this.rootElement) return;
        const undoBtn = this.rootElement.querySelector('[data-action="undo"]');
        const redoBtn = this.rootElement.querySelector('[data-action="redo"]');
        
        if (undoBtn) undoBtn.disabled = !data.canUndo;
        if (redoBtn) redoBtn.disabled = !data.canRedo;
    }

    _updateClipboardState(data) {
        if (!this.rootElement) return;
        const pasteBtn = this.rootElement.querySelector('[data-action="paste"]');
        if (pasteBtn) pasteBtn.disabled = !data.hasData;
    }

    _handleExportCompleted() {
        this.logger.info('[SelectionToolbar] Export completed successfully.');
    }

    _handleExportError(error) {
        this.logger.error(`[SelectionToolbar] Export failed: ${error?.message || 'Unknown error'}`);
    }

    destroy() {
        if (!this._initialized) return;

        this.events.off('selectionManager:changed', this._handlers.selection);
        this.events.off('undoManager:changed', this._handlers.history);
        this.events.off('clipboard:changed', this._handlers.clipboard);
        this.events.off('export:completed', this._handlers.exportCompleted);
        this.events.off('export:error', this._handlers.exportError);
        
        if (this.rootElement) {
            this.rootElement.removeEventListener('click', this._onClick);
            if (this.rootElement.parentNode) {
                this.rootElement.parentNode.removeChild(this.rootElement);
            }
            this.rootElement = null;
        }
        
        this.services.clear();
        this.container = null;
        this.events = null;
        this.selectionManager = null;
        this.undoManager = null;
        this.layoutService = null;
        this.clipboardService = null;
        this.exportService = null;
        this.logger = null;
        this._handlers = null;
        this._onClick = null;
        this._initialized = false;
    }
}
