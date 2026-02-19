#!/usr/bin/env node
// Interactive CLI tool for testing the SlopDetector

const readline = require('readline');
const SlopDetector = require('./detector.js');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function prompt(question) {
  return new Promise(resolve => rl.question(question, resolve));
}

async function main() {
  console.log('\n🛑 SlopStopper Detector Test Tool\n');

  // Get text input
  const text = await prompt('Enter text to analyze:\n> ');

  if (!text.trim()) {
    console.log('No text provided. Exiting.');
    rl.close();
    return;
  }

  // Get sensitivity level
  console.log('\nSelect sensitivity level:');
  console.log('  1. Low (threshold: 40)');
  console.log('  2. Medium (threshold: 30)');
  console.log('  3. High (threshold: 20)');

  const choice = await prompt('> ');

  const sensitivityMap = {
    '1': 'low',
    '2': 'medium',
    '3': 'high',
    'low': 'low',
    'medium': 'medium',
    'high': 'high'
  };

  const sensitivity = sensitivityMap[choice.toLowerCase()] || 'medium';

  // Run detection
  const detector = new SlopDetector({ sensitivity });
  const result = detector.analyze(text);

  // Display results
  console.log('\n' + '='.repeat(50));
  console.log('RESULTS');
  console.log('='.repeat(50));
  console.log(`Sensitivity: ${sensitivity}`);
  console.log(`Score: ${result.score}`);
  console.log(`Threshold: ${result.threshold}`);
  console.log(`Flagged: ${result.isSlop ? '🚨 YES' : '✅ NO'}`);
  console.log(`Confidence: ${result.confidence}%`);

  if (result.signals.length > 0) {
    console.log('\nSignals detected:');
    result.signals.forEach(s => console.log(`  • ${s}`));
  } else {
    console.log('\nNo signals detected.');
  }

  console.log('='.repeat(50) + '\n');

  // Ask if user wants to test another
  const again = await prompt('Test another? (y/n): ');
  if (again.toLowerCase() === 'y') {
    await main();
  } else {
    rl.close();
  }
}

main().catch(err => {
  console.error('Error:', err);
  rl.close();
});
