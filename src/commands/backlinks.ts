import { Command } from 'commander';
import type { DataForSeoClient } from '../client.js';
import { extractCost, extractResults } from '../client.js';
import { firstDefined, flattenItems, parsePositiveInt } from '../utils/data.js';
import {
  formatNumber,
  printCost,
  printJson,
  printKeyValueTable,
  printTable,
  valueOrDash,
  yesNo,
} from '../utils/format.js';

interface BacklinksSummaryOptions {
  json?: boolean;
  cost?: boolean;
}

interface BacklinksListOptions {
  limit: number;
  sort: string;
  json?: boolean;
  cost?: boolean;
}

export function registerBacklinksCommand(program: Command, client: DataForSeoClient): void {
  const backlinks = program.command('backlinks').enablePositionalOptions().description('Backlink profile metrics and listings');

  backlinks
    .argument('<domain>', 'Domain to inspect')
    .option('--json', 'Output raw JSON')
    .option('--cost', 'Show API cost for the request')
    .action(async (domain: string, options: BacklinksSummaryOptions) => {
      const payload = [{
        target: domain,
      }];

      const response = await client.post('/v3/backlinks/summary/live', payload);

      if (options.json) {
        printJson(response);
      } else {
        const summary = flattenItems(extractResults(response))[0];

        if (!summary) {
          console.log('No backlink summary returned.');
        } else {
          printKeyValueTable('Backlink Summary', [
            ['Domain', domain],
            ['Total Backlinks', formatNumber(firstDefined(summary, ['backlinks', 'backlinks_count']))],
            ['Referring Domains', formatNumber(firstDefined(summary, ['referring_domains', 'referring_domains_count']))],
            ['Domain Rank', formatNumber(firstDefined(summary, ['domain_rank']))],
            ['Backlinks Spam Score', formatNumber(firstDefined(summary, ['backlinks_spam_score', 'spam_score']))],
          ]);
        }
      }

      if (options.cost) {
        printCost(extractCost(response));
      }
    });

  backlinks
    .command('list <domain>')
    .description('List backlinks pointing to a domain')
    .option('--limit <n>', 'Maximum number of rows', parsePositiveInt, 20)
    .option('--sort <field>', 'Sort field', 'rank')
    .option('--json', 'Output raw JSON')
    .option('--cost', 'Show API cost for the request')
    .action(async (domain: string, options: BacklinksListOptions) => {
      const payload = [{
        target: domain,
        mode: 'as_is',
        limit: options.limit,
        order_by: [`${options.sort},desc`],
      }];

      const response = await client.post('/v3/backlinks/backlinks/live', payload);

      if (options.json) {
        printJson(response);
      } else {
        const rows = flattenItems(extractResults(response))
          .slice(0, options.limit)
          .map((item) => [
            valueOrDash(firstDefined(item, ['source_url', 'backlink', 'url_from'])),
            valueOrDash(firstDefined(item, ['anchor', 'anchor_text'])),
            yesNo(firstDefined(item, ['dofollow', 'is_dofollow'])),
            valueOrDash(firstDefined(item, ['first_seen', 'first_seen_at'])),
            valueOrDash(firstDefined(item, ['last_seen', 'last_seen_at'])),
          ]);

        if (rows.length === 0) {
          console.log('No backlinks returned.');
        } else {
          printTable(['Source URL', 'Anchor Text', 'Dofollow', 'First Seen', 'Last Seen'], rows);
        }
      }

      if (options.cost) {
        printCost(extractCost(response));
      }
    });
}
