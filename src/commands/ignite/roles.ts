import type { Command } from 'commander';
import { getApiClient } from '../../api/client.js';
import { API_PATHS } from '../../config/constants.js';
import * as logger from '../../utils/logger.js';
import { handleCommandResult } from '../../utils/output.js';
import { igniteContext } from './shared.js';

interface RoleRow {
  id: string;
  name: string;
  acl?: Record<string, { read?: boolean; write?: boolean }>;
  user_count: number | null;
}

export function registerIgniteRolesCommand(parent: Command): void {
  parent
    .command('roles')
    .description('List Ignite user roles and their ACLs')
    .option('-s, --site <site>', 'Site ID, name, or token')
    .action(async (options, cmd) => {
      const { token, siteQuery } = await igniteContext(cmd, options.site);
      const spin = logger.spinner('Fetching Ignite roles...');
      try {
        const response = await getApiClient().get<{ roles: RoleRow[] }>(API_PATHS.igniteRoles, {
          token,
          query: siteQuery,
        });
        spin.stop();
        handleCommandResult(response);
        if (logger.getOutputMode() !== 'human') return;
        if (!response.roles.length) {
          logger.info('No roles.');
          return;
        }
        logger.info('');
        logger.table(
          ['Role', 'Users', 'ACL'],
          response.roles.map((role) => [
            role.name,
            role.user_count == null ? '—' : String(role.user_count),
            summarizeAcl(role.acl),
          ]),
        );
        logger.info('');
      } catch (err) {
        spin.stop();
        throw err;
      }
    });
}

function summarizeAcl(acl: RoleRow['acl']): string {
  if (!acl) return '—';
  return Object.entries(acl)
    .map(([subject, access]) => {
      const flags = [access?.read ? 'read' : null, access?.write ? 'write' : null]
        .filter(Boolean)
        .join('+');
      return `${subject}:${flags || 'none'}`;
    })
    .join(' ');
}
