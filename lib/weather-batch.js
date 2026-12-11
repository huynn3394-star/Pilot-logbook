import {createHash} from 'node:crypto';
// Only public observations, no account-specific data. Include stale/source status
// in versions, so a correction or failed upstream refresh cannot be hidden.
export function weatherVersion(r){
 const fields=[r.station,r.provider,r.metar,r.taf,r.sources?.metar,r.sources?.taf,r.productIssuedAt?.metar,r.productIssuedAt?.taf,Boolean(r.stale),Boolean(r.staleProducts?.metar),Boolean(r.staleProducts?.taf),r.error||''];
 return createHash('sha256').update(JSON.stringify(fields)).digest('hex').slice(0,24);
}
export async function weatherBatchResponse(weather,params){
 const stations=[...new Set((params.get('stations')||'').split(',').map(v=>v.toUpperCase()))];
 if(!stations.length||stations.length>40||stations.some(s=>!/^[A-Z]{4}$/.test(s)))throw Object.assign(Error('Tối đa 40 mã ICAO hợp lệ.'),{status:400});
 const known=new Map((params.get('known')||'').split(',').slice(0,40).map(v=>v.split(':')).filter(([s,v])=>stations.includes(s)&&/^[a-f0-9]{24}$/.test(v||'')));
 const reports={},versions={},errors={},unchanged=[];
 await Promise.all(stations.map(async station=>{
   try{
    const r=await weather.get(station,{force:params.get('refresh')==='1',poll:true});
    const version=weatherVersion(r);versions[station]=version;
    if(known.get(station)===version)unchanged.push(station);else reports[station]=r;
   }catch{errors[station]='Không cập nhật được nguồn thời tiết.';}
 }));
 return {reports,versions,errors,unchanged};
}
