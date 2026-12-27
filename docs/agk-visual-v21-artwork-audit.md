# AGK V21 — artwork inventory and first technical correction pass

Base: V20 f274d10235aad9e3c43928b13c696f8a11afe02e. All 19 registered asset files retrieved from GitHub; 9 WebP and 10 SVG. 49 mappings + one compact Design Load note; 50 captions. No scoring bank changes.

## Review findings
- Six previously approved WebP assets: retain as-is; approval applies to existing artwork, not an independent review of all new mappings.
- Flow and pressure valves and filters: directly inspected existing WebP images. Functional flow/blocked paths are clearer than V9 v1. The exterior renderings are representative, not verified actual A321 hardware; small text and simplified sections still require stylistic review at device size. Do not promote.
- Coordinates: corrected common WL geometry between different scales: side body height 78 px and section diameter 318 px. WL offset 31 px in side view and 126 px in enlarged section, consistent within 1 px. Reference line positions and component marker adjusted.
- Flutter: add schematic open clearance recess in fixed structure, attach balance arm to moving aileron away from hinge center, reposition weight label. Both conceptual wave curves now use the same initial amplitude parameter (20) and different damping coefficients; not a prediction of the effect of mass balancing alone.
- Structural fatigue: inspection markers now coincide exactly with cubic curve segment endpoints; retain conceptual labels and no numeric service limit.
- Other seven SVG assets: file and root metadata inspected only. Rendered quality, label overlap, source accuracy and final aesthetic approval remain open.
- No changes to the previously approved art files or question map. Cache revision updated to serve corrected SVGs.

## CI
V20: Navy Teal and Typography pass; AviLog CI fails browser(scan) with IndexedDB UnknownError at verify-visible-flight-scan.cjs line 131. Prior V19 Weather SPECI timeout is a separate symptom. No test relaxed or skipped. Rerun on this correction and investigate if repeated. Do not merge until checks and release review pass.

## Remaining gates
Render all 19 on desktop and mobile; inspect zoom/scroll, verify captions and mechanical paths, compare candidate art to the approved style; retain collapsed review state unless explicitly accepted. Check offline and CI; verify Railway after eventual release. No professional or physical iPad verification claimed.
