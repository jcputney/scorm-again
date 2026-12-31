import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DefaultSettings } from "../../src/constants/default_settings";
import { LogLevelEnum } from "../../src/constants/enums";
import type { IHttpService } from "../../src/interfaces/services";
import { OfflineStorageService } from "../../src/services/OfflineStorageService";
import type { InternalSettings } from "../../src/types/api_types";

describe("OfflineStorageService replay failures", () => {
  const courseId = "course";
  const learnerId = "learner";
  const payload = { "cmi.location": "page 2" };
  const commitUrl = "https://example.test/commit";
  const log = vi.fn();
  const emit = vi.fn();
  let service: OfflineStorageService | undefined;

  function createService(
    settings: Partial<InternalSettings> = {},
    processHttpRequest?: IHttpService["processHttpRequest"],
  ) {
    service = new OfflineStorageService(
      { ...DefaultSettings, courseId, lmsCommitUrl: commitUrl, ...settings },
      { GENERAL: 101 },
      log,
      processHttpRequest ? { processHttpRequest, updateSettings: () => {} } : undefined,
      () => learnerId,
      emit,
    );
    return service;
  }

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    log.mockReset();
    emit.mockReset();
  });

  afterEach(() => {
    service?.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("replays parameter-format commits as URL-encoded bodies when a request hook returns nothing", async () => {
    const params = ["cmi.location=page%202", "cmi.success_status=passed"];
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ result: true }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const storage = createService({ requestHandler: () => undefined, maxSyncAttempts: undefined });
    expect(storage.storeOffline(courseId, params).result).toBe("true");

    await expect(storage.syncOfflineData()).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledWith(
      commitUrl,
      expect.objectContaining({
        method: "POST",
        body: params.join("&"),
        headers: expect.objectContaining({ "Content-Type": "application/x-www-form-urlencoded" }),
      }),
    );
    expect(emit.mock.calls).toEqual([["OfflineDataSyncing"], ["OfflineDataSynced"]]);
    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual([]);
    await expect(storage.getOfflineData(courseId)).resolves.toBeNull();
  });

  it("retains a failed request from an injected service and clears it after that service recovers", async () => {
    const request = vi
      .fn<IHttpService["processHttpRequest"]>()
      .mockImplementationOnce(() => {
        throw new Error("transport unavailable");
      })
      .mockReturnValueOnce({ result: "true", errorCode: 0 });
    const storage = createService({}, request);
    expect(storage.storeOffline(courseId, payload).result).toBe("true");

    await expect(storage.syncOfflineData()).resolves.toBe(false);
    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual([payload]);
    await expect(storage.syncOfflineData()).resolves.toBe(true);
    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual([]);
    expect(request).toHaveBeenCalledTimes(2);
    expect(emit.mock.calls).toEqual([
      ["OfflineDataSyncing"],
      ["OfflineDataSyncFailed"],
      ["OfflineDataSyncing"],
      ["OfflineDataSynced"],
    ]);
  });

  it("keeps a commit stored while a sync is still waiting for the LMS", async () => {
    let answerFirstRequest: (response: Response) => void = () => {};
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(new Promise<Response>((resolve) => (answerFirstRequest = resolve)))
      .mockResolvedValue(Response.json({ result: true }));
    vi.stubGlobal("fetch", fetchMock);
    const laterPayload = { "cmi.location": "page 3" };
    const storage = createService();
    expect(storage.storeOffline(courseId, payload).result).toBe("true");

    const sync = storage.syncOfflineData();
    // The connection drops again before the LMS answers, and the learner moves on.
    expect(storage.storeOffline(courseId, laterPayload).result).toBe("true");
    answerFirstRequest(Response.json({ result: true }));
    await sync;

    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual([laterPayload]);
    await expect(storage.getOfflineData(courseId)).resolves.toEqual(laterPayload);
    await expect(storage.syncOfflineData()).resolves.toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).toEqual(laterPayload);
    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual([]);
  });

  it.each([
    [new DOMException("storage denied", "SecurityError"), /storage denied/],
    [new DOMException("storage full", "QuotaExceededError"), /storage quota exceeded/],
    ["storage adapter unavailable", /storage adapter unavailable/],
  ])(
    "reports failure when cleaning up a replayed snapshot throws %s",
    async (error, diagnostic) => {
      const storage = createService({}, () => ({ result: "true", errorCode: 0 }));
      expect(storage.storeOffline(courseId, payload).result).toBe("true");
      vi.spyOn(Storage.prototype, "removeItem").mockImplementationOnce(() => {
        throw error;
      });

      await expect(storage.syncOfflineData()).resolves.toBe(false);

      expect(emit.mock.calls).toEqual([["OfflineDataSyncing"], ["OfflineDataSyncFailed"]]);
      expect(log).toHaveBeenCalledWith(
        "OfflineStorageService",
        expect.stringMatching(diagnostic),
        LogLevelEnum.ERROR,
      );
    },
  );

  it("reports a storage adapter's non-Error failure when queuing a commit", () => {
    const storage = createService();
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw "storage adapter unavailable";
    });

    expect(storage.storeOffline(courseId, payload)).toEqual({ result: "false", errorCode: 101 });
    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual([]);
    expect(log).toHaveBeenCalledWith(
      "OfflineStorageService",
      expect.stringContaining("storage adapter unavailable"),
      LogLevelEnum.ERROR,
    );
  });

  it("emits a failed replay when queue storage is temporarily unavailable, then retries", async () => {
    const request = vi.fn(() => ({ result: "true", errorCode: 0 }));
    const storage = createService({}, request);
    expect(storage.storeOffline(courseId, payload).result).toBe("true");
    vi.spyOn(Storage.prototype, "getItem").mockImplementationOnce(() => {
      throw new DOMException("storage temporarily blocked", "SecurityError");
    });

    await expect(storage.syncOfflineData()).resolves.toBe(false);
    expect(request).not.toHaveBeenCalled();
    expect(emit.mock.calls).toEqual([["OfflineDataSyncing"], ["OfflineDataSyncFailed"]]);
    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual([payload]);

    await expect(storage.syncOfflineData()).resolves.toBe(true);
    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual([]);
  });

  it.each([
    { status: 200, result: "true", errorCode: 0, accepted: true },
    { status: 503, result: "false", errorCode: 101, accepted: false },
  ])("fills in the error code for an HTTP $status replay result", async (scenario) => {
    const body = { result: scenario.result };
    const response = Response.json(body, { status: scenario.status });
    vi.spyOn(response, "json").mockResolvedValue(body);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    const storage = createService({ responseHandler: (reply) => reply.json() });
    expect(storage.storeOffline(courseId, payload).result).toBe("true");

    await expect(storage.syncOfflineData()).resolves.toBe(scenario.accepted);

    expect(body).toEqual({ result: scenario.result, errorCode: scenario.errorCode });
    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual(
      scenario.accepted ? [] : [payload],
    );
  });

  it("logs a rejected reconnect sync when the host's completion callback throws", async () => {
    const request = vi.fn(() => ({ result: "true", errorCode: 0 }));
    const storage = createService({}, request);
    expect(storage.storeOffline(courseId, payload).result).toBe("true");
    emit.mockImplementation((event: string) => {
      if (event === "OfflineDataSynced") throw new Error("host callback failed");
    });
    const failure = new Promise<string>((resolve) => {
      log.mockImplementation((_source: string, message: string, level: LogLevelEnum) => {
        if (level === LogLevelEnum.ERROR) resolve(message);
      });
    });

    window.dispatchEvent(
      new CustomEvent("scorm-again:network-status", { detail: { online: false } }),
    );
    window.dispatchEvent(
      new CustomEvent("scorm-again:network-status", { detail: { online: true } }),
    );

    await expect(failure).resolves.toContain("Error during sync: Error: host callback failed");
    expect(request).toHaveBeenCalledTimes(1);
    expect(storage.getPendingOfflineData(courseId, learnerId)).toEqual([]);
  });
});
