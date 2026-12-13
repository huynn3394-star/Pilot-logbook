exports.knownConfigCancellation=function(event,origin,failures){
 let host;try{host=new URL(origin).host;}catch{return false;}
 if(!event.message.includes(host+'/atpl/firebase-config.json')||!event.message.endsWith('due to access control checks.'))return false;
 return failures.some(f=>f.id===event.id&&Math.abs(f.at-event.at)<=2000&&/cancelled|canceled|abort/i.test(f.error||''));
};
exports.knownConfigRefusal=function(event,origin,refusals){let host;try{host=new URL(origin).host;}catch{return false;}if(!event.message.includes(host+'/atpl/firebase-config.json')||!event.message.endsWith('due to access control checks.'))return false;return(refusals.get(event.id+':/atpl/firebase-config.json')||[]).some(at=>Math.abs(at-event.at)<=2000);};
exports.knownProviderAbort=function(event,proof){
 if(!event.message.endsWith(' due to access control checks.'))return false;
 return proof.some(item=>{let url;try{url=new URL(item.url);}catch{return false;}const provider=url.origin==='http://127.0.0.1:8080'&&/^\/google\.firestore\.v1\.Firestore\/(Listen|Write)\/channel$/.test(url.pathname),probe=[8080,9099,9199].includes(Number(url.port))&&url.hostname==='127.0.0.1'&&url.pathname==='/qa-offline-probe';return item.id===event.id&&Math.abs(item.at-event.at)<=2000&&(provider||probe)&&event.message==='/' + url.host+url.pathname+url.search+' due to access control checks.';});
};
function firestoreHandshake(url) {
 const params = new URLSearchParams(url.search);
 if (params.has('SID') || !/^\d+$/.test(params.get('RID') || '') ||
     !/^\d+$/.test(params.get('CVER') || '') || params.get('X-HTTP-Session-Id') !== 'gsessionid') return null;
 for (const key of ['RID', 'zx', 't']) params.delete(key);
 params.sort();
 return params.toString();
}

exports.knownProviderCancellation = function(event, failures) {
 const suffix = ' due to access control checks.';
 if (!event.message.endsWith(suffix) || !event.message.startsWith('/127.0.0.1:8080/')) return false;
 let diagnostic;
 try { diagnostic = new URL('http:/' + event.message.slice(0, -suffix.length)); } catch { return false; }
 const database = diagnostic.searchParams.get('database');
 if (!/^\/google\.firestore\.v1\.Firestore\/(Listen|Write)\/channel$/.test(diagnostic.pathname) || !database) return false;

 const session = diagnostic.searchParams.get('SID');
 const handshake = session ? null : firestoreHandshake(diagnostic);
 if (!session && !handshake) return false;
 // WebKit can report cancellation under a different attempt URL. Before a SID
 // is assigned, require the same handshake parameters and a tighter time window.
 const windowMilliseconds = session ? 2000 : 250;
 const nearby = failures.filter(item => item.id === event.id && Math.abs(item.at - event.at) <= windowMilliseconds);
 const cancelled = item => /^(cancelled|canceled|aborted)$/i.test(item.error || '');
 if (handshake && nearby.some(item => item.url === diagnostic.href && !cancelled(item))) return false;
 return nearby.some(item => {
  if (!cancelled(item)) return false;
  let request;
  try { request = new URL(item.url); } catch { return false; }
  if (request.origin !== diagnostic.origin || request.pathname !== diagnostic.pathname) return false;
  if (session) return request.searchParams.get('SID') === session && request.searchParams.get('database') === database;
  return firestoreHandshake(request) === handshake;
 });
};

// A worker update probe may hit the deliberately refused local origin during Safari offline QA.
exports.knownWorkerRefusal=function(event,origin,refusals){let url;try{url=new URL(origin);}catch{return false;}if(!['127.0.0.1','localhost'].includes(url.hostname)||event.message!=='/'+url.host+'/sw.js due to access control checks.')return false;return(refusals.get(event.id+':/sw.js')||[]).some(at=>Math.abs(at-event.at)<=2000);};
