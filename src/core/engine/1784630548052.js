/**
 * @fileoverview Enterprise Command Registry module managing command definitions and O(1) lookups.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 2.0.0
 */

export class Command {
  /** @type {string} */
  id;
  /** @type {string} */
  title;
  /** @type {string} */
  category;
  /** @type {string|null} */
  shortcut;
  /** @type {Function} */
  handler;
  /** @type {string[]} */
  keywords;

  /**
   * @param {Object} config 
   */
  constructor(config) {
    if (!config || typeof config.id !== 'string' || config.id.trim() === '') {
      throw new TypeError('[Command] A valid non-empty string "id" is required.');
    }
    if (typeof config.title !== 'string' || config.title.trim() === '') {
      throw new TypeError(`[Command] A valid non-empty string "title" is required for "${config.id}".`);
    }
    if (typeof config.handler !== 'function') {
      throw new TypeError(`[Command] A valid handler function is required for "${config.id}".`);
    }

    this.id = config.id;
    this.title = config.title;
    this.category = config.category || 'General';
    this.shortcut = config.shortcut || null;
    this.handler = config.handler;
    this.keywords = Array.isArray(config.keywords) ? config.keywords : [];
  }
}

export class CommandRegistry {
  /** @private @type {Map<string, Command>} */
  #commands = new Map();

  /**
   * Registers a command.
   * @param {Object|Command} commandConfigOrInstance 
   * @returns {Command}
   */
  register(commandConfigOrInstance) {
    const command = commandConfigOrInstance instanceof Command
      ? commandConfigOrInstance
      : new Command(commandConfigOrInstance);

    if (this.#commands.has(command.id)) {
      throw new Error(`[CommandRegistry] Command ID "${command.id}" is already registered.`);
    }

    this.#commands.set(command.id, command);
    return command;
  }

  /**
   * Unregisters a command by ID.
   * @param {string} id 
   * @returns {boolean}
   */
  unregister(id) {
    return this.#commands.delete(id);
  }

  /**
   * Retrieves a command by ID.
   * @param {string} id 
   * @returns {Command|null}
   */
  get(id) {
    return this.#commands.get(id) || null;
  }

  /**
   * Returns all registered commands.
   * @returns {Command[]}
   */
  getAll() {
    return Array.from(this.#commands.values());
  }

  /**
   * Clears all registered commands.
   */
  clear() {
    this.#commands.clear();
  }
}
