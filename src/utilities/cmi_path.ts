import { scorm12_constants, scorm2004_constants } from "../constants/api_constants";

/** A navigation target is one attribute even when its identifier contains dots. */
export const TARGET_ATTRIBUTE_PREFIX = "{target=";

export function splitCMIElement(element: string): string[] {
  const start = element.lastIndexOf("." + TARGET_ATTRIBUTE_PREFIX);
  if (
    start !== -1 &&
    element.endsWith("}") &&
    !/[{}]/.test(element.slice(start + 1 + TARGET_ATTRIBUTE_PREFIX.length, -1))
  ) {
    return [...element.slice(0, start).split("."), element.slice(start + 1)];
  }
  return element.split(".");
}

function elementNames(constants: object, extra: string[]): Set<string> {
  const names = new Set(["_children", "_count", "_version", ...extra]);
  for (const [key, value] of Object.entries(constants)) {
    if (key.endsWith("_children") && typeof value === "string") {
      for (const name of value.split(",")) names.add(name);
    }
  }
  return names;
}

const names12 = elementNames(scorm12_constants, ["comments_from_lms", "event"]);
const names2004 = elementNames(scorm2004_constants, [
  "nav",
  "data",
  "request",
  "request_valid",
  "continue",
  "previous",
  "choice",
  "jump",
  "exit",
  "exitAll",
  "abandon",
  "abandonAll",
  "suspendAll",
]);

/** Restrict public property names while leaving index diagnostics to traversal. */
export function isDataModelElement(element: string, scorm2004: boolean): boolean {
  const [root, ...segments] = splitCMIElement(element);
  if (root !== "cmi" && root !== (scorm2004 ? "adl" : "nav")) return false;
  const names = scorm2004 ? names2004 : names12;
  return segments.every((segment) => {
    if (segment.startsWith(TARGET_ATTRIBUTE_PREFIX)) return scorm2004 && segment.endsWith("}");
    return !/^[a-zA-Z_$]/.test(segment) || names.has(segment);
  });
}

/** Only a complete decimal segment contributes to a collection's identity. */
function isIndex(segment: string): boolean {
  return /^\d+$/.test(segment);
}

export function collectionIndex(segment: string | undefined): number | undefined {
  return segment !== undefined && isIndex(segment) ? Number(segment) : undefined;
}

/**
 * Keep traversal's historical handling of malformed input separate from identity.
 * SCORM 2004 writes reject negative and digit-prefixed malformed indexes before
 * dependency checks. Reads and other editions retain their legacy coercion.
 */
export function writeTraversalIndex(
  token: string,
  scorm2004: boolean,
  length: number,
): number | null {
  if (scorm2004 && /^-?\d/.test(token)) {
    const index = collectionIndex(token);
    return index === undefined || index > length ? null : index;
  }
  // Legacy spellings such as "+2" reach the later sequential-index diagnostic.
  return parseInt(token || "0", 10);
}

export function readTraversalIndex(token: string, scorm2004: boolean): number {
  if (scorm2004) {
    const index = collectionIndex(token);
    if (index !== undefined) return index;
  }
  return parseInt(token, 10);
}

/** Numeric spellings for storage and events, with a separate no-default table key. */
export function parseCMIPath(element: string) {
  // Runtime callers can omit the element. Leave that failure to lifecycle/error handling.
  const segments = typeof element === "string" ? splitCMIElement(element) : [];
  const opaque = typeof element !== "string" || element.includes("{");
  if (!opaque) {
    for (let i = 0; i < segments.length; i++) {
      const token = segments[i]!;
      if (token.startsWith("0") && isIndex(token)) {
        segments[i] = token.replace(/^0+(?=\d)/, "");
      }
    }
  }

  return {
    segments,
    canonical: opaque ? element : segments.join("."),
    get lookupKey(): string {
      return opaque ? element : segments.map((token) => (isIndex(token) ? "N" : token)).join(".");
    },
    get objectiveIndex(): number | undefined {
      return segments[0] === "cmi" && segments[1] === "objectives"
        ? collectionIndex(segments[2])
        : undefined;
    },
    globalObjectivePath(index: number): string {
      return ["_globalObjectives", String(index), ...segments.slice(3)].join(".");
    },
  };
}

/** Match only valid request_valid reads. Other paths use normal CMI diagnostics. */
export function requestValidityTarget(element: string) {
  if (typeof element !== "string") return undefined;
  const match = /^adl\.nav\.request_valid\.(choice|jump)\.\{target=([^{}\s]+)\}$/.exec(element);
  if (!match) return undefined;
  return { request: match[1] as "choice" | "jump", target: match[2]! };
}
