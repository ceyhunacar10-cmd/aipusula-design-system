/**
 * @fileoverview BaseCommand module for the AIPUSULA Design System.
 * Foundations for Undo/Redo history, command lifecycle, and state machine transitions.
 */

export const CommandState = Object.freeze({
  CREATED: 'CREATED',
  READY: 'READY',
  EXECUTING: 'EXECUTING',
  EXECUTED: 'EXECUTED',
  UNDOING: 'UNDOING',
  UNDONE: 'UNDONE',
  REDOING: 'REDOING',
  DISPOSED: 'DISPOSED'
});

const TRANSITIONS = Object.freeze({
  [CommandState.CREATED]: [CommandState.READY],
  [CommandState.READY]: [CommandState.EXECUTING],
  [CommandState.EXECUTING]: [CommandState.EXECUTED],
  [CommandState.EXECUTED]: [CommandState.UNDOING],
  [CommandState.UNDOING]: [CommandState.UNDONE],
  [CommandState.UNDONE]: [CommandState.REDOING, CommandState.EXECUTING],
  [CommandState.REDOING]: [CommandState.EXECUTED]
});

export class CommandError extends Error {
  constructor(message, options = {}) {
    super(message, options);
    this.name = 'CommandError';
  }
}

export class InvalidStateError extends CommandError { constructor(m, o) { super(m, o); this.code = 'INVALID_STATE'; } }
export class CommandExecutionError extends CommandError { constructor(m, o) { super(m, o); this.code = 'EXECUTION_ERROR'; } }
export class CommandUndoError extends CommandError { constructor(m, o) { super(m, o); this.code = 'UNDO_ERROR'; } }
export class CommandDisposedError extends CommandError { constructor(m, o) { super(m, o); this.code = 'DISPOSED_ERROR'; } }
export class ValidationError extends CommandError { constructor(m, o) { super(m, o); this.code = 'VALIDATION_ERROR'; } }
export class SerializationError extends CommandError { constructor(m, o) { super(m, o); this.code = 'SERIALIZATION_ERROR'; } }

export class BaseCommand {
  #context;
  #stateValue = CommandState.CREATED;
  #previousState = null;
  #metadata;

  static SCHEMA_VERSION = '1.0.0';

  constructor(context, metadata = {}) {
    this.#validateContext(context);
    this.#context = context;

    this.#metadata = Object.freeze(structuredClone({
      id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: 'BaseCommand',
      description: '',
      version: '1.0.0',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      category: 'General',
      supportsUndo: true,
      supportsRedo: true,
      author: 'AIPUSULA',
      ...metadata
    }));

    this.#transitionTo(CommandState.READY);
  }

  #validateContext(context) {
    if (!context || typeof context !== 'object') throw new ValidationError('Context must be an object');
    const required = ['debug', 'info', 'warn', 'error'];
    for (const method of required) {
      if (typeof context.logger?.[method] !== 'function') {
        throw new ValidationError(`Context.logger must implement ${method}()`);
      }
    }
  }

  #transitionTo(nextState) {
    if (this.#stateValue === CommandState.DISPOSED) {
      throw new CommandDisposedError('Cannot transition from disposed state');
    }
    
    const allowed = TRANSITIONS[this.#stateValue] || [];
    if (!allowed.includes(nextState)) {
      throw new InvalidStateError(`Invalid transition: ${this.#stateValue} -> ${nextState}`);
    }

    this.#previousState = this.#stateValue;
    this.#stateValue = nextState;
  }

  getState() { return this.#stateValue; }
  getMetadata() { return structuredClone(this.#metadata); }

  canExecute() { return this.#stateValue === CommandState.READY || this.#stateValue === CommandState.UNDONE; }
  canUndo() { return this.#metadata.supportsUndo && this.#stateValue === CommandState.EXECUTED; }

  async execute(signal) {
    this.#transitionTo(CommandState.EXECUTING);
    this.#context.logger.info(`Executing command: ${this.#metadata.name}`, { id: this.#metadata.id });

    try {
      await this.#runHook('onBeforeExecute');
      await this.performExecute(signal);
      this.#transitionTo(CommandState.EXECUTED);
      await this.#runHook('onAfterExecute');
      this.#context.logger.debug(`Command executed: ${this.#metadata.name}`, { id: this.#metadata.id });
    } catch (error) {
      this.#stateValue = this.#previousState;
      this.#context.logger.error(`Execution failed: ${this.#metadata.name}`, { id: this.#metadata.id, error });
      throw new CommandExecutionError(`Execution failed: ${error.message}`, { cause: error });
    }
  }

  async undo(signal) {
    this.#transitionTo(CommandState.UNDOING);
    this.#context.logger.info(`Undoing command: ${this.#metadata.name}`, { id: this.#metadata.id });

    try {
      await this.#runHook('onBeforeUndo');
      await this.performUndo(signal);
      this.#transitionTo(CommandState.UNDONE);
      await this.#runHook('onAfterUndo');
      this.#context.logger.debug(`Command undone: ${this.#metadata.name}`, { id: this.#metadata.id });
    } catch (error) {
      this.#stateValue = this.#previousState;
      this.#context.logger.error(`Undo failed: ${this.#metadata.name}`, { id: this.#metadata.id, error });
      throw new CommandUndoError(`Undo failed: ${error.message}`, { cause: error });
    }
  }

  async redo(signal) {
    this.#transitionTo(CommandState.REDOING);
    this.#context.logger.info(`Redoing command: ${this.#metadata.name}`, { id: this.#metadata.id });

    try {
      await this.#runHook('onBeforeRedo');
      await this.performExecute(signal);
      this.#transitionTo(CommandState.EXECUTED);
      await this.#runHook('onAfterRedo');
      this.#context.logger.debug(`Command redone: ${this.#metadata.name}`, { id: this.#metadata.id });
    } catch (error) {
      this.#stateValue = this.#previousState;
      this.#context.logger.error(`Redo failed: ${this.#metadata.name}`, { id: this.#metadata.id, error });
      throw new CommandExecutionError(`Redo failed: ${error.message}`, { cause: error });
    }
  }

  async performExecute(signal) { throw new CommandExecutionError('performExecute() not implemented'); }
  async performUndo(signal) { throw new CommandUndoError('performUndo() not implemented'); }

  async onBeforeExecute() {}
  async onAfterExecute() {}
  async onBeforeUndo() {}
  async onAfterUndo() {}
  async onBeforeRedo() {}
  async onAfterRedo() {}
  async onDispose() {}

  async #runHook(hookName) {
    try {
      if (typeof this[hookName] === 'function') await this[hookName]();
    } catch (error) {
      this.#context.logger.warn(`Hook ${hookName} failed`, { id: this.#metadata.id, error });
    }
  }

  async dispose() {
    if (this.#stateValue === CommandState.DISPOSED) return;
    try {
      await this.onDispose();
    } catch (error) {
      this.#context.logger.error('Dispose hook failed', { id: this.#metadata.id, error });
    } finally {
      this.#stateValue = CommandState.DISPOSED;
      this.#previousState = null;
      this.#context = null;
      this.#metadata = null;
    }
  }

  serialize() {
    if (this.#stateValue === CommandState.DISPOSED) throw new CommandDisposedError('Cannot serialize disposed command');
    return {
      schemaVersion: BaseCommand.SCHEMA_VERSION,
      metadata: structuredClone(this.#metadata),
      state: this.#stateValue,
      payload: structuredClone(this.getPayload())
    };
  }

  static deserialize(data, context) {
    if (!data || data.schemaVersion !== BaseCommand.SCHEMA_VERSION) {
      throw new SerializationError('Invalid schema version or missing data');
    }
    const instance = new this(context, data.metadata);
    instance.#stateValue = data.state;
    instance.setPayload(data.payload);
    return instance;
  }

  getPayload() { return Object.freeze({}); }
  setPayload(payload) {}
}