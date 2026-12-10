import { ADL, ADLDataObject, ADLNavRequestValid } from "../../../src";

describe("ADL shared data lifecycle", () => {
  const maps = [{ targetID: "notes", readSharedData: true, writeSharedData: true }];

  it("preserves a mapped store on SCO reset and removes the mapping when wiped", () => {
    const adl = new ADL();
    adl.configureSharedDataMaps(maps);
    adl.initialize();
    const store = adl.data.childArray[0] as ADLDataObject;
    store.store = "learner notes";
    expect(adl.isConfiguredSharedDataElement("adl.data.0.store")).toBe(true);
    expect(adl.isConfiguredSharedDataElement("adl.data.1.store")).toBe(false);
    expect(adl.isConfiguredSharedDataElement("adl.data.0.id")).toBe(false);

    adl.reset();
    expect(adl.isConfiguredSharedDataElement("adl.data.0.store")).toBe(true);
    adl.initialize();
    expect(store.store).toBe("learner notes");

    adl.data.reset(true);
    expect(adl.data._count).toBe(0);
    expect(adl.isConfiguredSharedDataElement("adl.data.0.store")).toBe(false);
  });

  it("keeps the current stores when a snapshot is absent", () => {
    const adl = new ADL();
    adl.configureSharedDataMaps(maps);
    adl.restoreSharedDataSnapshot({ notes: "saved notes" });

    adl.restoreSharedDataSnapshot(null);
    adl.restoreSharedDataSnapshot(undefined);
    expect(adl.captureSharedDataSnapshot()).toEqual({ notes: "saved notes" });
  });
});

describe("ADL navigation validity maps", () => {
  it("copies only own choice and jump targets from a host-provided map", () => {
    const validity = new ADLNavRequestValid();
    class TargetMap {
      [key: string]: string;
      ["{target=included}"] = "true";
    }
    TargetMap.prototype["{target=inherited}"] = "false";
    const targets = new TargetMap();

    validity.choice = targets;
    validity.jump = targets;

    expect(validity.choice._isTargetValid("included")).toBe("true");
    expect(validity.jump._isTargetValid("included")).toBe("true");
    expect(validity.choice._isTargetValid("inherited")).toBe("unknown");
    expect(validity.jump._isTargetValid("inherited")).toBe("unknown");
  });
});
