import type { Activity } from "../activity";

/**
 * SN UP.1 steps 1–3. Only new, tracked attempts proceed to duration checks.
 * Table 3.5.1a reserves zero for no access, including before the first attempt.
 * The manifest condition attemptLimitExceeded is evaluated separately.
 */
export function checkAttemptLimit(
  activity: Activity,
): "continuing" | "untracked" | "blocked" | "check-time" {
  if (activity.isActive || activity.isSuspended) return "continuing";
  if (!activity.sequencingControls.tracked) return "untracked";
  return activity.attemptLimit !== null && activity.attemptCount >= activity.attemptLimit
    ? "blocked"
    : "check-time";
}
