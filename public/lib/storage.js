const DB = "avilog-preview-v1";
let db, pending;
// Reopen only after transient open failures. Never delete, reset, or replace the
// database on failure; a permanent storage error remains visible to the user.
export function openWorkspaceDatabase(factory=globalThis.indexedDB,{attempts=3,delay=ms=>new Promise(r=>setTimeout(r,ms))}={}){
  const open=()=>new Promise((resolve,reject)=>{
    const r=factory.open(DB,1);
    r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("workspace"))r.result.createObjectStore("workspace");};
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
  return (async()=>{for(let i=0;;i++){try{return await open();}catch(error){
    if(i+1>=attempts||!['UnknownError','AbortError','InvalidStateError'].includes(error?.name))throw error;
    await delay(250*(i+1));
  }}})();
}
export async function connect() {
  if(db)return db;
  if(!pending)pending=openWorkspaceDatabase().then(connection=>{
    db=connection;
    connection.onversionchange=()=>{connection.close();if(db===connection)db=undefined;};
    connection.onclose=()=>{if(db===connection)db=undefined;};
    return connection;
  }).finally(()=>{pending=undefined;});
  return pending;
}
// A connection can open successfully yet the first read transaction fail
// during WebKit offline navigation. Retry ONLY the idempotent read; do not
// replay writes, clear storage or substitute an empty workspace.
export async function readWorkspaceState(getConnection,invalidate,{attempts=3,delay=ms=>new Promise(r=>setTimeout(r,ms))}={}){
  for(let i=0;;i++){
    const connection=await getConnection();
    try{
      return await new Promise((resolve,reject)=>{
        const t=connection.transaction("workspace","readonly");
        const r=t.objectStore("workspace").get("state");
        t.oncomplete=()=>resolve(r.result);
        r.onerror=()=>reject(r.error);
        t.onerror=()=>reject(t.error||r.error);
        t.onabort=()=>reject(t.error||r.error||new DOMException("Read aborted","AbortError"));
      });
    }catch(error){
      if(i+1>=attempts||!['UnknownError','AbortError','InvalidStateError'].includes(error?.name))throw error;
      invalidate(connection);
      await delay(250*(i+1));
    }
  }
}
export async function readState() {
  return readWorkspaceState(connect,connection=>{
    // close() waits for existing transactions; no deletion or reset.
    if(db===connection){db=undefined;connection.close();}
  });
}
export async function writeState(state) {
  const d = await connect();
  return new Promise((resolve, reject) => {
    const t = d.transaction("workspace", "readwrite");
    t.objectStore("workspace").put(state, "state");
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || Error("Không thể lưu dữ liệu"));
  });
}

export async function updateState(update) {
  const d = await connect();
  return new Promise((resolve, reject) => {
    const transaction = d.transaction("workspace", "readwrite");
    const store = transaction.objectStore("workspace");
    const request = store.get("state");
    let next, error;
    request.onsuccess = () => {
      try {
        next = update(request.result);
        if (next !== request.result) store.put(next, "state");
      } catch (err) {
        error = err;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(next);
    transaction.onabort = () => reject(error || transaction.error || Error("Không thể lưu dữ liệu"));
  });
}
