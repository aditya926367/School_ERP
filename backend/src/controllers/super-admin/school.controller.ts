// Compatibility exports for existing Super Admin routes.
export {
  createOrganizationController,
  getOrganizationsController,
} from "../../superAdminPortal/super-admin/controllers/organization.controller";
export {
  createSchoolController,
  getSchoolsController,
  getSchoolByIdController,
  updateSchoolController,
  updateSchoolStatusController,
} from "../../superAdminPortal/super-admin/controllers/school.controller";
export {
  getSuperAdminDashboardController,
} from "../../superAdminPortal/super-admin/controllers/dashboard.controller";
export {
  getPlatformAuditLogsController,
} from "../../superAdminPortal/super-admin/controllers/audit.controller";