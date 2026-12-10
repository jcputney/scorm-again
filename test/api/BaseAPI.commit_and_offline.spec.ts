import { afterEach, describe, expect, it, vi } from "vitest";
import BaseAPI from "../../src/BaseAPI";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import { scorm2004_errors } from "../../src/constants/error_codes";
import { IHttpService } from "../../src/interfaces/services";
import { OfflineStorageService } from "../../src/services/OfflineStorageService";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("BaseAPI host and commit lifecycle", () => {
  it("rejects direct construction by JavaScript callers", () => {
    expect(() => Reflect.construct(BaseAPI, [scorm2004_errors])).toThrow(
      "Cannot construct BaseAPI instances directly",
    );
  });

  it("clears a commit waiter's deadline when the transport reports completion", async () => {
    vi.useFakeTimers();
    let complete: (() => void) | undefined;
    const retryListener = vi.fn();
    const service: IHttpService = {
      reportsRequestCompletion: true,
      processHttpRequest: (_url, _data, _immediate, _log, emit, _metadata, onComplete) => {
        complete = onComplete;
        emit("TransportRetry", undefined, 1);
        return { result: "true" };
      },
      updateSettings: vi.fn(),
    };
    const api = new Scorm2004API({ lmsCommitUrl: "/commit", logLevel: LogLevelEnum.NONE }, service);
    api.on("TransportRetry", retryListener);

    expect(api.Initialize("")).toBe("true");
    expect(api.Commit("")).toBe("true");
    expect(retryListener).toHaveBeenCalledExactlyOnceWith(undefined, 1);
    expect(api.pendingCommitCount).toBe(1);

    const settled = api.whenCommitsSettled({ timeoutMs: 500 });
    expect(vi.getTimerCount()).toBe(1);
    expect(complete).toBeDefined();
    complete?.();

    await expect(settled).resolves.toBeUndefined();
    expect(api.pendingCommitCount).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("logs failed commits and termination while allowing the SCO to retry", () => {
    vi.spyOn(console, "debug").mockImplementation(() => {});
    const onLogMessage = vi.fn();
    const service: IHttpService = {
      processHttpRequest: vi
        .fn<IHttpService["processHttpRequest"]>()
        .mockReturnValueOnce({
          result: false,
          errorCode: 391,
          errorDetails: "Retry commit",
        })
        .mockReturnValueOnce({
          result: false,
          errorCode: 111,
          errorMessage: "Storage unavailable",
          errorDetails: "Retry termination",
        })
        .mockReturnValueOnce({ result: true }),
      updateSettings: vi.fn(),
    };
    const api = new Scorm2004API(
      { lmsCommitUrl: "/commit", logLevel: LogLevelEnum.DEBUG, onLogMessage },
      service,
    );

    expect(api.Initialize("")).toBe("true");
    expect(api.Commit("")).toBe("false");
    expect(api.GetLastError()).toBe("391");
    expect(onLogMessage).toHaveBeenCalledWith(
      LogLevelEnum.DEBUG,
      expect.stringContaining("Retry commit"),
    );
    expect(api.Terminate("")).toBe("false");
    expect(api.GetLastError()).toBe("111");
    expect(onLogMessage).toHaveBeenCalledWith(
      LogLevelEnum.ERROR,
      expect.stringContaining("Storage unavailable"),
    );
    expect(onLogMessage).toHaveBeenCalledWith(
      LogLevelEnum.DEBUG,
      expect.stringContaining("Retry termination"),
    );
    expect(api.SetValue("cmi.location", "retry-page")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(api.isTerminated()).toBe(true);
  });

  it("reports a failed offline sync check for the course supplied at reset", async () => {
    const onLogMessage = vi.fn();
    const updateSettings = vi.spyOn(OfflineStorageService.prototype, "updateSettings");
    vi.spyOn(OfflineStorageService.prototype, "getPendingOfflineData").mockReturnValue([]);
    vi.spyOn(OfflineStorageService.prototype, "isDeviceOnline").mockReturnValue(true);
    const hasPending = vi.spyOn(OfflineStorageService.prototype, "hasPendingOfflineData");
    const sync = vi.spyOn(OfflineStorageService.prototype, "syncOfflineData");
    const api = new Scorm2004API({
      enableOfflineSupport: true,
      syncOnTerminate: true,
      courseId: "original-course",
      logLevel: LogLevelEnum.ERROR,
      onLogMessage,
    });
    api.reset({ courseId: "next-course" }, { preserveListeners: true });
    api.reset(undefined, { preserveListeners: true });
    hasPending
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error("Storage unavailable"));

    expect(api.Initialize("")).toBe("true");
    expect(api.Commit("")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    await Promise.resolve();
    await Promise.resolve();

    expect(updateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ courseId: "next-course" }),
    );
    expect(hasPending.mock.calls).toEqual([["next-course"], ["next-course"], ["next-course"]]);
    expect(sync).not.toHaveBeenCalled();
    expect(onLogMessage).toHaveBeenCalledWith(
      LogLevelEnum.ERROR,
      expect.stringContaining("Error syncing offline data: Error: Storage unavailable"),
    );
  });
});
