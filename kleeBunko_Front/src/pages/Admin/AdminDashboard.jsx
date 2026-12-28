import { useEffect, useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/logo_kleeBunko.png';
import { logoutUser } from '../api/auth';
import {
  listAdmins, 
  createAdmin, 
  updateAdmin, 
  blockAdmin, 
  deleteAdmin,
  updateAdminProfile, 
  changeAdminPassword,
  listUsers,
  blockUser,
  getReports, 
  getReviewQueue, 
  sendToReview, 
  resolveReportAction,
  getAdminActivity,
  resolveDirectAction,
  archiveAllData,
  getReportsForStats
} from '../api/admin';
import AdminCatalog from './AdminCatalog';
import '../../styles/Admin.css';

const MENU_ITEMS = [
  { id: 'dashboard',     label: 'Dashboard',              roles: ['master', 'administrator'] },
  { id: 'create-admin',  label: 'Crear administrador',    roles: ['master'] },
  { id: 'admins',        label: 'Administradores',        roles: ['master'] },
  { id: 'users',         label: 'Usuarios',               roles: ['master', 'administrator'] },
  { id: 'activity',      label: 'Actividad administrativa', roles: ['master'] },
  { id: 'review',        label: 'Cola de revisión',       roles: ['master', 'administrator'] },
  { id: 'catalog',       label: 'Catálogo',               roles: ['master', 'administrator'] },
  { id: 'reports',       label: 'Reportes',               roles: ['master', 'administrator'] },
  { id: 'info',          label: 'Info',                   roles: ['master', 'administrator'] },
];

const AdminDashboard = () => {
  const [user, setUser] = useState({ nombre: '', email: '', role: '', isAdmin: false });
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');

  const [adminTarget, setAdminTarget] = useState(null);
  const [fakeReportModal, setFakeReportModal] = useState(null);

  // Notificación / Confirmación personalizada (modal centrado)
  const [customAlert, setCustomAlert] = useState(null);
  // { message, type: 'success' | 'error' | 'confirm', onConfirm?: () => void }

  const showAlert = (message, type = 'success') => {
    setCustomAlert({ message, type });
  };

  const showConfirm = (message, onConfirm) => {
    setCustomAlert({ message, type: 'confirm', onConfirm });
  };

  // Estados Admin
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Users
  const [users, setUsers] = useState([]);
  const [usersSearch, setUsersSearch] = useState('');
  const [usersRole, setUsersRole] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [blockUserModal, setBlockUserModal] = useState(null);
  const [blockUserReason, setBlockUserReason] = useState('');

  // Password change
  const [changePassword, setChangePassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({currentPassword: '', newPassword: '', confirmNewPassword: '',});
  const [showPasswords, setShowPasswords] = useState({ currentPassword: false, newPassword: false, confirmNewPassword: false, createPassword: false, createConfirm: false,});

  // Estados Reportes y Cola
  const [reports, setReports] = useState([]);
  const [reviewQueue, setReviewQueue] = useState([]);
  const [statsReports, setStatsReports] = useState([]); 
  const [loadingData, setLoadingData] = useState(false);

  // Estados de Acciones (Menú y Modales)
  const [actionMenuOpen, setActionMenuOpen] = useState(null);
  const [blockModalOpen, setBlockModalOpen] = useState(null);

  // Estados conseguir actividad de administradores
  const [activityList, setActivityList] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(false);

  // Formularios
  const [createForm, setCreateForm] = useState({ full_name: '', username: '', email: '', password: '', confirmPassword: '' });
  const [editForm, setEditForm] = useState({ id: '', full_name: '', username: '', email: '' });
  const [infoForm, setInfoForm] = useState({ full_name: '', username: '', email: '' });

  // notificar
  const [actionModal, setActionModal] = useState(null); // { reportId, actionType, targetUser, maxDays }
  const [actionReason, setActionReason] = useState('');

  const [relatedReports, setRelatedReports] = useState([]);
  const [selectedReports, setSelectedReports] = useState([]);
  const [isLoadingReports, setIsLoadingReports] = useState(false);
  
  const isMaster = user.role === 'master';

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (stored) {
      const parsed = JSON.parse(stored);
      setUser(parsed);
      setInfoForm({ full_name: parsed.nombre || '', username: parsed.username || '', email: parsed.email || '' });
    }
  }, []);

  useEffect(() => {
    const fn = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setIsDropdownOpen(false);
    };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);

  useEffect(() => {
    if (activeTab === 'dashboard') {
      fetchReportsForStats();
    }
    if ((activeTab === 'admins' || activeTab === 'dashboard') && isMaster) {
      fetchAdmins();
    }
    if (activeTab === 'reports' || activeTab === 'dashboard') {
      fetchReports();
    }
    if (activeTab === 'review' || activeTab === 'dashboard') {
      fetchReviews();
    }
    if (activeTab === 'activity' && isMaster) {
      fetchActivity();
    }
    if (activeTab === 'users') {
      fetchUsers();
    }
  }, [activeTab, isMaster]);

  const fetchUsers = async () => {
    try {
      setLoadingUsers(true);
      const res = await listUsers({ q: usersSearch, role: usersRole });
      setUsers(res.users || []);
    } catch (err) { setError(err.message); }
    finally { setLoadingUsers(false); }
  };

  const fetchAdmins = async () => {
    try {
      setLoading(true);
      const res = await listAdmins();
      setAdmins(res.admins || []);
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  };

  const fetchReports = async () => {
    try {
      setLoadingData(true);
      const res = await getReports();
      setReports(res.reports || []);
    } catch (err) { setError(err.message); } finally { setLoadingData(false); }
  };

  const fetchReportsForStats = async () => {
    try {
      const res = await getReportsForStats();
      setStatsReports(res.reports || []);
    } catch (err) { 
      console.error(err); 
    }
  };

  const fetchReviews = async () => {
    try {
      setLoadingData(true);
      const res = await getReviewQueue();
      setReviewQueue(res.reviewQueue || []);
    } catch (err) { setError(err.message); } finally { setLoadingData(false); }
  };

  const fetchActivity = async () => {
    try {
      setLoadingActivity(true);
      const res = await getAdminActivity();
      setActivityList(res.activity || []);
    } catch (err) { setError(err.message); } finally { setLoadingActivity(false); }
  };

  const handleLogout = async () => {
    const token = localStorage.getItem('token');
    try { if (token) await logoutUser(token); } catch (e) { console.error(e); }
    finally {
      localStorage.removeItem('token'); localStorage.removeItem('user');
      localStorage.removeItem('persistSession'); sessionStorage.clear();
      navigate('/login');
    }
  };

  const getInitials = (name) => {
    if (!name) return 'A';
    const parts = name.trim().split(' ');
    return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
  };

  const handleReviewClick = async (reportId) => {
    try {
      await sendToReview(reportId);
      fetchReports();
    } catch (err) { showAlert(err.message, 'error'); }
  };

  const handleResolve = async (reportId, action, duration = null) => {
    try {
      await resolveReportAction(reportId, { action, duration });
      setBlockModalOpen(null);
      setActionMenuOpen(null);
      fetchReviews();
    } catch (err) { showAlert(err.message, 'error'); }
  };

  const openReportedContent = (report) => {
    if (!report?.novels?.id) {
      setFakeReportModal(report);
      return;
    }
    
    setActiveTab('catalog');
    setAdminTarget({
      novelId: report.novels.id,
      reviewId: report.review_id || null,
      textPosition: report.text_position || null,
      reportReason: report.reason, 
      reporterId: report.reporter?.id,
      reportId: report.id
    });
  };

  const handleActionSubmit = async (duration = null) => {
    if (!actionReason.trim()) return showAlert('Debes escribir un motivo.', 'error');
    try {
      await resolveReportAction(actionModal.reportId, {
        actionType: actionModal.actionType,
        targetUserId: actionModal.targetUser.id,
        reason: actionReason,
        duration
      });
      showAlert('Acción aplicada con éxito.', 'success');
      setActionModal(null);
      setActionReason('');
      setActionMenuOpen(null);

      setReviewQueue(prev => prev.filter(item => item.reports.id !== actionModal.reportId));
    } catch (err) { showAlert(err.message, 'error'); }
  };

  const openDirectAction = async (config) => {
    setActionModal(config);
    setActionReason('');
    setSelectedReports([]);
    setRelatedReports([]);
    setIsLoadingReports(true);

    try {
      const res = await getReports(); 
      const allReports = res.reports || [];
      
      const filtered = allReports.filter(r => {
        if (config.novelId && r.novel_id === config.novelId) return true;
        if (config.reviewId && r.review_id === config.reviewId) return true;
        if (config.targetUser && (r.reporter_id === config.targetUser.id || r.creator_id === config.targetUser.id)) return true;
        return false;
      });

      setRelatedReports(filtered);
      setSelectedReports(filtered.map(r => r.id));
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingReports(false);
    }
  };

  const handleDirectActionSubmit = async (duration = null) => {
    if (!actionReason.trim()) return showAlert('Debes escribir un motivo.', 'error');
    try {
      await resolveDirectAction({
        actionType: actionModal.actionType,
        targetUserId: actionModal.targetUser?.id,
        novelId: actionModal.novelId,
        reviewId: actionModal.reviewId,
        reason: actionReason,
        duration,
        reportIds: selectedReports
      });
      showAlert('Acción aplicada con éxito.', 'success');
      setActionModal(null);
      
      if (activeTab === 'users') fetchUsers();
      if (activeTab === 'reports') fetchReports();
      if (activeTab === 'review') fetchReviews();
      if (activeTab === 'activity' || isMaster) fetchActivity();
    } catch (err) { showAlert(err.message, 'error'); }
  };

  const togglePassword = (field) => {
    setShowPasswords(prev => ({ ...prev, [field]: !prev[field] }));
  };

  // --- ACCIONES DE FORMULARIOS ---
  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (createForm.password !== createForm.confirmPassword) {
      return setError('Las contraseñas no coinciden');
    }
    try {
      setLoading(true);
      await createAdmin({
        full_name: createForm.full_name,
        username: createForm.username,
        email: createForm.email,
        password: createForm.password
      });
      setSuccess('Administrador creado correctamente');
      setCreateForm({ full_name: '', username: '', email: '', password: '', confirmPassword: '' });
      fetchAdmins();
      setActiveTab('admins');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateAdmin = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    try {
      setLoading(true);
      await updateAdmin(editForm.id, {
        full_name: editForm.full_name,
        username: editForm.username,
        email: editForm.email
      });
      setSuccess('Administrador actualizado');
      setEditForm({ id: '', full_name: '', username: '', email: '' });
      fetchAdmins();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateInfo = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    try {
      setLoading(true);

      const res = await updateAdminProfile(infoForm);
      const updatedUser = {
        ...user,
        nombre: res.admin.full_name,
        username: res.admin.username,
        email: res.admin.email,
      };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);

      if (changePassword) {
        await changeAdminPassword({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
          confirmNewPassword: passwordForm.confirmNewPassword,
        });
        setPasswordForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
        setChangePassword(false);
        setSuccess('Perfil y contraseña actualizados correctamente.');
      } else {
        setSuccess('Perfil actualizado correctamente.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBlock = (id, currentStatus) => {
    showConfirm(`¿${currentStatus ? 'Desbloquear' : 'Bloquear'} a este administrador?`, async () => {
      setCustomAlert(null);
      try {
        await blockAdmin(id, !currentStatus);
        fetchAdmins();
      } catch (err) { showAlert(err.message, 'error'); }
    });
  };

  const handleDelete = (id) => {
    showConfirm('¿Eliminar permanentemente a este administrador? Esta acción no se puede deshacer.', async () => {
      setCustomAlert(null);
      try {
        await deleteAdmin(id);
        fetchAdmins();
      } catch (err) { showAlert(err.message, 'error'); }
    });
  };

  const availableMenu = MENU_ITEMS.filter(item => item.roles.includes(user.role));

  const getReportBadge = (report) => {
    if (report.review_id) return { text: 'Reseña', className: 'badge-review' };
    if (report.text_position) return { text: 'Texto', className: 'badge-text' };
    return { text: 'Novela', className: 'badge-novel' };
  };

  const novelStats = useMemo(() => {
    const stats = {};
    
    statsReports.forEach(r => {
      const novelId = r.novel_id;
      if (!novelId) return;

      if (!stats[novelId]) {
        stats[novelId] = {
          id: novelId,
          title: r.novels?.title,
          cover_url: r.novels?.cover_url,
          reportsCount: 0,
          reviewsCount: r.novels?.reviews?.[0]?.count || 0
        };
      }

      stats[novelId].reportsCount += 1;
    });

    return Object.values(stats)
      .sort((a, b) => b.reportsCount - a.reportsCount) 
      .slice(0, 10);
  }, [statsReports]);

  const maxStatValue = Math.max(...novelStats.map(s => Math.max(s.reportsCount, s.reviewsCount)), 1);

  const ReportCard = ({ report, isQueue, actionTaken }) => {
    const badge = getReportBadge(report);
    const date = new Date(report.created_at).toLocaleDateString('es-ES', {
      day: 'numeric', month: 'short', year: 'numeric',
    });

    const isResolved = actionTaken && actionTaken !== 'en_revision';

    return (
      <div className="report-card">
        <span className={`report-badge ${badge.className}`}>{badge.text}</span>

        <div className="report-card-top">
          <div
            className="report-cover"
            style={{
              backgroundImage: report.novels?.cover_url
                ? `url(${report.novels.cover_url})`
                : 'none',
            }}
          >
            {!report.novels?.cover_url && <span>Sin Portada</span>}
          </div>

          <div className="report-info-top">
            <h3 className="report-novel-title">
              {report.novels?.title || 'Novela Desconocida'}
            </h3>
            <p className="report-id-line">
              ID novela: <code>{report.novels?.id || 'N/A'}</code>
            </p>
            <p className="report-date">Reportado el {date}</p>
          </div>
        </div>

        <div className="report-users-grid">
          <div className="report-user-box">
            <span className="report-user-role">Reporta</span>
            <span className="report-user-name">
              {report.reporter?.nombre || 'Desconocido'}
            </span>
            <span className="report-user-meta">
              @{report.reporter?.username || '—'}
            </span>
            <code className="report-user-id">
              ID: {report.reporter?.id || '—'}
            </code>
          </div>

          <div className="report-user-box">
            <span className="report-user-role">Reportado</span>
            <span className="report-user-name">
              {report.reported?.nombre || 'Desconocido'}
            </span>
            <span className="report-user-meta">
              @{report.reported?.username || '—'}
            </span>
            <code className="report-user-id">
              ID: {report.reported?.id || '—'}
            </code>
          </div>
        </div>

        <div className="report-footer-row">
          <div className="report-reason-box">
            <span className="report-reason-label">Motivo:</span>
            <p className="report-reason-text">{report.reason}</p>
          </div>

          <div className="report-action-container">
            {!isQueue ? (
              <button className="btn-round-action btn-review" onClick={() => handleReviewClick(report.id)}>
                Revisar
              </button>
            ) : isResolved ? (
              <span className="status-resolved" style={{ color: '#2ed573', fontWeight: 'bold' }}>
                Acción tomada: {actionTaken}
              </span>
            ) : (
              <div className="action-dropdown-wrapper" style={{ display: 'flex', gap: '10px' }}>
                <button className="btn-round-action btn-view" onClick={() => openReportedContent(report)}>
                  Ver
                </button>

                <div style={{ position: 'relative' }}>
                  <button className="btn-round-action btn-actions" onClick={() => setActionMenuOpen(actionMenuOpen === report.id ? null : report.id)}>
                    Acciones
                  </button>

                  {actionMenuOpen === report.id && (
                    <div className="action-menu">
                      <div style={{ padding: '8px 12px', fontSize: '0.7rem', color: '#9aa3af', fontWeight: 'bold' }}>
                        ¿A quién actuar?
                      </div>
                      <button onClick={() => setActionModal({ reportId: report.id, actionType: 'notify', targetUser: report.reported, reportData: report })}>
                        Notificar Creador
                      </button>
                      <button onClick={() => setActionModal({ reportId: report.id, actionType: 'notify', targetUser: report.reporter, reportData: report })}>
                        Notificar Reportero
                      </button>
                      <button onClick={() => setActionModal({ reportId: report.id, actionType: 'block', targetUser: report.reported, reportData: report })} style={{ color: '#ff8394' }}>
                        Bloquear Creador
                      </button>
                      <button onClick={() => setActionModal({ reportId: report.id, actionType: 'block', targetUser: report.reporter, reportData: report })} style={{ color: '#ff8394' }}>
                        Bloquear Reportero
                      </button>
                      
                      {report.review_id && (
                        <>
                          <div style={{ height: '1px', background: '#374151', margin: '4px 0' }} />
                          <button onClick={() => setActionModal({ reportId: report.id, actionType: 'delete_review', targetUser: report.reported, reportData: report })} style={{ color: '#F1C40F' }}>
                            Eliminar Reseña y Notificar
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const MiniReportCard = ({ report }) => {
    const badge = getReportBadge(report);
    return (
      <div className="mini-report-card" onClick={() => openReportedContent(report)}>
        <div className="mini-report-cover" style={{ backgroundImage: report.novels?.cover_url ? `url(${report.novels.cover_url})` : 'none' }}>
          {!report.novels?.cover_url && <span>Sin Portada</span>}
        </div>
        <div className="mini-report-content">
          <span className={`report-badge ${badge.className}`} style={{ position: 'static', alignSelf: 'flex-start', marginBottom: '4px' }}>
            {badge.text}
          </span>
          <h4 className="mini-report-title">{report.novels?.title || 'Novela Desconocida'}</h4>
          <p className="mini-report-user">Reportado: <strong>@{report.reported?.username || '—'}</strong></p>
        </div>
      </div>
    );
  };

  const EyeButton = ({ visible, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className="admin-eye-btn"
      tabIndex={-1}
      aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
    >
      {visible ? (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </svg>
      ) : (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
    </button>
  );

  return (
    <div className="admin-container">
      {/* ================= HEADER ================= */}
      <header className="admin-header">
        <div className="admin-header-left">
          <div className="admin-header-brand">
            <img src={logo} alt="Logo" className="admin-header-logo" />
            <h1 className="admin-header-title">
              <span className="title-word-one">Klee</span>
              <span className="title-word-two">Bunko</span>
            </h1>
          </div>
          {user.isAdmin && (
            <span className={`admin-role-badge admin-role-badge-${user.role}`}>
              {isMaster ? 'Master' : 'Administrador'}
            </span>
          )}
        </div>

        <div className="admin-header-profile" onClick={() => setIsDropdownOpen(v => !v)}>
          <div className="admin-profile-avatar">{getInitials(user.nombre)}</div>
          <span className="admin-profile-name">{user.nombre || 'Admin'}</span>
          <svg className={`admin-profile-arrow ${isDropdownOpen ? 'open' : ''}`} xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>

          {isDropdownOpen && (
            <div className="admin-profile-dropdown" ref={dropdownRef}>
              <div className="admin-dropdown-header">
                <p className="admin-dropdown-name">{user.nombre}</p>
                <p className="admin-dropdown-email">{user.email}</p>
              </div>
              <div className="admin-dropdown-menu">
                <button onClick={handleLogout} className="admin-dropdown-item logout">Cerrar Sesión</button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ================= BODY ================= */}
      <div className="admin-body">
        <aside className="admin-sidebar">
          <h2 className="admin-sidebar-title">Menú</h2>
          <div className="admin-sidebar-divider"></div>
          <nav className="admin-sidebar-nav">
            {availableMenu.map((item) => (
              <button
                key={item.id}
                className={`admin-menu-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => { setActiveTab(item.id); setError(''); setSuccess(''); }}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="admin-main-content">
          {error && <div className="admin-alert admin-alert-error">{error}</div>}
          {success && <div className="admin-alert admin-alert-success">{success}</div>}

          {/* --- TAB: DASHBOARD --- */}
          {activeTab === 'dashboard' && (
            <div className="admin-tab-content">
              
              {isMaster && (
                <div className="admin-stats-grid" style={{ marginBottom: '20px' }}>
                  <div className="admin-stat-card">
                    <span className="admin-stat-num">{admins.length}</span>
                    <span className="admin-stat-label">Administradores Totales</span>
                  </div>
                  <div className="admin-stat-card">
                    <span className="admin-stat-num">{admins.filter(a => !a.is_blocked).length}</span>
                    <span className="admin-stat-label">Activos</span>
                  </div>
                  <div className="admin-stat-card">
                    <span className="admin-stat-num">{admins.filter(a => a.is_blocked).length}</span>
                    <span className="admin-stat-label">Bloqueados</span>
                  </div>
                </div>
              )}

              {statsReports.length > 0 && (
                <div className="dashboard-section" style={{ marginTop: '20px' }}>
                  <div className="dashboard-section-header">
                    <h3 className="dashboard-section-title">Novelas con más infracciones</h3>
                  </div>
                  
                  <div className="admin-chart-container">
                    {novelStats.map(novel => (
                      <div key={`chart-${novel.id}`} className="chart-row">
                        <span className="chart-label" title={novel.title}>{novel.title}</span>
                        <div className="chart-bars">
                          <div className="chart-bar-wrapper">
                            <div 
                              className="chart-bar bar-turquoise" 
                              style={{ width: `${(novel.reviewsCount / maxStatValue) * 100}%` }}
                            ></div>
                            <span className="chart-value">{novel.reviewsCount}</span>
                          </div>
                          <div className="chart-bar-wrapper">
                            <div 
                              className="chart-bar bar-red" 
                              style={{ width: `${(novel.reportsCount / maxStatValue) * 100}%` }}
                            ></div>
                            <span className="chart-value">{novel.reportsCount}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="admin-table-container" style={{ marginTop: '10px', overflowX: 'auto' }}>
                    <table className="admin-table stat-table">
                      <thead>
                        <tr>
                          <th style={{ width: '120px', minWidth: '120px' }}></th>
                          {novelStats.map(novel => (
                            <th key={`th-${novel.id}`} style={{ textAlign: 'center', minWidth: '120px' }}>
                              <div className="stat-novel-header">
                                <div 
                                  className="stat-novel-cover" 
                                  style={{ backgroundImage: novel.cover_url ? `url(${novel.cover_url})` : 'none' }}
                                >
                                  {!novel.cover_url && <span>?</span>}
                                </div>
                                <span className="stat-novel-title" title={novel.title}>{novel.title}</span>
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td style={{ fontWeight: 'bold', color: '#9aa3af' }}>Reportes</td>
                          {novelStats.map(novel => (
                            <td key={`rep-${novel.id}`} style={{ textAlign: 'center', fontWeight: 'bold', color: 'var(--color_principal_dos)', fontSize: '1.2rem' }}>
                              {novel.reportsCount}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ fontWeight: 'bold', color: '#9aa3af' }}>Reseñas</td>
                          {novelStats.map(novel => (
                            <td key={`rev-${novel.id}`} style={{ textAlign: 'center', fontWeight: 'bold', color: 'var(--color_principal_tres)', fontSize: '1.2rem' }}>
                              {novel.reviewsCount}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="dashboard-see-more" onClick={() => setActiveTab('catalog')}>
                    Ver el catálogo
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                  </div>
                </div>
              )}

              <div className="dashboard-section">
                <div className="dashboard-section-header">
                  <h3 className="dashboard-section-title">En tu Cola de Revisión</h3>
                </div>
                {loadingData ? (
                  <p className="admin-empty">Cargando cola...</p>
                ) : reviewQueue.length === 0 ? (
                  <div className="admin-placeholder" style={{ padding: '30px' }}><p>No tienes reportes en tu cola.</p></div>
                ) : (
                  <>
                    <div className="dashboard-mini-grid">
                      {reviewQueue.slice(0, 10).map(item => (
                        <MiniReportCard key={item.id} report={item.reports} />
                      ))}
                    </div>
                    <div className="dashboard-see-more" onClick={() => setActiveTab('review')}>
                      Ver cola de revisión completa
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                    </div>
                  </>
                )}
              </div>

              <div className="dashboard-section">
                <div className="dashboard-section-header">
                  <h3 className="dashboard-section-title">Reportes Recientes</h3>
                </div>
                {loadingData ? (
                  <p className="admin-empty">Cargando reportes...</p>
                ) : reports.length === 0 ? (
                  <div className="admin-placeholder" style={{ padding: '30px' }}><p>No hay reportes nuevos.</p></div>
                ) : (
                  <>
                    <div className="dashboard-mini-grid">
                      {reports.slice(0, 10).map(report => (
                        <MiniReportCard key={report.id} report={report} />
                      ))}
                    </div>
                    <div className="dashboard-see-more" onClick={() => setActiveTab('reports')}>
                      Ver todos los reportes
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                    </div>
                  </>
                )}
              </div>

            </div>
          )}

          {/* --- TAB: CREAR ADMINISTRADOR --- */}
          {activeTab === 'create-admin' && isMaster && (
            <div className="admin-tab-content">
              <h2 className="admin-tab-title">Crear Administrador</h2>
              <p className="admin-tab-sub">Añade un nuevo miembro al equipo administrativo.</p>
              
              <form className="admin-form-card" onSubmit={handleCreateAdmin}>
                <div className="admin-form-group">
                  <label>Nombre completo</label>
                  <input type="text" value={createForm.full_name} onChange={e => setCreateForm({...createForm, full_name: e.target.value})} required />
                </div>
                <div className="admin-form-group">
                  <label>Nombre de usuario</label>
                  <input type="text" value={createForm.username} onChange={e => setCreateForm({...createForm, username: e.target.value})} required />
                </div>
                <div className="admin-form-group">
                  <label>Correo electrónico</label>
                  <input type="email" value={createForm.email} onChange={e => setCreateForm({...createForm, email: e.target.value})} required />
                </div>
                <div className="admin-form-group">
                  <label>Contraseña</label>
                  <div className="admin-password-wrapper">
                    <input
                      type={showPasswords.createPassword ? 'text' : 'password'}
                      value={createForm.password}
                      onChange={e => setCreateForm({...createForm, password: e.target.value})}
                      minLength={6}
                      required
                    />
                    <EyeButton
                      visible={showPasswords.createPassword}
                      onClick={() => togglePassword('createPassword')}
                    />
                  </div>
                </div>
                <div className="admin-form-group">
                  <label>Confirmar contraseña</label>
                  <div className="admin-password-wrapper">
                    <input
                      type={showPasswords.createConfirm ? 'text' : 'password'}
                      value={createForm.confirmPassword}
                      onChange={e => setCreateForm({...createForm, confirmPassword: e.target.value})}
                      minLength={6}
                      required
                    />
                    <EyeButton
                      visible={showPasswords.createConfirm}
                      onClick={() => togglePassword('createConfirm')}
                    />
                  </div>
                </div>
                <button type="submit" className="admin-btn-primary" disabled={loading}>
                  {loading ? 'Creando...' : 'Crear administrador'}
                </button>
              </form>
            </div>
          )}

          {/* --- TAB: LISTA DE ADMINISTRADORES --- */}
          {activeTab === 'admins' && isMaster && (
            <div className="admin-tab-content">
              <h2 className="admin-tab-title">Administradores</h2>
              <p className="admin-tab-sub">Listado y gestión del equipo.</p>
              
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Nombre</th>
                      <th>Usuario</th>
                      <th>Correo</th>
                      <th>Rol</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {admins.map(adm => (
                      <tr key={adm.id} className={adm.is_blocked ? 'row-blocked' : ''}>
                        <td>{adm.full_name}</td>
                        <td>{adm.username}</td>
                        <td>{adm.email}</td>
                        <td>
                          <span className={`role-chip role-${adm.role}`}>
                            {adm.role === 'master' ? 'Master' : 'Admin'}
                          </span>
                        </td>
                        <td>
                          <span className={`status-chip ${adm.is_blocked ? 'status-blocked' : 'status-active'}`}>
                            {adm.is_blocked ? 'Bloqueado' : 'Activo'}
                          </span>
                        </td>
                        <td>
                          {adm.role === 'master' ? (
                            <span className="admin-muted">—</span>
                          ) : (
                            <div className="admin-actions">
                              <button onClick={() => setEditForm(adm)}>Editar</button>
                              <button onClick={() => handleBlock(adm.id, adm.is_blocked)}>{adm.is_blocked ? 'Desbloquear' : 'Bloquear'}</button>
                              <button className="danger" onClick={() => handleDelete(adm.id)}>Eliminar</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* --- TAB: USUARIOS --- */}
          {activeTab === 'users' && (
            <div className="admin-tab-content">
              <h2 className="admin-tab-title">Usuarios</h2>
              <p className="admin-tab-sub">Creadores y lectores de KleeBunko.</p>

              <div className="admin-filters-row">
                <input
                  type="text"
                  placeholder="Buscar por nombre, usuario o correo..."
                  value={usersSearch}
                  onChange={(e) => setUsersSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
                  className="admin-search-input"
                />
                <select
                  value={usersRole}
                  onChange={(e) => { setUsersRole(e.target.value); }}
                  className="admin-select"
                >
                  <option value="">Todos los roles</option>
                  <option value="reader">Lector</option>
                  <option value="creator">Creador</option>
                  <option value="dual">Dual</option>
                </select>
                <button onClick={fetchUsers} className="admin-btn-primary" disabled={loadingUsers}>
                  {loadingUsers ? 'Buscando...' : 'Buscar'}
                </button>
              </div>

              {loadingUsers ? (
                <p className="admin-empty">Cargando usuarios...</p>
              ) : users.length === 0 ? (
                <div className="admin-placeholder"><p>No hay usuarios que coincidan.</p></div>
              ) : (
                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Avatar</th>
                        <th>Nombre</th>
                        <th>Usuario</th>
                        <th>Correo</th>
                        <th>Rol</th>
                        <th>Klee Coins</th>
                        <th>Estado</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id} className={u.is_blocked ? 'row-blocked' : ''}>
                          <td>
                            <div className="admin-user-avatar">
                              {u.avatar_url ? (
                                <img src={u.avatar_url} alt={u.username} />
                              ) : (
                                <span>{(u.nombre || '?').substring(0, 2).toUpperCase()}</span>
                              )}
                            </div>
                          </td>
                          <td>{u.nombre}</td>
                          <td>@{u.username}</td>
                          <td>{u.email}</td>
                          <td>
                            <span className={`role-chip role-${u.role}`}>
                              {u.role === 'reader' ? 'Lector' : u.role === 'creator' ? 'Creador' : 'Dual'}
                            </span>
                          </td>
                          <td>{u.klee_coins ?? 0}</td>
                          <td>
                            <span className={`status-chip ${u.is_blocked ? 'status-blocked' : 'status-active'}`}>
                              {u.is_blocked ? 'Bloqueado' : 'Activo'}
                            </span>
                          </td>
                          <td>
                            {u.is_blocked ? (
                              <button
                                onClick={async () => {
                                  await blockUser(u.id, null); 
                                  fetchUsers();
                                }}
                              >
                                Desbloquear
                              </button>
                            ) : (
                              <button
                                className="danger"
                                onClick={() => setBlockUserModal(u)} 
                              >
                                Bloquear
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* --- TAB: ACTIVIDAD ADMINISTRATIVA --- */}
          {activeTab === 'activity' && isMaster && (
            <div className="admin-tab-content">

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h2 className="admin-tab-title">Actividad Administrativa</h2>
                </div>
                <button
                  className="admin-btn-primary"
                  onClick={() => {
                    showConfirm('Se archivará la actividad y los reportes resueltos del MES ANTERIOR en el bucket. ¿Continuar?', async () => {
                      setCustomAlert(null);
                      try {
                        const res = await archiveAllData();
                        showAlert(res.message, 'success');
                        fetchActivity();
                        fetchReports(); 
                      } catch (e) { 
                        showAlert(e.message, 'error'); 
                      }
                    });
                  }}
                >
                  Guardar y Limpiar Historial
                </button>
              </div>
              <p className="admin-tab-sub">Registro de todos los reportes tomados por el equipo.</p>
              
              {loadingActivity ? (
                <p className="admin-empty">Cargando historial...</p>
              ) : activityList.length === 0 ? (
                <div className="admin-placeholder"><p>No hay actividad registrada aún.</p></div>
              ) : (
                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Administrador</th>
                        <th>Tipo de Reporte</th>
                        <th>Usuario Afectado</th>
                        <th>Acción Tomada</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activityList.map(act => {
                        const dt = new Date(act.created_at);
                        const time = dt.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                        const date = dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
                        
                        const isPending = act.accion_tomada === 'en_revision';
                        
                        const typeText = act.report_type === 'reseña' ? 'Reseña' : 
                                        act.report_type === 'texto' ? 'Texto' : 
                                        act.report_type === 'acción directa' ? 'Acción Directa' : 'Novela';

                        let affectedUser = '—';
                        let cleanAction = act.accion_tomada;
                        
                        if (act.accion_tomada && act.accion_tomada.includes('(@')) {
                          const match = act.accion_tomada.match(/\(@([^)]+)\)/);
                          if (match) {
                            affectedUser = `@${match[1]}`;
                            cleanAction = act.accion_tomada.replace(`(@${match[1]})`, '').trim();
                          }
                        }

                        return (
                          <tr key={act.id}>
                            <td>
                              <div>{date}</div>
                              <div style={{ fontSize: '0.75rem', color: '#9aa3af' }}>{time}</div>
                            </td>
                            <td>
                              <div style={{fontWeight: '600'}}>{act.admin_users?.full_name || 'Admin'}</div>
                              <div style={{fontSize: '0.75rem', color: '#9aa3af'}}>{act.admin_users?.email}</div>
                            </td>
                            <td>
                              <span className={`report-badge badge-${act.report_type}`} style={{position: 'static'}}>
                                {typeText}
                              </span>
                            </td>
                            <td>
                              <strong style={{ color: 'var(--color_principal_tres)' }}>{affectedUser}</strong>
                            </td>
                            <td>
                              <span className={`status-chip ${isPending ? 'status-pending' : 'status-resolved-chip'}`}>
                                {isPending ? 'En revisión' : cleanAction}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* --- TAB: COLA DE REVISIÓN --- */}
          {activeTab === 'review' && (
            <div className="admin-tab-content">
              <h2 className="admin-tab-title">Cola de Revisión</h2>
              <p className="admin-tab-sub">Reportes que has tomado y están bajo tu revisión.</p>
              
              {loadingData ? (
                <p className="admin-empty">Cargando cola...</p>
              ) : reviewQueue.length === 0 ? (
                <div className="admin-placeholder"><p>No tienes reportes en tu cola.</p></div>
              ) : (
                <div className="admin-reports-grid">
                  {reviewQueue.map(item => (
                    <ReportCard key={item.id} report={item.reports} isQueue={true} actionTaken={item.accion_tomada} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* --- TAB: CATÁLOGO --- */}
          {activeTab === 'catalog' && (
            <AdminCatalog 
              adminTarget={adminTarget} 
              clearTarget={() => setAdminTarget(null)} 
              onDirectAction={openDirectAction}
            />
          )}

          {/* --- TAB: REPORTES --- */}
          {activeTab === 'reports' && (
            <div className="admin-tab-content">
              <h2 className="admin-tab-title">Reportes</h2>
              <p className="admin-tab-sub">Revisa las infracciones y quejas de la comunidad.</p>
              
              {loadingData ? (
                <p className="admin-empty">Cargando reportes...</p>
              ) : reports.length === 0 ? (
                <div className="admin-placeholder"><p>No hay reportes pendientes.</p></div>
              ) : (
                <div className="admin-reports-grid">
                  {reports.map(report => <ReportCard key={report.id} report={report} isQueue={false} />)}
                </div>
              )}
            </div>
          )}

          {/* --- TAB: INFO --- */}
          {activeTab === 'info' && (
            <div className="admin-tab-content">
              <h2 className="admin-tab-title">Mi Información</h2>
              <p className="admin-tab-sub">
                Actualiza tus datos de acceso. Si cambias el correo, deberás usarlo en tu próximo inicio de sesión.
              </p>

              <form className="admin-form-card" onSubmit={handleUpdateInfo}>
                <div className="admin-form-group">
                  <label>Nombre completo</label>
                  <input
                    type="text" value={infoForm.full_name}
                    onChange={(e) => setInfoForm({ ...infoForm, full_name: e.target.value })}
                    required
                  />
                </div>
                <div className="admin-form-group">
                  <label>Nombre de usuario</label>
                  <input
                    type="text" value={infoForm.username}
                    onChange={(e) => setInfoForm({ ...infoForm, username: e.target.value })}
                    required
                  />
                </div>
                <div className="admin-form-group">
                  <label>Correo electrónico</label>
                  <input
                    type="email" value={infoForm.email}
                    onChange={(e) => setInfoForm({ ...infoForm, email: e.target.value })}
                    required
                  />
                </div>

                <label className="admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={changePassword}
                    onChange={(e) => setChangePassword(e.target.checked)}
                  />
                  Cambiar contraseña
                </label>

                {changePassword && (
                  <div className="admin-password-fields">
                    <div className="admin-form-group">
                      <label>Contraseña actual</label>
                      <div className="admin-password-wrapper">
                        <input
                          type={showPasswords.currentPassword ? 'text' : 'password'}
                          value={passwordForm.currentPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                          required={changePassword}
                        />
                        <EyeButton
                          visible={showPasswords.currentPassword}
                          onClick={() => togglePassword('currentPassword')}
                        />
                      </div>
                    </div>
                    <div className="admin-form-group">
                      <label>Nueva contraseña</label>
                      <div className="admin-password-wrapper">
                        <input
                          type={showPasswords.newPassword ? 'text' : 'password'}
                          value={passwordForm.newPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                          minLength={6}
                          required={changePassword}
                        />
                        <EyeButton
                          visible={showPasswords.newPassword}
                          onClick={() => togglePassword('newPassword')}
                        />
                      </div>
                    </div>
                    <div className="admin-form-group">
                      <label>Confirmar nueva contraseña</label>
                      <div className="admin-password-wrapper">
                        <input
                          type={showPasswords.confirmNewPassword ? 'text' : 'password'}
                          value={passwordForm.confirmNewPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, confirmNewPassword: e.target.value })}
                          minLength={6}
                          required={changePassword}
                        />
                        <EyeButton
                          visible={showPasswords.confirmNewPassword}
                          onClick={() => togglePassword('confirmNewPassword')}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <button type="submit" className="admin-btn-primary" disabled={loading}>
                  {loading ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </form>
            </div>
          )}

        </main>
      </div>

      {/* MODAL DE EDICIÓN RÁPIDA */}
      {editForm.id && (
        <div className="admin-modal-overlay" onClick={() => setEditForm({ id: '', full_name: '', username: '', email: '' })}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <h3 className="admin-modal-title">Editar Administrador</h3>
            <form onSubmit={handleUpdateAdmin} className="admin-form">
              <div className="admin-form-group">
                <label>Nombre completo</label>
                <input type="text" value={editForm.full_name} onChange={e => setEditForm({...editForm, full_name: e.target.value})} required />
              </div>
              <div className="admin-form-group">
                <label>Nombre de usuario</label>
                <input type="text" value={editForm.username} onChange={e => setEditForm({...editForm, username: e.target.value})} required />
              </div>
              <div className="admin-form-group">
                <label>Correo electrónico</label>
                <input type="email" value={editForm.email} onChange={e => setEditForm({...editForm, email: e.target.value})} required />
              </div>
              <div className="admin-modal-actions">
                <button type="button" className="admin-btn-secondary" onClick={() => setEditForm({ id: '', full_name: '', username: '', email: '' })}>Cancelar</button>
                <button type="submit" className="admin-btn-primary" disabled={loading}>Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE BLOQUEO */}
      {blockModalOpen && (
        <div className="admin-modal-overlay" onClick={() => setBlockModalOpen(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <h3 className="admin-modal-title">Aplicar Bloqueo</h3>
            <p className="admin-tab-sub" style={{marginBottom: '20px'}}>Selecciona la duración del bloqueo para el infractor.</p>
            
            <div className="block-options-grid">
              <button onClick={() => handleResolve(blockModalOpen, 'block', '1_week')}>1 Semana</button>
              <button onClick={() => handleResolve(blockModalOpen, 'block', '2_weeks')}>2 Semanas</button>
              <button onClick={() => handleResolve(blockModalOpen, 'block', '1_month')}>1 Mes</button>
              <button onClick={() => handleResolve(blockModalOpen, 'block', '3_months')}>3 Meses</button>
              <button onClick={() => handleResolve(blockModalOpen, 'block', '6_months')}>6 Meses</button>
              <button className="btn-danger" onClick={() => handleResolve(blockModalOpen, 'block', 'permanent')}>Definitivo</button>
            </div>
            
            <div className="admin-modal-actions" style={{marginTop: '24px'}}>
              <button className="admin-btn-secondary" onClick={() => setBlockModalOpen(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {blockUserModal && (
        <div className="admin-modal-overlay" onClick={() => setBlockUserModal(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-modal-title">
              Bloquear a @{blockUserModal.username}
            </h3>
            <p className="admin-tab-sub" style={{ marginBottom: '20px' }}>
              Selecciona la duración del bloqueo.
            </p>

            <div className="admin-form-group" style={{ marginBottom: '16px' }}>
              <label>Motivo del bloqueo</label>
              <textarea
                value={blockUserReason}
                onChange={(e) => setBlockUserReason(e.target.value)}
                rows={2}
                placeholder="Ej: Lenguaje ofensivo en reseñas..."
                style={{
                  padding: '10px',
                  borderRadius: '8px',
                  background: 'var(--color_principal_cuatro)',
                  color: '#fff',
                  border: '1px solid #374151',
                  width: '100%',
                }}
              />
            </div>

            <div className="block-options-grid">
              {[
                ['1_week', '1 Semana'], ['2_weeks', '2 Semanas'], ['1_month', '1 Mes'],
                ['3_months', '3 Meses'], ['6_months', '6 Meses'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  onClick={async () => {
                    await blockUser(blockUserModal.id, value, blockUserReason);
                    setBlockUserReason('');
                    setBlockUserModal(null);
                    fetchUsers();
                  }}
                >
                  {label}
                </button>
              ))}
              <button
                className="btn-danger"
                onClick={async () => {
                  await blockUser(blockUserModal.id, 'permanent', blockUserReason);
                  setBlockUserReason('');
                  setBlockUserModal(null);
                  fetchUsers();
                }}
              >
                Definitivo
              </button>
            </div>

            <div className="admin-modal-actions" style={{ marginTop: '24px' }}>
              <button className="admin-btn-secondary" onClick={() => { setBlockUserReason(''); setBlockUserModal(null); }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE REPORTE FALSO */}
      {fakeReportModal && (
        <div className="admin-modal-overlay" onClick={() => setFakeReportModal(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="admin-modal-title">Reporte sin Novela Asociada</h3>
            <p className="admin-tab-sub">Este reporte no apunta a una novela existente o válida.</p>
            
            <div style={{ background: '#1f2937', padding: '16px', borderRadius: '8px', marginBottom: '20px' }}>
              <p><strong>Reportado por:</strong> {fakeReportModal.reporter?.nombre} (@{fakeReportModal.reporter?.username})</p>
              <p style={{ marginTop: '8px' }}><strong>Motivo:</strong> {fakeReportModal.reason}</p>
            </div>

            <div className="admin-modal-actions">
              <button className="admin-btn-secondary" onClick={() => setFakeReportModal(null)}>Cerrar</button>
              <button 
                className="admin-btn-primary" 
                onClick={async () => {
                  try {
                    const { notifyUser } = await import('../api/admin');
                    await notifyUser({
                      userId: fakeReportModal.reporter?.id,
                      reason: `Advertencia por reporte falso: ${fakeReportModal.reason}`,
                      type: 'report'
                    });
                    showAlert('Notificación enviada al usuario.', 'success');
                    setFakeReportModal(null);
                  } catch (e) { showAlert(e.message, 'error'); }
                }}
              >
                Notificar al Reportero
              </button>
            </div>
          </div>
        </div>
      )}

      {actionModal && (
        <div className="admin-modal-overlay" onClick={() => setActionModal(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <h3 className="admin-modal-title">
              {actionModal.actionType === 'block' ? 'Bloquear Usuario' : 
              actionModal.actionType === 'delete_review' ? 'Eliminar Reseña' :
              actionModal.actionType === 'unpublish' ? 'Despublicar Novela' : 'Notificar Usuario'}
            </h3>
            
            <p className="admin-tab-sub">
              Acción dirigida a: <strong>{actionModal.targetUser?.username ? `@${actionModal.targetUser.username}` : actionModal.novelTitle || 'Objetivo'}</strong>
            </p>

            <div className="admin-form-group">
              <label>Motivo de la acción (Obligatorio)</label>
              <textarea 
                value={actionReason} 
                onChange={e => setActionReason(e.target.value)}
                rows={3}
                style={{ padding: '10px', borderRadius: '8px', background: 'var(--color_principal_cuatro)', color: '#fff', border: '1px solid #374151', width: '100%' }}
                placeholder="Escribe el motivo que verá el usuario..."
              />
            </div>

            <div style={{ marginTop: '20px' }}>
              <p style={{ fontSize: '0.85rem', color: '#9aa3af', marginBottom: '8px' }}>Reportes asociados (selecciona cuáles resolver):</p>
              {isLoadingReports ? (
                <p style={{ fontSize: '0.8rem', color: '#9aa3af' }}>Buscando reportes...</p>
              ) : relatedReports.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: '#9aa3af', fontStyle: 'italic' }}>No hay reportes pendientes para este elemento. Se registrará como "Acción Directa".</p>
              ) : (
                <div style={{ background: '#1f2937', borderRadius: '8px', padding: '10px', maxHeight: '150px', overflowY: 'auto' }}>
                  {relatedReports.map(r => (
                    <label key={r.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '8px 0', borderBottom: '1px solid #374151', cursor: 'pointer' }}>
                      <input 
                        type="checkbox" 
                        checked={selectedReports.includes(r.id)} 
                        onChange={(e) => {
                          if (e.target.checked) setSelectedReports(prev => [...prev, r.id]);
                          else setSelectedReports(prev => prev.filter(id => id !== r.id));
                        }}
                        style={{ marginTop: '4px' }}
                      />
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: '0.85rem', margin: 0, color: '#fff' }}><strong>Motivo:</strong> {r.reason}</p>
                        <span style={{ fontSize: '0.75rem', color: '#9aa3af' }}>Reportado por: @{r.reporter?.username}</span>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {actionModal.actionType === 'block' && (
              <div style={{ marginTop: '16px' }}>
                <p style={{ fontSize: '0.85rem', marginBottom: '8px', color: '#9aa3af' }}>Duración del bloqueo (inicia en 3 días):</p>
                <div className="block-options-grid">
                  <button onClick={() => handleDirectActionSubmit('1_week')}>1 Semana</button>
                  <button onClick={() => handleDirectActionSubmit('2_weeks')}>2 Semanas</button>
                  <button onClick={() => handleDirectActionSubmit('1_month')}>1 Mes</button>
                  <button onClick={() => handleDirectActionSubmit('3_months')}>3 Meses</button>
                  <button onClick={() => handleDirectActionSubmit('6_months')}>6 Meses</button>
                  <button className="btn-danger" onClick={() => handleDirectActionSubmit('permanent')}>Definitivo</button>
                </div>
              </div>
            )}

            {actionModal.actionType !== 'block' && (
              <div className="admin-modal-actions" style={{ marginTop: '20px' }}>
                <button className="admin-btn-secondary" onClick={() => setActionModal(null)}>Cancelar</button>
                <button className="admin-btn-primary" onClick={() => handleDirectActionSubmit()}>
                  Confirmar Acción
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL DE NOTIFICACIÓN / CONFIRMACIÓN CENTRADO */}
      {customAlert && (
        <div
          className="admin-modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
          onClick={() => setCustomAlert(null)}
        >
          <div
            className="admin-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--color_principal_cinco)',
              border: '1px solid var(--color_principal_tres)',
              borderRadius: '12px',
              padding: '24px 28px',
              minWidth: '320px',
              maxWidth: '480px',
              textAlign: 'center',
              boxShadow: '0 10px 40px rgba(0,0,0,0.6)',
            }}
          >
            <h3
              className="admin-modal-title"
              style={{
                color: customAlert.type === 'error' ? '#ff8394' : 'var(--color_principal_tres)',
                marginBottom: '12px',
              }}
            >
              {customAlert.type === 'error' ? 'Error' : customAlert.type === 'confirm' ? 'Confirmar' : 'Éxito'}
            </h3>
            <p style={{ color: 'var(--color_principal_uno)', marginBottom: '20px' }}>
              {customAlert.message}
            </p>

            {customAlert.type === 'confirm' ? (
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                <button
                  className="admin-btn-secondary"
                  onClick={() => setCustomAlert(null)}
                  style={{ padding: '10px 24px', borderRadius: '8px' }}
                >
                  Cancelar
                </button>
                <button
                  className="admin-btn-primary"
                  onClick={() => {
                    if (typeof customAlert.onConfirm === 'function') customAlert.onConfirm();
                  }}
                  style={{ padding: '10px 24px', borderRadius: '8px' }}
                >
                  Confirmar
                </button>
              </div>
            ) : (
              <button
                className="admin-btn-primary"
                onClick={() => setCustomAlert(null)}
                style={{ padding: '10px 24px', borderRadius: '8px' }}
              >
                Aceptar
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminDashboard;
