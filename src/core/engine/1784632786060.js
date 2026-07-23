/**
 * @fileoverview Enterprise-grade Cloud Sync Engine module implementing Domain-Driven Design (DDD),
 * Strategy pattern (conflict resolution, encryption, providers), Observer pattern, incremental delta synchronization,
 * offline-first queuing with retry backoff, immutable snapshots, version history, cryptographic integrity validation,
 * and Web Crypto API encryption (AES-GCM).
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Cloud Sync operations.
 */
export class SyncError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of SyncError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='SYNC_ERROR'] - Error code.
   */
  constructor(message, code = 'SYNC_ERROR') {
    super(message);
    this.name = 'SyncError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const SyncEvents = Object.freeze({
  CONNECTED: 'sync:connected',
  DISCONNECTED: 'sync:disconnected',
  STARTED: 'sync:started',
  COMPLETED: 'sync:completed',
  CONFLICT: 'sync:conflict',
  ERROR: 'sync:error',
  OFFLINE: 'sync:offline',
  QUEUED: 'sync:queued',
  FLUSHED: 'sync:flushed'
});

/**
 * Integrity Validator computing cryptographic hashes (SHA-256) for data verification.
 */
export class IntegrityValidator {
  /**
   * Computes SHA-256 hash checksum for a data payload.
   * 
   * @param {Object|string} data - Data to hash.
   * @returns {Promise<string>} Hexadecimal checksum string.
   */
  async computeChecksum(data) {
    const str = typeof data === 'string' ? data : JSON.stringify(data);
    const encoder = new TextEncoder();
    const buffer = encoder.encode(str);
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Validates data against an expected checksum.
   * 
   * @param {Object|string} data - Data to verify.
   * @param {string} expectedChecksum - Expected checksum.
   * @returns {Promise<boolean>} True if valid.
   */
  async validate(data, expectedChecksum) {
    const current = await this.computeChecksum(data);
    return current === expectedChecksum;
  }
}

/**
 * Encryption Manager providing AES-GCM encryption/decryption using the Web Crypto API.
 */
export class EncryptionManager {
  /** @private @type {CryptoKey|null} */
  #key = null;

  /**
   * Initializes or sets the encryption cryptographic key.
   * 
   * @param {CryptoKey} key - CryptoKey instance.
   */
  setKey(key) {
    this.#key = key;
  }

  /**
   * Generates a secure AES-GCM encryption key.
   * 
   * @returns {Promise<CryptoKey>} Generated CryptoKey.
   */
  async generateKey() {
    this.#key = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
    return this.#key;
  }

  /**
   * Encrypts a data payload using AES-GCM.
   * 
   * @param {Object|string} data - Data payload.
   * @returns {Promise<{ciphertext: string, iv: string}>} Encrypted container with IV.
   */
  async encrypt(data) {
    if (!this.#key) {
      throw new SyncError('Encryption key not set. Generate or set key before encrypting.', 'KEY_NOT_SET');
    }

    const str = typeof data === 'string' ? data : JSON.stringify(data);
    const encoded = new TextEncoder().encode(str);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      this.#key,
      encoded
    );

    return {
      ciphertext: btoa(String.fromCharCode(...new Uint8Array(ciphertext))),
      iv: btoa(String.fromCharCode(...iv))
    };
  }

  /**
   * Decrypts an encrypted payload container.
   * 
   * @param {{ciphertext: string, iv: string}} encryptedData - Encrypted payload.
   * @returns {Promise<Object>} Decrypted data object.
   */
  async decrypt(encryptedData) {
    if (!this.#key) {
      throw new SyncError('Encryption key not set for decryption.', 'KEY_NOT_SET');
    }

    const ciphertext = new Uint8Array(atob(encryptedData.ciphertext).split('').map(c => c.charCodeAt(0)));
    const iv = new Uint8Array(atob(encryptedData.iv).split('').map(c => c.charCodeAt(0)));

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      this.#key,
      ciphertext
    );

    const decoded = new TextDecoder().decode(decrypted);
    try {
      return JSON.parse(decoded);
    } catch {
      return decoded;
    }
  }
}

/**
 * Delta Engine computing incremental diffs between state versions.
 */
export class DeltaEngine {
  /**
   * Computes incremental delta patch between base state and current state.
   * 
   * @param {Object} baseState - Base state object.
   * @param {Object} currentState - Current state object.
   * @returns {Object} Delta patch object.
   */
  diff(baseState, currentState) {
    const delta = { added: {}, updated: {}, deleted: [] };
    const baseKeys = new Set(Object.keys(baseState || {}));
    const currentKeys = new Set(Object.keys(currentState || {}));

    for (const key of currentKeys) {
      if (!baseKeys.has(key)) {
        delta.added[key] = currentState[key];
      } else if (JSON.stringify(baseState[key]) !== JSON.stringify(currentState[key])) {
        delta.updated[key] = currentState[key];
      }
    }

    for (const key of baseKeys) {
      if (!currentKeys.has(key)) {
        delta.deleted.push(key);
      }
    }

    return delta;
  }

  /**
   * Applies delta patch onto a base state.
   * 
   * @param {Object} baseState - Base state object.
   * @param {Object} delta - Delta patch object.
   * @returns {Object} Patched new state.
   */
  apply(baseState, delta) {
    const newState = structuredClone(baseState || {});
    if (delta.added) {
      for (const [k, v] of Object.entries(delta.added)) {
        newState[k] = v;
      }
    }
    if (delta.updated) {
      for (const [k, v] of Object.entries(delta.updated)) {
        newState[k] = v;
      }
    }
    if (delta.deleted) {
      for (const k of delta.deleted) {
        delete newState[k];
      }
    }
    return newState;
  }
}

/**
 * Represents an immutable point-in-time snapshot.
 */
export class SnapshotManager {
  /** @private @type {Map<string, Object>} */
  #snapshots = new Map();

  /**
   * Creates a snapshot of state.
   * 
   * @param {string} id - Snapshot ID or key.
   * @param {Object} state - State object.
   * @returns {Object} Snapshot record.
   */
  snapshot(id, state) {
    const record = {
      id,
      timestamp: Date.now(),
      state: structuredClone(state)
    };
    this.#snapshots.set(id, record);
    return record;
  }

  /**
   * Restores state from a snapshot.
   * 
   * @param {string} id - Snapshot ID.
   * @returns {Object|null} Restored state or null.
   */
  restore(id) {
    const record = this.#snapshots.get(id);
    return record ? structuredClone(record.state) : null;
  }

  /**
   * Lists all snapshots.
   * 
   * @returns {Object[]} Array of snapshot records.
   */
  list() {
    return Array.from(this.#snapshots.values());
  }
}

/**
 * Manages version history and rollback sequences.
 */
export class VersionManager {
  /** @private @type {Object[]} */
  #versions = [];
  /** @private @type {number} */
  #maxHistory;

  /**
   * @param {number} [maxHistory=100] - Max history limit.
   */
  constructor(maxHistory = 100) {
    this.#maxHistory = maxHistory;
  }

  /**
   * Records a version entry.
   * 
   * @param {Object} state - State object.
   * @param {string} [comment=''] - Commit comment.
   */
  commit(state, comment = '') {
    const version = {
      versionId: `v-${crypto.randomUUID()}`,
      timestamp: Date.now(),
      comment,
      state: structuredClone(state)
    };
    this.#versions.push(version);
    if (this.#versions.length > this.#maxHistory) {
      this.#versions.shift();
    }
  }

  /**
   * Rolls back to previous version.
   * 
   * @returns {Object|null} Rolled back state or null.
   */
  rollback() {
    if (this.#versions.length < 2) return null;
    this.#versions.pop(); // Remove current
    const previous = this.#versions[this.#versions.length - 1];
    return previous ? structuredClone(previous.state) : null;
  }

  /**
   * Returns version history log.
   * 
   * @returns {Object[]} Version log.
   */
  getHistory() {
    return [...this.#versions];
  }
}

/**
 * Conflict Resolver implementing strategies (Last-Write-Wins, Server-Wins, Client-Wins).
 */
export class ConflictResolver {
  /**
   * Resolves a conflict between local and remote states.
   * 
   * @param {Object} localState - Local state.
   * @param {Object} remoteState - Remote state.
   * @param {string} [strategy='lww'] - Strategy ('lww' | 'server-wins' | 'client-wins').
   * @returns {Object} Resolved state.
   */
  resolve(localState, remoteState, strategy = 'lww') {
    if (strategy === 'server-wins') {
      return structuredClone(remoteState);
    }
    if (strategy === 'client-wins') {
      return structuredClone(localState);
    }
    // Last-Write-Wins (default based on updatedAt timestamp)
    const localTime = localState.updatedAt || 0;
    const remoteTime = remoteState.updatedAt || 0;
    return localTime >= remoteTime ? structuredClone(localState) : structuredClone(remoteState);
  }
}

/**
 * Offline Sync Queue managing deferred operations when offline.
 */
export class SyncQueue {
  /** @private @type {Object[]} */
  #queue = [];

  /**
   * Enqueues an operation.
   * 
   * @param {Object} operation - Operation payload (action, data).
   */
  enqueue(operation) {
    this.#queue.push({
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      ...operation
    });
  }

  /**
   * Dequeues all queued operations for flushing.
   * 
   * @returns {Object[]} Array of queued operations.
   */
  flush() {
    const items = [...this.#queue];
    this.#queue = [];
    return items;
  }

  /**
   * Returns queue items.
   * 
   * @returns {Object[]} Queue items.
   */
  getItems() {
    return [...this.#queue];
  }

  /**
   * Clears queue.
   */
  clear() {
    this.#queue = [];
  }
}

/**
 * Retry Manager managing exponential backoff retries for failed sync requests.
 */
export class RetryManager {
  /**
   * Executes an asynchronous operation with exponential backoff retry.
   * 
   * @param {Function} fn - Async operation function.
   * @param {number} [maxRetries=3] - Max retry attempts.
   * @param {number} [baseDelay=1000] - Base delay in ms.
   * @returns {Promise<*>} Result of operation.
   */
  async retry(fn, maxRetries = 3, baseDelay = 1000) {
    let attempt = 0;
    while (true) {
      try {
        return await fn();
      } catch (error) {
        attempt++;
        if (attempt > maxRetries) {
          throw error;
        }
        const delay = baseDelay * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
}

/**
 * Abstract Sync Provider strategy for cloud communication.
 */
export class SyncProvider {
  /**
   * Pushes state to remote cloud.
   * 
   * @param {Object} payload - Payload to push.
   * @returns {Promise<Object>} Response.
   */
  async push(payload) {
    throw new Error('Method not implemented');
  }

  /**
   * Pulls state from remote cloud.
   * 
   * @returns {Promise<Object>} Remote state.
   */
  async pull() {
    throw new Error('Method not implemented');
  }
}

/**
 * Sync Manager orchestrating push, pull, merge, and conflict workflows.
 */
export class SyncManager {
  /** @private @type {SyncProvider} */
  #provider;
  /** @private @type {ConflictResolver} */
  #conflictResolver;
  /** @private @type {DeltaEngine} */
  #deltaEngine;
  /** @private @type {EncryptionManager} */
  #encryptionManager;
  /** @private @type {IntegrityValidator} */
  #integrityValidator;
  /** @private @type {SyncQueue} */
  #syncQueue;
  /** @private @type {RetryManager} */
  #retryManager;
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {Object} */
  #logger;

  /**
   * Creates an instance of SyncManager.
   * 
   * @param {Object} config - Configuration dependencies.
   */
  constructor(config = {}) {
    this.#provider = config.provider;
    this.#conflictResolver = config.conflictResolver || new ConflictResolver();
    this.#deltaEngine = config.deltaEngine || new DeltaEngine();
    this.#encryptionManager = config.encryptionManager || new EncryptionManager();
    this.#integrityValidator = config.integrityValidator || new IntegrityValidator();
    this.#syncQueue = config.syncQueue || new SyncQueue();
    this.#retryManager = config.retryManager || new RetryManager();
    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;
  }

  /**
   * Pushes local state to cloud.
   * 
   * @param {Object} localState - Local state.
   * @returns {Promise<Object>} Push result.
   */
  async push(localState) {
    this.#eventBus?.emit(SyncEvents.STARTED, { action: 'push' }, 'SyncManager');
    try {
      const checksum = await this.#integrityValidator.computeChecksum(localState);
      const encrypted = await this.#encryptionManager.encrypt(localState);
      const payload = { encrypted, checksum, timestamp: Date.now() };

      const res = await this.#retryManager.retry(() => this.#provider.push(payload));
      this.#eventBus?.emit(SyncEvents.COMPLETED, { action: 'push' }, 'SyncManager');
      return res;
    } catch (error) {
      this.#logger.error('[SyncManager] Push failed:', error);
      this.#eventBus?.emit(SyncEvents.ERROR, { action: 'push', error: error.message }, 'SyncManager');
      throw error;
    }
  }

  /**
   * Pulls remote state from cloud.
   * 
   * @returns {Promise<Object>} Decrypted remote state.
   */
  async pull() {
    this.#eventBus?.emit(SyncEvents.STARTED, { action: 'pull' }, 'SyncManager');
    try {
      const remotePayload = await this.#retryManager.retry(() => this.#provider.pull());
      if (!remotePayload) return null;

      const isValid = await this.#integrityValidator.validate(remotePayload.encrypted, remotePayload.checksum);
      if (!isValid) {
        throw new SyncError('Integrity validation failed for pulled payload.', 'CHECKSUM_MISMATCH');
      }

      const decrypted = await this.#encryptionManager.decrypt(remotePayload.encrypted);
      this.#eventBus?.emit(SyncEvents.COMPLETED, { action: 'pull' }, 'SyncManager');
      return decrypted;
    } catch (error) {
      this.#logger.error('[SyncManager] Pull failed:', error);
      this.#eventBus?.emit(SyncEvents.ERROR, { action: 'pull', error: error.message }, 'SyncManager');
      throw error;
    }
  }

  /**
   * Merges local and remote states using conflict resolver.
   * 
   * @param {Object} localState - Local state.
   * @param {Object} remoteState - Remote state.
   * @param {string} [strategy='lww'] - Strategy.
   * @returns {Object} Merged state.
   */
  merge(localState, remoteState, strategy = 'lww') {
    const resolved = this.#conflictResolver.resolve(localState, remoteState, strategy);
    this.#eventBus?.emit(SyncEvents.CONFLICT, { strategy }, 'SyncManager');
    return resolved;
  }
}

/**
 * Enterprise Cloud Sync Engine orchestrating SyncManager, offline mode detection,
 * snapshots, versioning, encryption, and telemetry.
 */
export class CloudSyncEngine {
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {SyncManager} */
  #syncManager;
  /** @private @type {SnapshotManager} */
  #snapshotManager;
  /** @private @type {VersionManager} */
  #versionManager;
  /** @private @type {EncryptionManager} */
  #encryptionManager;
  /** @private @type {SyncQueue} */
  #syncQueue;
  /** @private @type {Object} */
  #logger;
  /** @private @type {boolean} */
  #connected = false;

  /**
   * Creates an instance of CloudSyncEngine.
   * 
   * @param {Object} config - Configuration dependencies.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new SyncError('CloudSyncEngine requires an injected "eventBus".', 'MISSING_EVENT_BUS');
    }
    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;
    this.#encryptionManager = new EncryptionManager();
    this.#snapshotManager = new SnapshotManager();
    this.#versionManager = new VersionManager();
    this.#syncQueue = new SyncQueue();

    const provider = config.provider || new SyncProvider();
    this.#syncManager = new SyncManager({
      provider,
      encryptionManager: this.#encryptionManager,
      eventBus: this.#eventBus,
      logger: this.#logger
    });
  }

  /**
   * Connects to the cloud sync backend.
   * 
   * @returns {Promise<void>}
   */
  async connect() {
    this.#connected = true;
    this.#eventBus.emit(SyncEvents.CONNECTED, {}, 'CloudSyncEngine');
  }

  /**
   * Disconnects from cloud sync backend.
   */
  disconnect() {
    this.#connected = false;
    this.#eventBus.emit(SyncEvents.DISCONNECTED, {}, 'CloudSyncEngine');
  }

  /**
   * Performs a full synchronization (push/pull/merge).
   * 
   * @param {Object} localState - Local state.
   * @param {string} [strategy='lww'] - Conflict strategy.
   * @returns {Promise<Object>} Synchronized state.
   */
  async sync(localState, strategy = 'lww') {
    if (!this.#connected) {
      this.#syncQueue.enqueue({ action: 'sync', localState });
      this.#eventBus.emit(SyncEvents.OFFLINE, { action: 'sync' }, 'CloudSyncEngine');
      return localState;
    }

    try {
      const remoteState = await this.#syncManager.pull();
      if (!remoteState) {
        await this.#syncManager.push(localState);
        return localState;
      }

      const merged = this.#syncManager.merge(localState, remoteState, strategy);
      await this.#syncManager.push(merged);
      this.#versionManager.commit(merged, 'Synced with cloud');
      return merged;
    } catch (error) {
      this.#logger.error('[CloudSyncEngine] Sync failed, queueing offline:', error);
      this.#syncQueue.enqueue({ action: 'sync', localState });
      throw error;
    }
  }

  /**
   * Pushes state to cloud.
   * 
   * @param {Object} state - State to push.
   * @returns {Promise<Object>}
   */
  async push(state) {
    return await this.#syncManager.push(state);
  }

  /**
   * Pulls state from cloud.
   * 
   * @returns {Promise<Object>}
   */
  async pull() {
    return await this.#syncManager.pull();
  }

  /**
   * Merges local and remote states.
   * 
   * @param {Object} local - Local state.
   * @param {Object} remote - Remote state.
   * @param {string} [strategy='lww'] - Strategy.
   * @returns {Object}
   */
  merge(local, remote, strategy = 'lww') {
    return this.#syncManager.merge(local, remote, strategy);
  }

  /**
   * Rolls back version history.
   * 
   * @returns {Object|null}
   */
  rollback() {
    return this.#versionManager.rollback();
  }

  /**
   * Creates a snapshot.
   * 
   * @param {string} id - Snapshot ID.
   * @param {Object} state - State.
   * @returns {Object}
   */
  snapshot(id, state) {
    return this.#snapshotManager.snapshot(id, state);
  }

  /**
   * Restores a snapshot.
   * 
   * @param {string} id - Snapshot ID.
   * @returns {Object|null}
   */
  restore(id) {
    return this.#snapshotManager.restore(id);
  }

  /**
   * Encrypts a payload.
   * 
   * @param {Object|string} data - Data.
   * @returns {Promise<Object>}
   */
  async encrypt(data) {
    return await this.#encryptionManager.encrypt(data);
  }

  /**
   * Decrypts an encrypted payload.
   * 
   * @param {Object} encrypted - Encrypted payload.
   * @returns {Promise<Object>}
   */
  async decrypt(encrypted) {
    return await this.#encryptionManager.decrypt(encrypted);
  }
}
