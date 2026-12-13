# Play Spec Format

The hand-off format between the play agents. `notebook-reader` and `play-researcher` write
specs; `play-encoder` turns approved specs into importable AquaTactics JSON.

A spec is a Markdown file in `private/specs/`, named `<slug>.md`. It describes the play in
pool terms, not in coordinates. Coordinates are the encoder's job.

## Template

```markdown
---
slug: 6v5-4-2-skip-to-post          # kebab-case, unique
title: 6v5 4-2 Skip Pass to Weak-Side Post
status: needs-review                # needs-review | approved | encoded | rejected
source_type: notebook               # notebook | web
source: "Coach X notebook, p. 14"   # or URL(s) for web
numbering_in_source: european       # european (1 = right wing) | american (1 = left wing) | unknown
level: U16 / club senior            # development (U12-U14) | youth (U15-U18) | club senior | high performance
use: match                          # match | training | both
category: 6v5 Man-Up                # 6v6 Offense | 6v5 Man-Up | 5v6 Man-Down | Press & Zone | Counter-Attack | Drills
situation: 6v5 Power Play           # free text
view: half                          # half | full
tags: [6v5, 4-2, skip-pass, post]
---

## Summary
Two or three sentences: what the play is trying to create and why it works.

## Personnel
Attack (White) and defence (Blue) shape at the start, by position in the SOURCE numbering,
plus who is left-handed and who is excluded (6v5 / 5v6). Note any player not used.

## Phases
### 1. <Phase name>
- Positions: who is where (use pool landmarks: 2m, 5m, 6m, post, wing, flat, point, mid-pool).
- Movements: who swims / drives / screens where.
- Ball: who has it at the start of the phase; passes (from -> to); shot (who, where).
- Defence: how Blue reacts, if shown.
- Cue: the coaching point for this phase, in one or two sentences.

### 2. ...

## Coaching notes
Teaching points, common errors, variations, counters (anything in the source worth keeping).

## Open questions
Numbered list of anything uncertain: illegible text, ambiguous arrows, missing defenders,
unclear numbering. Empty list = nothing uncertain. A spec with open questions stays
`needs-review` until the coach answers them.
```

## Conventions

- Current WA rules apply: attackers may be inside 2m anywhere outside the Goal Area
  (2m either side of each post; inside it only when behind the line of the ball).
  Instructions in older sources to clear out of 2m are outdated; keep the player deep.

- Attack is always White, defence Blue. Attack goes towards the top goal (y = 0).
- If the source shows the defending team's play (e.g. a man-down set), it is still Blue's
  movements that matter, but White is set up as the attacking team on the top goal so that the
  play renders correctly; the category (e.g. `5v6 Man-Down`) tells the coach whose play it is.
- Keep the source's numbering in the spec and state it in `numbering_in_source`. Never silently
  convert; the encoder converts once, explicitly.
- Each phase should be one clear tactical beat (usually 1–2 passes or one set of movements).
  Three to six phases is typical.
