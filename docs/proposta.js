"use strict";
const q=s=>document.querySelector(s),qa=s=>Array.from(document.querySelectorAll(s));
const hours=m=>Math.floor(m/60)+"h"+(m%60?String(m%60).padStart(2,"0"):"");
qa("[data-lessons]").forEach(b=>b.addEventListener("click",()=>{const n=Number(b.dataset.lessons);qa("[data-lessons]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));q("#total").textContent=hours(n*50);q("#lecture").textContent=hours(n*30);q("#dialog").textContent=hours(n*20);q("#scenario-note").textContent=n===300?"300 aulas: 275 unidades e 25 encontros de integração.":"275 aulas: uma aula por unidade, sem encontros adicionais.";}));
if (q("#matriz")) {
const norm=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const details=qa(".axis-detail");const filters=[q("#search"),q("#axis-filter"),q("#cert-filter")];
function filter(){const term=norm(filters[0].value.trim()),axis=filters[1].value,cert=filters[2].value;let n=0,groups=0;const active=Boolean(term||axis||cert);details.forEach(d=>{let count=0;d.querySelectorAll("[data-unit]").forEach(row=>{const ok=(!axis||d.dataset.axis===axis)&&(!cert||row.dataset.certified===cert)&&(!term||norm(row.textContent).includes(term));row.hidden=!ok;if(ok)count++;});d.hidden=!count;if(count){groups++;n+=count;if(active)d.open=true;}});q("#results").textContent=n+" "+(n===1?"unidade encontrada":"unidades encontradas")+" · "+groups+" "+(groups===1?"eixo":"eixos");}
filters.forEach(el=>el.addEventListener(el.tagName==="INPUT"?"input":"change",filter));
q("#reset").addEventListener("click",()=>{filters.forEach(el=>el.value="");filter();details.forEach(d=>d.open=false);});
q("#expand").addEventListener("click",()=>details.forEach(d=>{if(!d.hidden)d.open=true;}));q("#collapse").addEventListener("click",()=>details.forEach(d=>d.open=false));

q("#csv").addEventListener("click",()=>{const rows=[["Eixo","Unidade","Título","Status no portal"]];details.forEach(d=>{if(d.hidden)return;const axis=d.querySelector("summary strong").textContent;d.querySelectorAll("[data-unit]").forEach(r=>{if(!r.hidden)rows.push([axis,...Array.from(r.cells,c=>c.textContent.trim())]);});});const csv="\ufeff"+rows.map(r=>r.map(v=>'"'+v.replace(/"/g,'""')+'"').join(";")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="matriz-pastoral.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
const selectedAxis = new URLSearchParams(location.search).get("eixo");
if (selectedAxis !== null && Array.from(filters[1].options).some(option => option.value === selectedAxis && option.value !== "")) {
  filters[1].value = selectedAxis;
  filter();
}
}
q("#print")?.addEventListener("click",()=>{const details=qa(".axis-detail"), previous=details.map(d=>d.open);details.forEach(d=>{if(!d.hidden)d.open=true;});window.print();details.forEach((d,i)=>d.open=previous[i]);});
