#!/usr/bin/env node
import chalk from 'chalk';
import { Command } from 'commander';
import { registerAuditCommand } from './commands/audit.js';
import { registerBacklinksCommand } from './commands/backlinks.js';
import { registerCompetitorsCommand } from './commands/competitors.js';
import { registerKeywordsCommand } from './commands/keywords.js';
import { registerRankCommand } from './commands/rank.js';
import { registerSerpCommand } from './commands/serp.js';
import { DataForSeoApiError, DataForSeoClient } from './client.js';
import { loadDataForSeoAuthToken } from './utils/auth.js';

async function main(): Promise<void> {
  const client = new DataForSeoClient(loadDataForSeoAuthToken);

  const program = new Command();
  program
    .name('seo')
    .enablePositionalOptions()
    .description('CLI wrapper around the DataForSEO API')
    .version('0.1.0')
    .showHelpAfterError();

  registerKeywordsCommand(program, client);
  registerSerpCommand(program, client);
  registerBacklinksCommand(program, client);
  registerAuditCommand(program, client);
  registerRankCommand(program, client);
  registerCompetitorsCommand(program, client);

  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    handleError(error);
  }
}

function handleError(error: unknown): never {
  if (error instanceof DataForSeoApiError) {
    const lines: string[] = ['DataForSEO request failed.'];

    if (error.httpStatus === 401) {
      lines.push('Authentication failed. Check DATAFORSEO_AUTH or Keychain credentials.');
    }

    if (error.httpStatus === 429 || /rate/i.test(error.statusMessage ?? '')) {
      lines.push('Rate limit reached. Retry after a short delay.');
    }

    if (error.httpStatus !== undefined) {
      lines.push(`HTTP status: ${error.httpStatus}`);
    }

    if (error.statusCode !== undefined) {
      lines.push(`DataForSEO status code: ${error.statusCode}`);
    }

    if (error.statusMessage) {
      lines.push(`DataForSEO message: ${error.statusMessage}`);
    }

    lines.push(`Details: ${error.message}`);

    console.error(chalk.red(lines.join('\n')));
    process.exit(1);
  }

  if (error instanceof Error) {
    console.error(chalk.red(error.message));
  } else {
    console.error(chalk.red('Unexpected error occurred.'));
  }

  process.exit(1);
}

main().catch(handleError);
