export declare const TARGET_ATTRIBUTE_PREFIX = "{target=";
export declare function splitCMIElement(element: string): string[];
export declare function isDataModelElement(element: string, scorm2004: boolean): boolean;
export declare function collectionIndex(segment: string | undefined): number | undefined;
export declare function writeTraversalIndex(token: string, scorm2004: boolean, length: number): number | null;
export declare function readTraversalIndex(token: string, scorm2004: boolean): number;
export declare function parseCMIPath(element: string): {
    segments: string[];
    canonical: string;
    readonly lookupKey: string;
    readonly objectiveIndex: number | undefined;
    globalObjectivePath(index: number): string;
};
export declare function requestValidityTarget(element: string): {
    request: "choice" | "jump";
    target: string;
} | undefined;
//# sourceMappingURL=cmi_path.d.ts.map