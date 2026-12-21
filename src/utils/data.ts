import { InvalidArgumentError } from 'commander';

export function parsePositiveInt(value: string): number {
  const parsed = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new InvalidArgumentError('Must be a positive integer.');
  }

  return parsed;
}

export function toLocationCode(value: string): number {
  const code = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(code) || code <= 0) {
    throw new InvalidArgumentError('Location code must be a positive integer.');
  }

  return code;
}

export function pick(obj: unknown, path: string): unknown {
  if (!isRecord(obj)) {
    return undefined;
  }

  const segments = path.split('.');
  let current: unknown = obj;

  for (const segment of segments) {
    if (!isRecord(current)) {
      return undefined;
    }

    current = current[segment];
  }

  return current;
}

export function firstDefined(obj: unknown, paths: string[]): unknown {
  for (const path of paths) {
    const value = pick(obj, path);
    if (value !== undefined && value !== null) {
      return value;
    }
  }

  return undefined;
}

export function flattenItems(results: unknown[]): Array<Record<string, unknown>> {
  const output: Array<Record<string, unknown>> = [];

  for (const result of results) {
    if (!isRecord(result)) {
      continue;
    }

    const items = result.items;
    if (Array.isArray(items)) {
      for (const item of items) {
        if (isRecord(item)) {
          output.push(item);
        }
      }
      continue;
    }

    output.push(result);
  }

  return output;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function parseCsv(values?: string): string[] {
  if (!values) {
    return [];
  }

  return values
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}
