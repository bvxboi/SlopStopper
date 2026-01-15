# Slop Stopper - Installation Guide

## Quick Start (5 minutes)

### Step 1: Load the Extension in Chrome

1. Open Chrome and navigate to: `chrome://extensions/`
2. Enable **Developer mode** (toggle in top right corner)
3. Click **"Load unpacked"**
4. Select the `slop-stopper` folder
5. You should see the 🛑 Slop Stopper extension appear!

### Step 2: Test It Out

1. Navigate to [Twitter/X](https://twitter.com) or [x.com](https://x.com)
2. Open the Chrome DevTools Console (F12 or Cmd+Option+J on Mac)
3. Look for the message: `🛑 Slop Stopper initialized`
4. Scroll through your feed and watch slop disappear!

### Step 3: Configure Settings

1. Click the 🛑 extension icon in your toolbar
2. Adjust sensitivity:
   - **Low**: Only removes obvious slop
   - **Medium**: Balanced (recommended)
   - **High**: Aggressive (may have false positives)
3. Click "Settings" for advanced options

## Testing the Detector

Open `test.html` in your browser to see how the detector analyzes different types of content:

```bash
# From the slop-stopper directory
open test.html
# or
python3 -m http.server 8000
# then visit http://localhost:8000/test.html
```

This shows real-time analysis of various tweet types with confidence scores and detection reasoning.

## Troubleshooting

### Extension Not Working?

1. Check that you're on twitter.com or x.com
2. Hard refresh the page (Cmd+Shift+R or Ctrl+Shift+R)
3. Check DevTools Console for errors
4. Make sure "Extension Enabled" is ON in the popup

### Not Catching Enough Slop?

- Increase sensitivity to "High" in settings
- Some sophisticated AI content may slip through

### Too Many False Positives?

- Decrease sensitivity to "Low"
- The extension uses heuristics, so some edge cases are expected

### Badge Not Showing Count?

- Enable "Show Stats Badge" in the popup
- Refresh Twitter to reset the count

## File Structure

```
slop-stopper/
├── manifest.json          # Extension configuration
├── detector.js            # Detection engine (patterns + scoring)
├── content.js            # Main script that runs on Twitter
├── content.css           # Minimal styling
├── background.js         # Badge updates
├── popup.html/js         # Extension popup UI
├── options.html/js       # Settings page
├── icons/                # Extension icons (16, 48, 128px)
└── test.html             # Testing page
```

## Customizing Detection

### Add Your Own Patterns

Edit `detector.js`:

```javascript
this.highConfidencePatterns = [
  /\byour custom pattern here\b/i,
  // ... existing patterns
];
```

### Adjust Scoring

In `detector.js`, modify the scoring logic:

```javascript
// High-confidence patterns worth 40 points each
if (highConfidenceMatches.length > 0) {
  score += highConfidenceMatches.length * 40; // Adjust this number
}
```

### Change Thresholds

In the `getThreshold()` function:

```javascript
switch (this.sensitivity) {
  case 'low':
    return 70;  // Change these numbers
  case 'medium':
    return 50;
  case 'high':
    return 35;
}
```

## Performance Notes

- **Fast**: Each tweet analyzed in < 5ms
- **Efficient**: Uses MutationObserver, minimal CPU usage
- **Private**: All processing happens locally in browser
- **No API calls**: Zero network requests

## Next Steps

1. Try different sensitivity settings
2. Report any false positives/negatives
3. Suggest new detection patterns
4. Contribute improvements!

## Support

Having issues? Check the console for debug logs:
```
🛑 Monitoring Twitter timeline
🛑 Processing X existing tweets
🛑 Slop detected and removed: {...}
```

Happy slop-free browsing! 🎉
