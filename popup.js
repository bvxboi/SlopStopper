// Popup script

let settings = {
  enabled: true,
  sensitivity: 'medium',
  showStats: true
};

let accountScores = {};

// Load settings and stats
async function loadData() {
  // Load settings
  const stored = await chrome.storage.sync.get(['enabled', 'sensitivity', 'showStats']);
  settings = { ...settings, ...stored };

  // Load account scores and stored stats
  const localData = await chrome.storage.local.get(['accountScores', 'twitterStats', 'linkedinStats']);
  if (localData.accountScores) {
    accountScores = localData.accountScores;
  }

  // Update UI with stored stats first
  updateStats({
    twitterStats: localData.twitterStats || { tweetsScanned: 0, slopDetected: 0, sessionStart: Date.now() },
    linkedinStats: localData.linkedinStats || { postsScanned: 0, slopDetected: 0, sessionStart: Date.now() }
  });
  updateAccountsSummary();

  // Get stats from active tab if on Twitter or LinkedIn
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.url && (tab.url.includes('twitter.com') || tab.url.includes('x.com') || tab.url.includes('linkedin.com'))) {
    try {
      chrome.tabs.sendMessage(tab.id, { action: 'getStats' }, (response) => {
        if (chrome.runtime.lastError) {
          // Tab might not have content script loaded
          return;
        }
        if (response) {
          // Merge live stats with stored stats
          if (response.platform === 'twitter') {
            updateStats({
              twitterStats: response,
              linkedinStats: localData.linkedinStats || { postsScanned: 0, slopDetected: 0, sessionStart: Date.now() }
            });
          } else if (response.platform === 'linkedin') {
            updateStats({
              twitterStats: localData.twitterStats || { tweetsScanned: 0, slopDetected: 0, sessionStart: Date.now() },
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
      // Ignore errors when tab doesn't have content script
    }
  }
}

function updateUI() {
  // Update toggles
  const enabledToggle = document.getElementById('enabledToggle');
  enabledToggle.classList.toggle('active', settings.enabled);

  const statsToggle = document.getElementById('statsToggle');
  statsToggle.classList.toggle('active', settings.showStats);

  // Update sensitivity
  document.getElementById('sensitivity').value = settings.sensitivity;
}

function updateStats(stats) {
  const twitterStats = stats.twitterStats || { tweetsScanned: 0, slopDetected: 0, sessionStart: Date.now() };
  const linkedinStats = stats.linkedinStats || { postsScanned: 0, slopDetected: 0, sessionStart: Date.now() };

  document.getElementById('tweetsScanned').textContent = (twitterStats.tweetsScanned || 0).toLocaleString();
  document.getElementById('postsScanned').textContent = (linkedinStats.postsScanned || 0).toLocaleString();

  const totalSlop = (twitterStats.slopDetected || 0) + (linkedinStats.slopDetected || 0);
  document.getElementById('slopRemoved').textContent = totalSlop.toLocaleString();

  // Calculate session time using the earliest session start
  const earliestStart = Math.min(twitterStats.sessionStart || Date.now(), linkedinStats.sessionStart || Date.now());
  const sessionMinutes = Math.floor((Date.now() - earliestStart) / 60000);
  document.getElementById('sessionTime').textContent =
    sessionMinutes < 60 ? `${sessionMinutes}m` : `${Math.floor(sessionMinutes / 60)}h ${sessionMinutes % 60}m`;
}

function updateAccountsSummary() {
  const summary = document.getElementById('accountsSummary');
  const countEl = document.getElementById('accountsCount');
  const topAccountsEl = document.getElementById('topAccounts');

  // Filter to accounts with medium or high confidence and sort by slop score
  const flaggedAccounts = Object.entries(accountScores)
    .filter(([_, data]) => data.confidence !== 'low' && data.slopScore > 0.3)
    .sort((a, b) => b[1].slopScore - a[1].slopScore);

  if (flaggedAccounts.length === 0) {
    summary.style.display = 'none';
    return;
  }

  summary.style.display = 'block';
  countEl.textContent = flaggedAccounts.length;

  // Show top 3
  const topThree = flaggedAccounts.slice(0, 3);
  topAccountsEl.innerHTML = topThree.map(([username, data]) => {
    const scorePercent = Math.round(data.slopScore * 100);
    const scoreClass = data.slopScore > 0.7 ? 'high' : 'medium';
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
  await chrome.storage.sync.set({
    enabled: settings.enabled,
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
    sensitivity: settings.sensitivity,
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

// Initialize
loadData();

// Refresh stats every 3 seconds while popup is open
setInterval(loadData, 3000);
