import { beforeEach, describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  PersistenceContext,
  SequencingStatePersistence,
} from "../../src/persistence/sequencing_state_persistence";
import { GlobalObjectiveManager } from "../../src/objectives/global_objective_manager";
import { CMIObjectivesObject } from "../../src/cmi/scorm2004/objectives";
import { ADL, ADLNavRequestValid } from "../../src/cmi/scorm2004/adl";
import { LogLevelEnum } from "../../src/constants/enums";
import {
  createMockGlobalObjectiveContext,
  createMockOverallProcess,
  createMockPersistenceContext,
  createMockSequencing,
  createMockSequencingService,
  createMockSettings,
} from "../helpers/mock-factories";

describe("SequencingStatePersistence", () => {
  let persistence: SequencingStatePersistence;
  let mockContext: PersistenceContext;
  let mockGOM: GlobalObjectiveManager;

  beforeEach(() => {
    mockContext = createMockPersistenceContext({ adl: new ADL() });
    mockGOM = new GlobalObjectiveManager(createMockGlobalObjectiveContext());
    persistence = new SequencingStatePersistence(mockContext, mockGOM);
  });

  describe("constructor", () => {
    it("should create persistence with context and GOM", () => {
      expect(persistence).toBeDefined();
    });
  });

  describe("saveSequencingState", () => {
    it("should return false when no persistence config", async () => {
      const result = await persistence.saveSequencingState();

      expect(result).toBe(false);
      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "saveSequencingState",
        "No persistence configuration provided",
        LogLevelEnum.WARN,
      );
    });

    it("should save state successfully", async () => {
      const saveFn = vi.fn().mockResolvedValue(true);
      const settings = createMockSettings({
        saveState: saveFn,
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.saveSequencingState();

      expect(result).toBe(true);
      expect(saveFn).toHaveBeenCalled();
    });

    it("should include metadata in save", async () => {
      const saveFn = vi.fn().mockResolvedValue(true);
      const settings = createMockSettings({
        saveState: saveFn,
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      await persistence.saveSequencingState({ attemptNumber: 5 });

      expect(saveFn).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          learnerId: "test-learner",
          courseId: "test-course",
          attemptNumber: 5,
        }),
      );
    });

    it("should compress data when enabled", async () => {
      const saveFn = vi.fn().mockResolvedValue(true);
      const settings = createMockSettings({
        compress: true,
        saveState: saveFn,
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      await persistence.saveSequencingState();

      const savedData = saveFn.mock.calls[0][0];
      // Compressed data should be base64 encoded - validate with proper regex
      expect(savedData).toMatch(/^[A-Za-z0-9+/=]+$/); // Valid base64 format
    });

    it("should not compress when disabled", async () => {
      const saveFn = vi.fn().mockResolvedValue(true);
      const settings = createMockSettings({
        compress: false,
        saveState: saveFn,
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      await persistence.saveSequencingState();

      const savedData = saveFn.mock.calls[0][0];
      expect(savedData).toContain("{"); // Plain JSON
    });

    it("should fail when exceeding size limit", async () => {
      const saveFn = vi.fn().mockResolvedValue(true);
      const settings = createMockSettings({
        compress: false,
        maxStateSize: 10, // Very small limit
        saveState: saveFn,
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.saveSequencingState();

      expect(result).toBe(false);
      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "saveSequencingState",
        expect.stringContaining("exceeds limit"),
        LogLevelEnum.ERROR,
      );
    });

    it("should log when debugPersistence is enabled", async () => {
      const saveFn = vi.fn().mockResolvedValue(true);
      const settings = createMockSettings({
        debugPersistence: true,
        saveState: saveFn,
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      await persistence.saveSequencingState();

      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "saveSequencingState",
        expect.stringContaining("succeeded"),
        LogLevelEnum.INFO,
      );
    });

    it("should handle save failure", async () => {
      const saveFn = vi.fn().mockResolvedValue(false);
      const settings = createMockSettings({
        debugPersistence: true,
        saveState: saveFn,
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.saveSequencingState();

      expect(result).toBe(false);
      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "saveSequencingState",
        expect.stringContaining("failed"),
        LogLevelEnum.WARN,
      );
    });

    it("should handle save exception", async () => {
      const saveFn = vi.fn().mockRejectedValue(new Error("Save error"));
      const settings = createMockSettings({
        saveState: saveFn,
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.saveSequencingState();

      expect(result).toBe(false);
      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "saveSequencingState",
        expect.stringContaining("Save error"),
        LogLevelEnum.ERROR,
      );
    });

    it("should handle non-Error exception", async () => {
      const saveFn = vi.fn().mockRejectedValue("string error");
      const settings = createMockSettings({
        saveState: saveFn,
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.saveSequencingState();

      expect(result).toBe(false);
    });
  });

  describe("loadSequencingState", () => {
    it("should return false when no persistence config", async () => {
      const result = await persistence.loadSequencingState();

      expect(result).toBe(false);
      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "loadSequencingState",
        "No persistence configuration provided",
        LogLevelEnum.WARN,
      );
    });

    it("should return false when no state data", async () => {
      const loadFn = vi.fn().mockResolvedValue(null);
      const settings = createMockSettings({
        debugPersistence: true,
        saveState: vi.fn(),
        loadState: loadFn,
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.loadSequencingState();

      expect(result).toBe(false);
      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "loadSequencingState",
        "No sequencing state found to load",
        LogLevelEnum.INFO,
      );
    });

    it("should load and decompress state", async () => {
      const stateData = JSON.stringify({ version: "1.0" });
      const compressedData = btoa(encodeURIComponent(stateData));
      const loadFn = vi.fn().mockResolvedValue(compressedData);
      const settings = createMockSettings({
        compress: true,
        saveState: vi.fn(),
        loadState: loadFn,
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.loadSequencingState();

      expect(result).toBe(true);
    });

    it("should load uncompressed state", async () => {
      const stateData = JSON.stringify({ version: "1.0" });
      const loadFn = vi.fn().mockResolvedValue(stateData);
      const settings = createMockSettings({
        compress: false,
        saveState: vi.fn(),
        loadState: loadFn,
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.loadSequencingState();

      expect(result).toBe(true);
    });

    it("should log when debugPersistence is enabled", async () => {
      const stateData = JSON.stringify({ version: "1.0" });
      const loadFn = vi.fn().mockResolvedValue(stateData);
      const settings = createMockSettings({
        compress: false,
        debugPersistence: true,
        saveState: vi.fn(),
        loadState: loadFn,
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      await persistence.loadSequencingState();

      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "loadSequencingState",
        expect.stringContaining("succeeded"),
        LogLevelEnum.INFO,
      );
    });

    it("should handle load exception", async () => {
      const loadFn = vi.fn().mockRejectedValue(new Error("Load error"));
      const settings = createMockSettings({
        saveState: vi.fn(),
        loadState: loadFn,
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.loadSequencingState();

      expect(result).toBe(false);
      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "loadSequencingState",
        expect.stringContaining("Load error"),
        LogLevelEnum.ERROR,
      );
    });

    it("should handle non-Error exception", async () => {
      const loadFn = vi.fn().mockRejectedValue("string error");
      const settings = createMockSettings({
        saveState: vi.fn(),
        loadState: loadFn,
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const result = await persistence.loadSequencingState();

      expect(result).toBe(false);
    });

    it("should use provided metadata", async () => {
      const loadFn = vi.fn().mockResolvedValue(JSON.stringify({ version: "1.0" }));
      const settings = createMockSettings({
        compress: false,
        saveState: vi.fn(),
        loadState: loadFn,
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      await persistence.loadSequencingState({ attemptNumber: 3 });

      expect(loadFn).toHaveBeenCalledWith(
        expect.objectContaining({
          attemptNumber: 3,
        }),
      );
    });

    it("should share equivalent concurrent loads without suppressing later loads", async () => {
      let resolveLoad: ((value: string) => void) | undefined;
      const loadFn = vi.fn().mockImplementation(
        () =>
          new Promise<string>((resolve) => {
            resolveLoad = resolve;
          }),
      );
      const settings = createMockSettings({
        compress: false,
        saveState: vi.fn(),
        loadState: loadFn,
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      const first = persistence.loadSequencingState();
      const second = persistence.loadSequencingState({
        learnerId: "test-learner",
        courseId: "test-course",
        attemptNumber: 1,
        version: "1.0",
      });

      // @spec SCORM 2004 4th Ed. SN 4.2 Tracking Model Persistence -
      // concurrent requests for one snapshot deserialize it exactly once.
      expect(loadFn).toHaveBeenCalledTimes(1);
      resolveLoad?.(JSON.stringify({ version: "1.0" }));
      await expect(Promise.all([first, second])).resolves.toEqual([true, true]);

      loadFn.mockResolvedValueOnce(JSON.stringify({ version: "1.0" }));
      await expect(persistence.loadSequencingState()).resolves.toBe(true);
      expect(loadFn).toHaveBeenCalledTimes(2);
    });
  });

  describe("public API sequencing loads", () => {
    const createApi = () => {
      const saveState = vi.fn<(data: string) => Promise<boolean>>().mockResolvedValue(true);
      const loadState = vi.fn<() => Promise<string | null>>();
      const onLogMessage = vi.fn();
      const api = new Scorm2004API({
        logLevel: LogLevelEnum.WARN,
        onLogMessage,
        sequencing: {
          activityTree: {
            id: "course",
            sequencingControls: { flow: true },
            children: [{ id: "sco1" }, { id: "sco2" }],
          },
        },
        sequencingStatePersistence: {
          persistence: { saveState, loadState },
          autoLoadOnInitialize: false,
          compress: false,
        },
      });
      return { api, saveState, loadState, onLogMessage };
    };

    it("reports a failed sequencing restore and still restores navigation validity", async () => {
      const { api, loadState, onLogMessage } = createApi();
      loadState.mockResolvedValue(
        JSON.stringify({
          version: "1.0",
          sequencing: { version: "2.0" },
          adlNavState: { request_valid: { choice: { "{target=sco2}": "true" } } },
        }),
      );

      await expect(api.loadSequencingState()).resolves.toBe(false);
      expect(onLogMessage).toHaveBeenCalledWith(
        LogLevelEnum.WARN,
        expect.stringMatching(
          /^deserializeSequencingState\s*:\s*Failed to restore sequencing state/,
        ),
      );
      expect(api.adl.nav.request_valid.choice.getStaticValue("sco2")).toBe("true");
    });

    it("warns about a failed sequencing restore and succeeds with a suspension snapshot", async () => {
      const { api: original } = createApi();
      expect(original.processNavigationRequest("start")).toBe(true);
      const snapshot = JSON.parse(original.serializeSequencingState());
      snapshot.sequencing.version = "2.0";

      const { api, loadState, onLogMessage } = createApi();
      loadState.mockResolvedValue(JSON.stringify(snapshot));

      await expect(api.loadSequencingState()).resolves.toBe(true);
      expect(JSON.parse(api.serializeSequencingState()).currentActivityId).toBe("sco1");
      expect(onLogMessage).toHaveBeenCalledWith(
        LogLevelEnum.WARN,
        expect.stringMatching(
          /^deserializeSequencingState\s*:\s*Failed to restore sequencing state/,
        ),
      );
    });

    it.each<[string, (snapshot: any) => void]>([
      ["an empty suspension snapshot", (s) => (s.suspensionState = {})],
      [
        "a suspension snapshot without an activity tree",
        (s) => delete s.suspensionState.activityTree,
      ],
      ["an empty activity tree", (s) => (s.suspensionState.activityTree = {})],
      [
        "a tree that holds only the root id",
        (s) => (s.suspensionState.activityTree = { id: "course" }),
      ],
      [
        "a child without tracking fields",
        (s) => (s.suspensionState.activityTree.children[0] = { id: "sco1" }),
      ],
      [
        "another course's activity tree",
        (s) => (s.suspensionState.activityTree.id = "other-course"),
      ],
      [
        "a tree without the current tree's children",
        (s) => (s.suspensionState.activityTree.children = []),
      ],
      [
        "a child that is not in the current tree",
        (s) => (s.suspensionState.activityTree.children[0].id = "other-sco"),
      ],
    ])("reports a failed sequencing restore with %s", async (_label, corrupt) => {
      const { api: original } = createApi();
      expect(original.processNavigationRequest("start")).toBe(true);
      const snapshot = JSON.parse(original.serializeSequencingState());
      snapshot.sequencing.version = "2.0";
      corrupt(snapshot);

      const { api, loadState } = createApi();
      loadState.mockResolvedValue(JSON.stringify(snapshot));

      await expect(api.loadSequencingState()).resolves.toBe(false);
    });

    it("falls back to a suspension snapshot whose children are in another order", async () => {
      const { api: original } = createApi();
      expect(original.processNavigationRequest("start")).toBe(true);
      const snapshot = JSON.parse(original.serializeSequencingState());
      snapshot.sequencing.version = "2.0";
      snapshot.suspensionState.activityTree.children.reverse();

      const { api, loadState } = createApi();
      loadState.mockResolvedValue(JSON.stringify(snapshot));

      await expect(api.loadSequencingState()).resolves.toBe(true);
    });

    it("successfully loads a normally saved sequencing snapshot", async () => {
      const { api: original, saveState } = createApi();
      expect(original.processNavigationRequest("start")).toBe(true);
      await expect(original.saveSequencingState()).resolves.toBe(true);

      const { api, loadState } = createApi();
      loadState.mockResolvedValue(saveState.mock.calls[0][0]);

      await expect(api.loadSequencingState()).resolves.toBe(true);
      expect(JSON.parse(api.serializeSequencingState()).currentActivityId).toBe("sco1");
    });
  });

  describe("serializeSequencingState", () => {
    it("round trips target-keyed choice and jump maps", () => {
      const validity = mockContext.adl.nav.request_valid;
      const values = {
        "{target=act1}": "true",
        "{target=act2}": "false",
        "{target=act3}": "unknown",
      };
      validity.choice = values;
      validity.jump = values;
      const serialized = persistence.serializeSequencingState();
      validity.choice = {};
      validity.jump = {};
      expect(persistence.deserializeSequencingState(serialized)).toBe(true);
      expect(validity.choice.getAll()).toEqual(values);
      expect(validity.jump.getAll()).toEqual(values);
      for (const request of ["choice", "jump"] as const) {
        expect(validity[request].getStaticValue("act1")).toBe("true");
        expect(validity[request].getStaticValue("act2")).toBe("false");
        expect(validity[request].getStaticValue("act3")).toBe("unknown");
      }
    });

    it("should serialize basic state", () => {
      const result = persistence.serializeSequencingState();
      const parsed = JSON.parse(result);

      expect(parsed.version).toBe("1.0");
      expect(parsed.timestamp).toBeDefined();
      expect(parsed.globalObjectives).toEqual([]);
      expect(parsed.adlNavState).toEqual({
        request: "_none_",
        request_valid: new ADLNavRequestValid().toJSON(),
      });
    });

    it("should include global objectives", () => {
      const objective = new CMIObjectivesObject();
      objective.id = "obj1";
      mockGOM.globalObjectives = [objective];

      const result = persistence.serializeSequencingState();
      const parsed = JSON.parse(result);

      expect(parsed.globalObjectives).toHaveLength(1);
    });

    it("should include sequencing state from service", () => {
      const mockOverallProcess = createMockOverallProcess({
        sequencingState: { currentActivityId: "act1" },
        contentDelivered: true,
      });
      const mockService = createMockSequencingService(mockOverallProcess);
      mockContext.sequencingService = mockService;
      mockContext.sequencing = createMockSequencing({ id: "current-activity" });

      const result = persistence.serializeSequencingState();
      const parsed = JSON.parse(result);

      expect(parsed.sequencing).toEqual({ currentActivityId: "act1" });
      expect(parsed.contentDelivered).toBe(true);
      expect(parsed.currentActivityId).toBe("current-activity");
    });

    it("should capture global objective map from process", () => {
      const globalObjectiveMap = new Map();
      globalObjectiveMap.set("global1", { id: "global1" });
      const mockOverallProcess = createMockOverallProcess({
        globalObjectiveMap,
      });
      (
        mockOverallProcess.getGlobalObjectiveMapSnapshot as ReturnType<typeof vi.fn>
      ).mockReturnValue({
        global1: { id: "global1", satisfiedStatus: true },
      });
      const mockService = createMockSequencingService(mockOverallProcess);
      mockContext.sequencingService = mockService;

      const result = persistence.serializeSequencingState();
      const parsed = JSON.parse(result);

      expect(parsed.globalObjectiveMap).toBeDefined();
    });

    it("should fallback to GOM snapshot when no process", () => {
      const objective = new CMIObjectivesObject();
      objective.id = "fallback";
      mockGOM.globalObjectives = [objective];

      const result = persistence.serializeSequencingState();
      const parsed = JSON.parse(result);

      expect(parsed.globalObjectiveMap).toBeDefined();
    });
  });

  describe("deserializeSequencingState", () => {
    it("should deserialize basic state", () => {
      const stateData = JSON.stringify({ version: "1.0" });

      const result = persistence.deserializeSequencingState(stateData);

      expect(result).toBe(true);
    });

    it("should warn on version mismatch", () => {
      const stateData = JSON.stringify({ version: "2.0" });
      const settings = createMockSettings({
        stateVersion: "1.0",
        saveState: vi.fn(),
        loadState: vi.fn(),
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      persistence.deserializeSequencingState(stateData);

      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "deserializeSequencingState",
        expect.stringContaining("version mismatch"),
        LogLevelEnum.WARN,
      );
    });

    it("should restore sequencing state to service", () => {
      const mockOverallProcess = createMockOverallProcess();
      const restoreSuspensionState = vi.fn();
      Object.assign(mockOverallProcess, { restoreSuspensionState });
      const mockService = createMockSequencingService(mockOverallProcess);
      mockContext.sequencingService = mockService;

      const stateData = JSON.stringify({
        version: "1.0",
        sequencing: { currentActivityId: "act1" },
        contentDelivered: true,
      });

      persistence.deserializeSequencingState(stateData);

      expect(mockOverallProcess.restoreSequencingState).toHaveBeenCalledWith({
        currentActivityId: "act1",
      });
      expect(restoreSuspensionState).not.toHaveBeenCalled();
      expect(mockOverallProcess.setContentDelivered).toHaveBeenCalledWith(true);
    });

    it("should not call setContentDelivered if false", () => {
      const mockOverallProcess = createMockOverallProcess();
      const mockService = createMockSequencingService(mockOverallProcess);
      mockContext.sequencingService = mockService;

      const stateData = JSON.stringify({
        version: "1.0",
        sequencing: {},
        contentDelivered: false,
      });

      persistence.deserializeSequencingState(stateData);

      expect(mockOverallProcess.setContentDelivered).not.toHaveBeenCalled();
    });

    it("should restore global objectives from array", () => {
      const stateData = JSON.stringify({
        version: "1.0",
        globalObjectives: [{ id: "obj1", success_status: "passed" }],
      });

      persistence.deserializeSequencingState(stateData);

      expect(mockGOM.globalObjectives).toHaveLength(1);
      expect(mockGOM.globalObjectives[0].id).toBe("obj1");
    });

    it("should skip objectives without id from array", () => {
      const stateData = JSON.stringify({
        version: "1.0",
        globalObjectives: [{ success_status: "passed" }], // No id
      });

      persistence.deserializeSequencingState(stateData);

      expect(mockGOM.globalObjectives).toHaveLength(0);
    });

    it("should restore global objectives from map", () => {
      const stateData = JSON.stringify({
        version: "1.0",
        globalObjectiveMap: {
          obj1: { id: "obj1", satisfiedStatusKnown: true, satisfiedStatus: true },
        },
      });

      persistence.deserializeSequencingState(stateData);

      expect(mockGOM.globalObjectives).toHaveLength(1);
    });

    it("should skip objectives without id from map", () => {
      const stateData = JSON.stringify({
        version: "1.0",
        globalObjectiveMap: {
          obj1: { satisfiedStatusKnown: true },
        },
      });

      persistence.deserializeSequencingState(stateData);

      // Should create objective with key as id
      expect(mockGOM.globalObjectives).toHaveLength(1);
      expect(mockGOM.globalObjectives[0].id).toBe("obj1");
    });

    it("should not duplicate objectives from array and map", () => {
      const stateData = JSON.stringify({
        version: "1.0",
        globalObjectives: [{ id: "shared" }],
        globalObjectiveMap: {
          shared: { id: "shared", satisfiedStatusKnown: true },
        },
      });

      persistence.deserializeSequencingState(stateData);

      expect(mockGOM.globalObjectives).toHaveLength(1);
    });

    it.each([false, true])("should restore ADL nav state when initialized=%s", (initialized) => {
      const requestValid = mockContext.adl.nav.request_valid;
      const choice = requestValid.choice;
      const jump = requestValid.jump;
      if (initialized) mockContext.adl.initialize();
      const validity = {
        continue: "true",
        previous: "false",
        choice: { "{target=sco1}": "true", "{target=sco2}": "false" },
        jump: { "{target=sco1}": "false", "{target=sco2}": "unknown" },
        exit: "true",
        exitAll: "false",
        abandon: "unknown",
        abandonAll: "true",
        suspendAll: "false",
      };
      const stateData = JSON.stringify({
        version: "1.0",
        adlNavState: {
          request: "continue",
          request_valid: validity,
        },
      });

      expect(persistence.deserializeSequencingState(stateData)).toBe(true);

      expect(mockContext.adl.nav.request).toBe("continue");
      expect(mockContext.adl.nav.request_valid).toBe(requestValid);
      expect(requestValid.toJSON()).toEqual(validity);
      expect(requestValid.choice).toBe(choice);
      expect(requestValid.jump).toBe(jump);
      expect(choice.getAll()).toEqual(validity.choice);
      expect(jump.getAll()).toEqual(validity.jump);
      expect(requestValid.initialized).toBe(initialized);
      if (initialized) {
        expect(() => {
          requestValid.continue = "false";
        }).toThrow();
      }
    });

    it("should use defaults for missing ADL nav values", () => {
      const requestValid = mockContext.adl.nav.request_valid;
      requestValid.continue = "true";
      requestValid.choice = { "{target=sco1}": "true" };
      requestValid.jump = { "{target=sco1}": "true" };
      const stateData = JSON.stringify({
        version: "1.0",
        adlNavState: {},
      });

      expect(persistence.deserializeSequencingState(stateData)).toBe(true);

      expect(mockContext.adl.nav.request).toBe("_none_");
      expect(mockContext.adl.nav.request_valid).toBe(requestValid);
      expect(requestValid.toJSON()).toEqual(new ADLNavRequestValid().toJSON());
      expect(() => mockContext.adl.reset()).not.toThrow();
    });

    it("should handle parse error", () => {
      const result = persistence.deserializeSequencingState("invalid json");

      expect(result).toBe(false);
      expect(mockContext.apiLog).toHaveBeenCalledWith(
        "deserializeSequencingState",
        expect.stringContaining("Error"),
        LogLevelEnum.ERROR,
      );
    });

    it("should copy globalObjectiveMap to sequencing state when missing", () => {
      const mockOverallProcess = createMockOverallProcess();
      const mockService = createMockSequencingService(mockOverallProcess);
      mockContext.sequencingService = mockService;

      const stateData = JSON.stringify({
        version: "1.0",
        globalObjectiveMap: { obj1: { id: "obj1" } },
        sequencing: { currentActivityId: "act1" },
      });

      persistence.deserializeSequencingState(stateData);

      // Should have copied globalObjectiveMap to sequencing state
      expect(mockOverallProcess.restoreSequencingState).toHaveBeenCalledWith(
        expect.objectContaining({
          globalObjectiveMap: { obj1: { id: "obj1" } },
        }),
      );
    });
  });

  describe("compressStateData", () => {
    it("should compress data using base64", () => {
      const data = '{"test": "value"}';

      const result = persistence.compressStateData(data);

      expect(result).toBe(btoa(encodeURIComponent(data)));
    });
  });

  describe("decompressStateData", () => {
    it("should decompress base64 data", () => {
      const original = '{"test": "value"}';
      const compressed = btoa(encodeURIComponent(original));

      const result = persistence.decompressStateData(compressed);

      expect(result).toBe(original);
    });

    it("should return original data if decompression fails", () => {
      const invalidBase64 = "not-valid-base64!!!";

      const result = persistence.decompressStateData(invalidBase64);

      expect(result).toBe(invalidBase64);
    });
  });

  describe("integration scenarios", () => {
    it("should round-trip the complete suspension state through save and load", async () => {
      let savedData: string | null = null;
      const suspensionState = {
        activityTree: { id: "root", isActive: false, children: [] },
        currentActivityId: "leaf",
        suspendedActivityId: "root",
        globalObjectives: { objective: { id: "objective", satisfiedStatus: true } },
        timestamp: "2026-01-01T00:00:00.000Z",
      };
      const mockOverallProcess = createMockOverallProcess({
        sequencingState: { currentActivity: "leaf" },
      });
      const getSuspensionState = vi.fn().mockReturnValue(suspensionState);
      const restoreSuspensionState = vi.fn();
      Object.assign(mockOverallProcess, { getSuspensionState, restoreSuspensionState });
      mockContext.sequencingService = createMockSequencingService(mockOverallProcess);

      const saveFn = vi.fn().mockImplementation((data) => {
        savedData = data;
        return Promise.resolve(true);
      });
      const loadFn = vi.fn().mockImplementation(() => Promise.resolve(savedData));
      mockContext.getSettings = vi.fn().mockReturnValue(
        createMockSettings({
          compress: false,
          saveState: saveFn,
          loadState: loadFn,
        }),
      );

      await expect(persistence.saveSequencingState()).resolves.toBe(true);
      expect(JSON.parse(savedData as string).suspensionState).toEqual(suspensionState);

      await expect(persistence.loadSequencingState()).resolves.toBe(true);
      expect(getSuspensionState).toHaveBeenCalledTimes(1);
      expect(restoreSuspensionState).toHaveBeenCalledWith(suspensionState);
    });

    it("should round-trip state through save and load", async () => {
      let savedData: string | null = null;

      const saveFn = vi.fn().mockImplementation((data) => {
        savedData = data;
        return Promise.resolve(true);
      });
      const loadFn = vi.fn().mockImplementation(() => Promise.resolve(savedData));

      const settings = createMockSettings({
        compress: false,
        saveState: saveFn,
        loadState: loadFn,
      });
      mockContext.getSettings = vi.fn().mockReturnValue(settings);

      // Add some global objectives
      const objective = new CMIObjectivesObject();
      objective.id = "round-trip-obj";
      objective.success_status = "passed";
      mockGOM.globalObjectives = [objective];

      // Save state
      const saveResult = await persistence.saveSequencingState();
      expect(saveResult).toBe(true);

      // Clear objectives
      mockGOM.globalObjectives = [];

      // Load state
      const loadResult = await persistence.loadSequencingState();
      expect(loadResult).toBe(true);

      // Verify objectives restored
      expect(mockGOM.globalObjectives).toHaveLength(1);
      expect(mockGOM.globalObjectives[0].id).toBe("round-trip-obj");
    });

    it("should handle complete state with all components", () => {
      const mockOverallProcess = createMockOverallProcess({
        sequencingState: {
          currentActivityId: "act1",
          suspendedActivityId: "act2",
        },
        contentDelivered: true,
      });
      const mockService = createMockSequencingService(mockOverallProcess);
      mockContext.sequencingService = mockService;
      mockContext.sequencing = createMockSequencing({ id: "current-act" });
      mockContext.adl.nav.request = "continue";
      mockContext.adl.nav.request_valid.continue = "true";
      mockContext.adl.nav.request_valid.previous = "false";

      const objective = new CMIObjectivesObject();
      objective.id = "global-obj";
      mockGOM.globalObjectives = [objective];

      // Serialize
      const serialized = persistence.serializeSequencingState();
      const parsed = JSON.parse(serialized);

      expect(parsed.sequencing).toEqual({
        currentActivityId: "act1",
        suspendedActivityId: "act2",
      });
      expect(parsed.contentDelivered).toBe(true);
      expect(parsed.currentActivityId).toBe("current-act");
      expect(parsed.globalObjectives).toHaveLength(1);
      expect(parsed.adlNavState.request).toBe("continue");
    });
  });
});
