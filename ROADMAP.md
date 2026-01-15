# Development Roadmap

## Current Version (MVP v1.0)
✅ Pattern-based detection engine
✅ Real-time Twitter feed monitoring
✅ Clean removal (no blurring)
✅ Configurable sensitivity
✅ Custom pattern support
✅ Statistics tracking
✅ Chrome extension infrastructure

## Near-Term Improvements (v1.1-1.2)

### Detection Accuracy
- [ ] Add more AI tell patterns based on real-world testing
- [ ] Account-level heuristics (new accounts, high posting velocity)
- [ ] Profile bio analysis (certain phrases common in bot bios)
- [ ] Engagement ratio checks (low engagement relative to followers)
- [ ] Thread structure analysis (AI often posts threads in specific ways)

### User Experience
- [ ] Whitelist feature (never filter specific accounts)
- [ ] "Undo" button to restore mistakenly removed tweets
- [ ] Visual indicator of what was removed (optional)
- [ ] Keyboard shortcuts for quick toggling
- [ ] Export/import pattern sets

### Performance
- [ ] Optimize mutation observer (batch processing)
- [ ] Cache analyzed tweets across sessions
- [ ] Lazy evaluation for off-screen tweets
- [ ] Web Worker for heavy analysis

## Medium-Term (v2.0)

### Machine Learning Integration
- [ ] Train lightweight binary classifier (AI vs human)
- [ ] ONNX model for in-browser inference
- [ ] User feedback loop for model improvement
- [ ] Ensemble approach (heuristics + ML)

### Platform Expansion
- [ ] Reddit support
- [ ] LinkedIn support  
- [ ] Threads support
- [ ] Bluesky support (when API available)

### Advanced Features
- [ ] Confidence-based filtering (only remove high-confidence)
- [ ] "Maybe AI" category with visual treatment
- [ ] Pattern marketplace (share/download pattern sets)
- [ ] A/B testing framework for new patterns
- [ ] Analytics dashboard with trend analysis

## Long-Term (v3.0+)

### AI Detection Engine
- [ ] Multi-model ensemble
- [ ] Fine-tuned transformer for tweet classification
- [ ] Active learning from user corrections
- [ ] Multilingual support (non-English detection)
- [ ] Style-based detection (GPT-4 vs Claude vs Gemini)

### Community Features
- [ ] Crowdsourced pattern database
- [ ] User reputation system for pattern submitters
- [ ] Community voting on borderline cases
- [ ] Public dataset of labeled tweets (privacy-respecting)

### Enterprise Features (maybe?)
- [ ] Team/organization deployment
- [ ] Custom model training on internal data
- [ ] API for programmatic access
- [ ] Compliance reporting
- [ ] Integration with moderation tools

## Technical Debt & Maintenance

### Code Quality
- [ ] Add comprehensive test suite
- [ ] Set up CI/CD pipeline
- [ ] Code documentation improvements
- [ ] Performance benchmarking
- [ ] Security audit

### Robustness
- [ ] Better error handling
- [ ] Fallback mechanisms for Twitter DOM changes
- [ ] Rate limiting for heavy users
- [ ] Memory leak prevention
- [ ] Cross-browser compatibility (Firefox, Safari)

### Privacy & Security
- [ ] Privacy policy documentation
- [ ] Security audit
- [ ] Content Security Policy hardening
- [ ] Minimize permissions required
- [ ] Open source security review

## Research Questions

### Detection Challenges
- How to balance false positives vs false negatives?
- Can we detect "human-edited AI content" (hybrid)?
- How to handle AI-assisted but human-authored content?
- What's the impact of new AI models (better at mimicking humans)?

### Ethical Considerations
- Should we filter AI content that's transparent about being AI?
- How to handle parody/satire that mimics AI style?
- What's the line between filtering and censorship?
- How to ensure we're not creating filter bubbles?

### Technical Challenges
- Can we do this without violating Twitter ToS?
- How to keep up with Twitter's frequent DOM changes?
- What's the computational limit for browser-based ML?
- How to handle adversarial evasion techniques?

## Community Priorities

After initial launch, priorities will be driven by:
1. User feedback on false positive/negative rates
2. Most commonly requested features
3. Platform usage patterns (which social networks matter most)
4. Emerging AI writing styles that need new patterns

## Performance Targets

### v1.0 (Current)
- Analysis: <5ms per tweet
- Memory: <50MB total
- False Positive Rate: <10%
- False Negative Rate: <20%

### v2.0 Goals
- Analysis: <10ms per tweet (with ML)
- Memory: <100MB total
- False Positive Rate: <5%
- False Negative Rate: <10%

### v3.0 Goals
- Analysis: <15ms per tweet (with ensemble)
- Memory: <150MB total
- False Positive Rate: <2%
- False Negative Rate: <5%

## Contributing

Want to help? Priority areas:
1. **Detection patterns**: Test on real Twitter feeds and document misses
2. **Twitter DOM selectors**: Keep up with Twitter's changes
3. **ML model development**: Train better classifiers
4. **Multi-platform support**: Port to other social networks
5. **Performance optimization**: Make it faster and lighter

---

## Development Philosophy

**Bias toward action**: Ship fast, iterate based on real usage
**User privacy first**: Never send data off-device
**Open by default**: Open source, auditable, community-driven
**Quality over perfection**: 90% accurate is better than nothing

The slop must be stopped. 🛑
