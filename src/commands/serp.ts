import { Command, Option, InvalidArgumentError } from 'commander';
import type { DataForSeoClient } from '../client.js';
import { extractCost, extractResults } from '../client.js';
import { firstDefined, flattenItems, parsePositiveInt, toLocationCode } from '../utils/data.js';
import { printCost, printJson, printTable, valueOrDash } from '../utils/format.js';

interface SerpOptions {
  location: string;
  language: string;
  limit: number;
  device: 'desktop' | 'mobile';
  json?: boolean;
  cost?: boolean;
}

export function registerSerpCommand(program: Command, client: DataForSeoClient): void {
  program
    .command('serp <keyword>')
    .description('Fetch live Google organic SERP results for a keyword')
    .option('--location <code>', 'Location code', '2840')
    .option('--language <code>', 'Language code', 'en')
    .option('--limit <n>', 'Maximum number of results', parsePositiveInt, 10)
    .addOption(new Option('--device <type>', 'Device type').choices(['desktop', 'mobile']).default('desktop'))
    .option('--json', 'Output raw JSON')
    .option('--cost', 'Show API cost for the request')
    .action(async (keyword: string, options: SerpOptions) => {
      if (options.limit > 200) throw new InvalidArgumentError('SERP limit cannot exceed 200.');
      const normalizedDevice = options.device === 'mobile' ? 'mobile' : 'desktop';

      const payload = [{
        keyword,
        location_code: toLocationCode(options.location),
        language_code: options.language,
        device: normalizedDevice,
        os: normalizedDevice === 'mobile' ? 'android' : 'windows',
        depth: options.limit,
      }];

      const response = await client.post('/v3/serp/google/organic/live/advanced', payload);

      if (options.json) {
        printJson(response);
      } else {
        const rows = flattenItems(extractResults(response))
          .filter((item) => {
            const type = firstDefined(item, ['type']);
            if (typeof type !== 'string') {
              return true;
            }

            return type.toLowerCase().includes('organic');
          })
          .slice(0, options.limit)
          .map((item) => [
            valueOrDash(firstDefined(item, ['rank_group', 'rank_absolute', 'position'])),
            valueOrDash(firstDefined(item, ['title'])),
            valueOrDash(firstDefined(item, ['url', 'domain'])),
            valueOrDash(firstDefined(item, ['description', 'snippet'])),
          ]);

        if (rows.length === 0) {
          console.log('No SERP results returned.');
        } else {
          printTable(['Position', 'Title', 'URL', 'Description'], rows);
        }
      }

      if (options.cost) {
        printCost(extractCost(response));
      }
    });
}
