import { Command } from 'commander';
import type { DataForSeoClient } from '../client.js';
import { extractCost, extractResults } from '../client.js';
import { firstDefined, flattenItems, parsePositiveInt, toLocationCode } from '../utils/data.js';
import { formatNumber, printCost, printJson, printTable, valueOrDash } from '../utils/format.js';

interface RankOptions {
  location: string;
  language: string;
  limit: number;
  json?: boolean;
  cost?: boolean;
}

export function registerRankCommand(program: Command, client: DataForSeoClient): void {
  program
    .command('rank <domain>')
    .description('Get ranked keywords for a domain')
    .option('--location <code>', 'Location code', '2840')
    .option('--language <code>', 'Language code', 'en')
    .option('--limit <n>', 'Maximum number of rows', parsePositiveInt, 20)
    .option('--json', 'Output raw JSON')
    .option('--cost', 'Show API cost for the request')
    .action(async (domain: string, options: RankOptions) => {
      const payload = [{
        target: domain,
        location_code: toLocationCode(options.location),
        language_code: options.language,
        limit: options.limit,
      }];

      const response = await client.post('/v3/dataforseo_labs/google/ranked_keywords/live', payload);

      if (options.json) {
        printJson(response);
      } else {
        const rows = flattenItems(extractResults(response))
          .slice(0, options.limit)
          .map((item) => [
            valueOrDash(firstDefined(item, ['keyword', 'keyword_data.keyword'])),
            valueOrDash(firstDefined(item, ['rank_absolute', 'rank_group', 'position'])),
            formatNumber(firstDefined(item, ['search_volume', 'keyword_data.keyword_info.search_volume'])),
          ]);

        if (rows.length === 0) {
          console.log('No ranked keywords returned.');
        } else {
          printTable(['Keyword', 'Position', 'Search Volume'], rows);
        }
      }

      if (options.cost) {
        printCost(extractCost(response));
      }
    });
}
