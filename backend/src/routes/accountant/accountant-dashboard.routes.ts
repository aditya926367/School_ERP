import { Router } from "express";
import {
  getAccountantDashboardController,
} from "../../controllers/accountant/dashboard.controller";
const router = Router();
router.get("/", getAccountantDashboardController);
export default router;
