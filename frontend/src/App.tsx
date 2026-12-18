import { lazy as SALazy } from "react";
const SchoolCustomization = SALazy(() => import("./superadminportal/super-admin/pages/schoolCustomization"));
const FeatureManagement = SALazy(() => import("./superadminportal/super-admin/pages/featureManagement"));
import SuperAdminLayout from "./superadminportal/super-admin/layouts/SuperAdminLayout";
// import { BrowserRouter, Routes, Route } from "react-router-dom";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

// Public Pages & Layouts
import Login from "./pages/login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/forgot-password";
import DashboardLayout from "./layouts/DashboardLayout";
import Office from "./pages/admin/office/Office";
import SchoolSessionGuard from "./layouts/SchoolSessionGuard";
import NotFound from "./components/common/NotFound";


// Dashboards
import AdminDashboard from "./pages/AdminDashboard";
import TeacherDashboard from "./pages/TeacherDashboard";
import StudentDashboard from "./pages/StudentDashboard";
import ParentDashboard from "./pages/ParentDashboard";


// Admin Management Pages
import SchoolProfile from "./pages/admin/SchoolProfile";
import AcademicYears from "./pages/admin/AcademicYears";
import ClassesSections from "./pages/admin/ClassesSections";
import Subjects from "./pages/admin/Subjects";
import ClassSubjectTeacherMapping from "./pages/admin/ClassSubjectTeacherMapping";
import HolidaysCalendar from "./pages/admin/HolidaysCalendar";
import GradingExamSettings from "./pages/admin/GradingExamSettings";
import Users from "./pages/admin/Users";
import RolesPermissions from "./pages/admin/adminRolesAndPermission";
import Notifications from "./pages/admin/adminNotification";
import SystemSetting from "./pages/admin/systemSetting";
import AuditLog from "./pages/admin/AuditLog";

// Student Management Pages (admin side)
import Students from "./pages/admin/Students";
import Admissions from "./pages/admin/Admissions";
import StudentDocuments from "./pages/admin/StudentDocuments";
import AdminTimetable from "./pages/admin/AdminTimetable";
import AdminExams from "./pages/admin/AdminExams";
import AdminMarksGrades from "./pages/admin/AdminMarksGrades";
import AdminResults from "./pages/admin/AdminResults";
import AcademicReports from "./pages/admin/AcademicReports";
import StudentAttendance from "./pages/admin/StudentAttendance";
import StaffAttendance from "./pages/admin/StaffAttendance";
import AttendanceReports from "./pages/admin/AttendanceReports";
import FeeStructure from "./pages/accountant/FeeStructure.tsx";
import FeeCollection from "./pages/accountant/feeCollection.tsx";
import Receipts from "./pages/accountant/Receipts.tsx";
import PendingDues from "./pages/accountant/PendingDues.tsx";
import FinanceReports from "./pages/accountant/FinanceReports.tsx";


//student pages
import MyClasses from "./pages/Student/MyClasses";
import MyTimetable from "./pages/Student/MyTimetable";
import MyHomework from "./pages/Student/MyHomework";
import MyAttendance from "./pages/Student/MyAttendance";
import MyExams from "./pages/Student/MyExams";
import { MyFeeDetails, MyPaymentHistory, MyLibrary } from "./pages/Student/MyFinanceLibrary";
import MyResults from "./pages/Student/MyResults.tsx";
import MyAnnouncements from "./pages/Student/MyAnnouncements.tsx";
import MyMessages from "./pages/Student/MyMessages.tsx";
// Keep this import only if this file exists in your project.
// import StudentProfile from "./pages/admin/StudentProfile";



import TeacherMyClasses from "./pages/Teacher/MyClasses";
import TeacherMyStudents from "./pages/Teacher/MyStudents";
import TeacherMyTimetable from "./pages/Teacher/MyTimetable";
import TeacherMarkAttendance from "./pages/Teacher/MarkAttendance";
import TeacherAttendanceHistory from "./pages/Teacher/AttendanceHistory";
import TeacherHomework from "./pages/Teacher/Homework";
import TeacherEnterMarks from "./pages/Teacher/EnterMarks";
import TeacherResults from "./pages/Teacher/Results";
import TeacherAnnouncements from "./pages/Teacher/Announcements";
import TeacherMessages from "./pages/Teacher/Messages";

import MainHeader from "./layouts/mainHeader";
// import SimpleHeader from "./layouts/simpleHeader";


import Children from "./pages/Parent/Children";
import Timetable from "./pages/Parent/Timetable";
import ParentHomework from "./pages/Parent/Homework";
import ParentResults from "./pages/Parent/Results";
import ParentAttendance from "./pages/Parent/Attendance";
import ParentFeeDetails from "./pages/Parent/FeeDetails";
import ParentPaymentHistory from "./pages/Parent/PaymentHistory";
import ParentAnnouncements from "./pages/Parent/Announcements";
import ParentMessages from "./pages/Parent/Messages";
//certificates
import CertificateDashboard from "./pages/admin/certificates/certificateDashboard";
import CreateCertificate from "./pages/admin/certificates/createCertificate";
import ManageCertificates from "./pages/admin/certificates/manageCertificates";
import BulkCertificate from "./pages/admin/certificates/bulkCertificate";
import IndividualCertificate from "./pages/admin/certificates/individualCertificate";
import Awards from "./pages/admin/certificates/awards";
import TransferCertificate from "./pages/admin/certificates/transferCertificate";
import CharacterCertificate from "./pages/admin/certificates/characterCertificate";
import LockUnlockCertificate from "./pages/admin/certificates/lockUnlockCertificate";


//communication routes

import AdminAnnouncement from "./pages/admin/communication/announcements.tsx";
import AdminNotices from "./pages/admin/communication/notices.tsx";
import AdminMessages from "./pages/admin/communication/messages.tsx";



//library
import LibraryDashboard from "./pages/libraryDashboard";
import AccountDashbaord from "./pages/accountantDashboard.tsx";
import AuthorList from "./pages/admin/library/authorList.tsx";
import CategoryMaster from "./pages/admin/library/categoryMaster.tsx";
import ImportBookMaster from "./pages/admin/library/importBookMaster.tsx";
import ChangeBookStatus from "./pages/admin/library/changeBookStatus.tsx";
import BarcodeGenerator from "./pages/admin/library/barcodeGenerator.tsx";
import StockVerification from "./pages/admin/library/stockVerification.tsx";
import OrderBook from "./pages/admin/library/orderBook.tsx";
import LibraryReports from "./pages/admin/library/libraryReports.tsx";
import LibrarySetup from "./pages/admin/library/librarySetup.tsx";
import BookMaster from "./pages/admin/library/bookMaster.tsx";
import Members from "./pages/admin/library/Members";
import IssueBook from "./pages/admin/library/IssueBook.tsx";
import Fines from "./pages/admin/library/Fines";


///my profile 
import MyProfile from "./pages/common/myProfile.tsx";
import ChangePassword from "./pages/common/changePassword.tsx";
import Settings from "./pages/common/settings.tsx";
import Teachers from "./pages/admin/addteachers.tsx";
import AddStaff from "./pages/admin/addStaff.tsx";
import Parents from "./pages/admin/Parents.tsx";


//teachher salary 
import SalaryStructure from "./pages/accountant/payroll/salaryStructure.tsx";
import MonthlyPayroll from "./pages/accountant/payroll/monthlyPayroll.tsx";
import SalaryPayments from "./pages/accountant/payroll/salaryPayments.tsx";
import Payslips from "./pages/accountant/payroll/paySlips.tsx";
import AccountantMessages from "./pages/accountant/Messages.tsx";
import ExpenseManagement from "./pages/accountant/expenseManagement.tsx";
import TransportPage from "./pages/transport/TransportPage.tsx";
import LibrarianMessages from "./pages/librarian/Messages.tsx";


// accountant dashbbaord links 
import FeeLogs from "./pages/accountant/feeLogs.tsx";
import StudentFeeBill from "./pages/accountant/studentFeeBill.tsx";
import FeeChallan from "./pages/accountant/feeChallan.tsx";
import Reconclination from "./pages/accountant/reconciliation.tsx";
import MisStatus from "./pages/accountant/misStatus.tsx";
import MonthlyProjection from "./pages/accountant/monthlyProjection.tsx";
import DayBookReport from "./pages/accountant/dayBookReport.tsx";





// ================= SUPER ADMIN IMPORTS =================

// Authentication and Dashboard
import SuperAdminLogin from "./superadminportal/super-admin/pages/login.tsx";
const SuperAdminDashboard = SALazy(() => import("./superadminportal/super-admin/pages/superAdminDashboard.tsx"));

// Client Management
const Organizations = SALazy(() => import("./superadminportal/super-admin/pages/organizations.tsx"));
const Schools = SALazy(() => import("./superadminportal/super-admin/pages/schools.tsx"));
const CreateSchool = SALazy(() => import("./superadminportal/super-admin/pages/createSchool.tsx"));
const SchoolDetails = SALazy(() => import("./superadminportal/super-admin/pages/schoolDetails.tsx"));
const SchoolAdmins = SALazy(() => import("./superadminportal/super-admin/pages/schoolAdmins.tsx"));

// Subscription Management
const SubscriptionPlans = SALazy(() => import("./superadminportal/super-admin/pages/subscriptionPlans.tsx"));
const Subscriptions = SALazy(() => import("./superadminportal/super-admin/pages/subscriptions.tsx"));
const Payments = SALazy(() => import("./superadminportal/super-admin/pages/payments.tsx"));
const Renewals = SALazy(() => import("./superadminportal/super-admin/pages/renewals.tsx"));

// Reports and Support
const SuperAdminReports = SALazy(() => import("./superadminportal/super-admin/pages/reports.tsx"));
const SuperAdminSupport = SALazy(() => import("./superadminportal/super-admin/pages/support.tsx"));

// Administration
const SuperAdminAuditLogs = SALazy(() => import("./superadminportal/super-admin/pages/auditLogs.tsx"));
const SuperAdminSettings = SALazy(() => import("./superadminportal/super-admin/pages/settings.tsx"));




function App() {
  return (
    <BrowserRouter>

      <Routes>
        {/* Public / Header Routes */}
        <Route path="/" element={<Login />} />
        <Route path="/auth/register" element={<Register />} />
        <Route path="/forgotPassword" element={<ForgotPassword />} />
        <Route path="/mainHeader" element={<MainHeader />} />
        {/* <Route path="/simpleHeader" element={<SimpleHeader />} /> */}

        {/* Protected Dashboard Layout Routes */}
        <Route element={<SchoolSessionGuard />}>
        <Route path="/admin/office" element={<Office />} />
        <Route element={<DashboardLayout />}>
          {/* Dashboards */}
          <Route path="/admindashboard" element={<AdminDashboard />} />
          <Route path="/teacherdashboard" element={<TeacherDashboard />} />
          <Route path="/studentdashboard" element={<StudentDashboard />} />
          <Route path="/parentdashboard" element={<ParentDashboard />} />

          {/* Student pages (colleague) */}
          <Route path="/student/classes" element={<MyClasses />} />
          <Route path="/student/timetable" element={<MyTimetable />} />
          <Route path="/student/homework" element={<MyHomework />} />
          <Route path="/student/attendance" element={<MyAttendance />} />
          <Route path="/student/exams" element={<MyExams />} />
          <Route path="/student/results" element={<MyResults />} />
          <Route path="/student/fee-details" element={<MyFeeDetails />} />
          <Route path="/student/payment-history" element={<MyPaymentHistory />} />
          <Route path="/student/library" element={<MyLibrary />} />
          <Route path="/student/announcements" element={<MyAnnouncements />} />
          <Route path="/student/MyMessages" element={<MyMessages />} />

          {/* Teacher pages (colleague) */}
          <Route path="/teacher/classes" element={<TeacherMyClasses />} />
          <Route path="/teacher/students" element={<TeacherMyStudents />} />
          <Route path="/teacher/timetable" element={<TeacherMyTimetable />} />
          <Route path="/teacher/mark-attendance" element={<TeacherMarkAttendance />} />
          <Route path="/teacher/attendance-history" element={<TeacherAttendanceHistory />} />
          <Route path="/teacher/homework" element={<TeacherHomework />} />
          <Route path="/teacher/enter-marks" element={<TeacherEnterMarks />} />
          <Route path="/teacher/results" element={<TeacherResults />} />
          <Route path="/teacher/announcements" element={<TeacherAnnouncements />} />
          <Route path="/teacher/messages" element={<TeacherMessages />} />


          <Route
            path="/parentdashboard"
            element={<ParentDashboard />}
          />

          {/* Admin management */}
          <Route
            path="/admin/school-profile"
            element={<SchoolProfile />}
          />
          <Route
            path="/admin/academic-years"
            element={<AcademicYears />}
          />
          <Route
            path="/admin/classes-sections"
            element={<ClassesSections />}
          />
          <Route
            path="/admin/subjects"
            element={<Subjects />}
          />
          <Route
            path="/admin/class-subject-teacher"
            element={<ClassSubjectTeacherMapping />}
          />
          <Route path="/admin/timetable" element={<AdminTimetable />} />
          <Route path="/admin/exams" element={<AdminExams />} />
          <Route path="/admin/marks-grades" element={<AdminMarksGrades />} />
          <Route path="/admin/results" element={<AdminResults />} />
          <Route
            path="/admin/academic-reports"
            element={<AcademicReports />}
          />

          <Route
            path="/admin/holidays-calendar"
            element={<HolidaysCalendar />}
          />
          <Route
            path="/admin/grading-exam-settings"
            element={<GradingExamSettings />}
          />
          {/* Admin Management */}
          <Route path="/admin/school-profile" element={<SchoolProfile />} />
          <Route path="/admin/academic-years" element={<AcademicYears />} />
          <Route path="/admin/classes-sections" element={<ClassesSections />} />
          <Route path="/admin/subjects" element={<Subjects />} />
          <Route path="/admin/class-subject-teacher" element={<ClassSubjectTeacherMapping />} />
          <Route path="/admin/holidays-calendar" element={<HolidaysCalendar />} />
          <Route path="/admin/grading-exam-settings" element={<GradingExamSettings />} />
          <Route path="/admin/users" element={<Users />} />
          <Route
            path="/admin/roles-permissions"
            element={<RolesPermissions />}
          />
          <Route
            path="/admin/notifications"
            element={<Notifications />}
          />
          <Route path="/admin/systemSetting" element={<SystemSetting />} />
          <Route path="/admin/audit-log" element={<AuditLog />} />


          {/* Library dashboards */}
          <Route path="/librarydashboard" element={<LibraryDashboard />} />

          {/* Library pages () */}
          <Route path="/bookMaster" element={<BookMaster />} />
          <Route path="/members" element={<Members />} />
          {/* Old link name: send it to Library Members. */}
          <Route path="/libraryMembers" element={<Navigate to="/members" replace />} />
          <Route path="/issueBooks" element={<IssueBook />} />
          <Route path="/fines" element={<Fines />} />
          <Route path="/accountantDashboard" element={<AccountDashbaord />} />
          <Route path="/authorList" element={<AuthorList />} />
          <Route path="/categoryMaster" element={<CategoryMaster />} />
          <Route path="/importBookMaster" element={<ImportBookMaster />} />
          <Route path="/changeBookStatus" element={<ChangeBookStatus />} />
          <Route path="/barcodeGenerator" element={<BarcodeGenerator />} />
          <Route path="/stockVerification" element={<StockVerification />} />
          <Route path="/OrderBooks" element={<OrderBook />} />
          <Route path="/libraryReports" element={<LibraryReports />} />
          <Route path="/librarySetup" element={<LibrarySetup />} />




          {/* Student Management (admin side) */}
          <Route path="/admin/students" element={<Students />} />
          <Route path="/admin/admissions" element={<Admissions />} />
          <Route
            path="/admin/student-documents"
            element={<StudentDocuments />}
          />
          <Route path="/admin/student-attendance" element={<StudentAttendance />} />
          <Route path="/admin/staff-attendance" element={<StaffAttendance />} />
          <Route path="/admin/attendance-reports" element={<AttendanceReports />} />

          <Route
            path="/feeStructure"
            element={<FeeStructure />}
          />
          <Route
            path="/feeCollection"
            element={<FeeCollection />}
          />
          <Route
            path="/receipts" element={<Receipts />} />
          <Route
            path="pendingdues"
            element={<PendingDues />}
          />
          <Route
            path="/financeReports"
            element={<FinanceReports />}
          />


          {/* Add StudentProfile route here if its component exists */}
          <Route path="/admin/student-documents" element={<StudentDocuments />} />




          <Route path="/parent/children" element={<Children />} />

          <Route path="/parent/timetable" element={<Timetable />} />
          <Route path="/parent/homework" element={<ParentHomework />} />
          <Route path="/parent/results" element={<ParentResults />} />
          <Route path="/parent/attendance" element={<ParentAttendance />} />
          <Route path="/parent/fee-details" element={<ParentFeeDetails />} />
          <Route path="/parent/payment-history" element={<ParentPaymentHistory />} />
          <Route path="/parent/announcements" element={<ParentAnnouncements />} />
          <Route path="/parent/messages" element={<ParentMessages />} />

          {/* Certificates & Awards  */}
          <Route
            path="/certificateDashboard"
            element={<CertificateDashboard />}
          />          <Route path="/createCertificate" element={<CreateCertificate />} />
          <Route path="/manageCertificates" element={<ManageCertificates />} />
          <Route path="/bulkCertificate" element={<BulkCertificate />} />
          <Route path="/individualCertificate" element={<IndividualCertificate />} />
          <Route path="/awards" element={<Awards />} />
          <Route path="/transferCertificate" element={<TransferCertificate />} />
          <Route path="/characterCertificate" element={<CharacterCertificate />} />
          <Route path="/lockUnlockCertificate" element={<LockUnlockCertificate />} />

          {/* Communicaton routes) */}
          <Route path="/announcements" element={<AdminAnnouncement />} />
          <Route path="/notices" element={<AdminNotices />} />
          <Route path="/messages" element={<AdminMessages />} />



          {/* mainheader myProfile routes*/}
          <Route path="/myProfile" element={<MyProfile />} />
          <Route path="/myProChangePassword" element={<ChangePassword />} />
          <Route path="/settings" element={<Settings />} />


          {/*teacher */}
          <Route path="/addTeachers" element={<Teachers />} />
          {/* Non-teaching staff: accountant, librarian, driver, ... */}
          <Route path="/admin/add-staff" element={<AddStaff />} />
          <Route path="/admin/parents" element={<Parents />} />




          {/*Accountant dashbaord links  */}
          <Route path="/feeLogs" element={<FeeLogs />} />
          <Route path="/studentFeeBill" element={<StudentFeeBill />} />
          <Route path="/feeChallan" element={<FeeChallan />} />
          <Route path="/reconciliation" element={<Reconclination />} />
          <Route path="/misStatus" element={<MisStatus />} />
          <Route path="/monthlyProjection" element={<MonthlyProjection />} />
          <Route path="/dayBookReport" element={<DayBookReport />} />

          {/*teacher salary  in accoutant dashboard*/}
          <Route path="/salaryStructure" element={<SalaryStructure />} />
          <Route path="/monthlyPayroll" element={<MonthlyPayroll />} />
          <Route path="/salaryPayments" element={<SalaryPayments />} />
          <Route path="/payslips" element={<Payslips />} />
          <Route path="/accountant/messages" element={<AccountantMessages />} />
          <Route path="/expenseManagement" element={<ExpenseManagement />} />
          <Route path="/transport" element={<TransportPage />} />
          <Route path="/transport/:tab" element={<TransportPage />} />
          <Route path="/library/messages" element={<LibrarianMessages />} />




        </Route>
        </Route>
{/* ================= SUPER ADMIN ROUTES ================= */}

{/* Public Super Admin Login */}
<Route
  path="/super-admin/login"
  element={<SuperAdminLogin />}
/>

{/* Super Admin Dashboard Routes */}
<Route path="/super-admin" element={<SuperAdminLayout />}>

  {/* Default Redirect */}
  <Route
    index
    element={<Navigate to="dashboard" replace />}
  />

  {/* Dashboard */}
  <Route
    path="dashboard"
    element={<SuperAdminDashboard />}
  />

  {/* Client Management */}
  <Route path="organizations" element={<Organizations />} />
  <Route path="schools" element={<Schools />} />
  <Route path="schools/create" element={<CreateSchool />} />
  <Route path="schools/:id" element={<SchoolDetails />} />
  <Route path="school-admins" element={<SchoolAdmins />} />
  <Route path="features" element={<FeatureManagement />} />
  <Route path="customization" element={<SchoolCustomization />} />

  {/* Subscription Management */}
  <Route path="subscription-plans" element={<SubscriptionPlans />} />
  <Route path="subscriptions" element={<Subscriptions />} />
  <Route path="payments" element={<Payments />} />
  <Route path="renewals" element={<Renewals />} />

  {/* Reports and Support */}
  <Route path="reports" element={<SuperAdminReports />} />
  <Route path="support" element={<SuperAdminSupport />} />

  {/* Administration */}
  <Route path="audit-logs" element={<SuperAdminAuditLogs />} />
  <Route path="settings" element={<SuperAdminSettings />} />

</Route>

        {/* Any other address: 404 page instead of a blank screen */}
        <Route path="*" element={<NotFound />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
