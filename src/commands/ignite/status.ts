import type { Command } from 'commander';
import { getApiClient } from '../../api/client.js';
import { API_PATHS } from '../../config/constants.js';
import * as logger from '../../utils/logger.js';
import { handleCommandResult } from '../../utils/output.js';
import { igniteContext, type IgniteStatusResponse } from './shared.js';

export function registerIgniteStatusCommand(parent: Command): void {
  parent
    .command('status')
    .description('Show Ignite deploy state, URLs, and the current cloud code version')
    .option('-s, --site <site>', 'Site ID, name, or token')
    .action(async (options, cmd) => {
      const { token, siteQuery } = await igniteContext(cmd, options.site);
      const spin = logger.spinner('Fetching Ignite status...');
      try {
        const response = await getApiClient().get<IgniteStatusResponse>(API_PATHS.ignite, {
          token,
          query: siteQuery,
        });
        spin.stop();
        handleCommandResult(response);
        if (logger.getOutputMode() !== 'human') return;
        printStatus(response.ignite);
      } catch (err) {
        spin.stop();
        throw err;
      }
    });
}

function printStatus(ignite: IgniteStatusResponse['ignite']): void {
  const version = ignite.current_cloud_code_version;
  logger.info('');
  logger.info(`  ${ignite.site_url}`);
  logger.info(`  Server     ${ignite.server_url || '—'}`);
  logger.info(`  Dashboard  ${ignite.dashboard_url || '—'}`);
  logger.info(`  App ID     ${ignite.app_id}`);
  logger.info(
    `  Deploy     ${ignite.deploying ? 'deploying' : ignite.deployed ? 'deployed' : 'not deployed'}`,
  );
  logger.info(`  Billing    ${ignite.billing_status || '—'} (${ignite.ignite_entitled ? 'entitled' : 'not entitled'})`);
  logger.info(`  Cloud code ${ignite.cloud_code_status}${ignite.folder_locked ? ' (folder)' : ''}`);
  if (version) {
    logger.info(
      `  Version    v${version.scoped_id ?? '—'} ${version.deploy_status || ''} ${version.description || ''}`.trim(),
    );
  }
  logger.info(`  Logs       ${ignite.logs_available ? 'available' : 'unavailable'}`);
  logger.info('');
}
