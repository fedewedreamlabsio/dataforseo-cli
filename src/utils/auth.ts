import { execFile } from 'node:child_process';

const ACCOUNT = 'dataforseo';
const SERVICE = 'dataforseo-api';

export async function loadDataForSeoAuthToken(): Promise<string> {
  const fromEnv = process.env.DATAFORSEO_AUTH?.trim();
  if (fromEnv) {
    assertValidBasicToken(fromEnv, 'DATAFORSEO_AUTH');
    return fromEnv;
  }

  if (process.platform !== 'darwin') {
    throw new Error('Set DATAFORSEO_AUTH to your base64-encoded API login:password.');
  }
  const keychainValue = await getFromKeychain();
  assertValidBasicToken(keychainValue, 'macOS Keychain');
  return keychainValue;
}

function getFromKeychain(): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      '/usr/bin/security',
      ['find-generic-password', '-a', ACCOUNT, '-s', SERVICE, '-w'],
      { encoding: 'utf8' },
      (error, stdout, stderr) => {
        if (error) {
          const detail = stderr?.trim() || error.message;
          reject(new Error(
            `Unable to load DataForSEO auth from macOS Keychain (${detail}). ` +
              `Set DATAFORSEO_AUTH with a base64 login:password value to override.`,
          ));
          return;
        }

        const value = stdout.trim();
        if (!value) {
          reject(new Error(
            'Keychain credential is empty. Set DATAFORSEO_AUTH with a base64 login:password value.',
          ));
          return;
        }

        resolve(value);
      },
    );
  });
}

function assertValidBasicToken(token: string, source: string): void {
  let decoded: string;
  try {
    decoded = Buffer.from(token, 'base64').toString('utf8');
  } catch {
    throw new Error(`${source} credential is not valid base64.`);
  }

  if (!decoded.includes(':')) {
    throw new Error(`${source} credential must decode to "login:password".`);
  }
}
