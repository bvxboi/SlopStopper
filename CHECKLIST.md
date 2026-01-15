# Pre-Launch Checklist

## Before Publishing

### Testing
- [ ] Load extension in Chrome and verify no errors
- [ ] Test on Twitter/X with various content types
- [ ] Verify popup UI works correctly
- [ ] Test options page and settings persistence
- [ ] Check badge counter updates
- [ ] Test all three sensitivity levels
- [ ] Verify smooth tweet removal animations

### Code Quality
- [ ] No console errors in production
- [ ] Remove any debug logging (or make conditional)
- [ ] Verify all permissions are necessary
- [ ] Test on both twitter.com and x.com domains

### Documentation
- [ ] README is complete and accurate
- [ ] Installation guide is clear
- [ ] Screenshots/demo GIF prepared (optional)
- [ ] License file included

### Performance
- [ ] Test with 100+ tweets loaded
- [ ] Verify no memory leaks
- [ ] Check CPU usage is minimal
- [ ] Confirm page scrolling remains smooth

## Chrome Web Store (Optional)

If you want to publish to the Chrome Web Store:

### Requirements
1. Create developer account ($5 one-time fee)
2. Prepare store listing assets:
   - [ ] 128x128 icon
   - [ ] 1280x800 screenshot(s) 
   - [ ] 440x280 promotional tile (optional)
   - [ ] Store description (132 char summary + detailed)
   - [ ] Privacy policy (if collecting data - we don't!)

### Privacy Considerations
- [ ] Extension processes data locally only
- [ ] No analytics/tracking without user consent
- [ ] No data sent to external servers
- [ ] Clear privacy policy stating this

### Store Listing Content

**Title**: Slop Stopper - Remove AI Content

**Short Description** (132 chars):
"Remove AI-generated content from Twitter/X. Clean your feed of corporate buzzwords and obvious AI slop in real-time."

**Detailed Description**:
```
Tired of AI-generated content cluttering your Twitter/X feed? Slop Stopper automatically detects and removes "slop" using advanced pattern matching and heuristics.

FEATURES:
• Real-time detection as you scroll
• Configurable sensitivity (Low/Medium/High)
• Live statistics tracking
• 100% local processing - privacy focused
• Zero API calls or external data collection

DETECTION METHODS:
• Signature AI phrases ("delve into", "it's important to note")
• Corporate buzzword overload
• Excessive em dashes
• Unnatural sentence uniformity
• Structural patterns typical of AI

All processing happens locally in your browser. No data is collected or sent anywhere. Open source and transparent.

Perfect for those who want an authentic, human-curated social media experience.
```

**Category**: Social & Communication

**Tags**: twitter, social media, content filter, ai detection, productivity

## Marketing Ideas

- [ ] Post on Twitter about the extension (meta!)
- [ ] Share on Hacker News
- [ ] Post in relevant subreddits (r/programming, r/Twitter)
- [ ] Create demo video/GIF
- [ ] Write blog post about the detection methods

## Future Enhancements Priority

1. [ ] ML-based detection model
2. [ ] User reporting system for false positives
3. [ ] LinkedIn/Facebook support
4. [ ] Account allowlist feature
5. [ ] Export detected slop data
6. [ ] Customizable pattern library

## Metrics to Track (Post-Launch)

- Active users
- Average tweets scanned per session
- Average removal rate
- Most common detection reasons
- User feedback on false positives/negatives
- Performance impact complaints

## Legal

- [ ] Extension name doesn't infringe trademarks
- [ ] Code licensing is clear (MIT recommended)
- [ ] No copyrighted assets used
- [ ] Terms of service if needed
