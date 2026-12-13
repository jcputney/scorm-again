import { describe, expect, it, vi } from "vitest";
import CrossFrameAPI from "../../src/CrossFrameAPI";
import type Scorm12API from "../../src/Scorm12API";
import Scorm2004API from "../../src/Scorm2004API";
import { MessageData } from "../../src/types/CrossFrame";

describe.each(["1.2", "2004"] as const)("SCORM %s cache freshness", (version) => {
  const legacy = version === "1.2";
  const location = legacy ? "cmi.core.lesson_location" : "cmi.location";
  const suspend = "cmi.suspend_data";
  const score = legacy ? "cmi.core.score.raw" : "cmi.score.raw";

  it.each([
    { path: "snapshot", writeTime: 2_000 },
    { path: "snapshot", writeTime: 1_000 },
    { path: "single read", writeTime: 2_000 },
    { path: "single read", writeTime: 1_000 },
  ])(
    "protects local writes at $writeTime from a $path posted at 1000",
    async ({ path, writeTime }) => {
      vi.useFakeTimers({ now: 1_000 });
      const origin = "https://lms.example.com";
      const requests: MessageData[] = [];
      const source = { postMessage: (message: MessageData) => requests.push(message) } as Window;
      const client = new CrossFrameAPI(origin, source, {
        scormVersion: version,
        initialValues: { [location]: "page-1", [suspend]: "saved", [score]: 42, "cmi.flag": false },
      }) as CrossFrameAPI &
        Pick<Scorm12API, "LMSInitialize" | "LMSGetValue" | "LMSSetValue" | "LMSCommit"> &
        Pick<Scorm2004API, "Initialize" | "GetValue" | "SetValue" | "Commit">;
      const initialize = legacy ? client.LMSInitialize : client.Initialize;
      const getValue = legacy ? client.LMSGetValue : client.GetValue;
      const setValue = legacy ? client.LMSSetValue : client.SetValue;
      const commit = legacy ? client.LMSCommit : client.Commit;

      // Claim a posted request in order. Deliver only when the returned function is called.
      const hold = (method: string) => {
        const request = requests.shift()!;
        expect(request.method).toBe(method);
        return (result: unknown) => {
          const data = { messageId: request.messageId, result };
          window.dispatchEvent(new MessageEvent("message", { origin, source, data }));
        };
      };
      const read = (key: string, expected: string) => {
        expect(getValue(key)).toBe(expected);
        return hold(legacy ? "LMSGetValue" : "GetValue");
      };

      try {
        const snapshot = path === "snapshot";
        if (snapshot) {
          expect(initialize("")).toBe("true");
          hold(legacy ? "LMSInitialize" : "Initialize")("true");
        }
        const stale = snapshot ? hold("getFlattenedCMI") : read(suspend, "saved");
        if (snapshot) {
          read(location, "page-1")("page-1");
          read(suspend, "saved")("saved");
          read("cmi.flag", "false")(false);
          read("cmi.missing", "")("");
          await vi.advanceTimersByTimeAsync(0);
        }

        vi.setSystemTime(writeTime);
        expect(setValue(suspend, "local")).toBe("true");
        hold(legacy ? "LMSSetValue" : "SetValue")("true");
        const setterRefresh = hold("getFlattenedCMI");
        const optimisticRead = read(suspend, "local");

        stale(snapshot ? { [location]: "page-2", [suspend]: "old" } : "old");
        await vi.advanceTimersByTimeAsync(0);
        const afterStale = read(suspend, "local");
        if (snapshot) {
          read(location, "page-2")("page-2");
          read(score, "42")(42);
        }

        // A refused reply must leave protection in place for another same-time reply.
        setterRefresh(snapshot ? { [suspend]: "setter-snapshot" } : {});
        optimisticRead(snapshot ? "local" : "late-read");
        await vi.advanceTimersByTimeAsync(0);
        read(suspend, "local")("local");
        afterStale("local");
        await vi.advanceTimersByTimeAsync(0);

        vi.setSystemTime(3_000);
        if (snapshot) {
          expect(commit("")).toBe("true");
          hold(legacy ? "LMSCommit" : "Commit")("true");
          hold("getFlattenedCMI")({ [suspend]: "fresh" });
        } else {
          read(suspend, "local")(123);
        }
        await vi.advanceTimersByTimeAsync(0);
        const expected = snapshot ? "fresh" : "123";
        read(suspend, expected)(expected);
        await vi.advanceTimersByTimeAsync(0);
      } finally {
        client.destroy();
        vi.useRealTimers();
      }
    },
  );
});

describe("CrossFrameAPI cache refresh", () => {
  it("ignores malformed replies and retains launch data when a refresh returns no snapshot", async () => {
    vi.useFakeTimers();
    const origin = "https://lms.example.com";
    const postMessage = vi.fn<(message: MessageData, targetOrigin: string) => void>();
    const source = { postMessage } as Window;
    const client = new CrossFrameAPI(origin, source, {
      scormVersion: "2004",
      initialValues: { "cmi.location": "resume-page" },
    }) as CrossFrameAPI & Pick<Scorm2004API, "Initialize" | "GetValue">;
    const send = (data: unknown) => {
      window.dispatchEvent(new MessageEvent("message", { origin, source, data }));
    };
    const onError = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      expect(Reflect.get(client, "LMSInitialize")).toBeUndefined();
      expect(Reflect.get(client, "resetSequencingState")).toBeUndefined();
      expect(postMessage).not.toHaveBeenCalled();
      expect(client.Initialize("")).toBe("true");
      expect(postMessage).toHaveBeenCalledTimes(2);
      const [initialize] = postMessage.mock.calls[0]!;
      const [refresh] = postMessage.mock.calls[1]!;
      expect(initialize.method).toBe("Initialize");
      expect(refresh.method).toBe("getFlattenedCMI");

      send(null);
      send({ messageId: refresh.messageId, error: "Unable to load cache" });
      send({ messageId: refresh.messageId, error: null });
      send({ messageId: refresh.messageId, result: null });
      send({ messageId: initialize.messageId, result: "true" });
      await vi.advanceTimersByTimeAsync(0);

      expect(client.GetValue("cmi.location")).toBe("resume-page");
      const read = postMessage.mock.lastCall?.[0];
      expect(read).toMatchObject({ method: "GetValue", params: ["cmi.location"] });
      send({ messageId: read?.messageId, result: "resume-page" });
      await vi.advanceTimersByTimeAsync(0);
      expect(onError).not.toHaveBeenCalled();
    } finally {
      client.destroy();
      onError.mockRestore();
      vi.useRealTimers();
    }
  });

  it("reports the remote SCORM error after a cached read", async () => {
    vi.useFakeTimers();
    const origin = "https://lms.example.com";
    const postMessage = vi.fn<(message: MessageData, targetOrigin: string) => void>();
    const source = { postMessage } as Window;
    const client = new CrossFrameAPI(origin, source, {
      initialValues: { "cmi.location": "last-known-page" },
    }) as CrossFrameAPI & Pick<Scorm2004API, "GetValue" | "GetLastError" | "GetErrorString">;
    const onError = vi.spyOn(console, "error").mockImplementation(() => {});
    const respond = (data: unknown) => {
      window.dispatchEvent(new MessageEvent("message", { origin, source, data }));
    };

    try {
      expect(client.GetValue("cmi.location")).toBe("last-known-page");
      const [read] = postMessage.mock.lastCall!;
      const error = { message: "Error code 403: Value not initialized", code: "403" };
      respond({ messageId: read.messageId, error });
      await vi.advanceTimersByTimeAsync(0);

      expect(client.GetLastError()).toBe("403");
      const [lastError] = postMessage.mock.lastCall!;
      respond({ messageId: lastError.messageId, result: "403" });
      expect(client.GetErrorString("403")).toBe(error.message);
      const [errorString] = postMessage.mock.lastCall!;
      respond({ messageId: errorString.messageId, result: "Value not initialized" });
      await vi.advanceTimersByTimeAsync(0);
    } finally {
      client.destroy();
      onError.mockRestore();
      vi.useRealTimers();
    }
  });

  it("notifies each subscriber of a lost connection and cancels future heartbeats on destroy", async () => {
    vi.useFakeTimers();
    const postMessage = vi.fn();
    const origin = "https://lms.example.com";
    const source = { postMessage } as Window;
    const client = new CrossFrameAPI(origin, source, {
      heartbeatInterval: 10,
      heartbeatTimeout: 15,
    });
    const first = vi.fn();
    const second = vi.fn();

    try {
      client.on("connectionLost", first);
      client.on("connectionLost", second);
      await vi.advanceTimersByTimeAsync(10);
      const [heartbeat] = postMessage.mock.lastCall!;
      window.dispatchEvent(
        new MessageEvent("message", {
          origin,
          source,
          data: { messageId: heartbeat.messageId, isHeartbeat: true },
        }),
      );
      await vi.advanceTimersByTimeAsync(10);
      expect(client.connected).toBe(true);
      expect(first).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(10);
      expect(client.connected).toBe(false);
      expect(first).toHaveBeenCalledExactlyOnceWith({ type: "connectionLost" });
      expect(second).toHaveBeenCalledExactlyOnceWith({ type: "connectionLost" });
      expect(postMessage).toHaveBeenCalledTimes(3);

      client.destroy();
      await vi.advanceTimersByTimeAsync(30);
      expect(postMessage).toHaveBeenCalledTimes(3);
    } finally {
      client.destroy();
      vi.useRealTimers();
    }
  });
});
