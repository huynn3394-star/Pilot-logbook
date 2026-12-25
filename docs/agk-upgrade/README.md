# AGK visual knowledge upgrade — 2026-12-24
Approved scope: AGK only (INS separately). Branch: agk/visual-knowledge-upgrade. No production changes or release yet.

## Baseline (main catalog inspected)
- 782 valid unique UIDs: Airframes & Systems 210, Powerplant 226, Electrics & Electronics 346.
- Existing audit: 740 supported, 27 ambiguous, 10 insufficient, 5 conflict. These are inherited labels, not fresh subject-matter acceptance.
- All 782 have Vietnamese/English explanations, evidence and at least one evidence image key; no unmapped evidence image key found. 10 have original question figures. 287 manifest assets, 43,329,732 bytes; actual offline bytes not tested.
- Existing renderStudy and renderReview both use questionBody -> explanation. Verify every actual quick/review route, not just static code. Exam hides solutions until submission.
- Baseline bank SHA256: 6171b4220c1dd53ab5b6b863fce49f6719b810949824aa7e1518bf8b68ecf19a.
- Tracker: question-checklist.csv, one row per UID. Pending means not yet accepted, even if existing audit is supported.

## Invariants
Keep exact UID, original stem/options/order/key, scoring, bookmarks and user progress. Any disagreement with source key must be separately labelled, never silently alter scoring. Distinguish ATPL general from A320/A321 model/engine/effectivity. No confidential material or copyrighted images added to public app without authorization. Public or licensed images only; source/credit/license recorded. No image guessed from an ambiguous component name.

## Single source of truth
Canonical question record keyed by UID. Add reviewed explanation in VI/EN and reusable component IDs; shared component registry includes name, synonyms, location, function, principle, image (real photo and/or labelled schematic where useful), model applicability, caption, source URL, credit/license, accessibility alt, verification status. Evidence page remains separate from component recognition images. Quick study and detailed review read same question record and use same key and explanation renderer, differing only in expansion; exam never reveals solution assets before submission, but original question figures remain visible. Mark visual N/A for truly abstract questions (with reason). Avoid per-mode duplicates. Preserve existing immutable source hash; introduce independent version/hash for enrichment and regenerate manifests/catalog consistently. Validate offline, no external hotlink dependence.

## Checklist and acceptance
- [x] Inventory AGK UID, topic, source-audit status, image references; generate 782-row tracker.
- [x] Identify existing shared study/review renderer and baseline bank hash.
- [x] Draft classification and component ID assignment for all 782 UIDs (not final acceptance).
- [ ] Resolve or explicitly document 42 flagged questions: 5 conflict, 10 insufficient, 27 ambiguous. Never claim resolution without adequate evidence.
- [ ] Review every explanation: concise answer, why, mechanism, common distractor as appropriate, source reference; VI/EN consistent.
- [ ] Collect real photos and useful diagrams, verify correct part/aircraft variant, annotate location; archive only assets with permission. Verify every required image.
- [ ] Implement common resolver and compact/expanded UI; original question figures separate.
- [ ] Test parity across quick, detailed, wrong-answer review, bookmarks, exam review; test no spoiler before submission.
- [ ] Verify 782 unchanged IDs/stems/options/keys, scoring regression, account progress migration, manifest hash/bytes and offline loading, mobile dark/light mode.
- [ ] Stage deploy, test and report; merge/release only after acceptance.

## Priority and progress
P0: 42 flagged UIDs (existing audit status in CSV). P1: Airframes & Systems 210. P2: Powerplant 226. P3: Electrics & Electronics 346. P0 overlaps groups, not added to denominator. Start with structural parts and hydraulic/landing gear recognition. Count accepted questions only when all required tracker fields passed (or documented N/A for image); baseline 0/782 freshly accepted. Report baseline inventory separately from content acceptance. No invented percent complete.

## Definition of done
782/782 audited against source and invariant checks, every required component image verified or marked blocked (blocked is not accepted), all displayed modes agree, every unresolved source conflict clearly disclosed, tests and staging evidence recorded, release approved. Educational use only; live flight operations require applicable current approved manuals.

## A321-first visual policy (user approved 24 Dec 2026)
- Default recognition example: real Airbus A321 component with verified variant, location and source; prefer actual A321ceo/A321neo photos and a labelled diagram where useful. A320-family shared component only when equivalence is established and labelled. Never label generic or A320-only photo as A321.
- Distinguish ATPL general answer from A321 contextual explanation. If a component is not applicable (e.g. mechanically linked light-aircraft elevator control, piston engine), use the appropriate generic aircraft example and explicitly mark it non-A321. Where applicability is uncertain, mark pending, do not guess.
- Separate CEO/NEO and XLR or engine/effectivity differences when relevant. For example A321 family excluding XLR uses mechanical rudder linkage to powered servocontrols; XLR has electrical rudder. Source: https://safetyfirst.airbus.com/use-of-rudder/ . Do not infer that all flight controls use identical architecture.
- Each recognition asset needs verified model/variant, location, purpose, caption and alt text, URL, creator/licence, and review. Photos and diagrams must be suitable for redistribution before offline packaging. Project FCOM/FCTM are private reference only; do not upload their figures or text to repository without authorization.
- Recheck AGK-001..094 against this policy; previous draft classification remains valid but visuals remain pending. No changes to original answers or scoring.

## Registry inventory milestone
- Verified 26 draft batches cover all 782 unique bank UIDs. 336 distinct draft IDs (physical parts, systems and abstract concepts; not 336 verified parts), 934 question-to-ID links across 599 questions. 183 without IDs are abstract/calculation; no component/system classification is missing an ID.
- Registry: component-registry.inventory.json; question index: question-component-map.json. Four registry-input files preserve the extraction inputs for review. The original bank content is byte-for-byte equal to main as returned by the connector; forward and reverse references checked for every mapping.
- 104 IDs have search candidates; 1 unlinked candidate (gcu), older Airframes visualReferences/visualCandidates still need normalization. No asset accepted. AGK-001..020 lack draft EN fields (baseline EN is present); AGK-011 has pending source-page review. All 42 inherited flags reviewed provisionally, not resolved.
- Next acceptance step: separate component/system/concept taxonomy; review aliases (never collapse distinct parts), select canonical IDs and verified applicability, fill bilingual metadata and source/license fields. Reuse only approved assets. Current registry is inventory only and must not be published as accepted content. No runtime or main branch changes.
