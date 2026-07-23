/**
 * @fileoverview Enterprise-grade WebSocket Manager module implementing connection lifecycle management,
 * exponential backoff reconnection, heartbeat ping/pong monitoring, subscription registry, message routing,
 * request/response correlation, offline queueing, binary support, security validation, and EventBus telemetry.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for WebSocket operations.
 */
export class WebSocketError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of WebSocketError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='WEBSOCKET_ERROR'] - Error code.
   */
  constructor(message, code = 'WEBSOCKET_ERROR') {
    super(message);
    this.name = 'WebSocketError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const ConnectionState = Object.freeze({
  DISCONNECTED: 'DISCONNECTED',
  CONNECTING: 'CONNECTING',
  CONNECTED: 'CONNECTED',
  RECONNECTING: 'RECONNECTING',
  AUTHENTICATING: 'AUTHENTICATING',
  ERROR: 'ERROR'
});

/**
 * Registry managing channel subscriptions in O(1) time complexity.
 */
export class SubscriptionRegistry {
  /**
   * Map storing subscription handlers indexed by channel name.
   * @private
   * @type {Map<string, Set<Function>>}
   */
  #subscriptions = new Map();

  /**
   * Subscribes a handler function to a specific channel.
   * 
   * @param {string} channel - Channel name.
   * @param {Function} handler - Callback handler function.
   * @returns {Function} Unsubscription function.
   */
  subscribe(channel, handler) {
    if (!this.#subscriptions.has(channel)) {
      this.#subscriptions.set(channel, new Set());
    }
    this.#subscriptions.get(channel).add(handler);
    return () => this.unsubscribe(channel, handler);
  }

  /**
   * Unsubscribes a handler or clears handlers for a channel.
   * 
   * @param {string} channel - Channel name.
   * @param {Function} [handler] - Optional specific handler to remove.
   * @returns {boolean} True if successfully removed.
   */
  unsubscribe(channel, handler) {
    if (!this.#subscriptions.has(channel)) return false;
    if (!handler) {
      return this.#subscriptions.delete(channel);
    }
    const handlers = this.#subscriptions.get(channel);
    const removed = handlers.delete(handler);
    if (handlers.size === 0) {
      this.#subscriptions.delete(channel);
    }
    return removed;
  }

  /**
   * Retrieves all registered handlers for a channel.
   * 
   * @param {string} channel - Channel name.
   * @returns {Set<Function>} Set of handler functions.
   */
  getHandlers(channel) {
    return this.#subscriptions.get(channel) || new Set();
  }

  /**
   * Clears all subscriptions.
   */
  clear() {
    this.#subscriptions.clear();
  }
}

/**
 * Routes incoming messages to channel subscribers or correlation ID resolvers.
 */
export class MessageRouter {
  /**
   * Subscription registry instance.
   * @private
   * @type {SubscriptionRegistry}
   */
  #registry;

  /**
   * Map tracking pending RPC request promises indexed by correlation ID.
   * @private
   * @type {Map<string, Object>}
   */
  #pendingRequests = new Map();

  /**
   * Creates an instance of MessageRouter.
   * 
   * @param {SubscriptionRegistry} registry - Subscription registry.
   */
  constructor(registry) {
    this.#registry = registry;
  }

  /**
   * Routes an incoming message object.
   * 
   * @param {Object} message - Parsed message object.
   */
  route(message) {
    if (message.correlationId && this.#pendingRequests.has(message.correlationId)) {
      const req = this.#pendingRequests.get(message.correlationId);
      clearTimeout(req.timer);
      this.#pendingRequests.delete(message.correlationId);
      if (message.type === 'error') {
        req.reject(new WebSocketError(message.payload?.message || 'Remote request failed', 'RPC_ERROR'));
      } else {
        req.resolve(message.payload);
      }
      return;
    }

    if (message.channel) {
      const handlers = this.#registry.getHandlers(message.channel);
      for (const handler of handlers) {
        try {
          handler(message);
        } catch (e) {
          console.error(`[MessageRouter] Error in handler for channel "${message.channel}":`, e);
        }
      }
    }
  }

  /**
   * Registers a pending request with a timeout.
   * 
   * @param {string} correlationId - Correlation ID.
   * @param {Function} resolve - Promise resolve function.
   * @param {Function} reject - Promise reject function.
   * @param {number} [timeoutMs=10000] - Timeout duration in ms.
   */
  registerRequest(correlationId, resolve, reject, timeoutMs = 10000) {
    const timer = setTimeout(() => {
      if (this.#pendingRequests.has(correlationId)) {
        this.#pendingRequests.delete(correlationId);
        reject(new WebSocketError(`Request timeout for correlationId "${correlationId}"`, 'REQUEST_TIMEOUT'));
      }
    }, timeoutMs);

    this.#pendingRequests.set(correlationId, { resolve, reject, timer });
  }

  /**
   * Clears all pending requests, rejecting their promises.
   */
  clearPending() {
    for (const req of this.#pendingRequests.values()) {
      clearTimeout(req.timer);
      req.reject(new WebSocketError('Connection closed, pending request cancelled.', 'CONNECTION_CLOSED'));
    }
    this.#pendingRequests.clear();
  }
}

/**
 * Manages raw WebSocket connection, heartbeat ping/pong, and payload size safety checks.
 */
export class WebSocketConnection {
  /**
   * URL provider function or string.
   * @private
   * @type {Function|string}
   */
  #urlProvider;

  /**
   * Token provider function or string.
   * @private
   * @type {Function|string|null}
   */
  #tokenProvider;

  /**
   * Factory function to create WebSocket instances.
   * @private
   * @type {Function}
   */
  #websocketFactory;

  /**
   * Logger interface.
   * @private
   * @type {Object}
   */
  #logger;

  /**
   * Native WebSocket instance.
   * @private
   * @type {WebSocket|null}
   */
  #socket = null;

  /**
   * Ping interval handle.
   * @private
   * @type {number|null}
   */
  #pingIntervalId = null;

  /**
   * Pong timeout handle.
   * @private
   * @type {number|null}
   */
  #pongTimeoutId = null;

  /**
   * Ping interval duration in ms.
   * @private
   * @type {number}
   */
  #pingInterval;

  /**
   * Pong timeout duration in ms.
   * @private
   * @type {number}
   */
  #pongTimeout;

  /**
   * Maximum allowed payload size in bytes.
   * @private
   * @type {number}
   */
  #maxPayloadSize;

  /**
   * Message callback handler.
   * @private
   * @type {Function}
   */
  #onMessageCallback;

  /**
   * Open callback handler.
   * @private
   * @type {Function}
   */
  #onOpenCallback;

  /**
   * Close callback handler.
   * @private
   * @type {Function}
   */
  #onCloseCallback;

  /**
   * Error callback handler.
   * @private
   * @type {Function}
   */
  #onErrorCallback;

  /**
   * Creates an instance of WebSocketConnection.
   * 
   * @param {Object} config - Configuration object.
   */
  constructor(config = {}) {
    this.#urlProvider = config.urlProvider;
    this.#tokenProvider = config.tokenProvider || null;
    this.#websocketFactory = config.websocketFactory || ((url) => new WebSocket(url));
    this.#logger = config.logger || console;
    this.#pingInterval = config.pingInterval || 30000;
    this.#pongTimeout = config.pongTimeout || 10000;
    this.#maxPayloadSize = config.maxPayloadSize || 1024 * 1024 * 5; // 5MB
    this.#onMessageCallback = config.onMessage || (() => {});
    this.#onOpenCallback = config.onOpen || (() => {});
    this.#onCloseCallback = config.onClose || (() => {});
    this.#onErrorCallback = config.onError || (() => {});
  }

  /**
   * Establishes the WebSocket connection.
   * 
   * @param {string|null} [token=null] - Optional auth token.
   * @returns {Promise<WebSocket>} Resolves when connection opens.
   */
  connect(token = null) {
    return new Promise(async (resolve, reject) => {
      try {
        let url = typeof this.#urlProvider === 'function' ? await this.#urlProvider() : this.#urlProvider;
        if (token) {
          const separator = url.includes('?') ? '&' : '?';
          url = `${url}${separator}token=${encodeURIComponent(token)}`;
        }

        this.#socket = this.#websocketFactory(url);
        this.#socket.binaryType = 'arraybuffer';

        this.#socket.onopen = (event) => {
          this.#startHeartbeat();
          this.#onOpenCallback(event);
          resolve(this.#socket);
        };

        this.#socket.onmessage = (event) => {
          if (typeof event.data === 'string') {
            if (event.data.length > this.#maxPayloadSize) {
              this.#logger.warn('[WebSocketConnection] Ignored oversized string payload.');
              return;
            }
            if (event.data === 'pong' || event.data === '{"type":"pong"}') {
              this.#resetPongTimeout();
              return;
            }
            try {
              const parsed = JSON.parse(event.data);
              this.#onMessageCallback(parsed);
            } catch (e) {
              this.#logger.warn('[WebSocketConnection] Ignored malformed JSON packet.');
            }
          } else if (event.data instanceof ArrayBuffer) {
            if (event.data.byteLength > this.#maxPayloadSize) {
              this.#logger.warn('[WebSocketConnection] Ignored oversized binary payload.');
              return;
            }
            this.#onMessageCallback(event.data, true);
          }
        };

        this.#socket.onerror = (event) => {
          this.#onErrorCallback(event);
          reject(new WebSocketError('WebSocket connection error', 'CONNECTION_ERROR'));
        };

        this.#socket.onclose = (event) => {
          this.#stopHeartbeat();
          this.#onCloseCallback(event);
        };
      } catch (error) {
        reject(new WebSocketError(`Failed to connect: ${error.message}`, 'CONNECT_EXCEPTION'));
      }
    });
  }

  /**
   * Closes the WebSocket connection.
   * 
   * @param {number} [code=1000] - Close code.
   * @param {string} [reason='Normal closure'] - Close reason.
   */
  disconnect(code = 1000, reason = 'Normal closure') {
    this.#stopHeartbeat();
    if (this.#socket) {
      this.#socket.close(code, reason);
      this.#socket = null;
    }
  }

  /**
   * Sends data payload over socket.
   * 
   * @param {*} data - Data to send.
   */
  send(data) {
    if (!this.isOpen()) {
      throw new WebSocketError('Cannot send message: WebSocket is not open.', 'SOCKET_NOT_OPEN');
    }
    const payload = typeof data === 'string' ? data : JSON.stringify(data);
    this.#socket.send(payload);
  }

  /**
   * Sends binary buffer over socket.
   * 
   * @param {ArrayBuffer|ArrayBufferView} buffer - Binary buffer.
   */
  sendBinary(buffer) {
    if (!this.isOpen()) {
      throw new WebSocketError('Cannot send binary: WebSocket is not open.', 'SOCKET_NOT_OPEN');
    }
    this.#socket.send(buffer);
  }

  /**
   * Checks if socket is open.
   * 
   * @returns {boolean} True if open.
   */
  isOpen() {
    return this.#socket !== null && this.#socket.readyState === WebSocket.OPEN;
  }

  /**
   * Starts heartbeat ping interval.
   * 
   * @private
   */
  #startHeartbeat() {
    this.#stopHeartbeat();
    this.#pingIntervalId = setInterval(() => {
      if (this.isOpen()) {
        try {
          this.#socket.send('ping');
          this.#pongTimeoutId = setTimeout(() => {
            this.#logger.warn('[WebSocketConnection] Heartbeat pong timeout. Terminating connection.');
            if (this.#socket) this.#socket.close(4000, 'Heartbeat timeout');
          }, this.#pongTimeout);
        } catch (e) {
          this.#logger.error('[WebSocketConnection] Failed to send ping:', e);
        }
      }
    }, this.#pingInterval);
  }

  /**
   * Stops heartbeat timers.
   * 
   * @private
   */
  #stopHeartbeat() {
    if (this.#pingIntervalId) clearInterval(this.#pingIntervalId);
    if (this.#pongTimeoutId) clearTimeout(this.#pongTimeoutId);
    this.#pingIntervalId = null;
    this.#pongTimeoutId = null;
  }

  /**
   * Resets pong timeout when pong is received.
   * 
   * @private
   */
  #resetPongTimeout() {
    if (this.#pongTimeoutId) clearTimeout(this.#pongTimeoutId);
    this.#pongTimeoutId = null;
  }
}

/**
 * Enterprise WebSocket Manager coordinating connection lifecycle, automatic exponential backoff reconnection,
 * authentication, offline queueing, channel subscriptions, request/response correlation, and EventBus telemetry.
 */
export class WebSocketManager {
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
   * Injected StorageManager instance.
   * @private
   * @type {Object|null}
   */
  #storage;

  /**
   * URL provider function or string.
   * @private
   * @type {Function|string}
   */
  #urlProvider;

  /**
   * Token provider function or string.
   * @private
   * @type {Function|string|null}
   */
  #tokenProvider;

  /**
   * WebSocket factory function.
   * @private
   * @type {Function|null}
   */
  #websocketFactory;

  /**
   * Current connection state.
   * @private
   * @type {ConnectionState}
   */
  #connectionState = ConnectionState.DISCONNECTED;

  /**
   * Subscription registry instance.
   * @private
   * @type {SubscriptionRegistry}
   */
  #registry;

  /**
   * Message router instance.
   * @private
   * @type {MessageRouter}
   */
  #router;

  /**
   * Active WebSocketConnection wrapper.
   * @private
   * @type {WebSocketConnection|null}
   */
  #connection = null;

  /**
   * Offline message queue.
   * @private
   * @type {Object[]}
   */
  #offlineQueue = [];

  /**
   * Current reconnect attempts counter.
   * @private
   * @type {number}
   */
  #reconnectAttempts = 0;

  /**
   * Max reconnect attempts limit.
   * @private
   * @type {number}
   */
  #maxReconnectAttempts;

  /**
   * Base reconnect delay in ms.
   * @private
   * @type {number}
   */
  #reconnectDelay;

  /**
   * Maximum reconnect delay cap in ms.
   * @private
   * @type {number}
   */
  #maxReconnectDelay;

  /**
   * Reconnect timer handle.
   * @private
   * @type {number|null}
   */
  #reconnectTimer = null;

  /**
   * Whether disconnection was explicitly requested by user.
   * @private
   * @type {boolean}
   */
  #isExplicitlyClosed = false;

  /**
   * Creates an instance of WebSocketManager.
   * 
   * @param {Object} config - Configuration object.
   * @param {Object} config.eventBus - Injected EventBus instance.
   * @param {Object} [config.logger=console] - Injected Logger interface.
   * @param {Object} [config.storage=null] - Injected StorageManager instance.
   * @param {Function|string} config.urlProvider - URL provider.
   * @param {Function|string} [config.tokenProvider=null] - Token provider.
   * @param {Function} [config.websocketFactory] - WebSocket factory function.
   * @param {number} [config.maxReconnectAttempts=10] - Max reconnect attempts.
   * @param {number} [config.reconnectDelay=1000] - Base reconnect delay.
   * @param {number} [config.maxReconnectDelay=30000] - Max reconnect delay.
   * @throws {WebSocketError} If required dependencies are missing.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new WebSocketError('Initialization failed: Injected "eventBus" is required.', 'MISSING_EVENT_BUS');
    }
    if (!config.urlProvider) {
      throw new WebSocketError('Initialization failed: Injected "urlProvider" is required.', 'MISSING_URL_PROVIDER');
    }

    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;
    this.#storage = config.storage || null;
    this.#urlProvider = config.urlProvider;
    this.#tokenProvider = config.tokenProvider || null;
    this.#websocketFactory = config.websocketFactory || null;

    this.#maxReconnectAttempts = config.maxReconnectAttempts || 10;
    this.#reconnectDelay = config.reconnectDelay || 1000;
    this.#maxReconnectDelay = config.maxReconnectDelay || 30000;

    this.#registry = new SubscriptionRegistry();
    this.#router = new MessageRouter(this.#registry);
  }

  /**
   * Initializes WebSocketManager and emits telemetry event.
   */
  initialize() {
    this.#eventBus.emit('ws:initialized', {}, 'WebSocketManager');
  }

  /**
   * Sets or updates the logger interface.
   * 
   * @param {Object} logger - Logger interface.
   */
  setLogger(logger) {
    if (!logger || typeof logger.error !== 'function') {
      throw new WebSocketError('Invalid logger interface provided.', 'INVALID_LOGGER');
    }
    this.#logger = logger;
  }

  /**
   * Connects to the WebSocket server with automatic authentication and backoff handling.
   * 
   * @returns {Promise<void>} Resolves when connected.
   */
  async connect() {
    if (this.#connectionState === ConnectionState.CONNECTED || this.#connectionState === ConnectionState.CONNECTING) {
      return;
    }

    this.#isExplicitlyClosed = false;
    this.#setState(ConnectionState.CONNECTING);
    this.#eventBus.emit('ws:connecting', {}, 'WebSocketManager');

    let token = null;
    if (this.#tokenProvider) {
      try {
        this.#setState(ConnectionState.AUTHENTICATING);
        token = typeof this.#tokenProvider === 'function' ? await this.#tokenProvider() : this.#tokenProvider;
      } catch (e) {
        this.#logger.error('[WebSocketManager] Authentication token retrieval failed:', e);
        this.#setState(ConnectionState.ERROR);
        this.#eventBus.emit('ws:error', { error: e }, 'WebSocketManager');
        this.#scheduleReconnect();
        return;
      }
    }

    this.#connection = new WebSocketConnection({
      urlProvider: this.#urlProvider,
      tokenProvider: this.#tokenProvider,
      websocketFactory: this.#websocketFactory,
      logger: this.#logger,
      onOpen: () => {
        this.#setState(ConnectionState.CONNECTED);
        this.#reconnectAttempts = 0;
        this.#eventBus.emit('ws:connected', {}, 'WebSocketManager');
        if (token) {
          this.#eventBus.emit('ws:authenticated', {}, 'WebSocketManager');
        }
        this.flushQueue();
      },
      onMessage: (msg, isBinary = false) => {
        if (isBinary) {
          this.#eventBus.emit('ws:message', { data: msg, isBinary: true }, 'WebSocketManager');
          return;
        }
        this.#eventBus.emit('ws:message', { message: msg }, 'WebSocketManager');
        this.#router.route(msg);
      },
      onError: (err) => {
        this.#logger.error('[WebSocketManager] Connection error:', err);
        this.#eventBus.emit('ws:error', { error: err }, 'WebSocketManager');
      },
      onClose: (event) => {
        this.#router.clearPending();
        if (!this.#isExplicitlyClosed) {
          this.#setState(ConnectionState.RECONNECTING);
          this.#eventBus.emit('ws:disconnected', { code: event.code, reason: event.reason }, 'WebSocketManager');
          this.#scheduleReconnect();
        } else {
          this.#setState(ConnectionState.DISCONNECTED);
          this.#eventBus.emit('ws:disconnected', { code: event.code, reason: event.reason }, 'WebSocketManager');
        }
      }
    });

    try {
      await this.#connection.connect(token);
    } catch (error) {
      this.#logger.error('[WebSocketManager] Connection attempt failed:', error);
      this.#setState(ConnectionState.ERROR);
      this.#eventBus.emit('ws:error', { error }, 'WebSocketManager');
      this.#scheduleReconnect();
    }
  }

  /**
   * Explicitly disconnects the WebSocket connection.
   */
  disconnect() {
    this.#isExplicitlyClosed = true;
    if (this.#reconnectTimer) clearTimeout(this.#reconnectTimer);
    if (this.#connection) {
      this.#connection.disconnect();
      this.#connection = null;
    }
    this.#setState(ConnectionState.DISCONNECTED);
  }

  /**
   * Forces reconnection.
   * 
   * @returns {Promise<void>} Resolves when reconnected.
   */
  async reconnect() {
    this.disconnect();
    await this.connect();
  }

  /**
   * Checks whether the WebSocket is currently connected.
   * 
   * @returns {boolean} True if connected.
   */
  isConnected() {
    return this.#connectionState === ConnectionState.CONNECTED && this.#connection !== null && this.#connection.isOpen();
  }

  /**
   * Returns current connection state.
   * 
   * @returns {ConnectionState} Connection state.
   */
  getState() {
    return this.#connectionState;
  }

  /**
   * Sends a structured message or queues it if offline.
   * 
   * @param {Object} data - Message payload or envelope data.
   */
  send(data) {
    const message = {
      id: data.id || crypto.randomUUID(),
      channel: data.channel || 'default',
      action: data.action || 'message',
      payload: data.payload !== undefined ? data.payload : data,
      timestamp: Date.now(),
      correlationId: data.correlationId || null,
      type: data.type || 'data'
    };

    if (this.isConnected()) {
      try {
        this.#connection.send(message);
      } catch (e) {
        this.#logger.warn('[WebSocketManager] Send failed, pushing to offline queue:', e);
        this.#offlineQueue.push(message);
      }
    } else {
      this.#offlineQueue.push(message);
    }
  }

  /**
   * Sends binary data buffer over socket.
   * 
   * @param {ArrayBuffer|ArrayBufferView} buffer - Binary buffer.
   */
  sendBinary(buffer) {
    if (this.isConnected()) {
      this.#connection.sendBinary(buffer);
    } else {
      this.#logger.warn('[WebSocketManager] Cannot send binary while offline.');
    }
  }

  /**
   * Subscribes to a message channel.
   * 
   * @param {string} channel - Channel name.
   * @param {Function} handler - Callback handler.
   * @returns {Function} Unsubscription function.
   */
  subscribe(channel, handler) {
    const unsubscribe = this.#registry.subscribe(channel, handler);
    this.#eventBus.emit('ws:channelSubscribed', { channel }, 'WebSocketManager');
    return () => {
      unsubscribe();
      this.#eventBus.emit('ws:channelUnsubscribed', { channel }, 'WebSocketManager');
    };
  }

  /**
   * Unsubscribes all handlers for a channel.
   * 
   * @param {string} channel - Channel name.
   */
  unsubscribe(channel) {
    this.#registry.unsubscribe(channel);
    this.#eventBus.emit('ws:channelUnsubscribed', { channel }, 'WebSocketManager');
  }

  /**
   * Performs an RPC request and returns a promise resolving with response payload.
   * 
   * @param {string} action - Action command name.
   * @param {*} payload - Request payload.
   * @param {number} [timeoutMs=10000] - Timeout in ms.
   * @returns {Promise<*>} Response payload.
   */
  request(action, payload, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const correlationId = crypto.randomUUID();
      const message = {
        id: crypto.randomUUID(),
        channel: 'rpc',
        action,
        payload,
        timestamp: Date.now(),
        correlationId,
        type: 'request'
      };

      this.#router.registerRequest(correlationId, resolve, reject, timeoutMs);
      try {
        this.send(message);
      } catch (e) {
        reject(e);
      }
    });
  }

  /**
   * Broadcasts a message to a channel.
   * 
   * @param {string} channel - Channel name.
   * @param {*} payload - Broadcast payload.
   */
  broadcast(channel, payload) {
    this.send({
      channel,
      action: 'broadcast',
      payload,
      type: 'broadcast'
    });
  }

  /**
   * Flushes offline queue messages once reconnected.
   */
  flushQueue() {
    if (this.isConnected() && this.#offlineQueue.length > 0) {
      const queue = [...this.#offlineQueue];
      this.#offlineQueue = [];
      for (const msg of queue) {
        try {
          this.#connection.send(msg);
        } catch (e) {
          this.#logger.error('[WebSocketManager] Failed to flush queued message:', e);
          this.#offlineQueue.push(msg);
          break;
        }
      }
    }
  }

  /**
   * Updates authentication token and refreshes connection if active.
   * 
   * @param {Function|string} token - New token or token provider.
   * @returns {Promise<void>}
   */
  async setToken(token) {
    this.#tokenProvider = token;
    if (this.isConnected()) {
      await this.refreshToken();
    }
  }

  /**
   * Refreshes authentication token over active socket.
   * 
   * @returns {Promise<void>}
   */
  async refreshToken() {
    if (this.#tokenProvider) {
      try {
        const token = typeof this.#tokenProvider === 'function' ? await this.#tokenProvider() : this.#tokenProvider;
        this.send({
          channel: 'auth',
          action: 'refreshToken',
          payload: { token },
          type: 'auth'
        });
      } catch (e) {
        this.#logger.error('[WebSocketManager] Token refresh failed:', e);
      }
    }
  }

  /**
   * Destroys WebSocketManager, closing connections and clearing registries.
   */
  destroy() {
    this.disconnect();
    this.#registry.clear();
    this.#router.clearPending();
  }

  /**
   * Sets internal connection state.
   * 
   * @private
   * @param {ConnectionState} state - New state.
   */
  #setState(state) {
    this.#connectionState = state;
  }

  /**
   * Schedules automatic reconnection with exponential backoff.
   * 
   * @private
   */
  #scheduleReconnect() {
    if (this.#isExplicitlyClosed) return;
    if (this.#reconnectAttempts >= this.#maxReconnectAttempts) {
      this.#logger.error('[WebSocketManager] Max reconnection attempts reached.');
      return;
    }

    const delay = Math.min(this.#maxReconnectDelay, this.#reconnectDelay * Math.pow(2, this.#reconnectAttempts));
    this.#reconnectAttempts++;

    this.#eventBus.emit('ws:reconnecting', { attempt: this.#reconnectAttempts, delay }, 'WebSocketManager');
    if (this.#reconnectTimer) clearTimeout(this.#reconnectTimer);

    this.#reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }
}
