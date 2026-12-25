# AviLog Technical Illustration Standard — v1.0
Approved approach: original technical illustrations based on verified technical information, with licensed real photos as complementary recognition evidence. 26 Dec 2026.
## Scope and hierarchy
1. A321-first; separate CEO, NEO, engine and effectivity whenever relevant. An A320-family reference is not proof of a specific A321 part.
2. FCOM/FCTM and Oxford ATPL supplied references: verify function, principle, location and known construction. Use current manufacturer/authorized component documents and licensed reference photos to verify visible geometry. Never publish restricted manual pages, copied figures or close reproductions without permission.
3. Original drawings can explain facts and relationships, not pretend to be photographs or certified maintenance illustrations. Do not infer shape, connector, scale, part number, hidden internals or mounting arrangement from a component name. Generic cutaways remain generic, even when the general function is applicable to A321.
## Asset types
- recognition-illustration: original exterior drawing, only marked A321-specific with corroborated geometry and effectivity.
- cutaway: original sectional schematic of documented internal construction, or explicitly generic example.
- location: simplified verified installation region; not an exact access panel, coordinate or maintenance location.
- principle: block/flow diagram with direction, electrical/fluid/air domains and limitations.
- photo: approved actual photo with provenance, rights and visible-part inspection.
## Design
Use editable SVG when feasible; light neutral background, navy labels, blue AC/air, teal hydraulic fluid, amber energy/control where helpful; always use written labels and directional arrows, not color alone. English technical terms on graphics; bilingual captions and alt text in metadata. Avoid tiny text and unrelated decorative details. Keep compact view legible on 360px mobile; expanded view can zoom. No overlay on original question figures. No fabricated manufacturer marks or part numbers.
## Required metadata
id, componentIds, relatedQuestionUids, visualType, modelScope, source references, factual claims verified, explicit limitations, creator and rights status, captionVi/En, altVi/En, repoPath, hash and byte count after packaging, technical review, render review, offline test, mode parity and acceptance. Candidate/draft must not be rendered as accepted recognition asset. New illustrations do not convert previous photo candidates to verified assets.
## Review gates
G1 source/effectivity; G2 original drawing and geometry check; G3 labels, arrow directions, technical and bilingual review; G4 SVG safety (no script, external resource, foreignObject, event attributes), render mobile/desktop and dark/light; G5 local content-addressed asset packaging, manifest integrity and offline; G6 identical question associations and shared renderer, no exam spoilers. Required photo/geometry gaps remain pending; conceptual diagram is not a substitute for an unverified recognition drawing.
## Release
Author only on upgrade branch. Keep original bank UID/options/key/scoring and progress unchanged. No production deployment before review and acceptance. 
