import test from 'node:test';
import assert from 'node:assert/strict';
import {agkVisualHTML} from '../public/atpl/quick-review.js';
test('AGK-004 shows a compact design-load explanation, not placeholder artwork',()=>{
 const html=agkVisualHTML({uid:'AGK-004'});
 assert.match(html,/agk-compact-note/);
 assert.match(html,/data-agk-art="draft"/);
 assert.match(html,/Ultimate load = 1,5 × limit load/);
 assert.doesNotMatch(html,/<svg|<img|Original bank key retained|Sơ đồ nguyên lý — bản tạm/);
});
test('Approved AGK wing art is retained',()=>{
 const html=agkVisualHTML({uid:'AGK-001'});
 assert.match(html,/data-agk-art="approved"/);
 assert.match(html,/<img[^>]+agk-wing-cutaway-approved-v1\.webp/);
 assert.doesNotMatch(html,/agk-compact-note/);
});

test('all unmapped AGK questions use compact notes without visual placeholders or answer emphasis',()=>{
 const ids=["AGK-004","AGK-006","AGK-007","AGK-008","AGK-011","AGK-012","AGK-013","AGK-015","AGK-016","AGK-017","AGK-018","AGK-019","AGK-020","AGK-023","AGK-024","AGK-025","AGK-026","AGK-030","AGK-032","AGK-033","AGK-034","AGK-037","AGK-039","AGK-040","AGK-041","AGK-044","AGK-046","AGK-048","AGK-049"];
 for(const uid of ids){const html=agkVisualHTML({uid});assert.match(html,/agk-compact-note/,uid);assert.doesNotMatch(html,/<svg|<img|<strong>/,uid);assert.match(html,/Ghi nhớ:/,uid);}
});
