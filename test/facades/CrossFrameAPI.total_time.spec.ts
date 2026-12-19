import { describe, expect, it, vi } from "vitest";
import CrossFrameAPI from "../../src/CrossFrameAPI";
import CrossFrameLMS from "../../src/CrossFrameLMS";
import Scorm12API from "../../src/Scorm12API";
import type { MessageData, MessageResponse } from "../../src/types/CrossFrame";

const totalTime = "cmi.core.total_time";

describe("SCORM 1.2 total time in the CMI snapshot", () => {
  it("matches the value that LMSGetValue returns on the host", () => {
    const api = new Scorm12API();
    expect(api.getFlattenedCMI()[totalTime]).toBe("");

    api.loadFromFlattenedJSON({ [totalTime]: "00:10:00" });
    api.lmsInitialize("");
    api.lmsSetValue("cmi.core.session_time", "00:05:00");

    // The stored total, without the current session
    expect(api.lmsGetValue(totalTime)).toBe("00:10:00");
    expect(api.getFlattenedCMI()[totalTime]).toBe("00:10:00");
    expect(api.cmi.getCurrentTotalTime()).toBe("00:15:00");
  });

  it("restores the total time when a host loads a saved snapshot", () => {
    const saved = new Scorm12API();
    saved.loadFromFlattenedJSON({ [totalTime]: "00:10:00" });
    const restored = new Scorm12API();
    restored.loadFromFlattenedJSON(saved.getFlattenedCMI());
    expect(restored.cmi.core.total_time).toBe("00:10:00");
  });

  it.each(["json", "flattened", "params"] as const)(
    "stays out of an ordinary %s commit",
    (dataCommitFormat) => {
      const api = new Scorm12API({ dataCommitFormat });
      api.loadFromFlattenedJSON({ [totalTime]: "00:10:00" });
      api.lmsInitialize("");
      expect(JSON.stringify(api.renderCommitCMI(false))).not.toContain("total_time");
      expect(JSON.stringify(api.renderCommitCMI(true))).toContain("total_time");
    },
  );

  it("is available to content straight after LMSInitialize and after a refresh", async () => {
    const api = new Scorm12API();
    api.loadFromFlattenedJSON({ [totalTime]: "00:10:00" });
    const lmsOrigin = "https://lms.example.com";
    const scoOrigin = "https://course.example.com";
    const replies: MessageResponse[] = [];
    const sco = { postMessage: (data: MessageResponse) => replies.push(data) } as Window;
    const lms = {
      postMessage(data: MessageData) {
        window.dispatchEvent(new MessageEvent("message", { data, origin: scoOrigin, source: sco }));
      },
    } as Window;
    const host = new CrossFrameLMS(api, scoOrigin);
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    const connect = (initialValues: Record<string, unknown>) =>
      new CrossFrameAPI(lmsOrigin, lms, { scormVersion: "1.2", initialValues }) as CrossFrameAPI &
        Pick<Scorm12API, "LMSInitialize" | "LMSGetValue">;
    const seeded = connect(api.getFlattenedCMI());
    const unseeded = connect({});
    try {
      expect(seeded.LMSInitialize("")).toBe("true");
      expect(seeded.LMSGetValue(totalTime)).toBe("00:10:00");

      // Only the snapshot that follows LMSInitialize can fill this cache
      replies.length = 0;
      expect(unseeded.LMSInitialize("")).toBe("true");
      for (const data of replies.splice(0))
        window.dispatchEvent(new MessageEvent("message", { data, origin: lmsOrigin, source: lms }));
      await Promise.resolve();
      await Promise.resolve();
      expect(unseeded.LMSGetValue(totalTime)).toBe("00:10:00");
      expect(seeded.LMSGetValue(totalTime)).toBe("00:10:00");
    } finally {
      clock.mockRestore();
      seeded.destroy();
      unseeded.destroy();
      host.destroy();
    }
  });
});
