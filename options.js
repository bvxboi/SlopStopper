// Options page script

const defaultSettings = {
  enabled: true,
  sensitivity: 'medium',
  showStats: true,
  displayMode: 'collapsed',
  totalScanned: 0,
  totalRemoved: 0,
  whitelist: [],
  blacklist: []
};

let settings = { ...defaultSettings };
let accountScores = {};

// Load settings and account data
async function loadSettings() {
  const stored = await chrome.storage.sync.get(Object.keys(defaultSettings));
  settings = { ...defaultSettings, ...stored };

  const localData = await chrome.storage.local.get(['accountScores', 'stats']);
  if (localData.accountScores) {
    accountScores = localData.accountScores;
  }
  if (localData.stats) {
    settings.totalScanned = localData.stats.tweetsScanned || settings.totalScanned;
    settings.totalRemoved = localData.stats.slopDetected || settings.totalRemoved;
  }

  updateUI();
  renderAccountsList();
  renderWhitelist();
  renderBlacklist();
}

function updateUI() {
  document.getElementById('enabled').checked = settings.enabled;
  document.getElementById('sensitivity').value = settings.sensitivity;
  document.getElementById('showStats').checked = settings.showStats;
  document.getElementById('displayMode').value = settings.displayMode;

  // Update stats
  document.getElementById('totalScanned').textContent = settings.totalScanned.toLocaleString();
  document.getElementById('totalRemoved').textContent = settings.totalRemoved.toLocaleString();

  const filterRate = settings.totalScanned > 0
    ? ((settings.totalRemoved / settings.totalScanned) * 100).toFixed(1)
    : 0;
  document.getElementById('filterRate').textContent = `${filterRate}%`;
}

function renderAccountsList() {
  const container = document.getElementById('accountsList');
  const accounts = Object.entries(accountScores)
    .filter(([_, data]) => data.confidence !== 'low')
    .sort((a, b) => b[1].slopScore - a[1].slopScore);

  if (accounts.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📊</div>
        <p>No accounts tracked yet</p>
        <p style="font-size: 12px;">Browse Twitter to start building account reputation data</p>
      </div>
    `;
    return;
  }

  const tableHTML = `
    <table class="accounts-table">
      <thead>
        <tr>
          <th>Account</th>
          <th>AI Score</th>
          <th>Tweets Analyzed</th>
          <th>Confidence</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${accounts.map(([username, data]) => {
          const scoreClass = data.slopScore > 0.7 ? 'score-high' :
                            data.slopScore > 0.4 ? 'score-medium' : 'score-low';
          const scorePercent = Math.round(data.slopScore * 100);
          return `
            <tr>
              <td><a href="https://twitter.com/${username}" target="_blank" style="color: #1da1f2;">@${username}</a></td>
              <td><span class="score-badge ${scoreClass}">${scorePercent}%</span></td>
              <td>${data.tweetsAnalyzed}</td>
              <td><span class="confidence-badge">${data.confidence}</span></td>
              <td>
                <button class="action-btn whitelist" data-action="whitelist" data-username="${username}">Whitelist</button>
                <button class="action-btn blacklist" data-action="blacklist" data-username="${username}">Blacklist</button>
              </td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  `;

  container.innerHTML = tableHTML;

  // Add event listeners for action buttons
  container.querySelectorAll('.action-btn').forEach(btn => {
    btn.addEventListener('click', handleAccountAction);
  });
}

function renderWhitelist() {
  const container = document.getElementById('whitelistList');
  if (!settings.whitelist || settings.whitelist.length === 0) {
    container.innerHTML = '<p style="color: #8899a6; font-size: 13px;">No whitelisted accounts</p>';
    return;
  }

  container.innerHTML = settings.whitelist.map(username => `
    <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px; background: rgba(72, 187, 120, 0.1); border-radius: 4px; margin-bottom: 5px;">
      <span style="color: #68d391;">@${username}</span>
      <button class="action-btn" data-remove="whitelist" data-username="${username}">Remove</button>
    </div>
  `).join('');

  container.querySelectorAll('[data-remove="whitelist"]').forEach(btn => {
    btn.addEventListener('click', () => removeFromList('whitelist', btn.dataset.username));
  });
}

function renderBlacklist() {
  const container = document.getElementById('blacklistList');
  if (!settings.blacklist || settings.blacklist.length === 0) {
    container.innerHTML = '<p style="color: #8899a6; font-size: 13px;">No blacklisted accounts</p>';
    return;
  }

  container.innerHTML = settings.blacklist.map(username => `
    <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px; background: rgba(229, 62, 62, 0.1); border-radius: 4px; margin-bottom: 5px;">
      <span style="color: #fc8181;">@${username}</span>
      <button class="action-btn" data-remove="blacklist" data-username="${username}">Remove</button>
    </div>
  `).join('');

  container.querySelectorAll('[data-remove="blacklist"]').forEach(btn => {
    btn.addEventListener('click', () => removeFromList('blacklist', btn.dataset.username));
  });
}

function handleAccountAction(e) {
  const action = e.target.dataset.action;
  const username = e.target.dataset.username;

  if (action === 'whitelist') {
    addToList('whitelist', username);
  } else if (action === 'blacklist') {
    addToList('blacklist', username);
  }
}

async function addToList(listType, username) {
  const normalizedUsername = username.toLowerCase().replace('@', '');

  if (!settings[listType]) {
    settings[listType] = [];
  }

  // Remove from the other list if present
  const otherList = listType === 'whitelist' ? 'blacklist' : 'whitelist';
  settings[otherList] = (settings[otherList] || []).filter(u => u !== normalizedUsername);

  if (!settings[listType].includes(normalizedUsername)) {
    settings[listType].push(normalizedUsername);
  }

  await chrome.storage.sync.set({
    whitelist: settings.whitelist,
    blacklist: settings.blacklist
  });

  renderWhitelist();
  renderBlacklist();
  showAlert('Account added to ' + listType);
}

async function removeFromList(listType, username) {
  settings[listType] = (settings[listType] || []).filter(u => u !== username);
  await chrome.storage.sync.set({ [listType]: settings[listType] });

  if (listType === 'whitelist') {
    renderWhitelist();
  } else {
    renderBlacklist();
  }
}

async function saveSettings() {
  settings.enabled = document.getElementById('enabled').checked;
  settings.sensitivity = document.getElementById('sensitivity').value;
  settings.showStats = document.getElementById('showStats').checked;
  settings.displayMode = document.getElementById('displayMode').value;

  await chrome.storage.sync.set({
    enabled: settings.enabled,
    sensitivity: settings.sensitivity,
    showStats: settings.showStats,
    displayMode: settings.displayMode,
    config: {
      enabled: settings.enabled,
      sensitivity: settings.sensitivity,
      displayMode: settings.displayMode
    }
  });

  showAlert('Settings saved successfully!');
}

function showAlert(message) {
  const alert = document.getElementById('saveAlert');
  alert.textContent = message;
  alert.style.display = 'block';
  setTimeout(() => {
    alert.style.display = 'none';
  }, 3000);
}

async function resetSettings() {
  if (confirm('Reset all settings to defaults? This will not clear statistics or account data.')) {
    settings = {
      ...defaultSettings,
      totalScanned: settings.totalScanned,
      totalRemoved: settings.totalRemoved,
      whitelist: settings.whitelist,
      blacklist: settings.blacklist
    };
    await chrome.storage.sync.set(settings);
    updateUI();
  }
}

async function resetStats() {
  if (confirm('Clear all statistics? This cannot be undone.')) {
    settings.totalScanned = 0;
    settings.totalRemoved = 0;
    await chrome.storage.sync.set({
      totalScanned: 0,
      totalRemoved: 0
    });
    await chrome.storage.local.set({
      stats: { tweetsScanned: 0, slopDetected: 0, sessionStart: Date.now() }
    });
    updateUI();
  }
}

async function clearAccountData() {
  if (confirm('Clear all account reputation data? This will reset all tracked accounts and cannot be undone.')) {
    accountScores = {};
    await chrome.storage.local.set({ accountScores: {} });
    renderAccountsList();
    showAlert('Account data cleared');
  }
}

// Tab switching
function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      // Update button states
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Show/hide tab content
      const tabName = btn.dataset.tab;
      document.getElementById('flaggedTab').style.display = tabName === 'flagged' ? 'block' : 'none';
      document.getElementById('whitelistTab').style.display = tabName === 'whitelist' ? 'block' : 'none';
      document.getElementById('blacklistTab').style.display = tabName === 'blacklist' ? 'block' : 'none';
    });
  });
}

// Event listeners
document.getElementById('saveButton').addEventListener('click', saveSettings);
document.getElementById('resetButton').addEventListener('click', resetSettings);
document.getElementById('resetStats').addEventListener('click', resetStats);
document.getElementById('clearAccountData').addEventListener('click', clearAccountData);

document.getElementById('addWhitelist').addEventListener('click', () => {
  const input = document.getElementById('whitelistInput');
  if (input.value.trim()) {
    addToList('whitelist', input.value.trim());
    input.value = '';
  }
});

document.getElementById('addBlacklist').addEventListener('click', () => {
  const input = document.getElementById('blacklistInput');
  if (input.value.trim()) {
    addToList('blacklist', input.value.trim());
    input.value = '';
  }
});

document.getElementById('exportData').addEventListener('click', () => {
  // Export account data as JSON
  const exportData = {
    accountScores,
    whitelist: settings.whitelist,
    blacklist: settings.blacklist,
    stats: {
      totalScanned: settings.totalScanned,
      totalRemoved: settings.totalRemoved
    },
    exportedAt: new Date().toISOString()
  };

  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `slop-stopper-data-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

// Auto-save on change
document.getElementById('enabled').addEventListener('change', saveSettings);
document.getElementById('sensitivity').addEventListener('change', saveSettings);
document.getElementById('showStats').addEventListener('change', saveSettings);
document.getElementById('displayMode').addEventListener('change', saveSettings);

// Initialize
setupTabs();
loadSettings();
