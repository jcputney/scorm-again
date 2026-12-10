import { ADL } from "../../src/cmi/scorm2004/adl";
import { LogLevelEnum } from "../../src/constants/enums";
import { GlobalObjectiveManager } from "../../src/objectives/global_objective_manager";
import { SequencingStatePersistence } from "../../src/persistence/sequencing_state_persistence";
import {
  createMockGlobalObjectiveContext,
  createMockPersistenceContext,
  createMockSettings,
} from "../helpers/mock-factories";

describe("SequencingStatePersistence compatibility", () => {
  let objectives: GlobalObjectiveManager;
  let context: ReturnType<typeof createMockPersistenceContext>;
  let persistence: SequencingStatePersistence;

  beforeEach(() => {
    objectives = new GlobalObjectiveManager(createMockGlobalObjectiveContext());
    context = createMockPersistenceContext({ adl: new ADL() });
    persistence = new SequencingStatePersistence(context, objectives);
  });

  it("keeps the array description while giving sequencing-map satisfaction precedence", () => {
    expect(
      persistence.deserializeSequencingState(
        JSON.stringify({
          version: "1.0",
          globalObjectives: [
            { id: "shared", description: "Course mastery", success_status: "failed" },
            { id: "array-only", description: "Practice" },
          ],
          globalObjectiveMap: {
            shared: { id: "shared", satisfiedStatusKnown: true, satisfiedStatus: true },
          },
        }),
      ),
    ).toBe(true);

    expect(objectives.globalObjectives).toEqual([
      expect.objectContaining({
        id: "shared",
        description: "Course mastery",
        success_status: "passed",
      }),
      expect.objectContaining({ id: "array-only", description: "Practice" }),
    ]);
  });

  it("reports a failed adapter load and permits a subsequent valid load with the same key", async () => {
    const data = "{invalid";
    const loadState = vi
      .fn()
      .mockRejectedValueOnce("adapter offline")
      .mockResolvedValueOnce(data)
      .mockResolvedValueOnce(JSON.stringify({ version: "1.0" }));
    context.getSettings = () => createMockSettings({ loadState, debugPersistence: true });

    await expect(persistence.loadSequencingState()).resolves.toBe(false);
    expect(context.apiLog).toHaveBeenCalledWith(
      "loadSequencingState",
      "Error loading sequencing state: adapter offline",
      LogLevelEnum.ERROR,
    );
    await expect(persistence.loadSequencingState()).resolves.toBe(false);
    expect(context.apiLog).toHaveBeenCalledWith(
      "loadSequencingState",
      `State load failed: size=${data.length}`,
      LogLevelEnum.WARN,
    );
    await expect(persistence.loadSequencingState()).resolves.toBe(true);
    expect(loadState).toHaveBeenCalledTimes(3);
  });

  it("can save and load plain JSON when base64 support is absent", async () => {
    const saveState = vi.fn<(data: string) => Promise<boolean>>().mockResolvedValue(true);
    const loadState = vi.fn(async () => saveState.mock.calls[0][0]);
    context.getSettings = () => createMockSettings({ saveState, loadState });
    vi.stubGlobal("btoa", undefined);
    vi.stubGlobal("atob", undefined);
    try {
      await expect(persistence.saveSequencingState()).resolves.toBe(true);
      expect(JSON.parse(saveState.mock.calls[0][0])).toMatchObject({ version: "1.0" });
      await expect(persistence.loadSequencingState()).resolves.toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
