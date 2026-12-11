import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
test('shared shell is imported by both application and study, and included offline',async()=>{
 const read=p=>readFile('public/'+p,'utf8');
 const [wader,study,shell,worker]=await Promise.all(['ui/wader-v5.css','ui/study-shell.css','ui/avilog-shell.css','sw.js'].map(read));
 assert.match(wader,/@import url\("\/ui\/avilog-shell\.css"\)/);assert.match(study,/@import url\("\/ui\/wader-v5\.css"\)/);
 assert.match(worker,/"\/ui\/avilog-shell\.css"/);assert.match(shell,/--avilog-rail-width:60px/);assert.match(shell,/--avilog-header-height:54px/);
 assert(!wader.includes('--avilog-rail-width:'));assert(!study.includes('--avilog-header-height:'));
});
