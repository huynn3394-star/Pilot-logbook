// Run from the repository root: node scripts/install-agk-reservoir.cjs /path/to/agk-reservoir-cutaway-v1.webp
// This staging helper does not commit, push or deploy.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const src = process.argv[2];
assert(src, 'Provide the reviewed WebP asset path');
const bytes = fs.readFileSync(src);
assert(bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', 'Expected WebP');
let width, height;
for (let i=12;i+8<=bytes.length;) {
  const kind=bytes.toString('ascii',i,i+4), n=bytes.readUInt32LE(i+4), d=i+8;
  assert(d+n<=bytes.length,'Truncated WebP');
  if (kind==='VP8X' && n>=10) { width=1+bytes.readUIntLE(d+4,3); height=1+bytes.readUIntLE(d+7,3); break; }
  if (kind==='VP8 ' && n>=10 && bytes[d+3]===0x9d && bytes[d+4]===0x01 && bytes[d+5]===0x2a) { width=bytes.readUInt16LE(d+6)&0x3fff; height=bytes.readUInt16LE(d+8)&0x3fff; break; }
  if (kind==='VP8L' && n>=5 && bytes[d]===0x2f) { const v=bytes.readUInt32LE(d+1);width=1+(v&0x3fff);height=1+((v>>>14)&0x3fff);break; }
  i=d+n+(n%2);
}
assert.equal(width,1672); assert.equal(height,941);
const qfile='public/atpl/quick-review.js', swfile='public/sw.js';
const url='/atpl/illustrations/agk-reservoir-cutaway-v1.webp', dest='public'+url;
const q=fs.readFileSync(qfile,'utf8'),sw=fs.readFileSync(swfile,'utf8');
const prefix='const AGK_VISUAL_PREVIEW=';
const data=JSON.parse(q.split('\n').find(l=>l.startsWith(prefix)).slice(prefix.length,-1));
assert.equal(Object.keys(data.questions).length,50);
assert.deepEqual(Object.keys(data.questions).filter(k=>data.questions[k].visual==='reservoir'),['AGK-031','AGK-036','AGK-045']);
const approved=q.match(/^const AGK_APPROVED_ART=Object\.freeze\(\{.*\}\);$/m)?.[0];
assert(approved && !approved.includes('reservoir:'),'Unexpected approved artwork registry');
for(const key of ['wing','fuselage','acc']) assert(approved.includes(key+':'));
const art=',reservoir:'+JSON.stringify({url,width,height,alt:'Generic pressurized hydraulic reservoir — air space, level indication, return line, pump suction, accumulator fluid displacement'});
const oldCaption="entry.visual==='acc'?'Bình tích áp kiểu piston tổng quát; không phải bản vẽ lắp đặt A321':'Kết cấu tổng quát, ngoại hình A321 minh họa'";
assert(q.includes(oldCaption),'Unexpected scope renderer');
const qnext=q.replace(approved,approved.slice(0,-3)+art+'});').replace(oldCaption,"entry.visual==='reservoir'?'Reservoir minh họa nguyên lý ATPL; màu dầu chỉ minh họa, không xác nhận cấu tạo hoặc vị trí lắp A321':"+oldCaption);
assert(qnext.includes('reservoir:'+JSON.stringify({url,width,height,alt:'Generic pressurized hydraulic reservoir — air space, level indication, return line, pump suction, accumulator fluid displacement'})));
const previous='/atpl/illustrations/agk-accumulator-cutaway-v1.webp';
assert(sw.includes('agk-visual-050-v5-accumulator') && sw.includes('"'+previous+'",') && !sw.includes(url),'Unexpected service worker baseline');
const swnext=sw.replace('agk-visual-050-v5-accumulator','agk-visual-050-v6-reservoir').replace('"'+previous+'",','"'+previous+'",\n  "'+url+'",');
assert(!fs.existsSync(dest),'Destination exists; inspect before overwriting');
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,bytes);fs.writeFileSync(qfile,qnext);fs.writeFileSync(swfile,swnext);
console.log('Reservoir asset staged for AGK-031/036/045; original question map and prior artwork preserved. Inspect git diff and test before deployment.');
