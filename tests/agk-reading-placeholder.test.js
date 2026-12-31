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
 const ids=["AGK-004","AGK-051","AGK-054","AGK-070","AGK-076","AGK-077","AGK-078","AGK-079","AGK-091","AGK-093"];
 for(const uid of ids){const html=agkVisualHTML({uid});assert.match(html,/agk-compact-note/,uid);assert.doesNotMatch(html,/<svg|<img|<strong>/,uid);assert.match(html,/Ghi nhớ:/,uid);}
});

test('review artwork stays collapsed, and approved artwork is directly viewable with zoom',()=>{
 for(const uid of ['AGK-024','AGK-030','AGK-033','AGK-034','AGK-023','AGK-041','AGK-006','AGK-013']){
  const html=agkVisualHTML({uid});assert.match(html,/data-agk-art="draft"/,uid);assert.match(html,/<details class="agk-review-art"><summary>Xem hình đang rà soát<\/summary>/,uid);assert.match(html,/<img /,uid);assert.match(html,/data-agk-zoom/,uid);
 }
 const approved=agkVisualHTML({uid:'AGK-001'});assert.match(approved,/data-agk-art="approved"/);assert.match(approved,/data-agk-zoom/);assert.doesNotMatch(approved,/agk-review-art/);
});

test('cantilever defines root support before optional artwork; bending retains its asset',()=>{const html=agkVisualHTML({uid:'AGK-013'});assert.match(html,/agk-cantilever-definition-review-v1\.svg/);assert.match(html,/data-agk-art="draft"/);assert.match(html,/mỗi nửa cánh được đỡ/);assert.match(html,/đầu còn lại tự do/);assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'));assert.match(agkVisualHTML({uid:'AGK-006'}),/agk-wing-loads-review-v1\.svg/);assert.match(agkVisualHTML({uid:'AGK-004'}),/không phải biên độ được phép khai thác/);});

test('three structural fatigue concepts share one collapsed review asset',()=>{for(const uid of ['AGK-007','AGK-008','AGK-018']){const html=agkVisualHTML({uid});assert.match(html,/agk-structural-fatigue-review-v1\.svg/,uid);assert.match(html,/data-agk-art="draft"/,uid);assert.match(html,/<details class="agk-review-art"><summary>/,uid);assert.doesNotMatch(html,/agk-compact-note|<strong>/,uid);}});

test('flutter and mass balance share a collapsed technical review asset',()=>{for(const uid of ['AGK-016','AGK-017']){const html=agkVisualHTML({uid});assert.match(html,/agk-flutter-balance-review-v1\.svg/,uid);assert.match(html,/data-agk-art="draft"/,uid);assert.match(html,/<details class="agk-review-art"><summary>/,uid);assert.doesNotMatch(html,/agk-compact-note|<strong>/,uid);}});

test('airframe location and windscreen use separate review assets',()=>{for(const [uid,asset] of [['AGK-011','agk-coordinates-review-v1.svg'],['AGK-012','agk-windscreen-3d-review-v2.webp']]){const html=agkVisualHTML({uid});assert.ok(html.includes(asset),uid);assert.match(html,/data-agk-art="draft"/,uid);assert.match(html,/<details class="agk-review-art">/,uid);assert.doesNotMatch(html,/agk-compact-note|<strong>/,uid);}});

test('rib lightening hole reuses the approved wing image and materials stays in review',()=>{const rib=agkVisualHTML({uid:'AGK-015'});assert.match(rib,/agk-wing-cutaway-approved-v1\.webp/);assert.match(rib,/data-agk-art="approved"/);assert.match(rib,/không mặc nhiên/);const materials=agkVisualHTML({uid:'AGK-019'});assert.match(materials,/agk-structural-materials-3d-review-v2\.webp/);assert.match(materials,/data-agk-art="draft"/);assert.match(materials,/<details class="agk-review-art">/);});

test('MZFM illustrates its independent limit and design load remains compact',()=>{const html=agkVisualHTML({uid:'AGK-020'});assert.match(html,/agk-mzfm-review-v1\.svg/);assert.match(html,/data-agk-art="draft"/);assert.match(html,/<details class="agk-review-art">/);assert.match(html,/ZFM 64 t/);assert.match(html,/vượt 2 t/);assert.match(agkVisualHTML({uid:'AGK-004'}),/agk-compact-note/);});

test('five flow-control questions share the controlled 3D valve plate',()=>{for(const uid of ['AGK-024','AGK-026','AGK-039','AGK-040','AGK-049']){const html=agkVisualHTML({uid});assert.match(html,/agk-flow-valves-3d-review-v3\.webp/,uid);assert.match(html,/data-agk-art="draft"/,uid);assert.match(html,/<details class="agk-review-art">/,uid);}});

test('pressure control questions share controlled cutaway and functional plate',()=>{for(const uid of ['AGK-030','AGK-046']){const html=agkVisualHTML({uid});assert.match(html,/agk-pressure-valves-3d-review-v3\.webp/,uid);assert.match(html,/data-agk-art="draft"/,uid);assert.match(html,/<details class="agk-review-art">/,uid);}});

test('filter questions share cutaway, cartridge and independent flow paths',()=>{for(const uid of ['AGK-033','AGK-037']){const html=agkVisualHTML({uid});assert.match(html,/agk-filters-3d-review-v2\.webp/,uid);assert.match(html,/data-agk-art="draft"/,uid);assert.match(html,/<details class="agk-review-art">/,uid);}});

test('hydraulic fundamentals questions share the controlled 3D teaching plate',()=>{for(const uid of ['AGK-023','AGK-025','AGK-032']){const html=agkVisualHTML({uid});assert.match(html,/agk-hydraulic-basics-3d-review-v2\.webp/,uid);assert.match(html,/data-agk-art="draft"/,uid);assert.match(html,/<details class="agk-review-art">/,uid);}});

test('AGK-051 through 070 cover the remaining basic hydraulics questions without new artwork',()=>{const notes=["AGK-051","AGK-054","AGK-070"];for(let n=51;n<=70;n++){const uid='AGK-'+String(n).padStart(3,'0'),html=agkVisualHTML({uid});assert.ok(html.includes('data-agk-visual="'+uid+'"'),uid);assert.equal(html.includes('agk-compact-note'),notes.includes(uid),uid);assert.doesNotMatch(html,/<strong>/,uid);}assert.match(agkVisualHTML({uid:'AGK-066'}),/37,5 J/);assert.match(agkVisualHTML({uid:'AGK-067'}),/bất nhất/);});

test('landing gear shares two review plates and keeps castoring compact',()=>{for(const [id,asset] of [[71,'oleo-strut'],[72,'oleo-strut'],[87,'oleo-strut'],[73,'gear-locks'],[74,'gear-locks'],[85,'gear-locks'],[90,'gear-locks']]){const uid='AGK-'+String(id).padStart(3,'0'),html=agkVisualHTML({uid});assert.ok(html.includes(asset==='oleo-strut'?'agk-oleo-strut-3d-review-v2.webp':'agk-gear-locks-3d-review-v2.webp'),uid);assert.match(html,/data-agk-art="draft"/);assert.match(html,/<details class="agk-review-art">/);}assert.match(agkVisualHTML({uid:'AGK-091'}),/agk-compact-note/);});

test('tyre notes preserve textbook distinctions',()=>{for(const uid of ['AGK-075','AGK-088','AGK-094']){const html=agkVisualHTML({uid});assert.match(html,/agk-tyres-3d-review-v2\.webp/);assert.match(html,/data-agk-art="draft"/);}assert.match(agkVisualHTML({uid:'AGK-079'}),/4%/);assert.match(agkVisualHTML({uid:'AGK-093'}),/10%/);assert.match(agkVisualHTML({uid:'AGK-094'}),/32 PR/);});

test('brakes, antiskid and aquaplaning define terms before optional art',()=>{for(const [uid,asset] of [["AGK-080","agk-brake-stack-3d-review-v2.webp"],["AGK-081","agk-brake-stack-3d-review-v2.webp"],["AGK-082","agk-antiskid-review-v1.svg"],["AGK-083","agk-aquaplaning-review-v1.svg"],["AGK-084","agk-aquaplaning-review-v1.svg"],["AGK-086","agk-brake-stack-3d-review-v2.webp"],["AGK-089","agk-antiskid-review-v1.svg"],["AGK-092","agk-antiskid-review-v1.svg"]]){const html=agkVisualHTML({uid});assert.ok(html.includes(asset),uid);assert.ok(html.indexOf('Định nghĩa:')>=0&&html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);assert.match(html,/data-agk-art="draft"/);}assert.match(agkVisualHTML({uid:'AGK-078'}),/Định nghĩa:/);assert.match(agkVisualHTML({uid:'AGK-084'}),/135 kt/);assert.match(agkVisualHTML({uid:'AGK-092'}),/20 kt ground speed/);});

test('mechanical control notes complete first 100 and define terms before optional art',()=>{for(const [uid,asset] of [["AGK-095","agk-cable-controls-3d-review-v2.webp"],["AGK-096","agk-control-stops-review-v1.svg"],["AGK-097","agk-control-stops-review-v1.svg"],["AGK-098","agk-cable-controls-3d-review-v2.webp"],["AGK-099","agk-cable-controls-3d-review-v2.webp"],["AGK-100","agk-cable-controls-3d-review-v2.webp"]]){const html=agkVisualHTML({uid});assert.ok(html.includes(asset),uid);assert.ok(html.indexOf('Định nghĩa:')>=0&&html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);assert.match(html,/data-agk-art="draft"/);}assert.match(agkVisualHTML({uid:'AGK-100'}),/không truyền lực đẩy/);assert.match(agkVisualHTML({uid:'AGK-099'}),/Turnbuckle/);assert.match(agkVisualHTML({uid:'AGK-097'}),/liên kết còn nguyên vẹn/);for(let n=1;n<=100;n++)assert.ok(agkVisualHTML({uid:'AGK-'+String(n).padStart(3,'0')}));});

test('all 100 AGK learning notes expose a definition without expanding candidate art',()=>{for(let n=1;n<=100;n++){const uid='AGK-'+String(n).padStart(3,'0'),html=agkVisualHTML({uid});assert.match(html,/Định nghĩa:/,uid);if(html.includes('<img ')){assert.match(html,/class="agk-definition"/,uid);assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<img '),uid);}else assert.match(html,/agk-compact-note/,uid);}});

test('AGK-101–104 finish mechanical controls and preserve the definition-first candidate layout',()=>{for(const [uid,asset] of [['AGK-101','agk-cable-controls-3d-review-v2.webp'],['AGK-102','agk-roll-yaw-review-v1.svg'],['AGK-103','agk-roll-yaw-review-v1.svg'],['AGK-104','agk-cable-controls-3d-review-v2.webp']]){const html=agkVisualHTML({uid});assert.ok(html.includes(asset),uid);assert.match(html,/data-agk-art="draft"/);assert.ok(html.indexOf('Định nghĩa:')>=0&&html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);}assert.match(agkVisualHTML({uid:'AGK-102'}),/mép sau rudder lệch phải/);assert.match(agkVisualHTML({uid:'AGK-103'}),/aileron phải lên, aileron trái xuống/);assert.match(agkVisualHTML({uid:'AGK-101'}),/truyền ngược/);});

test('V52 pressure fundamentals preserve definition-first notes and signed pressure relationships',()=>{for(const uid of ["AGK-105","AGK-106","AGK-107","AGK-108","AGK-111","AGK-113","AGK-122","AGK-124","AGK-131","AGK-132","AGK-136","AGK-143","AGK-148"]){const html=agkVisualHTML({uid});assert.match(html,/Định nghĩa:/,uid);if(html.includes('<img '))assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);else assert.match(html,/agk-compact-note/,uid);}assert.match(agkVisualHTML({uid:'AGK-108'}),/ΔP từ 7 xuống 6 psi/);assert.match(agkVisualHTML({uid:'AGK-132'}),/16 phút/);assert.match(agkVisualHTML({uid:'AGK-143'}),/0,21/);});

test('V53 outflow and safety notes preserve original keys and distinguish normal control from protection',()=>{for(const uid of ["AGK-109","AGK-116","AGK-120","AGK-121","AGK-126","AGK-128","AGK-130","AGK-133","AGK-134","AGK-137","AGK-138","AGK-139","AGK-141","AGK-142","AGK-145","AGK-149"]){const html=agkVisualHTML({uid});assert.match(html,/Định nghĩa:/,uid);if(uid==='AGK-142')assert.match(html,/agk-compact-note/,uid);else {assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);assert.match(html,/agk-(?:outflow-control-3d-review-v2\.webp|cabin-safety-valves-3d-review-v2\.webp)/,uid);}}assert.match(agkVisualHTML({uid:'AGK-120'}),/Không được suy luận/);assert.match(agkVisualHTML({uid:'AGK-128'}),/Cách hỏi thiếu/);assert.match(agkVisualHTML({uid:'AGK-133'}),/prepressurization/);assert.match(agkVisualHTML({uid:'AGK-142'}),/không phải giảm áp suất tuyệt đối về 0/);});

test('V54 air cycle explanations distinguish compressor heating, turbine cooling, and water separation',()=>{for(const uid of ["AGK-110","AGK-112","AGK-114","AGK-117","AGK-118","AGK-119","AGK-123","AGK-125","AGK-127","AGK-129","AGK-135","AGK-140","AGK-146","AGK-150"]){const html=agkVisualHTML({uid});assert.match(html,/Định nghĩa:/,uid);if(uid==='AGK-114')assert.match(html,/agk-compact-note/,uid);else {assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);assert.match(html,/agk-(?:pack-cycle-3d-review-v2\.webp|heat-exchanger-duct-3d-review-v2\.webp|air-moisture-review-v1\.svg)/,uid);}}assert.match(agkVisualHTML({uid:'AGK-119'}),/turbine còn dẫn động cooling fan/);assert.match(agkVisualHTML({uid:'AGK-118'}),/không xác nhận humidifier/);assert.match(agkVisualHTML({uid:'AGK-146'}),/nhiệt độ khí tăng/);assert.match(agkVisualHTML({uid:'AGK-123'}),/không chủ ý trộn lẫn/);});

test('V55 completes all 150 definitions and distinguishes manual valve commands from cabin vertical speed',()=>{for(let n=1;n<=150;n++){const uid='AGK-'+String(n).padStart(3,'0'),html=agkVisualHTML({uid});assert.match(html,/Định nghĩa:/,uid);}for(const uid of ['AGK-115','AGK-144','AGK-147']){const html=agkVisualHTML({uid});assert.match(html,/agk-cabin-indications-review-v1\.svg/);assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'));}assert.match(agkVisualHTML({uid:'AGK-144'}),/UP hướng mở, DN hướng đóng/);assert.match(agkVisualHTML({uid:'AGK-144'}),/không phải chọn trực tiếp/);assert.match(agkVisualHTML({uid:'AGK-147'}),/−500 ft\/min/);assert.match(agkVisualHTML({uid:'AGK-139'}),/DITCHING không tự đóng outflow valve/);});

test('V57 reuses the 3D PACK plate on seven related questions',()=>{for(const uid of ['AGK-110','AGK-119','AGK-127','AGK-129','AGK-135','AGK-146','AGK-150']){const html=agkVisualHTML({uid});assert.match(html,/agk-pack-cycle-3d-review-v2\.webp/,uid);assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);}});

test('V58 reuses the 3D heat exchanger and duct relief plate',()=>{for(const uid of ['AGK-117','AGK-123','AGK-140']){const html=agkVisualHTML({uid});assert.match(html,/agk-heat-exchanger-duct-3d-review-v2\.webp/,uid);assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);}});

test('V59 reuses the 3D outflow valve plate without changing definitions',()=>{for(const uid of ['AGK-109','AGK-116','AGK-120','AGK-133','AGK-139','AGK-141','AGK-145','AGK-149']){const html=agkVisualHTML({uid});assert.match(html,/agk-outflow-control-3d-review-v2\.webp/,uid);assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);}});

test('V60 reuses the 3D cabin safety valve plate on seven related questions',()=>{for(const uid of ['AGK-121','AGK-126','AGK-128','AGK-130','AGK-134','AGK-137','AGK-138']){const html=agkVisualHTML({uid});assert.match(html,/agk-cabin-safety-valves-3d-review-v2\.webp/,uid);assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);}});

test('V61 reuses the 3D pressure vessel plate on seven related questions',()=>{for(const uid of ['AGK-105','AGK-106','AGK-107','AGK-108','AGK-124','AGK-131','AGK-148']){const html=agkVisualHTML({uid});assert.match(html,/agk-cabin-pressure-3d-review-v2\.webp/,uid);assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);}});

test('V66 all first 210 notes keep definition-first layout, historical keys and source caveats',()=>{for(let n=1;n<=210;n++){const uid='AGK-'+String(n).padStart(3,'0'),html=agkVisualHTML({uid});assert.match(html,/Định nghĩa:/,uid);if(n>=151&&html.includes('<img ')){assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);assert.match(html,/data-agk-art="draft"/,uid);}}assert.match(agkVisualHTML({uid:'AGK-171'}),/Bất nhất nguồn/);assert.match(agkVisualHTML({uid:'AGK-162'}),/AMM/);assert.match(agkVisualHTML({uid:'AGK-194'}),/Không đồng nghĩa tự chuyển/);assert.match(agkVisualHTML({uid:'AGK-170'}),/30 phút/);assert.match(agkVisualHTML({uid:'AGK-205'}),/dầu nguội, nhiên liệu ấm/);});

test('V67 first 300 definitions preserve optional drawings and distinguish piston systems',()=>{for(let n=1;n<=300;n++){const uid='AGK-'+String(n).padStart(3,'0'),html=agkVisualHTML({uid});assert.match(html,/Định nghĩa:/,uid);if(n>210&&html.includes('<img ')){assert.ok(html.indexOf('Định nghĩa:')<html.indexOf('<details'),uid);assert.match(html,/data-agk-art="draft"/,uid);}}assert.match(agkVisualHTML({uid:'AGK-212'}),/720°/);assert.match(agkVisualHTML({uid:'AGK-271'}),/Bất nhất nguồn/);assert.match(agkVisualHTML({uid:'AGK-249'}),/thứ cấp/);assert.match(agkVisualHTML({uid:'AGK-300'}),/liên tục/);assert.match(agkVisualHTML({uid:'AGK-292'}),/nguy cơ cháy/);});

import {readFileSync} from 'node:fs';
test('V69 expanded recognition plates retain the functional layer and matching dimensions',()=>{for(const [uid,name] of [["AGK-212","piston-four-stroke"],["AGK-222","piston-valve-train"],["AGK-280","piston-carburettor"],["AGK-249","piston-magneto"],["AGK-177","fuel-feed"]]){const html=agkVisualHTML({uid});assert.match(html,new RegExp('agk-'+name+'-review-v1\\.svg'));assert.match(html,/<img[^>]*height="1510"/);assert.match(html,/data-agk-art="draft"/);const svg=readFileSync(new URL('../public/atpl/illustrations/agk-'+name+'-review-v1.svg',import.meta.url),'utf8');assert.match(svg,/viewBox="0 0 1600 1510"/);assert.match(svg,/id="recognition-v69"/);assert.match(svg,/id="functional-diagram" transform="translate\(0 510\)"/);}});
