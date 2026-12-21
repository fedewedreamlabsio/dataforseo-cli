export interface DataForSeoTask<T = unknown> {
  id?: string;
  status_code?: number;
  status_message?: string;
  cost?: number;
  result?: T[];
  [key: string]: unknown;
}

export interface DataForSeoResponse<T = unknown> {
  status_code: number;
  status_message: string;
  cost?: number;
  tasks?: Array<DataForSeoTask<T>>;
  [key: string]: unknown;
}

export class DataForSeoApiError extends Error {
  readonly httpStatus?: number;
  readonly statusCode?: number;
  readonly statusMessage?: string;
  readonly details?: unknown;

  constructor(message: string, params?: {
    httpStatus?: number;
    statusCode?: number;
    statusMessage?: string;
    details?: unknown;
  }) {
    super(message);
    this.name = 'DataForSeoApiError';
    this.httpStatus = params?.httpStatus;
    this.statusCode = params?.statusCode;
    this.statusMessage = params?.statusMessage;
    this.details = params?.details;
  }
}

type AuthProvider = () => Promise<string>;

export class DataForSeoClient {
  private readonly baseUrl: string;
  private readonly authProvider: AuthProvider;
  private authToken?: string;

  constructor(authProvider: AuthProvider, baseUrl = 'https://api.dataforseo.com') {
    this.authProvider = authProvider;
    this.baseUrl = baseUrl;
  }

  async post<T = unknown>(endpoint: string, tasks: unknown[]): Promise<DataForSeoResponse<T>> {
    if (!endpoint.startsWith('/')) {
      throw new Error(`Endpoint must start with '/': ${endpoint}`);
    }

    const authToken = await this.getAuthToken();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60_000);

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${authToken}`,
        },
        body: JSON.stringify(tasks),
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new DataForSeoApiError('Request timed out after 60 seconds.');
      }
      throw new DataForSeoApiError(
        `Network request failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    } finally {
      clearTimeout(timeoutId);
    }

    const payload = await this.parseJson(response);

    if (!response.ok) {
      throw new DataForSeoApiError(`HTTP ${response.status}: ${response.statusText}`, {
        httpStatus: response.status,
        statusCode: getNumber(payload, 'status_code'),
        statusMessage: getString(payload, 'status_message'),
        details: payload,
      });
    }

    if (!isRecord(payload) || typeof payload.status_code !== 'number') {
      throw new DataForSeoApiError('Missing API status code.', { httpStatus: response.status });
    }
    const typedPayload = payload as unknown as DataForSeoResponse<T>;

    if (typedPayload.status_code !== 20000) {
      throw new DataForSeoApiError('DataForSEO API returned an error status.', {
        httpStatus: response.status,
        statusCode: typedPayload.status_code,
        statusMessage: typedPayload.status_message,
        details: typedPayload,
      });
    }

    const failedTask = typedPayload.tasks?.find((task) => task.status_code !== 20000);
    if (failedTask) {
      throw new DataForSeoApiError('DataForSEO task returned an error status.', {
        httpStatus: response.status,
        statusCode: failedTask.status_code,
        statusMessage: failedTask.status_message,
        details: failedTask,
      });
    }

    return typedPayload;
  }

  private async getAuthToken(): Promise<string> {
    if (!this.authToken) {
      this.authToken = await this.authProvider();
    }

    return this.authToken;
  }

  private async parseJson(response: Response): Promise<unknown> {
    const text = await response.text();

    if (!text.trim()) {
      return {};
    }

    try {
      return JSON.parse(text);
    } catch {
      throw new DataForSeoApiError('Failed to parse API response JSON.', {
        httpStatus: response.status,
        details: text,
      });
    }
  }
}

export function extractResults<T = Record<string, unknown>>(response: DataForSeoResponse<T>): T[] {
  return (response.tasks ?? []).flatMap((task) => task.result ?? []);
}

export function extractCost(response: DataForSeoResponse<unknown>): number | null {
  if (typeof response.cost === 'number') {
    return response.cost;
  }

  const taskCosts = (response.tasks ?? [])
    .map((task) => task.cost)
    .filter((value): value is number => typeof value === 'number');

  if (taskCosts.length === 0) {
    return null;
  }

  return taskCosts.reduce((total, value) => total + value, 0);
}

function getNumber(value: unknown, key: string): number | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const candidate = value[key];
  return typeof candidate === 'number' ? candidate : undefined;
}

function getString(value: unknown, key: string): string | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const candidate = value[key];
  return typeof candidate === 'string' ? candidate : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
