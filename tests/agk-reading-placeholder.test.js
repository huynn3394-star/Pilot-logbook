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
