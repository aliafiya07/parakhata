import { Geniffy } from 'geniffy';

if (!process.env.GENIFFY_API_KEY) {
  console.error('Set GENIFFY_API_KEY before running this test.');
  process.exit(1);
}
const client = new Geniffy();
const spaceName = `khata_smoke_${Date.now()}`;
try {
  const mem = client.space(spaceName);
  const marker = `Geniffy smoke test marker ${Date.now()}: customer requested 3 kg test rice.`;
  const source = await mem.memories.add(marker);
  await mem.sources.wait(source.id);
  const briefing = await mem.briefing({ cue: 'What quantity of test rice did the customer request?' });
  if (!briefing.includes('3 kg') && !briefing.includes('3kg')) {
    throw new Error('The saved test note was not found in briefing().');
  }
  console.log('Geniffy write → wait → briefing retrieval passed.');
} finally {
  await client.forgetSpace(spaceName);
  console.log('Temporary smoke-test space erased.');
}
