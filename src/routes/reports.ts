import { Router } from 'express';
import { ReportController } from '../controllers/ReportController';
import { authenticateToken } from '../middleware';

const router = Router();
const reportController = new ReportController();

// Rota principal para buscar o relatório de uso
router.get(
    '/usage',
    authenticateToken,
    reportController.getUsageReport
);

// Rota para exportar o relatório de uso
router.get(
    '/usage/export',
    authenticateToken,
    reportController.exportUsageReport
);

export default router;
