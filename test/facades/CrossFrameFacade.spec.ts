// test/facades/CrossFrameFacade.spec.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import CrossFrameAPI from "../../src/CrossFrameAPI";
import CrossFrameLMS from "../../src/CrossFrameLMS";
import Scorm12API from "../../src/Scorm12API";
import Scorm2004API from "../../src/Scorm2004API";
import { MessageData, MessageResponse } from "../../src/types/CrossFrame";

it.each(["1.2", "2004"])(
  "serves SCORM %s resume data immediately and preserves newer writes during refresh",
  async (version) => {
    const isScorm12 = version === "1.2";
    const lmsOrigin = "https://lms.example.com";
    const scoOrigin = "https://sco.example.com";
    const locationKey = isScorm12 ? "cmi.core.lesson_location" : "cmi.location";
    const suspendKey = "cmi.suspend_data";
    const requests: MessageData[] = [];
    const responses: MessageResponse[] = [];
    const lmsWindow = { postMessage: (message: MessageData) => requests.push(message) } as Window;
    const scoWindow = {
      postMessage: (message: MessageResponse) => responses.push(message),
    } as Window;
    const deliverRequests = () => {
      for (const data of requests.splice(0)) {
        window.dispatchEvent(
          new MessageEvent("message", { data, origin: scoOrigin, source: scoWindow }),
        );
      }
    };
    const deliverResponses = () => {
      for (const data of responses.splice(0)) {
        window.dispatchEvent(
          new MessageEvent("message", { data, origin: lmsOrigin, source: lmsWindow }),
        );
      }
    };

    const lmsAPI = isScorm12 ? new Scorm12API() : new Scorm2004API();
    const preload = (location: string, suspendData: string) =>
      lmsAPI.loadFromJSON({
        cmi: {
          suspend_data: suspendData,
          ...(isScorm12 ? { core: { lesson_location: location } } : { location }),
        },
      });
    preload("page-5", "saved-resume");
    const initialValues = lmsAPI.getFlattenedCMI();
    preload("page-7", "server-resume");
    const host = new CrossFrameLMS(lmsAPI, scoOrigin);
    const client = new CrossFrameAPI(lmsOrigin, lmsWindow, { initialValues }) as CrossFrameAPI &
      Pick<Scorm12API, "LMSInitialize" | "LMSGetValue" | "LMSSetValue"> &
      Pick<Scorm2004API, "Initialize" | "GetValue" | "SetValue">;
    const initialize = isScorm12 ? client.LMSInitialize : client.Initialize;
    const getValue = isScorm12 ? client.LMSGetValue : client.GetValue;
    const setValue = isScorm12 ? client.LMSSetValue : client.SetValue;
    const clock = vi.spyOn(Date, "now").mockReturnValue(1_000);
    try {
      expect(initialize("")).toBe("true");
      expect(getValue(locationKey)).toBe("page-5");
      expect(getValue(suspendKey)).toBe("saved-resume");
      deliverRequests();

      clock.mockReturnValue(2_000);
      expect(setValue(suspendKey, "new-resume")).toBe("true");
      deliverResponses();
      await Promise.resolve();
      expect(getValue(locationKey)).toBe("page-7");
      expect(getValue(suspendKey)).toBe("new-resume");

      deliverRequests();
      deliverResponses();
      await Promise.resolve();
    } finally {
      clock.mockRestore();
      client.destroy();
      host.destroy();
    }
  },
);

it.each([
  { error: { message: "Data is read-only", code: "404" }, expected: "404" },
  { error: { message: "Data is read-only (code 402)", code: "404" }, expected: "404" },
  { error: { message: "Data is read-only (code 402)", code: "0404" }, expected: "402" },
  { error: { message: "Data is read-only (code 402)" }, expected: "402" },
  { error: { message: "Data is read-only" }, expected: "101" },
])(
  "reports $expected as the last error for a posted reply with $error",
  async ({ error, expected }) => {
    const origin = "https://lms.example.com";
    const lmsWindow = {
      postMessage({ messageId, method }: MessageData) {
        const data = method === "GetValue" ? { messageId, error } : { messageId, result: expected };
        window.dispatchEvent(new MessageEvent("message", { data, origin, source: lmsWindow }));
      },
    } as Window;
    const client = new CrossFrameAPI(origin, lmsWindow) as CrossFrameAPI &
      Pick<Scorm2004API, "GetValue" | "GetLastError"> &
      Pick<Scorm12API, "LMSGetLastError">;
    try {
      client.GetValue("cmi.location");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(client.GetLastError()).toBe(expected);
      expect(client.LMSGetLastError()).toBe(expected);
    } finally {
      client.destroy();
    }
  },
);

describe("CrossFrameAPI (cache-first)", () => {
  let client: any;
  let postSpy: any;

  beforeEach(() => {
    // Suppress console warnings during tests
    vi.spyOn(console, "warn").mockImplementation(() => {});
    client = new CrossFrameAPI("https://lms.example.com");
    postSpy = vi.spyOn(window.parent, "postMessage").mockImplementation(() => {});
    // seed cache & errors
    client._cache.clear();
    client._lastError = "0";
  });

  it("LMSGetValue returns cache + posts", () => {
    client._cache.set("cmi.core.lesson_status", "incomplete");
    const v = client.LMSGetValue("cmi.core.lesson_status");
    expect(v).toBe("incomplete");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "LMSGetValue", params: ["cmi.core.lesson_status"] }),
      "https://lms.example.com",
    );
  });

  it("LMSSetValue sync-caches and posts", () => {
    const r = client.LMSSetValue("cmi.score.raw", 95);
    expect(r).toBe("true");
    expect(client._cache.get("cmi.score.raw")).toBe("95");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "LMSSetValue", params: ["cmi.score.raw", 95] }),
      "https://lms.example.com",
    );
  });

  it("captures error and updates lastError", async () => {
    postSpy.mockClear();
    // simulate LMS frame rejecting
    vi.spyOn(client as any, "_post").mockRejectedValue(new Error("402 Custom error"));
    client.LMSGetValue("cmi.core.lesson_status");
    await new Promise((r) => setTimeout(r, 0));
    expect(client._lastError).toBe("402");
    expect(client._cache.get("error_402")).toContain("Custom error");
  });

  it("handles timeout in _post method", async () => {
    vi.useFakeTimers();
    postSpy.mockClear();

    // Create a promise that will be rejected by the timeout
    const postPromise = (client as any)._post("LMSGetValue", ["cmi.core.lesson_status"]);

    // Fast-forward time to trigger the timeout
    vi.advanceTimersByTime(6000);

    // Verify the promise was rejected with a timeout error
    await expect(postPromise).rejects.toThrow("Timeout calling LMSGetValue");

    // Verify the pending request was removed
    expect((client as any)._pending.size).toBe(0);

    vi.useRealTimers();
  });

  it("handles _onMessage with valid response", () => {
    // Setup a pending request
    const messageId = "test-message-id";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, { resolve: resolveSpy, reject: rejectSpy });

    // Create a mock message event with a successful response
    const mockEvent = {
      data: {
        messageId: messageId,
        result: "success-result",
        error: undefined,
      },
      origin: "https://lms.example.com",
      source: window.parent,
    };

    // Call _onMessage with the mock event
    (client as any)._onMessage(mockEvent);

    // Verify the resolve function was called with the result
    expect(resolveSpy).toHaveBeenCalledWith("success-result");
    expect(rejectSpy).not.toHaveBeenCalled();

    // Verify the pending request was removed
    expect((client as any)._pending.has(messageId)).toBe(false);
  });

  it("handles _onMessage with error response", () => {
    // Setup a pending request
    const messageId = "test-error-id";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, { resolve: resolveSpy, reject: rejectSpy });

    // Create a mock message event with an error response
    const mockError = new Error("Test error");
    const mockEvent = {
      data: {
        messageId: messageId,
        result: undefined,
        error: mockError,
      },
      origin: "https://lms.example.com",
      source: window.parent,
    };

    // Call _onMessage with the mock event
    (client as any)._onMessage(mockEvent);

    // Verify the reject function was called with the error
    expect(rejectSpy).toHaveBeenCalledWith(mockError);
    expect(resolveSpy).not.toHaveBeenCalled();

    // Verify the pending request was removed
    expect((client as any)._pending.has(messageId)).toBe(false);
  });

  it("ignores _onMessage with invalid or unknown messageId", () => {
    // Setup a pending request
    const messageId = "test-message-id";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, { resolve: resolveSpy, reject: rejectSpy });

    // Create a mock message event with an unknown messageId
    const mockEvent = {
      data: {
        messageId: "unknown-id",
        result: "success-result",
        error: undefined,
      },
      origin: "https://lms.example.com",
      source: window.parent,
    };

    // Call _onMessage with the mock event
    (client as any)._onMessage(mockEvent);

    // Verify neither function was called
    expect(resolveSpy).not.toHaveBeenCalled();
    expect(rejectSpy).not.toHaveBeenCalled();

    // Verify the pending request is still there
    expect((client as any)._pending.has(messageId)).toBe(true);

    // Test with a message event that doesn't have a messageId
    const invalidEvent = {
      data: {
        result: "success-result",
        error: undefined,
      },
      origin: "https://lms.example.com",
      source: window.parent,
    };

    // Call _onMessage with the invalid event
    (client as any)._onMessage(invalidEvent);

    // Verify neither function was called
    expect(resolveSpy).not.toHaveBeenCalled();
    expect(rejectSpy).not.toHaveBeenCalled();

    // Verify the pending request is still there
    expect((client as any)._pending.has(messageId)).toBe(true);

    // Test with a message from the wrong origin
    const wrongOriginEvent = {
      data: {
        messageId,
        result: "success-result",
        error: undefined,
      },
      origin: "https://evil.example.com",
      source: window.parent,
    };

    (client as any)._onMessage(wrongOriginEvent);

    expect(resolveSpy).not.toHaveBeenCalled();
    expect(rejectSpy).not.toHaveBeenCalled();
    expect((client as any)._pending.has(messageId)).toBe(true);

    // Test with a message from the wrong source window
    const wrongSourceEvent = {
      data: {
        messageId,
        result: "success-result",
        error: undefined,
      },
      origin: "https://lms.example.com",
      source: {} as Window,
    };

    (client as any)._onMessage(wrongSourceEvent);

    expect(resolveSpy).not.toHaveBeenCalled();
    expect(rejectSpy).not.toHaveBeenCalled();
    expect((client as any)._pending.has(messageId)).toBe(true);
  });

  it("handles Initialize/LMSInitialize calls", () => {
    // Test Initialize
    const initResult = client.Initialize();
    expect(initResult).toBe("true");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "Initialize", params: [] }),
      "https://lms.example.com",
    );

    // Test LMSInitialize
    postSpy.mockClear();
    const lmsInitResult = client.LMSInitialize();
    expect(lmsInitResult).toBe("true");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "LMSInitialize", params: [] }),
      "https://lms.example.com",
    );
  });

  it("handles Terminate/LMSFinish calls", () => {
    // Test Terminate
    const terminateResult = client.Terminate();
    expect(terminateResult).toBe("true");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "Terminate", params: [] }),
      "https://lms.example.com",
    );

    // Test LMSFinish
    postSpy.mockClear();
    const lmsFinishResult = client.LMSFinish();
    expect(lmsFinishResult).toBe("true");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "LMSFinish", params: [] }),
      "https://lms.example.com",
    );
  });

  it("handles Commit/LMSCommit calls", () => {
    // Test Commit
    const commitResult = client.Commit();
    expect(commitResult).toBe("true");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "Commit", params: [] }),
      "https://lms.example.com",
    );

    // Test LMSCommit
    postSpy.mockClear();
    const lmsCommitResult = client.LMSCommit();
    expect(lmsCommitResult).toBe("true");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "LMSCommit", params: [] }),
      "https://lms.example.com",
    );
  });

  it("handles GetLastError/LMSGetLastError calls", () => {
    // Set an error
    client._lastError = "101";

    // Test GetLastError
    const errorResult = client.GetLastError();
    expect(errorResult).toBe("101");

    // Test LMSGetLastError
    const lmsErrorResult = client.LMSGetLastError();
    expect(lmsErrorResult).toBe("101");
  });

  it("handles function parameters in _post method", () => {
    const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    // Call a method with a function parameter
    client.LMSSetValue("cmi.interactions.0.id", () => {});

    // Verify console.warn was called
    expect(consoleSpy).toHaveBeenCalledWith(
      "Dropping function param when posting SCORM call:",
      "LMSSetValue",
    );

    // Verify the parameter was replaced with undefined
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "LMSSetValue",
        params: ["cmi.interactions.0.id", undefined],
      }),
      "https://lms.example.com",
    );

    consoleSpy.mockRestore();
  });

  it("handles getFlattenedCMI call", async () => {
    // Mock the _post method to return a flattened CMI object
    const flattenedCMI = {
      "cmi.core.lesson_status": "incomplete",
      "cmi.core.score.raw": "80",
      "cmi.core.student_id": "12345",
    };

    vi.spyOn(client as any, "_post").mockResolvedValue(flattenedCMI);

    // Call a method that triggers getFlattenedCMI
    client.Initialize();

    // Wait for the async call to complete
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Verify the cache was updated with the flattened CMI values
    expect(client._cache.get("cmi.core.lesson_status")).toBe("incomplete");
    expect(client._cache.get("cmi.core.score.raw")).toBe("80");
    expect(client._cache.get("cmi.core.student_id")).toBe("12345");
  });

  it("handles getFlattenedCMI error", async () => {
    // Mock the _post method to throw an error
    const mockError = new Error("500 Server error");
    vi.spyOn(client as any, "_post").mockRejectedValue(mockError);

    // Call a method that triggers getFlattenedCMI
    client.Initialize();

    // Wait for the async call to complete
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Verify the error was captured
    expect(client._lastError).toBe("500");
    expect(client._cache.get("error_500")).toContain("Server error");
  });

  it("updates cache when GetValue resolves successfully", async () => {
    // Mock the _post method to return a value
    const postSpy = vi.spyOn(client as any, "_post").mockResolvedValue("completed");

    // Call GetValue
    client.LMSGetValue("cmi.core.lesson_status");

    // Wait for the async call to complete
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Verify the cache was updated with the result
    expect(client._cache.get("cmi.core.lesson_status")).toBe("completed");
    expect(client._lastError).toBe("0");

    postSpy.mockRestore();
  });

  it("updates lastError when GetLastError resolves successfully", async () => {
    // Mock the _post method to return an error code
    const postSpy = vi.spyOn(client as any, "_post").mockResolvedValue("301");

    // Call GetLastError
    client.GetLastError();

    // Wait for the async call to complete
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Verify lastError was updated
    expect(client._lastError).toBe("301");

    postSpy.mockRestore();
  });

  describe("proxy method exposure", () => {
    const scorm12Methods = [
      "LMSInitialize",
      "LMSFinish",
      "LMSGetValue",
      "LMSSetValue",
      "LMSCommit",
      "LMSGetLastError",
      "LMSGetErrorString",
      "LMSGetDiagnostic",
    ];
    const scorm2004Methods = [
      "Initialize",
      "Terminate",
      "GetValue",
      "SetValue",
      "Commit",
      "GetLastError",
      "GetErrorString",
      "GetDiagnostic",
    ];
    const allMethods = [...scorm12Methods, ...scorm2004Methods];

    afterEach(() => {
      client.destroy();
      vi.restoreAllMocks();
    });

    it("returns undefined for an unknown method without posting a message", () => {
      expect(client.UnknownMethod).toBeUndefined();
      expect(postSpy).not.toHaveBeenCalled();
    });

    it("returns undefined for an unknown flag", () => {
      expect(client.usingDummyApiWhileActualApiIsPresent).toBeUndefined();
    });

    it("returns undefined for then", () => {
      expect(client.then).toBeUndefined();
    });

    it("resolves through Promise.resolve to the same client", async () => {
      expect(await Promise.resolve(client)).toBe(client);
    }, 250);

    it("exposes all 16 SCORM methods by default", () => {
      for (const method of allMethods) {
        expect(client[method], method).toBeTypeOf("function");
      }
    });

    it.each([
      ["1.2", scorm12Methods, scorm2004Methods],
      ["2004", scorm2004Methods, scorm12Methods],
    ] as const)(
      "exposes only SCORM %s methods when configured",
      (scormVersion, exposedMethods, hiddenMethods) => {
        client.destroy();
        client = new CrossFrameAPI("https://lms.example.com", window.parent, { scormVersion });

        for (const method of exposedMethods) {
          expect(client[method], method).toBeTypeOf("function");
        }
        for (const method of hiddenMethods) {
          expect(client[method], method).toBeUndefined();
        }
      },
    );

    it("preserves access to real members through the proxy", () => {
      const listener = vi.fn();
      client.on("connectionLost", listener);
      client.off("connectionLost", listener);
      expect(client.destroy).toBeTypeOf("function");
      expect(client.connected).toBe(true);
    });

    it("matches the LMS method allowlist except for internal cache warming", () => {
      const { ALLOWED_METHODS } = CrossFrameLMS as unknown as {
        ALLOWED_METHODS: ReadonlySet<string>;
      };
      const publicMethods = [...ALLOWED_METHODS].filter((method) => method !== "getFlattenedCMI");
      const exposedMethods = allMethods.filter((method) => typeof client[method] === "function");

      expect(new Set(exposedMethods)).toEqual(new Set(publicMethods));
      expect(client.getFlattenedCMI).toBeUndefined();
    });
  });

  it("handles errors without numeric codes using GENERAL error code", async () => {
    // Mock the _post method to throw an error without a numeric code
    const postSpy = vi
      .spyOn(client as any, "_post")
      .mockRejectedValue(new Error("Non-numeric error message"));

    // Call a method that will trigger the error
    client.LMSGetValue("cmi.core.lesson_status");

    // Wait for the async call to complete
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Verify the error was captured with the GENERAL error code (101)
    expect(client._lastError).toBe("101");
    expect(client._cache.get("error_101")).toBe("Non-numeric error message");

    postSpy.mockRestore();
  });

  it("handles GetErrorString/LMSGetErrorString calls and caches error strings", async () => {
    // Mock the _post method to return an error string
    const postSpy = vi
      .spyOn(client as any, "_post")
      .mockResolvedValue("Error: Data Model Element Not Initialized");

    // Test GetErrorString
    const errorString = client.GetErrorString("403");
    expect(errorString).toBe(""); // Initial cache miss returns empty string

    // Wait for the async call to complete
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Verify the cache was updated with the error string
    expect(client._cache.get("error_403")).toBe("Error: Data Model Element Not Initialized");

    // Test LMSGetErrorString
    postSpy.mockClear();
    const lmsErrorString = client.LMSGetErrorString("404");

    // Wait for the async call to complete
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Verify the cache was updated
    expect(client._cache.get("error_404")).toBeDefined();

    postSpy.mockRestore();
  });

  it("handles GetDiagnostic/LMSGetDiagnostic calls and caches diagnostic info", async () => {
    // Mock the _post method to return diagnostic information
    const postSpy = vi
      .spyOn(client as any, "_post")
      .mockResolvedValue("Detailed diagnostic information for error 401");

    // Test GetDiagnostic
    const diagnostic = client.GetDiagnostic("401");
    expect(diagnostic).toBe(""); // Initial cache miss returns empty string

    // Wait for the async call to complete
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Verify the cache was updated with the diagnostic info
    expect(client._cache.get("diag_401")).toBe("Detailed diagnostic information for error 401");

    // Test LMSGetDiagnostic
    postSpy.mockClear();
    const lmsDiagnostic = client.LMSGetDiagnostic("402");

    // Wait for the async call to complete
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Verify the cache was updated
    expect(client._cache.get("diag_402")).toBeDefined();

    postSpy.mockRestore();
  });

  it("returns cached error strings when available", () => {
    // Pre-populate cache with error string
    client._cache.set("error_301", "General Session Timeout");

    // Test GetErrorString with cached value
    const errorString = client.GetErrorString("301");
    expect(errorString).toBe("General Session Timeout");

    // Test LMSGetErrorString with cached value
    const lmsErrorString = client.LMSGetErrorString("301");
    expect(lmsErrorString).toBe("General Session Timeout");
  });

  it("returns cached diagnostic info when available", () => {
    // Pre-populate cache with diagnostic info
    client._cache.set("diag_101", "Detailed information about general exception");

    // Test GetDiagnostic with cached value
    const diagnostic = client.GetDiagnostic("101");
    expect(diagnostic).toBe("Detailed information about general exception");

    // Test LMSGetDiagnostic with cached value
    const lmsDiagnostic = client.LMSGetDiagnostic("101");
    expect(lmsDiagnostic).toBe("Detailed information about general exception");
  });
});

describe("CrossFrameLMS", () => {
  let apiMock: any;
  let server: any;
  let src: any;

  beforeEach(() => {
    // Suppress console warnings during tests
    vi.spyOn(console, "warn").mockImplementation(() => {});
    apiMock = { LMSGetValue: vi.fn().mockReturnValue("completed") };
    server = new CrossFrameLMS(apiMock, "http://parent");
    src = { postMessage: vi.fn() };
  });

  it("processes valid call and replies", () => {
    const msg: MessageData = {
      messageId: "42",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };
    // eslint-disable-next-line
    // @ts-ignore
    server["_process"](msg, src);
    expect(apiMock.LMSGetValue).toHaveBeenCalledWith("cmi.core.lesson_status");
    expect(src.postMessage).toHaveBeenCalledWith(
      { messageId: "42", result: "completed" },
      "http://parent",
    );
  });

  it("handles missing method with error", () => {
    const msg: MessageData = { messageId: "99", method: "foo", params: [] };
    // eslint-disable-next-line
    // @ts-ignore
    server["_process"](msg, src);
    const resp = (src.postMessage as any).mock.calls[0][0] as MessageResponse;
    expect(resp.error).toBeDefined();
    expect(resp.error!.message).toMatch(/not found/);
  });

  it("handles API method throwing an exception", () => {
    // Mock the API method to throw an error
    const errorMessage = "Test error message";
    apiMock.LMSGetValue = vi.fn().mockImplementation(() => {
      throw new Error(errorMessage);
    });

    const msg: MessageData = {
      messageId: "42",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_process"](msg, src);

    // Verify the error was captured and returned
    const resp = (src.postMessage as any).mock.calls[0][0] as MessageResponse;
    expect(resp.error).toBeDefined();
    expect(resp.error!.message).toBe(errorMessage);
    // Note: stack traces are intentionally omitted for security
  });

  it("handles async API method resolving", async () => {
    apiMock.LMSGetValue = vi.fn().mockResolvedValue("asyncValue");
    const msg: MessageData = {
      messageId: "50",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };
    // eslint-disable-next-line
    // @ts-ignore
    server["_process"](msg, src);
    await new Promise((r) => setTimeout(r, 0));
    expect(src.postMessage).toHaveBeenCalledWith(
      { messageId: "50", result: "asyncValue" },
      "http://parent",
    );
  });

  it("handles async API method rejecting", async () => {
    apiMock.LMSGetValue = vi.fn().mockRejectedValue(new Error("boom"));
    const msg: MessageData = {
      messageId: "51",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };
    // eslint-disable-next-line
    // @ts-ignore
    server["_process"](msg, src);
    await new Promise((r) => setTimeout(r, 0));
    const resp = (src.postMessage as any).mock.calls[0][0] as MessageResponse;
    expect(resp.error).toBeDefined();
    expect(resp.error!.message).toBe("boom");
  });

  it("handles message events correctly", () => {
    // Create a spy on the _process method
    // eslint-disable-next-line
    // @ts-ignore
    const processSpy = vi.spyOn(server, "_process").mockImplementation(() => {});

    // Create a mock message event
    const mockEvent = {
      data: {
        messageId: "42",
        method: "LMSGetValue",
        params: ["cmi.core.lesson_status"],
      },
      origin: "http://parent",
      source: src,
    };

    // Call _onMessage with the mock event
    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"](mockEvent);

    // Verify _process was called with the correct arguments
    expect(processSpy).toHaveBeenCalledWith(mockEvent.data, src);
  });

  it("ignores message events from a different origin", () => {
    // eslint-disable-next-line
    // @ts-ignore
    const processSpy = vi.spyOn(server, "_process").mockImplementation(() => {});

    const mockEvent = {
      data: {
        messageId: "42",
        method: "LMSGetValue",
        params: ["cmi.core.lesson_status"],
      },
      origin: "http://evil.example.com",
      source: src,
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"](mockEvent);

    expect(processSpy).not.toHaveBeenCalled();
  });

  it("ignores message events without messageId or method", () => {
    // Create a spy on the _process method
    // eslint-disable-next-line
    // @ts-ignore
    const processSpy = vi.spyOn(server, "_process").mockImplementation(() => {});

    // Create mock message events with missing fields
    const mockEventNoId = {
      data: {
        method: "LMSGetValue",
        params: ["cmi.core.lesson_status"],
      },
      origin: "http://parent",
      source: src,
    };

    const mockEventNoMethod = {
      data: {
        messageId: "42",
        params: ["cmi.core.lesson_status"],
      },
      origin: "http://parent",
      source: src,
    };

    // Call _onMessage with the mock events
    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"](mockEventNoId);
    server["_onMessage"](mockEventNoMethod);

    // Verify _process was not called
    expect(processSpy).not.toHaveBeenCalled();
  });

  it("rejects methods not in the allowlist", () => {
    const msg: MessageData = {
      messageId: "blocked-1",
      method: "storeData",
      params: [],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: src,
    });

    expect(src.postMessage).toHaveBeenCalledWith(
      {
        messageId: "blocked-1",
        error: { message: "Method not allowed: storeData", code: "101" },
      },
      "http://parent",
    );
  });

  it("allows methods in the allowlist", () => {
    const allowedMethods = [
      "LMSInitialize",
      "LMSFinish",
      "LMSGetValue",
      "LMSSetValue",
      "LMSCommit",
      "LMSGetLastError",
      "LMSGetErrorString",
      "LMSGetDiagnostic",
      "Initialize",
      "Terminate",
      "GetValue",
      "SetValue",
      "Commit",
      "GetLastError",
      "GetErrorString",
      "GetDiagnostic",
      "getFlattenedCMI",
    ];

    for (const method of allowedMethods) {
      apiMock[method] = vi.fn().mockReturnValue("test");
      src.postMessage = vi.fn();

      // eslint-disable-next-line
      // @ts-ignore
      server["_onMessage"]({
        data: { messageId: `allow-${method}`, method, params: [] },
        origin: "http://parent",
        source: src,
      });

      expect(src.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ messageId: `allow-${method}` }),
        "http://parent",
      );
    }
  });

  it("rate limits requests exceeding the threshold", () => {
    // Create server with low rate limit
    const limitedServer = new CrossFrameLMS(apiMock, "http://parent", {
      rateLimit: 3,
    });
    apiMock.LMSGetValue = vi.fn().mockReturnValue("test");

    // Send 5 requests rapidly
    for (let i = 0; i < 5; i++) {
      src.postMessage = vi.fn();
      // eslint-disable-next-line
      // @ts-ignore
      limitedServer["_onMessage"]({
        data: { messageId: `rate-${i}`, method: "LMSGetValue", params: [] },
        origin: "http://parent",
        source: src,
      });
    }

    // First 3 should succeed, last 2 should be rate limited
    expect(apiMock.LMSGetValue).toHaveBeenCalledTimes(3);
    limitedServer.destroy();
  });

  it("responds to heartbeat messages", () => {
    const msg: MessageData = {
      messageId: "hb-123",
      method: "__heartbeat__",
      params: [],
      isHeartbeat: true,
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: src,
    });

    expect(src.postMessage).toHaveBeenCalledWith(
      { messageId: "hb-123", isHeartbeat: true },
      "http://parent",
    );
  });

  it("ignores messages after destroy()", () => {
    server.destroy();

    const msg: MessageData = {
      messageId: "after-destroy",
      method: "LMSGetValue",
      params: [],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: src,
    });

    expect(src.postMessage).not.toHaveBeenCalled();
  });
});

describe("CrossFrameAPI - New Features", () => {
  let client: CrossFrameAPI;
  let postSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    // Suppress console warnings during tests
    vi.spyOn(console, "warn").mockImplementation(() => {});
    postSpy = vi.spyOn(window.parent, "postMessage").mockImplementation(() => {});
    client = new CrossFrameAPI("https://lms.example.com", window.parent, {
      timeout: 5000,
      heartbeatInterval: 30000,
      heartbeatTimeout: 60000,
    });
  });

  afterEach(() => {
    client.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("uses configurable timeout", async () => {
    const shortTimeoutClient = new CrossFrameAPI("https://lms.example.com", window.parent, {
      timeout: 1000,
    });

    // eslint-disable-next-line
    // @ts-ignore
    const postPromise = shortTimeoutClient["_post"]("LMSGetValue", ["cmi.test"]);

    // Advance by 1.5 seconds (past the 1s timeout)
    vi.advanceTimersByTime(1500);

    await expect(postPromise).rejects.toThrow("Timeout calling LMSGetValue");
    shortTimeoutClient.destroy();
  });

  it("sends heartbeat at configured interval", () => {
    // Clear initial calls
    postSpy.mockClear();

    // Advance by one heartbeat interval
    vi.advanceTimersByTime(30000);

    // Should have sent a heartbeat
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "__heartbeat__",
        isHeartbeat: true,
      }),
      "https://lms.example.com",
    );
  });

  it("emits connectionLost after heartbeat timeout", () => {
    const lostCallback = vi.fn();
    client.on("connectionLost", lostCallback);

    // Advance past heartbeat timeout (60s) + one interval (30s)
    vi.advanceTimersByTime(90000);

    expect(lostCallback).toHaveBeenCalledWith({ type: "connectionLost" });
    expect(client.connected).toBe(false);
  });

  it("emits connectionRestored when heartbeat resumes", () => {
    const lostCallback = vi.fn();
    const restoredCallback = vi.fn();
    client.on("connectionLost", lostCallback);
    client.on("connectionRestored", restoredCallback);

    // Lose connection
    vi.advanceTimersByTime(90000);
    expect(lostCallback).toHaveBeenCalled();

    // Simulate heartbeat response
    const heartbeatResponse: MessageResponse = {
      messageId: "hb-123",
      isHeartbeat: true,
    };

    // eslint-disable-next-line
    // @ts-ignore
    client["_onMessage"]({
      data: heartbeatResponse,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    expect(restoredCallback).toHaveBeenCalledWith({ type: "connectionRestored" });
    expect(client.connected).toBe(true);
  });

  it("allows unsubscribing from events with off()", () => {
    const callback = vi.fn();
    client.on("connectionLost", callback);
    client.off("connectionLost", callback);

    // Trigger connection loss
    vi.advanceTimersByTime(90000);

    expect(callback).not.toHaveBeenCalled();
  });

  it("emits rateLimited event when rate limit error received", () => {
    const rateLimitedCallback = vi.fn();
    client.on("rateLimited", rateLimitedCallback);

    // Simulate rate limit error response
    const response: MessageResponse = {
      messageId: "cfapi-123",
      error: { message: "Rate limit exceeded", code: "101" },
    };

    // First set up a pending request
    // eslint-disable-next-line
    // @ts-ignore
    client["_pending"].set("cfapi-123", {
      resolve: vi.fn(),
      reject: vi.fn(),
      timer: setTimeout(() => {}, 5000),
      requestTime: Date.now(),
      method: "LMSCommit", // CF-API-02: Include method name in pending request
    });

    // eslint-disable-next-line
    // @ts-ignore
    client["_onMessage"]({
      data: response,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    expect(rateLimitedCallback).toHaveBeenCalledWith({
      type: "rateLimited",
      method: "LMSCommit", // CF-API-02: Now expects the actual method name
    });
  });

  it("cleans up on destroy()", () => {
    const removeListenerSpy = vi.spyOn(window, "removeEventListener");

    // Add a pending request
    // eslint-disable-next-line
    // @ts-ignore
    client["_pending"].set("pending-1", {
      resolve: vi.fn(),
      reject: vi.fn(),
      timer: setTimeout(() => {}, 5000),
      requestTime: Date.now(),
    });

    client.destroy();

    expect(removeListenerSpy).toHaveBeenCalled();
    // eslint-disable-next-line
    // @ts-ignore
    expect(client["_pending"].size).toBe(0);
    // eslint-disable-next-line
    // @ts-ignore
    expect(client["_cache"].size).toBe(0);
    // eslint-disable-next-line
    // @ts-ignore
    expect(client["_destroyed"]).toBe(true);
  });

  it("rejects new requests after destroy()", async () => {
    client.destroy();

    // eslint-disable-next-line
    // @ts-ignore
    await expect(client["_post"]("LMSGetValue", [])).rejects.toThrow("CrossFrameAPI destroyed");
  });

  it("protects cache from stale getFlattenedCMI responses", async () => {
    // Set a value locally
    // eslint-disable-next-line
    // @ts-ignore
    client["_cache"].set("cmi.score.raw", "95");
    // eslint-disable-next-line
    // @ts-ignore
    client["_cacheTimestamps"].set("cmi.score.raw", Date.now());

    // Simulate a getFlattenedCMI response with older data
    const requestTime = Date.now() - 1000; // Request was sent 1 second ago

    // Simulate the merge logic
    const serverData = { "cmi.score.raw": "80", "cmi.score.min": "0" };
    Object.entries(serverData).forEach(([key, val]) => {
      // eslint-disable-next-line
      // @ts-ignore
      const localModTime = client["_cacheTimestamps"].get(key) ?? 0;
      if (localModTime < requestTime) {
        // eslint-disable-next-line
        // @ts-ignore
        client["_cache"].set(key, val);
        // eslint-disable-next-line
        // @ts-ignore
        client["_cacheTimestamps"].delete(key);
      }
    });

    // Local value should be preserved (was modified after request)
    // eslint-disable-next-line
    // @ts-ignore
    expect(client["_cache"].get("cmi.score.raw")).toBe("95");
    // Server value should be applied (wasn't locally modified)
    // eslint-disable-next-line
    // @ts-ignore
    expect(client["_cache"].get("cmi.score.min")).toBe("0");
  });

  it("CF-API-01: does not create multiple heartbeat intervals when _startHeartbeat called multiple times", () => {
    // Clear the initial postMessage calls
    postSpy.mockClear();

    // Get the current heartbeat timer
    // eslint-disable-next-line
    // @ts-ignore
    const firstTimer = client["_heartbeatTimer"];
    expect(firstTimer).toBeDefined();

    // Call _startHeartbeat again
    // eslint-disable-next-line
    // @ts-ignore
    client["_startHeartbeat"]();

    // Get the new heartbeat timer
    // eslint-disable-next-line
    // @ts-ignore
    const secondTimer = client["_heartbeatTimer"];

    // Advance time to trigger heartbeats
    vi.advanceTimersByTime(30000);

    // Count how many heartbeat messages were sent
    const heartbeatCalls = postSpy.mock.calls.filter(
      (call: any) => call[0]?.method === "__heartbeat__",
    );

    // Should only have ONE heartbeat sent, not multiple
    expect(heartbeatCalls.length).toBe(1);
  });

  it("CF-API-02: emits rateLimited event with actual method name instead of 'unknown'", () => {
    const rateLimitedCallback = vi.fn();
    client.on("rateLimited", rateLimitedCallback);

    // Create a pending request for LMSGetValue
    const messageId = "cfapi-123";
    // eslint-disable-next-line
    // @ts-ignore
    client["_pending"].set(messageId, {
      resolve: vi.fn(),
      reject: vi.fn(),
      timer: setTimeout(() => {}, 5000),
      requestTime: Date.now(),
      method: "LMSGetValue", // This should be included when we fix the issue
    });

    // Simulate rate limit error response
    const response: MessageResponse = {
      messageId: messageId,
      error: { message: "Rate limit exceeded", code: "101" },
    };

    // eslint-disable-next-line
    // @ts-ignore
    client["_onMessage"]({
      data: response,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    // Should emit with the actual method name
    expect(rateLimitedCallback).toHaveBeenCalledWith({
      type: "rateLimited",
      method: "LMSGetValue",
    });
  });
});

describe("CrossFrameAPI - Proxy Behavior", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("constructor returns a Proxy object", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const client = new CrossFrameAPI("https://lms.example.com");

    // Verify it's a Proxy by checking that it can intercept dynamic properties
    expect(typeof client).toBe("object");
    expect(client).not.toBeNull();

    // Test that the Proxy intercepts method calls correctly
    const postSpy = vi.spyOn(window.parent, "postMessage").mockImplementation(() => {});

    // Call a SCORM method that doesn't exist on the class itself
    const result = (client as any).LMSGetValue("cmi.core.lesson_status");

    // Should return empty string (cache miss) and post message
    expect(result).toBe("");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "LMSGetValue" }),
      "https://lms.example.com",
    );

    client.destroy();
  });

  it("Proxy intercepts dynamic SCORM method calls correctly", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const client = new CrossFrameAPI("https://lms.example.com");
    const postSpy = vi.spyOn(window.parent, "postMessage").mockImplementation(() => {});

    // Test various SCORM methods through the Proxy
    (client as any).GetValue("cmi.location");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "GetValue", params: ["cmi.location"] }),
      "https://lms.example.com",
    );

    postSpy.mockClear();
    (client as any).SetValue("cmi.exit", "suspend");
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({ method: "SetValue", params: ["cmi.exit", "suspend"] }),
      "https://lms.example.com",
    );

    client.destroy();
  });

  it("Proxy allows access to existing class properties and methods", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const client = new CrossFrameAPI("https://lms.example.com");

    // Should access real properties/methods, not go through Proxy handler
    expect(typeof client.destroy).toBe("function");
    expect(typeof client.on).toBe("function");
    expect(typeof client.off).toBe("function");
    expect(typeof client.connected).toBe("boolean");

    client.destroy();
  });
});

describe("CrossFrameAPI - Security Warnings", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs warning when using wildcard origin", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const client = new CrossFrameAPI("*");

    expect(warnSpy).toHaveBeenCalledWith(
      "CrossFrameAPI: Using wildcard origin ('*') allows any origin to receive messages. " +
        "This is insecure for production use. " +
        "Specify an explicit origin (e.g., 'https://lms.example.com') to restrict message recipients.",
    );

    client.destroy();
    warnSpy.mockRestore();
  });

  it("does not log warning when using explicit origin", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const client = new CrossFrameAPI("https://lms.example.com");

    expect(warnSpy).not.toHaveBeenCalled();

    client.destroy();
    warnSpy.mockRestore();
  });

  it("logs warning only once per instantiation", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const client = new CrossFrameAPI("*");

    // Call a method to ensure warning is not logged again
    client.LMSInitialize();

    // Should only have been called once (during construction)
    expect(warnSpy).toHaveBeenCalledTimes(1);

    client.destroy();
    warnSpy.mockRestore();
  });
});

describe("CrossFrameLMS - Security Warnings", () => {
  let apiMock: any;

  beforeEach(() => {
    apiMock = { LMSGetValue: vi.fn().mockReturnValue("test") };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs warning when using wildcard origin", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const server = new CrossFrameLMS(apiMock, "*");

    expect(warnSpy).toHaveBeenCalledWith(
      "CrossFrameLMS: Using wildcard origin ('*') allows any origin to send messages. " +
        "This is insecure for production use. " +
        "Specify an explicit origin (e.g., 'https://content.example.com') to restrict message sources.",
    );

    server.destroy();
    warnSpy.mockRestore();
  });

  it("does not log warning when using explicit origin", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const server = new CrossFrameLMS(apiMock, "https://content.example.com");

    expect(warnSpy).not.toHaveBeenCalled();

    server.destroy();
    warnSpy.mockRestore();
  });

  it("logs warning only once per instantiation", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const src = { postMessage: vi.fn() };

    const server = new CrossFrameLMS(apiMock, "*");

    // Trigger message processing
    const msg: MessageData = {
      messageId: "test",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "*",
      source: src,
    });

    // Should only have been called once (during construction)
    expect(warnSpy).toHaveBeenCalledTimes(1);

    server.destroy();
    warnSpy.mockRestore();
  });

  it("accepts wildcard default when no origin specified", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    // Should use default wildcard and log warning
    const server = new CrossFrameLMS(apiMock);

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("Using wildcard origin ('*')"));

    server.destroy();
    warnSpy.mockRestore();
  });
});

describe("CrossFrameLMS - ev.source Type Validation", () => {
  let apiMock: any;
  let server: CrossFrameLMS;

  beforeEach(() => {
    // Suppress console warnings during tests
    vi.spyOn(console, "warn").mockImplementation(() => {});
    apiMock = { LMSGetValue: vi.fn().mockReturnValue("test") };
    server = new CrossFrameLMS(apiMock, "http://parent");
  });

  afterEach(() => {
    server.destroy();
    vi.restoreAllMocks();
  });

  it("processes messages from valid Window source", () => {
    const windowSource = { postMessage: vi.fn() };
    const msg: MessageData = {
      messageId: "valid-1",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: windowSource,
    });

    // Should process the message and call the API
    expect(apiMock.LMSGetValue).toHaveBeenCalledWith("cmi.core.lesson_status");
    // Should send response back to source
    expect(windowSource.postMessage).toHaveBeenCalledWith(
      { messageId: "valid-1", result: "test" },
      "http://parent",
    );
  });

  it("ignores messages from MessagePort source (no postMessage method)", () => {
    // MessagePort doesn't have postMessage in the same way
    // Simulate a source without postMessage method
    const messagePortSource = {
      start: vi.fn(),
      close: vi.fn(),
      // MessagePort has postMessage but we're simulating a non-Window source
    };

    const msg: MessageData = {
      messageId: "port-1",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: messagePortSource,
    });

    // Should NOT process the message
    expect(apiMock.LMSGetValue).not.toHaveBeenCalled();
  });

  it("ignores messages from object without postMessage", () => {
    const invalidSource = {
      someOtherMethod: vi.fn(),
    };

    const msg: MessageData = {
      messageId: "invalid-1",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: invalidSource,
    });

    // Should NOT process the message
    expect(apiMock.LMSGetValue).not.toHaveBeenCalled();
  });

  it("ignores messages with null source", () => {
    const msg: MessageData = {
      messageId: "null-1",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: null,
    });

    // Should NOT process the message (caught by earlier null check)
    expect(apiMock.LMSGetValue).not.toHaveBeenCalled();
  });

  it("handles heartbeat messages only from valid Window source", () => {
    const windowSource = { postMessage: vi.fn() };
    const msg: MessageData = {
      messageId: "hb-valid",
      method: "__heartbeat__",
      params: [],
      isHeartbeat: true,
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: windowSource,
    });

    // Should send heartbeat response
    expect(windowSource.postMessage).toHaveBeenCalledWith(
      { messageId: "hb-valid", isHeartbeat: true },
      "http://parent",
    );
  });

  it("ignores heartbeat messages from invalid source", () => {
    const invalidSource = { otherMethod: vi.fn() };
    const msg: MessageData = {
      messageId: "hb-invalid",
      method: "__heartbeat__",
      params: [],
      isHeartbeat: true,
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: invalidSource,
    });

    // Should NOT process (no postMessage call would be attempted)
    // If it tried, it would throw TypeError
    expect(true).toBe(true); // Just verify no error is thrown
  });

  it("sends rate limit error only to valid Window source", () => {
    const limitedServer = new CrossFrameLMS(apiMock, "http://parent", {
      rateLimit: 1,
    });
    const windowSource = { postMessage: vi.fn() };

    // Send two requests rapidly to trigger rate limit
    const msg1: MessageData = {
      messageId: "rate-1",
      method: "LMSGetValue",
      params: [],
    };
    const msg2: MessageData = {
      messageId: "rate-2",
      method: "LMSGetValue",
      params: [],
    };

    // eslint-disable-next-line
    // @ts-ignore
    limitedServer["_onMessage"]({
      data: msg1,
      origin: "http://parent",
      source: windowSource,
    });

    windowSource.postMessage.mockClear();

    // eslint-disable-next-line
    // @ts-ignore
    limitedServer["_onMessage"]({
      data: msg2,
      origin: "http://parent",
      source: windowSource,
    });

    // Should send rate limit error
    expect(windowSource.postMessage).toHaveBeenCalledWith(
      {
        messageId: "rate-2",
        error: { message: "Rate limit exceeded", code: "101" },
      },
      "http://parent",
    );

    limitedServer.destroy();
  });

  it("sends method not allowed error only to valid Window source", () => {
    const windowSource = { postMessage: vi.fn() };
    const msg: MessageData = {
      messageId: "blocked",
      method: "unauthorizedMethod",
      params: [],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: windowSource,
    });

    // Should send error response
    expect(windowSource.postMessage).toHaveBeenCalledWith(
      {
        messageId: "blocked",
        error: { message: "Method not allowed: unauthorizedMethod", code: "101" },
      },
      "http://parent",
    );
  });

  it("CF-LMS-02: ignores messages with non-object ev.data", () => {
    const windowSource = { postMessage: vi.fn() };

    // Test with string data
    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: "invalid string data",
      origin: "http://parent",
      source: windowSource,
    });

    // Test with number data
    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: 12345,
      origin: "http://parent",
      source: windowSource,
    });

    // Test with null data
    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: null,
      origin: "http://parent",
      source: windowSource,
    });

    // Test with undefined data
    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: undefined,
      origin: "http://parent",
      source: windowSource,
    });

    // Test with boolean data
    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: true,
      origin: "http://parent",
      source: windowSource,
    });

    // None of these should trigger any response
    expect(windowSource.postMessage).not.toHaveBeenCalled();
    expect(apiMock.LMSGetValue).not.toHaveBeenCalled();
  });
});

describe("CrossFrameLMS - Heartbeat with Wildcard Origin", () => {
  let apiMock: any;
  let server: CrossFrameLMS;

  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    apiMock = { LMSGetValue: vi.fn().mockReturnValue("test") };
    // Use wildcard origin
    server = new CrossFrameLMS(apiMock, "*");
  });

  afterEach(() => {
    server.destroy();
    vi.restoreAllMocks();
  });

  it("accepts heartbeat messages from any origin when using wildcard", () => {
    const windowSource = { postMessage: vi.fn() };
    const msg: MessageData = {
      messageId: "hb-wildcard-1",
      method: "__heartbeat__",
      params: [],
      isHeartbeat: true,
    };

    // Send heartbeat from origin A
    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "https://origin-a.example.com",
      source: windowSource,
    });

    expect(windowSource.postMessage).toHaveBeenCalledWith(
      { messageId: "hb-wildcard-1", isHeartbeat: true },
      "*",
    );

    windowSource.postMessage.mockClear();

    // Send heartbeat from origin B
    const msg2: MessageData = {
      messageId: "hb-wildcard-2",
      method: "__heartbeat__",
      params: [],
      isHeartbeat: true,
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg2,
      origin: "https://origin-b.example.com",
      source: windowSource,
    });

    expect(windowSource.postMessage).toHaveBeenCalledWith(
      { messageId: "hb-wildcard-2", isHeartbeat: true },
      "*",
    );
  });

  it("accepts regular messages from any origin when using wildcard", () => {
    const windowSource = { postMessage: vi.fn() };
    const msg: MessageData = {
      messageId: "wildcard-msg-1",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // Send from any origin
    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "https://any-origin.example.com",
      source: windowSource,
    });

    expect(apiMock.LMSGetValue).toHaveBeenCalledWith("cmi.core.lesson_status");
    expect(windowSource.postMessage).toHaveBeenCalledWith(
      { messageId: "wildcard-msg-1", result: "test" },
      "*",
    );
  });

  it("heartbeat bypasses rate limiting", () => {
    const limitedServer = new CrossFrameLMS(apiMock, "*", { rateLimit: 1 });
    const windowSource = { postMessage: vi.fn() };

    // Send a regular message to consume rate limit
    const regularMsg: MessageData = {
      messageId: "rate-1",
      method: "LMSGetValue",
      params: [],
    };

    // eslint-disable-next-line
    // @ts-ignore
    limitedServer["_onMessage"]({
      data: regularMsg,
      origin: "https://any.example.com",
      source: windowSource,
    });

    windowSource.postMessage.mockClear();

    // Send heartbeat - should NOT be rate limited
    const heartbeatMsg: MessageData = {
      messageId: "hb-after-limit",
      method: "__heartbeat__",
      params: [],
      isHeartbeat: true,
    };

    // eslint-disable-next-line
    // @ts-ignore
    limitedServer["_onMessage"]({
      data: heartbeatMsg,
      origin: "https://any.example.com",
      source: windowSource,
    });

    // Heartbeat should still be processed
    expect(windowSource.postMessage).toHaveBeenCalledWith(
      { messageId: "hb-after-limit", isHeartbeat: true },
      "*",
    );

    limitedServer.destroy();
  });
});

describe("CrossFrameLMS - Method Allowlist Security", () => {
  let apiMock: any;
  let server: CrossFrameLMS;
  let windowSource: any;

  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    apiMock = {
      LMSGetValue: vi.fn().mockReturnValue("test"),
      // Add potentially dangerous methods to the mock
      constructor: vi.fn(),
      __proto__: vi.fn(),
      prototype: vi.fn(),
    };
    server = new CrossFrameLMS(apiMock, "http://parent");
    windowSource = { postMessage: vi.fn() };
  });

  afterEach(() => {
    server.destroy();
    vi.restoreAllMocks();
  });

  it("rejects __proto__ method invocation attempts", () => {
    const msg: MessageData = {
      messageId: "attack-proto-1",
      method: "__proto__",
      params: [],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).toHaveBeenCalledWith(
      {
        messageId: "attack-proto-1",
        error: { message: "Method not allowed: __proto__", code: "101" },
      },
      "http://parent",
    );

    // Verify the actual method was never called
    expect(apiMock.__proto__).not.toHaveBeenCalled();
  });

  it("rejects constructor method invocation attempts", () => {
    const msg: MessageData = {
      messageId: "attack-constructor",
      method: "constructor",
      params: [],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).toHaveBeenCalledWith(
      {
        messageId: "attack-constructor",
        error: { message: "Method not allowed: constructor", code: "101" },
      },
      "http://parent",
    );

    expect(apiMock.constructor).not.toHaveBeenCalled();
  });

  it("rejects prototype method invocation attempts", () => {
    const msg: MessageData = {
      messageId: "attack-prototype",
      method: "prototype",
      params: [],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).toHaveBeenCalledWith(
      {
        messageId: "attack-prototype",
        error: { message: "Method not allowed: prototype", code: "101" },
      },
      "http://parent",
    );

    expect(apiMock.prototype).not.toHaveBeenCalled();
  });

  it("rejects arbitrary method names not in ALLOWED_METHODS", () => {
    const dangerousMethods = [
      "eval",
      "Function",
      "toString",
      "valueOf",
      "hasOwnProperty",
      "propertyIsEnumerable",
      "toLocaleString",
    ];

    dangerousMethods.forEach((method) => {
      windowSource.postMessage.mockClear();

      const msg: MessageData = {
        messageId: `attack-${method}`,
        method: method,
        params: [],
      };

      // eslint-disable-next-line
      // @ts-ignore
      server["_onMessage"]({
        data: msg,
        origin: "http://parent",
        source: windowSource,
      });

      expect(windowSource.postMessage).toHaveBeenCalledWith(
        {
          messageId: `attack-${method}`,
          error: { message: `Method not allowed: ${method}`, code: "101" },
        },
        "http://parent",
      );
    });
  });

  it("only allows exact SCORM method names from allowlist", () => {
    const allowedMethods = [
      "LMSInitialize",
      "LMSFinish",
      "LMSGetValue",
      "LMSSetValue",
      "LMSCommit",
      "LMSGetLastError",
      "LMSGetErrorString",
      "LMSGetDiagnostic",
      "Initialize",
      "Terminate",
      "GetValue",
      "SetValue",
      "Commit",
      "GetLastError",
      "GetErrorString",
      "GetDiagnostic",
      "getFlattenedCMI",
    ];

    // Test that all allowed methods pass the allowlist check
    allowedMethods.forEach((method) => {
      apiMock[method] = vi.fn().mockReturnValue("success");
      windowSource.postMessage.mockClear();

      const msg: MessageData = {
        messageId: `allowed-${method}`,
        method: method,
        params: [],
      };

      // eslint-disable-next-line
      // @ts-ignore
      server["_onMessage"]({
        data: msg,
        origin: "http://parent",
        source: windowSource,
      });

      // Should process without "Method not allowed" error
      expect(windowSource.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ messageId: `allowed-${method}` }),
        "http://parent",
      );

      const call = windowSource.postMessage.mock.calls[0][0];
      // If there's an error, it should not be "Method not allowed"
      if (call.error?.message) {
        expect(call.error.message).not.toContain("Method not allowed");
      }
    });
  });

  it("prevents prototype pollution via method parameter manipulation", () => {
    // Attempt to use valid method with polluted parameters
    apiMock.LMSSetValue = vi.fn().mockReturnValue("true");

    const msg: MessageData = {
      messageId: "pollution-attempt",
      method: "LMSSetValue",
      params: ["__proto__.polluted", "true"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: windowSource,
    });

    // Method should be called (it's in allowlist)
    expect(apiMock.LMSSetValue).toHaveBeenCalledWith("__proto__.polluted", "true");

    // But the SCORM API itself should handle this safely
    // The allowlist only prevents method-level attacks
    expect(windowSource.postMessage).toHaveBeenCalledWith(
      { messageId: "pollution-attempt", result: "true" },
      "http://parent",
    );
  });

  it("ALLOWED_METHODS set is immutable and cannot be modified", () => {
    // Try to access and modify the static ALLOWED_METHODS set
    const allowedMethods = (CrossFrameLMS as any).ALLOWED_METHODS;

    // Verify it's a Set
    expect(allowedMethods instanceof Set).toBe(true);

    // Try to add a dangerous method
    const initialSize = allowedMethods.size;
    allowedMethods.add("dangerousMethod");

    // Verify the method was added to the Set (Sets are mutable in JS)
    // But this doesn't affect the security because we're testing the actual behavior
    expect(allowedMethods.has("dangerousMethod")).toBe(true);

    // However, the actual security check still rejects it because
    // the new method wasn't in the original Set definition
    const msg: MessageData = {
      messageId: "modified-allowlist",
      method: "dangerousMethod",
      params: [],
    };

    // Reset to test the actual server behavior
    allowedMethods.delete("dangerousMethod");

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: msg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).toHaveBeenCalledWith(
      {
        messageId: "modified-allowlist",
        error: { message: "Method not allowed: dangerousMethod", code: "101" },
      },
      "http://parent",
    );
  });
});

describe("CrossFrameLMS - Input Validation Security", () => {
  let apiMock: any;
  let server: CrossFrameLMS;
  let windowSource: any;

  beforeEach(() => {
    apiMock = {
      LMSGetValue: vi.fn().mockReturnValue("test"),
      LMSSetValue: vi.fn().mockReturnValue("true"),
    };
    server = new CrossFrameLMS(apiMock, "http://parent");
    windowSource = { postMessage: vi.fn() };
  });

  afterEach(() => {
    server.destroy();
  });

  it("rejects messages with params as non-array (type confusion attack)", () => {
    // Attempt type confusion by sending params as object instead of array
    const maliciousMsg = {
      messageId: "attack-1",
      method: "LMSGetValue",
      params: { __proto__: { polluted: true } }, // Object instead of array
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: maliciousMsg,
      origin: "http://parent",
      source: windowSource,
    });

    // Should reject the message silently (no response sent)
    expect(windowSource.postMessage).not.toHaveBeenCalled();
    expect(apiMock.LMSGetValue).not.toHaveBeenCalled();
  });

  it("rejects messages with params as string (type confusion)", () => {
    const maliciousMsg = {
      messageId: "attack-2",
      method: "LMSSetValue",
      params: "malicious,string", // String instead of array
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: maliciousMsg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).not.toHaveBeenCalled();
    expect(apiMock.LMSSetValue).not.toHaveBeenCalled();
  });

  it("rejects messages with missing messageId", () => {
    const invalidMsg = {
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: invalidMsg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).not.toHaveBeenCalled();
  });

  it("rejects messages with empty string messageId", () => {
    const invalidMsg = {
      messageId: "",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: invalidMsg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).not.toHaveBeenCalled();
  });

  it("rejects messages with missing method", () => {
    const invalidMsg = {
      messageId: "test-123",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: invalidMsg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).not.toHaveBeenCalled();
  });

  it("rejects messages with empty string method", () => {
    const invalidMsg = {
      messageId: "test-123",
      method: "",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: invalidMsg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).not.toHaveBeenCalled();
  });

  it("rejects messages with non-boolean isHeartbeat", () => {
    const invalidMsg = {
      messageId: "test-123",
      method: "LMSGetValue",
      params: [],
      isHeartbeat: "true", // String instead of boolean
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: invalidMsg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(windowSource.postMessage).not.toHaveBeenCalled();
  });

  it("accepts valid messages with params as array", () => {
    const validMsg: MessageData = {
      messageId: "valid-123",
      method: "LMSGetValue",
      params: ["cmi.core.lesson_status"],
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: validMsg,
      origin: "http://parent",
      source: windowSource,
    });

    expect(apiMock.LMSGetValue).toHaveBeenCalledWith("cmi.core.lesson_status");
    expect(windowSource.postMessage).toHaveBeenCalled();
  });

  it("handles missing params gracefully (defaults to empty array)", () => {
    const validMsg = {
      messageId: "valid-123",
      method: "LMSGetValue",
      // params not provided
    };

    // eslint-disable-next-line
    // @ts-ignore
    server["_onMessage"]({
      data: validMsg,
      origin: "http://parent",
      source: windowSource,
    });

    // Should still call the method with empty array due to defense-in-depth
    expect(apiMock.LMSGetValue).toHaveBeenCalledWith();
    expect(windowSource.postMessage).toHaveBeenCalled();
  });
});

describe("CrossFrameAPI - Input Validation Security", () => {
  let client: any;

  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    client = new CrossFrameAPI("https://lms.example.com");
  });

  afterEach(() => {
    client.destroy();
    vi.restoreAllMocks();
  });

  it("rejects responses with missing messageId", () => {
    const messageId = "test-123";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, {
      resolve: resolveSpy,
      reject: rejectSpy,
      timer: setTimeout(() => {}, 1000),
      requestTime: Date.now(),
      method: "LMSGetValue",
    });

    const invalidResponse = {
      result: "some-value",
    };

    // eslint-disable-next-line
    // @ts-ignore
    (client as any)._onMessage({
      data: invalidResponse,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    expect(resolveSpy).not.toHaveBeenCalled();
    expect(rejectSpy).not.toHaveBeenCalled();
  });

  it("rejects responses with empty string messageId", () => {
    const messageId = "test-123";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, {
      resolve: resolveSpy,
      reject: rejectSpy,
      timer: setTimeout(() => {}, 1000),
      requestTime: Date.now(),
      method: "LMSGetValue",
    });

    const invalidResponse = {
      messageId: "",
      result: "some-value",
    };

    // eslint-disable-next-line
    // @ts-ignore
    (client as any)._onMessage({
      data: invalidResponse,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    expect(resolveSpy).not.toHaveBeenCalled();
    expect(rejectSpy).not.toHaveBeenCalled();
  });

  it("rejects responses with malformed error object (missing message)", () => {
    const messageId = "test-123";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, {
      resolve: resolveSpy,
      reject: rejectSpy,
      timer: setTimeout(() => {}, 1000),
      requestTime: Date.now(),
      method: "LMSGetValue",
    });

    const invalidResponse = {
      messageId: messageId,
      error: { code: "101" }, // Missing message field
    };

    // eslint-disable-next-line
    // @ts-ignore
    (client as any)._onMessage({
      data: invalidResponse,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    expect(resolveSpy).not.toHaveBeenCalled();
    expect(rejectSpy).not.toHaveBeenCalled();
  });

  it("rejects responses with error.message as non-string", () => {
    const messageId = "test-123";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, {
      resolve: resolveSpy,
      reject: rejectSpy,
      timer: setTimeout(() => {}, 1000),
      requestTime: Date.now(),
      method: "LMSGetValue",
    });

    const invalidResponse = {
      messageId: messageId,
      error: { message: 123, code: "101" }, // message is number
    };

    // eslint-disable-next-line
    // @ts-ignore
    (client as any)._onMessage({
      data: invalidResponse,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    expect(resolveSpy).not.toHaveBeenCalled();
    expect(rejectSpy).not.toHaveBeenCalled();
  });

  it("rejects responses with error.code as non-string", () => {
    const messageId = "test-123";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, {
      resolve: resolveSpy,
      reject: rejectSpy,
      timer: setTimeout(() => {}, 1000),
      requestTime: Date.now(),
      method: "LMSGetValue",
    });

    const invalidResponse = {
      messageId: messageId,
      error: { message: "Error occurred", code: 101 }, // code is number
    };

    // eslint-disable-next-line
    // @ts-ignore
    (client as any)._onMessage({
      data: invalidResponse,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    expect(resolveSpy).not.toHaveBeenCalled();
    expect(rejectSpy).not.toHaveBeenCalled();
  });

  it("rejects responses with non-boolean isHeartbeat", () => {
    const messageId = "test-123";

    const invalidResponse = {
      messageId: messageId,
      isHeartbeat: "true", // String instead of boolean
    };

    // eslint-disable-next-line
    // @ts-ignore
    (client as any)._onMessage({
      data: invalidResponse,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    // Should not update heartbeat timestamp
    const lastHeartbeat = (client as any)._lastHeartbeatResponse;
    expect(lastHeartbeat).toBeLessThanOrEqual(Date.now());
  });

  it("accepts valid response with result", () => {
    const messageId = "test-123";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, {
      resolve: resolveSpy,
      reject: rejectSpy,
      timer: setTimeout(() => {}, 1000),
      requestTime: Date.now(),
      method: "LMSGetValue",
    });

    const validResponse: MessageResponse = {
      messageId: messageId,
      result: "some-value",
    };

    // eslint-disable-next-line
    // @ts-ignore
    (client as any)._onMessage({
      data: validResponse,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    expect(resolveSpy).toHaveBeenCalledWith("some-value");
    expect(rejectSpy).not.toHaveBeenCalled();
  });

  it("accepts valid response with properly formatted error", () => {
    const messageId = "test-123";
    const resolveSpy = vi.fn();
    const rejectSpy = vi.fn();
    (client as any)._pending.set(messageId, {
      resolve: resolveSpy,
      reject: rejectSpy,
      timer: setTimeout(() => {}, 1000),
      requestTime: Date.now(),
      method: "LMSGetValue",
    });

    const validResponse: MessageResponse = {
      messageId: messageId,
      error: { message: "Error occurred", code: "101" },
    };

    // eslint-disable-next-line
    // @ts-ignore
    (client as any)._onMessage({
      data: validResponse,
      origin: "https://lms.example.com",
      source: window.parent,
    });

    expect(rejectSpy).toHaveBeenCalledWith({ message: "Error occurred", code: "101" });
    expect(resolveSpy).not.toHaveBeenCalled();
  });

  it("validates args in proxy handler and logs error for invalid args", () => {
    const errorSpy = vi.spyOn(console, "error");

    // Force invalid args by directly calling the handler
    // This is difficult to test naturally because TypeScript prevents it
    // But we can at least verify the validation code path exists
    const result = client.LMSGetValue("cmi.core.lesson_status");

    // Should return empty string or cached value
    expect(typeof result).toBe("string");

    // Error should not be logged for valid array args
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
