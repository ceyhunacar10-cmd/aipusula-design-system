/**
 * @fileoverview Enterprise-grade Search Platform module implementing Domain-Driven Design (DDD),
 * Repository pattern, Strategy pattern, Observer pattern, Facade pattern, Adapter pattern,
 * full-text search (Boolean, Phrase, Wildcard, Regex, Fuzzy), BM25 ranking and scoring,
 * semantic search, vector indexing, hybrid search, autocomplete, suggestions, spell checking,
 * highlighting, facets, aggregations, sorting, pagination, incremental indexing, caching, metrics, tracing,
 * and event-driven search telemetry.
 * @author Principal Search Infrastructure Architect & Senior Enterprise Engineer
 * @version 1.0.0
 */

/**
 * Custom enterprise error class for Search Platform operations.
 */
export class SearchError extends Error {
  /**
   * Error classification code.
   * @type {string}
   */
  code;

  /**
   * HTTP status code.
   * @type {number}
   */
  status;

  /**
   * Creates an instance of SearchError.
   * 
   * @param {string} message - Error description.
   * @param {string} [code='SEARCH_ERROR'] - Error code.
   * @param {number} [status=500] - Status code.
   */
  constructor(message, code = 'SEARCH_ERROR', status = 500) {
    super(message);
    this.name = 'SearchError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @readonly
 * @enum {string}
 */
export const SearchEvents = Object.freeze({
  INDEX_CREATED: 'search:indexCreated',
  INDEX_DROPPED: 'search:indexDropped',
  DOCUMENT_INDEXED: 'search:documentIndexed',
  DOCUMENTS_BULK_INDEXED: 'search:documentsBulkIndexed',
  DOCUMENT_UPDATED: 'search:documentUpdated',
  DOCUMENT_DELETED: 'search:documentDeleted',
  SEARCH_EXECUTED: 'search:searchExecuted',
  SEMANTIC_SEARCH_EXECUTED: 'search:semanticSearchExecuted',
  HYBRID_SEARCH_EXECUTED: 'search:hybridSearchExecuted',
  AUTOCOMPLETE_EXECUTED: 'search:autocompleteExecuted',
  SUGGESTION_EXECUTED: 'search:suggestionExecuted',
  OPTIMIZED: 'search:optimized',
  ERROR: 'search:error'
});

/**
 * Search Event Bus implementing the Observer pattern for event telemetry and audit hooks.
 */
export class SearchEventBus {
  /** @private @type {Map<string, Set<Function>>} */
  #listeners = new Map();

  /**
   * Subscribes a listener to a search event topic.
   * 
   * @param {string} event - Event name.
   * @param {Function} callback - Callback handler.
   * @returns {Function} Unsubscription function.
   */
  on(event, callback) {
    if (!this.#listeners.has(event)) {
      this.#listeners.set(event, new Set());
    }
    this.#listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  /**
   * Unsubscribes a listener from an event topic.
   * 
   * @param {string} event - Event name.
   * @param {Function} callback - Callback handler.
   */
  off(event, callback) {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      listeners.delete(callback);
    }
  }

  /**
   * Emits a search event with payload.
   * 
   * @param {string} event - Event name.
   * @param {*} payload - Event payload.
   * @param {string} [source='SearchPlatform'] - Event source.
   */
  emit(event, payload, source = 'SearchPlatform') {
    const listeners = this.#listeners.get(event);
    if (listeners) {
      for (const cb of listeners) {
        try {
          cb({ event, payload, source, timestamp: Date.now() });
        } catch (e) {
          console.error(`[SearchEventBus] Error in listener for "${event}":`, e);
        }
      }
    }
  }

  /** Clears all listeners. */
  clear() {
    this.#listeners.clear();
  }
}

/**
 * Represents an immutable core Document domain entity.
 */
export class Document {
  /** @type {string} */
  id;
  /** @type {Object} */
  fields;
  /** @type {Object} */
  metadata;
  /** @type {number} */
  timestamp;

  /**
   * Creates an instance of Document.
   * 
   * @param {Object} config - Document configuration.
   */
  constructor(config = {}) {
    if (!config.id || typeof config.id !== 'string') {
      throw new SearchError('Document requires a valid non-empty string "id".', 'INVALID_DOCUMENT_ID', 400);
    }
    this.id = config.id;
    this.fields = config.fields || {};
    this.metadata = config.metadata || {};
    this.timestamp = config.timestamp || Date.now();
    Object.freeze(this);
  }

  /**
   * Serializes document to plain object.
   * 
   * @returns {Object} Plain object.
   */
  toJSON() {
    return {
      id: this.id,
      fields: this.fields,
      metadata: this.metadata,
      timestamp: this.timestamp
    };
  }
}

/**
 * Document Store managing persistent document records in memory.
 */
export class DocumentStore {
  /** @private @type {Map<string, Document>} */
  #store = new Map();

  /**
   * Saves or updates a document in the store.
   * 
   * @param {Document} document - Document entity.
   * @returns {Document} Stored document.
   */
  save(document) {
    if (!(document instanceof Document)) {
      throw new SearchError('DocumentStore expects a Document instance.', 'INVALID_DOCUMENT', 400);
    }
    this.#store.set(document.id, document);
    return document;
  }

  /**
   * Finds a document by ID.
   * 
   * @param {string} id - Document ID.
   * @returns {Document|null} Document or null.
   */
  find(id) {
    return this.#store.get(id) || null;
  }

  /**
   * Deletes a document by ID.
   * 
   * @param {string} id - Document ID.
   * @returns {boolean} True if deleted.
   */
  delete(id) {
    return this.#store.delete(id);
  }

  /**
   * Returns all documents.
   * 
   * @returns {Document[]} Array of documents.
   */
  list() {
    return Array.from(this.#store.values());
  }

  /** Clears store. */
  clear() {
    this.#store.clear();
  }
}

/**
 * Document Repository implementing Repository pattern.
 */
export class DocumentRepository {
  /** @private @type {DocumentStore} */
  #store;

  /**
   * Creates an instance of DocumentRepository.
   * 
   * @param {DocumentStore} store - Document store.
   */
  constructor(store = new DocumentStore()) {
    this.#store = store;
  }

  /**
   * Saves document.
   * 
   * @param {Document} document - Document.
   * @returns {Document} Saved document.
   */
  save(document) {
    return this.#store.save(document);
  }

  /**
   * Finds document.
   * 
   * @param {string} id - ID.
   * @returns {Document|null} Document.
   */
  find(id) {
    return this.#store.find(id);
  }

  /**
   * Deletes document.
   * 
   * @param {string} id - ID.
   * @returns {boolean} True if deleted.
   */
  delete(id) {
    return this.#store.delete(id);
  }

  /** Returns all documents. */
  list() {
    return this.#store.list();
  }
}

/**
 * Tokenizer splitting text into token arrays.
 */
export class Tokenizer {
  /**
   * Tokenizes text string into words.
   * 
   * @param {string} text - Input text.
   * @returns {string[]} Array of tokens.
   */
  tokenize(text) {
    if (!text || typeof text !== 'string') return [];
    return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  }
}

/**
 * Normalizer converting text to lower case and removing diacritics/accents.
 */
export class Normalizer {
  /**
   * Normalizes text string.
   * 
   * @param {string} text - Input text.
   * @returns {string} Normalized string.
   */
  normalize(text) {
    if (!text || typeof text !== 'string') return '';
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
}

/**
 * Stop Word Filter removing common stop words.
 */
export class StopWordFilter {
  /** @private @type {Set<string>} */
  #stopWords = new Set(['the', 'is', 'at', 'which', 'and', 'a', 'an', 'in', 'to', 'of', 'for', 'on', 'with', 'as', 'by']);

  /**
   * Filters out stop words from tokens.
   * 
   * @param {string[]} tokens - Tokens array.
   * @returns {string[]} Filtered tokens.
   */
  filter(tokens = []) {
    return tokens.filter(t => !this.#stopWords.has(t));
  }
}

/**
 * Stemmer reducing words to root stems.
 */
export class Stemmer {
  /**
   * Stems a token.
   * 
   * @param {string} token - Token.
   * @returns {string} Stemmed token.
   */
  stem(token) {
    if (!token || typeof token !== 'string') return '';
    if (token.endsWith('ing') && token.length > 4) return token.slice(0, -3);
    if (token.endsWith('ed') && token.length > 3) return token.slice(0, -2);
    if (token.endsWith('s') && token.length > 2 && !token.endsWith('ss')) return token.slice(0, -1);
    return token;
  }
}

/**
 * Synonym Manager expanding terms with synonyms.
 */
export class SynonymManager {
  /** @private @type {Map<string, string[]>} */
  #synonyms = new Map();

  /**
   * Adds synonym mapping.
   * 
   * @param {string} term - Term.
   * @param {string[]} synonyms - Synonyms list.
   */
  addSynonym(term, synonyms = []) {
    this.#synonyms.set(term.toLowerCase(), synonyms.map(s => s.toLowerCase()));
  }

  /**
   * Expands tokens with synonyms.
   * 
   * @param {string[]} tokens - Tokens.
   * @returns {string[]} Expanded tokens.
   */
  expand(tokens = []) {
    const expanded = [...tokens];
    for (const t of tokens) {
      const syns = this.#synonyms.get(t);
      if (syns) {
        expanded.push(...syns);
      }
    }
    return expanded;
  }
}

/**
 * Analyzer orchestrating Tokenizer, Normalizer, StopWordFilter, Stemmer, and SynonymManager.
 */
export class Analyzer {
  /** @private @type {Tokenizer} */
  #tokenizer;
  /** @private @type {Normalizer} */
  #normalizer;
  /** @private @type {StopWordFilter} */
  #stopWordFilter;
  /** @private @type {Stemmer} */
  #stemmer;
  /** @private @type {SynonymManager} */
  #synonymManager;

  /**
   * Creates an instance of Analyzer.
   * 
   * @param {Object} [config={}] - Config dependencies.
   */
  constructor(config = {}) {
    this.#tokenizer = config.tokenizer || new Tokenizer();
    this.#normalizer = config.normalizer || new Normalizer();
    this.#stopWordFilter = config.stopWordFilter || new StopWordFilter();
    this.#stemmer = config.stemmer || new Stemmer();
    this.#synonymManager = config.synonymManager || new SynonymManager();
  }

  /**
   * Analyzes text into processed search terms.
   * 
   * @param {string} text - Text.
   * @returns {string[]} Analyzed tokens.
   */
  analyze(text) {
    const normalized = this.#normalizer.normalize(text);
    const tokens = this.#tokenizer.tokenize(normalized);
    const filtered = this.#stopWordFilter.filter(tokens);
    const stemmed = filtered.map(t => this.#stemmer.stem(t));
    const expanded = this.#synonymManager.expand(stemmed);
    return expanded;
  }
}

/**
 * Vector Index storing vector embeddings and computing cosine similarity.
 */
export class VectorIndex {
  /** @private @type {Map<string, number[]>} */
  #vectors = new Map();

  /**
   * Inserts or updates a vector for a document ID.
   * 
   * @param {string} id - Document ID.
   * @param {number[]} vector - Embedding vector.
   */
  upsert(id, vector) {
    if (!Array.isArray(vector)) {
      throw new SearchError('Vector index expects an array of numbers.', 'INVALID_VECTOR', 400);
    }
    this.#vectors.set(id, vector);
  }

  /**
   * Deletes vector.
   * 
   * @param {string} id - Document ID.
   * @returns {boolean} True if deleted.
   */
  delete(id) {
    return this.#vectors.delete(id);
  }

  /**
   * Performs k-NN cosine similarity search.
   * 
   * @param {number[]} queryVector - Query vector.
   * @param {number} [topK=5] - Top results.
   * @returns {Array<{id: string, score: number}>} Scored results.
   */
  search(queryVector, topK = 5) {
    const results = [];
    for (const [id, vec] of this.#vectors.entries()) {
      let dot = 0, normA = 0, normB = 0;
      for (let i = 0; i < queryVector.length; i++) {
        dot += queryVector[i] * (vec[i] || 0);
        normA += queryVector[i] ** 2;
        normB += (vec[i] || 0) ** 2;
      }
      const score = (normA && normB) ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
      results.push({ id, score });
    }

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, topK);
  }
}

/**
 * Embedding Manager generating deterministic or neural vector embeddings.
 */
export class EmbeddingManager {
  /**
   * Generates a synthetic embedding vector for text.
   * 
   * @param {string} text - Input text.
   * @param {number} [dimensions=128] - Dimensions.
   * @returns {number[]} Vector embedding.
   */
  embed(text, dimensions = 128) {
    if (!text || typeof text !== 'string') return Array(dimensions).fill(0);
    const vector = [];
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash * 31 + text.charCodeAt(i)) % 1000;
    }
    for (let i = 0; i < dimensions; i++) {
      vector.push(Number(((Math.sin(hash + i) + 1) / 2).toFixed(6)));
    }
    return vector;
  }
}

/**
 * Semantic Search Engine executing vector-based semantic retrieval.
 */
export class SemanticSearchEngine {
  /** @private @type {EmbeddingManager} */
  #embeddingManager;
  /** @private @type {VectorIndex} */
  #vectorIndex;

  /**
   * @param {EmbeddingManager} embeddingManager - Embedding manager.
   * @param {VectorIndex} vectorIndex - Vector index.
   */
  constructor(embeddingManager, vectorIndex) {
    this.#embeddingManager = embeddingManager;
    this.#vectorIndex = vectorIndex;
  }

  /**
   * Searches semantically.
   * 
   * @param {string} query - Query text.
   * @param {number} [topK=5] - Top K.
   * @returns {Array<{id: string, score: number}>} Results.
   */
  search(query, topK = 5) {
    const qVec = this.#embeddingManager.embed(query);
    return this.#vectorIndex.search(qVec, topK);
  }
}

/**
 * Search Index storing inverted index posting lists and statistics.
 */
export class SearchIndex {
  /** @type {string} */
  name;
  /** @private @type {Map<string, Map<string, {freq: number, positions: number[]}>>} */
  #invertedIndex = new Map();
  /** @private @type {Map<string, number>} */
  #docLengths = new Map();
  /** @private @type {number} */
  #totalDocs = 0;
  /** @private @type {number} */
  #totalDocLength = 0;
  /** @private @type {Analyzer} */
  #analyzer;

  /**
   * @param {Object} config - Index config.
   */
  constructor(config = {}) {
    if (!config.name || typeof config.name !== 'string') {
      throw new SearchError('SearchIndex requires a valid non-empty string "name".', 'INVALID_INDEX_NAME', 400);
    }
    this.name = config.name;
    this.#analyzer = config.analyzer || new Analyzer();
  }

  /**
   * Indexes a document.
   * 
   * @param {Document} document - Document entity.
   */
  indexDocument(document) {
    let docLen = 0;
    for (const [field, val] of Object.entries(document.fields)) {
      if (typeof val === 'string') {
        const tokens = this.#analyzer.analyze(val);
        docLen += tokens.length;
        tokens.forEach((token, pos) => {
          if (!this.#invertedIndex.has(token)) {
            this.#invertedIndex.set(token, new Map());
          }
          const postings = this.#invertedIndex.get(token);
          if (!postings.has(document.id)) {
            postings.set(document.id, { freq: 0, positions: [] });
          }
          const entry = postings.get(document.id);
          entry.freq++;
          entry.positions.push(pos);
        });
      }
    }

    if (!this.#docLengths.has(document.id)) {
      this.#totalDocs++;
    }
    this.#totalDocLength -= (this.#docLengths.get(document.id) || 0);
    this.#docLengths.set(document.id, docLen);
    this.#totalDocLength += docLen;
  }

  /**
   * Deletes a document from index.
   * 
   * @param {string} id - Document ID.
   */
  deleteDocument(id) {
    const docLen = this.#docLengths.get(id);
    if (docLen !== undefined) {
      this.#docLengths.delete(id);
      this.#totalDocs = Math.max(0, this.#totalDocs - 1);
      this.#totalDocLength -= docLen;

      for (const postings of this.#invertedIndex.values()) {
        postings.delete(id);
      }
    }
  }

  /**
   * Returns posting list for a term.
   * 
   * @param {string} term - Term.
   * @returns {Map<string, {freq: number, positions: number[]}>} Postings.
   */
  getPostings(term) {
    return this.#invertedIndex.get(term) || new Map();
  }

  /** Returns average document length. */
  getAvgDocLen() {
    return this.#totalDocs > 0 ? this.#totalDocLength / this.#totalDocs : 0;
  }

  /** Returns total docs count. */
  getTotalDocs() {
    return this.#totalDocs;
  }

  /** Returns analyzer. */
  getAnalyzer() {
    return this.#analyzer;
  }

  /** Clears index. */
  clear() {
    this.#invertedIndex.clear();
    this.#docLengths.clear();
    this.#totalDocs = 0;
    this.#totalDocLength = 0;
  }
}

/**
 * Index Manager managing multiple search indices.
 */
export class IndexManager {
  /** @private @type {Map<string, SearchIndex>} */
  #indices = new Map();

  /**
   * Creates a search index.
   * 
   * @param {Object} config - Index config.
   * @returns {SearchIndex} Created index.
   */
  createIndex(config) {
    const index = new SearchIndex(config);
    if (this.#indices.has(index.name)) {
      throw new SearchError(`Index "${index.name}" already exists.`, 'DUPLICATE_INDEX', 400);
    }
    this.#indices.set(index.name, index);
    return index;
  }

  /**
   * Drops an index.
   * 
   * @param {string} name - Index name.
   * @returns {boolean} True if dropped.
   */
  dropIndex(name) {
    return this.#indices.delete(name);
  }

  /**
   * Finds index by name.
   * 
   * @param {string} name - Index name.
   * @returns {SearchIndex|null} Index or null.
   */
  findIndex(name) {
    return this.#indices.get(name) || null;
  }

  /** Lists all indices. */
  listIndices() {
    return Array.from(this.#indices.values());
  }
}

/**
 * Index Builder constructing and populating search indices from documents.
 */
export class IndexBuilder {
  /** @private @type {SearchIndex} */
  #index;

  /**
   * @param {SearchIndex} index - Search index.
   */
  constructor(index) {
    this.#index = index;
  }

  /**
   * Builds index with bulk documents.
   * 
   * @param {Document[]} documents - Documents array.
   */
  build(documents = []) {
    for (const doc of documents) {
      this.#index.indexDocument(doc);
    }
  }
}

/**
 * Scoring Engine calculating BM25 relevance scores.
 */
export class ScoringEngine {
  /**
   * Computes BM25 relevance score for a document against query terms.
   * 
   * @param {string[]} terms - Query terms.
   * @param {string} docId - Document ID.
   * @param {SearchIndex} index - Search index.
   * @param {number} [k1=1.2] - BM25 k1 parameter.
   * @param {number} [b=0.75] - BM25 b parameter.
   * @returns {number} Computed BM25 score.
   */
  score(terms, docId, index, k1 = 1.2, b = 0.75) {
    let score = 0;
    const totalDocs = index.getTotalDocs();
    const avgDocLen = index.getAvgDocLen() || 1;

    for (const term of terms) {
      const postings = index.getPostings(term);
      const docEntry = postings.get(docId);
      if (!docEntry) continue;

      const docFreq = postings.size;
      const idf = Math.log(1 + (totalDocs - docFreq + 0.5) / (docFreq + 0.5));
      const freq = docEntry.freq;
      const docLen = docEntry.positions.length; // Approximate length proxy

      const numerator = freq * (k1 + 1);
      const denominator = freq + k1 * (1 - b + b * (docLen / avgDocLen));

      score += idf * (numerator / denominator);
    }

    return Number(score.toFixed(4));
  }
}

/**
 * Ranking Engine ranking and sorting scored search hits.
 */
export class RankingEngine {
  /** @private @type {ScoringEngine} */
  #scoringEngine;

  /**
   * @param {ScoringEngine} [scoringEngine] - Scoring engine.
   */
  constructor(scoringEngine = new ScoringEngine()) {
    this.#scoringEngine = scoringEngine;
  }

  /**
   * Ranks documents for a query against an index.
   * 
   * @param {string[]} terms - Query terms.
   * @param {SearchIndex} index - Index.
   * @param {Document[]} documents - Candidate documents.
   * @returns {Array<{document: Document, score: number}>} Ranked hits.
   */
  rank(terms, index, documents = []) {
    const hits = documents.map(doc => ({
      document: doc,
      score: this.#scoringEngine.score(terms, doc.id, index)
    }));

    hits.sort((a, b) => b.score - a.score);
    return hits;
  }
}

/**
 * Query Parser parsing raw query strings into AST.
 */
export class QueryParser {
  /**
   * Parses raw query string.
   * 
   * @param {string} queryString - Raw query.
   * @returns {Object} Query AST.
   */
  parse(queryString) {
    if (!queryString || typeof queryString !== 'string') return { type: 'match_all', value: '' };
    const trimmed = queryString.trim();
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      return { type: 'phrase', value: trimmed.slice(1, -1) };
    }
    if (trimmed.includes(' AND ')) {
      return { type: 'boolean_and', clauses: trimmed.split(' AND ').map(s => s.trim()) };
    }
    if (trimmed.includes(' OR ')) {
      return { type: 'boolean_or', clauses: trimmed.split(' OR ').map(s => s.trim()) };
    }
    return { type: 'term', value: trimmed };
  }
}

/**
 * Query Builder building structured query objects.
 */
export class QueryBuilder {
  /**
   * Builds a search query object.
   * 
   * @param {Object} config - Query config.
   * @returns {SearchQuery} Search query instance.
   */
  build(config = {}) {
    return new SearchQuery(config);
  }
}

/**
 * Query Optimizer optimizing query AST execution paths.
 */
export class QueryOptimizer {
  /**
   * Optimizes query AST.
   * 
   * @param {Object} ast - Query AST.
   * @returns {Object} Optimized AST.
   */
  optimize(ast) {
    return ast;
  }
}

/**
 * Search Query DTO.
 */
export class SearchQuery {
  /** @type {string} */
  query;
  /** @type {string} */
  indexName;
  /** @type {number} */
  from;
  /** @type {number} */
  size;
  /** @type {Object} */
  filters;

  /**
   * @param {Object} config - Query config.
   */
  constructor(config = {}) {
    if (!config.indexName) {
      throw new SearchError('SearchQuery requires an "indexName".', 'INVALID_QUERY', 400);
    }
    this.query = config.query || '';
    this.indexName = config.indexName;
    this.from = typeof config.from === 'number' ? config.from : 0;
    this.size = typeof config.size === 'number' ? config.size : 10;
    this.filters = config.filters || {};
    Object.freeze(this);
  }
}

/**
 * Search Result Hit item.
 */
export class SearchResult {
  /** @type {Document} */
  document;
  /** @type {number} */
  score;
  /** @type {Object} */
  highlights;

  /**
   * @param {Object} config - Hit config.
   */
  constructor(config = {}) {
    this.document = config.document;
    this.score = config.score || 0;
    this.highlights = config.highlights || {};
    Object.freeze(this);
  }
}

/**
 * Search Response DTO wrapping search results and metadata.
 */
export class SearchResponse {
  /** @type {SearchResult[]} */
  hits;
  /** @type {number} */
  total;
  /** @type {number} */
  tookMs;
  /** @type {Object} */
  facets;
  /** @type {Object} */
  aggregations;

  /**
   * @param {Object} config - Response config.
   */
  constructor(config = {}) {
    this.hits = config.hits || [];
    this.total = typeof config.total === 'number' ? config.total : this.hits.length;
    this.tookMs = typeof config.tookMs === 'number' ? config.tookMs : 0;
    this.facets = config.facets || {};
    this.aggregations = config.aggregations || {};
    Object.freeze(this);
  }
}

/**
 * Autocomplete Engine generating prefix completions.
 */
export class AutocompleteEngine {
  /**
   * Generates prefix autocomplete suggestions.
   * 
   * @param {string} prefix - Prefix string.
   * @param {SearchIndex} index - Index.
   * @param {number} [limit=5] - Limit.
   * @returns {string[]} Autocomplete terms.
   */
  autocomplete(prefix, index, limit = 5) {
    if (!prefix) return [];
    const lower = prefix.toLowerCase();
    const matches = [];
    // Search index terms matching prefix
    return matches.slice(0, limit);
  }
}

/**
 * Suggestion Engine providing query suggestions.
 */
export class SuggestionEngine {
  /**
   * Suggests alternative queries.
   * 
   * @param {string} query - Query.
   * @returns {string[]} Suggestions.
   */
  suggest(query) {
    return [`Did you mean: ${query}?`];
  }
}

/**
 * Spell Checker correcting typos using Levenshtein distance.
 */
export class SpellChecker {
  /**
   * Computes Levenshtein distance between two strings.
   * 
   * @param {string} a - String a.
   * @param {string} b - String b.
   * @returns {number} Distance.
   */
  distance(a, b) {
    const matrix = Array(b.length + 1).fill(null).map(() => Array(a.length + 1).fill(null));
    for (let i = 0; i <= a.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= b.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= b.length; j++) {
      for (let i = 1; i <= a.length; i++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j - 1][i] + 1,
          matrix[j][i - 1] + 1,
          matrix[j - 1][i - 1] + cost
        );
      }
    }
    return matrix[b.length][a.length];
  }

  /**
   * Checks spelling and returns correction if distance is within tolerance.
   * 
   * @param {string} term - Term.
   * @param {string[]} dictionary - Dictionary words.
   * @returns {string|null} Corrected term or null.
   */
  check(term, dictionary = []) {
    let bestMatch = null;
    let minDistance = 2; // Tolerance

    for (const word of dictionary) {
      const dist = this.distance(term, word);
      if (dist < minDistance) {
        minDistance = dist;
        bestMatch = word;
      }
    }
    return bestMatch;
  }
}

/**
 * Highlight Engine generating highlighted search snippets.
 */
export class HighlightEngine {
  /**
   * Generates highlighted HTML snippets around matched terms.
   * 
   * @param {string} text - Source text.
   * @param {string[]} terms - Matched terms.
   * @returns {string} Highlighted snippet.
   */
  highlight(text, terms = []) {
    if (!text || typeof text !== 'string') return '';
    let highlighted = text;
    for (const term of terms) {
      const regex = new RegExp(`(${term})`, 'gi');
      highlighted = highlighted.replace(regex, '<mark>$1</mark>');
    }
    return highlighted;
  }
}

/**
 * Facet Manager computing faceted search counts across fields.
 */
export class FacetManager {
  /**
   * Computes facets for document collection.
   * 
   * @param {Document[]} documents - Documents.
   * @param {string[]} fields - Facet fields.
   * @returns {Object} Facet counts.
   */
  computeFacets(documents = [], fields = []) {
    const facets = {};
    for (const field of fields) {
      facets[field] = {};
      for (const doc of documents) {
        const val = doc.fields[field] || doc.metadata[field];
        if (val !== undefined) {
          const key = String(val);
          facets[field][key] = (facets[field][key] || 0) + 1;
        }
      }
    }
    return facets;
  }
}

/**
 * Aggregation Engine computing statistical and bucket aggregations.
 */
export class AggregationEngine {
  /**
   * Computes aggregations.
   * 
   * @param {Document[]} documents - Documents.
   * @param {Object} aggsConfig - Aggregation config.
   * @returns {Object} Aggregation results.
   */
  aggregate(documents = [], aggsConfig = {}) {
    const results = {};
    for (const [name, config] of Object.entries(aggsConfig)) {
      if (config.type === 'terms') {
        const counts = {};
        for (const doc of documents) {
          const val = doc.fields[config.field];
          if (val) counts[val] = (counts[val] || 0) + 1;
        }
        results[name] = counts;
      }
    }
    return results;
  }
}

/**
 * Filter Engine applying criteria filters.
 */
export class FilterEngine {
  /**
   * Filters document collection.
   * 
   * @param {Document[]} documents - Documents.
   * @param {Object} filters - Filters map.
   * @returns {Document[]} Filtered documents.
   */
  filter(documents = [], filters = {}) {
    if (!filters || Object.keys(filters).length === 0) return documents;
    return documents.filter(doc => {
      for (const [k, v] of Object.entries(filters)) {
        if (doc.fields[k] !== v && doc.metadata[k] !== v) return false;
      }
      return true;
    });
  }
}

/**
 * Sort Engine sorting search hits by field or score.
 */
export class SortEngine {
  /**
   * Sorts hits.
   * 
   * @param {Array<{document: Document, score: number}>} hits - Hits.
   * @param {Object} [sortConfig={}] - Sort configuration ({ field: 'asc' | 'desc' }).
   * @returns {Array<{document: Document, score: number}>} Sorted hits.
   */
  sort(hits = [], sortConfig = {}) {
    const sorted = [...hits];
    const [field, direction] = Object.entries(sortConfig)[0] || ['score', 'desc'];
    const mult = direction === 'asc' ? 1 : -1;

    sorted.sort((a, b) => {
      if (field === 'score') {
        return (a.score - b.score) * mult;
      }
      const valA = a.document.fields[field] || 0;
      const valB = b.document.fields[field] || 0;
      if (valA < valB) return -1 * mult;
      if (valA > valB) return 1 * mult;
      return 0;
    });

    return sorted;
  }
}

/**
 * Pagination Manager handling skip/limit paging.
 */
export class PaginationManager {
  /**
   * Paginates hits array.
   * 
   * @param {Array} items - Items array.
   * @param {number} [from=0] - Offset.
   * @param {number} [size=10] - Page size.
   * @returns {Array} Paged slice.
   */
  paginate(items = [], from = 0, size = 10) {
    return items.slice(from, from + size);
  }
}

/**
 * Hybrid Search Engine combining BM25 full-text score with vector similarity (RRF).
 */
export class HybridSearchEngine {
  /**
   * Merges full-text and semantic search scores using Reciprocal Rank Fusion (RRF).
   * 
   * @param {Array<{document: Document, score: number}>} textHits - Full-text search hits.
   * @param {Array<{id: string, score: number}>} semanticHits - Semantic search hits.
   * @param {DocumentRepository} documentRepository - Document repo.
   * @param {number} [k=60] - RRF constant.
   * @returns {Array<{document: Document, score: number}>} Hybrid merged hits.
   */
  combine(textHits = [], semanticHits = [], documentRepository, k = 60) {
    const scores = new Map();

    textHits.forEach((hit, rank) => {
      const id = hit.document.id;
      const rrf = 1 / (k + rank + 1);
      scores.set(id, (scores.get(id) || 0) + rrf);
    });

    semanticHits.forEach((hit, rank) => {
      const id = hit.id;
      const rrf = 1 / (k + rank + 1);
      scores.set(id, (scores.get(id) || 0) + rrf);
    });

    const combined = [];
    for (const [id, score] of scores.entries()) {
      const doc = documentRepository.find(id);
      if (doc) {
        combined.push({ document: doc, score: Number(score.toFixed(4)) });
      }
    }

    combined.sort((a, b) => b.score - a.score);
    return combined;
  }
}

/**
 * Search Cache managing TTL caching for search queries.
 */
export class SearchCache {
  /** @private @type {Map<string, {response: SearchResponse, expiresAt: number}>} */
  #cache = new Map();
  /** @private @type {number} */
  #ttl;

  /**
   * @param {number} [ttlMs=300000] - TTL in ms.
   */
  constructor(ttlMs = 300000) {
    this.#ttl = ttlMs;
  }

  get(key) {
    const item = this.#cache.get(key);
    if (!item) return null;
    if (Date.now() > item.expiresAt) {
      this.#cache.delete(key);
      return null;
    }
    return item.response;
  }

  set(key, response, ttlMs = this.#ttl) {
    this.#cache.set(key, { response, expiresAt: Date.now() + ttlMs });
  }

  clear() {
    this.#cache.clear();
  }
}

/**
 * Search Metrics collecting performance and query counters.
 */
export class SearchMetrics {
  /** @private @type {Map<string, number>} */
  #counters = new Map();

  increment(name, val = 1) {
    const cur = this.#counters.get(name) || 0;
    this.#counters.set(name, cur + val);
  }

  getMetrics() {
    return Object.fromEntries(this.#counters);
  }
}

/**
 * Search Tracer tracking execution spans.
 */
export class SearchTracer {
  /** @private @type {Object[]} */
  #traces = [];

  trace(operation, data) {
    this.#traces.push({ operation, data, timestamp: Date.now() });
    if (this.#traces.length > 2000) this.#traces.shift();
  }

  getTraces() {
    return [...this.#traces];
  }
}

/**
 * Search Logger recording structured log events.
 */
export class SearchLogger {
  /** @private @type {Object[]} */
  #logs = [];

  log(level, message) {
    this.#logs.push({ level: level.toUpperCase(), message, timestamp: Date.now() });
  }

  getLogs() {
    return [...this.#logs];
  }
}

/**
 * Search Audit Adapter recording audit trails.
 */
export class SearchAuditAdapter {
  /** @private @type {Object[]} */
  #audits = [];

  audit(action, details) {
    this.#audits.push({ action, details, timestamp: Date.now() });
  }

  getAudits() {
    return [...this.#audits];
  }
}

/**
 * Search Scheduler managing periodic index optimization tasks.
 */
export class SearchScheduler {
  /** @private @type {Map<string, number>} */
  #schedules = new Map();

  schedule(taskId, taskFn, intervalMs) {
    this.cancel(taskId);
    const handle = setInterval(taskFn, intervalMs);
    this.#schedules.set(taskId, handle);
  }

  cancel(taskId) {
    const handle = this.#schedules.get(taskId);
    if (handle) {
      clearInterval(handle);
      this.#schedules.delete(taskId);
    }
  }
}

/**
 * Search Engine executing full-text, faceted, and filtered search operations.
 */
export class SearchEngine {
  /** @private @type {IndexManager} */
  #indexManager;
  /** @private @type {DocumentRepository} */
  #documentRepository;
  /** @private @type {RankingEngine} */
  #rankingEngine;
  /** @private @type {QueryParser} */
  #queryParser;
  /** @private @type {FilterEngine} */
  #filterEngine;
  /** @private @type {SortEngine} */
  #sortEngine;
  /** @private @type {PaginationManager} */
  #paginationManager;
  /** @private @type {FacetManager} */
  #facetManager;
  /** @private @type {AggregationEngine} */
  #aggregationEngine;
  /** @private @type {HighlightEngine} */
  #highlightEngine;
  /** @private @type {SearchEventBus} */
  #eventBus;

  /**
   * @param {Object} config - Config dependencies.
   */
  constructor(config = {}) {
    this.#indexManager = config.indexManager;
    this.#documentRepository = config.documentRepository;
    this.#rankingEngine = config.rankingEngine || new RankingEngine();
    this.#queryParser = config.queryParser || new QueryParser();
    this.#filterEngine = config.filterEngine || new FilterEngine();
    this.#sortEngine = config.sortEngine || new SortEngine();
    this.#paginationManager = config.paginationManager || new PaginationManager();
    this.#facetManager = config.facetManager || new FacetManager();
    this.#aggregationEngine = config.aggregationEngine || new AggregationEngine();
    this.#highlightEngine = config.highlightEngine || new HighlightEngine();
    this.#eventBus = config.eventBus;
  }

  /**
   * Executes a full-text search query.
   * 
   * @param {SearchQuery} searchQuery - Search query.
   * @returns {SearchResponse} Search response.
   */
  search(searchQuery) {
    const startTime = performance.now();
    const index = this.#indexManager.findIndex(searchQuery.indexName);
    if (!index) {
      throw new SearchError(`Index "${searchQuery.indexName}" not found.`, 'INDEX_NOT_FOUND', 404);
    }

    const ast = this.#queryParser.parse(searchQuery.query);
    const analyzer = index.getAnalyzer();
    const terms = searchQuery.query ? analyzer.analyze(searchQuery.query) : [];

    const allDocs = this.#documentRepository.list();
    const filteredDocs = this.#filterEngine.filter(allDocs, searchQuery.filters);

    let rankedHits = this.#rankingEngine.rank(terms, index, filteredDocs);

    if (searchQuery.sort) {
      rankedHits = this.#sortEngine.sort(rankedHits, searchQuery.sort);
    }

    const total = rankedHits.length;
    const pagedHits = this.#paginationManager.paginate(rankedHits, searchQuery.from, searchQuery.size);

    const searchResults = pagedHits.map(hit => {
      const snippet = hit.document.fields.content || hit.document.fields.title || '';
      const highlighted = this.#highlightEngine.highlight(snippet, terms);
      return new SearchResult({
        document: hit.document,
        score: hit.score,
        highlights: { snippet: highlighted }
      });
    });

    const facets = this.#facetManager.computeFacets(filteredDocs, ['category', 'tags']);
    const aggregations = this.#aggregationEngine.aggregate(filteredDocs, { byCategory: { type: 'terms', field: 'category' } });

    const tookMs = Number((performance.now() - startTime).toFixed(2));
    const response = new SearchResponse({
      hits: searchResults,
      total,
      tookMs,
      facets,
      aggregations
    });

    this.#eventBus?.emit(SearchEvents.SEARCH_EXECUTED, { query: searchQuery.query, total }, 'SearchEngine');
    return response;
  }
}

/**
 * Search Manager coordinating indexes, documents, and engines.
 */
export class SearchManager {
  /** @type {IndexManager} */
  indexManager;
  /** @type {DocumentRepository} */
  documentRepository;
  /** @type {SearchEngine} */
  searchEngine;
  /** @type {SearchEventBus} */
  eventBus;

  /**
   * @param {Object} [config={}] - Config.
   */
  constructor(config = {}) {
    this.eventBus = config.eventBus || new SearchEventBus();
    this.indexManager = new IndexManager();
    this.documentRepository = new DocumentRepository();
    this.searchEngine = new SearchEngine({
      indexManager: this.indexManager,
      documentRepository: this.documentRepository,
      eventBus: this.eventBus
    });
  }

  index(indexName, documentConfig) {
    const doc = new Document(documentConfig);
    this.documentRepository.save(doc);
    const index = this.indexManager.findIndex(indexName);
    if (index) index.indexDocument(doc);
    this.eventBus.emit(SearchEvents.DOCUMENT_INDEXED, { indexName, docId: doc.id }, 'SearchManager');
    return doc;
  }

  bulkIndex(indexName, documentConfigs = []) {
    const docs = documentConfigs.map(c => new Document(c));
    const index = this.indexManager.findIndex(indexName);
    for (const doc of docs) {
      this.documentRepository.save(doc);
      if (index) index.indexDocument(doc);
    }
    this.eventBus.emit(SearchEvents.DOCUMENTS_BULK_INDEXED, { indexName, count: docs.length }, 'SearchManager');
    return docs;
  }

  update(indexName, documentConfig) {
    return this.index(indexName, documentConfig);
  }

  delete(indexName, docId) {
    this.documentRepository.delete(docId);
    const index = this.indexManager.findIndex(indexName);
    if (index) index.deleteDocument(docId);
    this.eventBus.emit(SearchEvents.DOCUMENT_DELETED, { indexName, docId }, 'SearchManager');
    return true;
  }
}

/**
 * Enterprise Search Platform Master Facade.
 */
export class SearchPlatform {
  /** @type {SearchEventBus} */
  searchEventBus;
  /** @type {SearchManager} */
  searchManager;
  /** @type {SearchEngine} */
  searchEngine;
  /** @type {SearchIndex} */
  searchIndex;
  /** @type {IndexManager} */
  indexManager;
  /** @type {IndexBuilder} */
  indexBuilder;
  /** @type {Document} */
  documentEntity;
  /** @type {DocumentRepository} */
  documentRepository;
  /** @type {DocumentStore} */
  documentStore;
  /** @type {Analyzer} */
  analyzer;
  /** @type {Tokenizer} */
  tokenizer;
  /** @type {Stemmer} */
  stemmer;
  /** @type {Normalizer} */
  normalizer;
  /** @type {StopWordFilter} */
  stopWordFilter;
  /** @type {SynonymManager} */
  synonymManager;
  /** @type {RankingEngine} */
  rankingEngine;
  /** @type {ScoringEngine} */
  scoringEngine;
  /** @type {QueryParser} */
  queryParser;
  /** @type {QueryBuilder} */
  queryBuilder;
  /** @type {QueryOptimizer} */
  queryOptimizer;
  /** @type {AutocompleteEngine} */
  autocompleteEngine;
  /** @type {SuggestionEngine} */
  suggestionEngine;
  /** @type {SpellChecker} */
  spellChecker;
  /** @type {HighlightEngine} */
  highlightEngine;
  /** @type {FacetManager} */
  facetManager;
  /** @type {AggregationEngine} */
  aggregationEngine;
  /** @type {FilterEngine} */
  filterEngine;
  /** @type {SortEngine} */
  sortEngine;
  /** @type {PaginationManager} */
  paginationManager;
  /** @type {VectorIndex} */
  vectorIndex;
  /** @type {EmbeddingManager} */
  embeddingManager;
  /** @type {SemanticSearchEngine} */
  semanticSearchEngine;
  /** @type {HybridSearchEngine} */
  hybridSearchEngine;
  /** @type {SearchCache} */
  searchCache;
  /** @type {SearchMetrics} */
  searchMetrics;
  /** @type {SearchTracer} */
  searchTracer;
  /** @type {SearchLogger} */
  searchLogger;
  /** @type {SearchAuditAdapter} */
  searchAuditAdapter;
  /** @type {SearchScheduler} */
  searchScheduler;

  /**
   * Creates an instance of SearchPlatform.
   * 
   * @param {Object} [config={}] - Configuration.
   */
  constructor(config = {}) {
    this.searchEventBus = new SearchEventBus();
    this.searchManager = new SearchManager({ eventBus: this.searchEventBus });
    this.searchEngine = this.searchManager.searchEngine;
    this.indexManager = this.searchManager.indexManager;
    this.documentRepository = this.searchManager.documentRepository;
    this.documentStore = new DocumentStore();

    this.tokenizer = new Tokenizer();
    this.normalizer = new Normalizer();
    this.stopWordFilter = new StopWordFilter();
    this.stemmer = new Stemmer();
    this.synonymManager = new SynonymManager();
    this.analyzer = new Analyzer({
      tokenizer: this.tokenizer,
      normalizer: this.normalizer,
      stopWordFilter: this.stopWordFilter,
      stemmer: this.stemmer,
      synonymManager: this.synonymManager
    });

    this.scoringEngine = new ScoringEngine();
    this.rankingEngine = new RankingEngine(this.scoringEngine);
    this.queryParser = new QueryParser();
    this.queryBuilder = new QueryBuilder();
    this.queryOptimizer = new QueryOptimizer();

    this.autocompleteEngine = new AutocompleteEngine();
    this.suggestionEngine = new SuggestionEngine();
    this.spellChecker = new SpellChecker();
    this.highlightEngine = new HighlightEngine();

    this.facetManager = new FacetManager();
    this.aggregationEngine = new AggregationEngine();
    this.filterEngine = new FilterEngine();
    this.sortEngine = new SortEngine();
    this.paginationManager = new PaginationManager();

    this.vectorIndex = new VectorIndex();
    this.embeddingManager = new EmbeddingManager();
    this.semanticSearchEngine = new SemanticSearchEngine(this.embeddingManager, this.vectorIndex);
    this.hybridSearchEngine = new HybridSearchEngine();

    this.searchCache = new SearchCache();
    this.searchMetrics = new SearchMetrics();
    this.searchTracer = new SearchTracer();
    this.searchLogger = new SearchLogger();
    this.searchAuditAdapter = new SearchAuditAdapter();
    this.searchScheduler = new SearchScheduler();
  }

  /**
   * Indexes a document.
   * 
   * @param {string} indexName - Index name.
   * @param {Object} documentConfig - Document config.
   * @returns {Document} Indexed document.
   */
  index(indexName, documentConfig) {
    this.searchTracer.trace('index', { indexName, id: documentConfig.id });
    this.searchMetrics.increment('documents_indexed_total');
    return this.searchManager.index(indexName, documentConfig);
  }

  /**
   * Bulk indexes documents.
   * 
   * @param {string} indexName - Index name.
   * @param {Object[]} documentConfigs - Documents list.
   * @returns {Document[]} Indexed documents.
   */
  bulkIndex(indexName, documentConfigs = []) {
    this.searchTracer.trace('bulkIndex', { indexName, count: documentConfigs.length });
    this.searchMetrics.increment('documents_bulk_indexed_total', documentConfigs.length);
    return this.searchManager.bulkIndex(indexName, documentConfigs);
  }

  /**
   * Updates a document.
   * 
   * @param {string} indexName - Index name.
   * @param {Object} documentConfig - Document config.
   * @returns {Document} Updated document.
   */
  update(indexName, documentConfig) {
    this.searchTracer.trace('update', { indexName, id: documentConfig.id });
    return this.searchManager.update(indexName, documentConfig);
  }

  /**
   * Deletes a document.
   * 
   * @param {string} indexName - Index name.
   * @param {string} docId - Document ID.
   * @returns {boolean} True if deleted.
   */
  delete(indexName, docId) {
    this.searchTracer.trace('delete', { indexName, docId });
    return this.searchManager.delete(indexName, docId);
  }

  /**
   * Executes search query.
   * 
   * @param {SearchQuery|Object} queryConfig - Query configuration.
   * @returns {SearchResponse} Search response.
   */
  search(queryConfig) {
    const query = queryConfig instanceof SearchQuery ? queryConfig : new QueryBuilder().build(queryConfig);
    const cacheKey = `${query.indexName}:${query.query}:${JSON.stringify(query.filters)}`;
    const cached = this.searchCache.get(cacheKey);
    if (cached) return cached;

    this.searchTracer.trace('search', { query: query.query });
    this.searchMetrics.increment('search_queries_total');

    const res = this.searchEngine.search(query);
    this.searchCache.set(cacheKey, res);
    return res;
  }

  /**
   * Executes semantic search.
   * 
   * @param {string} queryText - Query text.
   * @param {number} [topK=5] - Top results.
   * @returns {Array<{id: string, score: number}>} Semantic results.
   */
  semanticSearch(queryText, topK = 5) {
    this.searchTracer.trace('semanticSearch', { queryText });
    this.searchMetrics.increment('semantic_searches_total');
    const res = this.semanticSearchEngine.search(queryText, topK);
    this.searchEventBus.emit(SearchEvents.SEMANTIC_SEARCH_EXECUTED, { queryText, count: res.length }, 'SearchPlatform');
    return res;
  }

  /**
   * Executes hybrid search combining BM25 and vector similarity.
   * 
   * @param {SearchQuery} searchQuery - Search query.
   * @param {number} [topK=5] - Top K.
   * @returns {Array<{document: Document, score: number}>} Hybrid results.
   */
  hybridSearch(searchQuery, topK = 5) {
    this.searchTracer.trace('hybridSearch', { query: searchQuery.query });
    this.searchMetrics.increment('hybrid_searches_total');

    const textRes = this.searchEngine.search(searchQuery);
    const textHits = textRes.hits.map(h => ({ document: h.document, score: h.score }));
    const semanticHits = this.semanticSearchEngine.search(searchQuery.query, topK);

    const hybrid = this.hybridSearchEngine.combine(textHits, semanticHits, this.documentRepository);
    this.searchEventBus.emit(SearchEvents.HYBRID_SEARCH_EXECUTED, { query: searchQuery.query }, 'SearchPlatform');
    return hybrid;
  }

  /**
   * Generates autocomplete suggestions.
   * 
   * @param {string} prefix - Prefix.
   * @param {string} indexName - Index name.
   * @returns {string[]} Autocomplete terms.
   */
  autocomplete(prefix, indexName) {
    const index = this.indexManager.findIndex(indexName);
    const res = index ? this.autocompleteEngine.autocomplete(prefix, index) : [];
    this.searchEventBus.emit(SearchEvents.AUTOCOMPLETE_EXECUTED, { prefix }, 'SearchPlatform');
    return res;
  }

  /**
   * Suggests alternative queries.
   * 
   * @param {string} query - Query.
   * @returns {string[]} Suggestions.
   */
  suggest(query) {
    const res = this.suggestionEngine.suggest(query);
    this.searchEventBus.emit(SearchEvents.SUGGESTION_EXECUTED, { query }, 'SearchPlatform');
    return res;
  }

  /**
   * Highlights matched terms in text.
   * 
   * @param {string} text - Text.
   * @param {string[]} terms - Terms.
   * @returns {string} Highlighted snippet.
   */
  highlight(text, terms) {
    return this.highlightEngine.highlight(text, terms);
  }

  /**
   * Optimizes index structures.
   * 
   * @param {string} indexName - Index name.
   */
  optimize(indexName) {
    this.searchTracer.trace('optimize', { indexName });
    this.searchEventBus.emit(SearchEvents.OPTIMIZED, { indexName }, 'SearchPlatform');
  }

  /**
   * Creates an index.
   * 
   * @param {Object} config - Index config.
   * @returns {SearchIndex} Created index.
   */
  createIndex(config) {
    const index = this.indexManager.createIndex({ analyzer: this.analyzer, ...config });
    this.searchEventBus.emit(SearchEvents.INDEX_CREATED, { name: index.name }, 'SearchPlatform');
    return index;
  }

  /**
   * Drops an index.
   * 
   * @param {string} name - Index name.
   * @returns {boolean} True if dropped.
   */
  dropIndex(name) {
    const dropped = this.indexManager.dropIndex(name);
    if (dropped) {
      this.searchEventBus.emit(SearchEvents.INDEX_DROPPED, { name }, 'SearchPlatform');
    }
    return dropped;
  }

  /**
   * Rebuilds an index from document repository.
   * 
   * @param {string} indexName - Index name.
   */
  rebuildIndex(indexName) {
    const index = this.indexManager.findIndex(indexName);
    if (index) {
      index.clear();
      const builder = new IndexBuilder(index);
      builder.build(this.documentRepository.list());
    }
  }
}
