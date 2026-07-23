/**
 * @fileoverview Enterprise-grade Rendering Engine module implementing incremental rendering,
 * virtual windowing, viewport culling, priority frame scheduling via requestAnimationFrame,
 * performance metrics monitoring, and event-driven pipeline architecture.
 * @author Principal Software Architect & Senior Frontend Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Rendering Engine operations.
 */
export class RenderError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * Creates an instance of RenderError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='RENDER_ERROR'] - Error code.
   */
  constructor(message, code = 'RENDER_ERROR') {
    super(message);
    this.name = 'RenderError';
    this.code = code;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const RenderEvents = Object.freeze({
  SCHEDULED: 'render:scheduled',
  FLUSHED: 'render:flushed',
  FRAME: 'render:frame',
  RENDERED: 'render:rendered',
  ERROR: 'render:error'
});

/**
 * Represents an individual renderable node unit in the rendering pipeline.
 */
export class RenderNode {
  /** @type {string} */
  id;
  /** @type {number} */
  priority;
  /** @type {boolean} */
  dirty;
  /** @type {Function} */
  renderFn;
  /** @type {HTMLElement|Object|null} */
  element;
  /** @type {boolean} */
  visible;

  /**
   * Creates an instance of RenderNode.
   * 
   * @param {Object} config - Node configuration.
   * @param {string} config.id - Unique node ID.
   * @param {Function} config.renderFn - Render callback function.
   * @param {number} [config.priority=0] - Priority level.
   * @param {HTMLElement|Object|null} [config.element=null] - Target DOM element.
   * @throws {RenderError} If required configuration is missing.
   */
  constructor(config = {}) {
    if (!config.id || typeof config.id !== 'string') {
      throw new RenderError('RenderNode requires a valid non-empty string "id".', 'INVALID_ID');
    }
    if (typeof config.renderFn !== 'function') {
      throw new RenderError('RenderNode requires a valid "renderFn" function.', 'INVALID_RENDER_FN');
    }
    this.id = config.id;
    this.priority = typeof config.priority === 'number' ? config.priority : 0;
    this.dirty = true;
    this.renderFn = config.renderFn;
    this.element = config.element || null;
    this.visible = true;
  }

  /**
   * Marks the node as dirty to trigger re-rendering.
   */
  markDirty() {
    this.dirty = true;
  }

  /**
   * Executes the render function if dirty and visible.
   */
  render() {
    if (this.dirty && this.visible) {
      this.renderFn(this);
      this.dirty = false;
    }
  }
}

/**
 * Priority queue managing render tasks and nodes.
 */
export class RenderQueue {
  /** @private @type {Map<string, RenderNode>} */
  #queue = new Map();

  /**
   * Adds or updates a node in the queue.
   * 
   * @param {RenderNode} node - Render node instance.
   */
  enqueue(node) {
    this.#queue.set(node.id, node);
  }

  /**
   * Removes a node from the queue by ID.
   * 
   * @param {string} id - Node ID.
   */
  dequeue(id) {
    this.#queue.delete(id);
  }

  /**
   * Drains the queue, returning nodes sorted by priority descending.
   * 
   * @returns {RenderNode[]} Sorted array of render nodes.
   */
  drain() {
    const nodes = Array.from(this.#queue.values());
    this.#queue.clear();
    return nodes.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Checks if the queue is empty.
   * 
   * @returns {boolean} True if empty.
   */
  isEmpty() {
    return this.#queue.size === 0;
  }

  /**
   * Clears the queue.
   */
  clear() {
    this.#queue.clear();
  }
}

/**
 * Schedules render flushes using requestAnimationFrame.
 */
export class RenderScheduler {
  /** @private @type {RenderQueue} */
  #queue;
  /** @private @type {number|null} */
  #rafId = null;
  /** @private @type {boolean} */
  #scheduled = false;
  /** @private @type {Function} */
  #flushCallback;

  /**
   * Creates an instance of RenderScheduler.
   * 
   * @param {RenderQueue} queue - Render queue.
   * @param {Function} flushCallback - Flush callback function.
   */
  constructor(queue, flushCallback) {
    this.#queue = queue;
    this.#flushCallback = flushCallback;
  }

  /**
   * Schedules a render flush on the next animation frame.
   */
  schedule() {
    if (this.#scheduled) return;
    this.#scheduled = true;
    this.#rafId = window.requestAnimationFrame(() => {
      this.#scheduled = false;
      this.#flushCallback();
    });
  }

  /**
   * Cancels any pending scheduled render.
   */
  cancel() {
    if (this.#rafId !== null) {
      window.cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
      this.#scheduled = false;
    }
  }
}

/**
 * Manages viewport dimensions and scroll positions.
 */
export class ViewportManager {
  /**
   * Viewport bounds coordinates and scroll offsets.
   * @type {{width: number, height: number, scrollTop: number, scrollLeft: number}}
   */
  bounds;

  /**
   * Creates an instance of ViewportManager.
   * 
   * @param {Object} [initial={}] - Initial viewport dimensions.
   */
  constructor(initial = {}) {
    this.bounds = {
      width: initial.width || (typeof window !== 'undefined' ? window.innerWidth : 1920),
      height: initial.height || (typeof window !== 'undefined' ? window.innerHeight : 1080),
      scrollTop: initial.scrollTop || (typeof window !== 'undefined' ? window.scrollY : 0),
      scrollLeft: initial.scrollLeft || (typeof window !== 'undefined' ? window.scrollX : 0)
    };
  }

  /**
   * Updates viewport bounds from current window state.
   */
  update() {
    if (typeof window === 'undefined') return;
    this.bounds.width = window.innerWidth;
    this.bounds.height = window.innerHeight;
    this.bounds.scrollTop = window.scrollY;
    this.bounds.scrollLeft = window.scrollX;
  }
}

/**
 * Manages viewport culling and visibility calculations.
 */
export class VisibilityManager {
  /**
   * Checks if node bounds intersect with viewport bounds (Viewport Culling).
   * 
   * @param {{x: number, y: number, width: number, height: number}} nodeBounds - Node bounding box.
   * @param {{width: number, height: number, scrollTop: number, scrollLeft: number}} viewportBounds - Viewport bounds.
   * @returns {boolean} True if visible within viewport.
   */
  isVisible(nodeBounds, viewportBounds) {
    return nodeBounds.x + nodeBounds.width >= viewportBounds.scrollLeft &&
           nodeBounds.x <= viewportBounds.scrollLeft + viewportBounds.width &&
           nodeBounds.y + nodeBounds.height >= viewportBounds.scrollTop &&
           nodeBounds.y <= viewportBounds.scrollTop + viewportBounds.height;
  }
}

/**
 * Virtual Renderer handling windowing and rendering only visible nodes.
 */
export class VirtualRenderer {
  /** @private @type {ViewportManager} */
  #viewportManager;
  /** @private @type {VisibilityManager} */
  #visibilityManager;

  /**
   * Creates an instance of VirtualRenderer.
   * 
   * @param {ViewportManager} viewportManager - Viewport manager.
   * @param {VisibilityManager} visibilityManager - Visibility manager.
   */
  constructor(viewportManager, visibilityManager) {
    this.#viewportManager = viewportManager;
    this.#visibilityManager = visibilityManager;
  }

  /**
   * Filters nodes to return only those visible in the viewport.
   * 
   * @param {Array<{node: RenderNode, bounds: {x: number, y: number, width: number, height: number}}>} items - Array of nodes with bounds.
   * @returns {RenderNode[]} Array of visible render nodes.
   */
  getVisibleNodes(items) {
    this.#viewportManager.update();
    const visible = [];
    for (const item of items) {
      const isVis = this.#visibilityManager.isVisible(item.bounds, this.#viewportManager.bounds);
      item.node.visible = isVis;
      if (isVis) {
        visible.push(item.node);
      }
    }
    return visible;
  }
}

/**
 * Manages the high-performance animation frame loop.
 */
export class FrameLoop {
  /** @private @type {Function|null} */
  #callback;
  /** @private @type {number|null} */
  #rafId = null;
  /** @private @type {boolean} */
  #running = false;

  /**
   * Creates an instance of FrameLoop.
   * 
   * @param {Function} callback - Tick callback function.
   */
  constructor(callback) {
    this.#callback = callback;
  }

  /**
   * Starts the frame loop.
   */
  start() {
    if (this.#running) return;
    this.#running = true;
    const loop = () => {
      if (!this.#running) return;
      if (this.#callback) this.#callback();
      this.#rafId = window.requestAnimationFrame(loop);
    };
    this.#rafId = window.requestAnimationFrame(loop);
  }

  /**
   * Stops the frame loop.
   */
  stop() {
    this.#running = false;
    if (this.#rafId !== null) {
      window.cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
    }
  }

  /**
   * Checks if frame loop is running.
   * 
   * @returns {boolean} True if running.
   */
  isRunning() {
    return this.#running;
  }
}

/**
 * Monitors rendering performance metrics (FPS, frame drop rates).
 */
export class PerformanceMonitor {
  /** @private @type {number} */
  #lastTime = performance.now();
  /** @private @type {number[]} */
  #frameTimes = [];
  /** @private @type {number} */
  #maxSamples = 60;

  /**
   * Measures frame timing delta.
   */
  measure() {
    const now = performance.now();
    const delta = now - this.#lastTime;
    this.#lastTime = now;
    this.#frameTimes.push(delta);
    if (this.#frameTimes.length > this.#maxSamples) {
      this.#frameTimes.shift();
    }
  }

  /**
   * Calculates current Frames Per Second (FPS).
   * 
   * @returns {number} Estimated FPS.
   */
  getFPS() {
    if (this.#frameTimes.length === 0) return 60;
    const avg = this.#frameTimes.reduce((a, b) => a + b, 0) / this.#frameTimes.length;
    return Math.round(1000 / Math.max(1, avg));
  }

  /**
   * Resets performance metrics samples.
   */
  reset() {
    this.#frameTimes = [];
    this.#lastTime = performance.now();
  }
}

/**
 * Enterprise Rendering Engine orchestrating incremental rendering, virtual windowing,
 * viewport culling, scheduler queues, performance monitoring, and EventBus telemetry.
 */
export class RenderingEngine {
  /** @private @type {Object} */
  #eventBus;
  /** @private @type {RenderQueue} */
  #queue;
  /** @private @type {RenderScheduler} */
  #scheduler;
  /** @private @type {ViewportManager} */
  #viewportManager;
  /** @private @type {VisibilityManager} */
  #visibilityManager;
  /** @private @type {VirtualRenderer} */
  #virtualRenderer;
  /** @private @type {PerformanceMonitor} */
  #performanceMonitor;
  /** @private @type {FrameLoop} */
  #frameLoop;
  /** @private @type {Map<string, RenderNode>} */
  #nodes = new Map();
  /** @private @type {Map<string, {x: number, y: number, width: number, height: number}>} */
  #nodeBounds = new Map();
  /** @private @type {boolean} */
  #paused = false;

  /**
   * Creates an instance of RenderingEngine.
   * 
   * @param {Object} config - Configuration object.
   * @param {Object} config.eventBus - Injected EventBus instance.
   * @throws {RenderError} If required EventBus is missing.
   */
  constructor(config = {}) {
    if (!config.eventBus) {
      throw new RenderError('RenderingEngine requires an injected "eventBus".', 'MISSING_EVENT_BUS');
    }
    this.#eventBus = config.eventBus;
    this.#queue = new RenderQueue();
    this.#scheduler = new RenderScheduler(this.#queue, () => this.flush());
    this.#viewportManager = new ViewportManager();
    this.#visibilityManager = new VisibilityManager();
    this.#virtualRenderer = new VirtualRenderer(this.#viewportManager, this.#visibilityManager);
    this.#performanceMonitor = new PerformanceMonitor();
    this.#frameLoop = new FrameLoop(() => {
      if (!this.#paused) {
        this.#performanceMonitor.measure();
      }
    });
    this.#frameLoop.start();
  }

  /**
   * Registers or updates a render node with spatial bounding box.
   * 
   * @param {RenderNode} node - Render node instance.
   * @param {{x: number, y: number, width: number, height: number}} [bounds] - Spatial bounding box.
   */
  registerNode(node, bounds = { x: 0, y: 0, width: 100, height: 100 }) {
    this.#nodes.set(node.id, node);
    this.#nodeBounds.set(node.id, bounds);
    this.#queue.enqueue(node);
    this.schedule();
  }

  /**
   * Unregisters a render node by ID.
   * 
   * @param {string} id - Node ID.
   */
  unregisterNode(id) {
    this.#nodes.delete(id);
    this.#nodeBounds.delete(id);
    this.#queue.dequeue(id);
  }

  /**
   * Performs virtual culling and schedules render pass for visible nodes.
   */
  render() {
    const items = Array.from(this.#nodes.values()).map(node => ({
      node,
      bounds: this.#nodeBounds.get(node.id) || { x: 0, y: 0, width: 100, height: 100 }
    }));

    const visibleNodes = this.#virtualRenderer.getVisibleNodes(items);
    for (const node of visibleNodes) {
      this.#queue.enqueue(node);
    }
    this.schedule();
    this.#eventBus.emit(RenderEvents.RENDERED, { count: visibleNodes.length }, 'RenderingEngine');
  }

  /**
   * Updates rendering state across all registered nodes and viewport.
   */
  update() {
    this.render();
  }

  /**
   * Schedules a render flush.
   */
  schedule() {
    if (this.#paused) return;
    this.#scheduler.schedule();
    this.#eventBus.emit(RenderEvents.SCHEDULED, {}, 'RenderingEngine');
  }

  /**
   * Flushes the render queue, executing render functions for active nodes.
   */
  flush() {
    if (this.#paused) return;
    const nodes = this.#queue.drain();
    for (const node of nodes) {
      try {
        node.render();
      } catch (error) {
        this.#eventBus.emit(RenderEvents.ERROR, { nodeId: node.id, error: error.message }, 'RenderingEngine');
      }
    }
    this.#eventBus.emit(RenderEvents.FLUSHED, { count: nodes.length }, 'RenderingEngine');
  }

  /**
   * Measures and returns current performance metrics.
   * 
   * @returns {Object} Performance metrics (FPS).
   */
  measure() {
    return {
      fps: this.#performanceMonitor.getFPS()
    };
  }

  /**
   * Pauses rendering execution.
   */
  pause() {
    this.#paused = true;
    this.#scheduler.cancel();
  }

  /**
   * Resumes rendering execution.
   */
  resume() {
    this.#paused = false;
    this.render();
  }

  /**
   * Destroys rendering engine, stopping loops and clearing nodes.
   */
  destroy() {
    this.#frameLoop.stop();
    this.#scheduler.cancel();
    this.#queue.clear();
    this.#nodes.clear();
    this.#nodeBounds.clear();
  }
}
