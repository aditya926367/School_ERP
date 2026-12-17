import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Download, Printer } from "lucide-react";
import { downloadCsv } from "../../accountant/exportCsv";
import { buildReport, classes, modes, range, reports, type Books, type Report } from "./ledger";

export function Select({label, options, value, change}:{
  label:string; options:string[]; value:string; change:(next:string)=>void;
}) {
  return <select aria-label={label} value={value} onChange={e=>change(e.target.value)}>
    <option value="">{label}</option>
    {options.map(item=><option key={item}>{item}</option>)}
  </select>;
}

export function DataTable({columns, rows, numeric=[], total, resetKey}:{
  columns:string[]; rows:ReactNode[][]; numeric?:number[]; total?:string[]; resetKey:string;
}) {
  const [paging,setPaging] = useState({key:resetKey, page:1});
  const pages = Math.max(1, Math.ceil(rows.length/10));
  const page = paging.key===resetKey ? Math.min(paging.page,pages) : 1;
  const start = (page-1)*10;
  const first = Math.max(1,Math.min(page-2,pages-4));
  const align = (i:number) => numeric.includes(i) ? "text-right" : "text-left";
  function button(n:number, text:ReactNode, label:string, disabled=false) {
    return <button key={label} aria-label={label} disabled={disabled}
      aria-current={label==="Page "+page ? "page" : undefined}
      onClick={()=>setPaging({key:resetKey,page:n})}>{text}</button>;
  }
  return <>
    <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full whitespace-nowrap print:whitespace-normal">
        <thead><tr>{columns.map((name,i)=><th className={align(i)} key={name}>{name}</th>)}</tr></thead>
        <tbody>
          {rows.map((cells,index)=><tr key={index} className={index<start || index>=start+10?"hidden print:table-row":""}>
            {cells.map((cell,i)=><td key={i} className={align(i)}>{cell}</td>)}
          </tr>)}
          {!rows.length && <tr><td colSpan={columns.length} className="text-center text-slate-500">No matching records</td></tr>}
        </tbody>
        {total && <tfoot><tr>{total.map((value,i)=><td key={i} className={align(i)}>{value}</td>)}</tr></tfoot>}
      </table>
    </div>
    <footer className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs text-slate-600 print:hidden">
      Showing {rows.length?start+1:0} to {Math.min(start+10,rows.length)} of {rows.length} entries
      <nav className="flex items-center gap-1" aria-label="Pages">
        {button(1,"First","First page",page===1)}
        {button(page-1,<ChevronLeft/>,"Previous page",page===1)}
        {Array.from({length:Math.min(5,pages)},(_,i)=>button(first+i,first+i,"Page "+(first+i)))}
        {button(page+1,<ChevronRight/>,"Next page",page===pages)}
        {button(pages,"Last","Last page",page===pages)}
      </nav>
    </footer>
  </>;
}

export function Reports({books, year, screen, go}:{
  books:Books; year:number; screen:Report; go:(screen:Report)=>void;
}) {
  const bounds = range(year);
  const [dates,setDates] = useState(bounds);
  const [mode,setMode] = useState("");
  const [grade,setGrade] = useState("");
  const dues = screen==="dues";
  const byClass = dues || screen==="collection" || screen==="receipts";
  const byMode = !dues && screen!=="balance";
  const filter = {...dates,mode:byMode?mode:"",grade:byClass?grade:""};
  const valid = dues || (dates.from>=bounds.from && dates.to<=bounds.to && dates.from<=dates.to);
  const data = buildReport(books,screen,filter);
  const caption = [dues?"Current student balances":dates.from+" to "+dates.to,filter.mode,filter.grade].filter(Boolean).join(" · ");
  return <div className="space-y-3">
    <nav className="tabs flex gap-1 overflow-x-auto pb-1 print:hidden" aria-label="Reports">
      {Object.entries(reports).map(([key,title])=><button key={key} aria-current={key===screen?"page":undefined}
        onClick={()=>go(key as Report)}>{title}</button>)}
    </nav>
    <section className="office-card">
      <h2 className="border-l-4 border-blue-700 px-4 py-3 text-base font-bold text-slate-900">
        {reports[screen]} <span className="ml-2 text-xs font-normal text-slate-600">{caption}</span>
      </h2>
      {screen==="balance" && <p className="px-4 pb-3 text-xs">Cash basis illustration · Opening bank balances plus recorded income less expenses. Student dues are excluded.</p>}
      <div className="report-bar flex flex-wrap items-end gap-2 bg-[#1D4ED8] p-3 print:hidden">
        {!dues && (["from","to"] as const).map(key=><label key={key} className="grid gap-1 text-xs font-semibold text-white">
          {key==="from"?"From Date":"To Date"}
          <input type="date" value={dates[key]} min={bounds.from} max={bounds.to}
            onChange={e=>setDates({...dates,[key]:e.target.value})}/>
        </label>)}
        {byMode && <Select label="All modes" options={modes} value={mode} change={setMode}/>}
        {byClass && <Select label="All classes" options={classes} value={grade} change={setGrade}/>}
        <button className="btn outline-btn ml-auto" disabled={!valid} onClick={()=>downloadCsv("sample-"+screen+"-"+year+".csv",
          [["Sample data",reports[screen],caption],data.columns,...data.rows,data.total])}><Download/>Export</button>
        <button className="btn outline-btn" disabled={!valid} onClick={()=>window.print()}><Printer/>Print</button>
      </div>
      {valid ? <DataTable key={screen} {...data} resetKey={caption}/> :
        <p role="alert" className="p-4 text-rose-700">Select an ordered date range within this session.</p>}
    </section>
  </div>;
}
