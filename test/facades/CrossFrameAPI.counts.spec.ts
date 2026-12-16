import { describe, expect, it, vi } from "vitest";
import CrossFrameAPI from "../../src/CrossFrameAPI";
import CrossFrameLMS from "../../src/CrossFrameLMS";
import Scorm12API from "../../src/Scorm12API";
import Scorm2004API from "../../src/Scorm2004API";
import type { MessageData, MessageResponse } from "../../src/types/CrossFrame";

describe.each(["1.2", "2004"] as const)("SCORM %s cross-frame counts", (version) => {
  const legacy = version === "1.2";
  const count = "cmi.interactions._count";

  it("includes empty and populated collections without changing serialized CMI", () => {
    const api = legacy ? new Scorm12API() : new Scorm2004API();
    expect(api.getFlattenedCMI()).toMatchObject({
      [count]: "0",
      "cmi.objectives._count": "0",
    });
    if (legacy) {
      expect(api.getFlattenedCMI()).not.toHaveProperty(["cmi.comments_from_lms._count"]);
    } else {
      expect(api.getFlattenedCMI()).toMatchObject({
        "cmi.comments_from_lms._count": "0",
        "cmi.comments_from_learner._count": "0",
      });
    }
    api.loadFromJSON({
      cmi: {
        objectives: [{ id: "obj" }],
        interactions: [
          {
            id: "q1",
            type: "fill-in",
            objectives: [{ id: "obj" }],
            correct_responses: [{ pattern: "yes" }],
          },
          { id: "q2" },
        ],
        ...(legacy
          ? {}
          : {
              comments_from_lms: [{ comment: "hello" }],
              comments_from_learner: [{ comment: "hi" }],
            }),
      },
    });
    expect(api.getFlattenedCMI()).toMatchObject({
      [count]: "2",
      "cmi.objectives._count": "1",
      "cmi.interactions.0.objectives._count": "1",
      "cmi.interactions.0.correct_responses._count": "1",
      "cmi.interactions.1.objectives._count": "0",
      "cmi.interactions.1.correct_responses._count": "0",
      ...(legacy
        ? {}
        : { "cmi.comments_from_lms._count": "1", "cmi.comments_from_learner._count": "1" }),
    });
    expect(JSON.stringify(api.renderCMIToJSONObject())).not.toContain('"_count"');
  });

  it("refreshes counts after writes and ignores delayed reads and snapshots in the same tick", async () => {
    const api = legacy ? new Scorm12API() : new Scorm2004API();
    const lmsOrigin = "https://lms.example.com";
    const scoOrigin = "https://course.example.com";
    const replies: MessageResponse[] = [];
    const sco = { postMessage: (data: MessageResponse) => replies.push(data) } as Window;
    const lms = {
      postMessage(data: MessageData) {
        window.dispatchEvent(new MessageEvent("message", { data, origin: scoOrigin, source: sco }));
      },
    } as Window;
    const deliver = async (messages = replies.splice(0)) => {
      for (const data of messages)
        window.dispatchEvent(new MessageEvent("message", { data, origin: lmsOrigin, source: lms }));
      await Promise.resolve();
    };
    const host = new CrossFrameLMS(api, scoOrigin);
    const client = new CrossFrameAPI(lmsOrigin, lms, {
      scormVersion: version,
      initialValues: api.getFlattenedCMI(),
    }) as CrossFrameAPI &
      Pick<Scorm12API, "LMSInitialize" | "LMSGetValue" | "LMSSetValue"> &
      Pick<Scorm2004API, "Initialize" | "GetValue" | "SetValue">;
    const initialize = legacy ? client.LMSInitialize : client.Initialize;
    const get = legacy ? client.LMSGetValue : client.GetValue;
    const set = legacy ? client.LMSSetValue : client.SetValue;
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    try {
      expect(initialize("")).toBe("true");
      expect(get(count)).toBe("0");
      const delayed = replies.splice(0);
      expect(delayed).toHaveLength(3);
      expect(set("cmi.interactions.0.id", "q1")).toBe("true");
      await deliver();
      expect(get(count)).toBe("1");
      expect(get("cmi.interactions.0.objectives._count")).toBe("0");
      await deliver(delayed);
      expect(get(count)).toBe("1");
      expect(set("cmi.interactions.1.id", "q2")).toBe("true");
      await deliver();
      expect(get(count)).toBe("2");
      await deliver();
      // A rejected write to a read-only keyword cannot become the cached count.
      set(count, "9");
      expect(get(count)).toBe("2");
      await deliver();
      expect(get(count)).toBe("2");
      await deliver();
    } finally {
      clock.mockRestore();
      client.destroy();
      host.destroy();
    }
  });
});
