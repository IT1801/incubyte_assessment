const DEFAULT_RETURN_PATH = '/events';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function stringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function returnPathFrom(state: unknown): string {
  if (!isRecord(state) || !isRecord(state.from)) return DEFAULT_RETURN_PATH;
  const { pathname, search, hash } = state.from;
  if (typeof pathname !== 'string') return DEFAULT_RETURN_PATH;
  return pathname + stringOrEmpty(search) + stringOrEmpty(hash);
}
