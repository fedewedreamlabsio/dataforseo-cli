import chalk from 'chalk';
import Table from 'cli-table3';

export function printTable(headers: string[], rows: Array<Array<unknown>>): void {
  const table = new Table({
    head: headers.map((header) => chalk.bold(header)),
    style: { head: [], border: ['gray'] },
    wordWrap: true,
  });

  rows.forEach((row) => {
    table.push(row.map((value) => formatCell(value)));
  });

  console.log(table.toString());
}

export function printKeyValueTable(title: string, entries: Array<Array<unknown>>): void {
  console.log(chalk.cyan.bold(title));
  printTable(['Metric', 'Value'], entries);
}

export function printJson(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

export function printCost(cost: number | null): void {
  if (cost === null) {
    return;
  }

  console.error(chalk.gray(`API cost: $${cost.toFixed(5)}`));
}

export function formatNumber(value: unknown): string {
  if (typeof value === 'number') {
    return value.toLocaleString();
  }

  if (typeof value === 'string' && value.trim().length > 0) {
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      return numeric.toLocaleString();
    }
  }

  return '-';
}

export function formatCurrency(value: unknown): string {
  if (typeof value === 'number') {
    return `$${value.toFixed(2)}`;
  }

  if (typeof value === 'string' && value.trim().length > 0) {
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      return `$${numeric.toFixed(2)}`;
    }
  }

  return '-';
}

export function yesNo(value: unknown): string {
  return value ? 'yes' : 'no';
}

export function valueOrDash(value: unknown): string {
  if (value === null || value === undefined) {
    return '-';
  }

  if (typeof value === 'string') {
    return value.trim().length ? value : '-';
  }

  if (typeof value === 'number') {
    return value.toLocaleString();
  }

  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }

  return JSON.stringify(value);
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '-';
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value.toLocaleString() : '-';
  }

  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }

  return JSON.stringify(value);
}
