/**
 * @fileoverview Enterprise Storage Manager module responsible for persistent storage management,
 * serialization, versioning, backup/restore, and file export/download capabilities for dashboard states.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

import { globalEventBus } from './event-bus.js';

/**
 * Enterprise Storage Manager handling localStorage/sessionStorage persistence,
 * schema versioning, error boundaries, and file export/import streaming.
 */
export class StorageManager {
  /**
   * Namespace prefix for storage keys to avoid collisions.
   * @private
   * @type {string}
   */
  #namespace;

  /**
   * Storage engine interface (localStorage or sessionStorage).
   * @private
   * @type {Storage}
   */
  #engine;

  /**
   * Reference to EventBus.
   * @private
   * @type {EventBus}
   */
  #eventBus;

  /**
   * Logger interface.
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Creates an instance of StorageManager.
   * 
   * @param {Object} [config={}] - Configuration options.
   * @param {string} [config.namespace='aipusula_dashboard'] - Storage key namespace.
   * @param {Storage} [config.engine=localStorage] - Storage engine.
   * @param {EventBus} [config.eventBus=globalEventBus] - EventBus instance.
   * @param {Object} [config.logger=console] - Logger interface.
   */
  constructor(config = {}) {
    this.#namespace = config.namespace || 'aipusula_dashboard';
    this.#engine = config.engine || window.localStorage;
    this.#eventBus = config.eventBus || globalEventBus;
    this.#logger = config.logger || console;

    if (!this.#engine) {
      throw new Error('[StorageManager] Initialization failed: Storage engine is not available.');
    }
  }

  /**
   * Formats the full storage key with the configured namespace.
   * 
   * @private
   * @param {string} key - Raw key.
   * @returns {string} Namespaced key.
   */
  #formatKey(key) {
    return `${this.#namespace}:${key}`;
  }

  /**
   * Stores a value with JSON serialization.
   * 
   * @param {string} key - Storage key.
   * @param {*} value - Value to store.
   * @throws {Error} If storage fails or quota is exceeded.
   */
  set(key, value) {
    if (!key || typeof key !== 'string') {
      throw new TypeError('[StorageManager] Storage key must be a non-empty string.');
    }

    try {
      const namespacedKey = this.#formatKey(key);
      const payload = JSON.stringify({
        version: '1.0.0',
        timestamp: Date.now(),
        data: value
      });
      this.#engine.setItem(namespacedKey, payload);
      this.#eventBus.emit('storage:saved', { key, value }, 'StorageManager');
    } catch (error) {
      this.#logger.error(`[StorageManager] Failed to persist key "${key}":`, error);
      throw new Error(`[StorageManager] Storage write error for key "${key}": ${error.message}`);
    }
  }

  /**
   * Retrieves and deserializes a stored value.
   * 
   * @param {string} key - Storage key.
   * @param {*} [fallback=null] - Fallback value if key does not exist or parsing fails.
   * @returns {*} Deserialized value or fallback.
   */
  get(key, fallback = null) {
    if (!key || typeof key !== 'string') {
      throw new TypeError('[StorageManager] Storage key must be a non-empty string.');
    }

    try {
      const namespacedKey = this.#formatKey(key);
      const raw = this.#engine.getItem(namespacedKey);
      if (!raw) return fallback;

      const parsed = JSON.parse(raw);
      return parsed.data !== undefined ? parsed.data : fallback;
    } catch (error) {
      this.#logger.error(`[StorageManager] Failed to read key "${key}":`, error);
      return fallback;
    }
  }

  /**
   * Removes a stored item by key.
   * 
   * @param {string} key - Storage key.
   */
  remove(key) {
    if (!key || typeof key !== 'string') return;
    const namespacedKey = this.#formatKey(key);
    this.#engine.removeItem(namespacedKey);
    this.#eventBus.emit('storage:removed', { key }, 'StorageManager');
  }

  /**
   * Clears all stored items under the manager's namespace.
   */
  clear() {
    try {
      const keysToRemove = [];
      for (let i = 0; i < this.#engine.length; i++) {
        const storageKey = this.#engine.key(i);
        if (storageKey && storageKey.startsWith(`${this.#namespace}:`)) {
          keysToRemove.push(storageKey);
        }
      }

      for (const key of keysToRemove) {
        this.#engine.removeItem(key);
      }

      this.#eventBus.emit('storage:cleared', { namespace: this.#namespace }, 'StorageManager');
    } catch (error) {
      this.#logger.error('[StorageManager] Failed to clear storage namespace:', error);
    }
  }

  /**
   * Exports all namespaced data as a JSON file download (triggers browser download).
   * 
   * @param {string} [filename='aipusula-dashboard-backup.json'] - Export filename.
   */
  exportToFile(filename = 'aipusula-dashboard-backup.json') {
    try {
      const exportData = {
        namespace: this.#namespace,
        exportedAt: new Date().toISOString(),
        items: {}
      };

      for (let i = 0; i < this.#engine.length; i++) {
        const storageKey = this.#engine.key(i);
        if (storageKey && storageKey.startsWith(`${this.#namespace}:`)) {
          const localKey = storageKey.slice(this.#namespace.length + 1);
          exportData.items[localKey] = JSON.parse(this.#engine.getItem(storageKey));
        }
      }

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      this.#eventBus.emit('storage:exported', { filename, count: Object.keys(exportData.items).length }, 'StorageManager');
    } catch (error) {
      this.#logger.error('[StorageManager] Failed to export storage to file:', error);
      throw new Error(`[StorageManager] Export failed: ${error.message}`);
    }
  }

  /**
   * Imports dashboard state from a JSON configuration object or file content string.
   * 
   * @param {string|Object} jsonContent - JSON string or parsed object backup data.
   */
  importData(jsonContent) {
    try {
      const parsedData = typeof jsonContent === 'string' ? JSON.parse(jsonContent) : jsonContent;
      if (!parsedData || !parsedData.items || typeof parsedData.items !== 'object') {
        throw new TypeError('[StorageManager] Import failed: Invalid backup structure.');
      }

      for (const [localKey, payload] of Object.entries(parsedData.items)) {
        const namespacedKey = this.#formatKey(localKey);
        this.#engine.setItem(namespacedKey, JSON.stringify(payload));
      }

      this.#eventBus.emit('storage:imported', { count: Object.keys(parsedData.items).length }, 'StorageManager');
    } catch (error) {
      this.#logger.error('[StorageManager] Failed to import storage data:', error);
      throw new Error(`[StorageManager] Import failed: ${error.message}`);
    }
  }
}
