// Slop Stopper - Twitter/X Content Script
// Monitors the Twitter feed and flags AI-generated content

// --- Timing / observer constants ---
const SAVE_INTERVAL_MS       = 30000; // how often stats are persisted to storage
const DEBOUNCE_MS            = 500;   // mutation observer debounce
const OBSERVER_ROOT_MARGIN   = '100px'; // pre-load buffer for IntersectionObserver
const INIT_DELAY_MS          = 1500;  // wait for page to settle before first scan
const ACCOUNT_RETENTION_DAYS = 30;   // days before an unseen account is pruned

class TwitterSlopStopper {
  constructor() {
    this.detector = null;
    this.processedTweets = new WeakSet();
    this.intersectionObserver = null;
    this.pendingTweets = [];
    this.debounceTimer = null;
    this.accountScores = {};
    this.stats = {
      tweetsScanned: 0,
      slopDetected: 0,
      sessionStart: Date.now(),
      platform: 'twitter'
    };
    this.config = {
      sensitivity: 'medium',
      customPatterns: [],
      enabled: true,
      displayMode: 'collapsed' // 'collapsed' or 'hidden'
    };
    this.whitelist = [];
    this.blacklist = [];

    this.init();
  }

  async init() {
    await this.loadConfig();
    await this.loadAccountScores();
    await this.loadLists();

    this.detector = new SlopDetector(this.config);

    // Wait for the page to settle before scanning
    setTimeout(() => this.setupObserver(), INIT_DELAY_MS);

    // React to config changes from popup/options
    if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
      chrome.storage.onChanged.addListener((changes) => {
        if (changes.config) {
          this.config = { ...this.config, ...changes.config.newValue };
          this.detector.updateConfig(this.config);
          this.updateDisplayMode();
        }
        if (changes.whitelist) {
          this.whitelist = (changes.whitelist.newValue || []).map(u => u.toLowerCase());
        }
        if (changes.blacklist) {
          this.blacklist = (changes.blacklist.newValue || []).map(u => u.toLowerCase());
        }
      });
    }

    // Respond to stat requests from the popup
    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'getStats') {
          sendResponse({ ...this.stats, accountScores: this.accountScores });
        }
        return true;
      });
    }

    // Persist stats periodically
    setInterval(() => this.saveStats(), SAVE_INTERVAL_MS);
  }

  async loadConfig() {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage?.sync) {
        chrome.storage.sync.get(['config'], (result) => {
          if (result.config) {
            this.config = { ...this.config, ...result.config };
          }
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  async loadAccountScores() {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        chrome.storage.local.get(['accountScores'], (result) => {
          if (result.accountScores) {
            this.accountScores = result.accountScores;
            this.cleanOldAccounts();
          }
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  cleanOldAccounts() {
    const cutoff = Date.now() - (ACCOUNT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    for (const username of Object.keys(this.accountScores)) {
      if (this.accountScores[username].lastSeen < cutoff) {
        delete this.accountScores[username];
      }
    }
  }

  async loadLists() {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage?.sync) {
        chrome.storage.sync.get(['whitelist', 'blacklist'], (result) => {
          this.whitelist = (result.whitelist || []).map(u => u.toLowerCase());
          this.blacklist = (result.blacklist || []).map(u => u.toLowerCase());
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  setupObserver() {
    if (!this.config.enabled) return;

    // Only process tweets when they scroll into view
    this.intersectionObserver = new IntersectionObserver(
      (entries) => this.handleIntersection(entries),
      {
        root: null,
        rootMargin: OBSERVER_ROOT_MARGIN,
        threshold: 0.1
      }
    );

    this.observeNewTweets();

    // Lightweight MutationObserver just to detect new articles in the feed
    const mutationObserver = new MutationObserver(
      this.debounce(() => this.observeNewTweets(), DEBOUNCE_MS)
    );

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  observeNewTweets() {
    // Generic article selector — more resilient than data-testid
    const articles = document.querySelectorAll('article');
    articles.forEach(article => {
      if (!this.processedTweets.has(article)) {
        this.intersectionObserver.observe(article);
      }
    });
  }

  handleIntersection(entries) {
    entries.forEach(entry => {
      if (entry.isIntersecting && entry.target.tagName === 'ARTICLE') {
        this.queueTweet(entry.target);
        this.intersectionObserver.unobserve(entry.target);
      }
    });
  }

  queueTweet(article) {
    if (this.processedTweets.has(article)) return;
    this.pendingTweets.push(article);
    this.scheduleBatchProcess();
  }

  scheduleBatchProcess() {
    if (this.debounceTimer) return;
    this.debounceTimer = setTimeout(() => {
      this.processBatch();
      this.debounceTimer = null;
    }, DEBOUNCE_MS);
  }

  processBatch() {
    const tweets = this.pendingTweets.splice(0, this.pendingTweets.length);
    tweets.forEach(article => {
      if (!this.processedTweets.has(article)) {
        this.processedTweets.add(article);
        this.processTweet(article);
      }
    });
  }

  /**
   * Run detection on a single tweet article element.
   * @param {HTMLElement} article
   */
  processTweet(article) {
    if (!this.config.enabled) return;

    const text = this.extractTweetText(article);
    if (!text || text.length < 50) return;

    const username = this.extractUsername(article);
    this.stats.tweetsScanned++;

    // Add manual report button to every tweet
    this.addReportButton(article, text, username);

    // Whitelisted accounts are never filtered
    if (username && this.whitelist.includes(username.toLowerCase())) return;

    // Blacklisted accounts are always filtered
    if (username && this.blacklist.includes(username.toLowerCase())) {
      this.stats.slopDetected++;
      this.flagTweet(article, username, {
        isSlop: true,
        confidence: 100,
        signals: ['Blacklisted account']
      });
      return;
    }

    const accountData = username ? this.accountScores[username] : null;
    const thresholdAdjustment = this.getThresholdAdjustment(accountData);
    const analysis = this.detector.analyze(text, thresholdAdjustment);

    if (username) this.updateAccountScore(username, analysis.isSlop);

    if (analysis.isSlop) {
      this.stats.slopDetected++;
      this.flagTweet(article, username, analysis);
    }
  }

  extractTweetText(article) {
    // Primary: look for language-tagged containers
    const textContainers = article.querySelectorAll('[lang]');
    for (const container of textContainers) {
      const text = container.textContent?.trim();
      if (text && text.length > 20) return text;
    }

    // Fallback: look for the main text area
    const divs = article.querySelectorAll('div[dir="auto"]');
    for (const div of divs) {
      const text = div.textContent?.trim();
      if (text && text.length > 50 && !text.includes('·')) return text;
    }

    return null;
  }

  extractUsername(article) {
    const links = article.querySelectorAll('a[href^="/"]');
    for (const link of links) {
      const href = link.getAttribute('href');
      // Username links are /username — exclude status, search, and hashtag URLs
      if (href && !href.includes('/status/') && !href.includes('/i/') &&
          !href.includes('/search') && !href.includes('/hashtag')) {
        const match = href.match(/^\/([a-zA-Z0-9_]+)$/);
        if (match && match[1].length > 0 && match[1].length <= 15) {
          return match[1].toLowerCase();
        }
      }
    }
    return null;
  }

  getThresholdAdjustment(accountData) {
    if (!accountData || accountData.confidence === 'low') return 0;

    // High-slop accounts: lower threshold (easier to flag)
    if (accountData.slopScore > 0.7) return -10;

    // Low-slop, high-confidence accounts: raise threshold (harder to flag)
    if (accountData.slopScore < 0.2 && accountData.confidence === 'high') return 10;

    return 0;
  }

  updateAccountScore(username, isSlop) {
    if (!this.accountScores[username]) {
      this.accountScores[username] = {
        tweetsAnalyzed: 0,
        slopDetected: 0,
        slopScore: 0,
        lastSeen: Date.now(),
        confidence: 'low'
      };
    }

    const account = this.accountScores[username];
    account.tweetsAnalyzed++;
    if (isSlop) account.slopDetected++;
    account.slopScore = account.slopDetected / account.tweetsAnalyzed;
    account.lastSeen = Date.now();

    if (account.tweetsAnalyzed >= 15) {
      account.confidence = 'high';
    } else if (account.tweetsAnalyzed >= 5) {
      account.confidence = 'medium';
    }
  }

  /**
   * Insert the collapsed detection card before the tweet container.
   * @param {HTMLElement} article
   * @param {string|null} username
   * @param {{ isSlop: boolean, confidence: number, signals: string[] }} analysis
   */
  flagTweet(article, username, analysis) {
    article.setAttribute('data-slop-detected', 'true');
    article.setAttribute('data-slop-confidence', analysis.confidence.toString());

    const container = this.findTweetContainer(article);
    if (!container) return;

    const card = this.createCollapsedCard(username, analysis, container);
    container.parentNode.insertBefore(card, container);

    if (this.config.displayMode === 'hidden') {
      card.style.display = 'none';
    }
  }

  findTweetContainer(article) {
    // Walk up to find the outermost single-child wrapper (the tweet cell)
    let current = article;
    while (current && current !== document.body) {
      if (current.parentElement?.children.length === 1) {
        current = current.parentElement;
      } else {
        break;
      }
    }
    return current;
  }

  createCollapsedCard(username, analysis, tweetContainer) {
    const card = document.createElement('div');
    card.className = 'slop-collapsed-card';
    card.setAttribute('data-slop-card', 'true');

    const accountInfo = username ? this.accountScores[username] : null;
    const accountBadge = accountInfo && accountInfo.confidence !== 'low' && accountInfo.slopScore > 0.5
      ? `<span class="slop-repeat-badge" title="This account frequently posts AI content">Repeat</span>`
      : '';

    card.innerHTML = `
      <div class="slop-card-content">
        <span class="slop-icon">🛑</span>
        <span class="slop-label">AI Content Detected</span>
        ${username ? `<span class="slop-username">@${username}</span>` : ''}
        ${accountBadge}
        <span class="slop-confidence">${analysis.confidence}% confidence</span>
        <button class="slop-expand-btn" title="Show tweet">Show</button>
      </div>
    `;

    // Show/Hide toggles the tweet container so the full cell appears/disappears
    const expandBtn = card.querySelector('.slop-expand-btn');
    expandBtn.addEventListener('click', () => {
      const isExpanded = card.classList.toggle('expanded');
      expandBtn.textContent = isExpanded ? 'Hide' : 'Show';
      tweetContainer.style.display = isExpanded ? '' : 'none';
    });

    // Initially hide the tweet
    tweetContainer.style.display = 'none';

    return card;
  }

  updateDisplayMode() {
    const cards = document.querySelectorAll('.slop-collapsed-card');
    cards.forEach(card => {
      card.style.display = this.config.displayMode === 'hidden' ? 'none' : '';
    });
  }

  async saveStats() {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      try {
        await chrome.storage.local.set({
          twitterStats: this.stats,
          accountScores: this.accountScores
        });
      } catch (e) {
        // Stats persistence is non-critical; ignore storage errors
      }
    }
  }

  debounce(fn, delay) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  /**
   * Append a manual "Report as AI" flag button to the tweet's action bar.
   * @param {HTMLElement} article
   * @param {string} text
   * @param {string|null} username
   */
  addReportButton(article, text, username) {
    if (article.querySelector('.slop-report-btn')) return;

    const btn = document.createElement('button');
    btn.className = 'slop-report-btn';
    btn.textContent = '🚩';
    btn.title = 'Report as AI-generated';

    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      e.preventDefault();
      await this.reportTweet(text, username, article);
      btn.textContent = '✓';
      btn.classList.add('reported');
      btn.title = 'Reported - thanks!';
    });

    const actionBar = article.querySelector('[role="group"]');
    if (actionBar) {
      actionBar.appendChild(btn);
    } else {
      // Fallback: absolute position in top-right corner of article
      article.style.position = 'relative';
      btn.style.position = 'absolute';
      btn.style.top = '8px';
      btn.style.right = '8px';
      article.appendChild(btn);
    }
  }

  /**
   * Save a user-flagged report to local storage and feed the flag back into
   * account reputation so future tweets from this account are easier to catch.
   * @param {string} text
   * @param {string|null} username
   */
  async reportTweet(text, username) {
    const analysis = this.detector.analyze(text);

    const report = {
      text,
      username: username || 'unknown',
      timestamp: Date.now(),
      url: window.location.href,
      currentAnalysis: {
        score: analysis.score,
        threshold: analysis.threshold,
        wasDetected: analysis.isSlop,
        signals: analysis.signals
      }
    };

    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const result = await chrome.storage.local.get(['reportedTweets']);
      const reports = result.reportedTweets || [];
      reports.push(report);
      if (reports.length > 100) reports.shift(); // keep last 100
      await chrome.storage.local.set({ reportedTweets: reports });
      console.log('[SlopStopper] Tweet reported:', report);
    }

    // User flagging counts as a positive detection for account reputation
    if (username && username !== 'unknown') {
      this.updateAccountScore(username, true);
    }
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.slopStopper = new TwitterSlopStopper();
  });
} else {
  window.slopStopper = new TwitterSlopStopper();
}
