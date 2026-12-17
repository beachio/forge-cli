import type { Command } from 'commander';
import { getApiClient } from '../../api/client.js';
import { API_PATHS } from '../../config/constants.js';
import * as logger from '../../utils/logger.js';
import { handleCommandResult } from '../../utils/output.js';
import { ForgeError } from '../../utils/errors.js';
import {
  igniteContext,
  readCloudCodeFile,
  type IgniteStatusResponse,
  type IgniteVersion,
} from './shared.js';

interface PushResponse {
  cloud_code: IgniteVersion & { status: string };
}

export function registerIgniteCodeCommand(parent: Command): void {
  const code = parent.command('code').description('Deploy Ignite cloud code from a local file');

  code
    .command('push')
    .description('Create a new cloud code version from a local file and deploy it')
    .option('-s, --site <site>', 'Site ID, name, or token')
    .option('-f, --file <path>', 'Cloud code file (default: ignite_cloud_code in forge.json)')
    .option('-m, --message <text>', 'Version description')
    .option('--wait', 'Wait until the deploy finishes')
    .action(async (options, cmd) => {
      const { token, siteQuery } = await igniteContext(cmd, options.site);
      const customCode = readCloudCodeFile(options.file);
      const spin = logger.spinner('Pushing cloud code...');
      try {
        const client = getApiClient();
        const response = await client.post<PushResponse>(API_PATHS.igniteCode, {
          token,
          query: siteQuery,
          body: {
            custom_code: customCode,
            message: options.message,
          },
        });
        spin.stop();

        if (options.wait) {
          const settled = await waitForDeploy(token, siteQuery, response.cloud_code.id);
          handleCommandResult(settled);
          if (logger.getOutputMode() !== 'human') return;
          const version = settled.ignite.current_cloud_code_version;
          if (version?.deploy_status === 'failed') {
            throw new ForgeError(`Cloud code v${version.scoped_id ?? ''} failed to deploy.`);
          }
          logger.success(`Deployed cloud code v${version?.scoped_id ?? response.cloud_code.scoped_id}.`);
          return;
        }

        handleCommandResult(response);
        if (logger.getOutputMode() !== 'human') return;
        logger.success(
          `Created cloud code v${response.cloud_code.scoped_id ?? response.cloud_code.id}. Deploying.`,
        );
      } catch (err) {
        spin.stop();
        throw err;
      }
    });
}

async function waitForDeploy(
  token: string | undefined,
  siteQuery: Record<string, string>,
  versionId: number,
): Promise<IgniteStatusResponse> {
  const client = getApiClient();
  const deadline = Date.now() + 90_000;
  let latest: IgniteStatusResponse | undefined;

  while (Date.now() < deadline) {
    latest = await client.get<IgniteStatusResponse>(API_PATHS.ignite, { token, query: siteQuery });
    const version = latest.ignite.current_cloud_code_version;
    if (
      version?.id === versionId &&
      (version.deploy_status === 'deployed' || version.deploy_status === 'failed')
    ) {
      return latest;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  throw new ForgeError('Timed out waiting for the cloud code deploy.');
}
