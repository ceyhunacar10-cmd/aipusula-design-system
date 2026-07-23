/**
 * @fileoverview Enterprise Command History module managing undo/redo stacks, transactions,
 * snapshots, history limits, serialization, restoration, and EventBus telemetry notifications.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for history operations.
 */
export class HistoryError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of HistoryError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='HISTORY_ERROR'] - Error code.
   */
  constructor(message, code = 'HISTORY_ERROR') {
    super(message);
    this.name = 'HistoryError';
    this.code = code;
  }
}

/**
 * Represents metadata snapshot of a recorded command execution.
 */
export class HistorySnapshot {
  /**
   * Unix timestamp of the snapshot.
   * @type {number}
   */
  timestamp;

  /**
   * Unique execution tracking ID.
   * @type {string}
   */
  executionId;

  /**
   * Unique identifier of the executed command.
   * @type {string}
   */
  commandId;

  /**
   * Optional custom payload or state diff.
   * @type {*}
   */
  payload;

  /**
   * Creates an instance of HistorySnapshot.
   * 
   * @param {Object} config - Snapshot configuration.
   * @param {string} config.commandId - Command ID.
   * @param {string} [config.executionId] - Execution ID.
   * @param {*} [config.payload=null] - Optional payload.
   */
  constructor(config) {
    this.timestamp = config.timestamp || Date.now();
    this.executionId = config.executionId || crypto.randomUUID();
    this.commandId = config.commandId;
    this.payload = config.payload !== undefined ? config.payload : null;
  }

  /**
   * Serializes the snapshot into a plain JSON object.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      timestamp: this.timestamp,
      executionId: this.executionId,
      commandId: this.commandId,
      payload: this.payload
    };
  }
}

/**
 * Represents an individual history record item with undo/redo capabilities.
 */
export class HistoryEntry {
  /**
   * Unique ID of the history entry.
   * @type {string}
   */
  id;

  /**
   * Associated history snapshot.
   * @type {HistorySnapshot}
   */
  snapshot;

  /**
   * Optional custom undo callback function.
   * @type {Function|null}
   */
  #undoFn;

  /**
   * Optional custom redo callback function.
   * @type {Function|null}
   */
  #redoFn;

  /**
   * Creates an instance of HistoryEntry.
   * 
   * @param {Object} config - Entry configuration.
   <div> * @param {HistorySnapshot} config.snapshot - History snapshot.
   * @param {Function} [config.undoFn=null] - Undo handler.
   * @param {Function} [config.redoFn=null] - Redo handler.
   */
  constructor(config) {
    this.id = crypto.randomUUID();
    this.snapshot = config.snapshot instanceof HistorySnapshot ? config.snapshot : new HistorySnapshot(config.snapshot || {});
    this.#undoFn = typeof config.undoFn === 'function' ? config.undoFn : null;
    this.#redoFn = typeof config.redoFn === 'function' ? config.redoFn : null;
  }

  /**
   * Executes the undo operation for this entry.
   * 
   * @returns {Promise<*>} Result of undo operation.
   */
  async undo() {
    if (this.#undoFn) {
      const res = this.#undoFn(this.snapshot);
      return res instanceof Promise ? await res : res;
    }
  }

  /**
   * Executes the redo operation for this entry.
   * 
   * @returns {Promise<*>} Result of redo operation.
   */
  async redo() {
    if (this.#redoFn) {
      const res = this.#redoFn(this.snapshot);
      return res instanceof Promise ? await res : res;
    }
  }

  /**
   * Serializes the entry into a plain JSON object.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      id: this.id,
      snapshot: this.snapshot.toJSON()
    };
  }
}

/**
 * Represents a grouped transaction containing multiple history entries.
 */
export class HistoryTransaction {
  /**
   * Name/description of the transaction.
   * @type {string}
   */
  name;

  /**
   * Array of history entries grouped in this transaction.
   * @type {HistoryEntry[]}
   */
  entries;

  /**
   * Unix timestamp when transaction started.
   * @type {number}
   */
  timestamp;

  /**
   * Creates an instance of HistoryTransaction.
   * 
   * @param {string} name - Transaction name.
   */
  constructor(name) {
    this.name = name || 'Unnamed Transaction';
    this.entries = [];
    this.timestamp = Date.now();
  }

  /**
   * Adds an entry to the transaction group.
   * 
   * @param {HistoryEntry} entry - History entry.
   */
  addEntry(entry) {
    this.entries.push(entry);
  }

  /**
   * Executes undo across all entries in reverse order.
   * 
   * @returns {Promise<void>} Resolves when all undo operations complete.
   */
  async undo() {
    for (let i = this.entries.length - 1; i >= 0; i--) {
      await this.entries[i].undo();
    }
  }

  /**
   * Executes redo across all entries in forward order.
   * 
   * @returns {Promise<void>} Resolves when all redo operations complete.
   */
  async redo() {
    for (const entry of this.entries) {
      await entry.redo();
    }
  }

  /**
   * Serializes transaction into plain JSON object.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      name: this.name,
      timestamp: this.timestamp,
      entries: this.entries.map(e => e.toJSON())
    };
  }
}

/**
 * Enterprise Command History manager responsible for undo/redo stacks, transactions,
 * size limitations, snapshots, serialization, restoration, and telemetry event publishing.
 */
export class CommandHistory {
  /**
   * Injected CommandExecutor instance.
   * @private
   * @type {Object}
   */
  #executor;

  /**
   * Injected EventBus instance.
   * @private
   * @type {Object}
   */
  #eventBus;

  /**
   * Injected StorageManager instance.
   * @private
   * @type {Object}
   */
  #storage;

  /**
   * Injected Logger interface.
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Undo stack storing HistoryEntry or HistoryTransaction items.
   * @private
   * @type {Array<HistoryEntry|HistoryTransaction>}
   */
  #undoStack = [];

  /**
   * Redo stack storing HistoryEntry or HistoryTransaction items.
   * @private
   * @type {Array<HistoryEntry|HistoryTransaction>}
   */
  #redoStack = [];

  /**
   * Complete linear history log.
   * @private
   * @type {Array<HistoryEntry|HistoryTransaction>}
   */
  #historyList = [];

  /**
   * Maximum history size limit.
   * @private
   * @type {number}
   */
  #limit;

  /**
   * Currently active transaction, if any.
   * @private
   * @type {HistoryTransaction|null}
   */
  #activeTransaction = null;

  /**
   * Creates an instance of CommandHistory.
   * 
   * @param {Object} config - Configuration object.
   * @param {Object} config.executor - Injected CommandExecutor.
   * @param {Object} config.eventBus - Injected EventBus.
   * @param {Object} [config.storage] - Injected StorageManager.
   * @param {Object} [config.logger=console] - Injected Logger interface.
   * @param {number} [config.limit=100] - Maximum history entry limit.
   * @throws {TypeError} If required dependencies are missing.
   */
  constructor(config = {}) {
    if (!config.executor) {
      throw new TypeError('[CommandHistory] Initialization failed: Injected "executor" is required.');
    }
    if (!config.eventBus) {
      throw new TypeError('[CommandHistory] Initialization failed: Injected "eventBus" is required.');
    }

    this.#executor = config.executor;
    this.#eventBus = config.eventBus;
    this.#storage = config.storage || null;
    this.#logger = config.logger || console;
    this.#limit = typeof config.limit === 'number' && config.limit > 0 ? config.limit : 100;
  }

  /**
   * Sets or updates the injected logger interface.
   * 
   * @param {Object} logger - Logger interface.
   */
  setLogger(logger) {
    if (!logger || typeof logger.error !== 'function') {
      throw new TypeError('[CommandHistory] Invalid logger interface provided.');
    }
    this.#logger = logger;
  }

  /**
   * Sets the maximum history limit, trimming oldest entries if exceeded.
   * 
   * @param {number} limit - New limit.
   */
  setLimit(limit) {
    if (typeof limit !== 'number' || limit <= 0) {
      throw new TypeError('[CommandHistory] Limit must be a positive number.');
    }
    this.#limit = limit;
    this.#trim();
  }

  /**
   * Records a command execution result into history or active transaction.
   * 
   * @param {Object} command - Command entity.
   * @param {Object} executionResult - ExecutionResult object.
   * @param {Object} [options={}] - Optional undo/redo handlers or payload.
   * @returns {HistoryEntry} Created history entry.
   */
  record(command, executionResult, options = {}) {
    const snapshot = new HistorySnapshot({
      commandId: command.id,
      executionId: executionResult.executionId,
      timestamp: executionResult.timestamp,
      payload: options.payload || executionResult.result
    });

    const entry = new HistoryEntry({
      snapshot,
      undoFn: options.undoFn || command.undo || null,
      redoFn: options.redoFn || command.redo || null
    });

    if (this.#activeTransaction) {
      this.#activeTransaction.addEntry(entry);
    } else {
      this.#undoStack.push(entry);
      this.#redoStack = []; // Clear redo stack on new action
      this.#historyList.push(entry);
      this.#trim();
    }

    this.#eventBus.emit('history:recorded', { entry: entry.toJSON() }, 'CommandHistory');
    return entry;
  }

  /**
   * Begins a new grouped transaction.
   * 
   * @param {string} name - Transaction name.
   * @throws {HistoryError} If a transaction is already active.
   */
  beginTransaction(name) {
    if (this.#activeTransaction) {
      throw new HistoryError('A transaction is already active. Commit or rollback before starting a new one.', 'TRANSACTION_ACTIVE');
    }

    this.#activeTransaction = new HistoryTransaction(name);
    this.#eventBus.emit('history:transactionBegin', { name }, 'CommandHistory');
  }

  /**
   * Commits the active transaction onto the undo stack.
   * 
   * @throws {HistoryError} If no transaction is active.
   */
  commitTransaction() {
    if (!this.#activeTransaction) {
      throw new HistoryError('No active transaction to commit.', 'TRANSACTION_NOT_ACTIVE');
    }

    const transaction = this.#activeTransaction;
    this.#activeTransaction = null;

    if (transaction.entries.length > 0) {
      this.#undoStack.push(transaction);
      this.#redoStack = [];
      this.#historyList.push(transaction);
      this.#trim();
    }

    this.#eventBus.emit('history:transactionCommit', { name: transaction.name, count: transaction.entries.length }, 'CommandHistory');
  }

  /**
   * Rolls back the active transaction, reverting any changes recorded within it.
   * 
   * @returns {Promise<void>} Resolves when rollback completes.
   * @throws {HistoryError} If no transaction is active.
   */
  async rollbackTransaction() {
    if (!this.#activeTransaction) {
      throw new HistoryError('No active transaction to rollback.', 'TRANSACTION_NOT_ACTIVE');
    }

    const transaction = this.#activeTransaction;
    this.#activeTransaction = null;

    try {
      await transaction.undo();
      this.#eventBus.emit('history:transactionRollback', { name: transaction.name }, 'CommandHistory');
    } catch (error) {
      this.#logger.error('[CommandHistory] Error during transaction rollback:', error);
      throw error;
    }
  }

  /**
   * Checks if undo operation is available.
   * 
   * @returns {boolean} True if can undo.
   */
  canUndo() {
    return this.#undoStack.length > 0;
  }

  /**
   * Checks if redo operation is available.
   * 
   * @returns {boolean} True if can redo.
   */
  canRedo() {
    return this.#redoStack.length > 0;
  }

  /**
   * Performs an undo operation, moving the last action from undo stack to redo stack.
   * 
   * @returns {Promise<*>} Result of undo operation.
   * @throws {HistoryError} If nothing to undo or transaction active.
   */
  async undo() {
    if (this.#activeTransaction) {
      throw new HistoryError('Cannot undo while a transaction is active.', 'TRANSACTION_ACTIVE');
    }
    if (!this.canUndo()) {
      throw new HistoryError('Nothing to undo.', 'NOTHING_TO_UNDO');
    }

    const item = this.#undoStack.pop();
    try {
      await item.undo();
      this.#redoStack.push(item);
      this.#eventBus.emit('history:undo', { item: item.toJSON ? item.toJSON() : null }, 'CommandHistory');
      return item;
    } catch (error) {
      this.#undoStack.push(item); // Revert stack pop on failure
      this.#logger.error('[CommandHistory] Undo operation failed:', error);
      throw error;
    }
  }

  /**
   * Performs a redo operation, moving the last action from redo stack to undo stack.
   * 
   * @returns {Promise<*>} Result of redo operation.
   * @throws {HistoryError} If nothing to redo or transaction active.
   */
  async redo() {
    if (this.#activeTransaction) {
      throw new HistoryError('Cannot redo while a transaction is active.', 'TRANSACTION_ACTIVE');
    }
    if (!this.canRedo()) {
      throw new HistoryError('Nothing to redo.', 'NOTHING_TO_REDO');
    }

    const item = this.#redoStack.pop();
    try {
      await item.redo();
      this.#undoStack.push(item);
      this.#eventBus.emit('history:redo', { item: item.toJSON ? item.toJSON() : null }, 'CommandHistory');
      return item;
    } catch (error) {
      this.#redoStack.push(item); // Revert stack pop on failure
      this.#logger.error('[CommandHistory] Redo operation failed:', error);
      throw error;
    }
  }

  /**
   * Clears all history entries, undo/redo stacks, and active transactions.
   */
  clear() {
    this.#undoStack = [];
    this.#redoStack = [];
    this.#historyList = [];
    this.#activeTransaction = null;
    this.#eventBus.emit('history:cleared', {}, 'CommandHistory');
  }

  /**
   * Returns the complete linear history log.
   * 
   * @returns {Array<Object>} Array of serialized history items.
   */
  getHistory() {
    return this.#historyList.map(item => item.toJSON());
  }

  /**
   * Returns the undo stack.
   * 
   * @returns {Array<Object>} Array of serialized undo items.
   */
  getUndoStack() {
    return this.#undoStack.map(item => item.toJSON());
  }

  /**
   * Returns the redo stack.
   * 
   * @returns {Array<Object>} Array of serialized redo items.
   */
  getRedoStack() {
    return this.#redoStack.map(item => item.toJSON());
  }

  /**
   * Serializes the entire history state into a JSON-safe object.
   * 
   * @returns {Object} Serialized history state.
   */
  serialize() {
    return {
      limit: this.#limit,
      history: this.getHistory(),
      undoStack: this.getUndoStack(),
      redoStack: this.getRedoStack()
    };
  }

  /**
   * Restores history state from serialized data.
   * 
   * @param {Object} data - Serialized history state.
   * @throws {TypeError} If data structure is invalid.
   */
  restore(data) {
    if (!data || typeof data !== 'object') {
      throw new TypeError('[CommandHistory] Restore failed: Invalid data structure.');
    }

    this.clear();
    if (typeof data.limit === 'number') {
      this.#limit = data.limit;
    }

    if (Array.isArray(data.history)) {
      this.#historyList = data.history.map(item => {
        const snapshot = new HistorySnapshot(item.snapshot || item);
        return new HistoryEntry({ snapshot });
      });
    }

    if (Array.isArray(data.undoStack)) {
      this.#undoStack = data.undoStack.map(item => {
        const snapshot = new HistorySnapshot(item.snapshot || item);
        return new HistoryEntry({ snapshot });
      });
    }

    if (Array.isArray(data.redoStack)) {
      this.#redoStack = data.redoStack.map(item => {
        const snapshot = new HistorySnapshot(item.snapshot || item);
        return new HistoryEntry({ snapshot });
      });
    }

    this.#eventBus.emit('history:restored', { count: this.#historyList.length }, 'CommandHistory');
  }

  /**
   * Trims history stacks if they exceed the maximum limit.
   * 
   * @private
   */
  #trim() {
    if (this.#undoStack.length > this.#limit) {
      const diff = this.#undoStack.length - this.#limit;
      this.#undoStack.splice(0, diff);
    }
    if (this.#historyList.length > this.#limit * 2) {
      const diff = this.#historyList.length - (this.#limit * 2);
      this.#historyList.splice(0, diff);
    }
  }
}
