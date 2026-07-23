/**
 * AIPUSULA DESIGN SYSTEM
 * Module: ContextMenuManager
 * Version: 1.0.0 (Production)
 * Description: Enterprise-grade centralized Context Menu manager.
 * Intercepts right-clicks natively, dynamically renders boundaries-aware menus,
 * supports nested payloads via data-attributes, and provides accessible keyboard navigation.
 * Integrates directly with EventBus and ServiceContainer.
 */

import { Logger } from './DashboardEngine.js';

/**
 * Global Configuration for Context Menus
 * @constant {Object}
 */
const MENU_CONFIG = Object.freeze({
    CSS_PREFIX: 'c-context-menu',
    DATA_ATTR_MENU_ID: 'data-context-menu',
    DATA_ATTR_PAYLOAD: 'data-context-payload',
    OFFSET_X: 2, // Pixels away from cursor to prevent immediate hover triggering
    OFFSET_Y: 2,
    Z_INDEX: 9999
});

export class ContextMenuManager {
    /**
     * Initializes the ContextMenuManager via Dependency Injection Container
     * @param {import('./DashboardEngine.js').ServiceContainer} container - DI Container
     */
    constructor(container) {
        if (!container) throw new Error('[ContextMenuManager] DI Container is required.');

        this.container = container;
        this.events = container.resolve('events');

        /**
         * Registry for context menu blueprints.
         * Key: Menu ID, Value: Function returning an array of menu items
         * @type {Map<string, Function>}
         */
        this.registry = new Map();

        // State Management
        this.state = {
            isOpen: false,
            activeMenuId: null,
            activePayload: null,
            triggerElement: null
        };

        // DOM Elements cache
        this.elements = {
            menuContainer: null
        };

        // Bound Event Handlers for memory-safe attachment and detachment
        this._onContextMenu = this._handleContextMenu.bind(this);
        this._onPointerDown = this._handleDocumentPointerDown.bind(this);
        this._onKeyDown = this._handleKeyDown.bind(this);
        this._onScrollOrResize = this._handleScrollOrResize.bind(this);
    }

    /**
     * Bootstraps the manager, builds the DOM skeleton, and binds global listeners
     */
    init() {
        this._buildDOM();
        this._bindEvents();
        
        Logger.info('ContextMenuManager initialized.');
        this.events.emit('contextMenuManager:initialized');
    }

    /**
     * ==========================================
     * PUBLIC REGISTRY API
     * ==========================================
     */

    /**
     * Registers a new context menu blueprint.
     * @param {string} menuId - Unique identifier (matched with data-context-menu)
     * @param {Function} builderFn - Function receiving (payload, targetElement) returning an array of items.
     */
    registerMenu(menuId, builderFn) {
        if (!menuId || typeof builderFn !== 'function') {
            Logger.error('[ContextMenuManager] Invalid registration. menuId and builderFn are required.');
            return;
        }

        if (this.registry.has(menuId)) {
            Logger.warn(`[ContextMenuManager] Menu "${menuId}" is already registered. Overwriting.`);
        }

        this.registry.set(menuId, builderFn);
        this.events.emit('contextMenuManager:menuRegistered', { menuId });
    }

    /**
     * Unregisters an existing context menu blueprint.
     * @param {string} menuId 
     */
    unregisterMenu(menuId) {
        if (this.registry.delete(menuId)) {
            this.events.emit('contextMenuManager:menuUnregistered', { menuId });
        }
    }

    /**
     * ==========================================
     * DOM MANAGEMENT & RENDERING
     * ==========================================
     */

    /**
     * Creates the reusable global context menu DOM container
     * @private
     */
    _buildDOM() {
        const menu = document.createElement('ul');
        menu.className = MENU_CONFIG.CSS_PREFIX;
        menu.setAttribute('role', 'menu');
        menu.setAttribute('tabindex', '-1');
        
        menu.style.position = 'fixed';
        menu.style.display = 'none';
        menu.style.zIndex = MENU_CONFIG.Z_INDEX;
        // Styles like background, shadow, padding should be handled by external CSS via .c-context-menu

        document.body.appendChild(menu);
        this.elements.menuContainer = menu;
    }

    /**
     * Renders the dynamic items into the menu container
     * @param {Array<Object>} items - Array of item definitions
     * @private
     */
    _renderItems(items) {
        const { menuContainer } = this.elements;
        
        // Fast clear
        while (menuContainer.firstChild) {
            menuContainer.removeChild(menuContainer.lastChild);
        }

        const fragment = document.createDocumentFragment();

        items.forEach((item, index) => {
            const li = document.createElement('li');

            if (item.type === 'separator') {
                li.className = `${MENU_CONFIG.CSS_PREFIX}__separator`;
                li.setAttribute('role', 'separator');
                fragment.appendChild(li);
                return;
            }

            li.className = `${MENU_CONFIG.CSS_PREFIX}__item`;
            li.setAttribute('role', 'menuitem');
            li.setAttribute('tabindex', '-1');
            li.dataset.index = index;

            if (item.disabled) {
                li.setAttribute('aria-disabled', 'true');
                li.classList.add('is-disabled');
            }

            // HTML Structure for the item
            const iconHtml = item.icon ? `<span class="${MENU_CONFIG.CSS_PREFIX}__icon">${item.icon}</span>` : '';
            const labelHtml = `<span class="${MENU_CONFIG.CSS_PREFIX}__label">${this._escapeHTML(item.label)}</span>`;
            const shortcutHtml = item.shortcut ? `<span class="${MENU_CONFIG.CSS_PREFIX}__shortcut">${this._escapeHTML(item.shortcut)}</span>` : '';

            li.innerHTML = `${iconHtml}${labelHtml}${shortcutHtml}`;

            // Attach execution logic
            if (!item.disabled && typeof item.action === 'function') {
                // Pointerdown (instead of click) for faster perceived response 
                // and to prevent bubbling conflicts.
                li.addEventListener('pointerdown', (e) => {
                    // Only primary pointer
                    if (!e.isPrimary || e.button !== 0) return;
                    e.preventDefault();
                    e.stopPropagation();
                    this._executeAction(item.action);
                });
            }

            fragment.appendChild(li);
        });

        menuContainer.appendChild(fragment);
    }

    /**
     * Executes the menu action and closes the menu immediately
     * @param {Function} actionFn 
     * @private
     */
    _executeAction(actionFn) {
        try {
            actionFn(this.state.activePayload, this.state.triggerElement);
        } catch (error) {
            Logger.error('[ContextMenuManager] Error executing menu action:', error);
        } finally {
            this.close();
        }
    }

    /**
     * ==========================================
     * POSITIONING & BOUNDARIES
     * ==========================================
     */

    /**
     * Positions the menu on the screen, intelligently flipping it if it breaches the viewport bounds.
     * @param {number} x - Cursor X coordinate
     * @param {number} y - Cursor Y coordinate
     * @private
     */
    _positionMenu(x, y) {
        const { menuContainer } = this.elements;
        
        // Render invisibly first to calculate exact dimensions
        menuContainer.style.display = 'block';
        menuContainer.style.visibility = 'hidden';
        
        const rect = menuContainer.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        let finalX = x + MENU_CONFIG.OFFSET_X;
        let finalY = y + MENU_CONFIG.OFFSET_Y;

        // Collision detection on right edge
        if (finalX + rect.width > viewportWidth) {
            finalX = x - rect.width - MENU_CONFIG.OFFSET_X;
        }

        // Collision detection on bottom edge
        if (finalY + rect.height > viewportHeight) {
            finalY = y - rect.height - MENU_CONFIG.OFFSET_Y;
        }

        // Failsafe for extremely tight viewports
        finalX = Math.max(8, finalX);
        finalY = Math.max(8, finalY);

        // Apply final positioning
        menuContainer.style.left = `${finalX}px`;
        menuContainer.style.top = `${finalY}px`;
        menuContainer.style.visibility = 'visible';
    }

    /**
     * ==========================================
     * EVENT HANDLING
     * ==========================================
     */

    _bindEvents() {
        document.addEventListener('contextmenu', this._onContextMenu);
        // Using capture to close the menu before other elements process the click
        document.addEventListener('pointerdown', this._onPointerDown, { capture: true });
        document.addEventListener('keydown', this._onKeyDown, { capture: true });
        
        // Window events that invalidate the menu context
        window.addEventListener('resize', this._onScrollOrResize, { passive: true });
        window.addEventListener('scroll', this._onScrollOrResize, { passive: true, capture: true });
    }

    _unbindEvents() {
        document.removeEventListener('contextmenu', this._onContextMenu);
        document.removeEventListener('pointerdown', this._onPointerDown, { capture: true });
        document.removeEventListener('keydown', this._onKeyDown, { capture: true });
        window.removeEventListener('resize', this._onScrollOrResize, { passive: true });
        window.removeEventListener('scroll', this._onScrollOrResize, { passive: true, capture: true });
    }

    /**
     * Intercepts the native context menu if the target possesses the declarative data attribute.
     * @param {MouseEvent} e 
     * @private
     */
    _handleContextMenu(e) {
        const triggerElement = e.target.closest(`[${MENU_CONFIG.DATA_ATTR_MENU_ID}]`);
        
        if (!triggerElement) {
            // Not a custom context area, allow native browser menu or close existing
            if (this.state.isOpen) this.close();
            return;
        }

        const menuId = triggerElement.getAttribute(MENU_CONFIG.DATA_ATTR_MENU_ID);
        const builderFn = this.registry.get(menuId);

        if (!builderFn) {
            Logger.warn(`[ContextMenuManager] Unregistered menu ID requested: ${menuId}`);
            return;
        }

        e.preventDefault(); // Prevent native right-click menu

        // Parse optional declarative payload
        const rawPayload = triggerElement.getAttribute(MENU_CONFIG.DATA_ATTR_PAYLOAD);
        let payload = {};
        if (rawPayload) {
            try {
                payload = JSON.parse(rawPayload);
            } catch (err) {
                Logger.error(`[ContextMenuManager] Failed to parse payload for menu ${menuId}:`, err);
            }
        }

        this.open(menuId, builderFn, payload, triggerElement, e.clientX, e.clientY);
    }

    /**
     * Handles clicking outside the menu
     * @param {PointerEvent} e 
     * @private
     */
    _handleDocumentPointerDown(e) {
        if (!this.state.isOpen) return;
        
        // If the user clicks outside the menu container, close it.
        if (!this.elements.menuContainer.contains(e.target)) {
            this.close();
        }
    }

    /**
     * Invalidates the menu upon scrolling or resizing
     * @private
     */
    _handleScrollOrResize() {
        if (this.state.isOpen) {
            this.close();
        }
    }

    /**
     * Manages Accessibility and Keyboard Navigation inside the menu
     * @param {KeyboardEvent} e 
     * @private
     */
    _handleKeyDown(e) {
        if (!this.state.isOpen) return;

        const items = Array.from(this.elements.menuContainer.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"])'));
        if (items.length === 0) return;

        let currentIndex = items.indexOf(document.activeElement);

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                currentIndex = (currentIndex < items.length - 1) ? currentIndex + 1 : 0;
                items[currentIndex].focus();
                break;
            case 'ArrowUp':
                e.preventDefault();
                currentIndex = (currentIndex > 0) ? currentIndex - 1 : items.length - 1;
                items[currentIndex].focus();
                break;
            case 'Escape':
                e.preventDefault();
                this.close();
                break;
            case 'Enter':
            case ' ':
                e.preventDefault();
                if (currentIndex !== -1) {
                    // Trigger pointerdown logic manually
                    const clickEvent = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, isPrimary: true, button: 0 });
                    items[currentIndex].dispatchEvent(clickEvent);
                }
                break;
        }
    }

    /**
     * ==========================================
     * OPEN / CLOSE API
     * ==========================================
     */

    /**
     * Opens and renders the context menu
     * @param {string} menuId 
     * @param {Function} builderFn 
     * @param {Object} payload 
     * @param {HTMLElement} triggerElement 
     * @param {number} x 
     * @param {number} y 
     */
    open(menuId, builderFn, payload, triggerElement, x, y) {
        // Execute the builder to retrieve items dynamically based on the current context
        const items = builderFn(payload, triggerElement);
        
        if (!items || items.length === 0) {
            Logger.warn(`[ContextMenuManager] Menu ${menuId} produced no items.`);
            return;
        }

        this.state = {
            isOpen: true,
            activeMenuId: menuId,
            activePayload: payload,
            triggerElement: triggerElement
        };

        this._renderItems(items);
        this._positionMenu(x, y);

        // Auto-focus the menu container to enable keyboard navigation
        this.elements.menuContainer.focus({ preventScroll: true });

        this.events.emit('contextMenuManager:opened', { menuId, payload });
    }

    /**
     * Closes the context menu and cleans up active state
     */
    close() {
        if (!this.state.isOpen) return;

        this.elements.menuContainer.style.display = 'none';

        // Return focus to the original trigger element if possible
        if (this.state.triggerElement && typeof this.state.triggerElement.focus === 'function') {
            this.state.triggerElement.focus({ preventScroll: true });
        }

        const closedMenuId = this.state.activeMenuId;

        this.state = {
            isOpen: false,
            activeMenuId: null,
            activePayload: null,
            triggerElement: null
        };

        this.events.emit('contextMenuManager:closed', { menuId: closedMenuId });
    }

    /**
     * ==========================================
     * UTILITIES & CLEANUP
     * ==========================================
     */

    /**
     * Prevents XSS when rendering dynamic labels and shortcuts
     * @param {string} str 
     * @returns {string}
     * @private
     */
    _escapeHTML(str) {
        if (!str) return '';
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }

    /**
     * Destroys the module, unbinds events, and wipes DOM.
     */
    destroy() {
        this.close();
        this._unbindEvents();

        if (this.elements.menuContainer && this.elements.menuContainer.parentNode) {
            this.elements.menuContainer.parentNode.removeChild(this.elements.menuContainer);
        }

        this.registry.clear();
        Logger.info('ContextMenuManager destroyed and memory cleaned.');
    }
}
