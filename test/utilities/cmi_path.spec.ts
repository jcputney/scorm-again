import { describe, expect, it } from "vitest";
import { parseCMIPath } from "../../src/utilities/cmi_path";

describe("SCORM 2004 element identity", () => {
  it("keeps index precision in canonical strings and confines N to lookup", () => {
    const path = parseCMIPath("cmi.interactions.000.objectives.009007199254740993.id");
    expect(path.canonical).toBe("cmi.interactions.0.objectives.9007199254740993.id");
    expect(path.lookupKey).toBe("cmi.interactions.N.objectives.N.id");
    expect(path.segments).toEqual([
      "cmi",
      "interactions",
      "0",
      "objectives",
      "9007199254740993",
      "id",
    ]);
  });

  it.each(["-1", "0a", "+00", " 01", "00e1"])(
    "does not interpret %s as a complete index",
    (token) => {
      const element = `cmi.objectives.${token}.id`;
      const path = parseCMIPath(element);
      expect(path.objectiveIndex).toBeUndefined();
      expect(path.canonical).toBe(element);
      expect(path.lookupKey).toBe(element);
    },
  );

  it("keeps a dotted target whole and preserves paths containing braces", () => {
    const element = "cmi.objectives.00.{target=unit.01.part}";
    const path = parseCMIPath(element);
    expect(path.segments).toEqual(["cmi", "objectives", "00", "{target=unit.01.part}"]);
    expect(path.canonical).toBe(element);
    expect(path.lookupKey).toBe(element);
    const malformed = "cmi.objectives.00.{unfinished";
    expect(parseCMIPath(malformed).canonical).toBe(malformed);
  });
});
