/**
 * AIPUSULA DESIGN SYSTEM — ExportService v5.2 (Final Production Candidate)
 * 
 * Improvements:
 * - Pure Logic: UI-coupling removed (No Action Factories).
 * - Backward Compatibility: Standard `export` API maintained.
 * - Robust Pipeline: Independent AbortController per retry attempt.
 * - Strict Validation: Comprehensive parameter sanitization and constraint checking.
 * - Lifecycle: Cleanup optimized for performance (dispose moved to destroy).
 */

// --- Error Hierarchy ---
export class ExportError extends Error { constructor(m, c) { super(m); this.name = 'ExportError'; this.code = c; } }
export class ValidationError extends ExportError { constructor(m) { super(m, 'VALIDATION_ERROR'); } }
export class CollectionError extends ExportError { constructor(m) { super(m, 'COLLECTION_ERROR'); } }
export class IntegrityError extends ExportError { constructor(m) { super(m, 'INTEGRITY_ERROR'); } }
export class OutputError extends ExportError { constructor(m) { super(m, 'OUTPUT_ERROR'); } }
export class StrategyError extends ExportError { constructor(m) { super(m, 'STRATEGY_ERROR'); } }
export class ServiceDestroyedError extends ExportError { constructor() { super('Service instance destroyed', 'DESTROYED'); } }
export class PipelineError extends ExportError { constructor(m) { super(m, 'PIPELINE_ERROR'); } }

const MAX_FILENAME_LENGTH = 255;
const MAX_RETRY_LIMIT = 5;
const WINDOWS_RESERVED_NAMES = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?$/i;

export class ExportService {
  #logger;
  #eventBus;
  #layoutService;
  #downloadService;
  #clipboardService;
  #strategies = new Map();
  #abortController = null;
  #isDestroyed = false;
  #isLocked = false;

  /**
   * @param {Object} deps - Dependency Injection Container (Logger, EventBus, LayoutService, DownloadService, ClipboardService)
   */
  constructor(deps) {
    this.#validateDependencies(deps);
    this.#logger = deps.logger;
    this.#eventBus = deps.eventBus;
    this.#layoutService = deps.layoutService;
    this.#downloadService = deps.downloadService;
    this.#clipboardService = deps.clipboardService;
  }

  #validateDependencies(deps) {
    const required = ['logger', 'eventBus', 'layoutService', 'downloadService', 'clipboardService'];
    for (const key of required) {
      if (!deps || !deps[key]) {
        throw new Error(`ExportService: Missing dependency [${key}]`);
      }
    }
  }

  // --- Public API (Backward Compatible) ---
  
  async export(options = {}) {
    return this.#runPipeline({ ...options, download: true, selectedOnly: false, type: 'export' });
  }

  async exportSelection(options = {}) {
    return this.#runPipeline({ ...options, download: true, selectedOnly: true, type: 'export' });
  }

  async copy(options = {}) {
    return this.#runPipeline({ ...options, format: 'json', download: false, copyToClipboard: true, type: 'copy' });
  }

  // --- Pipeline Execution ---

  async #runPipeline(options) {
    if (this.#isDestroyed) throw new ServiceDestroyedError();
    if (this.#isLocked) throw new PipelineError('Export currently in progress');

    const exportId = crypto.randomUUID?.() || Date.now().toString(36);
    const startedAt = Date.now();
    this.#isLocked = true;

    const config = this.#validateOptions(options);
    let blob = null;
    let widgets = [];

    try {
      // Retry Loop
      for (let attempt = 0; attempt <= config.retry; attempt++) {
        // Create fresh controller per attempt for isolated abort signals
        this.cancel(); 
        this.#abortController = new AbortController();

        try {
          this.#emitProgress(exportId, 0, 'Starting Pipeline');
          
          // 1. Collection
          try {
            widgets = await this.#layoutService.getWidgets(config.selectedOnly);
          } catch (e) {
            throw new CollectionError(e.message);
          }
          this.#checkAbort();

          // 2. Strategy Rendering
          const strategy = this.#strategies.get(config.format);
          if (!strategy) throw new StrategyError(`No strategy found for ${config.format}`);
          
          blob = await strategy.execute(widgets, config, this.#abortController.signal, (p) => this.#emitProgress(exportId, p, 'Rendering'));
          this.#checkAbort();

          // 3. Integrity Check
          if (blob.type !== strategy.mimeType) {
            throw new IntegrityError(`MIME mismatch. Expected ${strategy.mimeType}, got ${blob.type}`);
          }

          // 4. Output
          try {
            if (config.copyToClipboard) {
              await this.#clipboardService.write(blob);
            } else if (config.download) {
              await this.#downloadService.download(blob, config.filename);
            }
          } catch (e) {
            throw new OutputError(e.message);
          }
          
          this.#emitProgress(exportId, 100, 'Completed');
          break; // Success
        } catch (error) {
          if (error.name === 'AbortError') throw error;
          if (attempt === config.retry) throw error;
          this.#logger.warn(`Export retry ${attempt + 1}/${config.retry}`, { exportId, error });
        }
      }

      const duration = Date.now() - startedAt;
      this.#emitCompleted(exportId, config, blob, widgets.length, duration, startedAt);
      return blob;

    } catch (error) {
      if (error.name === 'AbortError') {
        this.#eventBus.emit('export:cancelled', { exportId });
      } else {
        this.#handleError(exportId, error);
      }
      throw error;
    } finally {
      this.#isLocked = false;
      this.cancel(); // Final cleanup of controller
    }
  }

  // --- Configuration ---

  #validateOptions(options) {
    const defaults = { 
      format: 'png', 
      filename: `export-${Date.now()}`, 
      scale: 1, 
      quality: 1.0, 
      padding: 0, 
      selectedOnly: false, 
      download: true, 
      retry: 1 
    };
    
    const config = { ...defaults, ...options };
    
    // Type and Constraint Validations
    if (typeof config.scale !== 'number' || config.scale <= 0) throw new ValidationError('Invalid scale');
    if (typeof config.quality !== 'number' || config.quality < 0 || config.quality > 1) throw new ValidationError('Invalid quality');
    if (typeof config.padding !== 'number' || config.padding < 0) throw new ValidationError('Invalid padding');
    if (typeof config.retry !== 'number' || config.retry < 0 || config.retry > MAX_RETRY_LIMIT) throw new ValidationError('Invalid retry range');
    if (typeof config.format !== 'string') throw new ValidationError('Format must be a string');
    if (typeof config.download !== 'boolean') throw new ValidationError('Download option must be boolean');
    if (typeof config.selectedOnly !== 'boolean') throw new ValidationError('selectedOnly must be boolean');
    
    // Filename Sanitization
    if (typeof config.filename !== 'string' || config.filename.length === 0 || config.filename.length > MAX_FILENAME_LENGTH) {
      throw new ValidationError('Invalid filename length');
    }
    
    let sanitized = config.filename.replace(/[/\\?%*:|"<>]/g, '-');
    if (WINDOWS_RESERVED_NAMES.test(sanitized)) sanitized = `_${sanitized}`;
    config.filename = sanitized;

    return Object.freeze(config);
  }

  // --- Lifecycle & Utils ---

  registerStrategy(format, strategy) {
    if (typeof strategy?.execute !== 'function') throw new StrategyError(`Strategy for [${format}] must implement execute()`);
    if (typeof strategy.mimeType !== 'string') throw new StrategyError(`Strategy for [${format}] must define mimeType`);
    this.#strategies.set(format.toLowerCase(), strategy);
  }

  #checkAbort() {
    if (this.#abortController?.signal.aborted) throw new DOMException('Export aborted', 'AbortError');
  }

  #emitProgress(exportId, percentage, step) {
    this.#eventBus.emit('export:progress', { exportId, percentage, step });
  }

  #emitCompleted(exportId, config, blob, widgetCount, duration, startedAt) {
    this.#eventBus.emit('export:completed', { 
      exportId, 
      startedAt, 
      finishedAt: Date.now(), 
      duration: `${duration}ms`, 
      blobSize: blob.size, 
      widgetCount, 
      format: config.format, 
      filename: config.filename, 
      retryCount: config.retry 
    });
  }

  #handleError(exportId, error) {
    this.#logger.error('Export Pipeline Failed', { exportId, error });
    this.#eventBus.emit('export:error', { 
      exportId, 
      type: error.constructor.name, 
      message: error.message, 
      code: error.code || 'UNKNOWN_ERROR' 
    });
  }

  cancel() {
    if (this.#abortController) {
      this.#abortController.abort();
      this.#abortController = null;
    }
  }

  destroy() {
    this.cancel();
    // Invoke dispose on strategies only at total destruction
    for (const strategy of this.#strategies.values()) {
      if (typeof strategy.dispose === 'function') {
        try { strategy.dispose(); } catch (e) { /* silent cleanup */ }
      }
    }
    this.#strategies.clear();
    this.#isDestroyed = true;
    this.#logger = null;
    this.#eventBus = null;
    this.#layoutService = null;
    this.#downloadService = null;
    this.#clipboardService = null;
  }
}
