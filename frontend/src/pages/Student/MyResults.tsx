import { useCallback, useState } from 'react';
import { Award, FileText, Printer, Search } from 'lucide-react';
import StudentAcademicRequest from '../../components/student/StudentAcademicRequest';
import { loadPublishedExams, loadReportCard, examDate, type PublishedExam, type ReportCard } from '../../../api/student/studentExamsApi';

export default function MyResults() {
  const [refresh, setRefresh] = useState(0);
  return <StudentAcademicRequest key={refresh} load={loadPublishedExams} label="Loading published results">{data => <ResultsBody exams={data.exams} year={data.year?.name ?? null} refresh={() => setRefresh(v=>v+1)} />}</StudentAcademicRequest>;
}
function ResultsBody({exams,year,refresh}: {exams: PublishedExam[]; year: string | null; refresh: () => void}) {
  const [search,setSearch] = useState('');
  const [selected,setSelected] = useState<string | null>(null);
  const filtered = exams.filter(e=>e.name.toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8"><div className="mx-auto max-w-7xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-gray-900">My Results</h1><p className="mt-1 text-sm text-gray-500">Published examination results{year ? ` · ${year}` : ''}</p></div><button type="button" onClick={refresh} className="rounded-lg border bg-white px-4 py-2 text-sm">Refresh</button></div>
    <div className="rounded-2xl border bg-white p-5 shadow-sm"><Award className="text-indigo-600"/><p className="mt-2 text-sm text-gray-500">Published exams</p><p className="text-2xl font-bold">{exams.length}</p></div>
    {selected && <ReportView key={selected} id={selected} close={()=>setSelected(null)} />}
    <div className="rounded-xl border bg-white p-5 space-y-4"><h2 className="font-bold text-gray-900">Result history</h2><label className="flex items-center gap-2 rounded-lg border px-3 py-2"><Search size={18}/><input className="w-full outline-none" placeholder="Search exams" aria-label="Search exams" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    {!filtered.length && <p className="py-8 text-center text-sm text-gray-500">{!year ? 'No current academic year configured.' : exams.length ? 'No matching exams.' : 'No results have been published yet.'}</p>}
    {filtered.map(e=><div key={e.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-4"><div className="flex items-center gap-3"><FileText className="text-indigo-600"/><div><p className="font-semibold">{e.name}</p><p className="text-sm text-gray-500">{examDate(e.start_date)} · Published {new Date(e.published_at).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})}</p></div></div><button type="button" onClick={()=>setSelected(e.id)} className="rounded-lg border px-4 py-2 text-sm font-semibold text-indigo-600">View report card</button></div>)}
    </div></div></div>;
}
function ReportView({id,close}: {id:string;close:()=>void}) {
  const load=useCallback((signal:AbortSignal)=>loadReportCard(id,signal),[id]);
  return <section className="rounded-2xl border bg-white p-5 shadow-sm"><div className="mb-4 flex justify-end"><button type="button" onClick={close} className="rounded-lg border px-3 py-2 text-sm">Close report card</button></div><StudentAcademicRequest load={load} label="Loading report card">{data=><Report data={data}/>}</StudentAcademicRequest></section>;
}
function Report({data}: {data:ReportCard}) {
  const r=data.report_card;
  return <><div className="mb-4 flex justify-end"><button type="button" onClick={()=>window.print()} className="flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-white"><Printer size={16}/> Print / Save PDF</button></div><div id="student-marksheet" className="space-y-5"><div><h2 className="text-xl font-bold">{data.exam.name} — Report card</h2><p>{r.student.first_name} {r.student.last_name ?? ''} · Admission {r.student.admission_no}</p><p>Class {r.section.classes.name} – {r.section.name}</p></div><div className="grid gap-3 sm:grid-cols-3">{[['Total marks',`${r.total_obtained_marks} / ${r.total_maximum_marks}`],['Percentage',r.percentage == null ? '—' : `${r.percentage}%`],['Overall grade',r.overall_grade ?? '—']].map(([label,value])=><div key={label} className="rounded-xl bg-gray-50 p-4"><p className="text-sm text-gray-500">{label}</p><p className="text-xl font-bold">{value}</p></div>)}</div><p className="font-semibold">Overall result: {r.overall_status}</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-gray-50"><tr>{['Subject','Maximum','Pass marks','Obtained','Grade','Result','Remarks'].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{r.subjects.map(s=><tr key={s.exam_subject_id} className="border-t"><td className="p-3">{s.subject.name}</td><td className="p-3">{s.max_marks}</td><td className="p-3">{s.pass_marks}</td><td className="p-3">{s.marks_obtained ?? '—'}</td><td className="p-3">{s.grade ?? '—'}</td><td className="p-3">{s.result_status}</td><td className="p-3 whitespace-pre-wrap">{s.remarks ?? '—'}</td></tr>)}</tbody></table></div></div><style>{`@media print { body * { visibility:hidden; } #student-marksheet, #student-marksheet * { visibility:visible; } #student-marksheet { position:absolute; left:0; top:0; width:100%; } }`}</style></>;
}
