/** Synchronous CMI values and protection for optimistic writes, scoped to one client. */
export class CrossFrameCMICache {
  private readonly values = new Map<string, string>();
  private readonly localWrites = new Map<string, number>();

  constructor(initialValues: Readonly<Record<string, unknown>>) {
    for (const [key, value] of Object.entries(initialValues)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        this.values.set(key, String(value));
      }
    }
  }

  read(key: string): string {
    return this.values.get(key) ?? "";
  }

  write(key: string, value: unknown): void {
    this.values.set(key, String(value));
    this.localWrites.set(key, Date.now());
  }

  applyRead(key: string, result: unknown, requestTime: number): void {
    this.merge(key, requestTime, () => String(result));
  }

  applySnapshot(snapshot: unknown, requestTime: number): void {
    if (!snapshot || typeof snapshot !== "object") return;
    for (const [key, value] of Object.entries(snapshot as Record<string, string>)) {
      this.merge(key, requestTime, () => value);
    }
  }

  private merge(key: string, requestTime: number, value: () => string): void {
    // During the same clock tick the local write wins. A rejected reply keeps its protection.
    if ((this.localWrites.get(key) ?? 0) < requestTime) {
      this.values.set(key, value());
      this.localWrites.delete(key);
    }
  }

  // Error strings and diagnostics share the original key space but are never local CMI writes.
  storeMessage(key: string, message: string): void {
    this.values.set(key, message);
  }

  clear(): void {
    this.values.clear();
    this.localWrites.clear();
  }
}
