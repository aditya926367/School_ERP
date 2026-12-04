import { Router } from "express";
import {
  getMasterCategoriesController,
  getMasterCategoryController,
} from "../controllers/master-data.controller";
const router = Router();
router.get("/", getMasterCategoriesController);
router.get(
  "/:code",
  getMasterCategoryController
);
export default router;