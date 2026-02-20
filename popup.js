// Popup script

// Default stats shapes used when no stored data exists yet
const DEFAULT_TWITTER_STATS  = { tweetsScanned: 0, slopDetected: 0, sessionStart: Date.now() };
const DEFAULT_LINKEDIN_STATS = { postsScanned: 0,  slopDetected: 0, sessionStart: Date.now() };

let settings = {
  enabled: true,
  sensitivity: 'medium',
  showStats: true
};

let accountScores = {};

// Load settings and stats
async function loadData() {
  // config is the source of truth for enabled/sensitivity (content scripts read from it)
  const stored = await chrome.storage.sync.get(['config', 'showStats']);
  if (stored.config) {
    settings.enabled    = stored.config.enabled    ?? settings.enabled;
    settings.sensitivity = stored.config.sensitivity ?? settings.sensitivity;
  }
  if (stored.showStats !== undefined) {
    settings.showStats = stored.showStats;
  }

  // Load stored stats and account scores
  const localData = await chrome.storage.local.get(['accountScores', 'twitterStats', 'linkedinStats']);
  if (localData.accountScores) {
    accountScores = localData.accountScores;
  }

  updateUI();
  updateStats({
    twitterStats:  localData.twitterStats  || DEFAULT_TWITTER_STATS,
    linkedinStats: localData.linkedinStats || DEFAULT_LINKEDIN_STATS
  });
  updateAccountsSummary();

  // Try to get live stats from the active tab if it's a supported platform
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url && (tab.url.includes('twitter.com') || tab.url.includes('x.com') || tab.url.includes('linkedin.com'))) {
    try {
      chrome.tabs.sendMessage(tab.id, { action: 'getStats' }, (response) => {
        if (chrome.runtime.lastError) return; // content script not loaded — expected on fresh tabs

        if (response) {
          if (response.platform === 'twitter') {
            updateStats({
              twitterStats:  response,
              linkedinStats: localData.linkedinStats || DEFAULT_LINKEDIN_STATS
            });
          } else if (response.platform === 'linkedin') {
            updateStats({
              twitterStats:  localData.twitterStats || DEFAULT_TWITTER_STATS,
              linkedinStats: response
            });
          }
          if (response.accountScores) {
            accountScores = response.accountScores;
            updateAccountsSummary();
          }
        }
      });
    } catch (e) {
      console.warn('[SlopStopper] Could not reach content script in active tab:', e);
    }
  }
}

function updateUI() {
  document.getElementById('enabledToggle').classList.toggle('active', settings.enabled);
  document.getElementById('statsToggle').classList.toggle('active', settings.showStats);
  document.getElementById('sensitivity').value = settings.sensitivity;
}

function updateStats(stats) {
  const twitterStats  = stats.twitterStats  || DEFAULT_TWITTER_STATS;
  const linkedinStats = stats.linkedinStats || DEFAULT_LINKEDIN_STATS;

  document.getElementById('tweetsScanned').textContent = (twitterStats.tweetsScanned || 0).toLocaleString();
  document.getElementById('postsScanned').textContent  = (linkedinStats.postsScanned  || 0).toLocaleString();

  const totalSlop = (twitterStats.slopDetected || 0) + (linkedinStats.slopDetected || 0);
  document.getElementById('slopRemoved').textContent = totalSlop.toLocaleString();

  // Use the earlier session start across both platforms
  const earliestStart = Math.min(
    twitterStats.sessionStart  || Date.now(),
    linkedinStats.sessionStart || Date.now()
  );
  const sessionMinutes = Math.floor((Date.now() - earliestStart) / 60000);
  document.getElementById('sessionTime').textContent =
    sessionMinutes < 60
      ? `${sessionMinutes}m`
      : `${Math.floor(sessionMinutes / 60)}h ${sessionMinutes % 60}m`;
}

function updateAccountsSummary() {
  const summary       = document.getElementById('accountsSummary');
  const countEl       = document.getElementById('accountsCount');
  const topAccountsEl = document.getElementById('topAccounts');

  // Only show accounts with medium/high confidence and meaningful slop score
  const flaggedAccounts = Object.entries(accountScores)
    .filter(([_, data]) => data.confidence !== 'low' && data.slopScore > 0.3)
    .sort((a, b) => b[1].slopScore - a[1].slopScore);

  if (flaggedAccounts.length === 0) {
    summary.style.display = 'none';
    return;
  }

  summary.style.display = 'block';
  countEl.textContent = flaggedAccounts.length;

  const topThree = flaggedAccounts.slice(0, 3);
  topAccountsEl.innerHTML = topThree.map(([username, data]) => {
    const scorePercent = Math.round(data.slopScore * 100);
    const scoreClass   = data.slopScore > 0.7 ? 'high' : 'medium';
    return `
      <div class="account-item">
        <span class="account-name">@${username}</span>
        <span class="account-score ${scoreClass}">${scorePercent}% AI</span>
      </div>
    `;
  }).join('');
}

// Event listeners
document.getElementById('enabledToggle').addEventListener('click', async () => {
  settings.enabled = !settings.enabled;
  // config is the source of truth — content scripts listen for changes.config
  await chrome.storage.sync.set({
    config: { enabled: settings.enabled, sensitivity: settings.sensitivity }
  });
  updateUI();
});

document.getElementById('statsToggle').addEventListener('click', async () => {
  settings.showStats = !settings.showStats;
  await chrome.storage.sync.set({ showStats: settings.showStats });
  updateUI();
});

document.getElementById('sensitivity').addEventListener('change', async (e) => {
  settings.sensitivity = e.target.value;
  await chrome.storage.sync.set({
    config: { enabled: settings.enabled, sensitivity: settings.sensitivity }
  });
});

document.getElementById('openOptions').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

document.getElementById('viewAllAccounts').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

// Initialize and refresh every 3 seconds while popup is open
loadData();
setInterval(loadData, 3000);
