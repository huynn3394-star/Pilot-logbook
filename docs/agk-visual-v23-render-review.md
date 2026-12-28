# AGK V23 — rendered image review and artwork priorities

Evidence: V22 commit c74eea4275aa7147979166c6fd4a335f7a19305c; workflow 52153554246, browser(shared) job 161269853708, artifact 17993932038. All 3 workflows passed. Browser QA.json: 114 image checks (19 × 2 engines × 3 widths), zero errors; 12 representative zoom checks. Reviewed contact sheets of all 19 desktop screenshots. Automated fit and decode checks do not establish technical or aesthetic approval.

Visible defect: AGK-019 composite plies overlapped both caption lines; titanium fitting nearly touched its caption. Reduced both illustration groups while preserving labels and panel layout. Cache revision bumped; rerender and inspect before acceptance.

## Artwork classification (all 19)
Keep six previously approved assets unchanged: wing, fuselage, accumulator, reservoir, pump, actuator. Existing approval refers to illustrations, not certified actual aircraft parts or new question mappings.

Priority for improved realistic component recognition / cutaway (six review assets):
1. Windscreen: real-looking laminated pane / frame section; exact layer count must remain textbook-specific unless verified.
2. Flow valves: check, restrictor and shuttle; retain controlled state diagrams, improve recognition and cutaway geometry.
3. Pressure valves: relief and priority; retain correct paths, use separate functional diagram if geometry is not verified.
4. Filters: clearer realistic housing / element and enlarged section; retain independent case drain path.
5. Structural materials: realistic examples with clear composite plies; avoid inferring material from appearance.
6. Hydraulic fundamentals: realistic gauge and fluid containers; keep free-air compression schematic.

Seven review assets where analytical diagrams are appropriate: coordinates, wing bending, structural fatigue, flutter/mass balance, Pascal, ACOV, MZFM. Improve clarity where necessary, not convert to fictional aircraft components just to meet a 3D quota. No approval promotion in this commit.

V23 scope: two group transforms in one SVG, cache revision, review record. All 50 explanations, 49 artwork mappings, 19 files and original scoring bank retained. CI V23 and corrected rendering pending. Physical iPad and final artwork approval still outstanding. V14 remains production.
