import {recordFlightRevision,requiresFinalPermission} from '../lib/flight-audit.js';
import {canonical} from './schema.js';
/** Build an explicit conflict choice. The repository retains the losing branch in recovery. */
export function resolveFlightConflict(row,choice,options={}){
 if(!['local','remote'].includes(choice)||!row?.[choice])throw Error('Không có phiên bản để chọn.');
 const next=structuredClone(row[choice]);
 if(choice==='remote'||next.kind!=='flight'||!row.remote||!(next.data.auditTrail||row.remote.data.auditTrail||next.data.logbook||row.remote.data.logbook))return next;
 if(!String(options.reason||'').trim())throw Error('Chọn bản đã sửa của chuyến V14 cần ghi lý do.');
 // Audit forks cannot be concatenated as if sequential. Keep the current server
 // chain and record this choice on top; the original local fork stays in recovery.
 if(row.remote.data.auditTrail)next.data.auditTrail=structuredClone(row.remote.data.auditTrail);
 else delete next.data.auditTrail;
 next.data=recordFlightRevision(row.remote.data,next.data,{...options,replaceConfirmed:true,beforeEvidence:row.remote.evidence?.sha256||'',afterEvidence:next.evidence?.sha256||''});
 return next;
}

// Validate the actual transaction's conflict and baseline, not the version
// shown earlier in a dialog. Never replace a newer FINAL with a stale choice.
export function inspectConflictResolution({conflict,expected,baseline,outbox=[],changes}){
 if(!conflict||!expected||canonical(conflict)!==canonical(expected))return {kind:'stale-review'};
 if(outbox.some(row=>row.id===conflict.operationId))return {kind:'receipt-pending'};
 if(!Array.isArray(changes)||changes.length!==1)throw Error('Chỉ giải quyết một bản ghi mỗi lần.');
 const change=changes[0];
 if(change.kind!==conflict.kind||change.id!==conflict.recordId||change.next?.kind!==conflict.kind||change.next?.id!==conflict.recordId||canonical(change.base??null)!==canonical(conflict.remote??null))throw Error('Lựa chọn không khớp bản ghi đang đối chiếu.');
 const latest=baseline.records.find(r=>r.kind===conflict.kind&&r.id===conflict.recordId)||null;
 if(canonical(latest)!==canonical(conflict.remote??null))return {kind:'remote-advanced',latest};
 return {kind:'ready'};
}
export function conflictChangesFinal(row){
 return Boolean(row?.kind==='flight'&&row.remote?.data&&row.local?.data&&requiresFinalPermission(row.remote.data,row.local.data,{beforeEvidence:row.remote.evidence?.sha256||'',afterEvidence:row.local.evidence?.sha256||''}));
}
