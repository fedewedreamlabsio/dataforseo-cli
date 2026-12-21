import { Command } from 'commander';
import type { DataForSeoClient } from '../client.js';
import { extractCost, extractResults } from '../client.js';
import { firstDefined, flattenItems, isRecord, parseCsv } from '../utils/data.js';
import { printCost, printJson, printKeyValueTable, printTable, valueOrDash } from '../utils/format.js';

interface AuditOptions {
  checks?: string;
  json?: boolean;
  cost?: boolean;
}

export function registerAuditCommand(program: Command, client: DataForSeoClient): void {
  program
    .command('audit <url>')
    .description('Run an on-page SEO audit')
    .option('--checks <list>', 'Filter the returned checks by comma-separated names')
    .option('--json', 'Output raw JSON')
    .option('--cost', 'Show API cost for the request')
    .action(async (url: string, options: AuditOptions) => {
      const checks = parseCsv(options.checks);

      const payload = [{ url }];

      const response = await client.post('/v3/on_page/instant_pages', payload);

      if (options.json) {
        printJson(response);
      } else {
        const result = flattenItems(extractResults(response))[0];

        if (!result) {
          console.log('No audit data returned.');
        } else {
          const values = result.checks;
          if (isRecord(values)) {
            const names = checks.length ? checks : Object.keys(values).sort();
            const rows = names.map((name) => [
              name, Object.hasOwn(values, name) ? valueOrDash(values[name]) : 'unavailable',
            ]);
            if (rows.length) printKeyValueTable('Page checks', rows);
          }

          const metrics = firstDefined(result, ['metrics', 'page_metrics', 'summary']);
          if (isRecord(metrics)) {
            const rows = Object.entries(metrics)
              .slice(0, 15)
              .map(([key, value]) => [key, valueOrDash(value)]);
            if (rows.length > 0) {
              printKeyValueTable('Audit Metrics', rows);
            }
          }

          const issues = firstDefined(result, ['issues', 'detected_issues']);
          if (Array.isArray(issues) && issues.length > 0) {
            const rows = issues.slice(0, 20).map((issue, index) => {
              if (isRecord(issue)) {
                return [
                  index + 1,
                  valueOrDash(firstDefined(issue, ['severity', 'level', 'type'])),
                  valueOrDash(firstDefined(issue, ['message', 'title', 'description'])),
                ];
              }

              return [index + 1, '-', valueOrDash(issue)];
            });

            printTable(['#', 'Severity', 'Issue'], rows);
          }

          const recommendations = firstDefined(result, ['recommendations']);
          if (Array.isArray(recommendations) && recommendations.length > 0) {
            const rows = recommendations.slice(0, 20).map((entry, index) => [index + 1, valueOrDash(entry)]);
            printTable(['#', 'Recommendation'], rows);
          }

          const noStructuredOutput = !isRecord(values) && !isRecord(metrics)
            && !(Array.isArray(issues) && issues.length > 0)
            && !(Array.isArray(recommendations) && recommendations.length > 0);

          if (noStructuredOutput) {
            printJson(result);
          }
        }
      }

      if (options.cost) {
        printCost(extractCost(response));
      }
    });
}
