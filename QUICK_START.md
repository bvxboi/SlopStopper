# 🛑 Slop Stopper - 5 Minute Quick Start

## Step 1: Install (2 minutes)

1. Open Chrome → `chrome://extensions/`
2. Toggle **"Developer mode"** ON (top right)
3. Click **"Load unpacked"**
4. Select the `slop-stopper` folder
5. Done! You'll see the 🛑 icon in your toolbar

## Step 2: Test (1 minute)

1. Go to [twitter.com](https://twitter.com) or [x.com](https://x.com)
2. Open Console (F12)
3. Look for: `🛑 Slop Stopper initialized`
4. Scroll your feed - watch slop disappear!

## Step 3: Configure (2 minutes)

Click the 🛑 icon → Set your preferred sensitivity:

- **Low** → Only removes super obvious slop
- **Medium** → Balanced (recommended to start)
- **High** → Aggressive filtering

That's it! You're ready to go. 🎉

---

## What Gets Removed?

### High Confidence Slop ✅
- "delve into deeper analysis"
- "it's important to note that"
- "in today's digital landscape"
- "multifaceted approach to solving"
- "navigate the complex world of"
- "tapestry of interconnected systems"
- Posts with 3+ em dashes (—)
- Excessive corporate buzzwords

### Medium Confidence 🤔
- Multiple buzzwords: leverage, synergy, paradigm, robust
- Uniform sentence structure (AI writes very consistently)
- Excessive hedging words (may, might, could, perhaps)
- Formatted lists in tweets

### What Stays ❌
- Casual human writing
- Personal anecdotes
- Genuine technical content
- Authentic business updates
- Normal conversation

---

## Tips

**Too aggressive?** Lower sensitivity to Medium or Low

**Missing stuff?** Increase to High (but expect some false positives)

**Want to see stats?** Click the 🛑 icon - shows tweets scanned & slop removed

**Having issues?** Check Console for `🛑 Slop` logs and error messages

---

## Common Questions

**Q: Does it slow down Twitter?**
A: Nope! Each tweet analyzed in < 5ms. You won't notice any lag.

**Q: Is my data being collected?**
A: No! Everything runs locally in your browser. Zero external calls.

**Q: Can I customize the patterns?**
A: Yes! Edit `detector.js` to add your own patterns.

**Q: What about false positives?**
A: Tune sensitivity down. Heuristics aren't perfect but get better over time.

**Q: Other platforms?**
A: Twitter/X only for now. LinkedIn/Facebook coming in future updates.

---

## Need Help?

1. **Test page**: Open `test.html` to see detection in action
2. **Console logs**: F12 → Console → Look for `🛑` messages
3. **Full docs**: Read `README.md` for detailed info
4. **Installation guide**: See `INSTALL.md` for troubleshooting

---

## Quick Commands

**Reload extension after changes:**
```
chrome://extensions/ → Click refresh icon
```

**View logs:**
```
F12 → Console → Filter by "Slop"
```

**Test detection:**
```
Open test.html in browser
```

**Reset stats:**
```
Click 🛑 icon → Settings → Reset Statistics
```

---

Enjoy your slop-free feed! 🎊
