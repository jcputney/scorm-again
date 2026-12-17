import { describe, expect, it, vi } from "vitest";
import { CMIObjectivesObject } from "../../src/cmi/scorm2004/objectives";
import Scorm2004API from "../../src/Scorm2004API";

const create = () => {
  const api = new Scorm2004API({ logLevel: 5 });
  api.lmsInitialize();
  return api;
};

describe("DMI array bindings", () => {
  it("accepts a loose URN, a future timestamp and a duration without T", () => {
    const api = create();
    expect(api.SetValue("cmi.interactions.0.id", "urn:")).toBe("true");
    expect(api.SetValue("cmi.interactions.0.timestamp", "2039-01-01T00:00:00.123Z")).toBe("true");
    expect(api.SetValue("cmi.interactions.0.latency", "P1Y6M14D4H15M6.34S")).toBe("true");
  });

  it.each(["cmi.objectives.0.id", "cmi.interactions.0.id", "cmi.comments_from_learner.0.comment"])(
    "reads missing %s with 301",
    (element) => {
      const api = create();
      expect(api.lmsGetValue(element)).toBe("");
      expect(api.lmsGetLastError()).toBe("301");
    },
  );
  it.each([
    ["cmi.interactions.0.timestamp", "bad", "408"],
    ["cmi.objectives.0.id", "", "406"],
    ["cmi.comments_from_learner.0.timestamp", "bad", "406"],
  ])("does not create an entry after failed %s", (element, value, error) => {
    const api = create();
    expect(api.lmsSetValue(element!, value!)).toBe("false");
    expect(api.lmsGetLastError()).toBe(error);
    expect(api.lmsGetValue(element!.split(".").slice(0, 2).join(".") + "._count")).toBe("0");
  });
  it.each([
    "cmi.interactions.01.description",
    "cmi.interactions.2.description",
    "cmi.objectives.1.description",
  ])("checks index before dependency for %s", (element) => {
    const api = create();
    expect(api.lmsSetValue(element, "x")).toBe("false");
    expect(api.lmsGetLastError()).toBe("351");
  });
  it.each([
    ["cmi.interactions.00.id", "urn:interaction", "cmi.interactions.0.id"],
    ["cmi.objectives.00.id", "urn:objective", "cmi.objectives.0.id"],
    ["cmi.comments_from_learner.00.comment", "note", "cmi.comments_from_learner.0.comment"],
  ])("accepts zero-padded index in %s (#1836)", (element, value, canonical) => {
    const api = create();
    expect(api.lmsSetValue(element!, value!)).toBe("true");
    expect(api.lmsGetLastError()).toBe("0");
    expect(api.lmsGetValue(canonical!)).toBe(value);
    expect(api.lmsGetValue(canonical!.split(".").slice(0, 2).join(".") + "._count")).toBe("1");
  });
  it("reads zero-padded indexes as numbers for existing and next entries (#1836)", () => {
    const api = create();
    expect(api.lmsSetValue("cmi.interactions.0.id", "urn:first")).toBe("true");
    expect(api.lmsSetValue("cmi.interactions.00.type", "true-false")).toBe("true");
    expect(api.lmsGetValue("cmi.interactions.0.type")).toBe("true-false");
    expect(api.lmsSetValue("cmi.interactions.01.id", "urn:second")).toBe("true");
    expect(api.lmsGetValue("cmi.interactions.1.id")).toBe("urn:second");
    expect(api.lmsGetValue("cmi.interactions._count")).toBe("2");
  });
  it("maps zero-padded objective writes to their global objective (#1836)", () => {
    const api = new Scorm2004API({ logLevel: 5, globalObjectiveIds: ["G0", "G1"] });
    api.lmsInitialize();
    expect(api.lmsSetValue("cmi.objectives.00.id", "G1")).toBe("true");
    expect(api.lmsSetValue("cmi.objectives.01.id", "G0")).toBe("true");
    expect(api.lmsSetValue("cmi.objectives.01.success_status", "passed")).toBe("true");
    expect(api.lmsSetValue("cmi.objectives.00.success_status", "failed")).toBe("true");
    const find = (id: string) => api.globalObjectives.find((o: { id: string }) => o.id === id);
    expect(find("G0")?.success_status).toBe("passed");
    expect(find("G1")?.success_status).toBe("failed");
  });
  it("addresses one nested objective through padded and plain indexes", () => {
    const api = create();
    expect(api.lmsSetValue("cmi.interactions.00.id", "urn:first")).toBe("true");
    expect(api.lmsSetValue("cmi.interactions.00.type", "true-false")).toBe("true");
    expect(api.lmsSetValue("cmi.interactions.00.objectives.00.id", "urn:obj")).toBe("true");
    expect(api.lmsGetValue("cmi.interactions.0.objectives.0.id")).toBe("urn:obj");
    expect(api.lmsGetValue("cmi.interactions.00.objectives.00.id")).toBe("urn:obj");
    expect(api.lmsGetValue("cmi.interactions.0.objectives._count")).toBe("1");
  });
  it("records zero-padded writes under the plain element name (#1836)", () => {
    const api = create();
    api.lmsSetValue("cmi.objectives.00.id", "urn:objective");
    api.lmsSetValue("cmi.objectives.00.success_status", "passed");
    const written = (api as unknown as { _runtimeSetCMIElements: Set<string> })
      ._runtimeSetCMIElements;
    expect(written.has("cmi.objectives.0.success_status")).toBe(true);
    expect(written.has("cmi.objectives.00.success_status")).toBe(false);
  });
  it("reads an explicitly empty objective description through either index form (#1836)", () => {
    const api = create();
    expect(api.lmsSetValue("cmi.objectives.0.id", "x")).toBe("true");
    for (const index of ["0", "00"]) {
      expect(api.lmsGetValue(`cmi.objectives.${index}.description`)).toBe("");
      expect(api.lmsGetLastError()).toBe("403");
    }
    expect(api.lmsSetValue("cmi.objectives.00.description", "")).toBe("true");
    expect(api.lmsGetValue("cmi.objectives.0.description")).toBe("");
    expect(api.lmsGetLastError()).toBe("0");
    expect(api.lmsGetValue("cmi.objectives.00.description")).toBe("");
    expect(api.lmsGetLastError()).toBe("0");
  });
  it("returns false for an undefined SetValue element across lifecycle states (#1836)", () => {
    const api = new Scorm2004API({ logLevel: 5 });
    const element = undefined as unknown as string;
    expect(api.lmsSetValue(element, "x")).toBe("false");
    expect(api.lmsGetLastError()).toBe("132");
    expect(api.lmsInitialize()).toBe("true");
    expect(api.lmsSetValue(element, "x")).toBe("false");
    expect(api.lmsFinish()).toBe("true");
    expect(api.lmsSetValue(element, "x")).toBe("false");
    expect(api.lmsGetLastError()).toBe("133");
  });
  it.each(["setCMIValue", "lmsSetValue"] as const)(
    "maps %s writes to reversed global slots (#1836)",
    (write) => {
      const api = new Scorm2004API({ logLevel: 5, globalObjectiveIds: ["G0", "G1"] });
      api.lmsInitialize();
      // Seed the global slots in the opposite order from the local writes.
      for (const id of ["G0", "G1"]) {
        const objective = new CMIObjectivesObject();
        objective.id = id;
        api.globalObjectives.push(objective);
      }
      expect(api[write]("cmi.objectives.00.id", "G1")).toBe("true");
      expect(api[write]("cmi.objectives.01.id", "G0")).toBe("true");
      expect(api[write]("cmi.objectives.01.success_status", "passed")).toBe("true");
      expect(api[write]("cmi.objectives.00.success_status", "failed")).toBe("true");
      expect.soft(api.globalObjectives[0]?.success_status).toBe("passed");
      expect.soft(api.globalObjectives[1]?.success_status).toBe("failed");
    },
  );
  it("notifies SetValue listeners with the plain index form (#1836)", () => {
    const api = create();
    const listener = vi.fn();
    api.on("SetValue.cmi.objectives.0.id", listener);
    expect(api.lmsSetValue("cmi.objectives.00.id", "x")).toBe("true");
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith("cmi.objectives.0.id", "x");
  });
  it.each(["+2", " 2"])("retains the sequential-index diagnostic for %s", (index) => {
    const api = create();
    const error = vi.spyOn(api, "throwSCORMError");
    const element = `cmi.interactions.${index}.description`;
    expect(api.lmsSetValue(element, "x")).toBe("false");
    expect(api.lmsGetLastError()).toBe("351");
    expect(error).toHaveBeenCalledWith(
      element,
      351,
      expect.stringContaining("Array indices must be sequential"),
    );
    expect(api.lmsGetValue("cmi.interactions._count")).toBe("0");
  });
  it("rejects a long non-numeric index without creating an entry (#1836)", () => {
    const api = create();
    const element = `cmi.interactions.${"0".repeat(20000)}a.id`;
    expect(api.lmsSetValue(element, "x")).toBe("false");
    expect(api.lmsGetLastError()).toBe("351");
    expect(api.lmsGetValue("cmi.interactions._count")).toBe("0");
  });
  it.each(["cmi.interactions.-1.id", "cmi.interactions.0a.id"])(
    "rejects non-numeric index in %s with 351",
    (element) => {
      const api = create();
      expect(api.lmsSetValue(element, "urn:interaction")).toBe("false");
      expect(api.lmsGetLastError()).toBe("351");
      expect(api.lmsGetValue("cmi.interactions._count")).toBe("0");
    },
  );
  it.each([
    "objectives.1.id",
    "objectives.01.id",
    "correct_responses.1.pattern",
    "correct_responses.01.pattern",
  ])("checks nested index before type dependency for %s", (suffix) => {
    const api = create();
    api.lmsSetValue("cmi.interactions.0.id", "urn:interaction");
    expect(api.lmsSetValue(`cmi.interactions.0.${suffix}`, "bad")).toBe("false");
    expect(api.lmsGetLastError()).toBe("351");
  });
  it("preserves nested counts after failed writes", () => {
    const api = create();
    api.lmsSetValue("cmi.interactions.0.id", "urn:interaction");
    expect(api.lmsSetValue("cmi.interactions.0.objectives.0.id", "")).toBe("false");
    expect(api.lmsGetLastError()).toBe("406");
    expect(api.lmsGetValue("cmi.interactions.0.objectives._count")).toBe("0");
    expect(api.lmsSetValue("cmi.interactions.0.correct_responses.0.pattern", "true")).toBe("false");
    expect(api.lmsGetLastError()).toBe("408");
    expect(api.lmsGetValue("cmi.interactions.0.correct_responses._count")).toBe("0");
    api.lmsSetValue("cmi.interactions.0.type", "true-false");
    expect(api.lmsSetValue("cmi.interactions.0.correct_responses.0.pattern", "bad")).toBe("false");
    expect(api.lmsGetLastError()).toBe("406");
    expect(api.lmsGetValue("cmi.interactions.0.correct_responses._count")).toBe("0");
  });
  it("allows rewriting interaction IDs but preserves objective IDs", () => {
    const api = create();
    for (const collection of ["interactions", "objectives"]) {
      const rewritable = collection === "interactions";
      expect(api.lmsSetValue(`cmi.${collection}.0.id`, "urn:first")).toBe("true");
      expect(api.lmsSetValue(`cmi.${collection}.0.id`, "urn:second")).toBe(
        rewritable ? "true" : "false",
      );
      expect(api.lmsGetLastError()).toBe(rewritable ? "0" : "351");
      expect(api.lmsGetValue(`cmi.${collection}.0.id`)).toBe(
        rewritable ? "urn:second" : "urn:first",
      );
    }
  });
});
