export function airportReviewHTML(station,state,esc){
 const wrap=html=>'<section class="weather-product" style="margin-top:12px;padding-top:12px"><h3>Airport Quick Review</h3><small style="display:block;margin-bottom:8px">Reference only · Verify with current mLido / AIP. Not for navigation or performance.</small>'+html+'</section>';
 if(!state)return wrap('<small>Đang tải thông tin sân bay…</small>');
 if(state.error)return wrap('<small>'+esc(state.error)+'</small>');
 const a=state.data,show=v=>v==null||v===''?'—':esc(v),meters=v=>v==null?'—':esc(Math.round(v*0.3048))+' m';
 const row=(k,v)=>'<div style="display:flex;justify-content:space-between;gap:12px;padding:3px 0;overflow-wrap:anywhere"><span>'+esc(k)+'</span><strong style="text-align:right">'+v+'</strong></div>';
 const runway=a.runways.map(r=>row(r.ends||'RWY',meters(r.lengthFt)+' × '+meters(r.widthFt)+(r.surface?' · '+esc(r.surface):''))).join('');
 const freqs=a.frequencies.map(f=>row([f.type,f.description].filter(Boolean).join(' · '),show(f.mhz)+' MHz')).join('');
 return wrap('<strong>'+show(a.name)+'</strong><small style="display:block">'+esc(station)+(a.iata?' / '+esc(a.iata):'')+(a.country?' · '+esc(a.country):'')+'</small>'+row('Elevation',a.elevationFt==null?'—':show(a.elevationFt)+' ft')+'<h4 style="margin:10px 0 4px">Runways</h4>'+(runway||'<small>Chưa có dữ liệu</small>')+'<h4 style="margin:10px 0 4px">Frequencies</h4>'+(freqs||'<small>Chưa có dữ liệu</small>')+'<small style="display:block;margin-top:8px"><a href="https://ourairports.com/data/" target="_blank" rel="noopener noreferrer">OurAirports</a> · Retrieved '+esc(a.fetchedAt.slice(0,16).replace('T',' '))+' UTC'+(a.stale?' · STALE SNAPSHOT':'')+'</small>');
}
