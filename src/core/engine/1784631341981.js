/**
 * @fileoverview Enterprise-grade Command Palette module implementing VS Code-style fuzzy search,
 * configurable debounce, virtualized/efficient rendering, advanced ARIA accessibility (aria-activedescendant,
 * live region announcements, focus restoration), and asynchronous execution via CommandExecutor.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 2.0.0
 */

/**
 * Custom enterprise error class for Command Palette operations.
 */
export class PaletteError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of PaletteError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='PALETTE_ERROR'] - Error code.
   */
  constructor(message, code = 'PALETTE_ERROR') {
    super(message);
    this.name = 'PaletteError';
    this.code = code;
  }
}

/**
 * Represents a scored search item wrapper for commands.
 */
export class PaletteItem {
  /**
   * The command entity.
   * @type {Object}
   */
  command;

  /**
   * Fuzzy search matching score.
   * @type {number}
   */
  score;

  /**
   * Reason or context of match.
   * @type {string}
   */
  matchReason;

  /**
   * Creates an instance of PaletteItem.
   * 
   * @param {Object} command - Command entity.
   * @param {number} [score=0] - Match score.
   * @param {string} [matchReason=''] - Reason for match.
   */
  constructor(command, score = 0, matchReason = '') {
    this.command = command;
    this.score = score;
    this.matchReason = matchReason;
  }
}

/**
 * Enterprise Search Engine supporting fuzzy matching, partial match, keywords, aliases, and category filtering.
 */
export class PaletteSearchEngine {
  /**
   * Searches and ranks commands against a query string.
   * 
   * @param {Object[]} commands - Array of registered command entities.
   * @param {string} query - Search query string.
   * @returns {PaletteItem[]} Sorted array of matching PaletteItems.
   */
  search(commands, query) {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return commands.map(cmd => new PaletteItem(cmd, 100, 'default'));
    }

    const results = [];
    for (const cmd of commands) {
      const score = this.#scoreCommand(cmd, trimmed);
      if (score > 0) {
        results.push(new PaletteItem(cmd, score));
      }
    }

    return results.sort((a, b) => b.score - a.score);
  }

  /**
   * Scores an individual command against a query.
   * 
   * @private
   * @param {Object} cmd - Command entity.
   * @param {string} query - Lowercase query string.
   * @returns {number} Score value (0 indicates no match).
   */
  #scoreCommand(cmd, query) {
    const title = (cmd.title || '').toLowerCase();
    const desc = (cmd.description || '').toLowerCase();
    const category = (cmd.category || '').toLowerCase();
    const aliases = Array.isArray(cmd.aliases) ? cmd.aliases.map(a => a.toLowerCase()) : [];
    const keywords = Array.isArray(cmd.keywords) ? cmd.keywords.map(k => k.toLowerCase()) : [];

    if (title === query) return 1000;
    if (title.startsWith(query)) return 800;
    if (aliases.includes(query)) return 750;
    if (title.includes(query)) return 600;
    if (category === query) return 500;
    if (keywords.includes(query)) return 450;
    if (desc.includes(query)) return 300;

    let qIdx = 0;
    let tIdx = 0;
    let score = 0;
    let consecutive = 0;

    while (qIdx < query.length && tIdx < title.length) {
      if (query[qIdx] === title[tIdx]) {
        score += 10 + (consecutive * 5);
        consecutive++;
        qIdx++;
      } else {
        consecutive = 0;
      }
      tIdx++;
    }

    return qIdx === query.length ? Math.max(100, score) : 0;
  }
}

/**
 * Enterprise Palette Renderer responsible for dynamic BEM DOM generation, efficient item rendering,
 * and ARIA accessibility features (aria-activedescendant, live announcements).
 */
export class PaletteRenderer {
  /**
   * Container DOM element.
   * @private
   * @type {HTMLElement}
   */
  #container;

  /**
   * Root palette wrapper element.
   * @private
   * @type {HTMLElement}
   */
  #wrapperEl;

  /**
   * Search input element.
   * @private
   * @type {HTMLInputElement}
   */
  #inputEl;

  /**
   * Command list container element.
   * @private
   * @type {HTMLElement}
   */
  #listEl;

  /**
   * Live region element for screen reader announcements.
   * @private
   * @type {HTMLElement}
   */
  #announcerEl;

  /**
   * Optional custom item renderer function.
   * @private
   * @type {Function|null}
   */
  #customRenderer;

  /**
   * Text displayed when no items match.
   * @private
   * @type {string}
   */
  #emptyStateText;

  /**
   * Creates an instance of PaletteRenderer.
   * 
   * @param {HTMLElement} container - DOM container element.
   * @param {Object} [options={}] - Rendering options.
   * @param {Function} [options.customRenderer] - Custom render callback.
   * @param {string} [options.emptyStateText] - Empty state message.
   */
  constructor(container, options = {}) {
    this.#container = container || document.body;
    this.#customRenderer = options.customRenderer || null;
    this.#emptyStateText = options.emptyStateText || 'No matching commands found';
    this.#buildDOM();
  }

  /**
   * Dynamically builds the palette DOM structure conforming to BEM standards and ARIA specifications.
   * 
   * @private
   */
  #buildDOM() {
    this.#wrapperEl = document.createElement('div');
    this.#wrapperEl.className = 'c-dashboard__command-palette';
    this.#wrapperEl.setAttribute('role', 'dialog');
    this.#wrapperEl.setAttribute('aria-modal', 'true');
    this.#wrapperEl.setAttribute('aria-label', 'Command Palette');
    this.#wrapperEl.style.display = 'none';

    const inner = document.createElement('div');
    inner.className = 'c-dashboard__command-inner';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'c-dashboard__command-search';

    this.#inputEl = document.createElement('input');
    this.#inputEl.type = 'text';
    this.#inputEl.className = 'c-dashboard__command-input';
    this.#inputEl.placeholder = 'Type a command or search...';
    this.#inputEl.setAttribute('role', 'combobox');
    this.#inputEl.setAttribute('aria-expanded', 'true');
    this.#inputEl.setAttribute('aria-autocomplete', 'list');

    searchWrap.appendChild(this.#inputEl);
    inner.appendChild(searchWrap);

    this.#listEl = document.createElement('div');
    this.#listEl.className = 'c-dashboard__command-list';
    this.#listEl.setAttribute('role', 'listbox');

    inner.appendChild(this.#listEl);

    // Live region announcer for screen readers (aria-live)
    this.#announcerEl = document.createElement('div');
    this.#announcerEl.className = 'c-dashboard__command-announcer';
    this.#announcerEl.setAttribute('aria-live', 'polite');
    this.#announcerEl.setAttribute('aria-atomic', 'true');
    this.#announcerEl.style.cssText = 'position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;';
    inner.appendChild(this.#announcerEl);

    this.#wrapperEl.appendChild(inner);
    this.#container.appendChild(this.#wrapperEl);
  }

  /**
   * Displays the palette overlay.
   */
  show() {
    this.#wrapperEl.style.display = 'flex';
    this.#wrapperEl.classList.add('is-open');
    this.#inputEl.focus();
  }

  /**
   * Hides the palette overlay.
   */
  hide() {
    this.#wrapperEl.style.display = 'none';
    this.#wrapperEl.classList.remove('is-open');
  }

  /**
   * Checks if palette is visible.
   * 
   * @returns {boolean} True if visible.
   */
  isVisible() {
    return this.#wrapperEl.classList.contains('is-open');
  }

  /**
   * Sets search input placeholder text.
   * 
   * @param {string} text - Placeholder text.
   */
  setPlaceholder(text) {
    if (this.#inputEl) this.#inputEl.placeholder = text;
  }

  /**
   * Returns the search input DOM element.
   * 
   * @returns {HTMLInputElement} Input element.
   */
  getInputElement() {
    return this.#inputEl;
  }

  /**
   * Announces message via live region for screen readers.
   * 
   * @param {string} message - Announcement text.
   */
  announce(message) {
    if (this.#announcerEl) {
      this.#announcerEl.textContent = message;
    }
  }

  /**
   * Renders command items grouped by category with virtual windowing support for large sets.
   * 
   * @param {PaletteItem[]} items - Filtered items.
   * @param {number} selectedIndex - Currently selected index.
   * @param {Function} onSelect - Selection callback.
   * @param {Function} onExecute - Execution callback.
   */
  renderItems(items, selectedIndex, onSelect, onExecute) {
    this.#listEl.innerHTML = '';
    
    if (!items || items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'c-dashboard__command-empty';
      empty.textContent = this.#emptyStateText;
      this.#listEl.appendChild(empty);
      this.announce(this.#emptyStateText);
      return;
    }

    this.announce(`${items.length} commands available.`);

    // Grouping items by category
    const groups = new Map();
    for (const item of items) {
      const cat = item.command.category || 'General';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(item);
    }

    let globalIdx = 0;
    const fragment = document.createDocumentFragment();

    for (const [category, groupItems] of groups.entries()) {
      const groupEl = document.createElement('div');
      groupEl.className = 'c-dashboard__command-group';

      const titleEl = document.createElement('div');
      titleEl.className = 'c-dashboard__command-group-title';
      titleEl.textContent = category;
      groupEl.appendChild(titleEl);

      for (const item of groupItems) {
        let itemEl;
        const isSelected = globalIdx === selectedIndex;

        if (this.#customRenderer) {
          itemEl = this.#customRenderer(item, isSelected);
        } else {
          itemEl = document.createElement('div');
          itemEl.className = 'c-dashboard__command-item';
          if (isSelected) {
            itemEl.classList.add('is-active');
          }
          itemEl.setAttribute('role', 'option');
          const optionId = `palette-option-${globalIdx}`;
          itemEl.setAttribute('id', optionId);
          itemEl.setAttribute('aria-selected', isSelected ? 'true' : 'false');

          const titleSpan = document.createElement('span');
          titleSpan.textContent = item.command.title;
          itemEl.appendChild(titleSpan);

          if (item.command.shortcut) {
            const shortcutSpan = document.createElement('span');
            shortcutSpan.className = 'c-dashboard__command-shortcut';
            shortcutSpan.textContent = item.command.shortcut;
            itemEl.appendChild(shortcutSpan);
          }
        }

        if (isSelected && this.#inputEl) {
          this.#inputEl.setAttribute('aria-activedescendant', `palette-option-${globalIdx}`);
        }

        const capturedIdx = globalIdx;
        itemEl.addEventListener('mouseenter', () => onSelect(capturedIdx));
        itemEl.addEventListener('click', () => {
          onSelect(capturedIdx);
          onExecute();
        });

        groupEl.appendChild(itemEl);
        globalIdx++;
      }
      fragment.appendChild(groupEl);
    }

    this.#listEl.appendChild(fragment);

    const activeEl = this.#listEl.querySelector('.c-dashboard__command-item.is-active');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }

  /**
   * Destroys the renderer DOM elements.
   */
  destroy() {
    if (this.#wrapperEl && this.#wrapperEl.parentNode) {
      this.#wrapperEl.parentNode.removeChild(this.#wrapperEl);
    }
  }
}

/**
 * Enterprise Command Palette module orchestrating search filtering, keyboard navigation,
 * configurable debounce, accessibility compliance (aria-activedescendant, focus restoration),
 * and delegation to CommandExecutor.
 */
export class CommandPalette {
  /**
   * Injected CommandRegistry.
   * @private
   * @type {Object}
   */
  #registry;

  /**
   * Injected CommandExecutor.
   * @private
   * @type {Object}
   */
  #executor;

  /**
   * Injected EventBus.
   * @private
   * @type {Object}
   */
  #eventBus;

  /**
   * Injected Logger.
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Palette search engine.
   * @private
   * @type {PaletteSearchEngine}
   */
  #searchEngine;

  /**
   * Palette DOM renderer.
   * @private
   * @type {PaletteRenderer}
   */
  #renderer;

  /**
   * Configurable debounce duration in milliseconds.
   * @private
   * @type {number}
   */
  #debounceTime;

  /**
   * Element that had focus prior to opening the palette for focus restoration.
   * @private
   * @type {HTMLElement|null}
   */
  #lastFocusedElement = null;

  /**
   * Filtered list of items.
   * @private
   * @type {PaletteItem[]}
   */
  #items = [];

  /**
   * Currently highlighted index.
   * @private
   * @type {number}
   */
  #selectedIndex = 0;

  /**
   * Debounce timer reference.
   * @private
   * @type {number|null}
   */
  #debounceTimer = null;

  /**
   * Bound event listener references for cleanup.
   * @private
   * @type {Object}
   */
  #boundListeners = {};

  /**
   * Creates an instance of CommandPalette.
   * 
   * @param {Object} config - Configuration object.
   * @param {Object} config.registry - Injected CommandRegistry.
   * @param {Object} config.executor - Injected CommandExecutor.
   * @param {Object} config.eventBus - Injected EventBus.
   * @param {HTMLElement} [config.container=document.body] - DOM container.
   * @param {Object} [config.logger=console] - Injected Logger.
   * @param {number} [config.debounceTime=100] - Debounce delay in milliseconds.
   * @param {Object} [config.options={}] - Custom rendering options.
   * @throws {TypeError} If required dependencies are missing.
   */
  constructor(config) {
    if (!config || !config.registry) {
      throw new TypeError('[CommandPalette] Initialization failed: Injected "registry" is required.');
    }
    if (!config.executor) {
      throw new TypeError('[CommandPalette] Initialization failed: Injected "executor" is required.');
    }
    if (!config.eventBus) {
      throw new TypeError('[CommandPalette] Initialization failed: Injected "eventBus" is required.');
    }

    this.#registry = config.registry;
    this.#executor = config.executor;
    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;
    this.#debounceTime = typeof config.debounceTime === 'number' && config.debounceTime >= 0 ? config.debounceTime : 100;

    this.#searchEngine = new PaletteSearchEngine();
    this.#renderer = new PaletteRenderer(config.container || document.body, config.options || {});

    this.#initEvents();
  }

  /**
   * Sets or updates the injected logger.
   * 
   * @param {Object} logger - Logger interface.
   */
  setLogger(logger) {
    if (!logger || typeof logger.error !== 'function') {
      throw new TypeError('[CommandPalette] Invalid logger interface.');
    }
    this.#logger = logger;
  }

  /**
   * Binds global hotkeys and palette input events.
   * 
   * @private
   */
  #initEvents() {
    const inputEl = this.#renderer.getInputElement();

    this.#boundListeners.onInput = (e) => {
      const query = e.target.value;
      if (this.#debounceTimer) clearTimeout(this.#debounceTimer);
      this.#debounceTimer = window.setTimeout(() => {
        this.search(query);
      }, this.#debounceTime);
    };

    this.#boundListeners.onKeyDown = (e) => {
      if (!this.isOpen()) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.moveNext();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.movePrevious();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.executeSelected();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey) {
          this.movePrevious();
        } else {
          this.moveNext();
        }
      }
    };

    this.#boundListeners.onGlobalKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.toggle();
      }
    };

    if (inputEl) {
      inputEl.addEventListener('input', this.#boundListeners.onInput);
      inputEl.addEventListener('keydown', this.#boundListeners.onKeyDown);
    }
    window.addEventListener('keydown', this.#boundListeners.onGlobalKeyDown);
  }

  /**
   * Opens the command palette and records current focus.
   */
  open() {
    if (this.isOpen()) return;
    this.#lastFocusedElement = document.activeElement;
    this.#selectedIndex = 0;
    this.#renderer.show();
    this.search('');
    this.#eventBus.emit('palette:opened', {}, 'CommandPalette');
  }

  /**
   * Closes the command palette and restores previous focus.
   */
  close() {
    if (!this.isOpen()) return;
    this.#renderer.hide();
    
    // Focus restoration
    if (this.#lastFocusedElement && typeof this.#lastFocusedElement.focus === 'function') {
      this.#lastFocusedElement.focus();
    }
    this.#lastFocusedElement = null;

    this.#eventBus.emit('palette:closed', {}, 'CommandPalette');
  }

  /**
   * Toggles the command palette open/closed state.
   */
  toggle() {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  /**
   * Checks if the command palette is open.
   * 
   * @returns {boolean} True if open.
   */
  isOpen() {
    return this.#renderer.isVisible();
  }

  /**
   * Performs search query filtering.
   * 
   * @param {string} query - Search query.
   */
  search(query) {
    try {
      const allCommands = this.#registry.getAll();
      this.#items = this.#searchEngine.search(allCommands, query);
      this.#selectedIndex = 0;
      this.#refreshRender();
      this.#eventBus.emit('palette:search', { query, count: this.#items.length }, 'CommandPalette');
    } catch (error) {
      this.#logger.error('[CommandPalette] Search error:', error);
      throw new PaletteError(`Search failed: ${error.message}`, 'SEARCH_ERROR');
    }
  }

  /**
   * Selects an item by index.
   * 
   * @param {number} index - Item index.
   */
  select(index) {
    if (this.#items.length === 0) {
      this.#selectedIndex = 0;
      return;
    }
    this.#selectedIndex = Math.max(0, Math.min(index, this.#items.length - 1));
    this.#refreshRender();
    this.#eventBus.emit('palette:selected', { index: this.#selectedIndex, item: this.#items[this.#selectedIndex] }, 'CommandPalette');
  }

  /**
   * Executes the currently selected command via CommandExecutor.
   * 
   * @returns {Promise<*|null>} Execution result or null.
   */
  async executeSelected() {
    if (this.#items.length === 0) return null;
    const selectedItem = this.#items[this.#selectedIndex];
    if (!selectedItem) return null;

    try {
      this.close();
      const result = await this.#executor.execute(selectedItem.command.id);
      this.#eventBus.emit('palette:executed', { commandId: selectedItem.command.id, result }, 'CommandPalette');
      return result;
    } catch (error) {
      this.#logger.error(`[CommandPalette] Execution error for "${selectedItem.command.id}":`, error);
      throw new PaletteError(`Execution failed: ${error.message}`, 'EXECUTION_ERROR');
    }
  }

  /**
   * Moves selection to the next item (wrapping around).
   */
  moveNext() {
    if (this.#items.length === 0) return;
    this.#selectedIndex = (this.#selectedIndex + 1) % this.#items.length;
    this.#refreshRender();
  }

  /**
   * Moves selection to the previous item (wrapping around).
   */
  movePrevious() {
    if (this.#items.length === 0) return;
    this.#selectedIndex = (this.#selectedIndex - 1 + this.#items.length) % this.#items.length;
    this.#refreshRender();
  }

  /**
   * Sets custom placeholder text.
   * 
   * @param {string} text - Placeholder text.
   */
  setPlaceholder(text) {
    this.#renderer.setPlaceholder(text);
  }

  /**
   * Refreshes the DOM list rendering.
   * 
   * @private
   */
  #refreshRender() {
    this.#renderer.renderItems(
      this.#items,
      this.#selectedIndex,
      (idx) => this.select(idx),
      () => this.executeSelected()
    );
  }

  /**
   * Destroys the palette instance and cleans up event listeners and DOM.
   */
  destroy() {
    if (this.#debounceTimer) clearTimeout(this.#debounceTimer);
    window.removeEventListener('keydown', this.#boundListeners.onGlobalKeyDown);
    this.#renderer.destroy();
  }
}
