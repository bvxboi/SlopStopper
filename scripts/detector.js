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
        /\bfundamental(?:ly)? (?:important|essential|critical)\b/i,
        // "isn't just about X; it's about Y" - false profundity reframe
        /\bisn'?t\s+(?:just\s+)?about\s+\w+[;,]\s*it'?s\s+about\b/i,
        /\bit'?s\s+not\s+(?:just\s+)?about\s+\w+[;,]\s*it'?s\s+about\b/i,
        // "the journey of" - vapid profundity
        /\bthe\s+journey\s+of\s+(?:continuous\s+)?(?:learning|growth|improvement|discovery|self)\b/i,
        // "ever-evolving" / "ever-changing" landscape
        /\bever-(?:evolving|changing|shifting)\b/i,
        // "X is key" standalone profundity
        /\b(?:consistency|discipline|patience|persistence)\s+is\s+key\b/i,
        // "embrace the X" imperative
        /\bembrace\s+the\s+(?:chaos|uncertainty|journey|process|nuances|challenge)\b/i
      ],

      // Negation-contrast patterns (hustle/grindset AI style)
      // Pattern: "no X just Y" or "not X just Y" - negates flashy thing, praises mundane thing
      negationContrast: [
        /\bno\s+\w+\s+(?:\w+\s+)?just\s+\w+/i,           // "no big swings just constant"
        /\bnot\s+(?:a\s+)?(?:single\s+)?(?:\w+\s+)*\w+[,\s]*just\s+\w+/i,  // "not a single viral bet,just automation"
        /\bno\s+(?:\w+\s+)*\w+[,\s]*just\s+\w+/i,       // "no hype,just results" or "no big hype, just results"
        /\bnothing\s+(?:\w+\s+)*\w+[,\s]*just\s+\w+/i,  // "nothing fancy,just execution"
        /\bnever\s+(?:\w+\s+)*\w+[,\s]*(?:just|only)\s+\w+/i  // "never luck,just skill"
      ],

      // Hustle/grindset vocabulary clusters (AI loves these together)
      hustleTerms: [
        /\b(?:compound(?:ing|s)?|execution|discipline|consistency|leverage)\b/gi
      ],

      // Article-dropping with abstract nouns (AI style)
      // "just constant execution" instead of "just a constant execution"
      // "pure automation" instead of "pure automation systems"
      articleDropping: [
        /\bjust\s+(?:constant|pure|raw|real|true|steady)\s+\w+(?:ing|tion|ence|ance)\b/i,
        /\b(?:pure|raw|real)\s+(?:execution|discipline|consistency|automation|compounding)\b/i
      ],

      // Asyndeton pattern: multiple abstract nouns/concepts separated by "and" without articles
      // "automation discipline and compounding" instead of "automation, discipline, and compounding"
      // Also catches comma-spliced abstract concepts
      asyndetonAbstracts: /\b(?:automation|discipline|consistency|execution|compounding|leverage|focus|grit|hustle|grind)\s+(?:and|,)\s+(?:automation|discipline|consistency|execution|compounding|leverage|focus|grit|hustle|grind)\b/i,

      // "Tight X" pattern common in AI trading/hustle content
      tightEdges: /\btight\s+(?:edges?|spreads?|margins?|stops?|risk)\b/i,
      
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
      colonExplanations: /:\s*\n/g,

      // Motivational thought-leader fluff (AI hallmark)
      motivationalFluff: [
        /\byour\s+(?:mindset|attitude|perspective)\s+(?:determines|shapes|defines|is\s+everything)\b/i,
        /\bsuccess\s+(?:is\s+a\s+choice|doesn'?t\s+happen\s+overnight|leaves\s+clues)\b/i,
        /\bstop\s+(?:waiting|making\s+excuses|overthinking)\s+and\s+start\b/i,
        /\bthe\s+only\s+(?:thing|person)\s+(?:standing|holding\s+you)\s+(?:between|back)\b/i,
        /\b(?:winners?|successful\s+people|high\s+achievers?)\s+(?:always|never|don'?t)\b/i,
        /\bmost\s+people\s+(?:never|won'?t|don'?t\s+realize|fail\s+to)\b/i,
        /\byou\s+(?:owe\s+it\s+to\s+yourself|are\s+one\s+decision|have\s+the\s+power)\b/i,
        /\b(?:hard\s+work|discipline|consistency)\s+(?:always\s+)?(?:pays\s+off|wins)\b/i,
        /\bthe\s+(?:gap|difference)\s+between\s+(?:success|winners?|those\s+who)\b/i,
        /\b(?:dream\s+big|think\s+big|aim\s+high)\b/i,
      ],

      // Engagement bait hooks (AI-generated growth-hacking content)
      engagementBait: [
        /\b(?:agree\s+or\s+disagree)\b/i,
        /\bdrop\s+(?:a\s+)?(?:\w+\s+)?(?:emoji|if\s+you|below\s+if)\b/i,
        /\bwhat'?s\s+(?:the\s+one\s+thing|holding\s+you\s+back|your\s+biggest)\b/i,
        /\bsave\s+this\s+(?:post|tweet|thread)\b/i,
        /\bthread\s*(?:🧵|👇)\s*(?:on|about|for)\b/i,
        /^\d+\s+(?:things?|reasons?|ways?|tips?|lessons?|habits?|rules?)\s+(?:that|to|I|about|for|every)\b/im,
        /\bmost\s+people\s+scroll\s+past\s+this\b/i,
        /\bif\s+you'?re\s+(?:reading\s+this|still\s+here)\b/i,
        /\brt\s+(?:if|to)\b/i,
        /\b(?:follow|bookmark)\s+(?:for\s+more|me\s+for)\b/i,
      ],

      // Generic startup/productivity advice (AI founder content)
      startupAdvice: [
        /\bbuild(?:ing)?\s+in\s+public\b/i,
        /\bship\s+(?:fast|early|often|daily)\b/i,
        /\b(?:move\s+fast|iterate\s+(?:fast|quickly))\b/i,
        /\bvalidate\s+(?:your\s+)?(?:idea|hypothesis|assumptions?)\b/i,
        /\b(?:product.market\s+fit|PMF)\b/i,
        /\bdon'?t\s+(?:build\s+features|add\s+complexity)\s+(?:no\s+one|nobody)\b/i,
        /\b(?:minimum\s+viable\s+product|MVP)\b/i,
        /\bearned?\s+(?:my\s+first\s+)?\$[\d,]+\s+(?:online|from|by|in)\b/i,
        /\bfrom\s+\$0\s+to\s+\$[\d,]+\b/i,
        /\b(?:solopreneur|bootstrapped|indie\s+hacker)\b/i,
      ],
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

    // Check for negation-contrast patterns (hustle/grindset AI style)
    for (const pattern of this.patterns.negationContrast) {
      if (pattern.test(text)) {
        score += 12;
        signals.push('Negation-contrast structure');
        break; // Only count once even if multiple matches
      }
    }

    // Check for hustle term clusters (multiple = more suspicious)
    let hustleTermCount = 0;
    for (const pattern of this.patterns.hustleTerms) {
      const matches = text.match(pattern);
      if (matches) {
        hustleTermCount += matches.length;
      }
    }
    if (hustleTermCount >= 2) {
      score += hustleTermCount * 4;
      signals.push(`Hustle vocabulary cluster: ${hustleTermCount} terms`);
    }

    // Check for article-dropping patterns
    for (const pattern of this.patterns.articleDropping) {
      if (pattern.test(text)) {
        score += 8;
        signals.push('Article-dropping pattern');
        break;
      }
    }

    // Check for asyndeton with abstract concepts
    if (this.patterns.asyndetonAbstracts.test(text)) {
      score += 10;
      signals.push('Abstract concept asyndeton');
    }

    // Check for "tight edges" type patterns
    if (this.patterns.tightEdges.test(text)) {
      score += 8;
      signals.push('Trading/hustle jargon');
    }

    // Bonus for combination of negation-contrast + hustle terms (strong AI signal)
    const hasNegationContrast = this.patterns.negationContrast.some(p => p.test(text));
    if (hasNegationContrast && hustleTermCount >= 1) {
      score += 10;
      signals.push('Negation-contrast + hustle combo');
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
    
    // Motivational thought-leader fluff (10 pts per match, capped at 2)
    let motivationalCount = 0;
    for (const pattern of this.patterns.motivationalFluff) {
      if (pattern.test(text)) motivationalCount++;
    }
    if (motivationalCount > 0) {
      score += Math.min(motivationalCount, 2) * 10;
      signals.push(`Motivational fluff: ${motivationalCount} match(es)`);
    }

    // Engagement bait hooks (12 pts, counted once)
    for (const pattern of this.patterns.engagementBait) {
      if (pattern.test(text)) {
        score += 12;
        signals.push('Engagement bait hook');
        break;
      }
    }

    // Generic startup/productivity advice (8 pts per match, capped at 3)
    let startupCount = 0;
    for (const pattern of this.patterns.startupAdvice) {
      if (pattern.test(text)) startupCount++;
    }
    if (startupCount > 0) {
      score += Math.min(startupCount, 3) * 8;
      signals.push(`Startup/productivity advice: ${startupCount} match(es)`);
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
    
    // Low variance suggests AI (sentences too uniform) — tighter condition checked first
    if (stdDev < 3 && sentences.length >= 4) {
      return 15;
    }
    if (stdDev < 5 && sentences.length >= 4) {
      return 10;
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
