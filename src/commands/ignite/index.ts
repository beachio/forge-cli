import type { Command } from 'commander';
import { registerIgniteStatusCommand } from './status.js';
import { registerIgniteLogsCommand } from './logs.js';
import { registerIgniteSchemaCommand } from './schema.js';
import { registerIgniteRolesCommand } from './roles.js';
import { registerIgniteSecurityCommand } from './security.js';
import { registerIgniteCodeCommand } from './code.js';

export function registerIgniteCommands(program: Command): void {
  const ignite = program
    .command('ignite')
    .description('Inspect Forge Ignite and deploy cloud code')
    .option('-s, --site <site>', 'Site ID, name, or token');

  registerIgniteStatusCommand(ignite);
  registerIgniteLogsCommand(ignite);
  registerIgniteSchemaCommand(ignite);
  registerIgniteRolesCommand(ignite);
  registerIgniteSecurityCommand(ignite);
  registerIgniteCodeCommand(ignite);
}
