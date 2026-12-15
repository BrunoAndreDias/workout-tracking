# The load drops after two sessions below the range

A session falls below the rep range when its own done sets, read against the RIR Target it aimed at ([ADR-0002](0002-suggested-target-follows-the-rir-table.md)) and with no shift to the next target, call for fewer reps than the bottom of the plan's range. After one such session the Suggested Target keeps the load at the bottom of the range, and the reason says it comes down one step ([ADR-0003](0003-load-step.md)) if the next session falls below too. It comes down only when the session before, the earlier one with done sets of the Exercise, also fell below the range at the same load. Before, one session below the range brought the load down at once.

We chose this because one bad session is noise: sleep, stress or a hard day before. ACSM adds load only after two sessions past the target, and Helms and Nuckols read a plateau over weeks, not one workout. Two sessions, and not more, keep a real stall from dragging on.

## Consequences

- A drop caused only by a change of target, such as going into a light block at the bottom of the range, comes at once, as before: the user did not fall below the range, the target moved.
- The hold forgives one bad session only when the next RIR Target's lower end is no higher than the one it aimed at. When the next target lowers the reps, into a light block or to a Role aiming further from failure, a session below the range on its own comes down at once too, so a worse session never gets a heavier load than a better one under the same change of target.
- Such a session does not count as the first of two below the range, since its own sets were in the range.
- The session before counts only at the same load, so after a drop one session below the new load keeps it.
- The range read is the plan's now, for both sessions.
