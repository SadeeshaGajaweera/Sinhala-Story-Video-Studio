import { synthesizeSegment } from './services/ttsService.js';
import fs from 'fs';

async function testDialogue() {
  console.log('Testing Dialogue Synthesis with ElevenLabs...');
  
  // Test Male dialogue segment
  const maleDialogue = {
    text: '“ඔයා එනකල් මං මුළු ජීවිත කාලයම වුණත් මෙතන බලාගෙන ඉන්න ලෑස්තියි, නිර්මලා.”',
    type: 'dialogue',
    speaker_gender: 'male',
    emotion: 'romantic',
    intensity: 4
  };

  const res = await synthesizeSegment(maleDialogue, {
    elevenKey: process.env.ELEVENLABS_API_KEY || 'sk_13ffb30a468a4293d0e843532b0ae5a86dfdca0fd09f388e',
    femaleVoiceId: 'Xb7hH8MSUJpSbSDYk0k2',
    maleVoiceId: 'JBFqnCBsd6RMkjVDRZzb'
  });

  console.log('Synthesis Result:');
  console.log('- Provider:', res.activeProvider);
  console.log('- File:', res.filePath);
  console.log('- Size:', fs.statSync(res.filePath).size, 'bytes');

  // Test Female dialogue segment
  const femaleDialogue = {
    text: '“මට බයයි කසුන්... අපි දෙන්නට කවදාහරි වෙන් වෙන්න වේවිද කියලා.”',
    type: 'dialogue',
    speaker_gender: 'female',
    emotion: 'tender',
    intensity: 4
  };

  const resFemale = await synthesizeSegment(femaleDialogue, {
    elevenKey: process.env.ELEVENLABS_API_KEY || 'sk_13ffb30a468a4293d0e843532b0ae5a86dfdca0fd09f388e',
    femaleVoiceId: 'Xb7hH8MSUJpSbSDYk0k2',
    maleVoiceId: 'JBFqnCBsd6RMkjVDRZzb'
  });

  console.log('\nFemale Dialogue Result:');
  console.log('- Provider:', resFemale.activeProvider);
  console.log('- File:', resFemale.filePath);
  console.log('- Size:', fs.statSync(resFemale.filePath).size, 'bytes');
  console.log('\n>>> BOTH MALE AND FEMALE REALISTIC DIALOGUES GENERATED SUCCESSFULLY! <<<');
}

testDialogue().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});
