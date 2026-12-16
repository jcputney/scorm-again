type CacheRequest = { time: number; order: number };

/** Synchronous CMI values and protection for optimistic writes, scoped to one client. */
export class CrossFrameCMICache {
  private readonly values = new Map<string, string>();
  private readonly localWrites = new Map<string, number>();
  private readonly countOrders = new Map<string, number>();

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
    // Read-only counts can only be updated by the LMS.
    if (isCount(key)) return;
    this.values.set(key, String(value));
    this.localWrites.set(key, Date.now());
  }

  applyRead(key: string, result: unknown, request: CacheRequest): void {
    this.merge(key, request, () => String(result));
  }

  applySnapshot(snapshot: unknown, request: CacheRequest): void {
    if (!snapshot || typeof snapshot !== "object") return;
    for (const [key, value] of Object.entries(snapshot as Record<string, string>)) {
      this.merge(key, request, () => value);
    }
  }

  private merge(key: string, request: CacheRequest, value: () => string): void {
    // During the same clock tick the local write wins. A rejected reply keeps its protection.
    if ((this.localWrites.get(key) ?? 0) < request.time) {
      // Counts come from the LMS. A delayed read or snapshot must not undo a
      // newer count, even when both requests were posted in the same millisecond.
      if (isCount(key)) {
        if ((this.countOrders.get(key) ?? -1) > request.order) return;
        this.countOrders.set(key, request.order);
      }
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
    this.countOrders.clear();
  }
}

function isCount(key: string): boolean {
  return typeof key === "string" && key.startsWith("cmi.") && key.endsWith("._count");
}
