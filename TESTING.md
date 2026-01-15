# Testing Guide for Slop Stopper

## Unit Testing the Detector

### Run the Test Suite

Open `test.html` in your browser to see the detector analyze 8 different tweet types:

1. Classic AI Slop (should detect)
2. Human Tweet (should NOT detect)
3. Subtle AI (should detect)
4. Borderline content (may vary)
5. Em Dash Abuse (should detect)
6. Human Technical (should NOT detect)
7. Corporate Slop (should detect)
8. Casual Human (should NOT detect)

### Manual Testing Examples

Create your own test tweets in the test.html file:

```javascript
// HIGH confidence slop - should always catch
"In today's digital landscape, it's important to note that we must delve into..."

// MEDIUM confidence - should catch on medium/high sensitivity
"Here are some key takeaways: 1. Leverage synergy 2. Optimize workflow..."

// LOW confidence - human-like
"just had the best coffee ever. literally life changing"
```

## Integration Testing on Twitter

### Phase 1: Basic Functionality
1. Load extension
2. Navigate to twitter.com
3. Open DevTools Console
4. Verify message: `🛑 Slop Stopper initialized`
5. Verify message: `🛑 Monitoring Twitter timeline`
6. Verify message: `🛑 Processing X existing tweets`

### Phase 2: Detection Testing
1. Scroll through your feed
2. Look for tweets being removed
3. Check console for: `🛑 Slop detected and removed:`
4. Verify stats in popup match console logs
5. Test all three sensitivity levels

### Phase 3: UI Testing
1. **Popup:**
   - Click extension icon
   - Verify stats display correctly
   - Toggle sensitivity and refresh page
   - Toggle "Show Stats Badge"
   - Verify badge updates

2. **Options Page:**
   - Click "Settings" in popup
   - Verify all settings load correctly
   - Change settings and save
   - Verify settings persist after refresh

### Phase 4: Edge Cases
1. Navigate to non-Twitter page → Verify extension doesn't interfere
2. Open multiple Twitter tabs → Verify each works independently
3. Disable extension → Verify tweets no longer removed
4. Re-enable → Verify functionality returns
5. Hard refresh (Cmd+Shift+R) → Verify clean initialization

## Performance Testing

### Memory Leak Test
1. Open Twitter with DevTools Memory tab
2. Take heap snapshot
3. Scroll through 500+ tweets
4. Take another heap snapshot
5. Compare: Should see < 20MB increase

### CPU Usage Test
1. Open Twitter with DevTools Performance tab
2. Start recording
3. Scroll through feed for 30 seconds
4. Stop recording
5. Verify: Script execution should be < 1% of total time

### Speed Test
1. Open Console
2. Add timing logs to content.js:
```javascript
const start = performance.now();
const result = detector.detectSlop(tweetText);
const duration = performance.now() - start;
console.log(`Detection took ${duration.toFixed(2)}ms`);
```
3. Verify: Each detection < 5ms

## Regression Testing Checklist

Run this after any code changes:

- [ ] Extension loads without errors
- [ ] Twitter feed loads normally
- [ ] Tweets are removed as expected
- [ ] Stats update correctly
- [ ] Popup UI displays properly
- [ ] Options page works
- [ ] Settings persist across sessions
- [ ] Badge counter updates
- [ ] No console errors
- [ ] Smooth scrolling (no jank)
- [ ] Memory usage stable
- [ ] Works on both twitter.com and x.com

## Sensitivity Testing

Test each level with known content:

### Low Sensitivity (threshold: 70)
Should catch:
- "In today's digital age, it's important to note that we must delve deeper into the multifaceted nature..."
- 5+ em dashes + buzzwords
- Obvious AI patterns

Should NOT catch:
- Professional business writing
- Technical explanations
- Borderline corporate speak

### Medium Sensitivity (threshold: 50)
Should catch:
- 2-3 high confidence patterns
- Multiple buzzwords + em dashes
- Structured lists with corporate speak

Should NOT catch:
- Human casual writing
- Single buzzwords in context
- Natural business updates

### High Sensitivity (threshold: 35)
Should catch:
- Single high confidence pattern
- Multiple medium patterns
- Overly formal writing

May catch (false positives):
- Very formal human writing
- Academic language
- Professional business content

## False Positive Testing

Collect examples of human-written content that gets flagged:
1. Screenshot the tweet
2. Note the confidence score
3. Document which patterns triggered
4. Adjust patterns or scoring as needed

## False Negative Testing

Collect examples of obvious AI that gets through:
1. Screenshot the tweet
2. Manually analyze patterns
3. Add missing patterns to detector
4. Re-test to verify catch

## Automated Testing Script

```javascript
// Run in console on Twitter
const testResults = {
  tweetsScanned: 0,
  slopDetected: 0,
  avgConfidence: 0,
  detectionTime: []
};

// Monitor for 1 minute
setTimeout(() => {
  console.log('Test Results:', testResults);
}, 60000);
```

## Browser Compatibility

Test on:
- [ ] Chrome (latest)
- [ ] Chrome (version - 1)
- [ ] Chromium browsers (Brave, Edge, Opera)

Note: Firefox requires manifest v2 conversion

## Accessibility Testing

- [ ] Extension works with screen readers
- [ ] Keyboard navigation in popup/options
- [ ] High contrast mode support
- [ ] No color-only indicators

## Security Testing

- [ ] No injection vulnerabilities
- [ ] No XSS risks in tweet content processing
- [ ] Permissions are minimal
- [ ] No external resource loading

## Pre-Release Testing Protocol

Before any release:

1. Run full regression suite
2. Test on clean Chrome profile
3. Test with empty cache
4. Test on slow connection
5. Test with 100+ tabs open
6. Monitor console for warnings
7. Check memory/CPU usage
8. Verify settings migration (if applicable)

## Bug Report Template

When issues are found:

```
**Issue:** Brief description
**Severity:** Critical/High/Medium/Low
**Steps to Reproduce:**
1. 
2. 
3. 

**Expected:** What should happen
**Actual:** What actually happens
**Environment:** Chrome version, OS
**Console Logs:** Any relevant logs
**Screenshots:** If applicable
```

## Known Issues to Watch For

1. Twitter layout changes breaking selectors
2. React updates changing DOM structure
3. Infinite scroll performance degradation
4. Settings not persisting in some cases
5. Badge counter not updating immediately

## Success Criteria

Extension is ready when:
- ✅ < 5% false positive rate
- ✅ > 80% true positive rate
- ✅ Zero console errors
- ✅ < 5ms average detection time
- ✅ < 15MB memory footprint
- ✅ Smooth scrolling maintained
- ✅ All settings work correctly
- ✅ No security vulnerabilities
