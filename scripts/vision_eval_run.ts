/**
 * Runs the BASEERAH vision engine on the manually annotated images and writes its polygons,
 * to be scored against the CVAT labels by scripts/vision_eval_score.py.
 * Run from frontend/:  npx sucrase-node ../scripts/vision_eval_run.ts <image_dir> <out.json>
 * Needs ANTHROPIC_API_KEY (read from frontend/.env.local when present). Each image is one billed request.
 */
import fs from 'fs';
import path from 'path';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Result, SYSTEM, VISION_MODEL } from '../frontend/src/lib/server/visionPrompt';

const envFile = path.resolve('.env.local');
if (!process.env.ANTHROPIC_API_KEY && fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*ANTHROPIC_API_KEY\s*=\s*"?([^"\s]+)"?/);
    if (m) process.env.ANTHROPIC_API_KEY = m[1];
  }
}

async function main() {
  const [dir, out] = process.argv.slice(2);
  const client = new Anthropic();
  const results: Record<string, unknown> = {};
  let inTok = 0, outTok = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.jpg')).sort()) {
    const data = fs.readFileSync(path.join(dir, f)).toString('base64');
    const r = await client.beta.messages.parse({
      model: VISION_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(Result) },
      system: SYSTEM,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
        { type: 'text', text: 'Mark every damage region in this wall photo.' }
      ] }]
    });
    inTok += r.usage.input_tokens; outTok += r.usage.output_tokens;
    results[f.replace('.jpg', '')] = r.stop_reason === 'refusal' ? { refused: true } : r.parsed_output;
    console.log(f, r.stop_reason, (r.parsed_output?.detections || []).map((d) => d.damage_class).join(', '));
  }
  fs.writeFileSync(out, JSON.stringify(results, null, 1));
  console.log('tokens in/out', inTok, outTok);
}
main().catch((e) => { console.error(e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e); process.exit(1); });
