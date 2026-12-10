import { describe, expect, it, vi } from "vitest";
import CrossFrameLMS from "../../src/CrossFrameLMS";
import Scorm2004API from "../../src/Scorm2004API";
import { MessageResponse } from "../../src/types/CrossFrame";

describe("CrossFrameLMS error replies", () => {
  const codedError = {
    failure: Object.assign(new Error("Data is read-only"), { code: "404" }),
    error: { message: "Data is read-only", code: "404" },
  };

  it.each([
    { name: "sync coded", deferred: false, ...codedError },
    { name: "async coded", deferred: true, ...codedError },
    { name: "sync uncoded", deferred: false, failure: null, error: { message: "Unknown error" } },
    {
      name: "async with a numeric code",
      deferred: true,
      failure: { code: 404 },
      error: { message: "Unknown error" },
    },
  ])("normalizes a $name adapter failure on the wire", async ({ deferred, failure, error }) => {
    const api = new Scorm2004API();
    const origin = "https://content.example.com";
    const host = new CrossFrameLMS(api, origin);
    const method = deferred ? "getFlattenedCMI" : "GetValue";
    const adapter = deferred
      ? vi.spyOn(api, "getFlattenedCMI").mockRejectedValue(failure)
      : vi.spyOn(api, "GetValue").mockImplementation(() => {
          throw failure;
        });
    const postMessage = vi.fn<(response: MessageResponse, targetOrigin: string) => void>();
    const source = { postMessage } as Window;
    const send = (messageId: string) => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin,
          source,
          data: { messageId, method, params: ["cmi.location"] },
        }),
      );
    };

    try {
      send("failure");
      await Promise.resolve();
      await Promise.resolve();
      expect(postMessage).toHaveBeenCalledExactlyOnceWith({ messageId: "failure", error }, origin);

      host.destroy();
      host.destroy();
      send("after-destroy");
      expect(postMessage).toHaveBeenCalledOnce();
    } finally {
      host.destroy();
      adapter.mockRestore();
    }
  });
});
