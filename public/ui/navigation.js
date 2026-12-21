/** Shared Avilog destinations. No account, quiz or logbook persistence. */
export const navigationItems=[['home','home','Home'],['schedule','route','Briefing'],['logbook','plane','Logbook'],['atpl','book','Ôn thi'],['weather','cloud','Thời tiết'],['crew','people','Crew Book'],['statistics','stats','Dashboard'],['settings','settings','Settings']];
const paths={home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',plane:'M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5Z',calendar:'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z',book:'M3 3h7a3 3 0 0 1 3 3v15a4 4 0 0 0-4-2H3Z M13 6a3 3 0 0 1 3-3h5v16h-5',cloud:'M5 17a5 5 0 0 1 0-10 7 7 0 0 1 13-1 5 5 0 0 1 1 11H5',people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',stats:'M3 3v18h18 M7 14v3 M12 9v8 M17 5v12',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',plus:'M12 5v14 M5 12h14',more:'M5 12h.01 M12 12h.01 M19 12h.01',route:'M6 3v12a3 3 0 0 0 6 0V9a3 3 0 0 1 6 0v12'};
export const navigationIcon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.plane}"/></svg>`;
export function destinationURL(tab){if(!navigationItems.some(([id])=>id===tab))throw Error('Unknown Avilog destination');return tab==='atpl'?'/atpl/':'/?tab='+tab;}
export function renderNavigation({active,icon=navigationIcon,links=false,count}={}){return navigationItems.map(([id,ico,title])=>{
 const tag=links?'a':'button',action=links?`href="${destinationURL(id)}"`:`data-action="tab"`;
 return `<${tag} ${action} data-tab="${id}" title="${title}" class="${active===id?'active':''}" ${active===id?'aria-current="page"':''}>${['plane','route','home'].includes(ico)?navigationIcon(ico):icon(ico)}<span>${title}</span>${id==='schedule'&&count!==undefined?`<span class="num">${String(count).padStart(2,'0')}</span>`:''}</${tag}>`;
}).join('');}
export function renderBottomNavigation({active,icon=navigationIcon,links=false}={}){
 const tag=links?'a':'button';
 const item=(graphic,title)=>`<span class="mobile-dock-icon">${graphic}</span><span>${title}</span>`;
 const destination=(id,ico,title)=>`<${tag} ${links?`href="${destinationURL(id)}"`:'type="button" data-action="tab"'} data-tab="${id}" ${active===id?'class="active" aria-current="page"':''}>${item(navigationIcon(ico),title)}</${tag}>`;
 return `<nav class="bottom-nav" data-mobile-dock aria-label="Điều hướng mobile">
  ${destination('schedule','route','Briefing')}
  ${destination('logbook','plane','Logbook')}
  <${tag} class="nv-floating-add" ${links?'href="/?tab=logbook&compose=flight"':'type="button" data-action="add"'} aria-label="Thêm chuyến bay">${item(icon('plus'),'Thêm')}</${tag}>
  ${destination('weather','cloud','Thời tiết')}
  <button type="button" ${links?'data-study-more':'data-action="navy-more"'} class="${['home','atpl','crew','statistics','settings'].includes(active)?'active':''}" aria-haspopup="dialog" aria-label="Khác · Điều hướng">${item(navigationIcon('more'),'Khác')}</button>
 </nav>`;
}

/** One rail for workspace and study; only navigation actions differ. */
export function renderSidebar({active,links=false}={}){
 const tag=links?'a':'button';
 const brandAction=links?'href="/?tab=logbook"':'type="button" data-action="tab" data-tab="logbook"';
 const addAction=links?'href="/?tab=logbook&compose=flight"':'type="button" data-action="add"';
 return `<aside class="sidebar avilog-rail${links?' study-sidebar':''}"><${tag} ${brandAction} class="avilog-rail-brand" aria-label="AviLog · về Logbook"><span class="brandmark"><img src="/icon.svg" alt="" width="24" height="24" class="avilog-brand-icon" aria-hidden="true"></span><span>AviLog</span></${tag}><nav class="nav" aria-label="Điều hướng">${renderNavigation({active,links})}</nav><${tag} ${addAction} class="avilog-rail-add ${links?'study-sidebar-add':'w5-sidebar-add'}" aria-label="Thêm chuyến bay">${navigationIcon('plus')}</${tag}></aside>`;
}
