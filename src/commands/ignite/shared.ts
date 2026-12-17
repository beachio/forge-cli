import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import type { Command } from 'commander';
import { resolveAuth } from '../../auth/resolver.js';
import { readForgeConfig } from '../../config/forge-config.js';
import { resolveFeedbackSiteQuery } from '../feedback/shared.js';
import { ForgeError } from '../../utils/errors.js';

export interface IgniteContext {
  token?: string;
  siteQuery: Record<string, string>;
}

export interface IgniteVersion {
  id: number;
  scoped_id: number | null;
  description: string | null;
  deploy_status: string | null;
  deploy_method: string | null;
  deployed_at: string | null;
  created_at: string | null;
}

export interface IgniteStatus {
  parse_setting_id: number;
  site_id: number;
  site_url: string;
  app_id: string;
  server_url: string | null;
  parse_url: string | null;
  dashboard_url: string | null;
  deployed: boolean;
  deploying: boolean;
  billing_status: string | null;
  ignite_entitled: boolean;
  hosting_provider: string | null;
  cloud_code_status: string;
  code_type: string | null;
  folder_locked: boolean;
  logs_available: boolean;
  current_cloud_code_version: IgniteVersion | null;
}

export interface IgniteStatusResponse {
  ignite: IgniteStatus;
}

export function igniteContext(cmd: Command, site?: string): Promise<IgniteContext> {
  const { programOpts, igniteOpts } = splitAncestors(cmd);
  const flagToken = programOpts.token as string | undefined;
  const auth = resolveAuth({ token: flagToken });
  return resolveFeedbackSiteQuery({
    site: site || (igniteOpts.site as string | undefined),
    siteToken: programOpts.siteToken as string | undefined,
    token: auth.tokenType === 'cli' ? auth.token : flagToken,
  }).then((siteQuery) => ({ token: auth.token, siteQuery }));
}

export function cloudCodePath(file?: string): string {
  const configured = file || readForgeConfig()?.ignite_cloud_code;
  if (!configured) {
    throw new ForgeError(
      'Cloud code file required. Pass --file <path> or set ignite_cloud_code in forge.json.',
    );
  }
  return isAbsolute(configured) ? configured : resolve(process.cwd(), configured);
}

export function readCloudCodeFile(file?: string): string {
  const path = cloudCodePath(file);
  try {
    return readFileSync(path, 'utf8');
  } catch {
    throw new ForgeError(`Could not read cloud code file: ${path}`);
  }
}

function splitAncestors(cmd: Command): {
  programOpts: Record<string, unknown>;
  igniteOpts: Record<string, unknown>;
} {
  let programOpts: Record<string, unknown> = {};
  let igniteOpts: Record<string, unknown> = {};
  let current: Command | null | undefined = cmd;
  while (current) {
    if (current.name() === 'ignite') igniteOpts = current.opts();
    if (!current.parent) programOpts = current.opts();
    current = current.parent ?? undefined;
  }
  return { programOpts, igniteOpts };
}
