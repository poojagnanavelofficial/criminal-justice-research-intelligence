import dataset from "./data.js";

const byId = id => document.getElementById(id);
const format = new Intl.NumberFormat("en-IN");
const percent = new Intl.NumberFormat("en-IN",{minimumFractionDigits:1,maximumFractionDigits:1});
const report = "https://www.ncrb.mha.gov.in/uploads/files/PSI-2024Ason15092026.pdf";
const sources = {
    "24-cap":{title:"Capacity and occupancy, 2024", where:"NCRB · Prison Statistics India 2024 · Table 1.2", url:report+"#page=58"},
    "24-status":{title:"Undertrial counts, 2024", where:"NCRB · Prison Statistics India 2024 · Table 2.1", url:report+"#page=85"},
    "24-types":{title:"Tamil Nadu by jail type", where:"NCRB · Prison Statistics India 2024 · Table 1.3", url:report+"#page=59"},
    "22-cap":{title:"Capacity and population, 2022", where:"Ministry of Home Affairs · Rajya Sabha question 1035 · Annexure II", url:"https://sansad.in/getFile/annex/265/AU1035_L1j2Jz.pdf?source=pqars"},
    "22-status":{title:"Undertrial counts, 2022", where:"Ministry of Home Affairs · Rajya Sabha question 1039 · Annexure", url:"https://www.mha.gov.in/MHA1/Par2017/pdfs/par2024-pdfs/RS04122024/1039.pdf"}
};
const southern = new Set([1,11,12,23,24,36]);
const types = dataset.tamilNaduTypes.filter(row=>row.capacity>0).map((row,index)=>({...row,id:"type-"+index,year:2024}));
const storageKey = "justice-research-desk-brief-v1";
const numbers = value => format.format(value);
const pct = value => percent.format(value)+"%";
const rate = (row,metric) => metric==="undertrial" ? 100*row.undertrials/row.population : 100*row.population/row.capacity;
const state = {year:2024, scope:"south", metric:"occupancy", id:23};
let saved = [];
try {
    const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(value)) saved = value.filter(note=>note?.key && sources[note.source] && typeof note.title==="string" && typeof note.fact==="string" && typeof note.calculation==="string");
} catch {}

function el(tag,text,className) {
    const element = document.createElement(tag);
    if (text!==undefined) element.textContent=text;
    if (className) element.className=className;
    return element;
}

function link(source,text) {
    const anchor=el("a",text??source.where,"source-ref");
    anchor.href=source.url;
    anchor.target="_blank";
    anchor.rel="noopener";
    return anchor;
}

function totals(rows,year) {
    const summary={name:"All India",id:"india",year,capacity:0,population:0,undertrials:0};
    for (const row of rows) for (const field of ["capacity","population","undertrials"]) summary[field]+=row[field];
    return summary;
}

function bar(value,max,withThreshold,style) {
    const track=el("span",undefined,style+(withThreshold?" threshold":""));
    track.setAttribute("aria-hidden","true");
    const fill=el("i",undefined,withThreshold&&value>100?"above":undefined);
    fill.style.setProperty("--size",`${value/max*100}%`);
    if (withThreshold) track.style.setProperty("--marker",`${100/max*100}%`);
    track.append(fill);
    return track;
}

function drawLead() {
    const row=dataset.rows.find(item=>item.id===23&&item.year===2024);
    const central=types.find(item=>item.name==="Central jails");
    const sub=types.find(item=>item.name==="Sub-jails");
    byId("leadText").textContent=`Tamil Nadu reported ${numbers(row.population)} people in prison and space for ${numbers(row.capacity)} at the end of 2024. Its central jails were full even though the statewide occupancy rate was ${pct(rate(row,"occupancy"))}.`;
    const groups=[[row,"All prisons"],[central,"Central jails"],[sub,"Sub-jails"]];
    const controls=groups.map(([record,label],index)=>{
        const value=rate(record,"occupancy");
        const control=el("button",undefined,"feature-choice");
        control.type="button";
        control.append(el("span",label),el("strong",pct(value)));
        control.addEventListener("click",()=>showGroup(index));
        return control;
    });
    const dots=Array.from({length:100},(_,index)=>{
        const dot=el("i",undefined,"occupancy-dot");
        dot.style.setProperty("--dot-delay",`${Math.floor(index/10)*22}ms`);
        return dot;
    });
    byId("occupancyDots").replaceChildren(...dots);
    byId("featurePlot").replaceChildren(...controls);
    function showGroup(index) {
        const [record,label]=groups[index];
        const value=rate(record,"occupancy");
        controls.forEach((control,i)=>control.setAttribute("aria-pressed",String(i===index)));
        dots.forEach((dot,i)=>dot.style.setProperty("--fill",`${Math.max(0,Math.min(1,value-i))*100}%`));
        byId("featureNote").replaceChildren(
            el("span",`${label} · ${numbers(record.population)} of ${numbers(record.capacity)} places occupied.`),
            link(sources[index===0?"24-cap":"24-types"],index===0?"NCRB Table 1.2":"NCRB Table 1.3"));
    }
    showGroup(0);
}

function config() {
    const typeView=state.scope==="types";
    const year=typeView?2024:state.year;
    const metric=typeView?"occupancy":state.metric;
    const full=dataset.rows.filter(row=>row.year===year);
    const india=totals(full,year);
    const rows=typeView?types:full.filter(row=>state.scope==="all"||southern.has(row.id));
    return {typeView,year,metric,rows,india};
}

function makeNote(row,c) {
    const {metric,typeView,year}=c;
    const under=metric==="undertrial";
    const numerator=under?row.undertrials:row.population;
    const denominator=under?row.population:row.capacity;
    const value=rate(row,metric);
    const measure=under?"Undertrial share":"Occupancy";
    const title=`${row.name} · ${measure.toLowerCase()} · ${year}`;
    const fact=under?`${numbers(numerator)} of ${numbers(denominator)} people in prison were recorded as undertrials.`:
        `${numbers(numerator)} people were in prison against a reported capacity of ${numbers(denominator)}.`;
    const calculation=`${numbers(numerator)} ÷ ${numbers(denominator)} × 100 = ${pct(value)}`;
    const source=typeView?"24-types":`${String(year).slice(2)}-${under?"status":"cap"}`;
    return {key:`${year}/${row.id}/${metric}`,title,fact,calculation,source};
}

function drawInspection(row,c) {
    const note=makeNote(row,c);
    byId("inspectionTitle").textContent=row.name;
    const detail=byId("inspection");
    const metric=c.metric==="undertrial"?"Undertrial share":"Occupancy";
    detail.replaceChildren(el("strong",pct(rate(row,c.metric)),"big"),el("p",`${metric} · 31 Dec ${c.year}`),
        el("p",note.fact),el("p",note.calculation,"calculation"));
    if (c.typeView) detail.append(el("p","Tamil Nadu overall: "+pct(rate(dataset.rows.find(item=>item.id===23&&item.year===2024),c.metric))+"."));
    else if (row.id!=="india") {
        const delta=rate(row,c.metric)-rate(c.india,c.metric);
        const comparison=Math.abs(delta)<.05?"About the same as the all-India rate.":`${percent.format(Math.abs(delta))} percentage points ${delta>0?"above":"below"} the all-India rate (${pct(rate(c.india,c.metric))}).`;
        detail.append(el("p",comparison));
    }
    detail.append(link(sources[note.source]));
    const pin=byId("pin");
    pin.disabled=saved.some(item=>item.key===note.key);
    pin.textContent=pin.disabled?"Saved to brief":"Save to brief";
    pin.onclick=()=>{
        saved.push(note);
        updateBrief();
        drawInspection(row,c);
        byId("openBrief").focus({preventScroll:true});
    };
}

function draw() {
    const c=config();
    const ranked=[...c.rows].sort((a,b)=>rate(b,c.metric)-rate(a,c.metric)||a.name.localeCompare(b.name));
    if (!c.typeView) ranked.push(c.india);
    if (!ranked.some(row=>row.id===state.id)) state.id=c.typeView?types[0].id:23;
    const ceiling=c.metric==="undertrial"?100:Math.max(120,Math.ceil(Math.max(...ranked.map(row=>rate(row,c.metric)))/20)*20);
    const buttons=ranked.map((row,index)=>{
        const value=rate(row,c.metric);
        const control=el("button",undefined,"plot-row");
        control.type="button";
        control.setAttribute("aria-pressed",String(row.id===state.id));
        control.setAttribute("aria-label",row.name+", "+pct(value));
        control.style.setProperty("--row-delay",`${Math.min(index,10)*24}ms`);
        control.append(el("span",row.name),bar(value,ceiling,c.metric==="occupancy","bar"),el("strong",pct(value)));
        control.addEventListener("click",()=>{
            state.id=row.id;
            buttons.forEach(button=>button.setAttribute("aria-pressed",String(button===control)));
            drawInspection(row,c);
            if (matchMedia("(max-width: 720px)").matches) byId("inspectionTitle").focus();
        });
        return control;
    });
    byId("year").disabled=c.typeView;
    byId("year").value=c.year;
    document.querySelectorAll("[name=metric]").forEach(input=>{
        input.disabled=c.typeView;
        input.checked=input.value===c.metric;
    });
    byId("csv").href=c.typeView?"tamil-nadu-jail-types.csv":"prison-snapshot.csv";
    byId("chartHint").textContent=c.typeView?"Tamil Nadu jail types with reported capacity. Dashed line marks 100% occupancy.":
        c.metric==="occupancy"?"Dashed line marks 100% of reported capacity. All India is shown as a reference.":"Share of people in prison recorded as undertrials. All India is shown as a reference.";
    byId("plot").replaceChildren(...buttons);
    drawInspection(ranked.find(row=>row.id===state.id),c);
}

function updateBrief() {
    try {localStorage.setItem(storageKey,JSON.stringify(saved));} catch {}
    byId("pinCount").textContent=saved.length;
    byId("downloadBrief").disabled=!saved.length;
    const items=saved.map(note=>{
        const item=el("li");
        const remove=el("button","Remove","secondary");
        remove.type="button";
        remove.setAttribute("aria-label","Remove "+note.title);
        remove.addEventListener("click",()=>{
            saved=saved.filter(entry=>entry.key!==note.key);
            updateBrief();
            draw();
            byId("closeBrief").focus();
        });
        item.append(el("strong",note.title),remove,el("p",note.calculation),link(sources[note.source]));
        return item;
    });
    byId("briefList").replaceChildren(...(items.length?items:[el("li","Choose a jurisdiction and save its evidence note to start a brief.","muted")]));
}
document.querySelectorAll("[name=metric]").forEach(input=>input.addEventListener("change",()=>{state.metric=input.value;draw();}));
byId("year").addEventListener("change",event=>{state.year=Number(event.target.value);draw();});
byId("scope").addEventListener("change",event=>{state.scope=event.target.value;draw();});
byId("openBrief").addEventListener("click",()=>{updateBrief();byId("briefDialog").showModal();});
byId("closeBrief").addEventListener("click",()=>byId("briefDialog").close());
byId("downloadBrief").addEventListener("click",()=>{
    const notes=saved.flatMap(note=>[`## ${note.title}`,note.fact,note.calculation,`Source: ${sources[note.source].where}\n${sources[note.source].url}`]);
    const text=["# Prison research brief",...notes,"These findings describe year-end snapshots. Aggregates may mask variation across facilities."].join("\n\n")+"\n";
    const url=URL.createObjectURL(new Blob([text],{type:"text/markdown;charset=utf-8"}));
    const anchor=el("a");
    anchor.href=url;anchor.download="prison-research-brief.md";anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
});
for (const source of Object.values(sources)) {
    const card=el("article");
    card.append(el("h3",source.title),el("p",source.where),link(source,"Open source table"));
    byId("sourceList").append(card);
}
drawLead();
updateBrief();
draw();
