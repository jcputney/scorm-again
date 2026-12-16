type CacheRequest = {
    time: number;
    order: number;
};
export declare class CrossFrameCMICache {
    private readonly values;
    private readonly localWrites;
    private readonly countOrders;
    constructor(initialValues: Readonly<Record<string, unknown>>);
    read(key: string): string;
    write(key: string, value: unknown): void;
    applyRead(key: string, result: unknown, request: CacheRequest): void;
    applySnapshot(snapshot: unknown, request: CacheRequest): void;
    private merge;
    storeMessage(key: string, message: string): void;
    clear(): void;
}
export {};
//# sourceMappingURL=CrossFrameCMICache.d.ts.map