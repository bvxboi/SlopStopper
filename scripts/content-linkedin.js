// Slop Stopper - LinkedIn Content Script
// Monitors LinkedIn feed and flags AI-generated content using compliant methods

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

    // Initial scan with delay to let page settle
    setTimeout(() => this.setupObserver(), 1500);

    // Listen for config updates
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

    // Listen for messages from popup
    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'getStats') {
          sendResponse({ ...this.stats, accountScores: this.accountScores });
        }
        return true;
      });
    }

    // Save stats periodically
    setInterval(() => this.saveStats(), 30000);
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
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    for (const username of Object.keys(this.accountScores)) {
      if (this.accountScores[username].lastSeen < thirtyDaysAgo) {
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

    // Use IntersectionObserver - only process posts when visible
    this.intersectionObserver = new IntersectionObserver(
      (entries) => this.handleIntersection(entries),
      {
        root: null,
        rootMargin: '100px',
        threshold: 0.1
      }
    );

    // Observe existing posts
    this.observeNewPosts();

    // Use MutationObserver to detect new posts
    const mutationObserver = new MutationObserver(
      this.debounce(() => this.observeNewPosts(), 500)
    );

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  observeNewPosts() {
    // LinkedIn post selectors - targeting feed posts and article posts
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
    }, 500);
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

  processPost(post) {
    if (!this.config.enabled) return;

    const text = this.extractPostText(post);
    if (!text || text.length < 50) return;

    const username = this.extractUsername(post);
    this.stats.postsScanned++;

    // Check whitelist - skip if whitelisted
    if (username && this.whitelist.includes(username.toLowerCase())) {
      return;
    }

    // Check blacklist - always flag if blacklisted
    if (username && this.blacklist.includes(username.toLowerCase())) {
      this.stats.slopDetected++;
      this.flagPost(post, username, {
        isSlop: true,
        confidence: 100,
        signals: ['Blacklisted account']
      });
      return;
    }

    // Get account reputation adjustment
    const accountData = username ? this.accountScores[username] : null;
    const thresholdAdjustment = this.getThresholdAdjustment(accountData);

    // Analyze with account context
    const analysis = this.detector.analyze(text, thresholdAdjustment);

    // Update account tracking
    if (username) {
      this.updateAccountScore(username, analysis.isSlop);
    }

    if (analysis.isSlop) {
      this.stats.slopDetected++;
      this.flagPost(post, username, analysis);
    }
  }

  extractPostText(post) {
    // LinkedIn post text containers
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
        if (text && text.length > 50) {
          return text;
        }
      }
    }

    // Fallback: get all text content
    const allText = post.textContent?.trim();
    if (allText && allText.length > 100) {
      return allText;
    }

    return null;
  }

  extractUsername(post) {
    // Look for profile links in LinkedIn posts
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
          // Extract username from /in/username or /in/username/
          const match = href.match(/\/in\/([^\/\?]+)/);
          if (match && match[1]) {
            return match[1].toLowerCase();
          }
        }
      }
    }

    return null;
  }

  getThresholdAdjustment(accountData) {
    if (!accountData || accountData.confidence === 'low') {
      return 0;
    }

    // High slop accounts get stricter threshold
    if (accountData.slopScore > 0.7) {
      return -10;
    }

    // Low slop accounts get lenient threshold
    if (accountData.slopScore < 0.2 && accountData.confidence === 'high') {
      return 10;
    }

    return 0;
  }

  updateAccountScore(username, isSlop) {
    if (!this.accountScores[username]) {
      this.accountScores[username] = {
        postsAnalyzed: 0,
        slopDetected: 0,
        slopScore: 0,
        lastSeen: Date.now(),
        confidence: 'low'
      };
    }

    const account = this.accountScores[username];
    account.postsAnalyzed++;
    if (isSlop) {
      account.slopDetected++;
    }
    account.slopScore = account.slopDetected / account.postsAnalyzed;
    account.lastSeen = Date.now();

    // Update confidence level
    if (account.postsAnalyzed >= 15) {
      account.confidence = 'high';
    } else if (account.postsAnalyzed >= 5) {
      account.confidence = 'medium';
    }
  }

  flagPost(post, username, analysis) {
    // Mark the post as detected
    post.setAttribute('data-slop-detected', 'true');
    post.setAttribute('data-slop-confidence', analysis.confidence.toString());

    // Find the container
    const container = post;

    // Create collapsed card
    const card = this.createCollapsedCard(username, analysis, post);
    container.parentNode.insertBefore(card, container);

    // Apply display mode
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

    // Handle expand/collapse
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
      if (this.config.displayMode === 'hidden') {
        card.style.display = 'none';
      } else {
        card.style.display = '';
      }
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
        // Silently fail - not critical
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
