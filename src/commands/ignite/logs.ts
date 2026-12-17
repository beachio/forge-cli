import type { Command } from 'commander';
import { getApiClient } from '../../api/client.js';
import { API_PATHS } from '../../config/constants.js';
import * as logger from '../../utils/logger.js';
import { handleCommandResult } from '../../utils/output.js';
import { igniteContext } from './shared.js';

interface LogsResponse {
  logs: Array<{ time: string | null; message: string }>;
  count: number;
}

export function registerIgniteLogsCommand(parent: Command): void {
  parent
    .command('logs')
    .description('Read recent Ignite server logs')
    .option('-s, --site <site>', 'Site ID, name, or token')
    .option('--limit <n>', 'Number of lines (max 500)')
    .action(async (options, cmd) => {
      const { token, siteQuery } = await igniteContext(cmd, options.site);
      const query = { ...siteQuery };
      if (options.limit) query.limit = options.limit;
      const spin = logger.spinner('Fetching Ignite logs...');
      try {
        const response = await getApiClient().get<LogsResponse>(API_PATHS.igniteLogs, {
          token,
          query,
        });
        spin.stop();
        handleCommandResult(response);
        if (logger.getOutputMode() !== 'human') return;
        if (!response.logs.length) {
          logger.info('No logs yet.');
          return;
        }
        logger.info('');
        for (const line of response.logs) {
          logger.info(`  ${line.time || ''}  ${line.message}`);
        }
        logger.info('');
      } catch (err) {
        spin.stop();
        throw err;
      }
    });
}
