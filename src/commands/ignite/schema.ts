import type { Command } from 'commander';
import { getApiClient } from '../../api/client.js';
import { API_PATHS } from '../../config/constants.js';
import * as logger from '../../utils/logger.js';
import { handleCommandResult } from '../../utils/output.js';
import { igniteContext } from './shared.js';

interface SchemaClass {
  class_name: string;
  fields?: Record<string, { type?: string }>;
  class_level_permissions?: Record<string, Record<string, unknown>>;
}

interface SchemaResponse {
  schema: SchemaClass[];
}

const OPERATIONS = ['find', 'get', 'count', 'create', 'update', 'delete', 'addField'];

export function registerIgniteSchemaCommand(parent: Command): void {
  parent
    .command('schema')
    .description('Show Ignite classes, fields, and class-level permissions')
    .option('-s, --site <site>', 'Site ID, name, or token')
    .option('--class <name>', 'Limit to one class')
    .action(async (options, cmd) => {
      const { token, siteQuery } = await igniteContext(cmd, options.site);
      const query = { ...siteQuery };
      if (options.class) query.class_name = options.class;
      const spin = logger.spinner('Fetching Ignite schema...');
      try {
        const response = await getApiClient().get<SchemaResponse>(API_PATHS.igniteSchema, {
          token,
          query,
        });
        spin.stop();
        handleCommandResult(response);
        if (logger.getOutputMode() !== 'human') return;
        printSchema(response.schema);
      } catch (err) {
        spin.stop();
        throw err;
      }
    });
}

function printSchema(schema: SchemaClass[]): void {
  if (!schema.length) {
    logger.info('No classes.');
    return;
  }
  logger.info('');
  logger.table(
    ['Class', 'Fields', ...OPERATIONS],
    schema.map((entry) => [
      entry.class_name,
      String(Object.keys(entry.fields || {}).length),
      ...OPERATIONS.map((operation) => permissionSummary(entry.class_level_permissions?.[operation])),
    ]),
  );
  logger.info('');
  logger.dim('  Public means the operation allows "*". Role and user grants are in --json.');
}

function permissionSummary(rule: Record<string, unknown> | undefined): string {
  if (!rule || Object.keys(rule).length === 0) return '—';
  if (rule['*'] === true) return 'public';
  if (rule.requiresAuthentication === true) return 'auth';
  const grants = Object.keys(rule).filter((key) => rule[key] === true);
  return grants.length ? grants.join(',') : 'restricted';
}
