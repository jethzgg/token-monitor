import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createTokenMonitorServer } from './server.js';
import { resolveDataDir, SettingsStore } from './settingsStore.js';
import { TranscriptParser } from './transcriptParser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveUiHtmlPath(): string {
  const envHtml =
    process.env.TOKEN_MONITOR_APP_HTML || process.env.CONTEXT_MONITOR_APP_HTML;
  if (envHtml) {
    return envHtml;
  }
  // When bundled to dist/server.mjs, __dirname is dist/ and UI is dist/ui/index.html
  return path.resolve(__dirname, 'ui/index.html');
}

async function main(): Promise<void> {
  const dataDir = resolveDataDir();
  const server = createTokenMonitorServer({
    parser: new TranscriptParser(),
    settingsStore: new SettingsStore(dataDir),
    uiHtmlPath: resolveUiHtmlPath(),
  });
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('token-monitor MCP server error:', err);
  process.exit(1);
});
