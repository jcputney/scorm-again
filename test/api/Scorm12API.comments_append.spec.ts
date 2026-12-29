import { describe, expect, it } from "vitest";
import Scorm12API from "../../src/Scorm12API";

/**
 * SCORM 1.2 RTE 3.4.2.6: the LMS appends each cmi.comments call of the SCO.
 * The ADL SCORM 1.2 conformance test checks this in sco05.htm.
 */
describe("Scorm12API cmi.comments", () => {
  it("appends each comment the SCO sets", () => {
    const api = new Scorm12API();
    api.lmsInitialize();

    expect(api.lmsSetValue("cmi.comments", "First comment.")).toBe("true");
    expect(api.lmsSetValue("cmi.comments", " Second comment.")).toBe("true");

    expect(api.lmsGetValue("cmi.comments")).toBe("First comment. Second comment.");
    expect(api.lmsGetLastError()).toBe("0");
  });

  it("appends to the comments loaded from an earlier session", () => {
    const api = new Scorm12API();
    api.loadFromJSON({ cmi: { comments: "Stored." } });
    api.lmsInitialize();

    api.lmsSetValue("cmi.comments", " New.");

    expect(api.lmsGetValue("cmi.comments")).toBe("Stored. New.");
  });

  it("replaces the comments while the LMS loads data", () => {
    const api = new Scorm12API();
    api.loadFromJSON({ cmi: { comments: "Old." } });
    api.loadFromJSON({ cmi: { comments: "Stored." } });
    api.lmsInitialize();

    expect(api.lmsGetValue("cmi.comments")).toBe("Stored.");
  });

  it("keeps the comments when the combined text is over 4096 characters", () => {
    const api = new Scorm12API();
    const stored = "a".repeat(4090);
    api.lmsInitialize();
    api.lmsSetValue("cmi.comments", stored);

    expect(api.lmsSetValue("cmi.comments", "b".repeat(7))).toBe("false");
    expect(api.lmsGetLastError()).toBe("405");
    expect(api.lmsGetValue("cmi.comments")).toBe(stored);

    expect(api.lmsSetValue("cmi.comments", "b".repeat(6))).toBe("true");
    expect(api.lmsGetValue("cmi.comments")).toHaveLength(4096);
  });

  it("starts empty again after a reset", () => {
    const api = new Scorm12API();
    api.lmsInitialize();
    api.lmsSetValue("cmi.comments", "First session.");
    api.reset();
    api.lmsInitialize();

    api.lmsSetValue("cmi.comments", "Next session.");

    expect(api.lmsGetValue("cmi.comments")).toBe("Next session.");
  });
});
