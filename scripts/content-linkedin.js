// Slop Stopper - LinkedIn Content Script
// Monitors the LinkedIn feed and flags AI-generated content

// --- Timing / observer constants ---
const SAVE_INTERVAL_MS       = 30000; // how often stats are persisted to storage
const DEBOUNCE_MS            = 500;   // mutation observer debounce
const OBSERVER_ROOT_MARGIN   = '100px'; // pre-load buffer for IntersectionObserver
const INIT_DELAY_MS          = 1500;  // wait for page to settle before first scan
const ACCOUNT_RETENTION_DAYS = 30;   // days before an unseen account is pruned

// Note: a manual "Report as AI" button is not yet implemented for LinkedIn.
// LinkedIn's feed DOM is more dynamic and there is no stable action-bar anchor
// equivalent to Twitter's [role="group"]. This is tracked for a future release.

class LinkedInSlopStopper {
  constructor() {
    this.detector = null;
    this.processedPosts = new WeakSet();
    this.intersectionObserver = null;
    this.pendingPosts = [];
    this.debounceTimer = null;
    this.accountScores = {};
    this.stats = {
      postsScanned: 0,
      slopDetected: 0,
      sessionStart: Date.now(),
      platform: 'linkedin'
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

    // Only process posts when they scroll into view
    this.intersectionObserver = new IntersectionObserver(
      (entries) => this.handleIntersection(entries),
      {
        root: null,
        rootMargin: OBSERVER_ROOT_MARGIN,
        threshold: 0.1
      }
    );

    this.observeNewPosts();

    const mutationObserver = new MutationObserver(
      this.debounce(() => this.observeNewPosts(), DEBOUNCE_MS)
    );

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  observeNewPosts() {
    const postSelectors = [
      '.feed-shared-update-v2',
      '.feed-shared-article',
      'div[data-id^="urn:li:activity"]',
      '.occludable-update'
    ];

    const posts = document.querySelectorAll(postSelectors.join(', '));
    posts.forEach(post => {
      if (!this.processedPosts.has(post)) {
        this.intersectionObserver.observe(post);
      }
    });
  }

  handleIntersection(entries) {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        this.queuePost(entry.target);
        this.intersectionObserver.unobserve(entry.target);
      }
    });
  }

  queuePost(post) {
    if (this.processedPosts.has(post)) return;
    this.pendingPosts.push(post);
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
    const posts = this.pendingPosts.splice(0, this.pendingPosts.length);
    posts.forEach(post => {
      if (!this.processedPosts.has(post)) {
        this.processedPosts.add(post);
        this.processPost(post);
      }
    });
  }

  /**
   * Run detection on a single LinkedIn post element.
   * @param {HTMLElement} post
   */
  processPost(post) {
    if (!this.config.enabled) return;

    const text = this.extractPostText(post);
    if (!text || text.length < 50) return;

    const username = this.extractUsername(post);
    this.stats.postsScanned++;

    // Whitelisted accounts are never filtered
    if (username && this.whitelist.includes(username.toLowerCase())) return;

    // Blacklisted accounts are always filtered
    if (username && this.blacklist.includes(username.toLowerCase())) {
      this.stats.slopDetected++;
      this.flagPost(post, username, {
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
      this.flagPost(post, username, analysis);
    }
  }

  extractPostText(post) {
    const textSelectors = [
      '.feed-shared-update-v2__description',
      '.feed-shared-text',
      '.feed-shared-inline-show-more-text',
      '.feed-shared-article__description',
      'span[dir="ltr"]'
    ];

    for (const selector of textSelectors) {
      const container = post.querySelector(selector);
      if (container) {
        const text = container.textContent?.trim();
        if (text && text.length > 50) return text;
      }
    }

    // Fallback: use all text content in the post element
    const allText = post.textContent?.trim();
    if (allText && allText.length > 100) return allText;

    return null;
  }

  extractUsername(post) {
    const profileLinkSelectors = [
      'a.app-aware-link[href*="/in/"]',
      'a[href*="/in/"]',
      '.feed-shared-actor__name a',
      '.update-components-actor__name a'
    ];

    for (const selector of profileLinkSelectors) {
      const link = post.querySelector(selector);
      if (link) {
        const href = link.getAttribute('href');
        if (href) {
          const match = href.match(/\/in\/([^\/\?]+)/);
          if (match && match[1]) return match[1].toLowerCase();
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
        tweetsAnalyzed: 0, // unified key shared with Twitter accounts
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
   * Insert the collapsed detection card before the post element.
   * @param {HTMLElement} post
   * @param {string|null} username
   * @param {{ isSlop: boolean, confidence: number, signals: string[] }} analysis
   */
  flagPost(post, username, analysis) {
    post.setAttribute('data-slop-detected', 'true');
    post.setAttribute('data-slop-confidence', analysis.confidence.toString());

    const card = this.createCollapsedCard(username, analysis, post);
    post.parentNode.insertBefore(card, post);

    if (this.config.displayMode === 'hidden') {
      card.style.display = 'none';
    }
  }

  createCollapsedCard(username, analysis, originalPost) {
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
        <button class="slop-expand-btn" title="Show post">Show</button>
      </div>
    `;

    const expandBtn = card.querySelector('.slop-expand-btn');
    expandBtn.addEventListener('click', () => {
      const isExpanded = card.classList.toggle('expanded');
      expandBtn.textContent = isExpanded ? 'Hide' : 'Show';
      originalPost.style.display = isExpanded ? '' : 'none';
    });

    // Initially hide the original post
    originalPost.style.display = 'none';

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
          linkedinStats: this.stats,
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
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.linkedInSlopStopper = new LinkedInSlopStopper();
  });
} else {
  window.linkedInSlopStopper = new LinkedInSlopStopper();
}
