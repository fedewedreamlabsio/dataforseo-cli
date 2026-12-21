import { Command } from 'commander';
import type { DataForSeoClient } from '../client.js';
import { extractCost, extractResults } from '../client.js';
import { firstDefined, flattenItems, parsePositiveInt, toLocationCode } from '../utils/data.js';
import { formatNumber, printCost, printJson, printTable, valueOrDash } from '../utils/format.js';

interface CompetitorsOptions {
  location: string;
  language: string;
  limit: number;
  json?: boolean;
  cost?: boolean;
}

export function registerCompetitorsCommand(program: Command, client: DataForSeoClient): void {
  program
    .command('competitors <domain>')
    .description('Find competing domains')
    .option('--location <code>', 'Location code', '2840')
    .option('--language <code>', 'Language code', 'en')
    .option('--limit <n>', 'Maximum number of rows', parsePositiveInt, 10)
    .option('--json', 'Output raw JSON')
    .option('--cost', 'Show API cost for the request')
    .action(async (domain: string, options: CompetitorsOptions) => {
      const payload = [{
        target: domain,
        location_code: toLocationCode(options.location),
        language_code: options.language,
        limit: options.limit,
      }];

      const response = await client.post('/v3/dataforseo_labs/google/competitors_domain/live', payload);

      if (options.json) {
        printJson(response);
      } else {
        const rows = flattenItems(extractResults(response))
          .slice(0, options.limit)
          .map((item) => [
            valueOrDash(firstDefined(item, ['domain', 'target'])),
            formatNumber(firstDefined(item, ['intersections', 'common_keywords', 'overlapped_keywords'])),
            formatNumber(firstDefined(item, ['avg_position', 'avg_rank_position'])),
            formatNumber(firstDefined(item, ['relevance', 'competition_level', 'score'])),
          ]);

        if (rows.length === 0) {
          console.log('No competitors returned.');
        } else {
          printTable(['Domain', 'Keyword Overlap', 'Avg Position', 'Score'], rows);
        }
      }

      if (options.cost) {
        printCost(extractCost(response));
      }
    });
}
