import DotsLoader from "../../../components/common/DotsLoader";
import {useEffect, useState} from "react";
import {Link, useSearchParams} from "react-router-dom";
import {
  Award, BookOpen, BriefcaseBusiness, Building2, Bus, Calculator, CalendarDays, ChartColumn,
  CheckCheck, ChevronDown, ClipboardList, DoorOpen, ExternalLink, GraduationCap, IndianRupee,
  Landmark, LayoutDashboard, Maximize, Menu, MessageSquare, Package, Settings, ShoppingCart,
  Users, Wallet, X, type LucideIcon,
} from "lucide-react";
import {useIdleLogout} from "../../../utils/useIdleLogout";
import {money, previewStore, reports, sum, titles, type Books, type List, type Report, type Screen} from "./ledger";
import {DashboardGrid} from "./DashboardGrid";
import {BookMarked, Receipt} from "lucide-react";
import {Management} from "./Management";
import {Reports} from "./Tables";
import "./office.css";

const quick: [Screen,LucideIcon][] = [
  ["income",IndianRupee],["expense",ShoppingCart],["party",Users],
  ["day",ChartColumn],["bank",Landmark],["settings",Settings],
];
type Group = {label:string; icon:LucideIcon; screens?:Screen[]; live?:[string,string][]};
const groups:Group[] = [
  {label:"Student",icon:GraduationCap,screens:["students"],live:[["Admissions","/admin/admissions"],["Parents","/admin/parents"]]},
  {label:"Faculty",icon:Users,live:[["Teachers","/addTeachers"],["Staff","/admin/add-staff"]]},
  {label:"Account",icon:Wallet,screens:quick.map(([key])=>key),live:[["Fee Collection","/feeCollection"],["Finance Reports","/financeReports"]]},
  {label:"Timetable",icon:CalendarDays,live:[["Class timetable","/admin/timetable"]]},
  {label:"Attendance",icon:CheckCheck,live:[["Students","/admin/student-attendance"],["Staff","/admin/staff-attendance"]]},
  {label:"Transport",icon:Bus,live:[["Transport overview","/transport/overview"],["Bus routes & students","/transport/routes"],["Bus-wise expenses","/transport/bus-report"]]},
  {label:"Examination",icon:ClipboardList,live:[["Exams","/admin/exams"],["Results","/admin/results"]]},
  {label:"Certificate",icon:Award,live:[["Certificates","/certificateDashboard"]]},
  {label:"Send SMS",icon:MessageSquare,live:[["School messages","/messages"]]},
  {label:"Payroll",icon:BriefcaseBusiness,live:[["Monthly payroll","/monthlyPayroll"]]},
  {label:"Inventory",icon:Package},
  {label:"Reception",icon:DoorOpen},
  {label:"Academic",icon:BookOpen,live:[["Academic years","/admin/academic-years"],["Classes","/admin/classes-sections"]]},
  {label:"Hostel",icon:Building2},
];

function Dashboard({books,open,go}:{books:Books;open:(group:Group)=>void;go:(screen:Screen)=>void}) {
  const income = sum(books.income);
  const expense = sum(books.expense);
  const dates = [...new Set(books.income.map(row => row.date))].sort().reverse();
  const latest = dates[0];
  const receipts = books.income.filter(row => row.date === latest);
  const shortcuts: [Screen, LucideIcon][] = [
    ["day", BookMarked], ["receipts", Receipt], ["party", Users], ["balance", Calculator],
    ["income", IndianRupee], ["expense", ShoppingCart], ["collection", ChartColumn],
    ["bank", Landmark], ["dues", Wallet], ["settings", Settings],
  ];
  const tiles = [
    ...groups.map(group => ({label: group.label, icon: group.icon, open: () => open(group)})),
    ...shortcuts.map(([screen, icon]) => ({label: titles[screen], icon, open: () => go(screen)})),
  ];
  return <DashboardGrid tiles={tiles}
    metrics={[
      ["Students", books.students.length, GraduationCap],
      ["Parties", books.party.length, Users],
      ["Receipts", books.income.length, Receipt],
      ["Expenses", books.expense.length, ShoppingCart],
      ["Banks", books.bank.length, Landmark],
      ["With dues", books.students.filter(row => row.amount > 0).length, Wallet],
    ]}
    collection={{
      title: latest ? "Collection ? " + latest : "Collection",
      amount: money(sum(receipts)),
      bars: dates.slice(0,7).map(label => {
        const amount = sum(books.income.filter(row => row.date === label));
        return {label, amount, formatted: money(amount)};
      }),
      details: [
        ["Receipts on date", receipts.length],
        ["Expenses on date", money(sum(books.expense.filter(row => row.date === latest)))],
        ["Session income", money(income)],
        ["Session expenses", money(expense)],
      ],
      open: () => go("day"),
    }}
    summary={[
      ["Outstanding", money(sum(books.students)), Wallet],
      ["Income", money(income), IndianRupee],
      ["Net income", money(income-expense), ChartColumn],
      ["Expenses", money(expense), ShoppingCart],
    ]}
  />;
}

export default function Office() {
  useIdleLogout();
  const [params,setParams] = useSearchParams();
  const requested = params.get("view") || "";
  const screen:Screen = Object.hasOwn(titles,requested)?requested as Screen:"dashboard";
  const year = params.get("year")==="2025"?2025:2026;
  const reporting = Object.hasOwn(reports,screen);
  const active = reporting?"day":screen;
  const [store] = useState(previewStore);
  const [loaded,setLoaded] = useState<{year:number;books:Books}>();
  const [failedYear,setFailedYear] = useState<number>();
  const [mobile,setMobile] = useState(false);
  const [collapsed,setCollapsed] = useState(false);
  const [menu,setMenu] = useState<{screen:Screen; label:string}>();
  const [module,setModule] = useState<Group>();
  const [reportMenu,setReportMenu] = useState(false);
  const currentGroup = groups.find(group=>group.screens?.includes(active))?.label;
  const expanded = menu?.screen===screen ? menu.label : currentGroup;
  useEffect(()=>{
    let current=true;
    store.load(year).then(books=>{
      if(current) {
        setLoaded({year,books});
        setFailedYear(undefined);
      }
    },()=>{if(current)setFailedYear(year);});
    return ()=>{current=false;};
  },[year,store]);
  useEffect(()=>{window.scrollTo(0,0);},[screen,year]);
  function go(view:Screen, session=String(year)) {
    setParams({view,year:session});
    setMenu(undefined);
    setMobile(false);
    setReportMenu(false);
    setModule(undefined);
  }
  function open(group:Group) {
    if(group.screens) go(group.screens[0]);
    else setModule(group);
  }
  const TitleIcon = quick.find(([key])=>key===active)?.[1] || (screen==="students"?GraduationCap:LayoutDashboard);
  const books = loaded?.year===year ? loaded.books : undefined;
  const liveLinks = (group:Group) => group.live?.map(([name,path])=>
    <Link key={path} to={path} className="flex items-center justify-between gap-2 rounded px-3 py-2 hover:underline">{name} <span className="flex items-center gap-1 text-xs">Live <ExternalLink size={12}/></span></Link>)
    ?? (!group.screens && <p className="px-3 py-2 text-xs">No connected {group.label.toLowerCase()} service.</p>);
  return <div className="office min-h-screen bg-[#F8FAFC] text-[13px] text-slate-800 tabular-nums"
    onKeyDown={e=>{if(e.key==="Escape"){setMobile(false);setReportMenu(false);setModule(undefined);}}}>
    {mobile && <button className="fixed inset-0 z-30 bg-black/40 lg:hidden" aria-label="Close menu" onClick={()=>setMobile(false)}/>}
    <aside className={`fixed inset-y-0 left-0 z-40 w-[232px] flex-col bg-[#111827] text-[#E5E7EB] print:hidden ${mobile?"flex":"hidden"} ${collapsed?"":"lg:flex"}`}>
      <button className="flex h-16 shrink-0 items-center gap-3 bg-[#1E1B4B] px-5 text-lg font-bold text-white" onClick={()=>go("dashboard")}>
        <GraduationCap size={30}/> School ERP
      </button>
      <nav aria-label="Modules" className="flex-1 overflow-y-auto p-2">
        <button className="module" aria-current={screen==="dashboard"?"page":undefined} onClick={()=>go("dashboard")}><LayoutDashboard/>Dashboard</button>
        {groups.map(group=>{
          const Icon = group.icon;
          const shown = expanded===group.label;
          return <div key={group.label}>
            <button className="module" aria-expanded={shown} data-active={currentGroup===group.label}
              onClick={()=>setMenu({screen,label:shown?"":group.label})}>
              <Icon/>{group.label}<ChevronDown size={14} className={"ml-auto "+(shown?"rotate-180":"")}/>
            </button>
            {shown && <div className="rounded bg-slate-950/50 py-1 pl-4">
              {group.screens?.map(key=><button key={key} className="module" aria-current={active===key?"page":undefined}
                onClick={()=>go(key)}>{key==="day"?"Account Report":titles[key]}</button>)}
              {liveLinks(group)}
            </div>}
          </div>;
        })}
      </nav>
      <Link className="flex items-center gap-2 border-t border-slate-700 p-4" to="/admindashboard"><ExternalLink/>Live admin dashboard</Link>
    </aside>
    <div className={collapsed?"":"lg:ml-[232px] print:ml-0"}>
      <div className="sticky top-0 z-20 print:hidden">
        <header className="flex h-16 items-center gap-3 bg-[#1E293B] px-3 text-white sm:px-5">
          <button aria-label="Toggle navigation" onClick={()=>window.matchMedia("(min-width:1024px)").matches?setCollapsed(!collapsed):setMobile(!mobile)}><Menu/></button>
          <TitleIcon className="hidden sm:block"/>
          <h1 className="min-w-0 flex-1 truncate text-base font-bold sm:text-xl">{titles[screen]}</h1>
          <select aria-label="Academic session" className="session" value={year} onChange={e=>go(screen,e.target.value)}>
            <option value="2026">2026-2027</option><option value="2025">2025-2026</option>
          </select>
          {document.fullscreenEnabled && <button aria-label="Toggle fullscreen" onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}><Maximize/></button>}
          <Link aria-label="Open live admin dashboard" to="/admindashboard"><ExternalLink/></Link>
        </header>
        {screen !== "dashboard" && <nav aria-label="Account shortcuts" className="quick flex overflow-x-auto border-b border-[#CBD5E1] bg-[#F1F5F9] px-2">
          {quick.map(([key,Icon])=><button key={key} aria-current={active===key?"page":undefined}
            aria-expanded={key==="day"?reportMenu:undefined} onClick={()=>key==="day"?setReportMenu(!reportMenu):go(key)}>
            <Icon/>{key==="day"?"Account Report":titles[key]}{key==="day"&&<ChevronDown size={12}/>}
          </button>)}
        </nav>}
        {reportMenu && <nav className="tabs flex flex-wrap gap-2 border-b border-slate-200 bg-white p-3 shadow-sm">
          {Object.entries(reports).map(([key,title])=><button key={key} aria-current={key===screen?"page":undefined} onClick={()=>go(key as Report)}>{title}</button>)}
        </nav>}
      </div>
      <main className="p-3 sm:p-5 print:p-0">
        <p className="mb-3 flex items-center gap-2 text-xs text-slate-600"><Calculator size={15}/> Sample data · {year}-{year+1} · Changes reset on exit or reload</p>
        {module && <section className="office-card mb-3">
          <h2 className="banner flex justify-between">{module.label}<button aria-label="Close module" onClick={()=>setModule(undefined)}><X/></button></h2>
          {liveLinks(module)}
        </section>}
        {failedYear===year ? <p role="alert">Could not load the selected session.</p> : !books ? <DotsLoader block label="Loading session" /> :
          screen==="dashboard" ? <Dashboard books={books} open={open} go={go}/> :
          reporting ? <Reports key={year} books={books} year={year} screen={screen as Report} go={go}/> :
          <Management key={year+screen} books={books} list={screen as List} year={year}
            save={async row=>{
              const next=await store.save(year,screen as List,row);
              setLoaded(previous=>previous?.year===year?{year,books:next}:previous);
            }}/>}
      </main>
    </div>
  </div>;
}
