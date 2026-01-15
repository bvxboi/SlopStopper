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

  // Load account scores
  const localData = await chrome.storage.local.get(['accountScores', 'stats']);
  if (localData.accountScores) {
    accountScores = localData.accountScores;
  }

  // Update UI
  updateUI();
  updateAccountsSummary();

  // Get stats from active tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && (tab.url.includes('twitter.com') || tab.url.includes('x.com'))) {
    try {
      chrome.tabs.sendMessage(tab.id, { action: 'getStats' }, (response) => {
        if (chrome.runtime.lastError) {
          // Tab might not have content script loaded
          return;
        }
        if (response) {
          updateStats(response);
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
  document.getElementById('tweetsScanned').textContent = (stats.tweetsScanned || 0).toLocaleString();
  document.getElementById('slopRemoved').textContent = (stats.slopDetected || 0).toLocaleString();

  // Calculate session time
  const sessionStart = stats.sessionStart || Date.now();
  const sessionMinutes = Math.floor((Date.now() - sessionStart) / 60000);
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
