# Automatic rest can be switched off; the switch is synced, and switching it off ends a running Rest

Ticking a set done always started a Rest. A user who times rests another way, or not at all, got a bar, a beep and a held screen on every set. Definições now opens "Descanso entre séries" with a switch, Descanso automático, on by default.

With the switch off, ticking a set starts no Rest: no bar, no beep and no wake lock. Only starting is gated. Un-ticking the set that started a running Rest still cancels it, through the same `restAfter` call. The Role lengths and Som stay in the settings and come back as they were when the switch goes on, but the panel hides them while it is off.

The switch is part of the Settings Store, so it syncs across devices and is in Backups. The Store goes to version 2 with the key `automaticRest`, required in version 2 ([ADR-0006](0006-a-new-stored-key-bumps-the-version.md)). A version 1 document reads as on and is rewritten at version 2 as the app opens, with the old text kept aside ([ADR-0014](0014-a-store-default-is-never-written.md)). A Backup merge keeps the current settings, switch included, and a replace takes the file's.

Switching it off ends a running Rest at once, like Saltar, and clears its device value `workout-tracking:rest`. This holds wherever the change comes from: the app derives the running Rest from the switch, so a settings change that arrives from another device ends it too.

The section has a confirm-first "Repor" that restores the switch on, the default lengths and Som on. A "Repor tudo" at the bottom of the panel resets every section and shows only when two or more sections differ from their defaults. The Settings module owns both resets.

## Considered options

- A per-device switch, kept like the running Rest ([ADR-0051](0051-a-rest-takes-its-length-from-the-role-at-the-tick.md)). The user would set it on each phone, and a Backup would not carry it.
- Let the running Rest finish when the switch goes off. A bar, and later a beep, would appear after the user asked for none.

## Consequences

An older build open on another device sets aside a version 2 settings document it cannot read and uses the default lengths until it reloads. There is no service worker, so a reload gets the new build.
