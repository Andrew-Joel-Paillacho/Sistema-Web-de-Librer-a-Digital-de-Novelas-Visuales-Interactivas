import { Router } from 'express';
import {
  getAdminMe,
  updateAdminProfile,
  changeAdminPassword,
  listUsers,
  blockUser,
  listAdmins,
  createAdmin,
  updateAdmin,
  blockAdmin,
  deleteAdmin,
  getReports,
  sendToReviewQueue,
  getReviewQueue,
  resolveAction,
  getAdminActivity,
  notifyUser, 
  resolveDirectAction,
  archiveAllData,
  getReportsForStats
} from '../controllers/admin.controller.js';
import { verifyToken, requireAdmin, requireMaster } from '../middlewares/auth.middleware.js';

const router = Router();

// El admin actual (master o administrator)
router.get('/me', verifyToken, requireAdmin, getAdminMe);

// actualizar su propio perfil
router.put('/me', verifyToken, requireAdmin, updateAdminProfile);

// Cambio de contraseña: cualquier admin
router.put('/me/password', verifyToken, requireAdmin, changeAdminPassword);

// Usuarios (creadores / lectores)
router.get('/users', verifyToken, requireAdmin, listUsers);
router.patch('/users/:id/block', verifyToken, requireAdmin, blockUser);

// Listar admins 
router.get('/admins', verifyToken, requireAdmin, listAdmins);

// CRUD solo para el master
router.post('/admins', verifyToken, requireMaster, createAdmin);
router.put('/admins/:id', verifyToken, requireMaster, updateAdmin);
router.patch('/admins/:id/block', verifyToken, requireMaster, blockAdmin);
router.delete('/admins/:id', verifyToken, requireMaster, deleteAdmin);

// Ruta para reportes (Master y Admin común pueden verla)
router.get('/reports', verifyToken, requireAdmin, getReports);
router.get('/reports/stats', verifyToken, requireAdmin, getReportsForStats);
router.get('/reviews', verifyToken, requireAdmin, getReviewQueue);
router.put('/reports/:id/review', verifyToken, requireAdmin, sendToReviewQueue);
router.post('/reports/:id/resolve', verifyToken, requireAdmin, resolveAction);
router.get('/activity', verifyToken, requireMaster, getAdminActivity);
router.post('/notify', verifyToken, requireAdmin, notifyUser);
router.post('/direct-action', verifyToken, requireAdmin, resolveDirectAction);

// Archivado (solo master)
router.post('/archive/all', verifyToken, requireMaster, archiveAllData);

export default router;