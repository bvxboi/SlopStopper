#!/usr/bin/env node
// Export reported tweets for analysis
// Run this after copying reportedTweets from chrome.storage.local

const fs = require('fs');
const path = require('path');
const SlopDetector = require('./detector.js');

// Check if data was passed via stdin or file argument
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log(`
🚩 SlopStopper Report Exporter

To export your reported tweets:

1. Open Chrome DevTools on Twitter (F12)
2. Go to Application > Storage > Local Storage > chrome-extension://[your-extension-id]
3. Find "reportedTweets" and copy the value
4. Save it to a JSON file, e.g., reports.json
5. Run: node scripts/export-reports.js reports.json

Or paste the JSON directly:
  echo '[...]' | node scripts/export-reports.js -

This will analyze the reports and show patterns that could improve detection.
`);
  process.exit(0);
}

async function analyzeReports(reports) {
  const detector = new SlopDetector({ sensitivity: 'medium' });

  console.log(`\n📊 Analyzing ${reports.length} reported tweets...\n`);
  console.log('='.repeat(60));

  // Separate into detected vs missed
  const missed = reports.filter(r => !r.currentAnalysis?.wasDetected);
  const detected = reports.filter(r => r.currentAnalysis?.wasDetected);

  console.log(`\n✅ Already detected: ${detected.length}`);
  console.log(`❌ Missed (need better patterns): ${missed.length}\n`);

  if (missed.length > 0) {
    console.log('='.repeat(60));
    console.log('MISSED TWEETS (these need pattern improvements):');
    console.log('='.repeat(60));

    missed.forEach((report, i) => {
      console.log(`\n[${i + 1}] @${report.username} (score: ${report.currentAnalysis?.score || 0})`);
      console.log(`    "${report.text.slice(0, 100)}${report.text.length > 100 ? '...' : ''}"`);
      if (report.currentAnalysis?.signals?.length > 0) {
        console.log(`    Partial signals: ${report.currentAnalysis.signals.join(', ')}`);
      }
    });

    // Look for common patterns in missed tweets
    console.log('\n' + '='.repeat(60));
    console.log('PATTERN ANALYSIS:');
    console.log('='.repeat(60));

    const wordFreq = {};
    const phraseFreq = {};

    missed.forEach(report => {
      const text = report.text.toLowerCase();

      // Word frequency
      const words = text.match(/\b\w{4,}\b/g) || [];
      words.forEach(w => {
        wordFreq[w] = (wordFreq[w] || 0) + 1;
      });

      // 2-3 word phrase frequency
      const phrases = text.match(/\b\w+\s+\w+(?:\s+\w+)?\b/g) || [];
      phrases.forEach(p => {
        if (p.split(' ').every(w => w.length > 2)) {
          phraseFreq[p] = (phraseFreq[p] || 0) + 1;
        }
      });
    });

    // Sort by frequency
    const topWords = Object.entries(wordFreq)
      .filter(([_, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20);

    const topPhrases = Object.entries(phraseFreq)
      .filter(([_, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15);

    if (topWords.length > 0) {
      console.log('\nCommon words in missed tweets:');
      topWords.forEach(([word, count]) => {
        console.log(`  ${word}: ${count}x`);
      });
    }

    if (topPhrases.length > 0) {
      console.log('\nCommon phrases in missed tweets:');
      topPhrases.forEach(([phrase, count]) => {
        console.log(`  "${phrase}": ${count}x`);
      });
    }
  }

  // Export full data
  const outputPath = path.join(process.cwd(), 'slop-reports-analysis.json');
  fs.writeFileSync(outputPath, JSON.stringify({
    exportDate: new Date().toISOString(),
    totalReports: reports.length,
    detected: detected.length,
    missed: missed.length,
    missedTweets: missed,
    detectedTweets: detected
  }, null, 2));

  console.log(`\n📁 Full analysis exported to: ${outputPath}\n`);
}

// Main
async function main() {
  let data;

  if (args[0] === '-') {
    // Read from stdin
    const chunks = [];
    for await (const chunk of process.stdin) {
      chunks.push(chunk);
    }
    data = Buffer.concat(chunks).toString();
  } else {
    // Read from file
    const filePath = path.resolve(args[0]);
    if (!fs.existsSync(filePath)) {
      console.error(`File not found: ${filePath}`);
      process.exit(1);
    }
    data = fs.readFileSync(filePath, 'utf8');
  }

  try {
    const reports = JSON.parse(data);
    if (!Array.isArray(reports)) {
      throw new Error('Expected an array of reports');
    }
    await analyzeReports(reports);
  } catch (e) {
    console.error('Failed to parse reports:', e.message);
    process.exit(1);
  }
}

main();
