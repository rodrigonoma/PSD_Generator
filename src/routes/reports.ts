import { Router } from 'express';
import { ReportController } from '../controllers/ReportController';
import { ReportsController } from '../controllers/ReportsController';
import { authenticateToken } from '../middleware';

const router = Router();
const reportController = new ReportController();
const reportsController = new ReportsController();

/**
 * @route GET /api/v2/reports/metrics
 * @desc Get usage metrics for dashboard
 * @access Private
 */
router.get('/metrics', authenticateToken, reportsController.getUsageMetrics);

/**
 * @route GET /api/v2/reports/usage
 * @desc Get usage report with pagination and filters
 * @access Private
 */
router.get('/usage', authenticateToken, reportsController.getUsageReport);

/**
 * @route GET /api/v2/reports/usage/export
 * @desc Export usage report in various formats
 * @access Private
 */
router.get('/usage/export', authenticateToken, reportsController.exportUsageReport);

export default router;
