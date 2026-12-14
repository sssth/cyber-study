import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const electron = require('electron');
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const scenarios = ['navigation-return', 'navigation-transitions', 'page-back', 'search-visibility', 'search-focus', 'content-ui', 'map-projection', 'usage-tips', 'ai-team'];
const server = await createServer({ server: { strictPort: false } });
let renderer;
let stopping = false;

function stop(code) {
  stopping = true;
  process.exitCode = code;
  renderer?.kill();
  void server.close();
}

process.once('SIGINT', () => stop(130));
process.once('SIGTERM', () => stop(143));

try {
  await server.listen();
  env.STUDY_TEST_URL = server.resolvedUrls.local[0];
  for (const scenario of scenarios) {
    if (stopping) break;
    renderer = spawn(electron, [`scripts/verify/verify-${scenario}.cjs`], { stdio: 'inherit', env });
    const code = await new Promise((resolve, reject) => {
      renderer.once('error', reject);
      renderer.once('exit', resolve);
    });
    renderer = null;
    if (code !== 0) process.exitCode ||= 1;
  }
} finally {
  await server.close();
}
