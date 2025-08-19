import { Router } from 'express';
import { PSDController } from '../controllers/PSDController';
import { HealthController } from '../controllers/HealthController';
import TenantConfigController from '../controllers/TenantConfigController';
import { uploadMiddleware, authenticateToken, optionalAuth } from '../middleware';
import { validateBody, imageGenerationSchema, singleImageGenerationSchema } from '../validators';
import authRoutes from './auth';
import reportRoutes from './reports';
import costRoutes from './costs';

const router = Router();

// Initialize controllers
const psdController = new PSDController();
const healthController = new HealthController();

// Authentication routes
router.use('/api/auth', authRoutes);
router.use('/api/v2/reports', reportRoutes);
router.use('/api/v2/costs', costRoutes);

// Tenant configuration routes (public - no auth required)
router.get('/config', TenantConfigController.getConfig);
router.get('/api/tenants', TenantConfigController.getAvailableTenants);

// Health check routes
router.get('/health', healthController.getHealth);
router.get('/health/readiness', healthController.getReadiness);
router.get('/health/liveness', healthController.getLiveness);

// API v2 routes (recommended) - Protegidas por autenticação
router.post(
  '/api/v2/extract-psd-data',
  authenticateToken,
  uploadMiddleware.single('psd-file'),
  psdController.extractPSDData
);

router.post(
  '/api/v2/generate-images-batch',
  authenticateToken,
  uploadMiddleware.single('psd-file'),
  validateBody(imageGenerationSchema),
  psdController.generateImagesBatch
);

router.post(
  '/api/v2/ai-generate-variations',
  authenticateToken,
  uploadMiddleware.single('psd-file'),
  psdController.generateAIVariations
);

// Legacy API routes (for backward compatibility) - Com autenticação opcional
router.post(
  '/extract-psd-data',
  optionalAuth,
  uploadMiddleware.single('psd-file'),
  psdController.extractPSDData
);

router.post(
  '/generate-images-batch',
  optionalAuth,
  uploadMiddleware.single('psd-file'),
  validateBody(imageGenerationSchema),
  psdController.generateImagesBatch
);

router.post(
  '/generate-image',
  optionalAuth,
  validateBody(singleImageGenerationSchema),
  psdController.generateSingleImage
);

export default router;