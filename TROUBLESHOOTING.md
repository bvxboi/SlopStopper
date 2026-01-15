# Troubleshooting Guide

## Common Issues and Solutions

### Extension Not Loading

**Problem**: Extension doesn't appear in Chrome after loading

**Solutions**:
1. Verify Developer Mode is enabled in `chrome://extensions/`
2. Check that you selected the correct folder (should contain `manifest.json`)
3. Look for errors in the extensions page (red error messages)
4. Try Chrome version 88+ (Manifest V3 requirement)
5. Reload the extension (click refresh icon)

**Check**:
- Open `chrome://extensions/`
- Find "Slop Stopper" in the list
- Look for any error messages
- Ensure toggle switch is ON

---

### Not Detecting AI Content

**Problem**: Obvious AI-generated tweets are not being removed

**Diagnostic Steps**:
1. Open test.html and verify detector works there
2. Check extension is enabled (click icon, verify toggle is on)
3. Check sensitivity level (try High)
4. Open Console (F12) on Twitter and look for logs

**Solutions**:
- Increase sensitivity to High
- Add custom patterns for missed content
- Verify tweets are actually loading (check Network tab)
- Make sure you're on twitter.com or x.com

**Debug**:
```javascript
// In Console on Twitter page
console.log(window.slopStopper); // Should show the extension object
```

---

### Removing Too Much Content

**Problem**: Human-written tweets are being removed (false positives)

**Solutions**:
1. Lower sensitivity to Low
2. Remove custom patterns (Settings → Clear patterns)
3. Review what patterns are triggering (check Console logs)
4. Whitelist specific accounts (feature coming in v1.1)

**Temporary Fix**:
- Disable extension temporarily when browsing specific accounts
- Use Low sensitivity and only add very specific custom patterns

---

### Twitter Feed Issues

**Problem**: Twitter feed broken, tweets not loading, layout issues

**Cause**: Twitter frequently changes their DOM structure

**Quick Fix**:
1. Disable Slop Stopper
2. Reload Twitter
3. Report the issue with Chrome Console errors

**Long-term Solution**:
- Need to update selectors in `content.js`
- Check for extension updates
- Report issue with current Twitter DOM structure

**Check for DOM Changes**:
```javascript
// In Console on Twitter
document.querySelectorAll('[data-testid="tweet"]').length
// Should show number of tweets visible
```

---

### Performance Issues

**Problem**: Twitter scrolling is laggy or slow

**Solutions**:
1. Close other tabs to free up memory
2. Disable other extensions temporarily
3. Check CPU usage (Task Manager)
4. Clear browser cache

**Check Resource Usage**:
- Open Chrome Task Manager (Shift+Esc)
- Look for "Extension: Slop Stopper"
- Memory should be <50MB
- CPU should be <5% when idle

**If High Resource Usage**:
- Disable extension
- Report issue with details
- May need performance optimizations

---

### Stats Not Updating

**Problem**: Stats in popup show 0 or don't change

**Solutions**:
1. Reload Twitter page
2. Clear extension storage (Settings → Reset Statistics)
3. Check browser console for errors
4. Verify tweets are being analyzed (check Console logs)

**Manual Reset**:
```javascript
// In Console on Twitter
chrome.storage.local.clear();
location.reload();
```

---

### Pattern Matching Issues

**Problem**: Custom patterns not working or causing errors

**Common Mistakes**:
- Forgetting to escape special regex characters
- Using invalid regex syntax
- Patterns too broad (matching everything)

**Validate Your Patterns**:
```javascript
// Test pattern before adding
const pattern = /your-pattern-here/i;
const testText = "sample tweet text";
console.log(pattern.test(testText)); // true or false
```

**Safe Pattern Tips**:
- Use word boundaries: `\b` at start/end
- Escape special chars: `\.`, `\?`, `\$`
- Test on test.html first
- Start specific, broaden if needed

---

### Extension Update Issues

**Problem**: Updated extension but changes not applying

**Solutions**:
1. Click reload icon in `chrome://extensions/`
2. Close all Twitter tabs
3. Reopen Twitter
4. Clear browser cache if still not working

**Force Reload**:
1. Go to `chrome://extensions/`
2. Toggle extension OFF then ON
3. Or click Remove → Load Unpacked again

---

## Error Messages

### "Detector not initialized"
**Cause**: Content script failed to load detector
**Fix**: Reload extension, check manifest.json includes scripts/detector.js

### "Cannot read property of undefined"
**Cause**: Twitter DOM structure changed
**Fix**: Wait for extension update with new selectors

### "Invalid regex pattern"
**Cause**: Custom pattern has syntax error
**Fix**: Check pattern syntax, test in test.html first

### "Storage quota exceeded"
**Cause**: Too much data stored (unlikely)
**Fix**: Reset statistics in Settings

---

## Browser Compatibility

### Chrome/Edge
✅ Fully supported (v88+)

### Firefox
⚠️ Not yet supported (need to port to Firefox extensions)
- Coming in v1.2

### Safari
⚠️ Not yet supported
- Would require significant porting work
- Low priority for MVP

### Brave
✅ Should work (Chromium-based)
- Same as Chrome installation

---

## Reporting Issues

When reporting issues, please include:

1. **Browser**: Version and type
2. **Extension Version**: Found in popup footer
3. **Steps to Reproduce**: Exact steps to cause issue
4. **Expected vs Actual**: What should happen vs what happens
5. **Console Errors**: Any errors from F12 Console
6. **Screenshot**: If UI-related
7. **Settings**: Sensitivity level, custom patterns (if relevant)

**Template**:
```
Browser: Chrome 120.0.6099.109
Extension: Slop Stopper v1.0.0
Sensitivity: Medium

Issue: Extension removes all tweets

Steps:
1. Load Twitter
2. Extension activates
3. All tweets disappear immediately

Console Error:
TypeError: Cannot read property 'textContent' of null
  at extractTweetText (content.js:234)

Settings: No custom patterns
```

---

## Getting Help

1. Check this troubleshooting guide
2. Review README.md for detailed documentation  
3. Test detector on test.html to isolate issue
4. Check Console (F12) for errors
5. Try with all other extensions disabled
6. Open an issue on GitHub with details

---

## Known Limitations

These are not bugs, just current MVP limitations:

- **English Only**: Detection optimized for English
- **Twitter Only**: Other platforms not yet supported  
- **Heuristic Based**: No ML model yet (v2.0)
- **False Positives**: ~5-10% of human tweets flagged
- **False Negatives**: ~10-20% of AI tweets missed
- **DOM Dependent**: Breaks when Twitter changes structure

---

## Debug Mode

Enable verbose logging:

```javascript
// In Console on Twitter
localStorage.setItem('slopStopperDebug', 'true');
location.reload();
```

This will log:
- Every tweet analyzed
- Detection scores and signals
- Performance metrics
- DOM mutations

**Disable**:
```javascript
localStorage.removeItem('slopStopperDebug');
location.reload();
```

---

## Performance Tips

**For Best Performance**:
- Use Medium sensitivity (good balance)
- Limit custom patterns to <10
- Close unused tabs
- Disable when not needed (toggle in popup)
- Clear statistics periodically

**If Still Slow**:
- Check other extensions
- Update Chrome
- Restart browser
- Disable hardware acceleration (if needed)

---

## Still Having Issues?

If nothing here helps:
1. Disable extension
2. Clear all browser data for twitter.com
3. Reinstall extension
4. Test with fresh profile
5. Report issue with full details

Most issues are either:
- Twitter DOM changes (wait for update)
- Invalid custom patterns (remove them)
- Browser compatibility (check version)
- Other extension conflicts (disable others)

Good luck stopping the slop! 🛑
