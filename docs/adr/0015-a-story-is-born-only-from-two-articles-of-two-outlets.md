# A Story is born only from two Articles of two Outlets

Decided 2026-10-11; Outlet minimum added 2026-10-21. Enforced in
`pipeline/src/grouping.ts` (`meetsBirthMinimum`).

When a Story could be born from one Article, two things went wrong. Its
title was one Outlet's own headline, permanently, which gave that Outlet
undue credit. And under degradation, single-Article Stories corrupted the
archive: one Gemini 429 on 2026-10-08 wrote 456 permanent singletons.
An event only one Outlet covers is exactly the case where the Edition
should not speak in that Outlet's voice. Coverage by a second Outlet is
what makes an event Edition-worthy, and what makes a neutral, synthesized
title possible.

## Decision

- **A Story is born only with at least two Articles from at least two
  distinct Outlets.** An Opinion piece counts toward the birth
  (ADR-0011). The rule is enforced in code, not by the prompt. The
  Grouping model never sees Outlet ids.
- **An Article that finds no Story stays Unassigned.** That covers an
  Article that matches nothing, is refused or failed by its Membership
  check, or targets an unknown or Frozen Story. It is written to no
  Story file, so the next build presents it again as fresh, for as long
  as it stays in the collection window.
- **A proposed Story below the minimum is dropped** before it can publish.
  Its Articles stay Unassigned. A proposed singleton that the birth
  guard absorbs into a live Story (ADR-0030) still joins it, because
  that grows an existing Story rather than birthing one.
- **Tripwire.** After the drop pass, the build fails if any Story created
  this build is below the minimum. The drop pass makes this unreachable;
  the check exists so a refactor can't bring singleton births back
  silently.
- The grouping prompt says the same: leave an unmatched Article without
  an assignment, never give it its own Story.
- **The founding instant is the earliest member's** (ADR-0027). A scoop
  anchors the window even when the second Outlet lands hours later.

## Considered Options

- **Single-Article Stories, retitled later**: the slug is fixed at birth
  (ADR-0005), so the Outlet's headline would live on in the URL, and
  every quota failure minted permanent singletons.
- **Two Articles from any Outlets**: a near no-op change (2 of 339
  Stories were single-Outlet), but those were one Outlet's voice again.

## Consequences

- **The Edition only covers events at least two Outlets report.** A
  single-Outlet exclusive enters only when a second Outlet picks it up
  within the collection window. This is a permanent product property.
- Every Story is born with a title synthesized from at least two
  headlines (ADR-0023).
- Unassigned Articles cost grouping tokens on every build until grouped
  or expired. That's bounded and small next to the Grouping call.
