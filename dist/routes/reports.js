"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const ReportController_1 = require("../controllers/ReportController");
const ReportsController_1 = require("../controllers/ReportsController");
const middleware_1 = require("../middleware");
const router = (0, express_1.Router)();
const reportController = new ReportController_1.ReportController();
const reportsController = new ReportsController_1.ReportsController();
router.get('/metrics', middleware_1.authenticateToken, reportsController.getUsageMetrics);
router.get('/usage', middleware_1.authenticateToken, reportsController.getUsageReport);
router.get('/usage/export', middleware_1.authenticateToken, reportsController.exportUsageReport);
exports.default = router;
//# sourceMappingURL=reports.js.map