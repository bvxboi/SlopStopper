// Slop Stopper - Detection Engine
// Analyzes tweet content for AI-generated patterns

class SlopDetector {
  constructor(config = {}) {
    this.sensitivity = config.sensitivity || 'medium';
    this.customPatterns = config.customPatterns || [];
    
    // Common AI writing patterns
    this.patterns = {
      // Telltale phrases
      phrases: [
        /\bdelve(?:d|s)?\s+(?:in)?to\b/i,
        /\bit'?s important to (?:note|remember|understand|recognize)\b/i,
        /\bin (?:today'?s|the modern)\s+(?:world|landscape|era|digital age)\b/i,
        /\bin conclusion\b/i,
        /\bfirstly\b.*\bsecondly\b.*\b(?:thirdly|finally)\b/is,
        /\bnavigat(?:e|ing) the (?:complexities|landscape|challenges)\b/i,
        /\bmultifaceted\s+(?:approach|nature|issue|challenge)\b/i,
        /\bcomprehensive (?:guide|overview|analysis)\b/i,
        /\btapestry of\b/i,
        /\bkaleidoscope of\b/i,
        /\bmyriad of\b/i,
        /\bplethora of\b/i,
        /\bin the realm of\b/i,
        /\bserves as a (?:testament|reminder)\b/i,
        /\bfoster(?:s|ing)? a (?:sense of|deeper understanding)\b/i,
        /\bembark on (?:a|this) journey\b/i,
        /\bresonates with\b/i,
        /\bunderscore(?:s|d)? the importance\b/i,
        /\bcritical to (?:understand|recognize|acknowledge)\b/i,
        /\bfundamental(?:ly)? (?:important|essential|critical)\b/i
      ],
      
      // Em dash overuse (—)
      emDash: /—/g,
      
      // Excessive formal hedging
      hedging: [
        /\b(?:however|nevertheless|nonetheless|furthermore|moreover|additionally)\b/gi,
        /\b(?:arguably|certainly|undoubtedly|indeed|in fact)\b/gi
      ],
      
      // Numbered list structure (common in AI responses)
      numberedLists: /^\d+[\.)]\s+.+\n\d+[\.)]\s+.+/m,
      
      // Excessive use of colons for explanations
      colonExplanations: /:\s*\n/g
    };
    
    this.thresholds = {
      low: { score: 40, emDashCount: 4, hedgingCount: 6 },
      medium: { score: 30, emDashCount: 3, hedgingCount: 4 },
      high: { score: 20, emDashCount: 2, hedgingCount: 3 }
    };
  }
  
  /**
   * Main detection method
   * @param {string} text - Tweet text content
   * @param {number} thresholdAdjustment - Account reputation adjustment (-10 to +10)
   * @returns {Object} - { isSlop: boolean, confidence: number, signals: Array }
   */
  analyze(text, thresholdAdjustment = 0) {
    if (!text || text.trim().length < 50) {
      return { isSlop: false, confidence: 0, signals: [] };
    }

    let score = 0;
    const signals = [];
    const baseThreshold = this.thresholds[this.sensitivity];

    // Apply account reputation adjustment to threshold
    const threshold = {
      ...baseThreshold,
      score: baseThreshold.score + thresholdAdjustment
    };
    
    // Check for telltale phrases (highest weight)
    for (const pattern of this.patterns.phrases) {
      if (pattern.test(text)) {
        score += 15;
        signals.push(`Phrase match: ${pattern.source.slice(0, 30)}...`);
      }
    }
    
    // Check em dash count
    const emDashMatches = text.match(this.patterns.emDash);
    const emDashCount = emDashMatches ? emDashMatches.length : 0;
    if (emDashCount >= threshold.emDashCount) {
      score += emDashCount * 5;
      signals.push(`Em dashes: ${emDashCount}`);
    }
    
    // Check hedging words (medium weight)
    let hedgingCount = 0;
    for (const pattern of this.patterns.hedging) {
      const matches = text.match(pattern);
      if (matches) {
        hedgingCount += matches.length;
      }
    }
    if (hedgingCount >= threshold.hedgingCount) {
      score += hedgingCount * 3;
      signals.push(`Hedging words: ${hedgingCount}`);
    }
    
    // Check for numbered list structure
    if (this.patterns.numberedLists.test(text)) {
      score += 10;
      signals.push('Numbered list structure');
    }
    
    // Check sentence length variance (AI tends to be more uniform)
    const sentenceLengthScore = this.analyzeSentenceLengthVariance(text);
    if (sentenceLengthScore > 8) {
      score += sentenceLengthScore;
      signals.push('Uniform sentence length');
    }
    
    // Check for excessive formality in casual context
    const formalityScore = this.analyzeFormalityMismatch(text);
    if (formalityScore > 0) {
      score += formalityScore;
      signals.push('Excessive formality');
    }
    
    // Custom patterns from user
    for (const customPattern of this.customPatterns) {
      try {
        const regex = new RegExp(customPattern, 'i');
        if (regex.test(text)) {
          score += 20; // High weight for user-defined patterns
          signals.push(`Custom pattern: ${customPattern}`);
        }
      } catch (e) {
        console.warn('Invalid custom pattern:', customPattern);
      }
    }
    
    const isSlop = score >= threshold.score;
    const confidence = Math.min(100, Math.round((score / 100) * 100));
    
    return {
      isSlop,
      confidence,
      score,
      signals,
      threshold: threshold.score
    };
  }
  
  /**
   * Analyze sentence length variance (AI tends to be more uniform)
   */
  analyzeSentenceLengthVariance(text) {
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
    if (sentences.length < 3) return 0;
    
    const lengths = sentences.map(s => s.trim().split(/\s+/).length);
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const variance = lengths.reduce((sum, len) => sum + Math.pow(len - mean, 2), 0) / lengths.length;
    const stdDev = Math.sqrt(variance);
    
    // Low variance suggests AI (sentences too uniform)
    if (stdDev < 5 && sentences.length >= 4) {
      return 10;
    }
    if (stdDev < 3 && sentences.length >= 4) {
      return 15;
    }
    return 0;
  }
  
  /**
   * Check if text is overly formal for Twitter context
   */
  analyzeFormalityMismatch(text) {
    const formalMarkers = [
      /\butilize\b/i,
      /\bleverage\b(?! your|d)/i, // "leverage" as verb, not "leverage your"
      /\bfacilitate\b/i,
      /\bpromulgate\b/i,
      /\bnotwithstanding\b/i,
      /\bheretofore\b/i,
      /\btherefore\b.*\bthus\b/i,
      /\bvis-à-vis\b/i
    ];
    
    let score = 0;
    for (const marker of formalMarkers) {
      if (marker.test(text)) {
        score += 8;
      }
    }
    
    return score;
  }
  
  /**
   * Update configuration
   */
  updateConfig(config) {
    if (config.sensitivity) {
      this.sensitivity = config.sensitivity;
    }
    if (config.customPatterns) {
      this.customPatterns = config.customPatterns;
    }
  }
}

// Export for use in content script
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SlopDetector;
}
