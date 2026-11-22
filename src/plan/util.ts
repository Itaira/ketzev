/** Deep copy of plain JSON data (plan state is always JSON-safe). */
export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
