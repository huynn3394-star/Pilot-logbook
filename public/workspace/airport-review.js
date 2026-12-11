// Horizontal schematic only. Markings do not describe the actual runway layout.
export function runwayGraphic(r,esc){
 const meters=v=>typeof v==='number'&&Number.isFinite(v)&&v>0?Math.round(v*0.3048)+' m':'—';
 const parts=String(r.ends||'').split('/');
 const left=r.leIdent??parts[0]??'',right=r.heIdent??parts[1]??'';
 const a=esc(left||'—'),b=esc(right||'—'),length=esc(meters(r.lengthFt));
 const label=esc('Runway '+(left||'unknown')+' / '+(right||'unknown')+', length '+meters(r.lengthFt)+', width '+meters(r.widthFt)+(r.surface?', '+r.surface:'')+'; illustrative, not to scale');
 const thresholds=Array.from({length:8},(_,i)=>'<rect x="14" y="'+(12+i*6.5)+'" width="15" height="3.5" fill="#fff"/><rect x="311" y="'+(12+i*6.5)+'" width="15" height="3.5" fill="#fff"/>').join('');
 const dashes=[80,100,120,208,228,248].map(x=>'<rect x="'+x+'" y="36" width="12" height="2" fill="#fff"/>').join('');
 const aim=[74,255].map(x=>'<rect x="'+x+'" y="17" width="11" height="5" fill="#fff"/><rect x="'+x+'" y="52" width="11" height="5" fill="#fff"/>').join('');
 const text=(x,size,value)=>'<text x="'+x+'" y="44" font-family="system-ui,sans-serif" font-size="'+size+'" font-weight="700" text-anchor="middle" fill="#fff">'+value+'</text>';
 return '<figure style="margin:8px 0 12px"><svg role="img" aria-label="'+label+'" viewBox="0 0 340 74" style="display:block;width:100%;max-width:560px;height:auto;margin:auto" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="332" height="66" rx="3" fill="#30343b"/><rect x="8" y="8" width="324" height="58" rx="1" fill="none" stroke="#e5e7eb" stroke-width="1"/>'+thresholds+dashes+aim+text(51,18,a)+text(170,16,length)+text(289,18,b)+'</svg><figcaption style="text-align:center;font-size:12px;margin-top:3px">'+esc(meters(r.widthFt))+(r.surface?' · '+esc(r.surface):'')+'</figcaption></figure>';
}
export function airportReviewHTML(station,state,esc){
 const wrap=html=>'<section class="weather-product" style="margin-top:12px;padding-top:12px"><h3>Airport Quick Review</h3><small style="display:block;margin-bottom:8px">Reference only · Verify with current mLido / AIP. Not for navigation or performance.</small>'+html+'</section>';
 if(!state)return wrap('<small>Đang tải thông tin sân bay…</small>');
 if(state.error)return wrap('<small>'+esc(state.error)+'</small>');
 const a=state.data,show=v=>v==null||v===''?'—':esc(v);
 const row=(k,v)=>'<div style="display:flex;justify-content:space-between;gap:12px;padding:3px 0;overflow-wrap:anywhere"><span>'+esc(k)+'</span><strong style="text-align:right">'+v+'</strong></div>';
 const runway=a.runways.map(r=>runwayGraphic(r,esc)).join('');
 const freqs=a.frequencies.map(f=>row([f.type,f.description].filter(Boolean).join(' · '),show(f.mhz)+' MHz')).join('');
 return wrap('<strong>'+show(a.name)+'</strong><small style="display:block">'+esc(station)+(a.iata?' / '+esc(a.iata):'')+(a.country?' · '+esc(a.country):'')+'</small>'+row('Elevation',a.elevationFt==null?'—':show(a.elevationFt)+' ft')+'<h4 style="margin:10px 0 4px">Runways</h4>'+(runway?runway+'<small style="display:block;text-align:center">Illustrative · Not to scale</small>':'<small>Chưa có dữ liệu</small>')+'<h4 style="margin:10px 0 4px">Frequencies</h4>'+(freqs||'<small>Chưa có dữ liệu</small>')+'<small style="display:block;margin-top:8px"><a href="https://ourairports.com/data/" target="_blank" rel="noopener noreferrer">OurAirports</a> · Retrieved '+esc(a.fetchedAt.slice(0,16).replace('T',' '))+' UTC'+(a.stale?' · STALE SNAPSHOT':'')+'</small>');
}
