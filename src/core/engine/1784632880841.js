/**
 * @fileoverview Enterprise-grade Multi-User Collaboration Engine module implementing Domain-Driven Design (DDD),
 * Strategy/Command patterns, presence tracking, live cursors and selections, transactional operation pipelines,
 * CRDT/Operational Transform-ready structures, permission access control, heartbeat monitoring, offline queueing,
 * and event-driven telemetry.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Collaboration operations.
 */
export class CollaborationError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of CollaborationError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='COLLABORATION_ERROR'] - Error code.
   */
  constructor(message, code = 'COLLABORATION_ERROR') {
    super(message);
    this.name = 'CollaborationError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const CollaborationEvents = Object.freeze({
  USER_JOINED: 'collab:userJoined',
  USER_LEFT: 'collab:userLeft',
  CURSOR_MOVED: 'collab:cursorMoved',
  SELECTION_CHANGED: 'collab:selectionChanged',
  OPERATION_APPLIED: 'collab:operationApplied',
  TRANSACTION_COMMITTED: 'collab:transactionCommitted',
  HEARTBEAT_MISSED: 'collab:heartbeatMissed',
  RECONNECTED: 'collab:reconnected',
  ERROR: 'collab:error'
});

/**
 * Manages active user presence, online states, and metadata across the collaborative workspace.
 */
export class PresenceManager {
  /** @private @type {Map<string, Object>} */
  #users = new Map();

  /**
   * Adds or updates a user's presence state.
   * 
   * @param {Object} user - User profile object (id, name, avatar, role, status).
   * @returns {Object} Stored user record.
   */
  addUser(user) {
    if (!user || !user.id) {
      throw new CollaborationError('User presence requires a valid user object with an "id".', 'INVALID_USER');
    }
    const record = {
      ...user,
      lastSeen: Date.now(),
      status: user.status || 'online'
    };
    this.#users.set(user.id, record);
    return record;
  }

  /**
   * Removes a user from presence tracking.
   * 
   * @param {string} userId - User ID.
   * @returns {boolean} True if removed.
   */
  removeUser(userId) {
    return this.#users.delete(userId);
  }

  /**
   * Updates user activity timestamp or status.
   * 
   * @param {string} userId - User ID.
   * @param {Object} [updates={}] - Status updates.
   */
  updateUser(userId, updates = {}) {
    const user = this.#users.get(userId);
    if (user) {
      Object.assign(user, updates, { lastSeen: Date.now() });
    }
  }

  /**
   * Returns all active users.
   * 
   * @returns {Object[]} Array of user presence objects.
   */
  getUsers() {
    return Array.from(this.#users.values());
  }

  /**
   * Clears presence registry.
   */
  clear() {
    this.#users.clear();
  }
}

/**
 * Manages collaboration sessions, identifiers, and room states.
 */
export class SessionManager {
  /** @private @type {string|null} */
  #sessionId = null;
  /** @private @type {string|null} */
  #userId = null;
  /** @private @type {boolean} */
  #active = false;

  /**
   * Initializes or joins a session.
   * 
   * @param {string} sessionId - Session ID.
   * @param {string} userId - Local user ID.
   */
  joinSession(sessionId, userId) {
    if (!sessionId || !userId) {
      throw new CollaborationError('Session join requires both sessionId and userId.', 'INVALID_SESSION_PARAMS');
    }
    this.#sessionId = sessionId;
    this.#userId = userId;
    this.#active = true;
  }

  /**
   * Leaves current session.
   */
  leaveSession() {
    this.#sessionId = null;
    this.#active = false;
  }

  /** @returns {string|null} */
  getSessionId() { return this.#sessionId; }
  /** @returns {string|null} */
  getUserId() { return this.#userId; }
  /** @returns {boolean} */
  isActive() { return this.#active; }
}

/**
 * Tracks remote and local user cursor positions in real-time.
 */
export class CursorManager {
  /** @private @type {Map<string, {userId: string, x: number, y: number, context: Object, timestamp: number}>} */
  #cursors = new Map();

  /**
   * Updates or registers a user cursor position.
   * 
   * @param {string} userId - User ID.
   * @param {number} x - X coordinate.
   * @param {number} y - Y coordinate.
   * @param {Object} [context={}] - Optional context (e.g., pageId, widgetId).
   */
  updateCursor(userId, x, y, context = {}) {
    this.#cursors.set(userId, {
      userId,
      x,
      y,
      context,
      timestamp: Date.now()
    });
  }

  /**
   * Retrieves cursor position for a user.
   * 
   * @param {string} userId - User ID.
   * @returns {Object|null} Cursor record or null.
   */
  getCursor(userId) {
    return this.#cursors.get(userId) || null;
  }

  /**
   * Returns all active cursors.
   * 
   * @returns {Object[]} Array of cursor records.
   */
  getAllCursors() {
    return Array.from(this.#cursors.values());
  }

  /** Clears all cursors. */
  clear() {
    this.#cursors.clear();
  }
}

/**
 * Tracks selected elements, widgets, or text ranges by users.
 */
export class SelectionManager {
  /** @private @type {Map<string, {userId: string, selection: *, timestamp: number}>} */
  #selections = new Map();

  /**
   * Updates selection state for a user.
   * 
   * @param {string} userId - User ID.
   * @param {*} selection - Selection payload (e.g., node IDs, text ranges).
   */
  updateSelection(userId, selection) {
    this.#selections.set(userId, {
      userId,
      selection,
      timestamp: Date.now()
    });
  }

  /**
   * Retrieves selection state for a user.
   * 
   * @param {string} userId - User ID.
   * @returns {Object|null} Selection record or null.
   */
  getSelection(userId) {
    return this.#selections.get(userId) || null;
  }

  /**
   * Returns all active selections.
   * 
   * @returns {Object[]} Array of selection records.
   */
  getAllSelections() {
    return Array.from(this.#selections.values());
  }

  /** Clears selections. */
  clear() {
    this.#selections.clear();
  }
}

/**
 * Serializes and deserializes collaborative operations.
 */
export class OperationSerializer {
  /**
   * Serializes an operation object into JSON.
   * 
   * @param {Object} operation - Operation object.
   * @returns {string} JSON string.
   */
  static serialize(operation) {
    return JSON.stringify({
      id: operation.id || crypto.randomUUID(),
      userId: operation.userId,
      type: operation.type,
      targetId: operation.targetId,
      payload: operation.payload,
      timestamp: operation.timestamp || Date.now(),
      version: operation.version || 1
    });
  }

  /**
   * Deserializes JSON into an operation object.
   * 
   * @param {string} jsonString - JSON string.
   * @returns {Object} Operation object.
   */
  static deserialize(jsonString) {
    try {
      return JSON.parse(jsonString);
    } catch (e) {
      throw new CollaborationError(`Failed to deserialize operation: ${e.message}`, 'DESERIALIZATION_FAILED');
    }
  }
}

/**
 * Manages queued operations during offline states or network congestion.
 */
export class OperationQueue {
  /** @private @type {Object[]} */
  #queue = [];

  /**
   * Enqueues an operation.
   * 
   * @param {Object} operation - Operation object.
   */
  enqueue(operation) {
    this.#queue.push(operation);
  }

  /**
   * Flushes queue, returning all pending operations.
   * 
   * @returns {Object[]} Array of operations.
   */
  flush() {
    const items = [...this.#queue];
    this.#queue = [];
    return items;
  }

  /**
   * Returns pending operations without clearing.
   * 
   * @returns {Object[]} Pending operations.
   */
  getItems() {
    return [...this.#queue];
  }

  /** Clears queue. */
  clear() {
    this.#queue = [];
  }
}

/**
 * Manages operation logging, application logic, and undo/redo stacks.
 */
export class OperationManager {
  /** @private @type {Object[]} */
  #history = [];
  /** @private @type {Object[]} */
  #redoStack = [];
  /** @private @type {number} */
  #version = 0;

  /**
   * Applies an incoming or local operation.
   * 
   * @param {Object} operation - Operation object.
   * @returns {Object} Applied operation with incremented version.
   */
  apply(operation) {
    this.#version++;
    const recorded = { ...operation, version: this.#version, timestamp: Date.now() };
    this.#history.push(recorded);
    this.#redoStack = []; // Clear redo stack on new action
    return recorded;
  }

  /**
   * Performs undo operation.
   * 
   * @returns {Object|null} Reversed operation or null.
   */
  undo() {
    if (this.#history.length === 0) return null;
    const op = this.#history.pop();
    this.#redoStack.push(op);
    return op;
  }

  /**
   * Performs redo operation.
   * 
   * @returns {Object|null} Redone operation or null.
   */
  redo() {
    if (this.#redoStack.length === 0) return null;
    const op = this.#redoStack.pop();
    this.#history.push(op);
    return op;
  }

  /** @returns {number} Current version counter. */
  getVersion() { return this.#version; }

  /** Clears history. */
  clear() {
    this.#history = [];
    this.#redoStack = [];
    this.#version = 0;
  }
}

/**
 * Manages grouped multi-step operations into atomic transactional boundaries.
 */
export class TransactionManager {
  /** @private @type {boolean} */
  #active = false;
  /** @private @type {string|null} */
  #transactionId = null;
  /** @private @type {Object[]} */
  #batch = [];

  /**
   * Begins a new transaction.
   * 
   * @param {string} [id] - Optional transaction ID.
   */
  begin(id = `tx-${crypto.randomUUID()}`) {
    this.#active = true;
    this.#transactionId = id;
    this.#batch = [];
  }

  /**
   * Adds an operation to the active transaction batch.
   * 
   * @param {Object} operation - Operation object.
   */
  add(operation) {
    if (!this.#active) {
      throw new CollaborationError('Cannot add operation: No transaction active.', 'TRANSACTION_INACTIVE');
    }
    this.#batch.push(operation);
  }

  /**
   * Commits the active transaction, returning batched operations.
   * 
   * @returns {Object[]} Batched operations.
   */
  commit() {
    if (!this.#active) {
      throw new CollaborationError('Cannot commit: No transaction active.', 'TRANSACTION_INACTIVE');
    }
    const operations = [...this.#batch];
    this.#active = false;
    this.#transactionId = null;
    this.#batch = [];
    return operations;
  }

  /**
   * Rolls back active transaction.
   */
  rollback() {
    this.#active = false;
    this.#transactionId = null;
    this.#batch = [];
  }

  /** @returns {boolean} */
  isReceiverActive() { return this.#active; }
}

/**
 * Manages permissions and role-based access control (RBAC) for collaborative sessions.
 */
export class PermissionManager {
  /** @private @type {Map<string, Set<string>>} */
  #permissions = new Map();

  /**
   * Grants permissions to a user.
   * 
   * @param {string} userId - User ID.
   * @param {string[]} permissions - Array of permission keys (e.g., 'write', 'lock', 'admin').
   */
  grant(userId, permissions) {
    if (!this.#permissions.has(userId)) {
      this.#permissions.set(userId, new Set());
    }
    const set = this.#permissions.get(userId);
    for (const p of permissions) {
      set.add(p);
    }
  }

  /**
   * Revokes permissions from a user.
   * 
   * @param {string} userId - User ID.
   * @param {string[]} permissions - Array of permissions to revoke.
   */
  revoke(userId, permissions) {
    const set = this.#permissions.get(userId);
    if (set) {
      for (const p of permissions) {
        set.delete(p);
      }
    }
  }

  /**
   * Checks if a user has a specific permission.
   * 
   * @param {string} userId - User ID.
   * @param {string} permission - Permission key.
   * @returns {boolean} True if permitted.
   */
  hasPermission(userId, permission) {
    const set = this.#permissions.get(userId);
    return set ? set.has(permission) || set.has('admin') : false;
  }

  /** Clears permission mappings. */
  clear() {
    this.#permissions.clear();
  }
}

/**
 * Manages heartbeat ping/pong keep-alive signals to detect dropped connections.
 */
export class HeartbeatManager {
  /** @private @type {Function} */
  #pingCallback;
  /** @private @type {number|null} */
  #intervalId = null;
  /** @private @type {number} */
  #intervalMs;

  /**
   * Creates an instance of HeartbeatManager.
   * 
   * @param {Function} pingCallback - Callback executed on each heartbeat tick.
   * @param {number} [intervalMs=15000] - Interval duration in ms.
   */
  constructor(pingCallback, intervalMs = 15000) {
    this.#pingCallback = pingCallback;
    this.#intervalMs = intervalMs;
  }

  /** Starts heartbeat loop. */
  start() {
    this.stop();
    this.#intervalId = window.setInterval(() => {
      if (typeof this.#pingCallback === 'function') {
        this.#pingCallback();
      }
    }, this.#intervalMs);
  }

  /** Stops heartbeat loop. */
  stop() {
    if (this.#intervalId !== null) {
      clearInterval(this.#intervalId);
      this.#intervalId = null;
    }
  }
}

/**
 * Enterprise Collaboration Engine facade coordinating presence, sessions, cursors,
 * selections, operations, transactions, permissions, heartbeat, and WebSocket/EventBus integration.
 */
export class CollaborationEngine {
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {Object} */
  #websocket;
  /** @private @type {Object} */
  #logger;
  /** @private @type {PresenceManager} */
  presenceManager;
  /** @private @type {SessionManager} */
  sessionManager;
  /** @private @type {CursorManager} */
  cursorManager;
  /** @private @type {SelectionManager} */
  selectionManager;
  /** @private @type {OperationManager} */
  operationManager;
  /** @private @type {OperationQueue} */
  operationQueue;
  /** @private @type {TransactionManager} */
  transactionManager;
  /** @private @type {PermissionManager} */
  permissionManager;
  /** @private @type {HeartbeatManager} */
  heartbeatManager;

  /**
   * Creates an instance of CollaborationEngine.
   * 
   * @param {Object} config - Configuration dependencies.
   * @param {Object} config.eventBus - EventBus instance.
   * @param {Object} [config.websocket] - WebSocketManager instance.
   * @param {Object} [config.logger=console] - Logger interface.
   * @throws {CollaborationError} If EventBus is missing.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new CollaborationError('CollaborationEngine requires an injected "eventBus".', 'MISSING_EVENT_BUS');
    }
    this.#eventBus = config.eventBus;
    this.#websocket = config.websocket || null;
    this.#logger = config.logger || console;

    this.presenceManager = new PresenceManager();
    this.sessionManager = new SessionManager();
    this.cursorManager = new CursorManager();
    this.selectionManager = new SelectionManager();
    this.operationManager = new OperationManager();
    this.operationQueue = new OperationQueue();
    this.transactionManager = new TransactionManager();
    this.permissionManager = new PermissionManager();
    this.heartbeatManager = new HeartbeatManager(() => this.heartbeat());
  }

  /**
   * Joins a collaborative session.
   * 
   * @param {string} sessionId - Session ID.
   * @param {Object} user - User profile object.
   */
  join(sessionId, user) {
    this.sessionManager.joinSession(sessionId, user.id);
    this.presenceManager.addUser(user);
    this.heartbeatManager.start();
    this.#eventBus.emit(CollaborationEvents.USER_JOINED, { sessionId, user }, 'CollaborationEngine');
  }

  /**
   * Leaves current collaborative session.
   */
  leave() {
    const userId = this.sessionManager.getUserId();
    const sessionId = this.sessionManager.getSessionId();
    this.heartbeatManager.stop();
    this.sessionManager.leaveSession();
    if (userId) {
      this.presenceManager.removeUser(userId);
      this.#eventBus.emit(CollaborationEvents.USER_LEFT, { sessionId, userId }, 'CollaborationEngine');
    }
  }

  /**
   * Broadcasts an operation or message over WebSocket or EventBus.
   * 
   * @param {Object} operation - Operation payload.
   */
  broadcast(operation) {
    if (this.transactionManager.isReceiverActive()) {
      this.transactionManager.add(operation);
      return;
    }

    if (this.#websocket && typeof this.#websocket.send === 'function' && this.#websocket.isConnected()) {
      try {
        this.#websocket.send({ channel: 'collaboration', action: 'broadcast', payload: operation });
      } catch (e) {
        this.#logger.warn('[CollaborationEngine] WebSocket broadcast failed, queueing offline:', e);
        this.operationQueue.enqueue(operation);
      }
    } else {
      this.operationQueue.enqueue(operation);
    }
  }

  /**
   * Receives an incoming remote operation.
   * 
   * @param {Object} operation - Operation payload.
   */
  receive(operation) {
    this.apply(operation);
  }

  /**
   * Applies an operation locally.
   * 
   * @param {Object} operation - Operation payload.
   * @returns {Object} Applied operation.
   */
  apply(operation) {
    const applied = this.operationManager.apply(operation);
    this.#eventBus.emit(CollaborationEvents.OPERATION_APPLIED, { operation: applied }, 'CollaborationEngine');
    return applied;
  }

  /**
   * Performs undo.
   * 
   * @returns {Object|null}
   */
  undo() {
    const op = this.operationManager.undo();
    if (op) {
      this.broadcast({ type: 'undo', targetId: op.id });
    }
    return op;
  }

  /**
   * Performs redo.
   * 
   * @returns {Object|null}
   */
  redo() {
    const op = this.operationManager.redo();
    if (op) {
      this.broadcast({ type: 'redo', targetId: op.id });
    }
    return op;
  }

  /**
   * Locks an element or resource.
   * 
   * @param {string} resourceId - Resource ID.
   * @param {string} userId - User ID.
   */
  lock(resourceId, userId) {
    if (!this.permissionManager.hasPermission(userId, 'lock') && !this.permissionManager.hasPermission(userId, 'admin')) {
      throw new CollaborationError(`User "${userId}" lacks permission to lock resource "${resourceId}".`, 'PERMISSION_DENIED');
    }
    this.broadcast({ type: 'lock', targetId: resourceId, userId });
  }

  /**
   * Unlocks an element or resource.
   * 
   * @param {string} resourceId - Resource ID.
   * @param {string} userId - User ID.
   */
  unlock(resourceId, userId) {
    this.broadcast({ type: 'unlock', targetId: resourceId, userId });
  }

  /**
   * Sends a heartbeat ping.
   */
  heartbeat() {
    if (this.#websocket && typeof this.#websocket.send === 'function' && this.#websocket.isConnected()) {
      try {
        this.#websocket.send({ channel: 'collaboration', action: 'heartbeat', payload: { userId: this.sessionManager.getUserId(), timestamp: Date.now() } });
      } catch (e) {
        this.#eventBus.emit(CollaborationEvents.HEARTBEAT_MISSED, { error: e.message }, 'CollaborationEngine');
      }
    }
  }

  /**
   * Reconnects and flushes offline operation queue.
   */
  reconnect() {
    const pending = this.operationQueue.flush();
    for (const op of pending) {
      this.broadcast(op);
    }
    this.#eventBus.emit(CollaborationEvents.RECONNECTED, { count: pending.length }, 'CollaborationEngine');
  }
}
