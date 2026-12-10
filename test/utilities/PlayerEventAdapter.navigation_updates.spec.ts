import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import { PlayerEventAdapter } from "../../src/utilities/PlayerEventAdapter";

describe("PlayerEventAdapter navigation validity updates", () => {
  it("emits previous navigation and available targets when continue is blocked", () => {
    const onNavigationStateChange = vi.fn();
    const api = new Scorm2004API({ logLevel: LogLevelEnum.NONE });
    const adapter = new PlayerEventAdapter(api, { onNavigationStateChange });

    try {
      adapter.handleNavigationValidityUpdate({
        previous: true,
        continue: false,
        choice: { review: "true", locked: "false" },
        jump: { summary: "true", locked: "false" },
        hideLmsUi: [],
        auxiliaryResources: [],
      });

      expect(onNavigationStateChange).toHaveBeenCalledExactlyOnceWith({
        canPrevious: true,
        canNext: false,
        canExit: true,
        choices: ["review"],
        validRequests: ["previous", "choice {target=review}", "jump {target=summary}"],
      });
    } finally {
      adapter.destroy();
    }
  });
});
