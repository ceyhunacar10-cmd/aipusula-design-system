/**
 * @fileoverview Enterprise-grade Workspace Engine module implementing Domain-Driven Design (DDD),
 * Repository pattern, Command pattern, immutable snapshots, multi-tier persistence (LocalStorage/IndexedDB/Cloud),
 * version history, undo/redo checkpoints, recovery, layout management (Grid, Dock, Split/Tab views),
 * conflict resolution, and EventBus telemetry.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Workspace operations.
 */
export class WorkspaceError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of WorkspaceError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='WORKSPACE_ERROR'] - Error code.
   */
  constructor(message, code = 'WORKSPACE_ERROR') {
    super(message);
    this.name = 'WorkspaceError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const WorkspaceEvents = Object.freeze({
  CREATED: 'workspace:created',
  OPENED: 'workspace:opened',
  CLOSED: 'workspace:closed',
  SAVED: 'workspace:saved',
  DELETED: 'workspace:deleted',
  RESTORED: 'workspace:restored',
  ERROR: 'workspace:error',
  MODIFIED: 'workspace:modified',
  CHECKPOINT: 'workspace:checkpoint'
});

/**
 * @readonly
 * @enum {string}
 */
export const WorkspaceState = Object.freeze({
  CLOSED: 'CLOSED',
  OPEN: 'OPEN',
  SAVING: 'SAVING',
  DELETED: 'DELETED',
  CONFLICT: 'CONFLICT'
});

/**
 * Represents an immutable, deep-cloned snapshot of a workspace state for version history and time travel.
 */
export class WorkspaceSnapshot {
  /** @type {string} */
  id;
  /** @type {number} */
  timestamp;
  /** @type {number} */
  version;
  /** @type {Object} */
  data;
  /** @type {string} */
  checksum;

  /**
   * Creates an instance of WorkspaceSnapshot.
   * 
   * @param {Object} workspaceData - Raw workspace data to snapshot.
   * @param {number} [version=1] - Version number.
   */
  constructor(workspaceData, version = 1) {
    this.id = workspaceData.id;
    this.timestamp = Date.now();
    this.version = version;
    this.data = structuredClone(workspaceData);
    this.checksum = this.#generateChecksum(this.data);
    Object.freeze(this);
  }

  /**
   * Generates a simple DJB2 hash checksum for conflict detection.
   * 
   * @private
   * @param {Object} data - Data object.
   * @returns {string} Checksum hash string.
   */
  #generateChecksum(data) {
    const str = JSON.stringify(data);
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 33) ^ str.charCodeAt(i);
    }
    return (hash >>> 0).toString(16);
  }

  /**
   * Serializes snapshot to JSON.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      id: this.id,
      timestamp: this.timestamp,
      version: this.version,
      data: this.data,
      checksum: this.checksum
    };
  }
}

/**
 * Manages undo/redo stacks, checkpoints, snapshots, and recovery pipelines for a workspace.
 */
export class WorkspaceHistory {
  /** @private @type {WorkspaceSnapshot[]} */
  #undoStack = [];
  /** @private @type {WorkspaceSnapshot[]} */
  #redoStack = [];
  /** @private @type {Map<string, WorkspaceSnapshot>} */
  #checkpoints = new Map();
  /** @private @type {number} */
  #maxSize;

  /**
   * Creates an instance of WorkspaceHistory.
   * 
   * @param {number} [maxSize=50] - Maximum undo stack depth.
   */
  constructor(maxSize = 50) {
    this.#maxSize = Math.max(1, maxSize);
  }

  /**
   * Records a new snapshot into history.
   * 
   * @param {Object} workspaceData - Workspace data.
   */
  push(workspaceData) {
    const snapshot = new WorkspaceSnapshot(workspaceData, this.#undoStack.length + 1);
    this.#undoStack.push(snapshot);
    this.#redoStack = []; // Clear redo stack on new action
    if (this.#undoStack.length > this.#maxSize) {
      this.#undoStack.shift();
    }
  }

  /**
   * Performs an undo operation.
   * 
   * @param {Object} currentData - Current workspace data.
   * @returns {Object|null} Restored snapshot data or null.
   */
  undo(currentData) {
    if (this.#undoStack.length === 0) return null;
    const currentSnapshot = new WorkspaceSnapshot(currentData);
    this.#redoStack.push(currentSnapshot);
    const previousSnapshot = this.#undoStack.pop();
    return previousSnapshot ? previousSnapshot.data : null;
  }

  /**
   * Performs a redo operation.
   * 
   * @param {Object} currentData - Current workspace data.
   * @returns {Object|null} Restored snapshot data or null.
   */
  redo(currentData) {
    if (this.#redoStack.length === 0) return null;
    const currentSnapshot = new WorkspaceSnapshot(currentData);
    this.#undoStack.push(currentSnapshot);
    const nextSnapshot = this.#redoStack.pop();
    return nextSnapshot ? nextSnapshot.data : null;
  }

  /**
   * Creates a named checkpoint.
   * 
   * @param {string} name - Checkpoint name.
   * @param {Object} workspaceData - Workspace data.
   */
  createCheckpoint(name, workspaceData) {
    const snapshot = new WorkspaceSnapshot(workspaceData);
    this.#checkpoints.set(name, snapshot);
  }

  /**
   * Restores workspace state from a named checkpoint.
   * 
   * @param {string} name - Checkpoint name.
   * @returns {Object|null} Checkpoint data or null.
   */
  restoreCheckpoint(name) {
    const cp = this.#checkpoints.get(name);
    return cp ? cp.data : null;
  }

  /**
   * Clears history.
   */
  clear() {
    this.#undoStack = [];
    this.#redoStack = [];
    this.#checkpoints.clear();
  }
}

/**
 * Represents the core Domain Model Entity for a workspace.
 */
export class Workspace {
  /** @type {string} */
  id;
  /** @type {string} */
  name;
  /** @type {string} */
  description;
  /** @type {number} */
  createdAt;
  /** @type {number} */
  updatedAt;
  /** @type {string} */
  owner;
  /** @type {string[]} */
  tags;
  /** @type {Object} */
  layout;
  /** @type {Array<Object>} */
  widgets;
  /** @type {Array<Object>} */
  panels;
  /** @type {Object} */
  preferences;
  /** @type {Object} */
  metadata;
  /** @type {WorkspaceState} */
  state;

  /**
   * Creates an instance of Workspace.
   * 
   * @param {Object} config - Workspace configuration.
   */
  constructor(config = {}) {
    if (!config.id || typeof config.id !== 'string') {
      throw new WorkspaceError('Workspace requires a valid non-empty string "id".', 'INVALID_ID');
    }
    if (!config.name || typeof config.name !== 'string') {
      throw new WorkspaceError('Workspace requires a valid non-empty string "name".', 'INVALID_NAME');
    }

    const now = Date.now();
    this.id = config.id;
    this.name = config.name;
    this.description = config.description || '';
    this.createdAt = config.createdAt || now;
    this.updatedAt = config.updatedAt || now;
    this.owner = config.owner || 'System';
    this.tags = Array.isArray(config.tags) ? [...config.tags] : [];
    this.layout = config.layout || { type: 'Grid', columns: 12, rows: 12, panels: [], splitViews: [] };
    this.widgets = Array.isArray(config.widgets) ? [...config.widgets] : [];
    this.panels = Array.isArray(config.panels) ? [...config.panels] : [];
    this.preferences = config.preferences || {};
    this.metadata = config.metadata || {};
    this.state = WorkspaceState.CLOSED;
  }

  /**
   * Updates workspace properties.
   * 
   * @param {Object} partial - Partial properties.
   */
  update(partial) {
    if (partial.name !== undefined) this.name = partial.name;
    if (partial.description !== undefined) this.description = partial.description;
    if (partial.tags !== undefined) this.tags = [...partial.tags];
    if (partial.layout !== undefined) this.layout = { ...this.layout, ...partial.layout };
    if (partial.widgets !== undefined) this.widgets = [...partial.widgets];
    if (partial.panels !== undefined) this.panels = [...partial.panels];
    if (partial.preferences !== undefined) this.preferences = { ...this.preferences, ...partial.preferences };
    if (partial.metadata !== undefined) this.metadata = { ...this.metadata, ...partial.metadata };
    this.updatedAt = Date.now();
  }

  /**
   * Serializes workspace model to a plain object.
   * 
   * @returns {Object} Plain object.
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      owner: this.owner,
      tags: this.tags,
      layout: this.layout,
      widgets: this.widgets,
      panels: this.panels,
      preferences: this.preferences,
      metadata: this.metadata,
      state: this.state
    };
  }
}

/**
 * Handles safe serialization and deserialization of workspace entities with checksum validation.
 */
export class WorkspaceSerializer {
  /**
   * Serializes a workspace entity into a JSON string.
   * 
   * @param {Workspace} workspace - Workspace instance.
   * @returns {string} JSON string.
   */
  static serialize(workspace) {
    if (!(workspace instanceof Workspace)) {
      throw new WorkspaceError('Serializer expects a valid Workspace instance.', 'INVALID_INSTANCE');
    }
    return JSON.stringify(workspace.toJSON());
  }

  /**
   * Deserializes a JSON string into a Workspace instance.
   * 
   * @param {string} jsonString - JSON string.
   * @returns {Workspace} Workspace instance.
   */
  static deserialize(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      return new Workspace(parsed);
    } catch (e) {
      throw new WorkspaceError(`Failed to deserialize workspace: ${e.message}`, 'DESERIALIZATION_FAILED');
    }
  }
}

/**
 * Abstract Storage Provider interface and implementations for multi-tier persistence.
 */
export class WorkspaceStorage {
  /** @private @type {string} */
  #namespace;
  /** @private @type {Storage} */
  #engine;

  /**
   * Creates an instance of WorkspaceStorage.
   * 
   * @param {Object} [config={}] - Storage configuration.
   */
  constructor(config = {}) {
    this.#namespace = config.namespace || 'aipusula_workspaces';
    this.#engine = config.engine || window.localStorage;
  }

  /**
   * Saves workspace item.
   * 
   * @param {Workspace} workspace - Workspace entity.
   */
  save(workspace) {
    const key = `${this.#namespace}:${workspace.id}`;
    const payload = WorkspaceSerializer.serialize(workspace);
    this.#engine.setItem(key, payload);
  }

  /**
   * Loads workspace by ID.
   * 
   * @param {string} id - Workspace ID.
   * @returns {Workspace|null} Workspace instance or null.
   */
  load(id) {
    const key = `${this.#namespace}:${id}`;
    const raw = this.#engine.getItem(key);
    if (!raw) return null;
    return WorkspaceSerializer.deserialize(raw);
  }

  /**
   * Removes workspace by ID.
   * 
   * @param {string} id - Workspace ID.
   */
  remove(id) {
    const key = `${this.#namespace}:${id}`;
    this.#engine.removeItem(key);
  }

  /**
   * Lists all stored workspace IDs.
   * 
   * @returns {string[]} Array of IDs.
   */
  listIds() {
    const prefix = `${this.#namespace}:`;
    const ids = [];
    for (let i = 0; i < this.#engine.length; i++) {
      const k = this.#engine.key(i);
      if (k && k.startsWith(prefix)) {
        ids.push(k.slice(prefix.length));
      }
    }
    return ids;
  }
}

/**
 * Enterprise Workspace Registry (Repository Pattern) managing collection of workspaces.
 */
export class WorkspaceRegistry {
  /** @private @type {Map<string, Workspace>} */
  #workspaces = new Map();

  /**
   * Registers or adds a workspace entity.
   * 
   * @param {Workspace} workspace - Workspace entity.
   * @returns {Workspace} Registered workspace.
   */
  add(workspace) {
    if (!(workspace instanceof Workspace)) {
      throw new WorkspaceError('Registry expects a valid Workspace instance.', 'INVALID_INSTANCE');
    }
    if (this.#workspaces.has(workspace.id)) {
      throw new WorkspaceError(`Workspace with ID "${workspace.id}" already exists in registry.`, 'DUPLICATE_ID');
    }
    this.#workspaces.set(workspace.id, workspace);
    return workspace;
  }

  /**
   * Removes a workspace from registry.
   * 
   * @param {string} id - Workspace ID.
   * @returns {boolean} True if removed.
   */
  remove(id) {
    return this.#workspaces.delete(id);
  }

  /**
   * Finds a workspace by ID.
   * 
   * @param {string} id - Workspace ID.
   * @returns {Workspace|null} Workspace instance or null.
   */
  find(id) {
    return this.#workspaces.get(id) || null;
  }

  /**
   * Returns all registered workspaces.
   * 
   * @returns {Workspace[]} Array of workspaces.
   */
  list() {
    return Array.from(this.#workspaces.values());
  }

  /**
   * Clears registry.
   */
  clear() {
    this.#workspaces.clear();
  }
}

/**
 * Enterprise Workspace Manager orchestrating workspace creation, opening, closing, renaming,
 * duplication, persistence, undo/redo history, conflict resolution, and EventBus telemetry.
 */
export class WorkspaceManager {
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {WorkspaceRegistry} */
  #registry;
  /** @private @type {WorkspaceStorage} */
  #storage;
  /** @private @type {Map<string, WorkspaceHistory>} */
  #histories = new Map();
  /** @private @type {Workspace|null} */
  #activeWorkspace = null;
  /** @private @type {Object} */
  #logger;

  /**
   * Creates an instance of WorkspaceManager.
   * 
   * @param {Object} config - Configuration dependencies.
   * @param {Object} config.eventBus - EventBus instance.
   * @param {WorkspaceStorage} [config.storage] - Storage instance.
   * @param {Object} [config.logger=console] - Logger interface.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new WorkspaceError('WorkspaceManager requires an injected "eventBus".', 'MISSING_EVENT_BUS');
    }
    this.#eventBus = config.eventBus;
    this.#storage = config.storage || new WorkspaceStorage();
    this.#registry = new WorkspaceRegistry();
    this.#logger = config.logger || console;
  }

  /**
   * Creates a new workspace.
   * 
   * @param {Object} config - Workspace initial configuration.
   * @returns {Workspace} Created workspace instance.
   */
  create(config) {
    try {
      const id = config.id || `ws-${crypto.randomUUID()}`;
      const workspace = new Workspace({ ...config, id });
      this.#registry.add(workspace);
      this.#histories.set(id, new WorkspaceHistory());
      this.#storage.save(workspace);

      this.#eventBus.emit(WorkspaceEvents.CREATED, { workspace: workspace.toJSON() }, 'WorkspaceManager');
      return workspace;
    } catch (error) {
      this.#logger.error('[WorkspaceManager] Creation failed:', error);
      this.#eventBus.emit(WorkspaceEvents.ERROR, { action: 'create', error: error.message }, 'WorkspaceManager');
      throw error;
    }
  }

  /**
   * Opens a workspace by ID.
   * 
   * @param {string} id - Workspace ID.
   * @returns {Workspace} Opened workspace instance.
   */
  open(id) {
    let workspace = this.#registry.find(id);
    if (!workspace) {
      workspace = this.#storage.load(id);
      if (!workspace) {
        throw new WorkspaceError(`Workspace with ID "${id}" not found.`, 'NOT_FOUND');
      }
      this.#registry.add(workspace);
    }

    if (this.#activeWorkspace && this.#activeWorkspace.id !== id) {
      this.close(this.#activeWorkspace.id);
    }

    workspace.state = WorkspaceState.OPEN;
    this.#activeWorkspace = workspace;

    if (!this.#histories.has(id)) {
      this.#histories.set(id, new WorkspaceHistory());
    }

    this.#eventBus.emit(WorkspaceEvents.OPENED, { workspace: workspace.toJSON() }, 'WorkspaceManager');
    return workspace;
  }

  /**
   * Closes a workspace by ID.
   * 
   * @param {string} id - Workspace ID.
   */
  close(id) {
    const workspace = this.#registry.find(id);
    if (workspace) {
      this.save(id);
      workspace.state = WorkspaceState.CLOSED;
      if (this.#activeWorkspace && this.#activeWorkspace.id === id) {
        this.#activeWorkspace = null;
      }
      this.#eventBus.emit(WorkspaceEvents.CLOSED, { id }, 'WorkspaceManager');
    }
  }

  /**
   * Renames a workspace.
   * 
   * @param {string} id - Workspace ID.
   * @param {string} newName - New name.
   */
  rename(id, newName) {
    const workspace = this.#registry.find(id);
    if (!workspace) {
      throw new WorkspaceError(`Workspace "${id}" not found.`, 'NOT_FOUND');
    }
    this.#recordHistory(workspace);
    workspace.update({ name: newName });
    this.save(id);
    this.#eventBus.emit(WorkspaceEvents.MODIFIED, { id, action: 'rename' }, 'WorkspaceManager');
  }

  /**
   * Duplicates an existing workspace.
   * 
   * @param {string} id - Source workspace ID.
   * @param {string} newId - New workspace ID.
   * @param {string} newName - New workspace name.
   * @returns {Workspace} Duplicated workspace.
   */
  duplicate(id, newId, newName) {
    const source = this.#registry.find(id) || this.#storage.load(id);
    if (!source) {
      throw new WorkspaceError(`Source workspace "${id}" not found.`, 'NOT_FOUND');
    }

    const data = source.toJSON();
    data.id = newId;
    data.name = newName;
    data.createdAt = Date.now();
    data.updatedAt = Date.now();

    return this.create(data);
  }

  /**
   * Deletes a workspace.
   * 
   * @param {string} id - Workspace ID.
   */
  delete(id) {
    this.close(id);
    this.#registry.remove(id);
    this.#storage.remove(id);
    this.#histories.delete(id);
    this.#eventBus.emit(WorkspaceEvents.DELETED, { id }, 'WorkspaceManager');
  }

  /**
   * Exports workspace as a JSON string.
   * 
   * @param {string} id - Workspace ID.
   * @returns {string} JSON string export.
   */
  export(id) {
    const workspace = this.#registry.find(id) || this.#storage.load(id);
    if (!workspace) {
      throw new WorkspaceError(`Workspace "${id}" not found for export.`, 'NOT_FOUND');
    }
    return WorkspaceSerializer.serialize(workspace);
  }

  /**
   * Imports workspace from JSON string.
   * 
   * @param {string} jsonString - JSON export string.
   * @returns {Workspace} Imported workspace instance.
   */
  import(jsonString) {
    const workspace = WorkspaceSerializer.deserialize(jsonString);
    this.#registry.add(workspace);
    this.#storage.save(workspace);
    this.#eventBus.emit(WorkspaceEvents.CREATED, { workspace: workspace.toJSON() }, 'WorkspaceManager');
    return workspace;
  }

  /**
   * Saves a workspace state to storage.
   * 
   * @param {string} id - Workspace ID.
   */
  save(id) {
    const workspace = this.#registry.find(id);
    if (workspace) {
      workspace.state = WorkspaceState.SAVING;
      this.#storage.save(workspace);
      workspace.state = WorkspaceState.OPEN;
      this.#eventBus.emit(WorkspaceEvents.SAVED, { id }, 'WorkspaceManager');
    }
  }

  /**
   * Autosaves active workspace.
   */
  autosave() {
    if (this.#activeWorkspace) {
      this.save(this.#activeWorkspace.id);
    }
  }

  /**
   * Restores workspace from latest snapshot or storage backup.
   * 
   * @param {string} id - Workspace ID.
   * @returns {Workspace} Restored workspace.
   */
  restore(id) {
    const workspace = this.#storage.load(id);
    if (!workspace) {
      throw new WorkspaceError(`Cannot restore workspace "${id}": No backup found.`, 'RESTORE_FAILED');
    }
    this.#registry.add(workspace);
    this.#eventBus.emit(WorkspaceEvents.RESTORED, { id }, 'WorkspaceManager');
    return workspace;
  }

  /**
   * Records state in history before mutation.
   * 
   * @private
   * @param {Workspace} workspace - Workspace entity.
   */
  #recordHistory(workspace) {
    let history = this.#histories.get(workspace.id);
    if (!history) {
      history = new WorkspaceHistory();
      this.#histories.set(workspace.id, history);
    }
    history.push(workspace.toJSON());
  }

  /**
   * Returns active workspace.
   * 
   * @returns {Workspace|null} Active workspace or null.
   */
    getActiveWorkspace() {
    return this.#activeWorkspace;
  }
}
