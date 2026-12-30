import { describe, expect, it, vi } from "vitest";
import CrossFrameAPI from "../../src/CrossFrameAPI";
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

  it("keeps the comments when the SCO passes no value", () => {
    const api = new Scorm12API();
    api.loadFromJSON({ cmi: { comments: "Stored." } });
    api.lmsInitialize();

    api.lmsSetValue("cmi.comments", undefined);

    expect(api.lmsGetValue("cmi.comments")).toBe("Stored.");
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

  it("does not append an offline snapshot to the comments loaded by the LMS", () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const apis: Scorm12API[] = [];
    const start = () => {
      const api = new Scorm12API({
        enableOfflineSupport: true,
        courseId: "course",
        lmsCommitUrl: "https://example.com/commit",
        syncOnInitialize: false,
        syncOnTerminate: false,
      });
      apis.push(api);
      api.loadFromJSON({ cmi: { core: { student_id: "learner" }, comments: "Stored." } });
      api.lmsInitialize();
      return api;
    };
    try {
      const first = start();
      first.lmsSetValue("cmi.comments", " Offline.");
      expect(first.lmsCommit()).toBe("true");

      const restored = start();
      expect(restored.lmsGetValue("cmi.comments")).toBe("Stored. Offline.");
      restored.lmsSetValue("cmi.comments", " Next.");
      expect(restored.lmsGetValue("cmi.comments")).toBe("Stored. Offline. Next.");
    } finally {
      for (const api of apis) (api as any)._offlineStorageService?.destroy();
      online.mockRestore();
      localStorage.clear();
    }
  });

  it("appends in the synchronous cross-frame cache as well", () => {
    const lmsWindow = { postMessage: vi.fn() } as unknown as Window;
    const client = new CrossFrameAPI("https://lms.example.com", lmsWindow, {
      initialValues: { "cmi.comments": "Stored.", "cmi.suspend_data": "old" },
    }) as CrossFrameAPI & Pick<Scorm12API, "LMSGetValue" | "LMSSetValue">;
    try {
      client.LMSSetValue("cmi.comments", " First.");
      client.LMSSetValue("cmi.comments", " Second.");
      client.LMSSetValue("cmi.suspend_data", "new");

      expect(client.LMSGetValue("cmi.comments")).toBe("Stored. First. Second.");
      expect(client.LMSGetValue("cmi.suspend_data")).toBe("new");
    } finally {
      client.destroy();
    }
  });
});
