code = r"""/**
 * CommandManager.js
 * 
 * Orchestrates command lifecycle, transaction flow, and history integration for the AIPUSULA Design System.
 * Adheres to Clean Architecture and SOLID principles.
 */

import { BaseCommand, CommandState } from './BaseCommand.js';

export class CommandManagerError extends Error {
  constructor(message, code, cause = null) {
    super(message, { cause });
    this.name = 'CommandManagerError';
    this.code = code;
  }
}

export class AbortError extends CommandManagerError { 
  constructor(m = 'Operation aborted') { super(m, 'ABORT_ERROR'); } 
}

export class CommandValidationError extends CommandManagerError { 
  constructor(m, c) { super(m, 'VALIDATION_ERROR', c); } 
}

export class CommandBusyError extends CommandManagerError { 
  constructor(m) { super(m, 'COMMAND_BUSY'); } 
}

export class HistoryError extends CommandManagerError { 
  constructor(m, c) { super(m, 'HISTORY_ERROR', c); } 
}

export class DisposedManagerError extends CommandManagerError { 
  constructor() { super('CommandManager has been disposed', 'DISPOSED_MANAGER'); } 
}

export class AtomicRollbackError extends CommandManagerError { 
  constructor(message, historyError, rollbackError) {
    const aggregate = new AggregateError([historyError, rollbackError], message);
    super(message, 'ATOMIC_ROLLBACK_FAILURE', aggregate);
  }
}

export class CommandManager {
  #logger;
  #history;
  #eventBus;
  #isExecuting = false;
  #isDisposed = false;

  /**
   * @param {Object} deps
   * @param {Object} deps.logger - Enterprise logger
   * @param {Object} deps.historyManager - History management implementation
   * @param {Object} deps.eventBus - Event distribution system
   */
  constructor({ logger, historyManager, eventBus }) {
    this.#validateDependencies({ logger, historyManager, eventBus });
    this.#logger = logger;
    this.#history = historyManager;
    this.#eventBus = eventBus;
  }

  /**
   * @param {Object} deps
   * @param {Object} deps.logger
   * @param {Object} deps.historyManager
   * @param {Object} deps.eventBus
   */
  #validateDependencies({ logger, historyManager, eventBus }) {
    const loggerMethods = ['debug', 'info', 'warn', 'error'];
    for (const method of loggerMethods) {
      if (typeof logger?.[method] !== 'function') {
        throw new CommandValidationError(`Logger must implement ${method}()`);
      }
    }
    const requiredHistoryMethods = [
      'push', 'popUndo', 'popRedo', 'moveRedo', 
      'restore', 'clear', 'canUndo', 'canRedo', 'getHistory'
    ];
    for (const method of requiredHistoryMethods) {
      if (typeof historyManager?.[method] !== 'function') {
        throw new CommandValidationError(`HistoryManager must implement ${method}()`);
      }
    }
    if (typeof eventBus?.emit !== 'function') {
      throw new CommandValidationError('Invalid eventBus interface');
    }
  }

  #ensureActive() {
    if (this.#isDisposed) throw new DisposedManagerError();
  }

  #emit(event, payload) {
    try {
      this.#eventBus.emit(event, { timestamp: Date.now(), ...payload });
    } catch (error) {
      this.#logger.warn({ action: 'emitFailed', event, error: error.message });
    }
  }

  #log(level, action, command, duration = null, error = null) {
    let metadata = { id: 'unknown', name: 'unknown', transactionId: null, correlationId: null };
    let state = 'unknown';

    try {
      metadata = command.getMetadata();
      state = command.getState();
    } catch {
      // Ignore failures during safe log retrieval
    }

    this.#logger[level]({
      action,
      commandId: metadata.id,
      commandName: metadata.name,
      state,
      duration,
      error: error?.message,
      transactionId: metadata.transactionId,
      correlationId: metadata.correlationId,
      timestamp: Date.now()
    });
  }

  /**
   * Validates command integrity and lifecycle state.
   * @param {BaseCommand} command 
   */
  #validateCommand(command) {
    if (!(command instanceof BaseCommand)) {
      throw new CommandValidationError('Command must be an instance of BaseCommand');
    }
    if (command.getState() === CommandState.DISPOSED) {
      throw new CommandValidationError('Cannot execute a disposed command');
    }
    if (!command.canExecute()) {
      throw new CommandValidationError('Command cannot be executed in its current state');
    }
  }

  /**
   * Executes a command and commits to history with atomic rollback on failure.
   * @param {BaseCommand} command 
   * @param {Object} [options] 
   * @param {AbortSignal} [options.signal]
   */
  async execute(command, { signal = null } = {}) {
    this.#ensureActive();
    
    if (signal?.aborted) {
      throw new AbortError();
    }

    if (this.#isExecuting) throw new CommandBusyError('Execution already in progress');

    this.#validateCommand(command);

    this.#isExecuting = true;
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const metadata = command.getMetadata();

    try {
      this.#emit('beforeExecute', { commandId: metadata.id, transactionId: metadata.transactionId });
      
      await command.execute(signal);
      
      try {
        this.#history.push(command);
      } catch (historyError) {
        // Atomic Rollback
        try {
          await command.undo();
        } catch (rollbackError) {
          this.#logger.error({ 
            action: 'rollbackFailed', 
            commandId: metadata.id, 
            error: rollbackError.message,
            originalError: historyError.message 
          });
          this.#emit('executeFailed', { commandId: metadata.id, transactionId: metadata.transactionId, error: 'Rollback failed' });
          throw new AtomicRollbackError('Failed to commit to history and rollback failed', historyError, rollbackError);
        }
        this.#emit('executeFailed', { commandId: metadata.id, transactionId: metadata.transactionId, error: historyError.message });
        throw new HistoryError('Failed to commit to history, execution rolled back', 'HISTORY_PUSH_FAILURE', historyError);
      }
      
      const duration = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime;
      this.#log('info', 'execute', command, duration);

      this.#emit('afterExecute', { commandId: metadata.id, transactionId: metadata.transactionId });
    } catch (error) {
      if (!(error instanceof CommandManagerError)) {
        this.#log('error', 'executeFailed', command, null, error);
        this.#emit('executeFailed', { commandId: metadata.id, transactionId: metadata.transactionId, error: error.message });
        throw new CommandManagerError('Execution failed', 'EXECUTION_FAILURE', error);
      }
      throw error;
    } finally {
      this.#isExecuting = false;
    }
  }

  async undo() {
    this.#ensureActive();
    if (this.#isExecuting) throw new CommandBusyError('Execution already in progress');
    if (!this.canUndo()) throw new HistoryError('Nothing to undo', 'NO_UNDO_AVAILABLE');

    const command = this.#history.popUndo();
    this.#isExecuting = true;
    const metadata = command.getMetadata();

    try {
      this.#emit('beforeUndo', { commandId: metadata.id, transactionId: metadata.transactionId });
      
      await command.undo();
      this.#history.moveRedo(command);
      
      this.#log('info', 'undo', command);
      this.#emit('afterUndo', { commandId: metadata.id, transactionId: metadata.transactionId });
    } catch (error) {
      this.#history.push(command); // Always return to stack before error handling
      
      if (!(error instanceof CommandManagerError)) {
        this.#log('error', 'undoFailed', command, null, error);
        this.#emit('undoFailed', { commandId: metadata.id, transactionId: metadata.transactionId, error: error.message });
        throw new HistoryError('Undo operation failed', 'UNDO_FAILURE', error);
      }
      this.#emit('undoFailed', { commandId: metadata.id, transactionId: metadata.transactionId, error: error.message });
      throw error;
    } finally {
      this.#isExecuting = false;
    }
  }

  async redo() {
    this.#ensureActive();
    if (this.#isExecuting) throw new CommandBusyError('Execution already in progress');
    if (!this.canRedo()) throw new HistoryError('Nothing to redo', 'NO_REDO_AVAILABLE');

    const command = this.#history.popRedo();
    this.#isExecuting = true;
    const metadata = command.getMetadata();

    try {
      this.#emit('beforeRedo', { commandId: metadata.id, transactionId: metadata.transactionId });
      
      await command.redo();
      this.#history.restore(command);
      
      this.#log('info', 'redo', command);
      this.#emit('afterRedo', { commandId: metadata.id, transactionId: metadata.transactionId });
    } catch (error) {
      this.#history.moveRedo(command); // Always return to stack before error handling
      
      if (!(error instanceof CommandManagerError)) {
        this.#log('error', 'redoFailed', command, null, error);
        this.#emit('redoFailed', { commandId: metadata.id, transactionId: metadata.transactionId, error: error.message });
        throw new HistoryError('Redo operation failed', 'REDO_FAILURE', error);
      }
      this.#emit('redoFailed', { commandId: metadata.id, transactionId: metadata.transactionId, error: error.message });
      throw error;
    } finally {
      this.#isExecuting = false;
    }
  }

  canUndo() {
    this.#ensureActive();
    return this.#history.canUndo();
  }

  canRedo() {
    this.#ensureActive();
    return this.#history.canRedo();
  }

  isExecuting() { return this.#isExecuting; }

  isDisposed() { return this.#isDisposed; }

  getHistory() {
    this.#ensureActive();
    return structuredClone(this.#history.getHistory());
  }

  clear() {
    this.#ensureActive();
    this.#emit('beforeClear', {});
    const startTime = Date.now();
    try {
      this.#history.clear();
      this.#logger.info({
        action: 'clear',
        timestamp: Date.now(),
        duration: Date.now() - startTime
      });
      this.#emit('afterClear', {});
    } catch (error) {
      if (!(error instanceof CommandManagerError)) {
        this.#logger.error({ action: 'clearFailed', error: error.message, timestamp: Date.now() });
        this.#emit('clearFailed', { error: error.message });
        throw new CommandManagerError('Clear failed', 'CLEAR_FAILURE', error);
      }
      this.#emit('clearFailed', { error: error.message });
      throw error;
    }
  }

  dispose() {
    if (this.#isDisposed) return;
    this.#emit('disposed', {});
    
    // Dispose dependencies symmetrically with isolation
    try { this.#history?.dispose?.(); } catch (e) { this.#logger?.warn?.({ action: 'disposeHistoryFailed', error: e.message }); }
    try { this.#eventBus?.dispose?.(); } catch (e) { this.#logger?.warn?.({ action: 'disposeEventBusFailed', error: e.message }); }
    try { this.#logger?.dispose?.(); } catch (e) { /* logger unavailable */ }
    
    this.#isDisposed = true;
    this.#isExecuting = false;
    this.#history = null;
    this.#logger = null;
    this.#eventBus = null;
  }
}"""
with open('CommandManager.js', 'w') as f:
    f.write(code)