// Slop Stopper - Detection Engine
// Analyzes tweet/post content for AI-generated patterns

// --- Scoring weights ---
const SCORE_PHRASE_MATCH    = 15; // telltale AI phrases
const SCORE_NEGATION        = 12; // "no X just Y" hustle structure
const SCORE_HUSTLE_TERM     = 4;  // per hustle term (when 2+ present)
const SCORE_ARTICLE_DROP    = 8;  // article-dropping pattern
const SCORE_ASYNDETON       = 10; // abstract noun asyndeton
const SCORE_TIGHT_EDGES     = 8;  // trading/hustle jargon
const SCORE_NEGATION_COMBO  = 10; // bonus for negation + hustle together
const SCORE_EM_DASH         = 5;  // per em dash (when above threshold)
const SCORE_HEDGING         = 3;  // per hedging word (when above threshold)
const SCORE_NUMBERED_LIST   = 10; // numbered list structure
const SCORE_FORMALITY       = 8;  // per formal marker
const SCORE_MOTIVATIONAL    = 10; // per motivational fluff match (capped at 2)
const SCORE_ENGAGEMENT_BAIT = 12; // engagement bait hook (counted once)
const SCORE_STARTUP_ADVICE  = 8;  // per startup advice match (capped at 3)
const SCORE_CUSTOM_PATTERN  = 20; // user-defined custom patterns

// --- Variance thresholds ---
const VARIANCE_TIGHT_SCORE  = 15; // stdDev < 3 with 4+ sentences
const VARIANCE_LOOSE_SCORE  = 10; // stdDev < 5 with 4+ sentences
const VARIANCE_TIGHT_STD    = 3;
const VARIANCE_LOOSE_STD    = 5;
const VARIANCE_MIN_SENTENCES = 4;

// --- Detection thresholds by sensitivity ---
const THRESHOLDS = {
  low:    { score: 40, emDashCount: 4, hedgingCount: 6 },
  medium: { score: 30, emDashCount: 3, hedgingCount: 4 },
  high:   { score: 20, emDashCount: 2, hedgingCount: 3 }
};

// --- Minimum text length to analyze ---
const MIN_TEXT_LENGTH = 50;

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
      articleDropping: [
        /\bjust\s+(?:constant|pure|raw|real|true|steady)\s+\w+(?:ing|tion|ence|ance)\b/i,
        /\b(?:pure|raw|real)\s+(?:execution|discipline|consistency|automation|compounding)\b/i
      ],

      // Asyndeton pattern: multiple abstract nouns without articles
      // "automation discipline and compounding" instead of "automation, discipline, and compounding"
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

    this.thresholds = THRESHOLDS;
  }

  /**
   * Score all patterns in a group and add the result to the running score.
   * @param {string} text - Content to analyze
   * @param {RegExp[]} patterns - Array of patterns to test
   * @param {number} pointsPerMatch - Score added per match
   * @param {number} cap - Maximum number of matches to count (0 = no cap)
   * @param {string} signalLabel - Label for the signals array
   * @param {string[]} signals - Signals array to append to
   * @returns {number} Points scored
   */
  scorePatternGroup(text, patterns, pointsPerMatch, cap, signalLabel, signals) {
    let count = 0;
    for (const pattern of patterns) {
      if (pattern.test(text)) count++;
    }
    if (count === 0) return 0;
    const capped = cap > 0 ? Math.min(count, cap) : count;
    signals.push(`${signalLabel}: ${count} match(es)`);
    return capped * pointsPerMatch;
  }

  /**
   * Analyze content for AI-generation signals.
   * @param {string} text - Content to analyze
   * @param {number} thresholdAdjustment - Account reputation adjustment (-10 to +10)
   * @returns {{ isSlop: boolean, confidence: number, score: number, signals: string[], threshold: number }}
   */
  analyze(text, thresholdAdjustment = 0) {
    if (!text || text.trim().length < MIN_TEXT_LENGTH) {
      return { isSlop: false, confidence: 0, signals: [] };
    }

    let score = 0;
    const signals = [];
    const baseThreshold = this.thresholds[this.sensitivity];

    // Apply account reputation adjustment to score threshold
    const threshold = {
      ...baseThreshold,
      score: baseThreshold.score + thresholdAdjustment
    };

    // Telltale AI phrases (highest weight, each match counts)
    for (const pattern of this.patterns.phrases) {
      if (pattern.test(text)) {
        score += SCORE_PHRASE_MATCH;
        signals.push(`Phrase match: ${pattern.source.slice(0, 30)}...`);
      }
    }

    // Negation-contrast patterns ("no X just Y") — count once even if multiple match
    for (const pattern of this.patterns.negationContrast) {
      if (pattern.test(text)) {
        score += SCORE_NEGATION;
        signals.push('Negation-contrast structure');
        break;
      }
    }

    // Hustle term clusters — multiple terms together are more suspicious
    let hustleTermCount = 0;
    for (const pattern of this.patterns.hustleTerms) {
      const matches = text.match(pattern);
      if (matches) hustleTermCount += matches.length;
    }
    if (hustleTermCount >= 2) {
      score += hustleTermCount * SCORE_HUSTLE_TERM;
      signals.push(`Hustle vocabulary cluster: ${hustleTermCount} terms`);
    }

    // Article-dropping patterns — count once
    for (const pattern of this.patterns.articleDropping) {
      if (pattern.test(text)) {
        score += SCORE_ARTICLE_DROP;
        signals.push('Article-dropping pattern');
        break;
      }
    }

    // Asyndeton with abstract concepts
    if (this.patterns.asyndetonAbstracts.test(text)) {
      score += SCORE_ASYNDETON;
      signals.push('Abstract concept asyndeton');
    }

    // Trading/hustle jargon
    if (this.patterns.tightEdges.test(text)) {
      score += SCORE_TIGHT_EDGES;
      signals.push('Trading/hustle jargon');
    }

    // Bonus for negation-contrast + hustle terms together (strong combined signal)
    const hasNegationContrast = this.patterns.negationContrast.some(p => p.test(text));
    if (hasNegationContrast && hustleTermCount >= 1) {
      score += SCORE_NEGATION_COMBO;
      signals.push('Negation-contrast + hustle combo');
    }

    // Em dash overuse
    const emDashMatches = text.match(this.patterns.emDash);
    const emDashCount = emDashMatches ? emDashMatches.length : 0;
    if (emDashCount >= threshold.emDashCount) {
      score += emDashCount * SCORE_EM_DASH;
      signals.push(`Em dashes: ${emDashCount}`);
    }

    // Formal hedging words
    let hedgingCount = 0;
    for (const pattern of this.patterns.hedging) {
      const matches = text.match(pattern);
      if (matches) hedgingCount += matches.length;
    }
    if (hedgingCount >= threshold.hedgingCount) {
      score += hedgingCount * SCORE_HEDGING;
      signals.push(`Hedging words: ${hedgingCount}`);
    }

    // Numbered list structure
    if (this.patterns.numberedLists.test(text)) {
      score += SCORE_NUMBERED_LIST;
      signals.push('Numbered list structure');
    }

    // Sentence length variance (AI tends to write more uniformly)
    const sentenceLengthScore = this.analyzeSentenceLengthVariance(text);
    if (sentenceLengthScore > 0) {
      score += sentenceLengthScore;
      signals.push('Uniform sentence length');
    }

    // Excessive formality in a casual context
    const formalityScore = this.analyzeFormalityMismatch(text);
    if (formalityScore > 0) {
      score += formalityScore;
      signals.push('Excessive formality');
    }

    // Motivational thought-leader fluff (capped at 2 matches)
    score += this.scorePatternGroup(
      text, this.patterns.motivationalFluff,
      SCORE_MOTIVATIONAL, 2, 'Motivational fluff', signals
    );

    // Engagement bait hooks (counted once)
    for (const pattern of this.patterns.engagementBait) {
      if (pattern.test(text)) {
        score += SCORE_ENGAGEMENT_BAIT;
        signals.push('Engagement bait hook');
        break;
      }
    }

    // Startup/productivity advice (capped at 3 matches)
    score += this.scorePatternGroup(
      text, this.patterns.startupAdvice,
      SCORE_STARTUP_ADVICE, 3, 'Startup/productivity advice', signals
    );

    // User-defined custom patterns
    for (const customPattern of this.customPatterns) {
      try {
        const regex = new RegExp(customPattern, 'i');
        if (regex.test(text)) {
          score += SCORE_CUSTOM_PATTERN;
          signals.push(`Custom pattern: ${customPattern}`);
        }
      } catch (e) {
        console.warn('[SlopStopper] Invalid custom pattern:', customPattern);
      }
    }

    const isSlop = score >= threshold.score;
    // Confidence = how far past the threshold we are, capped at 100%
    const confidence = Math.min(100, Math.round((score / threshold.score) * 100));

    return {
      isSlop,
      confidence,
      score,
      signals,
      threshold: threshold.score
    };
  }

  /**
   * Analyze sentence length variance.
   * Low variance suggests AI authorship (sentences too uniform).
   * @param {string} text
   * @returns {number} Score contribution
   */
  analyzeSentenceLengthVariance(text) {
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
    if (sentences.length < 3) return 0;

    const lengths = sentences.map(s => s.trim().split(/\s+/).length);
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const variance = lengths.reduce((sum, len) => sum + Math.pow(len - mean, 2), 0) / lengths.length;
    const stdDev = Math.sqrt(variance);

    // Tighter condition checked first — very uniform sentences
    if (stdDev < VARIANCE_TIGHT_STD && sentences.length >= VARIANCE_MIN_SENTENCES) {
      return VARIANCE_TIGHT_SCORE;
    }
    if (stdDev < VARIANCE_LOOSE_STD && sentences.length >= VARIANCE_MIN_SENTENCES) {
      return VARIANCE_LOOSE_SCORE;
    }
    return 0;
  }

  /**
   * Check for overly formal language in a casual social media context.
   * @param {string} text
   * @returns {number} Score contribution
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
      if (marker.test(text)) score += SCORE_FORMALITY;
    }
    return score;
  }

  /**
   * Update configuration at runtime (called when user changes settings).
   * @param {{ sensitivity?: string, customPatterns?: string[] }} config
   */
  updateConfig(config) {
    if (config.sensitivity) this.sensitivity = config.sensitivity;
    if (config.customPatterns) this.customPatterns = config.customPatterns;
  }
}

// Export for Node.js (used by scripts/test-detector.js and scripts/export-reports.js)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SlopDetector;
}
