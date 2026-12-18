// /api/accountant/transport (admin + accountant; routes and student assignments are admin-only in the service)
import { Router } from "express";

import {
  assignStudentController,
  assignVehicleController,
  listDriversController,
  createDailyLogController,
  createExpenseController,
  createRouteController,
  createVehicleController,
  deleteDailyLogController,
  deleteExpenseController,
  getBusReportController,
  getFileController,
  getSummaryController,
  listAssignmentsController,
  listDailyLogsController,
  listExpensesController,
  listRoutesController,
  listVehiclesController,
  searchStudentsController,
  unassignStudentController,
  updateRouteController,
  updateVehicleController,
} from "../../controllers/accountant/transport.controller";

const router = Router();

router.get("/summary", getSummaryController);
router.get("/bus-report", getBusReportController);

router.get("/vehicles", listVehiclesController);
router.post("/vehicles", createVehicleController);
router.patch("/vehicles/:id", updateVehicleController);
// Admin: the bus's driver (from staff) and the routes it runs
router.put("/vehicles/:id/assignment", assignVehicleController);
router.get("/drivers", listDriversController);

router.get("/daily-logs", listDailyLogsController);
router.post("/daily-logs", createDailyLogController);
router.delete("/daily-logs/:id", deleteDailyLogController);

router.get("/expenses", listExpensesController);
router.post("/expenses", createExpenseController);
router.delete("/expenses/:id", deleteExpenseController);

router.get("/routes", listRoutesController);
router.post("/routes", createRouteController);
router.patch("/routes/:id", updateRouteController);

router.get("/assignments", listAssignmentsController);
router.get("/students", searchStudentsController);
router.put("/assignments", assignStudentController);
router.delete("/assignments/:studentId", unassignStudentController);

router.get("/files/:id", getFileController);

export default router;
