/**
 * @fileoverview Enterprise-grade Command Executor module implementing an extensible asynchronous
 * execution pipeline, Koa/Express-style middleware support, robust error handling boundaries, 
 * AbortController-based cancellation telemetry, and decoupled EventBus / Logger integrations.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 2.0.0
 */

/**
 * Encapsulates cancellation state using AbortController and AbortSignal.
 */
export class CancellationToken {
  /**
   * Internal AbortController instance.
   * @private
   * @type {AbortController}
   */
  #controller;

  /**
   * Creates an instance of CancellationToken.
   */
  constructor() {
    this.#controller = new AbortController();
  }

  /**
   * Returns the underlying AbortSignal for asynchronous operation tracking.
   * @type {AbortSignal}
   */
  get signal() {
    return this.#controller.signal;
  }

  /**
   * Triggers cancellation with an optional reason.
   * 
   * @param {string} [reason='Operation cancelled'] - Reason for cancellation.
   */
  cancel(reason = 'Operation cancelled') {
    this.#controller.abort(reason);
  }

  /**
   * Whether the token has been aborted/cancelled.
   * @type {boolean}
   */
  get isCancelled() {
    return this.#controller.signal.aborted;
  }

  /**
   * Throws an ExecutionError if the token is aborted.
   * 
   * @throws {ExecutionError} If cancelled.
   */
  throwIfCancelled() {
    if (this.isCancelled) {
      throw new ExecutionError(
        this.#controller.signal.reason || 'Command execution was cancelled.',
        'COMMAND_CANCELLED'
      );
    }
  }
}

/**
 * Represents the contextual metadata and payload passed through the execution pipeline.
 */
export class ExecutionContext {
  /**
   * The command entity being executed.
   * @type {Object}
   */
  command;

  /**
   * Unix timestamp when execution context was created.
   * @type {number}
   */
  timestamp;

  /**
   * Unique execution tracking ID.
   * @type {string}
   */
  executionId;

  /**
   * Global or session user context state.
   * @type {Object}
   */
  userContext;

  /**
   * Custom user-provided context parameters.
   * @type {Object}
   */
  customContext;

  /**
   * Optional AbortSignal for cancellation.
   * @type {AbortSignal|null}
   */
  signal;

  /**
   * Creates an instance of ExecutionContext.
   * 
   * @param {Object} command - Command entity.
   * @param {Object} [customContext={}] - Custom parameters.
   * @param {Object} [userContext={}] - User session state.
   * @param {AbortSignal|null} [signal=null] - Abort signal.
   */
  constructor(command, customContext = {}, userContext = {}, signal = null) {
    this.command = command;
    this.timestamp = Date.now();
    this.executionId = crypto.randomUUID();
    this.customContext = customContext;
    this.userContext = userContext;
    this.signal = signal;
  }
}

/**
 * Encapsulates the successful outcome of a command execution.
 */
export class ExecutionResult {
  /**
   * Unique identifier of the executed command.
   * @type {string}
   */
  commandId;

  /**
   * Unique execution tracking ID.
   * @type {string}
   */
  executionId;

  /**
   * Execution success status (always true for results).
   * @type {boolean}
   */
  success;

  /**
   * Result value returned by the command handler.
   * @type {*}
   */
  result;

  /**
   * Execution duration in milliseconds.
   * @type {number}
   */
  duration;

  /**
   * Completion timestamp.
   * @type {number}
   */
  timestamp;

  /**
   * Creates an instance of ExecutionResult.
   * 
   * @param {string} commandId - Command ID.
   * @param {string} executionId - Execution ID.
   * @param {*} result - Return value.
   * @param {number} duration - Duration in ms.
   */
  constructor(commandId, executionId, result, duration) {
    this.commandId = commandId;
    this.executionId = executionId;
    this.success = true;
    this.result = result;
    this.duration = duration;
    this.timestamp = Date.now();
  }
}

/**
 * Custom enterprise error class for execution failures.
 */
export class ExecutionError extends Error {
  /**
   * Associated command ID.
   * @type {string|null}
   */
  commandId;

  /**
   * Associated execution ID.
   * @type {string|null}
   */
  executionId;

  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of ExecutionError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='EXECUTION_ERROR'] - Error code.
   * @param {string|null} [commandId=null] - Command ID.
   * @param {string|null} [executionId=null] - Execution ID.
   */
  constructor(message, code = 'EXECUTION_ERROR', commandId = null, executionId = null) {
    super(message);
    this.name = 'ExecutionError';
    this.code = code;
    this.commandId = commandId;
    this.executionId = executionId;
  }
}

/**
 * Enterprise Command Executor responsible for orchestrating the command execution lifecycle,
 * middleware pipelines, asynchronous resolution, cancellation, error boundaries, and telemetry events.
 */
export class CommandExecutor {
  /**
   * Injected CommandRegistry instance.
   * @private
   * @type {Object}
   */
  #registry;

  /**
   * Injected EventBus instance.
   * @private
   * @type {Object}
   */
  #eventBus;

  /**
   * Injected Logger interface.
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Array of registered middleware functions.
   * @private
   * @type {Function[]}
   */
  #middlewares = [];

  /**
   * Creates an instance of CommandExecutor.
   * 
   * @param {Object} config - Configuration object.
   * @param {Object} config.registry - Injected CommandRegistry instance.
   * @param {Object} config.eventBus - Injected EventBus instance.
   * @param {Object} [config.logger=console] - Injected Logger interface.
   * @throws {TypeError} If required dependencies are missing.
   */
  constructor(config) {
    if (!config || !config.registry) {
      throw new TypeError('[CommandExecutor] Initialization failed: Injected "registry" is required.');
    }
    if (!config.eventBus) {
      throw new TypeError('[CommandExecutor] Initialization failed: Injected "eventBus" is required.');
    }

    this.#registry = config.registry;
    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;
  }

  /**
   * Sets or updates the injected logger interface.
   * 
   * @param {Object} logger - Logger interface (must implement error, warn, info, etc.).
   */
  setLogger(logger) {
    if (!logger || typeof logger.error !== 'function') {
      throw new TypeError('[CommandExecutor] Invalid logger interface provided.');
    }
    this.#logger = logger;
  }

  /**
   * Registers a middleware function into the execution pipeline.
   * 
   * @param {Function} fn - Middleware function taking (context, next).
   * @returns {Function} Removal callback function.
   */
  registerMiddleware(fn) {
    if (typeof fn !== 'function') {
      throw new TypeError('[CommandExecutor] Middleware must be a valid function.');
    }
    this.#middlewares.push(fn);
    return () => this.removeMiddleware(fn);
  }

  /**
   * Removes a registered middleware function from the pipeline.
   * 
   * @param {Function} fn - Middleware function to remove.
   */
  removeMiddleware(fn) {
    const index = this.#middlewares.indexOf(fn);
    if (index !== -1) {
      this.#middlewares.splice(index, 1);
    }
  }

  /**
   * Locates and executes a registered command by ID with optional context and token.
   * 
   * @param {string} commandId - Unique command identifier.
   * @param {Object} [customContext={}] - Custom execution context payload.
   * @param {CancellationToken|AbortSignal|null} [token=null] - Optional cancellation token or signal.
   * @returns {Promise<ExecutionResult>} Resolution of command execution.
   * @throws {ExecutionError} If command is not found or execution fails.
   */
  async execute(commandId, customContext = {}, token = null) {
    const command = this.#registry.get(commandId);
    if (!command) {
      const err = new ExecutionError(`Command with ID "${commandId}" not found in registry.`, 'COMMAND_NOT_FOUND', commandId);
      this.#logger.error(`[CommandExecutor] ${err.message}`);
      this.#eventBus.emit('command:error', { commandId, error: err }, 'CommandExecutor');
      throw err;
    }
    return this.executeCommand(command, customContext, token);
  }

  /**
   * Executes a direct command instance through the pipeline.
   * 
   * @param {Object} command - Command entity instance.
   * @param {Object} [customContext={}] - Custom execution context payload.
   * @param {CancellationToken|AbortSignal|null} [token=null] - Optional cancellation token or signal.
   * @returns {Promise<ExecutionResult>} Resolution of command execution.
   * @throws {ExecutionError} If execution fails or is cancelled.
   */
  async executeCommand(command, customContext = {}, token = null) {
    const signal = token instanceof CancellationToken ? token.signal : (token instanceof AbortSignal ? token : null);
    const context = new ExecutionContext(command, customContext, {}, signal);
    const startTime = performance.now();

    try {
      if (signal && signal.aborted) {
        throw new ExecutionError('Command cancelled prior to execution.', 'COMMAND_CANCELLED', command.id, context.executionId);
      }

      this.#eventBus.emit('command:beforeExecute', { commandId: command.id, executionId: context.executionId, context }, 'CommandExecutor');

      // Define core handler executing the command
      const coreHandler = async (ctx) => {
        if (ctx.signal && ctx.signal.aborted) {
          throw new ExecutionError('Command cancelled during execution pipeline.', 'COMMAND_CANCELLED', command.id, ctx.executionId);
        }
        const res = command.handler(ctx);
        return res instanceof Promise ? await res : res;
      };

      // Compose middleware pipeline (Koa-style onion model)
      const executePipeline = async () => {
        let index = -1;
        const dispatch = async (i) => {
          if (i <= index) throw new Error('next() called multiple times in middleware.');
          index = i;
          const fn = i === this.#middlewares.length ? coreHandler : this.#middlewares[i];
          if (!fn) return;
          return await fn(context, () => dispatch(i + 1));
        };
        return await dispatch(0);
      };

      const resultValue = await executePipeline();
      const duration = performance.now() - startTime;
      const executionResult = new ExecutionResult(command.id, context.executionId, resultValue, duration);

      this.#eventBus.emit('command:afterExecute', { commandId: command.id, executionId: context.executionId, result: executionResult }, 'CommandExecutor');
      return executionResult;

    } catch (error) {
      const duration = performance.now() - startTime;
      const wrappedError = error instanceof ExecutionError 
        ? error 
        : new ExecutionError(error.message || 'Unknown execution error', 'EXECUTION_FAILED', command.id, context.executionId);

      this.#logger.error(`[CommandExecutor] Error executing command "${command.id}" (${context.executionId}):`, wrappedError);
      this.#eventBus.emit('command:error', { commandId: command.id, executionId: context.executionId, error: wrappedError, duration }, 'CommandExecutor');
      
      throw wrappedError;
    }
  }

  /**
   * Executes multiple commands sequentially or concurrently.
   * 
   * @param {Array<{commandId: string, context?: Object}>} commands - Array of execution requests.
   * @param {boolean} [concurrent=false] - Whether to execute concurrently.
   * @param {CancellationToken|AbortSignal|null} [token=null] - Optional cancellation token.
   * @returns {Promise<ExecutionResult[]>} Array of execution results.
   */
  async executeMany(commands, concurrent = false, token = null) {
    if (!Array.isArray(commands)) {
      throw new TypeError('[CommandExecutor] executeMany requires an array of command requests.');
    }

    if (concurrent) {
      return await Promise.all(commands.map(req => this.execute(req.commandId, req.context || {}, token)));
    }

    const results = [];
    for (const req of commands) {
      if (token) {
        const sig = token instanceof CancellationToken ? token.signal : token;
        if (sig && sig.aborted) {
          throw new ExecutionError('Batch command execution aborted.', 'COMMAND_CANCELLED');
        }
      }
      const res = await this.execute(req.commandId, req.context || {}, token);
      results.push(res);
    }
    return results;
  }

  /**
   * Utility helper to cancel a token.
   * 
   * @param {CancellationToken} token - Token to cancel.
   * @param {string} [reason] - Reason for cancellation.
   */
  cancel(token, reason) {
    if (token instanceof CancellationToken) {
      token.cancel(reason);
    } else {
      throw new TypeError('[CommandExecutor] cancel requires a valid CancellationToken instance.');
    }
  }
}
