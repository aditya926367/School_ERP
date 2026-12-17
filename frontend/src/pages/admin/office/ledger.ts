export const lists = {
  income: "Manage Income", expense: "Manage Expense", students: "Students",
  party: "Manage Party", bank: "Manage Bank", settings: "Account Setting",
};
export const reports = {
  day: "Day Book", head: "Monthly Head Wise", mode: "Monthly Mode Wise",
  collection: "Class Collection", dues: "Overall Dues", receipts: "Receipt History", balance: "Balance Sheet",
};
export type List = keyof typeof lists;
export type Report = keyof typeof reports;
export type Screen = List | Report | "dashboard";
export const titles = { dashboard: "Dashboard", ...lists, ...reports };
export const modes = ["Cash", "UPI", "Card", "Bank transfer", "Cheque"];
export const classes = ["VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const sections = ["A", "B", "C"];
export const money = (paise: number) => (paise / 100).toLocaleString("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 2,
});
export const range = (year: number) => ({ from: year + "-04-01", to: year + 1 + "-03-31" });
export type Entry = {
  id: number; name: string; category: string; detail: string; amount: number;
  date: string; mode: string; grade: string; section: string; contact: string;
};
export type Books = Record<List, Entry[]>;
export const sum = (rows: Entry[]) => rows.reduce((total, row) => total + row.amount, 0);
export function blank(year: number): Entry {
  return { id: 0, name: "", category: "", detail: "", amount: 0, date: range(year).from,
    mode: modes[0], grade: "", section: "", contact: "" };
}

const names = ["Anaya Rao", "Kabir Shah", "Diya Nair", "Dev Malhotra", "Tara Roy", "Rehan Das",
  "Isha Sen", "Arjun Mehta", "Zoya Jain", "Aarav Singh", "Mira Paul", "Nikhil Kumar"];
function sample(year: number): Books {
  const make = (n: number, row: (i: number) => Partial<Entry>) =>
    Array.from({length:n}, (_, i) => ({...blank(year), id:i+1, ...row(i)}));
  const parties = ["Summit Stationery", "Metro Transport", "Greenfield Foods", "Northstar Books", "Campus Care"];
  const income = ["Tuition", "Transport", "Activity", "Admission"];
  const expense = ["Supplies", "Fuel", "Meals", "Library", "Maintenance"];
  const students = make(60, i => ({
    name: names[i%12] + " " + "ABCDE"[Math.floor(i/12)] + ".",
    grade: classes[i%7], section: sections[i%3], contact: "900000" + String(i).padStart(4,"0"),
    amount: (i%5)*35000,
  }));
  const transactions = (received: boolean) => make(received ? 56 : 43, i => {
    const student = students[i];
    const category = received ? income[i%4] : expense[i%5];
    return {
      name: received ? student.name : parties[i%5], category,
      detail: category + (received ? " fee" : " payment"),
      grade: received ? student.grade : "", mode: modes[(i*3+1)%5],
      date: new Date(Date.UTC(year,11,16-i*3)).toISOString().slice(0,10),
      amount: ((received ? 2200 : 800) + ((i*137 + year)%1400))*100,
    };
  });
  return {
    students, income:transactions(true), expense:transactions(false),
    party:make(5,i=>({name:parties[i], category:"Supplier", contact:"980000000"+i, detail:expense[i]})),
    bank:make(2,i=>({name:["Campus Bank","City Bank"][i], detail:["Current","Savings"][i], contact:"000"+(2341+i), amount:500000*i})),
    settings:make(9,i=>({name:[...income,...expense][i], category:i<4?"Income":"Expense"})),
  };
}

// All amounts cross the adapter boundary in integer paise.
export interface OfficeStore {
  load(year: number): Promise<Books>;
  save(year: number, list: List, row: Entry): Promise<Books>;
}
export function previewStore(): OfficeStore {
  const years = new Map<number, Books>();
  const read = (year: number) => {
    if (!years.has(year)) years.set(year, sample(year));
    return years.get(year)!;
  };
  return {
    async load(year) { return read(year); },
    async save(year, list, row) {
      const books = read(year);
      const rows = books[list];
      const updated = row.id ? rows.map(item=>item.id===row.id ? row : item)
        : [{...row, id:Math.max(0,...rows.map(item=>item.id))+1}, ...rows];
      const next = {...books, [list]:updated};
      years.set(year,next);
      return next;
    },
  };
}

export type Filters = {from:string; to:string; mode:string; grade:string};
export type Table = {columns:string[]; rows:string[][]; total:string[]; numeric:number[]};
export function buildReport(books:Books, report:Report, filter:Filters): Table {
  const matches = (row:Entry) => (!filter.mode || row.mode===filter.mode)
    && (!filter.grade || row.grade===filter.grade);
  const within = (row:Entry) => matches(row) && row.date>=filter.from && row.date<=filter.to;
  const income = books.income.filter(within);
  const expense = books.expense.filter(within);
  const net = sum(income)-sum(expense);
  if (report==="balance") {
    const before = (row:Entry) => row.date<filter.from;
    const opening = sum(books.bank)+sum(books.income.filter(before))-sum(books.expense.filter(before));
    const close = opening+net;
    return {columns:["Assets","Amount","Equity & liabilities","Amount"],numeric:[1,3],
      rows:[["Cash and bank",money(close),"Opening capital",money(opening)],
        ["","","Net income",money(net)]],total:["Total assets",money(close),"Total equity & liabilities",money(close)]};
  }
  if (report==="dues") {
    const students = books.students.filter(row=>row.amount>0 && matches(row));
    return {columns:["Student ID","Name","Class","Section","Outstanding"],numeric:[4],
      rows:students.map(row=>[String(row.id),row.name,row.grade,row.section,money(row.amount)]),
      total:["Total","","","",money(sum(students))]};
  }
  if (report==="receipts") {
    return {columns:["Receipt","Date","Received from","Head","Mode","Amount"],numeric:[5],
      rows:income.map(row=>["R-"+row.id,row.date,row.name,row.category,row.mode,money(row.amount)]),
      total:["Total","","","","",money(sum(income))]};
  }
  if (report==="day") {
    const lines = [...income.map(row=>({row,credit:true})),...expense.map(row=>({row,credit:false}))]
      .sort((a,b)=>b.row.date.localeCompare(a.row.date));
    return {columns:["Date","Particulars","Head","Mode","Income","Expense"],numeric:[4,5],
      rows:lines.map(({row,credit})=>[row.date,row.name,row.category,row.mode,credit?money(row.amount):"—",credit?"—":money(row.amount)]),
      total:["Net "+money(net),"","","Total",money(sum(income)),money(sum(expense))]};
  }
  const grouped = new Map<string,Entry[]>();
  for (const row of income) {
    const group = report==="collection" ? row.grade || "Unassigned" :
      row.date.slice(0,7)+" · "+(report==="mode"?row.mode:row.category);
    const items = grouped.get(group) ?? [];
    items.push(row);
    grouped.set(group,items);
  }
  return {columns:[report==="collection"?"Class":report==="mode"?"Month · Mode":"Month · Head","Receipts","Collection"],numeric:[1,2],
    rows:[...grouped].sort(([a],[b])=>a.localeCompare(b)).map(([key,rows])=>[key,String(rows.length),money(sum(rows))]),
    total:["Total",String(income.length),money(sum(income))]};
}
