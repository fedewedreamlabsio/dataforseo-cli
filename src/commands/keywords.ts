import { Command } from 'commander';
import type { DataForSeoClient } from '../client.js';
import { extractCost, extractResults } from '../client.js';
import { firstDefined, flattenItems, parsePositiveInt, toLocationCode } from '../utils/data.js';
import { formatCurrency, formatNumber, printCost, printJson, printTable, valueOrDash } from '../utils/format.js';

interface KeywordOptions {
  location: string;
  language: string;
  limit?: number;
  json?: boolean;
  cost?: boolean;
}

interface SuggestOptions extends KeywordOptions {
  limit: number;
}

export function registerKeywordsCommand(program: Command, client: DataForSeoClient): void {
  const keywords = program.command('keywords').enablePositionalOptions().description('Keyword metrics and suggestions');

  keywords
    .argument('<keyword>', 'Keyword to inspect')
    .option('--location <code>', 'Location code', '2840')
    .option('--language <code>', 'Language code', 'en')
    .option('--limit <n>', 'Maximum number of rows', parsePositiveInt)
    .option('--json', 'Output raw JSON')
    .option('--cost', 'Show API cost for the request')
    .action(async (keyword: string, options: KeywordOptions) => {
      const payload = [{
        keywords: [keyword],
        location_code: toLocationCode(options.location),
        language_code: options.language,
      }];

      const response = await client.post('/v3/keywords_data/google_ads/search_volume/live', payload);

      if (options.json) {
        printJson(response);
      } else {
        const results = flattenItems(extractResults(response));
        const rows = results
          .slice(0, options.limit ?? results.length)
          .map((item) => [
            valueOrDash(firstDefined(item, ['keyword'])),
            formatNumber(firstDefined(item, ['search_volume', 'keyword_info.search_volume'])),
            formatCurrency(firstDefined(item, ['cpc', 'keyword_info.cpc'])),
            formatNumber(firstDefined(item, ['competition', 'keyword_info.competition', 'competition_index'])),
            formatNumber(firstDefined(item, [
              'keyword_difficulty',
              'keyword_info.keyword_difficulty',
              'keyword_properties.keyword_difficulty',
            ])),
          ]);

        if (rows.length === 0) {
          console.log('No keyword metrics returned.');
        } else {
          printTable(['Keyword', 'Search Volume', 'CPC', 'Competition', 'Difficulty'], rows);
        }
      }

      if (options.cost) {
        printCost(extractCost(response));
      }
    });

  keywords
    .command('suggest <keyword>')
    .description('Get keyword suggestions/ideas')
    .option('--location <code>', 'Location code', '2840')
    .option('--language <code>', 'Language code', 'en')
    .option('--limit <n>', 'Maximum number of rows', parsePositiveInt, 20)
    .option('--json', 'Output raw JSON')
    .option('--cost', 'Show API cost for the request')
    .action(async (keyword: string, options: SuggestOptions) => {
      const payload = [{
        keyword,
        location_code: toLocationCode(options.location),
        language_code: options.language,
        limit: options.limit,
      }];

      const response = await client.post('/v3/dataforseo_labs/google/keyword_suggestions/live', payload);

      if (options.json) {
        printJson(response);
      } else {
        const rows = flattenItems(extractResults(response))
          .slice(0, options.limit)
          .map((item) => [
            valueOrDash(firstDefined(item, ['keyword', 'keyword_data.keyword'])),
            formatNumber(firstDefined(item, ['search_volume', 'keyword_info.search_volume', 'keyword_data.keyword_info.search_volume'])),
            formatCurrency(firstDefined(item, ['cpc', 'keyword_info.cpc', 'keyword_data.keyword_info.cpc'])),
            formatNumber(firstDefined(item, ['competition', 'keyword_info.competition', 'keyword_data.keyword_info.competition'])),
            formatNumber(firstDefined(item, [
              'keyword_difficulty',
              'keyword_properties.keyword_difficulty',
              'keyword_data.keyword_properties.keyword_difficulty',
            ])),
          ]);

        if (rows.length === 0) {
          console.log('No suggestions returned.');
        } else {
          printTable(['Keyword', 'Search Volume', 'CPC', 'Competition', 'Difficulty'], rows);
        }
      }

      if (options.cost) {
        printCost(extractCost(response));
      }
    });
}
