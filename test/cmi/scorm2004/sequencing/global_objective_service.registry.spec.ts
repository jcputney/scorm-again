import { Activity, ActivityObjective } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { GlobalObjectiveService } from "../../../../src/cmi/scorm2004/sequencing/services/global_objective_service";

describe("GlobalObjectiveService registry", () => {
  it("registers explicit maps once, merges updates, and clears the registry", () => {
    const root = new Activity("course");
    const child = new Activity("sco");
    root.addChild(child);
    root.addObjective(new ActivityObjective("unmapped"));
    child.addObjective(
      new ActivityObjective("reader", {
        mapInfo: [
          { targetObjectiveID: "shared", readSatisfiedStatus: true, writeSatisfiedStatus: false },
        ],
      }),
    );
    child.addObjective(
      new ActivityObjective("writer", {
        mapInfo: [{ targetObjectiveID: "shared", writeSatisfiedStatus: true }],
      }),
    );
    const onEvent = vi.fn();
    const service = new GlobalObjectiveService(onEvent);

    service.initialize(root);
    expect(service.getObjectiveIds()).toEqual(["shared"]);
    expect(service.getObjectiveCount()).toBe(1);
    expect(service.hasObjective("unmapped")).toBe(false);

    service.updateObjective("shared", { satisfiedStatus: true, satisfiedStatusKnown: true });
    expect(service.getObjective("shared")).toMatchObject({
      satisfiedStatus: true,
      satisfiedStatusKnown: true,
      readSatisfiedStatus: true,
      writeSatisfiedStatus: false,
    });

    service.clear();
    expect(service.getObjectiveCount()).toBe(0);
    expect(service.getObjective("shared")).toBeUndefined();
    expect(onEvent).toHaveBeenLastCalledWith("onGlobalObjectiveMapCleared", {
      timestamp: expect.any(String),
    });
  });
});
