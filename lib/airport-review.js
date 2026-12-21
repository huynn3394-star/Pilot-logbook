// Community airport reference. Never use for navigation or performance.
const base='https://davidmegginson.github.io/ourairports-data/';
const AIRPORT_REVIEW_TTL_MS=10*24*60*60*1000;
export function csvRows(text){
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
 else if(!quoted&&(c===','||c==='\n'||c==='\r')){row.push(field);field='';if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;rows.push(row);row=[];}}else field+=c;}
 if(quoted)throw Error('Incomplete CSV');if(field||row.length){row.push(field);rows.push(row);}
 const header=rows.shift()?.map(s=>s.replace(/^\uFEFF/,''))||[];
 if(!header.length||!rows.length)throw Error('Empty CSV');
 return rows.filter(r=>r.length===header.length).map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]])));
}
const num=v=>v!=null&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
export function buildAirportIndex(airports,runways,frequencies){
 const index=new Map(),byId=new Map(),ambiguous=new Set();
 for(const a of airports){const code=a.icao_code||a.gps_code||a.ident;if(!/^[A-Z]{4}$/.test(code||'')||a.type==='closed')continue;
 if(index.has(code)){index.delete(code);ambiguous.add(code);}if(ambiguous.has(code))continue;
 const item={station:code,name:a.name,iata:a.iata_code||null,country:a.iso_country||null,elevationFt:num(a.elevation_ft),latitude:num(a.latitude_deg),longitude:num(a.longitude_deg),runways:[],frequencies:[]};
 index.set(code,item);byId.set(a.id,item);}
 for(const r of runways){const a=byId.get(r.airport_ref);if(!a||r.closed!=='0')continue;a.runways.push({ends:[r.le_ident,r.he_ident].filter(Boolean).join('/'),leIdent:r.le_ident||'',heIdent:r.he_ident||'',leHeadingTrue:num(r.le_heading_degT),heHeadingTrue:num(r.he_heading_degT),leLatitude:num(r.le_latitude_deg),leLongitude:num(r.le_longitude_deg),heLatitude:num(r.he_latitude_deg),heLongitude:num(r.he_longitude_deg),lengthFt:num(r.length_ft),widthFt:num(r.width_ft),surface:r.surface||null});}
 for(const f of frequencies){const a=byId.get(f.airport_ref);if(!a||num(f.frequency_mhz)===null)continue;a.frequencies.push({type:f.type||'',description:f.description||'',mhz:num(f.frequency_mhz)});}
 return index;
}
export class AirportReviewService{
 constructor({fetchImpl=globalThis.fetch,now=()=>Date.now()}={}){this.fetchImpl=fetchImpl;this.now=now;this.snapshot=null;this.pending=null;this.retryAt=0;}
 async load(){
 if(this.snapshot&&this.now()-this.snapshot.fetchedAt<AIRPORT_REVIEW_TTL_MS)return this.snapshot;
 if(this.pending)return this.pending;
 if(this.now()<this.retryAt){if(this.snapshot)return this.snapshot;throw Object.assign(Error('Airport source unavailable'),{status:503});}
 this.pending=(async()=>{try{
 const datasets=await Promise.all(['airports.csv','runways.csv','airport-frequencies.csv'].map(async name=>{const r=await this.fetchImpl(base+name,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Airport source HTTP '+r.status);return csvRows(await r.text());}));
 if(!datasets[0][0]?.id||!datasets[1][0]?.airport_ref||!datasets[2][0]?.airport_ref)throw Error('Invalid schema');
 const index=buildAirportIndex(...datasets);if(!index.size)throw Error('No airports');return this.snapshot={index,fetchedAt:this.now()};
 }catch{this.retryAt=this.now()+60000;if(this.snapshot)return this.snapshot;throw Object.assign(Error('Airport source unavailable'),{status:503});}finally{this.pending=null;}})();return this.pending;
 }
 async getMany(stations){
 if(!Array.isArray(stations)||!stations.length||stations.length>40||stations.some(s=>typeof s!=='string'||!/^[A-Z]{4}$/.test(s)))throw Object.assign(Error('Up to 40 ICAO codes required'),{status:400});
 const snapshot=await this.load(),reports={},missing=[];
 for(const station of new Set(stations)){const a=snapshot.index.get(station);if(!a){missing.push(station);continue;}reports[station]={...a,source:'https://ourairports.com/data/',fetchedAt:new Date(snapshot.fetchedAt).toISOString(),stale:this.now()-snapshot.fetchedAt>=AIRPORT_REVIEW_TTL_MS,awarenessOnly:true};}
 return {reports,missing};
 }
 async get(station){if(!/^[A-Z]{4}$/.test(station))throw Object.assign(Error('ICAO required'),{status:400});const s=await this.load(),a=s.index.get(station);if(!a)throw Object.assign(Error('Airport data not found'),{status:404});return {...a,source:'https://ourairports.com/data/',fetchedAt:new Date(s.fetchedAt).toISOString(),stale:this.now()-s.fetchedAt>=AIRPORT_REVIEW_TTL_MS,awarenessOnly:true};}
}
