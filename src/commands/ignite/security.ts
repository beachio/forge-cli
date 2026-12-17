import type { Command } from 'commander';
import { getApiClient } from '../../api/client.js';
import { API_PATHS } from '../../config/constants.js';
import * as logger from '../../utils/logger.js';
import { handleCommandResult } from '../../utils/output.js';
import { igniteContext } from './shared.js';

interface SecuritySetting {
  value: unknown;
  source: string;
}

interface SecurityResponse {
  security: {
    source: string;
    live_process: boolean;
    note: string;
    settings: Record<string, SecuritySetting>;
  };
}

export function registerIgniteSecurityCommand(parent: Command): void {
  parent
    .command('security')
    .description('Show Ignite security settings from the image and stored env')
    .option('-s, --site <site>', 'Site ID, name, or token')
    .action(async (options, cmd) => {
      const { token, siteQuery } = await igniteContext(cmd, options.site);
      const spin = logger.spinner('Fetching Ignite security settings...');
      try {
        const response = await getApiClient().get<SecurityResponse>(API_PATHS.igniteSecurity, {
          token,
          query: siteQuery,
        });
        spin.stop();
        handleCommandResult(response);
        if (logger.getOutputMode() !== 'human') return;
        const settings = response.security.settings;
        logger.info('');
        logger.dim(`  ${response.security.note}`);
        logger.info('');
        logger.table(
          ['Setting', 'Value', 'Source'],
          Object.entries(settings).map(([name, setting]) => [
            name,
            setting.value == null ? '—' : String(setting.value),
            setting.source,
          ]),
        );
        logger.info('');
      } catch (err) {
        spin.stop();
        throw err;
      }
    });
}
