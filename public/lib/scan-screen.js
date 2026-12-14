// Find the dark glass, not the surrounding keyboard. Compare several illumination levels.
export function findMCDUScreen(imageData,width,height){
 if(!imageData||imageData.length<width*height*4||width<80||height<80)return null;
 const count=width*height,queue=new Int32Array(count),greenMask=new Uint8Array(count);
 for(let i=0;i<count;i++){const p=i*4,r=imageData[p],g=imageData[p+1],b=imageData[p+2];greenMask[i]=g>95&&g>r*1.11&&g>b*1.08&&g-r>16&&g-b>12?1:0;}
 let best=null;
 for(const threshold of [70,83,105]){
  const seen=new Uint8Array(count);
  const dark=i=>Math.max(imageData[i*4],imageData[i*4+1],imageData[i*4+2])<threshold;
  for(let start=0;start<count;start++){
   if(seen[start])continue;seen[start]=1;if(!dark(start))continue;
   let head=0,tail=1,minX=width,maxX=0,minY=height,maxY=0;queue[0]=start;
   while(head<tail){
    const i=queue[head++],x=i%width,y=Math.floor(i/width);
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    for(const n of [x?i-1:-1,x+1<width?i+1:-1,y?i-width:-1,y+1<height?i+width:-1])if(n>=0&&!seen[n]){seen[n]=1;if(dark(n))queue[tail++]=n;}
   }
   const w=maxX-minX+1,h=maxY-minY+1,area=w*h;
   if(tail<count*.012||w<width*.14||h<height*.10||area<count*.025||area>count*.92||w/h<.65||w/h>2.8||tail/area<.25)continue;
   let green=0;const rowCounts=new Uint32Array(h);
   for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)if(greenMask[y*width+x]){green++;rowCounts[y-minY]++;}
   const density=green/area;if(density<.004||green<30)continue;
   const activeRows=rowCounts.filter(n=>n>=Math.max(2,w*.012)).length;
   if(activeRows<h*.06)continue;
   // Rank by green glyph density rather than the area of the black hardware.
   const score=green*Math.pow(density,.25)*(0.9+Math.min(.1,activeRows/h));
   if(!best||score>best.score)best={score,minX,maxX,minY,maxY};
  }
 }
 if(!best)return null;
 const padX=Math.max(3,(best.maxX-best.minX)*.018),padY=Math.max(3,(best.maxY-best.minY)*.018);
 const x=Math.max(0,best.minX-padX),y=Math.max(0,best.minY-padY);
 const x2=Math.min(width,best.maxX+1+padX),y2=Math.min(height,best.maxY+1+padY);
 return {x:x/width,y:y/height,width:(x2-x)/width,height:(y2-y)/height};
}
export function validScanCrop(value){
 return !!value&&['x','y','width','height'].every(k=>Number.isFinite(value[k]))&&value.x>=0&&value.y>=0&&value.width>=.08&&value.height>=.08&&value.x+value.width<=1.001&&value.y+value.height<=1.001;
}
