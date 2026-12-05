(() => {
'use strict';
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s));
const groupId=id=>{const m=String(id).normalize('NFKC').trim().toUpperCase().match(/^(\d+)([A-Z]*)$/);return m?String(Number(m[1])):String(id)};
const suffix=id=>String(id).normalize('NFKC').trim().toUpperCase().match(/^\d+([A-Z]*)$/)?.[1]||'';
function childCycles(r={}){
 const out=[];let open=null;const seen=new Set();
 for(const h of Array.isArray(r.history)?r.history:[]){
  if(!validDate(h.start))continue;
  const sig=JSON.stringify([h.start,h.end||'',h.returned||'',h.person||'']);if(seen.has(sig))continue;seen.add(sig);
  if(!open)open={start:h.start,person:String(h.person||''),end:''};
  else if(!open.person&&h.person)open.person=String(h.person);
  if(validDate(h.end)&&h.end>=open.start){open.end=h.end;out.push(open);open=null;}
  else if(validDate(h.returned)){/* retain original start and person until completion */}
 }
 if(validDate(r.start)&&(r.phase==='started'||r.partialReturn||(r.phase==='reserved'&&open))){
  if(!open)open={start:r.start,person:String(r.person||''),end:''};
  else if(!open.person&&r.person)open.person=String(r.person);
 }else if(validDate(r.start)&&validDate(r.end)&&r.end>=r.start&&!out.some(x=>x.start===r.start&&x.end===r.end)){
  if(!open)open={start:r.start,person:String(r.person||''),end:''};open.end=r.end;out.push(open);open=null;
 }
 if(open)out.push(open);
 return out;
}
function build(areas,usage,year){
 if(!Number.isInteger(year)||year<2000||year>2100)throw Error('奉仕年度を確認してください');
 const from=(year-1)+'-09-01',until=year+'-09-01',groups=new Map();
 for(const a of areas){const id=String(a.id),g=groupId(id);if(!groups.has(g))groups.set(g,[]);if(!groups.get(g).includes(id))groups.get(g).push(id);}
 const rows=[];
 for(const [number,ids] of [...groups].sort((a,b)=>a[0].localeCompare(b[0],'ja',{numeric:true}))){
  ids.sort((a,b)=>suffix(a).localeCompare(suffix(b),'ja',{numeric:true}));
  const aIndex=Math.max(0,ids.findIndex(id=>suffix(id)==='A'));const histories=ids.map(id=>childCycles(usage[id]));
  const cycles=[];for(let i=0;i<Math.min(...histories.map(x=>x.length));i++){
   const items=histories.map(x=>x[i]),start=items.map(x=>x.start).sort().at(-1),end=items.every(x=>x.end)?items.map(x=>x.end).sort().at(-1):'';
   cycles.push({start,end,person:items[aIndex].person});if(!end)break;
  }
  let previous=cycles.filter(x=>x.end&&x.end<from).map(x=>x.end).sort().at(-1)||'';
  const shown=cycles.filter(x=>x.start<until&&(!x.end||x.end>=from)).map(x=>({...x,end:x.end&&x.end<until?x.end:''}));
  if(!shown.length)rows.push({number,previous,cycles:[]});
  else for(let i=0;i<shown.length;i+=4){const part=shown.slice(i,i+4);rows.push({number,previous,cycles:part});previous=part.at(-1)?.end||previous;}
 }
 return rows;
}
function script(src,ready){if(ready())return Promise.resolve();return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=()=>ready()?resolve():reject(Error('PDFライブラリを読み込めません'));s.onerror=()=>reject(Error('PDFライブラリを読み込めません'));document.head.append(s);});}
async function pdf(rows,year){
 await script('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',()=>window.PDFLib);
 if(!window.S13_TEMPLATE_BASE64)throw Error('S-13の原紙を読み込めません');
 const template=await PDFLib.PDFDocument.load(Uint8Array.from(atob(window.S13_TEMPLATE_BASE64),c=>c.charCodeAt(0)));
 const doc=await PDFLib.PDFDocument.create();
 for(let offset=0;offset<Math.max(1,rows.length);offset+=20){
  const [page]=await doc.copyPages(template,[0]);doc.addPage(page);const {width,height}=page.getSize();
  const scale=3,canvas=document.createElement('canvas');canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.fillStyle='#000';ctx.textAlign='center';ctx.textBaseline='middle';
  function cell(value,x,y,w,size=9){if(!value)return;ctx.font=size+'px "Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif';ctx.fillText(String(value),x,y,w-4);}
  cell(year,130,84,73,11);
  rows.slice(offset,offset+20).forEach((r,i)=>{const y=160.4+i*31.34;cell(r.number,51.3,y,33);cell(r.previous,100.4,y,60,8);
    r.cycles.forEach((v,j)=>{const cx=186.5+j*106.73;cell(v.person,cx,y-6.7,103,9);cell(v.start,cx-26.7,y+8.6,52,8);cell(v.end,cx+26.7,y+8.6,52,8);});});
  const png=await doc.embedPng(await new Promise((resolve,reject)=>canvas.toBlob(b=>b?b.arrayBuffer().then(resolve,reject):reject(Error('PDF文字の描画に失敗')),'image/png')));
  page.drawImage(png,{x:0,y:0,width,height});
 }
 return doc.save();
}
window.TerritoryS13={build,pdf};
})();