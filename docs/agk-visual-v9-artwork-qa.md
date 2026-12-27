# AGK Visual V9 — technical artwork review

Status: HOLD, despite passing CI on ec1194d11ba62faf87b15e542d37e95f0b0c59cd. Automated tests validate code and assets, not the correctness of rendered fluid paths.

## Required corrections before release

- Flow control / check valve: render a visible clearance between the poppet and seat in the forward-flow state; show actual contact and no through-flow in reverse. Do not imply forward flow through a closed seat.
- One-way restrictor: show opposite directions in the two states (e.g. port 1 to port 2 through open bypass; port 2 to port 1 through fixed orifice only). Remove contradictory arrowheads. Show bypass closed in restricted state.
- Shuttle valve: show the moving element displaced toward the inactive inlet, sealing it; show an unblocked path from the active inlet to the service port in each state. Do not use both sources simultaneously.
- Pressure relief: verify visible poppet lift and continuous passage from inlet to tank in the open state, versus closed seat in the low-pressure state. Set pressure is the opening threshold, not a guarantee of full rated relief flow.
- Priority valve: verify a continuous path to primary loads in both states, and that the secondary path closes at low pressure. Check that spool lands visibly differ between positions. Generic functional representation only; do not imply this is the A321 internal design.
- Circuit symbols: verify independently against the teaching reference; omit any unverified symbol rather than invent one.

## Acceptance

1. Retain approved teal/navy/gold, clear English labels, cutaway style and shared asset strategy.
2. Review corrected full-resolution images against Oxford Airframes and Systems, Chapter 2, pp. 65–69, figures 2.18, 2.20–2.24. FCOM A320/A321 DSC-29-10-20 confirms priority-valve function, not internal construction.
3. Recompute checksums, verify mapping of seven questions and all offline assets; run all CI workflows after replacement. Do not mark ready or merge until visual defects are resolved.
4. AGK-041 ACOV ordering remains unresolved; leave original key and caveat unchanged.

## V9.6 hybrid review candidate

Replaced the two draft images with v2 candidates. Representative 3D exterior crops are separated from explicitly authored functional state diagrams; internal geometry and unverified circuit symbols are not represented as certified hardware. Direction and blocked branches are shown separately in all ten states. The images are not yet approved photorealistic cutaways. Retain Draft until the user accepts this hybrid style and technical review is complete. All seven question IDs and prior six image entries are unchanged. The v1 assets remain in Git history, not the new offline asset list.
