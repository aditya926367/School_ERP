import DotsLoader from "../../../components/common/DotsLoader";
import {useEffect, useRef, useState} from "react";
import {Plus, Search, X, Users, Wallet, Building2, Receipt} from "lucide-react";
import {blank, classes, lists, modes, money, range, sections, sum, type List, type Entry, type Books} from "./ledger";
import {DataTable, Select} from "./Tables";

type Field = Exclude<keyof Entry,"id">;
const financial = {category:"Head",mode:"Mode",name:"Party",detail:"Details",amount:"Amount",date:"Date"};
const fields:Record<List,Partial<Record<Field,string>>> = {
  income:{...financial,name:"Received from",grade:"Class"},
  expense:{...financial,name:"Paid to"},
  students:{name:"Student",grade:"Class",section:"Section",contact:"Contact",amount:"Dues"},
  party:{name:"Party",category:"Type",contact:"Contact",detail:"Details"},
  bank:{name:"Bank",detail:"Account type",contact:"Last 4 digits",amount:"Opening balance"},
  settings:{name:"Account head",category:"Type"},
};
const nouns = {income:"Income",expense:"Expense",students:"Student",party:"Party",bank:"Bank",settings:"Head"};
type Props = {books:Books; year:number; list:List; save:(entry:Entry)=>Promise<void>};

export function Stats({items}:{items:[string,string][]}) {
  const icons = [Users,Wallet,Building2,Receipt];
  return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
    {items.map(([title,value],i)=>{
      const Icon = icons[i];
      return <div key={title} className="office-card flex items-center justify-between gap-2 p-3"
        style={{borderLeft:"4px solid "+["#0284C7","#059669","#D97706","#e11d48"][i]}}>
        <div><div className="text-xs font-medium text-slate-500">{title}</div>
          <strong className="mt-1 block break-all text-base lg:text-lg">{value}</strong></div>
        <span className={["bg-sky-50 text-sky-700","bg-emerald-50 text-emerald-700","bg-amber-50 text-amber-700","bg-rose-50 text-rose-700"][i]+" hidden rounded-lg p-2 sm:block"}><Icon/></span>
      </div>;
    })}
  </div>;
}

function Editor({list,year,books,entry,save,close}:Props & {entry:Entry;close:()=>void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const bounds = range(year);
  useEffect(()=>{ref.current?.showModal();},[]);
  const options:Partial<Record<Field,string[]>> = {mode:modes,grade:classes,section:sections,
    category:list==="settings"?["Income","Expense"]:list==="party"?["Supplier","Customer"]:undefined};
  const choices = {category:books.settings.filter(r=>r.category.toLowerCase()===list).map(r=>r.name),name:books.party.map(r=>r.name)};
  return <dialog ref={ref} className="m-auto max-h-[90vh] w-[min(94vw,480px)] rounded-xl bg-white shadow-xl backdrop:bg-slate-950/45"
    aria-labelledby="editor-title" onCancel={e=>{e.preventDefault();if(!busy) close();}}>
    <form className="space-y-4 p-5" onSubmit={async e=>{
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const next = {...entry};
      for (const key of Object.keys(fields[list]) as Field[]) {
        const value = String(data.get(key)??"").trim();
        if (!value && !(list==="income" && key==="grade")) return setError("Complete all required fields.");
        if (key==="amount") next.amount = Math.round(Number(value)*100);
        else next[key] = value;
      }
      setBusy(true);
      try { await save(next); close(); }
      catch {setError("Unable to save. Try again.");setBusy(false);}
    }}>
      <div className="flex items-center justify-between"><h2 id="editor-title" className="text-lg font-bold">{entry.id?"Edit":"Add"} {nouns[list]}</h2>
        <button type="button" disabled={busy} aria-label="Close" onClick={close}><X/></button></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(fields[list]) as Field[]).map(key=>{
          const optional = key==="grade" && list==="income";
          const values = options[key];
          const suggestions = key==="category" || (key==="name" && list==="expense") ? choices[key] : undefined;
          return <label className="grid gap-1 text-xs font-semibold" key={key}>
            {fields[list][key]}{optional?" (optional)":""}
            {values ? <select name={key} required={!optional} defaultValue={entry[key]}>
              <option value="">Select</option>{values.map(v=><option key={v}>{v}</option>)}
            </select> : <input name={key} required maxLength={90} list={suggestions?key:undefined}
              type={key==="amount"?"number":key==="date"?"date":"text"}
              pattern={key==="contact"?(list==="bank"?"[0-9]{4}":"[0-9]{10}") : undefined}
              min={key==="date"?bounds.from:key==="amount"?(["income","expense"].includes(list)?0.01:0):undefined}
              max={key==="date"?bounds.to:key==="amount"?999999999:undefined} step={key==="amount"?"0.01":undefined}
              defaultValue={key==="amount"?entry.amount/100:entry[key]}/>}
            {suggestions && <datalist id={key}>{suggestions.map(v=><option key={v} value={v}/>)}</datalist>}
          </label>;
        })}
      </div>
      <p className="text-xs text-slate-500">Sample records only. Changes reset when you leave this workspace or reload.</p>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="btn add">{busy ? <DotsLoader size="sm" tone="inherit" label="Saving" />:"Save"}</button>
    </form>
  </dialog>;
}

export function Management(props:Props) {
  const {books,list,year} = props;
  const [query,setQuery] = useState("");
  const [grade,setGrade] = useState("");
  const [section,setSection] = useState("");
  const [editing,setEditing] = useState<Entry>();
  const [printing,setPrinting] = useState<Entry>();
  const keys = Object.keys(fields[list]) as Field[];
  const display = (row:Entry,key:Field) => key==="amount"?money(row.amount):row[key]||"—";
  const rows = books[list].filter(row=>(!grade||row.grade===grade)&&(!section||row.section===section)
    && [row.id,...keys.map(k=>display(row,k))].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  function print(row:Entry) {
    setPrinting(row);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{window.print();setPrinting(undefined);}));
  }
  return <>
    {list==="party" && <Stats items={[["Parties",String(books.party.length)],["Suppliers",String(books.party.filter(r=>r.category==="Supplier").length)],
      ["Income",money(sum(books.income))],["Expenses",money(sum(books.expense))]]}/>}
    <section className="office-card mt-3 print:hidden">
      <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-3">
        <label className="relative"><Search className="absolute left-3 top-2.5 text-slate-400"/>
          <input type="search" aria-label="Search records" placeholder="Search here..." className="w-60 pl-9!" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        {list==="students" && <>
          <Select label="All classes" options={classes} value={grade} change={setGrade}/>
          <Select label="All sections" options={sections} value={section} change={setSection}/>
        </>}
        <button className="btn add ml-auto" onClick={()=>setEditing(blank(year))}><Plus/>Add {nouns[list]}</button>
      </div>
      <DataTable resetKey={JSON.stringify([query,grade,section,books[list].length])}
        columns={["S.No.",...keys.map(k=>fields[list][k]!),"Action"]}
        numeric={[keys.indexOf("amount")<0?-1:keys.indexOf("amount")+1,keys.length+1]}
        rows={rows.map((row,i)=>[i+1,...keys.map(k=>display(row,k)),
          <div className="flex justify-end gap-1.5">
            <button className="btn edit" onClick={()=>setEditing(row)}>Edit</button>
            <button className="btn print-row" onClick={()=>print(row)}>Print</button>
          </div>])}/>
    </section>
    {editing && <Editor {...props} entry={editing} close={()=>{setEditing(undefined);setQuery("");setGrade("");setSection("");}}/>}
    {printing && <section className="hidden print:block"><h2>{lists[list]} · #{printing.id}</h2>
      {keys.map(k=><p key={k}>{fields[list][k]} — {display(printing,k)}</p>)}</section>}
  </>;
}
