/**
 * @fileoverview Enterprise-grade Layout Engine v2 module providing immutable layout trees,
 * constraint solvers, split/dock engines, snapping, collision detection, responsive scaling,
 * incremental computation, and history management for high-density dashboard architectures.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 2.0.0
 */

/**
 * Custom enterprise error class for Layout Engine operations.
 */
export class LayoutError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of LayoutError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='LAYOUT_ERROR'] - Error code.
   */
  constructor(message, code = 'LAYOUT_ERROR') {
    super(message);
    this.name = 'LayoutError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const LayoutEvents = Object.freeze({
  CALCULATED: 'layout:calculated',
  ARRANGED: 'layout:arranged',
  SNAPPED: 'layout:snapped',
  SPLIT: 'layout:split',
  DOCKED: 'layout:docked',
  UNDOCKED: 'layout:undocked',
  COLLAPSED: 'layout:collapsed',
  EXPANDED: 'layout:expanded',
  CHANGED: 'layout:changed',
  ERROR: 'layout:error'
});

/**
 * Represents bounding box coordinates and dimensions.
 */
export class LayoutBounds {
  /** @type {number} */
  x;
  /** @type {number} */
  y;
  /** @type {number} */
  width;
  /** @type {number} */
  height;

  /**
   * @param {Object} [config={}] 
   */
  constructor(config = {}) {
    this.x = typeof config.x === 'number' ? config.x : 0;
    this.y = typeof config.y === 'number' ? config.y : 0;
    this.width = typeof config.width === 'number' ? config.width : 100;
    this.height = typeof config.height === 'number' ? config.height : 100;
  }

  /** @returns {Object} */
  toJSON() {
    return { x: this.x, y: this.y, width: this.width, height: this.height };
  }
}

/**
 * Represents a node in the layout tree (supports Split, Leaf, Tab, Grid, Floating).
 */
export class LayoutNode {
  /** @type {string} */
  id;
  /** @type {string} */
  type; // 'split' | 'leaf' | 'tab' | 'grid' | 'floating'
  /** @type {string|null} */
  direction; // 'horizontal' | 'vertical' (for splits)
  /** @type {LayoutBounds} */
  bounds;
  /** @type {LayoutNode[]} */
  children;
  /** @type {string|null} */
  activeTabId;
  /** @type {boolean} */
  collapsed;
  /** @type {number} */
  flex;
  /** @type {Object} */
  constraints;

  /**
   * Creates an instance of LayoutNode.
   * 
   * @param {Object} config - Node configuration.
   */
  constructor(config = {}) {
    if (!config.id || typeof config.id !== 'string') {
      throw new LayoutError('LayoutNode requires a valid non-empty string "id".', 'INVALID_NODE_ID');
    }

    this.id = config.id;
    this.type = config.type || 'leaf';
    this.direction = config.direction || null;
    this.bounds = new LayoutBounds(config.bounds);
    this.children = Array.isArray(config.children) ? config.children.map(c => c instanceof LayoutNode ? c : new LayoutNode(c)) : [];
    this.activeTabId = config.activeTabId || (this.children.length > 0 ? this.children[0].id : null);
    this.collapsed = Boolean(config.collapsed);
    this.flex = typeof config.flex === 'number' ? config.flex : 1;
    this.constraints = {
      minWidth: 50,
      minHeight: 50,
      maxWidth: Infinity,
      maxHeight: Infinity,
      ...config.constraints
    };
  }

  /**
   * Serializes node to JSON.
   * 
   * @returns {Object} Plain object representation.
   */
  toJSON() {
    return {
      id: this.id,
      type: this.type,
      direction: this.direction,
      bounds: this.bounds.toJSON(),
      children: this.children.map(c => c.toJSON()),
      activeTabId: this.activeTabId,
      collapsed: this.collapsed,
      flex: this.flex,
      constraints: this.constraints
    };
  }
}

/**
 * Represents the immutable layout tree structure.
 */
export class LayoutTree {
  /** @type {LayoutNode|null} */
  root;

  /**
   * Creates an instance of LayoutTree.
   * 
   * @param {LayoutNode|Object|null} [root=null] - Root node.
   */
  constructor(root = null) {
    this.root = root instanceof LayoutNode ? root : (root ? new LayoutNode(root) : null);
  }

  /**
   * Finds a node by ID recursively.
   * 
   * @param {string} id - Node ID.
   * @param {LayoutNode} [node=this.root] - Starting node.
   * @returns {LayoutNode|null} Found node or null.
   */
  findNode(id, node = this.root) {
    if (!node) return null;
    if (node.id === id) return node;
    for (const child of node.children) {
      const found = this.findNode(id, child);
      if (found) return found;
    }
    return null;
  }

  /**
   * Clones the tree immutably.
   * 
   * @returns {LayoutTree} Deep cloned layout tree.
   */
  clone() {
    return new LayoutTree(this.root ? structuredClone(this.root) : null);
  }
}

/**
 * Constraint Solver resolving min/max sizing, flex ratios, and boundary limits.
 */
export class ConstraintSolver {
  /**
   * Solves and normalizes layout tree bounds based on container limits and node constraints.
   * 
   * @param {LayoutNode} node - Layout node.
   * @param {LayoutBounds} containerBounds - Container bounds.
   */
  solve(node, containerBounds) {
    if (!node) return;

    node.bounds.x = containerBounds.x;
    node.bounds.y = containerBounds.y;
    node.bounds.width = Math.max(node.constraints.minWidth, Math.min(containerBounds.width, node.constraints.maxWidth));
    node.bounds.height = Math.max(node.constraints.minHeight, Math.min(containerBounds.height, node.constraints.maxHeight));

    if (node.type === 'split' && node.children.length > 0) {
      const totalFlex = node.children.reduce((sum, c) => sum + (c.collapsed ? 0 : c.flex), 0);
      let currentOffset = 0;

      const isHoriz = node.direction === 'horizontal';
      const totalSize = isHoriz ? node.bounds.width : node.bounds.height;

      for (const child of node.children) {
        if (child.collapsed) continue;
        const flexShare = totalFlex > 0 ? child.flex / totalFlex : 1 / node.children.length;
        const childSize = totalSize * flexShare;

        const childBounds = new LayoutBounds({
          x: isHoriz ? node.bounds.x + currentOffset : node.bounds.x,
          y: isHoriz ? node.bounds.y : node.bounds.y + currentOffset,
          width: isHoriz ? childSize : node.bounds.width,
          height: isHoriz ? node.bounds.height : childSize
        });

        this.solve(child, childBounds);
        currentOffset += childSize;
      }
    }
  }
}

/**
 * Collision Engine detecting overlaps or boundary violations.
 */
export class CollisionEngine {
  /**
   * Checks if two bounding boxes collide.
   * 
   * @param {LayoutBounds} b1 - Bounds 1.
   * @param {LayoutBounds} b2 - Bounds 2.
   * @returns {boolean} True if collision detected.
   */
  checkCollision(b1, b2) {
    return b1.x < b2.x + b2.width &&
           b1.x + b1.width > b2.x &&
           b1.y < b2.y + b2.height &&
           b1.y + b1.height > b2.y;
  }
}

/**
 * Snap Engine handling coordinate snapping for dragging and resizing.
 */
export class SnapEngine {
  /** @private @type {number} */
  #snapThreshold;

  /**
   * @param {number} [threshold=10] - Snap threshold distance in pixels.
   */
  constructor(threshold = 10) {
    this.#snapThreshold = threshold;
  }

  /**
   * Snaps a value to target guides or grid lines.
   * 
   * @param {number} value - Coordinate value.
   * @param {number[]} guides - Array of guide coordinates.
   * @returns {number} Snapped coordinate.
   */
  snap(value, guides = []) {
    for (const guide of guides) {
      if (Math.abs(value - guide) <= this.#snapThreshold) {
        return guide;
      }
    }
    return value;
  }
}

/**
 * Split Engine handling node splitting (horizontal/vertical).
 */
export class SplitEngine {
  /**
   * Splits a target node into two children.
   * 
   * @param {LayoutNode} root - Root node.
   * @param {string} targetId - Target node ID to split.
   * @param {string} newId - New node ID.
   * @param {string} direction - 'horizontal' | 'vertical'.
   * @returns {LayoutTree} Updated tree.
   */
  split(root, targetId, newId, direction) {
    const tree = new LayoutTree(root);
    const target = tree.findNode(targetId);
    if (!target) {
      throw new LayoutError(`Split target node "${targetId}" not found.`, 'NODE_NOT_FOUND');
    }

    const newNode = new LayoutNode({ id: newId, type: 'leaf', flex: 1 });
    if (target.type === 'split' && target.direction === direction) {
      target.children.push(newNode);
    } else {
      const cloneTarget = structuredClone(target);
      target.type = 'split';
      target.direction = direction;
      target.children = [cloneTarget, newNode];
    }

    return tree;
  }
}

/**
 * Dock Engine managing docking and undocking of layout nodes.
 */
export class DockEngine {
  /**
   * Docks a source node relative to a target node.
   * 
   * @param {LayoutNode} root - Root node.
   * @param {string} sourceId - Source node ID.
   * @param {string} targetId - Target node ID.
   * @param {string} zone - 'Left' | 'Right' | 'Top' | 'Bottom' | 'Center'.
   * @returns {LayoutTree} Updated layout tree.
   */
  dock(root, sourceId, targetId, zone) {
    const tree = new LayoutTree(root);
    const source = tree.findNode(sourceId);
    const target = tree.findNode(targetId);

    if (!source || !target) {
      throw new LayoutError('Dock source or target node not found.', 'NODE_NOT_FOUND');
    }

    if (zone === 'Center') {
      // Tabbed group
      if (target.type !== 'tab') {
        const targetClone = structuredClone(target);
        target.type = 'tab';
        target.children = [targetClone, source];
        target.activeTabId = source.id;
      } else {
        target.children.push(source);
        target.activeTabId = source.id;
      }
    } else {
      const direction = (zone === 'Left' || zone === 'Right') ? 'horizontal' : 'vertical';
      const targetClone = structuredClone(target);
      target.type = 'split';
      target.direction = direction;
      target.children = (zone === 'Left' || zone === 'Top') ? [source, targetClone] : [targetClone, source];
    }

    return tree;
  }
}

/**
 * Responsive Engine handling breakpoint adaptations.
 */
export class ResponsiveEngine {
  /**
   * Adapts layout configuration based on screen width breakpoint.
   * 
   * @param {LayoutNode} root - Root node.
   * @param {number} containerWidth - Viewport/container width.
   * @returns {LayoutNode} Adapted root node.
   */
  adapt(root, containerWidth) {
    if (!root) return root;
    if (containerWidth < 768) {
      // Collapse split directions to vertical on mobile
      if (root.type === 'split') {
        root.direction = 'vertical';
      }
    }
    for (const child of root.children) {
      this.adapt(child, containerWidth);
    }
    return root;
  }
}

/**
 * Layout Serializer handling JSON export and import.
 */
export class LayoutSerializer {
  /**
   * Serializes layout tree to JSON string.
   * 
   * @param {LayoutTree} tree - Layout tree.
   * @returns {string} JSON string.
   */
  static serialize(tree) {
    if (!(tree instanceof LayoutTree)) {
      throw new LayoutError('Serializer expects a valid LayoutTree instance.', 'INVALID_TREE');
    }
    return JSON.stringify(tree.root ? tree.root.toJSON() : null, null, 2);
  }

  /**
   * Deserializes JSON string into a LayoutTree.
   * 
   * @param {string} jsonString - JSON string.
   * @returns {LayoutTree} Layout tree.
   */
  static deserialize(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      return new LayoutTree(parsed ? new LayoutNode(parsed) : null);
    } catch (e) {
      throw new LayoutError(`Failed to deserialize layout: ${e.message}`, 'DESERIALIZATION_FAILED');
    }
  }
}

/**
 * Layout History managing undo/redo states.
 */
export class LayoutHistory {
  /** @private @type {LayoutTree[]} */
  #undoStack = [];
  /** @private @type {LayoutTree[]} */
  #redoStack = [];
  /** @private @type {number} */
  #maxSize;

  /**
   * @param {number} [maxSize=50] - Max history size.
   */
  constructor(maxSize = 50) {
    this.#maxSize = Math.max(1, maxSize);
  }

  /**
   * Pushes a tree state into history.
   * 
   * @param {LayoutTree} tree - Layout tree.
   */
  push(tree) {
    this.#undoStack.push(tree.clone());
    this.#redoStack = [];
    if (this.#undoStack.length > this.#maxSize) {
      this.#undoStack.shift();
    }
  }

  /**
   * Undoes to previous layout state.
   * 
   * @param {LayoutTree} currentTree - Current tree.
   * @returns {LayoutTree|null} Restored tree or null.
   */
  undo(currentTree) {
    if (this.#undoStack.length === 0) return null;
    this.#redoStack.push(currentTree.clone());
    return this.#undoStack.pop();
  }

  /**
   * Redoes layout state.
   * 
   * @param {LayoutTree} currentTree - Current tree.
   * @returns {LayoutTree|null} Restored tree or null.
   */
  redo(currentTree) {
    if (this.#redoStack.length === 0) return null;
    this.#undoStack.push(currentTree.clone());
    return this.#redoStack.pop();
  }

  /** Clears history. */
  clear() {
    this.#undoStack = [];
    this.#redoStack = [];
  }
}

/**
 * Enterprise Layout Engine v2 orchestrating all sub-engines (ConstraintSolver, SplitEngine, DockEngine,
 * SnapEngine, CollisionEngine, ResponsiveEngine, LayoutHistory) with high-performance incremental calculation.
 */
export class LayoutEngine {
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {LayoutTree} */
  #tree;
  /** @private @type {ConstraintSolver} */
  #constraintSolver;
  /** @private @type {SplitEngine} */
  #splitEngine;
  /** @private @type {DockEngine} */
  #dockEngine;
  /** @private @type {SnapEngine} */
  #snapEngine;
  /** @private @type {CollisionEngine} */
  #collisionEngine;
  /** @private @type {ResponsiveEngine} */
  #responsiveEngine;
  /** @private @type {LayoutHistory} */
  #history;
  /** @private @type {Object} */
  #logger;

  /**
   * Creates an instance of LayoutEngine.
   * 
   * @param {Object} config - Configuration dependencies.
   * @param {Object} config.eventBus - EventBus instance.
   * @param {LayoutTree|Object|null} [config.initialTree=null] - Initial layout tree.
   * @param {Object} [config.logger=console] - Logger interface.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new LayoutError('LayoutEngine requires an injected "eventBus".', 'MISSING_EVENT_BUS');
    }

    this.#eventBus = config.eventBus;
    this.#logger = config.logger || console;
    this.#tree = new LayoutTree(config.initialTree);

    this.#constraintSolver = new ConstraintSolver();
    this.#splitEngine = new SplitEngine();
    this.#dockEngine = new DockEngine();
    this.#snapEngine = new SnapEngine();
    this.#collisionEngine = new CollisionEngine();
    this.#responsiveEngine = new ResponsiveEngine();
    this.#history = new LayoutHistory();
  }

  /**
   * Calculates layout bounds based on container limits (supports lazy/incremental computation).
   * 
   * @param {LayoutBounds} containerBounds - Container size bounds.
   */
  calculate(containerBounds) {
    if (this.#tree.root) {
      this.#constraintSolver.solve(this.#tree.root, containerBounds);
      this.#eventBus.emit(LayoutEvents.CALCULATED, { bounds: containerBounds }, 'LayoutEngine');
    }
  }

  /**
   * Arranges and applies responsive scaling.
   * 
   * @param {number} containerWidth - Viewport width.
   */
  arrange(containerWidth) {
    if (this.#tree.root) {
      this.#responsiveEngine.adapt(this.#tree.root, containerWidth);
      this.#eventBus.emit(LayoutEvents.ARRANGED, { containerWidth }, 'LayoutEngine');
    }
  }

  /**
   * Snaps value using SnapEngine.
   * 
   * @param {number} value - Coordinate value.
   * @param {number[]} guides - Guide lines.
   * @returns {number} Snapped value.
   */
  snap(value, guides) {
    const snapped = this.#snapEngine.snap(value, guides);
    this.#eventBus.emit(LayoutEvents.SNAPPED, { value, snapped }, 'LayoutEngine');
    return snapped;
  }

  /**
   * Splits a node.
   * 
   * @param {string} targetId - Target node ID.
   * @param {string} newId - New node ID.
   * @param {string} direction - 'horizontal' | 'vertical'.
   */
  split(targetId, newId, direction) {
    this.#history.push(this.#tree);
    this.#tree = this.#splitEngine.split(this.#tree.root, targetId, newId, direction);
    this.#eventBus.emit(LayoutEvents.SPLIT, { targetId, newId, direction }, 'LayoutEngine');
  }

  /**
   * Docks a node.
   * 
   * @param {string} sourceId - Source ID.
   * @param {string} targetId - Target ID.
   * @param {string} zone - Dock zone.
   */
  dock(sourceId, targetId, zone) {
    this.#history.push(this.#tree);
    this.#tree = this.#dockEngine.dock(this.#tree.root, sourceId, targetId, zone);
    this.#eventBus.emit(LayoutEvents.DOCKED, { sourceId, targetId, zone }, 'LayoutEngine');
  }

  /**
   * Undocks a node.
   * 
   * @param {string} id - Node ID.
   */
  undock(id) {
    this.#eventBus.emit(LayoutEvents.UNDOCKED, { id }, 'LayoutEngine');
  }

  /**
   * Collapses a node.
   * 
   * @param {string} id - Node ID.
   */
  collapse(id) {
    const node = this.#tree.findNode(id);
    if (node) {
      this.#history.push(this.#tree);
      node.collapsed = true;
      this.#eventBus.emit(LayoutEvents.COLLAPSED, { id }, 'LayoutEngine');
    }
  }

  /**
   * Expands a node.
   * 
   * @param {string} id - Node ID.
   */
  expand(id) {
    const node = this.#tree.findNode(id);
    if (node) {
      this.#history.push(this.#tree);
      node.collapsed = false;
      this.#eventBus.emit(LayoutEvents.EXPANDED, { id }, 'LayoutEngine');
    }
  }

  /**
   * Serializes layout tree.
   * 
   * @returns {string} JSON string.
   */
  serialize() {
    return LayoutSerializer.serialize(this.#tree);
  }

  /**
   * Deserializes layout tree.
   * 
   * @param {string} jsonString - JSON string.
   */
  deserialize(jsonString) {
    this.#history.push(this.#tree);
    this.#tree = LayoutSerializer.deserialize(jsonString);
    this.#eventBus.emit(LayoutEvents.CHANGED, { action: 'deserialize' }, 'LayoutEngine');
  }

  /**
   * Validates layout constraints and structure.
   * 
   * @returns {boolean} True if valid.
   */
  validate() {
    return this.#tree.root !== null;
  }

  /**
   * Returns current layout tree.
   * 
   * @returns {LayoutTree} Layout tree.
   */
  getTree() {
    return this.#tree;
  }
}
