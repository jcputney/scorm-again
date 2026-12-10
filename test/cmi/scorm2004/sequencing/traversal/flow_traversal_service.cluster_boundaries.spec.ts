import { Activity } from "../../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { RuleEvaluationEngine } from "../../../../../src/cmi/scorm2004/sequencing/rules/rule_evaluation_engine";
import { FlowSubprocessMode } from "../../../../../src/cmi/scorm2004/sequencing/rules/sequencing_request_types";
import { FlowTraversalService } from "../../../../../src/cmi/scorm2004/sequencing/traversal/flow_traversal_service";

describe("FlowTraversalService cluster boundaries", () => {
  it("refuses to start bounded forward traversal from a sibling of the boundary", () => {
    const root = new Activity("course");
    const cluster = new Activity("chapter");
    const first = new Activity("first");
    const second = new Activity("second");
    const outside = new Activity("outside");
    root.addChild(cluster);
    root.addChild(outside);
    cluster.addChild(first);
    cluster.addChild(second);
    const service = new FlowTraversalService(new ActivityTree(root), new RuleEvaluationEngine());

    const direction = FlowSubprocessMode.FORWARD;
    expect(service.flowTreeTraversalSubprocess(first, direction, true, cluster)).toEqual({
      activity: second,
      endSequencingSession: false,
    });
    expect(service.flowTreeTraversalSubprocess(outside, direction, true, cluster)).toEqual({
      activity: null,
      endSequencingSession: false,
    });
  });

  it("does not select a SCO when traversal may consider the cluster but may not enter it", () => {
    const root = new Activity("course");
    const sco = new Activity("sco");
    root.addChild(sco);
    root.sequencingControls.flow = true;
    const service = new FlowTraversalService(new ActivityTree(root), new RuleEvaluationEngine());

    const direction = FlowSubprocessMode.FORWARD;
    expect(service.flowActivityTraversalSubprocess(root, true, false, direction)).toBeNull();
    expect(service.flowActivityTraversalSubprocess(root, true, true, direction)).toBe(sco);
  });
});
