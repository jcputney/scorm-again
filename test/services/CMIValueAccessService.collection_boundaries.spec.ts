import { describe, expect, it, vi } from "vitest";
import Scorm12API from "../../src/Scorm12API";
import Scorm2004API from "../../src/Scorm2004API";
import { CMIArray } from "../../src/cmi/common/array";
import { LogLevelEnum } from "../../src/constants/enums";
import { CMIValueAccessService } from "../../src/services/CMIValueAccessService";

describe("CMIValueAccessService collection boundaries", () => {
  it("returns an empty SCORM 1.2 interaction subcollection without creating the parent", () => {
    const api = new Scorm12API({ logLevel: LogLevelEnum.NONE });
    expect(api.LMSInitialize("")).toBe("true");

    expect(api.LMSGetValue("cmi.interactions.0.objectives._count")).toBe("0");
    expect(api.LMSGetLastError()).toBe("0");
    expect(api.LMSGetValue("cmi.interactions.0.correct_responses._count")).toBe("0");
    expect(api.LMSGetLastError()).toBe("0");
    expect(api.LMSGetValue("cmi.interactions._count")).toBe("0");
  });

  it("rejects unsupported numeric writes inside the SCORM 2004 shared-data collection", () => {
    const api = new Scorm2004API({ logLevel: LogLevelEnum.NONE });
    expect(api.Initialize("")).toBe("true");

    expect(api.SetValue("adl.data.0.not_a_field", "value")).toBe("false");
    expect(api.GetLastError()).toBe("401");
    expect(api.GetValue("adl.data._count")).toBe("0");
  });

  it("keeps a seeded choice target readable after a runtime write is rejected", () => {
    const api = new Scorm2004API({ logLevel: LogLevelEnum.NONE });
    const path = "adl.nav.request_valid.choice.{target=module.1}";
    expect(api.setCMIValue(path, "true")).toBe("true");
    expect(api.Initialize("")).toBe("true");

    expect(api.SetValue(path, "false")).toBe("false");
    expect(api.GetLastError()).toBe("404");
    expect(api.GetValue(path)).toBe("true");
  });

  it("returns failure for empty SCORM 1.2 paths without changing model data", () => {
    const api = new Scorm12API({ logLevel: LogLevelEnum.NONE });
    expect(api.LMSInitialize("")).toBe("true");
    expect(api.LMSSetValue("cmi.core.lesson_location", "bookmark")).toBe("true");

    expect(api.LMSSetValue("", "other")).toBe("false");
    expect(api.LMSGetValue("")).toBe("");
    expect(api.LMSGetValue("cmi.core.lesson_location")).toBe("bookmark");
  });

  it("reports an undefined element when the host declines to create a collection record", () => {
    const objectives = new CMIArray({ CMIElement: "cmi.objectives", children: "id" });
    const getChildElement = vi.fn(() => null);
    const throwSCORMError = vi.fn();
    const access = new CMIValueAccessService({
      errorCodes: { UNDEFINED_DATA_MODEL: 401 },
      getLastErrorCode: () => "0",
      setLastErrorCode: () => {},
      throwSCORMError,
      isInitialized: () => true,
      validateCorrectResponse: () => {},
      checkForDuplicateId: () => false,
      getChildElement,
      apiLog: () => {},
      checkObjectHasProperty: (object, attribute) => Object.hasOwn(object, attribute),
      getDataModel: () => ({ cmi: { objectives } }),
    });
    const element = "cmi.objectives.0.id";

    expect(access.setCMIValue("SetValue", true, element, "assessment")).toBe("false");
    expect(getChildElement).toHaveBeenCalledWith(element, "assessment", false);
    expect(throwSCORMError).toHaveBeenCalledWith(element, 401, expect.stringContaining(element));
    expect(objectives._count).toBe(0);
  });
});
