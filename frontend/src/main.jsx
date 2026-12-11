import React,{useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import "./style.css";

const metrics=[
 {key:"temperature",label:"Ambient temperature",unit:"°C",color:"#e39a50"},
 {key:"humidity",label:"Relative humidity",unit:"%",color:"#58b4dd"},
 {key:"voltage",label:"Panel voltage",unit:"V",color:"#f5c95b"},
 {key:"current",label:"Panel current",unit:"A",color:"#65c5a5"},
 {key:"power",label:"DC power",unit:"W",color:"#b1a4e7"},
 {key:"rssi",label:"Wi-Fi RSSI",unit:"dBm",color:"#91a6ba"}
];
const format=(v,d=2)=>typeof v==="number"&&Number.isFinite(v)?v.toFixed(d):"—";
function Trend({rows,metric}){
 const vals=rows.map(r=>r[metric.key]);
 const finite=vals.filter(Number.isFinite);
 if(!finite.length)return <p className="empty">No valid samples yet.</p>;
 const min=Math.min(...finite),max=Math.max(...finite);
 const pad=Math.max((max-min)*.12,0.1);
 const lo=min-pad,hi=max+pad;
 const first=Date.parse(rows[0].createdAt),last=Date.parse(rows.at(-1).createdAt);
 const point=(v,i)=>{const x=48+260*(last === first ? 0.5 : (Date.parse(rows[i].createdAt)-first)/(last-first));return [x,12+102*(hi-v)/(hi-lo)];};
 let active=false,path="";
 vals.forEach((v,i)=>{if(!Number.isFinite(v)){active=false;return;}path+=(active?"L":"M")+point(v,i).join(" ")+" ";active=true;});
 return <svg role="img" aria-label={metric.label+" trend"} viewBox="0 0 320 145">
 {[0,1,2].map(i=><g key={i}><line x1="48" x2="308" y1={12+i*51} y2={12+i*51} stroke="#31433e"/><text x="43" y={16+i*51} textAnchor="end">{format(hi-i*(hi-lo)/2,1)}</text></g>)}
 <path d={path} stroke={metric.color} strokeWidth="2" fill="none" strokeLinejoin="round"/>
 {vals.map((v,i)=>Number.isFinite(v)&&<circle key={i} cx={point(v,i)[0]} cy={point(v,i)[1]} r={rows.length>50?1:2.2} fill={metric.color}/>)}
 <text x="48" y="138">{new Date(first).toLocaleTimeString()}</text><text x="308" y="138" textAnchor="end">{new Date(last).toLocaleTimeString()}</text>
 </svg>;
}
function App(){
 const [device,setDevice]=useState("SOLAR_01"),[rows,setRows]=useState([]),[error,setError]=useState(""),[now,setNow]=useState(Date.now());
 useEffect(()=>{
  let stopped=false,busy=false;
  const controller=new AbortController();
  setRows([]);setError("");
  async function refresh(){
   if(busy)return;busy=true;
   try{
    const response=await fetch("https://solarmonitor-15nt.onrender.com/api/readings?limit=120&deviceId="+device,{signal:controller.signal,cache:"no-store"});
    if(!response.ok)throw new Error("API returned "+response.status);
    const data=await response.json();
    if(!stopped){setRows(data);setError("");setNow(Date.now());}
   }catch(e){if(!stopped){setError(e.message);setNow(Date.now());}}finally{busy=false;}
  }
  refresh();const id=setInterval(refresh,5000);
  return()=>{stopped=true;clearInterval(id);controller.abort();};
 },[device]);
 const latest=rows.at(-1);
 const live=latest&&!error&&now-Date.parse(latest.createdAt)<20000;
 function csv(){
  const keys=["createdAt","deviceId",...metrics.map(m=>m.key)];
  const text=[keys.join(","),...rows.map(r=>keys.map(k=>r[k]??"").join(","))].join("\n");
  const url=URL.createObjectURL(new Blob([text],{type:"text/csv"}));
  const a=document.createElement("a");a.href=url;a.download=device+"-readings.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <main>
 <header><div><p className="eyebrow">INSTRUMENTATION / REMOTE ACQUISITION</p><h1>Solar array monitor</h1><p className="sub">ESP32 · Wireless telemetry · 5-second refresh</p></div>
 <div className="controls"><label>Device <select value={device} onChange={e=>setDevice(e.target.value)}><option>SOLAR_01</option><option>SIMULATED_01</option></select></label><span className={live?"status online":"status"}>{live?"● LIVE":"○ "+(latest?"STALE":"NO DATA")}</span><button disabled={!rows.length} onClick={csv}>Export CSV</button></div></header>
 {error&&<p role="alert" className="error">Connection issue: {error}. Showing last available data.</p>}
 {device==="SIMULATED_01"&&<p className="notice">SIMULATED DATA — not measured from the solar panel.</p>}
 <p className="sub">Last server receipt: {latest?new Date(latest.createdAt).toLocaleString():"Waiting for device…"}</p>
 <section className="cards">{metrics.map(m=><article key={m.key} className="metric" style={{"--accent":m.color}}><span>{m.label}</span><strong>{format(latest?.[m.key],m.key==="rssi"?0:2)} <small>{m.unit}</small></strong></article>)}</section>
 <h2>Recent trends <small>Last {rows.length} readings</small></h2>
 <section className="trends">{metrics.slice(0,5).map(m=><article key={m.key}><h3>{m.label} <small>({m.unit})</small></h3><Trend rows={rows} metric={m}/></article>)}</section>
 <footer>Times indicate server reception, not sensor sampling during network outages. Missing readings are shown as —.</footer>
 </main>;
}
createRoot(document.getElementById("root")).render(<App/>);
