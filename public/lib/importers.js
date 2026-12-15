import { readA320Scan } from "./a320-scan.js";
import { findMCDUScreen, validScanCrop } from "./scan-screen.js";
export async function extractPDF(file, onProgress = () => {}) {
  if (file.size > 20 * 1024 * 1024) throw Error("PDF tối đa 20 MB");
  const pdfjs = await import("/vendor/pdfjs/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/build/pdf.worker.mjs";
  const task = pdfjs.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    enableScripting: false,
  });
  let text = "";
  try {
    const doc = await task.promise;
    if (doc.numPages > 60)
      throw Error("PDF tối đa 60 trang. Chọn roster theo tháng.");
    for (let n = 1; n <= doc.numPages; n++) {
      onProgress(`Đang đọc trang ${n}/${doc.numPages}`);
      const p = await doc.getPage(n),
        c = await p.getTextContent();
      let y = null;
      for (const i of c.items) {
        if (!("str" in i)) continue;
        if (y !== null && Math.abs(i.transform[5] - y) > 3) text += "\n";
        text += i.str + " ";
        y = i.transform[5];
      }
      text += "\n";
    }
  } finally {
    await task.destroy();
  }
  if (!text.trim())
    throw Error("PDF dạng scan chưa có chữ. Hãy nhập văn bản roster thủ công.");
  return text;
}
let script;
export async function extractImage(file, onProgress = () => {}, {family, crop, onRegion, mode='auto'} = {}) {
  if (file.size > 6 * 1024 * 1024) throw Error("Ảnh tối đa 6 MB");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("Dùng ảnh JPG, PNG hoặc WebP (HEIC cần đổi sang JPG).");
  if (mode === 'manual' && !validScanCrop(crop)) throw Error('Khoanh vùng màn hình đủ rộng trước khi đọc lại.');
  script ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/vendor/tesseract/tesseract.min.js";
    s.onload = resolve;
    s.onerror = () => {
      script = null;
      reject(Error("Không tải được OCR"));
    };
    document.head.append(s);
  });
  await script;
  const w = await window.Tesseract.createWorker("eng", 1, {
    workerPath: "/vendor/tesseract/worker.min.js",
    corePath: "/vendor/tesseract-core",
    logger: m => onProgress(m.status + " " + Math.round((m.progress || 0) * 100) + "%"),
  });
  try {
    if (family === 'A320') {
      let detectedCrop=null;
      const screen = mode==='full' ? null : await a320Screen(file, {crop,manual:mode==='manual',onRegion:r=>{detectedCrop=r;onRegion?.(r);}});
      const score=s=>(s.flightNo?15:0)+(s.dep&&s.dest?25:0)+Object.keys(s.clocks).length*10+s.verified*25-s.mismatch*30+(s.screenDate?8:0)-(s.warnings.length*2);
      const complete=s=>!!s.flightNo&&!!s.dep&&!!s.dest&&Object.keys(s.clocks).length===4&&s.mismatch===0&&(!(s.statusPage||s.fltLogPage)||s.verified===2)&&(!s.fltLogPage||!!s.screenDay);
      if(screen){
        await w.setParameters({tessedit_pageseg_mode:'6'});
        const first=(await w.recognize(screen)).data.text;
        let best=first,bestScan=readA320Scan(first);
        const consider=text=>{const scan=readA320Scan(text);if(score(scan)>score(bestScan)){best=text;bestScan=scan;}return scan;};
        if(complete(bestScan))return best;
        if(validScanCrop(detectedCrop)){
          onProgress('Đọc lại màn hình với tương phản cao…');
          const alternate=await a320Screen(file,{crop:detectedCrop,manual:true,refine:false,glareReduced:true});
          let alternativeScan=null,second='';
          if(alternate){
            await w.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 /:-<>*'});
            second=(await w.recognize(alternate)).data.text;alternativeScan=consider(second);
            await w.setParameters({tessedit_char_whitelist:''});
          }
          if(complete(bestScan))return best;
          // Only use fixed row positions on a recognized AOC OOOI STATUS page.
          const statusText=[first,second].filter(t=>readA320Scan(t).statusPage).sort((a,b)=>score(readA320Scan(b))-score(readA320Scan(a)))[0];
          if(statusText){
            onProgress('AOC OOOI · đọc riêng 6 vùng giờ màu xanh…');
            const cells=await a320StatusCells(file,detectedCrop);
            if(cells){
              await w.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 '});
              const rawCells=(await w.recognize(cells)).data.text;
              await w.setParameters({tessedit_char_whitelist:''});
              // Keep just the metadata prefix from the screen, not its competing clock values.
              const lines=statusText.split('\n'),cut=lines.findIndex(l=>/^\s*(?:[O0]UT|[O0]FF|IN|[O0]N|BLOCK|FLIGHT(?!\s+ID))\b/i.test(l));
              const metadata=lines.slice(0,cut>=0?cut:Math.min(7,lines.length)).join('\n');
              const candidate=metadata+'\n'+rawCells;
              const cellScan=readA320Scan(candidate);
              // Never accept a weaker reading simply because it contains more plausible-looking digits.
              if(cellScan.verified>0)consider(candidate);
            }
          }
        }
        if(complete(bestScan)||mode==='manual')return best;
        onProgress('Kiểm tra thêm ảnh gốc…');
        await w.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:''});
        consider((await w.recognize(file)).data.text);
        return best;
      }
      if(mode==='manual')throw Error('Không tạo được vùng ảnh để OCR. Khoanh lại rồi thử.');
      onProgress('Không xác định chắc chắn khung màn hình; đọc toàn ảnh để bạn kiểm tra.');
    }
    if (family === 'E190' && mode !== 'full') {
      const screen = await e190Screen(file);
      if(screen){await w.setParameters({tessedit_pageseg_mode:'6'});const text=(await w.recognize(screen)).data.text;if(/\b(?:OUT|0UT|OFF|ON|IN)\b/i.test(text))return text;}
    }
    return (await w.recognize(file)).data.text;
  } finally {
    await w.terminate();
  }
}

// Work on the original pixels, never modify the attached evidence photo.
async function a320Screen(file,{crop,manual,onRegion,glareReduced=false,refine=true}={}){
  const image=await createImageBitmap(file);
  try {
    let rectangle=crop;
    if(!manual||refine){
      const region=manual&&validScanCrop(crop)?crop:{x:0,y:0,width:1,height:1};
      const rw=image.width*region.width,rh=image.height*region.height;
      const scale=Math.min(1,900/Math.max(rw,rh));
      const width=Math.max(1,Math.round(rw*scale)),height=Math.max(1,Math.round(rh*scale));
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      if(!ctx)return null;
      ctx.drawImage(image,region.x*image.width,region.y*image.height,rw,rh,0,0,width,height);
      const inner=findMCDUScreen(ctx.getImageData(0,0,width,height).data,width,height);
      if(inner)rectangle={x:region.x+inner.x*region.width,y:region.y+inner.y*region.height,width:inner.width*region.width,height:inner.height*region.height};
      else if(!manual)rectangle=null;
    }
    onRegion?.(rectangle||null);
    if(!validScanCrop(rectangle))return null;
    const sx=Math.round(rectangle.x*image.width),sy=Math.round(rectangle.y*image.height),
      sw=Math.min(image.width-sx,Math.round(rectangle.width*image.width)),
      sh=Math.min(image.height-sy,Math.round(rectangle.height*image.height));
    if(sw<50||sh<50)return null;
    const factor=Math.min(4,1600/Math.max(sw,sh));
    const result=document.createElement('canvas');result.width=Math.round(sw*factor);result.height=Math.round(sh*factor);
    const c=result.getContext('2d',{willReadFrequently:true});
    if(!c)return null;
    c.drawImage(image,sx,sy,sw,sh,0,0,result.width,result.height);
    const data=c.getImageData(0,0,result.width,result.height);
    for(let p=0;p<data.data.length;p+=4){
      const r=data.data[p],g=data.data[p+1],b=data.data[p+2];
      // Green display characters and pale labels survive; blue specular reflections are attenuated.
      const light=glareReduced?Math.max(0,g-2.5*Math.max(0,b-g)):Math.max(r,g,b);
      const pixel=255-Math.max(0,Math.min(255,(light-(glareReduced?125:65))*255/(glareReduced?100:130)));
      data.data[p]=data.data[p+1]=data.data[p+2]=pixel;
    }
    c.putImageData(data,0,0);
    return result;
  } finally {
    image.close();
  }
}
// Map only the time rows on a recognized AOC OOOI STATUS page.
// Synthetic row headings label cropped pixels; the clock digits are always OCR of the original photo.
async function a320StatusCells(file,crop){
 if(!validScanCrop(crop))return null;
 const image=await createImageBitmap(file);
 try{
  const w=image.width*crop.width,h=image.height*crop.height;
  if(w<160||h<150||w/h<.75||w/h>1.6)return null;
  const result=document.createElement('canvas');result.width=850;result.height=870;
  const ctx=result.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,850,870);
  const cells=[['OUT',.035,.30,.43,.505],['OFF',.70,.995,.43,.505],['IN',.035,.30,.55,.635],['ON',.70,.995,.55,.635],['BLOCK',.035,.30,.685,.765],['FLIGHT',.70,.995,.685,.765]];
  for(let i=0;i<cells.length;i++){
   const [label,x0,x1,y0,y1]=cells[i],cw=(x1-x0)*w,ch=(y1-y0)*h;
   const factor=Math.min(480/cw,132/ch);
   const cell=document.createElement('canvas');cell.width=Math.max(1,Math.round(cw*factor));cell.height=Math.max(1,Math.round(ch*factor));
   const cc=cell.getContext('2d',{willReadFrequently:true});if(!cc)return null;
   cc.drawImage(image,crop.x*image.width+x0*w,crop.y*image.height+y0*h,cw,ch,0,0,cell.width,cell.height);
   const data=cc.getImageData(0,0,cell.width,cell.height);
   for(let j=0;j<data.data.length;j+=4){
    const r=data.data[j],g=data.data[j+1],b=data.data[j+2],light=g-r>28&&g-b>18?g:0;
    const v=255-Math.max(0,Math.min(255,(light-145)*255/90));
    data.data[j]=data.data[j+1]=data.data[j+2]=v;
   }
   cc.putImageData(data,0,0);
   ctx.fillStyle='#000';ctx.font='55px monospace';ctx.textBaseline='middle';ctx.fillText(label,15,i*145+72);
   ctx.drawImage(cell,330,i*145+(145-cell.height)/2);
  }
  return result;
 }finally{image.close();}
}
export function asDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

// Locate a dark display with green characters; do not assume a fixed photo crop.
async function e190Screen(file){
 const image=await createImageBitmap(file);try{
 const scale=Math.min(1,900/Math.max(image.width,image.height)),width=Math.round(image.width*scale),height=Math.round(image.height*scale),canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,width,height);const pixels=ctx.getImageData(0,0,width,height).data,seen=new Uint8Array(width*height),queue=new Int32Array(width*height),candidates=[];
 const dark=i=>Math.max(pixels[i*4],pixels[i*4+1],pixels[i*4+2])<85;
 for(let start=0;start<seen.length;start++){if(seen[start]||!dark(start))continue;let count=0,head=0,tail=1,minX=width,maxX=0,minY=height,maxY=0;queue[0]=start;seen[start]=1;while(head<tail){const i=queue[head++],x=i%width,y=Math.floor(i/width);count++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);for(const n of[x?i-1:-1,x<width-1?i+1:-1,y?i-width:-1,y<height-1?i+width:-1])if(n>=0&&!seen[n]&&dark(n)){seen[n]=1;queue[tail++]=n;}}
 const w=maxX-minX+1,h=maxY-minY+1,area=w*h;if(w<width*.15||h<height*.08||w/h<.8||w/h>2.6||area<width*height*.025||count/area<.45)continue;
 let green=0;for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const i=(y*width+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];if(g>100&&g>r*1.08&&g>b*1.1)green++;}if(green/area>.003)candidates.push({x:minX,y:minY,w,h,score:green});
 }
 const best=candidates.sort((a,b)=>b.score-a.score)[0];if(!best)return null;
 const crop=document.createElement('canvas');crop.width=best.w*4;crop.height=best.h*4;const c=crop.getContext('2d');c.drawImage(canvas,best.x,best.y,best.w,best.h,0,0,crop.width,crop.height);const data=c.getImageData(0,0,crop.width,crop.height);for(let i=0;i<data.data.length;i+=4){const light=Math.max(data.data[i],data.data[i+1],data.data[i+2]),v=255-Math.min(255,Math.max(0,(light-45)*255/160));data.data[i]=data.data[i+1]=data.data[i+2]=v;}c.putImageData(data,0,0);return crop;
 }finally{image.close();}
}
