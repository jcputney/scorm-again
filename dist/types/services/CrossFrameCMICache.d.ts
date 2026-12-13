export declare class CrossFrameCMICache {
    private readonly values;
    private readonly localWrites;
    constructor(initialValues: Readonly<Record<string, unknown>>);
    read(key: string): string;
    write(key: string, value: unknown): void;
    applyRead(key: string, result: unknown, requestTime: number): void;
    applySnapshot(snapshot: unknown, requestTime: number): void;
    private merge;
    storeMessage(key: string, message: string): void;
    clear(): void;
}
//# sourceMappingURL=CrossFrameCMICache.d.ts.map