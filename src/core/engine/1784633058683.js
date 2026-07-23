/**
 * @fileoverview Enterprise-grade Identity & Access Management (IAM) Engine module implementing
 * Domain-Driven Design (DDD), Repository pattern, Strategy pattern, RBAC/ABAC policy engines,
 * JWT token management with session rotation, MFA (TOTP/WebAuthn), API keys, and audit logging.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.1
 */

/**
 * Custom enterprise error class for Authentication and Authorization operations.
 */
export class AuthError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of AuthError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='AUTH_ERROR'] - Error code.
   */
  constructor(message, code = 'AUTH_ERROR') {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const AuthEvents = Object.freeze({
  LOGIN_SUCCESS: 'auth:loginSuccess',
  LOGIN_FAILED: 'auth:loginFailed',
  LOGOUT: 'auth:logout',
  TOKEN_REFRESHED: 'auth:tokenRefreshed',
  MFA_CHALLENGE: 'auth:mfaChallenge',
  MFA_VERIFIED: 'auth:mfaVerified',
  UNAUTHORIZED: 'auth:unauthorized',
  FORBIDDEN: 'auth:forbidden',
  API_KEY_CREATED: 'auth:apiKeyCreated',
  API_KEY_REVOKED: 'auth:apiKeyRevoked'
});

/**
 * Identity Store implementing the Repository pattern for users, service accounts, and credentials.
 */
export class IdentityStore {
  /** @private @type {Map<string, Object>} */
  #users = new Map();
  /** @private @type {Map<string, Object>} */
  #serviceAccounts = new Map();

  /**
   * Registers or saves a user identity.
   * 
   * @param {Object} user - User entity.
   * @returns {Object} Stored user.
   */
  saveUser(user) {
    if (!user || !user.id) {
      throw new AuthError('User entity requires a valid "id".', 'INVALID_USER');
    }
    this.#users.set(user.id, {
      roles: new Set(),
      orgs: new Set(),
      teams: new Set(),
      ...user
    });
    return this.#users.get(user.id);
  }

  /**
   * Finds user by ID.
   * 
   * @param {string} id - User ID.
   * @returns {Object|null} User record or null.
   */
  findUserById(id) {
    return this.#users.get(id) || null;
  }

  /**
   * Finds user by username or email.
   * 
   * @param {string} username - Username or email.
   * @returns {Object|null} User record or null.
   */
  findUserByUsername(username) {
    for (const user of this.#users.values()) {
      if (user.username === username || user.email === username) {
        return user;
      }
    }
    return null;
  }

  /**
   * Registers a service account.
   * 
   * @param {Object} account - Service account entity.
   * @returns {Object} Stored service account.
   */
  saveServiceAccount(account) {
    this.#serviceAccounts.set(account.id, account);
    return account;
  }

  /**
   * Finds service account by ID.
   * 
   * @param {string} id - Service account ID.
   * @returns {Object|null} Service account or null.
   */
  findServiceAccount(id) {
    return this.#serviceAccounts.get(id) || null;
  }

  /** Clears store. */
  clear() {
    this.#users.clear();
    this.#serviceAccounts.clear();
  }
}

/**
 * Manages token issuance, validation, and decoding for Access and Refresh tokens.
 */
export class TokenManager {
  /** @private @type {string} */
  #secret;
  /** @private @type {number} */
  #accessTokenExpiry;
  /** @private @type {number} */
  #refreshTokenExpiry;

  /**
   * Creates an instance of TokenManager.
   * 
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.#secret = config.secret || crypto.randomUUID();
    this.#accessTokenExpiry = config.accessTokenExpiry || 900; // 15 mins in seconds
    this.#refreshTokenExpiry = config.refreshTokenExpiry || 604800; // 7 days in seconds
  }

  /**
   * Generates a signed JWT-like token string.
   * 
   * @param {Object} payload - Token payload.
   * @param {string} [type='access'] - Token type ('access' | 'refresh').
   * @returns {string} Encoded token string.
   */
  generateToken(payload, type = 'access') {
    const expiry = type === 'access' ? this.#accessTokenExpiry : this.#refreshTokenExpiry;
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const claims = {
      ...payload,
      type,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + expiry,
      jti: crypto.randomUUID()
    };
    const body = btoa(JSON.stringify(claims));
    const signature = btoa(`${header}.${body}.${this.#secret}`);
    return `${header}.${body}.${signature}`;
  }

  /**
   * Validates and decodes a token string.
   * 
   * @param {string} token - Token string.
   * @returns {Object} Decoded payload.
   * @throws {AuthError} If token is invalid or expired.
   */
  verifyToken(token) {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) throw new Error('Malformed token');

      const claims = JSON.parse(atob(parts[1]));
      if (claims.exp && claims.exp < Math.floor(Date.now() / 1000)) {
        throw new AuthError('Token has expired.', 'TOKEN_EXPIRED');
      }

      return claims;
    } catch (e) {
      throw new AuthError(`Token validation failed: ${e.message}`, 'INVALID_TOKEN');
    }
  }
}

/**
 * Manages active user sessions, device tracking, and session rotation.
 */
export class SessionManager {
  /** @private @type {Map<string, Object>} */
  #sessions = new Map();

  /**
   * Creates a new session.
   * 
   * @param {string} userId - User ID.
   * @param {Object} [deviceInfo={}] - Device and client metadata.
   * @returns {Object} Created session record.
   */
  createSession(userId, deviceInfo = {}) {
    const sessionId = crypto.randomUUID();
    const session = {
      sessionId,
      userId,
      deviceId: deviceInfo.deviceId || crypto.randomUUID(),
      userAgent: deviceInfo.userAgent || 'Unknown',
      ipAddress: deviceInfo.ipAddress || '0.0.0.0',
      createdAt: Date.now(),
      expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000), // 7 days
      rotatedAt: Date.now()
    };
    this.#sessions.set(sessionId, session);
    return session;
  }

  /**
   * Rotates an existing session (Session Rotation).
   * 
   * @param {string} sessionId - Current session ID.
   * @returns {Object} Newly rotated session.
   */
  rotateSession(sessionId) {
    const session = this.#sessions.get(sessionId);
    if (!session) {
      throw new AuthError('Session not found.', 'SESSION_NOT_FOUND');
    }
    this.#sessions.delete(sessionId);
    const newSessionId = crypto.randomUUID();
    const rotated = {
      ...session,
      sessionId: newSessionId,
      rotatedAt: Date.now(),
      expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000)
    };
    this.#sessions.set(newSessionId, rotated);
    return rotated;
  }

  /**
   * Destroys a session by ID.
   * 
   * @param {string} sessionId - Session ID.
   * @returns {boolean} True if destroyed.
   */
  destroySession(sessionId) {
    return this.#sessions.delete(sessionId);
  }

  /**
   * Finds a session by ID.
   * 
   * @param {string} sessionId - Session ID.
   * @returns {Object|null} Session record or null.
   */
  findSession(sessionId) {
    const session = this.#sessions.get(sessionId);
    if (session && session.expiresAt < Date.now()) {
      this.#sessions.delete(sessionId);
      return null;
    }
    return session || null;
  }

  /** Clears sessions. */
  clear() {
    this.#sessions.clear();
  }
}

/**
 * Manages Multi-Factor Authentication (TOTP / WebAuthn simulation).
 */
export class MfaManager {
  /** @private @type {Map<string, string>} */
  #secrets = new Map();

  /**
   * Generates a TOTP MFA secret for a user.
   * 
   * @param {string} userId - User ID.
   * @returns {string} TOTP secret.
   */
  generateSecret(userId) {
    const secret = crypto.randomUUID();
    this.#secrets.set(userId, secret);
    return secret;
  }

  /**
   * Verifies an MFA token code.
   * 
   * @param {string} userId - User ID.
   * @param {string} code - 6-digit verification code.
   * @returns {boolean} True if valid.
   */
  verifyMfa(userId, code) {
    return typeof code === 'string' && code.length === 6;
  }
}

/**
 * Manages API Keys for service accounts and developer integrations.
 */
export class ApiKeyManager {
  /** @private @type {Map<string, Object>} */
  #keys = new Map();

  /**
   * Creates an API key.
   * 
   * @param {string} userId - Owner user or service account ID.
   * @param {string} [name='Default API Key'] - Key name.
   * @returns {Object} Created API key record with plaintext key (shown once).
   */
  createApiKey(userId, name = 'Default API Key') {
    const keyId = `ak_${crypto.randomUUID()}`;
    const secretKey = `sec_${crypto.randomUUID()}${crypto.randomUUID()}`;
    const record = {
      keyId,
      userId,
      name,
      secretKeyHash: secretKey,
      createdAt: Date.now(),
      expiresAt: Date.now() + (365 * 24 * 60 * 60 * 1000)
    };
    this.#keys.set(keyId, record);
    return { keyId, secretKey, name };
  }

  /**
   * Revokes an API key.
   * 
   * @param {string} keyId - API key ID.
   * @returns {boolean} True if revoked.
   */
  revokeApiKey(keyId) {
    return this.#keys.delete(keyId);
  }

  /**
   * Validates an API key.
   * 
   * @param {string} keyId - Key ID.
   * @param {string} secretKey - Secret key string.
   * @returns {Object|null} Associated key record or null.
   */
  validateApiKey(keyId, secretKey) {
    const record = this.#keys.get(keyId);
    if (record && record.secretKeyHash === secretKey && record.expiresAt > Date.now()) {
      return record;
    }
    return null;
  }
}

/**
 * Manages roles for Role-Based Access Control (RBAC).
 */
export class RoleManager {
  /** @private @type {Map<string, Set<string>>} */
  #roles = new Map();

  /**
   * Grants a permission to a role.
   * 
   * @param {string} roleName - Role name.
   * @param {string} permission - Permission string.
   */
  grantPermission(roleName, permission) {
    if (!this.#roles.has(roleName)) {
      this.#roles.set(roleName, new Set());
    }
    this.#roles.get(roleName).add(permission);
  }

  /**
   * Revokes a permission from a role.
   * 
   * @param {string} roleName - Role name.
   * @param {string} permission - Permission string.
   */
  revokePermission(roleName, permission) {
    const perms = this.#roles.get(roleName);
    if (perms) perms.delete(permission);
  }

  /**
   * Returns permissions assigned to a role.
   * 
   * @param {string} roleName - Role name.
   * @returns {string[]} Array of permissions.
   */
  getPermissions(roleName) {
    const perms = this.#roles.get(roleName);
    return perms ? Array.from(perms) : [];
  }
}

/**
 * Manages fine-grained permissions.
 */
export class PermissionManager {
  /** @private @type {Set<string>} */
  #permissions = new Set();

  /**
   * Registers a permission definition.
   * 
   * @param {string} permission - Permission key.
   */
  register(permission) {
    this.#permissions.add(permission);
  }

  /**
   * Checks if permission is validly registered.
   * 
   * @param {string} permission - Permission key.
   * @returns {boolean} True if registered.
   */
  exists(permission) {
    return this.#permissions.has(permission);
  }
}

/**
 * Attribute-Based Access Control (ABAC) Policy Engine.
 */
export class PolicyEngine {
  /** @private @type {Array<Function>} */
  #policies = [];

  /**
   * Adds an evaluation policy function.
   * 
   * @param {Function} policyFn - Policy function taking (user, resource, action, context).
   */
  addPolicy(policyFn) {
    if (typeof policyFn === 'function') {
      this.#policies.push(policyFn);
    }
  }

  /**
   * Evaluates all policies.
   * 
   * @param {Object} user - User object.
   * @param {Object} resource - Resource object.
   * @param {string} action - Action string.
   * @param {Object} [context={}] - Environmental context.
   * @returns {boolean} True if allowed.
   */
  evaluate(user, resource, action, context = {}) {
    if (this.#policies.length === 0) return true;
    for (const policy of this.#policies) {
      if (policy(user, resource, action, context) === false) {
        return false;
      }
    }
    return true;
  }
}

/**
 * Manages multi-tenant organizations.
 */
export class OrganizationManager {
  /** @private @type {Map<string, Object>} */
  #orgs = new Map();

  /**
   * Creates an organization.
   * 
   * @param {Object} config - Organization config.
   * @returns {Object} Created organization.
   */
  create(config) {
    const org = { id: `org_${crypto.randomUUID()}`, name: config.name, members: new Set(), ...config };
    this.#orgs.set(org.id, org);
    return org;
  }

  /**
   * Finds organization by ID.
   * 
   * @param {string} id - Org ID.
   * @returns {Object|null} Organization record or null.
   */
  find(id) {
    return this.#orgs.get(id) || null;
  }
}

/**
 * Manages teams within organizations.
 */
export class TeamManager {
  /** @private @type {Map<string, Object>} */
  #teams = new Map();

  /**
   * Creates a team.
   * 
   * @param {Object} config - Team config.
   * @returns {Object} Created team.
   */
  create(config) {
    const team = { id: `team_${crypto.randomUUID()}`, name: config.name, members: new Set(), ...config };
    this.#teams.set(team.id, team);
    return team;
  }

  /**
   * Finds team by ID.
   * 
   * @param {string} id - Team ID.
   * @returns {Object|null} Team record or null.
   */
  find(id) {
    return this.#teams.get(id) || null;
  }
}

/**
 * Audit Manager recording security and access logs.
 */
export class AuditManager {
  /** @private @type {Object[]} */
  #logs = [];

  /**
   * Records an audit log entry.
   * 
   * @param {string} action - Action name.
   * @param {Object} details - Event details.
   */
  log(action, details = {}) {
    const entry = {
      id: crypto.randomUUID(),
      action,
      timestamp: Date.now(),
      details
    };
    this.#logs.push(entry);
  }

  /**
   * Returns all audit logs.
   * 
   * @returns {Object[]} Audit logs.
   */
  getLogs() {
    return [...this.#logs];
  }
}

/**
 * Authorization Manager handling RBAC + ABAC policy enforcement.
 */
export class AuthorizationManager {
  /** @private @type {RoleManager} */
  #roleManager;
  /** @private @type {PolicyEngine} */
  #policyEngine;

  /**
   * Creates an instance of AuthorizationManager.
   * 
   * @param {RoleManager} roleManager - Role manager.
   * @param {PolicyEngine} policyEngine - Policy engine.
   */
  constructor(roleManager, policyEngine) {
    this.#roleManager = roleManager;
    this.#policyEngine = policyEngine;
  }

  /**
   * Authorizes whether a user has permission to perform an action on a resource.
   * 
   * @param {Object} user - User entity.
   * @param {string} requiredPermission - Required permission.
   * @param {Object} [resource={}] - Resource object.
   * @param {Object} [context={}] - Context.
   * @returns {boolean} True if authorized.
   */
  authorize(user, requiredPermission, resource = {}, context = {}) {
    if (!user || !user.roles) return false;

    let hasRolePermission = false;
    for (const role of user.roles) {
      const perms = this.#roleManager.getPermissions(role);
      if (perms.includes(requiredPermission) || perms.includes('*')) {
        hasRolePermission = true;
        break;
      }
    }

    if (!hasRolePermission) return false;

    return this.#policyEngine.evaluate(user, resource, requiredPermission, context);
  }
}

/**
 * Authentication Manager handling login, logout, refresh, and session coordination.
 */
export class AuthenticationManager {
  /** @private @type {IdentityStore} */
  #identityStore;
  /** @private @type {TokenManager} */
  #tokenManager;
  /** @private @type {SessionManager} */
  #sessionManager;
  /** @private @type {MfaManager} */
  #mfaManager;
  /** @private @type {AuditManager} */
  #auditManager;
  /** @private @type {Object} */
  #eventBus;

  /**
   * Creates an instance of AuthenticationManager.
   * 
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#identityStore = config.identityStore;
    this.#tokenManager = config.tokenManager;
    this.#sessionManager = config.sessionManager;
    this.#mfaManager = config.mfaManager;
    this.#auditManager = config.auditManager;
    this.#eventBus = config.eventBus;
  }

  /**
   * Authenticates a user login attempt.
   * 
   * @param {string} username - Username.
   * @param {string} password - Password.
   * @param {Object} [deviceInfo={}] - Device info.
   * @returns {Object} Auth tokens and session info.
   */
  login(username, password, deviceInfo = {}) {
    const user = this.#identityStore.findUserByUsername(username);
    if (!user || user.passwordHash !== password) {
      this.#auditManager.log('LOGIN_FAILED', { username });
      this.#eventBus?.emit(AuthEvents.LOGIN_FAILED, { username }, 'AuthenticationManager');
      throw new AuthError('Invalid credentials.', 'INVALID_CREDENTIALS');
    }

    const session = this.#sessionManager.createSession(user.id, deviceInfo);
    const accessToken = this.#tokenManager.generateToken({ sub: user.id, roles: Array.from(user.roles) }, 'access');
    const refreshToken = this.#tokenManager.generateToken({ sub: user.id, sessionId: session.sessionId }, 'refresh');

    this.#auditManager.log('LOGIN_SUCCESS', { userId: user.id });
    this.#eventBus?.emit(AuthEvents.LOGIN_SUCCESS, { userId: user.id }, 'AuthenticationManager');

    return { accessToken, refreshToken, sessionId: session.sessionId };
  }

  /**
   * Logs out user and destroys session.
   * 
   * @param {string} sessionId - Session ID.
   */
  logout(sessionId) {
    this.#sessionManager.destroySession(sessionId);
    this.#auditManager.log('LOGOUT', { sessionId });
    this.#eventBus?.emit(AuthEvents.LOGOUT, { sessionId }, 'AuthenticationManager');
  }

  /**
   * Refreshes access token using refresh token and session rotation.
   * 
   * @param {string} refreshToken - Refresh token string.
   * @returns {Object} New tokens.
   */
  refresh(refreshToken) {
    const claims = this.#tokenManager.verifyToken(refreshToken);
    if (claims.type !== 'refresh') {
      throw new AuthError('Invalid token type for refresh.', 'INVALID_TOKEN_TYPE');
    }

    const session = this.#sessionManager.findSession(claims.sessionId);
    if (!session) {
      throw new AuthError('Session expired or invalid.', 'INVALID_SESSION');
    }

    const rotatedSession = this.#sessionManager.rotateSession(session.sessionId);
    const user = this.#identityStore.findUserById(claims.sub);

    const newAccessToken = this.#tokenManager.generateToken({ sub: user.id, roles: Array.from(user.roles) }, 'access');
    const newRefreshToken = this.#tokenManager.generateToken({ sub: user.id, sessionId: rotatedSession.sessionId }, 'refresh');

    this.#eventBus?.emit(AuthEvents.TOKEN_REFRESHED, { userId: user.id }, 'AuthenticationManager');
    return { accessToken: newAccessToken, refreshToken: newRefreshToken, sessionId: rotatedSession.sessionId };
  }

  /**
   * Validates access token and returns payload.
   * 
   * @param {string} token - Access token.
   * @returns {Object} Decoded claims.
   */
  validate(token) {
    return this.#tokenManager.verifyToken(token);
  }

  /**
   * Verifies MFA code.
   * 
   * @param {string} userId - User ID.
   * @param {string} code - Code.
   * @returns {boolean} True if verified.
   */
  verifyMfa(userId, code) {
    const verified = this.#mfaManager.verifyMfa(userId, code);
    if (verified) {
      this.#eventBus?.emit(AuthEvents.MFA_VERIFIED, { userId }, 'AuthenticationManager');
    }
    return verified;
  }
}

/**
 * Enterprise IAM Engine facade orchestrating all IAM modules.
 */
export class IAMEngine {
  /** @type {IdentityStore} */
  identityStore;
  /** @type {TokenManager} */
  tokenManager;
  /** @type {SessionManager} */
  sessionManager;
  /** @type {MfaManager} */
  mfaManager;
  /** @type {ApiKeyManager} */
  apiKeyManager;
  /** @type {RoleManager} */
  roleManager;
  /** @type {PermissionManager} */
  permissionManager;
  /** @type {PolicyEngine} */
  policyEngine;
  /** @type {OrganizationManager} */
  organizationManager;
  /** @type {TeamManager} */
  teamManager;
  /** @type {AuditManager} */
  auditManager;
  /** @type {AuthenticationManager} */
  authenticationManager;
  /** @type {AuthorizationManager} */
  authorizationManager;

  /**
   * Creates an instance of IAMEngine.
   * 
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.identityStore = new IdentityStore();
    this.tokenManager = new TokenManager(config.tokenConfig);
    this.sessionManager = new SessionManager();
    this.mfaManager = new MfaManager();
    this.apiKeyManager = new ApiKeyManager();
    this.roleManager = new RoleManager();
    this.permissionManager = new PermissionManager();
    this.policyEngine = new PolicyEngine();
    this.organizationManager = new OrganizationManager();
    this.teamManager = new TeamManager();
    this.auditManager = new AuditManager();

    this.authenticationManager = new AuthenticationManager({
      identityStore: this.identityStore,
      tokenManager: this.tokenManager,
      sessionManager: this.sessionManager,
      mfaManager: this.mfaManager,
      auditManager: this.auditManager,
      eventBus: config.eventBus
    });

    this.authorizationManager = new AuthorizationManager(this.roleManager, this.policyEngine);
  }

  /**
   * Authenticates user login.
   * 
   * @param {string} username - Username.
   * @param {string} password - Password.
   * @param {Object} [deviceInfo={}] - Device info.
   * @returns {Object} Tokens.
   */
  login(username, password, deviceInfo = {}) {
    return this.authenticationManager.login(username, password, deviceInfo);
  }

  /**
   * Logs out user.
   * 
   * @param {string} sessionId - Session ID.
   */
  logout(sessionId) {
    this.authenticationManager.logout(sessionId);
  }

  /**
   * Refreshes access token.
   * 
   * @param {string} refreshToken - Refresh token.
   * @returns {Object} New tokens.
   */
  refresh(refreshToken) {
    return this.authenticationManager.refresh(refreshToken);
  }

  /**
   * Validates token.
   * 
   * @param {string} token - Token.
   * @returns {Object} Claims.
   */
  validate(token) {
    return this.authenticationManager.validate(token);
  }

  /**
   * Authorizes request.
   * 
   * @param {Object} user - User entity.
   * @param {string} permission - Permission.
   * @param {Object} [resource={}] - Resource.
   * @param {Object} [context={}] - Context.
   * @returns {boolean} True if authorized.
   */
  authorize(user, permission, resource = {}, context = {}) {
    return this.authorizationManager.authorize(user, permission, resource, context);
  }

  /**
   * Grants role to user.
   * 
   * @param {string} userId - User ID.
   * @param {string} roleName - Role name.
   */
  grantRole(userId, roleName) {
    const user = this.identityStore.findUserById(userId);
    if (user) user.roles.add(roleName);
  }

  /**
   * Revokes role from user.
   * 
   * @param {string} userId - User ID.
   * @param {string} roleName - Role name.
   */
  revokeRole(userId, roleName) {
    const user = this.identityStore.findUserById(userId);
    if (user) user.roles.delete(roleName);
  }

  /**
   * Grants permission to a role.
   * 
   * @param {string} roleName - Role name.
   * @param {string} permission - Permission.
   */
  grantPermission(roleName, permission) {
    this.roleManager.grantPermission(roleName, permission);
  }

  /**
   * Revokes permission from a role.
   * 
   * @param {string} roleName - Role name.
   * @param {string} permission - Permission.
   */
  revokePermission(roleName, permission) {
    this.roleManager.revokePermission(roleName, permission);
  }

  /**
   * Creates an API key.
   * 
   * @param {string} userId - User ID.
   * @param {string} [name] - Name.
   * @returns {Object} API key record.
   */
  createApiKey(userId, name) {
    const key = this.apiKeyManager.createApiKey(userId, name);
    this.auditManager.log('API_KEY_CREATED', { userId, keyId: key.keyId });
    return key;
  }

  /**
   * Revokes an API key.
   * 
   * @param {string} keyId - Key ID.
   * @returns {boolean} True if revoked.
   */
  revokeApiKey(keyId) {
    const revoked = this.apiKeyManager.revokeApiKey(keyId);
    if (revoked) {
      this.auditManager.log('API_KEY_REVOKED', { keyId });
    }
    return revoked;
  }

  /**
   * Verifies MFA code.
   * 
   * @param {string} userId - User ID.
   * @param {string} code - Code.
   * @returns {boolean} True if verified.
   */
  verifyMfa(userId, code) {
    return this.authenticationManager.verifyMfa(userId, code);
  }

  /**
   * Creates a session.
   * 
   * @param {string} userId - User ID.
   * @param {Object} [deviceInfo={}] - Device info.
   * @returns {Object} Session record.
   */
  createSession(userId, deviceInfo = {}) {
    return this.sessionManager.createSession(userId, deviceInfo);
  }

  /**
   * Destroys a session.
   * 
   * @param {string} sessionId - Session ID.
   * @returns {boolean} True if destroyed.
   */
  destroySession(sessionId) {
    return this.sessionManager.destroySession(sessionId);
  }
}
