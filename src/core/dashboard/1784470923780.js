/**
 * AIPUSULA DESIGN SYSTEM
 * Module: FocusManager
 * Version: 1.1.0 (Production)
 * Description: Enterprise-grade centralized Focus Management module.
 * Features: Priority-based Scoping, Focus Strategies (first/last/remember),
 * WeakRef compatibility layer, and IdGenerator integration.
 */

import { Logger } from './DashboardEngine.js';

/**
 * Global Configuration
 * @constant {Object}
 */
const FOCUS_CONFIG = Object.freeze({
    SELECTORS: [
        'a[href]:not([tabindex="-1"])',
        'button:not([disabled]):not([tabindex="-1"])',
        'input:not([disabled]):not([tabindex="-1"])',
        'textarea:not([disabled]):not([tabindex="-1"])',
        'select:not([disabled]):not([tabindex="-1"])',
        'details:not([tabindex="-1"])',
        '[tabindex]:not([tabindex="-1"])',
        '[contenteditable]:not([tabindex="-1"])'
    ].join(', '),
    KEYS: {
        TAB: 'Tab'
    },
    STRATEGIES: {
        FIRST: 'first',
        LAST: 'last',
        REMEMBER: 'remember'
    },
    DEFAULT_PRIORITY: 0
});

/**
 * Fallback implementation for WeakRef
 */
const SafeWeakRef = typeof WeakRef !== 'undefined' 
    ? WeakRef 
    : class {
        constructor(obj) { this._obj = obj; }
        deref() { return this._obj; }
    };

/**
 * Centralized ID Generator Utility
 */
const IdGenerator = Object.freeze({
    generate: (prefix = 'id') => `${prefix}_${Math.random().toString(36).substring(2, 9)}`
});

export class FocusManager {
    /**
     * Initializes the FocusManager via Dependency Injection Container
     * @param {import('./DashboardEngine.js').ServiceContainer} container 
     */
    constructor(container) {
        if (!container) throw new Error('[FocusManager] DI Container is required.');

        this.container = container;
        this.events = container.resolve('events');

        this.state = {
            isLocked: false,
            currentFocus: null,
            lockedElement: null
        };

        this._scopeStack = [];
        this._savedFocusStack = [];
        this._focusHistory = [];

        this._onKeyDown = this._handleKeyDown.bind(this);
        this._onFocusIn = this._handleFocusIn.bind(this);
    }

    init() {
        this._bindEvents();
        
        if (document.activeElement && document.activeElement !== document.body) {
            this.state.currentFocus = document.activeElement;
            this._addToHistory(document.activeElement);
        }

        Logger.info('FocusManager v1.1.0 initialized.');
        this.events.emit('focusManager:initialized');
    }

    focus(element) {
        if (this.state.isLocked) return;

        if (this._isFocusable(element)) {
            element.focus({ preventScroll: false });
        } else if (element) {
            element.setAttribute('tabindex', '-1');
            element.focus({ preventScroll: false });
        }
    }

    blur(element) {
        if (this.state.isLocked) return;
        if (element && typeof element.blur === 'function') {
            element.blur();
        }
    }

    focusFirst(container, strategy = FOCUS_CONFIG.STRATEGIES.FIRST) {
        const elements = this._getTabbableElements(container);
        
        if (elements.length === 0) {
            this.focus(container);
            return;
        }

        switch (strategy) {
            case FOCUS_CONFIG.STRATEGIES.LAST:
                this.focus(elements[elements.length - 1]);
                break;
            case FOCUS_CONFIG.STRATEGIES.REMEMBER:
                this.restoreFocus();
                break;
            case FOCUS_CONFIG.STRATEGIES.FIRST:
            default:
                this.focus(elements[0]);
                break;
        }
    }

    saveFocus() {
        const active = document.activeElement;
        if (active && active !== document.body) {
            this._savedFocusStack.push(new SafeWeakRef(active));
        } else {
            this._savedFocusStack.push(null);
        }
    }

    restoreFocus() {
        if (this._savedFocusStack.length === 0) return;
        
        const ref = this._savedFocusStack.pop();
        if (ref) {
            const el = ref.deref();
            if (el && el.isConnected) {
                this.focus(el);
            }
        }
    }

    pushScope(scopeConfig) {
        if (!scopeConfig || !scopeConfig.container) return null;

        const scope = Object.freeze({
            id: scopeConfig.id || IdGenerator.generate('scope'),
            container: scopeConfig.container,
            trap: scopeConfig.trap ?? false,
            priority: scopeConfig.priority ?? FOCUS_CONFIG.DEFAULT_PRIORITY,
            strategy: scopeConfig.strategy ?? FOCUS_CONFIG.STRATEGIES.FIRST,
            previousFocus: document.activeElement && document.activeElement !== document.body 
                ? new SafeWeakRef(document.activeElement) 
                : null
        });

        // Insert into stack maintaining priority order (Higher priority on top)
        let inserted = false;
        for (let i = 0; i < this._scopeStack.length; i++) {
            if (scope.priority > this._scopeStack[i].priority) {
                this._scopeStack.splice(i, 0, scope);
                inserted = true;
                break;
            }
        }
        if (!inserted) this._scopeStack.push(scope);
        
        if (scopeConfig.focusFirst !== false) {
            requestAnimationFrame(() => {
                this.focusFirst(scope.container, scope.strategy);
            });
        }

        this.events.emit('focusManager:scopePushed', { id: scope.id });
        return scope.id;
    }

    popScope() {
        const active = this._getActiveScope();
        if (!active) return null;

        const index = this._scopeStack.indexOf(active);
        this._scopeStack.splice(index, 1);

        if (active.previousFocus) {
            const el = active.previousFocus.deref();
            if (el && el.isConnected) {
                this.focus(el);
            }
        }

        this.events.emit('focusManager:scopePopped', { id: active.id });
        return active;
    }

    lock() {
        this.state.isLocked = true;
        this.state.lockedElement = document.activeElement;
        this.events.emit('focusManager:locked');
    }

    unlock() {
        this.state.isLocked = false;
        this.state.lockedElement = null;
        this.events.emit('focusManager:unlocked');
    }

    isLocked() {
        return this.state.isLocked;
    }

    getCurrentFocus() {
        return this.state.currentFocus;
    }

    _bindEvents() {
        document.addEventListener('keydown', this._onKeyDown, { capture: true });
        document.addEventListener('focusin', this._onFocusIn, { capture: true });
    }

    _unbindEvents() {
        document.removeEventListener('keydown', this._onKeyDown, { capture: true });
        document.removeEventListener('focusin', this._onFocusIn, { capture: true });
    }

    _handleKeyDown(e) {
        if (e.key !== FOCUS_CONFIG.KEYS.TAB) return;

        if (this.state.isLocked) {
            e.preventDefault();
            return;
        }

        const activeScope = this._getActiveScope();
        if (!activeScope || !activeScope.trap) return;

        const elements = this._getTabbableElements(activeScope.container);
        
        if (elements.length === 0) {
            e.preventDefault();
            return;
        }

        const first = elements[0];
        const last = elements[elements.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
            if (active === first || !activeScope.container.contains(active)) {
                e.preventDefault();
                this.focus(last);
            }
        } else {
            if (active === last || !activeScope.container.contains(active)) {
                e.preventDefault();
                this.focus(first);
            }
        }
    }

    _handleFocusIn(e) {
        const target = e.target;

        if (this.state.isLocked) {
            if (this.state.lockedElement && target !== this.state.lockedElement) {
                e.preventDefault();
                this.state.lockedElement.focus({ preventScroll: true });
            }
            return;
        }

        this.state.currentFocus = target;
        this._addToHistory(target);
        this.events.emit('focusManager:changed', { element: target });
    }

    _addToHistory(element) {
        if (!element || element === document.body) return;
        this._focusHistory.push(new SafeWeakRef(element));
        if (this._focusHistory.length > 50) this._focusHistory.shift();
    }

    _getTabbableElements(container) {
        if (!container) return [];
        return Array.from(container.querySelectorAll(FOCUS_CONFIG.SELECTORS))
            .filter(node => this._isVisible(node) && !node.disabled && node.tabIndex !== -1);
    }

    _isFocusable(element) {
        return element && !element.disabled && element.tabIndex !== -1 && this._isVisible(element) && element.matches(FOCUS_CONFIG.SELECTORS);
    }

    _isVisible(element) {
        return !!(element.offsetWidth || element.offsetHeight || element.getClientRects().length);
    }

    _getActiveScope() {
        return this._scopeStack.length > 0 ? this._scopeStack[0] : null;
    }

    destroy() {
        this._unbindEvents();
        this.unlock();
        this._scopeStack.length = 0;
        this._savedFocusStack.length = 0;
        this._focusHistory.length = 0;
        this.state.currentFocus = null;
        Logger.info('FocusManager destroyed.');
        this.events.emit('focusManager:destroyed');
    }
}
