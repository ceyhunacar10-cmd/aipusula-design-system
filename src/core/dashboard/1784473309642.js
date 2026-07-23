/**
 * AIPUSULA DESIGN SYSTEM
 * Module: SelectionToolbar
 * Version: 1.3.0 (Production)
 * Description: Robust enterprise-grade toolbar with safety checks.
 */

export class SelectionToolbar {
    constructor(container) {
        this.container = container;
        this.events = container.resolve('events');
        this.selectionManager = container.resolve('SelectionManager');
        this.rootElement = null;
        this._onClick = this._handleClick.bind(this);
        this._onSelectionChanged = this._handleSelectionChanged.bind(this);
    }

    init() {
        if (!this._render()) {
            return;
        }
        this._bindEvents();
        this.events.on('selectionManager:changed', this._onSelectionChanged);
    }

    _createButton(config) {
        const btn = document.createElement('button');
        btn.className = `c-btn ${config.danger ? 'c-btn--danger' : ''}`;
        btn.dataset.action = config.action;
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
            { label: 'Select All', action: 'selectAll' },
            { label: 'Clear', action: 'clear', disabled: true },
            { label: 'Invert', action: 'invertSelection' },
            { label: 'Undo', action: 'restoreSelection' },
            { label: 'Delete Selected', action: 'deleteSelection', danger: true, disabled: true }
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
        if (typeof this.selectionManager[action] === 'function') {
            this.selectionManager[action]();
        }
    }

    _handleSelectionChanged(data) {
        if (!this.rootElement) return;
        const hasSelection = data.selection.length > 0;
        const btns = this.rootElement.querySelectorAll('button');
        btns.forEach(b => {
            if (b.dataset.action === 'deleteSelection' || b.dataset.action === 'clear') {
                b.disabled = !hasSelection;
            }
        });
    }

    destroy() {
        this.events.off('selectionManager:changed', this._onSelectionChanged);
        
        if (this.rootElement) {
            this.rootElement.removeEventListener('click', this._onClick);
            if (this.rootElement.parentNode) {
                this.rootElement.parentNode.removeChild(this.rootElement);
            }
            this.rootElement = null;
        }
    }
}
