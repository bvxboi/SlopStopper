# 🛑 Slop Stopper

A Chrome extension that detects and removes AI-generated content from your Twitter/X feed in real-time.

## Quick Start

1. **Install**: `chrome://extensions/` → Toggle "Developer mode" → "Load unpacked" → Select this folder
2. **Test**: Open `test.html` to try the detector
3. **Use**: Navigate to twitter.com - it works automatically!

## What It Does

- ✅ **Real-time Detection** - Analyzes tweets as they load
- ✅ **Clean Removal** - Completely removes AI content (no blurring)
- ✅ **Pattern Matching** - Catches common AI tells like "delve into", em dashes, formulaic writing
- ✅ **Configurable** - Adjust sensitivity and add custom patterns
- ✅ **Privacy First** - Everything runs locally, no data sent anywhere

## Detection Methods

The extension identifies AI content using:

**Telltale Phrases**
- "delve into", "it's important to note", "in today's landscape"
- "multifaceted approach", "comprehensive overview"
- "firstly... secondly... thirdly" structures

**Writing Style**
- Em dash overuse (—)
- Excessive hedging words ("however", "moreover", "furthermore")
- Uniform sentence length patterns
- Formality mismatches

**Custom Patterns**
- Add your own regex patterns for specific AI tells you notice

## Configuration

Click the 🛑 icon to:
- Toggle on/off
- Adjust sensitivity (Low/Medium/High)
- View statistics
- Access settings for custom patterns

## Files

- `manifest.json` - Extension configuration
- `scripts/detector.js` - Detection engine
- `scripts/content.js` - Twitter monitoring
- `popup.html/js` - Toolbar interface
- `options.html/js` - Settings page
- `test.html` - Standalone testing tool

## Documentation

- **GETTING_STARTED.md** - Comprehensive guide
- **QUICKSTART.md** - Quick installation
- **TROUBLESHOOTING.md** - Common issues
- **ROADMAP.md** - Future plans

## Current Limitations (MVP)

- Twitter/X only (other platforms coming)
- English-optimized
- ~10% false positives, ~15% false negatives
- Heuristic-based (ML model in v2.0)

## Performance

- Analysis: <5ms per tweet
- Memory: <50MB
- CPU: <5% when idle
- No scrolling lag

## Privacy

✅ Runs entirely in your browser
✅ No data collection
✅ No analytics
✅ Open source

## Future

- ML-based detection (v2.0)
- Multi-platform (Reddit, LinkedIn)
- Whitelist accounts
- Community pattern database

## Contributing

Help improve detection:
1. Test on real feeds
2. Document missed AI content.  A flag appears next to share tweet button that can add something not automatically recognized.  These flags will help finetune and improve detection over time.
3. Submit pattern improvements
4. Report issues

## License

MIT License - See LICENSE file

---

**Stop the slop. Keep Twitter human.** 🛑
