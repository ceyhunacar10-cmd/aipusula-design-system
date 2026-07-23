/**
 * CommandManager.js
 * Version: 2.1.0
 * 
 * Orchestrates command lifecycle, transaction flow, and history integration for the AIPUSULA Design System.
 * Adheres to Clean Architecture and SOLID principles.
 */

import { BaseCommand, CommandState } from './BaseCommand.js';

// --- Constants ---

const CONFIG_DEFAULTS = Object.freeze({
    strictMode: true,
    queueEnabled: false,
    loggingEnabled: true,
    eventsEnabled: true
});

const EXECUTION_STRATEGIES = Object.freeze({
    FIFO: 'fifo'
});

const EVENT_TYPES = Object.freeze({
    EXECUTE_STARTED: "executeStarted",
    EXECUTE_COMPLETED: "executeCompleted",
    EXECUTE_FAILED: "executeFailed",
    UNDO_STARTED: "undoStarted",
    UNDO_COMPLETED: "undoCompleted",
    UNDO_FAILED: "undoFailed",
    REDO_STARTED: "redoStarted",
    REDO_COMPLETED: "redoCompleted",
    REDO_FAILED: "redoFailed",
    BEFORE_CLEAR: "beforeClear",
    AFTER_CLEAR: "afterClear",
    CLEAR_FAILED: "clearFailed",
    DISPOSED: "disposed"
});

const LOG_ACTIONS = Object.freeze({
    EXECUTE: "executeCompleted",
    EXECUTE_FAILED: "executeFailed",
    UNDO: "undoCompleted",
    UNDO_FAILED: "undoFailed",
    REDO: "redoCompleted",
    REDO_FAILED: "redoFailed",
    CLEAR: "clearCompleted",
    CLEAR_FAILED: "clearFailed",
    EMIT_FAILED: "emitFailed",
    ROLLBACK_FAILED: "rollbackFailed",
    HISTORY_PUSH_FAILED: "historyPushFailed",
    DISPOSE_HISTORY_FAILED: "disposeHistoryFailed",
    DISPOSE_EVENTBUS_FAILED: "disposeEventBusFailed"
});

const ERROR_MESSAGES = Object.freeze({
    INVALID_COMMAND: "Command must be an instance of BaseCommand",
    HISTORY_PUSH_FAILED: "Failed to commit to history",
    UNDO_FAILED: "Undo operation failed",
    REDO_FAILED: "Redo operation failed",
    DISPOSE_FAILED: "CommandManager has been disposed",
    COMMAND_EXECUTION_FAILED: "Command execution failed",
    LOGGER_INVALID: "Logger must implement {method}()",
    HISTORY_INVALID: "HistoryManager must implement {method}()",
    EVENTBUS_INVALID: "Invalid eventBus interface",
    BUSY: "Execution already in progress",
    DISPOSED: "Cannot execute a disposed command",
    ABORTED: "Operation aborted",
    ATOMIC_ROLLBACK: "Failed to commit to history and rollback failed"
});

// --- Error Classes ---

export class CommandManagerError extends Error {
    constructor(message, code, cause = null) {
        super(message, { cause });
        this.name = 'CommandManagerError';
        this.code = code;
    }
}

export class AbortError extends CommandManagerError {
    constructor(m = ERROR_MESSAGES.ABORTED) { super(m, 'ABORT_ERROR'); }
}

export class CommandValidationError extends CommandManagerError {
    constructor(m, c) { super(m, 'VALIDATION_ERROR', c); }
}

export class CommandBusyError extends CommandManagerError {
    constructor(m = ERROR_MESSAGES.BUSY) { super(m, 'COMMAND_BUSY'); }
}

export class HistoryError extends CommandManagerError {
    constructor(m, c) { super(m, 'HISTORY_ERROR', c); }
}

export class DisposedManagerError extends CommandManagerError {
    constructor() { super(ERROR_MESSAGES.DISPOSE_FAILED, 'DISPOSED_MANAGER'); }
}

export class AtomicRollbackError extends CommandManagerError {
    constructor(message, historyError, rollbackError) {
        const aggregate = new AggregateError([historyError, rollbackError], message);
        super(message, 'ATOMIC_ROLLBACK_FAILURE', aggregate);
    }
}

// --- Main Class ---

export class CommandManager {
    #logger;
    #history;
    #eventBus;
    #config;
    #isExecuting = false;
    #isDisposed = false;
    #queue = Promise.resolve();

    /**
     * @param {Object} deps - Dependency Injection
     * @param {Object} deps.logger - Enterprise logger
     * @param {Object} deps.historyManager - History implementation
     * @param {Object} deps.eventBus - Event distribution system
     * @param {Object} [config] - Optional configuration
     */
    constructor({ logger, historyManager, eventBus }, config = {}) {
        this.#config = { ...CONFIG_DEFAULTS, ...config };
        this.#validateDependencies({ logger, historyManager, eventBus });
        this.#logger = logger;
        this.#history = historyManager;
        this.#eventBus = eventBus;
    }

    // --- Clock Abstraction ---
    #clock = Object.freeze({
        now: () => Date.now(),
        perf: () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
    });

    // --- DTO Factories ---

    #createEventPayload(command, additional = {}) {
        const metadata = command?.getMetadata?.() || {};
        return {
            timestamp: this.#clock.now(),
            commandId: metadata.id || null,
            commandName: metadata.name || null,
            transactionId: metadata.transactionId || null,
            correlationId: metadata.correlationId || null,
            state: command?.getState?.() || null,
            duration: null,
            error: null,
            ...additional
        };
    }

    #createLogEntry(action, command, duration, error) {
        return {
            action,
            ...this.#createEventPayload(command, { duration, error: error?.message })
        };
    }

    // --- Private Helpers ---

    #validateDependencies({ logger, historyManager, eventBus }) {
        const loggerMethods = ['debug', 'info', 'warn', 'error'];
        for (const method of loggerMethods) {
            if (typeof logger?.[method] !== 'function') {
                throw new CommandValidationError(`${ERROR_MESSAGES.LOGGER_INVALID.replace('{method}', method)}`);
            }
        }
        const requiredHistoryMethods = [
            'push', 'popUndo', 'popRedo', 'moveRedo',
            'restore', 'clear', 'canUndo', 'canRedo', 'getHistory'
        ];
        for (const method of requiredHistoryMethods) {
            if (typeof historyManager?.[method] !== 'function') {
                throw new CommandValidationError(`${ERROR_MESSAGES.HISTORY_INVALID.replace('{method}', method)}`);
            }
        }
        if (typeof eventBus?.emit !== 'function') {
            throw new CommandValidationError(ERROR_MESSAGES.EVENTBUS_INVALID);
        }
    }

    #ensureActive() {
        if (this.#isDisposed) throw new DisposedManagerError();
    }

    async #emit(type, command, additional = {}) {
        if (!this.#config.eventsEnabled) return;
        try {
            const payload = this.#createEventPayload(command, additional);
            await this.#eventBus.emit(type, payload);
        } catch (error) {
            this.#logger.warn({ action: LOG_ACTIONS.EMIT_FAILED, type, error: error.message });
        }
    }

    #log(level, action, command, duration = null, error = null) {
        if (!this.#config.loggingEnabled) return;
        const entry = this.#createLogEntry(action, command, duration, error);
        this.#logger[level](entry);
    }

    #validateCommand(command) {
        if (!(command instanceof BaseCommand)) {
            throw new CommandValidationError(ERROR_MESSAGES.INVALID_COMMAND);
        }
        if (command.getState() === CommandState.DISPOSED) {
            throw new CommandValidationError(ERROR_MESSAGES.DISPOSED);
        }
        if (!command.canExecute()) {
            throw new CommandValidationError(ERROR_MESSAGES.COMMAND_EXECUTION_FAILED);
        }
    }

    // --- Public API ---

    async execute(command, { signal = null } = {}) {
        this.#ensureActive();
        
        const task = async () => {
            if (signal?.aborted) throw new AbortError();
            return this.#executeInternal(command, signal);
        };

        if (this.#config.queueEnabled) {
            return this.#queue = this.#queue.then(task).catch(() => {});
        }
        return task();
    }

    async #executeInternal(command, signal) {
        if (this.#isExecuting && !this.#config.queueEnabled) throw new CommandBusyError();
        this.#validateCommand(command);

        this.#isExecuting = true;
        const startTime = this.#clock.perf();
        const metadata = command.getMetadata();

        try {
            await this.#emit(EVENT_TYPES.EXECUTE_STARTED, command);

            await command.execute(signal);

            try {
                this.#history.push(command);
            } catch (historyError) {
                try {
                    await command.undo();
                } catch (rollbackError) {
                    this.#logger.error(this.#createLogEntry(LOG_ACTIONS.ROLLBACK_FAILED, command, null, rollbackError));
                    await this.#emit(EVENT_TYPES.EXECUTE_FAILED, command, { error: 'Rollback failed' });
                    throw new AtomicRollbackError(ERROR_MESSAGES.ATOMIC_ROLLBACK, historyError, rollbackError);
                }
                await this.#emit(EVENT_TYPES.EXECUTE_FAILED, command, { error: historyError.message });
                throw new HistoryError(ERROR_MESSAGES.HISTORY_PUSH_FAILED, 'HISTORY_PUSH_FAILURE', historyError);
            }

            const duration = this.#clock.perf() - startTime;
            this.#log('info', LOG_ACTIONS.EXECUTE, command, duration);
            await this.#emit(EVENT_TYPES.EXECUTE_COMPLETED, command);
        } catch (error) {
            if (!(error instanceof CommandManagerError)) {
                this.#log('error', LOG_ACTIONS.EXECUTE_FAILED, command, null, error);
                await this.#emit(EVENT_TYPES.EXECUTE_FAILED, command, { error: error.message });
                throw new CommandManagerError(ERROR_MESSAGES.COMMAND_EXECUTION_FAILED, 'EXECUTION_FAILURE', error);
            }
            throw error;
        } finally {
            this.#isExecuting = false;
        }
    }

    async undo() {
        this.#ensureActive();
        const task = () => this.#undoInternal();
        if (this.#config.queueEnabled) return this.#queue = this.#queue.then(task);
        return task();
    }

    async #undoInternal() {
        if (!this.canUndo()) throw new HistoryError(ERROR_MESSAGES.UNDO_FAILED, 'NO_UNDO_AVAILABLE');
        const command = this.#history.popUndo();
        this.#isExecuting = true;

        try {
            await this.#emit(EVENT_TYPES.UNDO_STARTED, command);
            await command.undo();
            this.#history.moveRedo(command);
            this.#log('info', LOG_ACTIONS.UNDO, command);
            await this.#emit(EVENT_TYPES.UNDO_COMPLETED, command);
        } catch (error) {
            this.#history.push(command);
            if (!(error instanceof CommandManagerError)) {
                this.#log('error', LOG_ACTIONS.UNDO_FAILED, command, null, error);
                await this.#emit(EVENT_TYPES.UNDO_FAILED, command, { error: error.message });
                throw new HistoryError(ERROR_MESSAGES.UNDO_FAILED, 'UNDO_FAILURE', error);
            }
            await this.#emit(EVENT_TYPES.UNDO_FAILED, command, { error: error.message });
            throw error;
        } finally {
            this.#isExecuting = false;
        }
    }

    async redo() {
        this.#ensureActive();
        const task = () => this.#redoInternal();
        if (this.#config.queueEnabled) return this.#queue = this.#queue.then(task);
        return task();
    }

    async #redoInternal() {
        if (!this.canRedo()) throw new HistoryError(ERROR_MESSAGES.REDO_FAILED, 'NO_REDO_AVAILABLE');
        const command = this.#history.popRedo();
        this.#isExecuting = true;

        try {
            await this.#emit(EVENT_TYPES.REDO_STARTED, command);
            await command.redo();
            this.#history.restore(command);
            this.#log('info', LOG_ACTIONS.REDO, command);
            await this.#emit(EVENT_TYPES.REDO_COMPLETED, command);
        } catch (error) {
            this.#history.moveRedo(command);
            if (!(error instanceof CommandManagerError)) {
                this.#log('error', LOG_ACTIONS.REDO_FAILED, command, null, error);
                await this.#emit(EVENT_TYPES.REDO_FAILED, command, { error: error.message });
                throw new HistoryError(ERROR_MESSAGES.REDO_FAILED, 'REDO_FAILURE', error);
            }
            await this.#emit(EVENT_TYPES.REDO_FAILED, command, { error: error.message });
            throw error;
        } finally {
            this.#isExecuting = false;
        }
    }

    canUndo() { return this.#history.canUndo(); }
    canRedo() { return this.#history.canRedo(); }
    isExecuting() { return this.#isExecuting; }
    isDisposed() { return this.#isDisposed; }

    getHistory() {
        this.#ensureActive();
        return structuredClone(this.#history.getHistory());
    }

    clear() {
        this.#ensureActive();
        const systemCmd = { getMetadata: () => ({ id: 'system', name: 'System' }), getState: () => 'idle' };
        this.#emit(EVENT_TYPES.BEFORE_CLEAR, systemCmd);
        const startTime = this.#clock.perf();

        try {
            this.#history.clear();
            this.#log('info', LOG_ACTIONS.CLEAR, systemCmd, this.#clock.perf() - startTime);
            this.#emit(EVENT_TYPES.AFTER_CLEAR, systemCmd);
        } catch (error) {
            if (!(error instanceof CommandManagerError)) {
                this.#log('error', LOG_ACTIONS.CLEAR_FAILED, systemCmd, null, error);
                this.#emit(EVENT_TYPES.CLEAR_FAILED, systemCmd, { error: error.message });
                throw new CommandManagerError('Clear failed', 'CLEAR_FAILURE', error);
            }
            this.#emit(EVENT_TYPES.CLEAR_FAILED, systemCmd, { error: error.message });
            throw error;
        }
    }

    dispose() {
        if (this.#isDisposed) return;
        this.#isDisposed = true;
        
        // Reset queue cleanly
        this.#queue = Promise.resolve();
        
        this.#emit(EVENT_TYPES.DISPOSED, { getMetadata: () => ({ id: 'system', name: 'System' }) });
        
        try { this.#history?.dispose?.(); } catch (e) { this.#logger?.warn?.({ action: LOG_ACTIONS.DISPOSE_HISTORY_FAILED, error: e.message }); }
        try { this.#eventBus?.dispose?.(); } catch (e) { this.#logger?.warn?.({ action: LOG_ACTIONS.DISPOSE_EVENTBUS_FAILED, error: e.message }); }
        try { this.#logger?.dispose?.(); } catch (e) { /* logger unavailable */ }
        
        this.#history = null;
        this.#logger = null;
        this.#eventBus = null;
        this.#isExecuting = false;
    }
}
