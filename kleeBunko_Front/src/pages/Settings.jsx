import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardHeader from '../components/DashboardHeader';
import DashboardFooter from '../components/DashboardFooter';
import { updateProfileApi, upgradeRoleApi } from './api/auth';
import { supabase } from '../utils/supabaseClient';
import PasswordRequirements, { isPasswordValid } from '../components/PasswordRequirements';
import { updateProfileMedia, getPublicProfile } from './api/readers';
import '../styles/Dashboard.css';
import '../styles/DashboardHome.css';
import '../styles/Register.css';

const Settings = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState({});
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [loadingRole, setLoadingRole] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Notificación / Confirmación personalizada (modal centrado)
  const [customAlert, setCustomAlert] = useState(null);
  // { message, type: 'success' | 'error' | 'confirm', onConfirm?: () => void }

  const showAlert = (message, type = 'success') => {
    setCustomAlert({ message, type });
  };

  const showConfirm = (message, onConfirm) => {
    setCustomAlert({ message, type: 'confirm', onConfirm });
  };

  // Estados para portada/avatar separados
  const [profileCoverUrl, setProfileCoverUrl] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Formulario 1: Info
  const [formInfo, setFormInfo] = useState({
    nombre: '', username: '', avatar_url: ''
  });
  // Checkbox y contraseñas
  const [changePassword, setChangePassword] = useState(false);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmNewPassword: '' });

  // Estados para los ojitos
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // Formulario 2: Rol
  const [formRole, setFormRole] = useState({ email: '', password: '' });

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (stored) {
      const parsed = JSON.parse(stored);
      setUser(parsed);
      setFormInfo({
        nombre: parsed.nombre || '',
        username: parsed.username || '',
        avatar_url: parsed.avatar_url || ''
      });
      setFormRole({ email: parsed.email || '', password: '' });
    }

    // Cargar portada actual
    (async () => {
      try {
        const p = await getPublicProfile('me');
        if (p.profile_cover_url) {
          setProfileCoverUrl(p.profile_cover_url);
        }
      } catch (e) {
        console.error("Error cargando la portada:", e);
      }
    })();
  }, []);

  // Función helper para cerrar sesión y redirigir
  const forceLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('persistSession');
    sessionStorage.clear();
    navigate('/login', { replace: true });
  };

  const handleImageUpload = async (e) => {
    try {
      setUploadingImg(true);
      const file = e.target.files[0];
      if (!file) return;

      if (!file.type.startsWith('image/')) throw new Error('El archivo debe ser una imagen.');

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Math.random()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('KleeBunko_ProfileImg')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('KleeBunko_ProfileImg').getPublicUrl(fileName);

      setFormInfo(prev => ({ ...prev, avatar_url: data.publicUrl }));
      showAlert('Imagen lista. Guarda los cambios para aplicarla.', 'success');
    } catch (err) {
      showAlert('Error al subir imagen: ' + err.message, 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleInfoSubmit = async (e) => {
    e.preventDefault();
    if (user.klee_coins < 2) return showAlert('Necesitas al menos 2 Klee Coins.', 'error');
    if (uploadingImg) return showAlert('Espera a que la imagen termine de subir.', 'error');

    setLoadingInfo(true);

    try {
      const token = localStorage.getItem('token');
      const payload = { ...formInfo };

      // Si el checkbox está activo, enviamos las contraseñas
      if (changePassword) {
        if (!passwords.currentPassword || !passwords.newPassword) {
          throw new Error('Debes llenar ambos campos de contraseña.');
        }
        if (!isPasswordValid(passwords.newPassword)) {
          throw new Error('La nueva contraseña no cumple los requisitos de seguridad.');
        }
        if (passwords.newPassword !== passwords.confirmNewPassword) {
          throw new Error('Las contraseñas nuevas no coinciden.');
        }
        payload.currentPassword = passwords.currentPassword;
        payload.password = passwords.newPassword;
      }

      const res = await updateProfileApi(token, payload);

      showAlert(res.message, 'success');
      // Esperar 2 segundos y cerrar sesión
      setTimeout(() => {
        showAlert("Sesión cerrada. Por favor, inicia sesión de nuevo.", 'success');
        setTimeout(() => forceLogout(), 1000);
      }, 2000);

    } catch (err) {
      showAlert(err.message, 'error');
      setLoadingInfo(false);
    }
  };

  const handleRoleSubmit = (e) => {
    e.preventDefault();

    const confirmMsg = '¿Estás seguro de que deseas actualizar tu rol a Dual? Se descontarán 3 Klee Coins y TU SESIÓN SE CERRARÁ automáticamente para aplicar los cambios.';
    showConfirm(confirmMsg, async () => {
      setCustomAlert(null);

      if (user.klee_coins < 3) return showAlert('Necesitas al menos 3 Klee Coins.', 'error');

      setLoadingRole(true);

      try {
        const token = localStorage.getItem('token');
        const res = await upgradeRoleApi(token, formRole);

        showAlert(res.message, 'success');
        setTimeout(() => {
          showAlert("¡Felicidades! Ahora eres Dual. Inicia sesión de nuevo.", 'success');
          setTimeout(() => forceLogout(), 1000);
        }, 2000);

      } catch (err) {
        showAlert(err.message, 'error');
        setLoadingRole(false);
      }
    });
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    showConfirm('¿Cambiar portada por 1 Klee Coin?', async () => {
      setCustomAlert(null);

      try {
        setUploadingCover(true);
        if (!file.type.startsWith('image/')) throw new Error('Debe ser una imagen.');

        const fileExt = file.name.split('.').pop();
        const fileName = `cover-${user.id}-${Math.random()}.${fileExt}`;

        // 1. Subir a Storage
        const { error: upErr } = await supabase.storage
          .from('KleeBunko_ProfileImg').upload(fileName, file, { upsert: true });
        if (upErr) throw upErr;

        // 2. Obtener URL pública
        const { data } = supabase.storage.from('KleeBunko_ProfileImg').getPublicUrl(fileName);

        // 3. Mandar al Backend
        const res = await updateProfileMedia('cover', data.publicUrl);

        // 👇 4. ACTUALIZAR LOS ESTADOS LOCALES
        setProfileCoverUrl(data.publicUrl);
        setUser(prev => ({ ...prev, klee_coins: res.klee_coins }));

        // 5. Actualizar LocalStorage
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        localStorage.setItem('user', JSON.stringify({
          ...stored,
          klee_coins: res.klee_coins
        }));

        showAlert('Portada actualizada exitosamente.', 'success');
      } catch (err) {
        showAlert('Error: ' + err.message, 'error');
      } finally {
        setUploadingCover(false);
        e.target.value = '';
      }
    });
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    showConfirm('¿Cambiar avatar por 1 Klee Coin?', async () => {
      setCustomAlert(null);

      try {
        setUploadingAvatar(true);
        if (!file.type.startsWith('image/')) throw new Error('Debe ser una imagen.');

        const fileExt = file.name.split('.').pop();
        const fileName = `avatar-${user.id}-${Math.random()}.${fileExt}`;
        const { error: upErr } = await supabase.storage
          .from('KleeBunko_ProfileImg').upload(fileName, file, { upsert: true });
        if (upErr) throw upErr;

        const { data } = supabase.storage.from('KleeBunko_ProfileImg').getPublicUrl(fileName);
        const res = await updateProfileMedia('avatar', data.publicUrl);

        setFormInfo(prev => ({ ...prev, avatar_url: data.publicUrl }));
        setUser(prev => ({ ...prev, klee_coins: res.klee_coins, avatar_url: data.publicUrl }));
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        localStorage.setItem('user', JSON.stringify({ ...stored, klee_coins: res.klee_coins, avatar_url: data.publicUrl }));
        showAlert('Avatar actualizado.', 'success');
      } catch (err) {
        showAlert('Error: ' + err.message, 'error');
      } finally {
        setUploadingAvatar(false);
        e.target.value = '';
      }
    });
  };

  return (
    <div className="dashboard-container">
      <DashboardHeader mode="reader" />

      <main className="dashboard-home" style={{ margin: '0 auto', padding: '24px 40px' }}>
        <h1 style={{ color: 'var(--color_principal_uno)', marginBottom: '10px' }}>Ajustes de Cuenta</h1>
        <p style={{ color: '#9aa3af', marginBottom: '40px' }}>
          Saldo actual: <strong>{user.klee_coins ?? 0} Klee Coins</strong>
        </p>

        {/* SECCIÓN 0: Mi Perfil (portada + avatar) */}
        <section style={{ background: 'var(--color_principal_cinco)', padding: '24px', borderRadius: '12px', marginBottom: '30px', border: '1px solid #263041' }}>
          <h2 style={{ color: 'var(--color_principal_uno)', fontSize: '1.2rem', marginBottom: '16px' }}>Mi Perfil</h2>

          {/* Portada */}
          <div className="form-group" style={{ marginBottom: '20px' }}>
            <label style={{ color: 'var(--color_principal_uno)' }}>Portada de perfil (1 🪙)</label>
            <div style={{
              marginTop: 10,
              position: 'relative',
              height: 140,
              borderRadius: 10,
              overflow: 'hidden',
              background: 'var(--color_principal_cuatro)',
              border: '1px solid #263041',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {profileCoverUrl ? (
                <img src={profileCoverUrl} alt="Portada" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span style={{ color: '#9aa3af', fontSize: '0.9rem' }}>Sin portada</span>
              )}

              <label htmlFor="cover-upload" style={{
                position: 'absolute',
                bottom: 10,
                right: 10,
                background: 'var(--color_principal_tres)',
                color: 'var(--color_principal_cuatro)',
                padding: '6px 14px',
                borderRadius: 6,
                cursor: uploadingCover ? 'wait' : 'pointer',
                fontWeight: 'bold',
                fontSize: '0.8rem'
              }}>
                {uploadingCover ? 'Subiendo…' : 'Cambiar portada'}
              </label>
              <input
                type="file"
                id="cover-upload"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleCoverUpload}
                disabled={uploadingCover}
              />
            </div>
          </div>

          {/* Avatar */}
          <div className="form-group">
            <label style={{ color: 'var(--color_principal_uno)' }}>Foto de perfil (1 🪙)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 15, marginTop: 10 }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--color_principal_cuatro)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--color_principal_dos)' }}>
                {formInfo.avatar_url
                  ? <img src={formInfo.avatar_url} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <span style={{ color: 'var(--color_principal_uno)' }}>{(user.username || 'U').charAt(0).toUpperCase()}</span>}
              </div>
              <div>
                <input type="file" id="avatar-upload" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} disabled={uploadingAvatar} />
                <label htmlFor="avatar-upload" style={{ background: 'var(--color_principal_tres)', color: 'var(--color_principal_cuatro)', padding: '8px 16px', borderRadius: 6, cursor: uploadingAvatar ? 'wait' : 'pointer', fontWeight: 'bold', fontSize: '0.85rem' }}>
                  {uploadingAvatar ? 'Subiendo…' : 'Cambiar avatar'}
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 1: Información */}
        <section style={{ background: 'var(--color_principal_cinco)', padding: '24px', borderRadius: '12px', marginBottom: '30px', border: '1px solid #263041' }}>
          <h2 style={{ color: 'var(--color_principal_uno)', fontSize: '1.2rem', marginBottom: '16px' }}>Actualizar Información</h2>

          <form onSubmit={handleInfoSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

            <div className="form-group">
              <label style={{ color: 'var(--color_principal_uno)' }}>Nombre</label>
              <input type="text" value={formInfo.nombre} onChange={(e) => setFormInfo({...formInfo, nombre: e.target.value})} placeholder="Tu nombre" />
            </div>
            <div className="form-group">
              <label style={{ color: 'var(--color_principal_uno)' }}>Nombre de usuario</label>
              <input type="text" value={formInfo.username} onChange={(e) => setFormInfo({...formInfo, username: e.target.value})} placeholder="Username" />
            </div>

            {/* CHECKBOX DE CONTRASEÑA */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px' }}>
              <input
                type="checkbox"
                id="changePassCheck"
                checked={changePassword}
                onChange={(e) => {
                  setChangePassword(e.target.checked);
                  if (!e.target.checked) {
                    setPasswords({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
                    setShowCurrentPass(false);
                    setShowNewPass(false);
                    setShowConfirmPass(false);
                  }
                }}
                style={{ width: '16px', height: '16px', cursor: 'pointer' }}
              />
              <label htmlFor="changePassCheck" style={{ color: 'var(--color_principal_uno)', cursor: 'pointer', fontSize: '0.9rem' }}>
                Actualizar contraseña
              </label>
            </div>

            {/* CAMPOS DE CONTRASEÑA CONDICIONALES */}
            {changePassword && (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                background: 'rgba(0,0,0,0.2)',
                padding: '15px',
                borderRadius: '8px',
                border: '1px solid var(--color_principal_tres)',
              }}>

                {/* Contraseña Actual */}
                <div className="form-group">
                  <label style={{ color: 'var(--color_principal_uno)' }}>Contraseña Actual</label>
                  <div className="password-wrapper">
                    <input
                      type={showCurrentPass ? 'text' : 'password'}
                      value={passwords.currentPassword}
                      onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                      placeholder="Tu contraseña actual"
                    />
                    <button
                      type="button"
                      className="toggle-password"
                      onClick={() => setShowCurrentPass(!showCurrentPass)}
                      aria-label={showCurrentPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showCurrentPass ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {/* Nueva Contraseña */}
                <div className="form-group">
                  <label style={{ color: 'var(--color_principal_uno)' }}>Nueva Contraseña</label>
                  <div className="password-wrapper">
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      value={passwords.newPassword}
                      onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                      placeholder="Mínimo 12 caracteres"
                    />
                    <button
                      type="button"
                      className="toggle-password"
                      onClick={() => setShowNewPass(!showNewPass)}
                      aria-label={showNewPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showNewPass ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                  <PasswordRequirements password={passwords.newPassword} />
                </div>

                {/* Confirmar Nueva Contraseña */}
                <div className="form-group">
                  <label style={{ color: 'var(--color_principal_uno)' }}>Confirmar Nueva Contraseña</label>
                  <div className="password-wrapper">
                    <input
                      type={showConfirmPass ? 'text' : 'password'}
                      value={passwords.confirmNewPassword}
                      onChange={(e) => setPasswords({ ...passwords, confirmNewPassword: e.target.value })}
                      placeholder="Repite tu nueva contraseña"
                    />
                    <button
                      type="button"
                      className="toggle-password"
                      onClick={() => setShowConfirmPass(!showConfirmPass)}
                      aria-label={showConfirmPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showConfirmPass ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>

                  {passwords.confirmNewPassword && (
                    <p style={{
                      marginTop: '6px',
                      fontSize: '0.8rem',
                      color: passwords.newPassword === passwords.confirmNewPassword ? '#10b981' : '#ef4444',
                    }}>
                      {passwords.newPassword === passwords.confirmNewPassword
                        ? '✓ Las contraseñas coinciden'
                        : '✗ Las contraseñas no coinciden'}
                    </p>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="btn-login"
              style={{ marginTop: '10px', opacity: user.klee_coins < 2 || uploadingImg ? 0.5 : 1 }}
              disabled={loadingInfo || user.klee_coins < 2 || uploadingImg ||
                (changePassword && (
                  !isPasswordValid(passwords.newPassword) ||
                  passwords.newPassword !== passwords.confirmNewPassword
                ))
              }
            >
              {loadingInfo ? 'Guardando...' : 'Guardar Cambios (Costo: 2 🪙)'}
            </button>
          </form>
        </section>

        {/* SECCIÓN 2: Rol */}
        {user.role !== 'dual' && (
          <section style={{ background: 'var(--color_principal_cinco)', padding: '24px', borderRadius: '12px', border: '1px solid #263041' }}>
            <h2 style={{ color: 'var(--color_principal_tres)', fontSize: '1.2rem', marginBottom: '16px' }}>Actualizar a Rol Dual</h2>
            <p style={{ color: '#9aa3af', fontSize: '0.9rem', marginBottom: '20px' }}>
              Conviértete en Dual para leer y crear historias con la misma cuenta. Cuesta 2 Klee Coins.
            </p>

            <form onSubmit={handleRoleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label style={{ color: 'var(--color_principal_uno)' }}>Confirma tu Correo</label>
                <input type="email" value={formRole.email} onChange={(e) => setFormRole({...formRole, email: e.target.value})} required />
              </div>
              <div className="form-group">
                <label style={{ color: 'var(--color_principal_uno)' }}>Confirma tu Contraseña</label>
                <input type="password" value={formRole.password} onChange={(e) => setFormRole({...formRole, password: e.target.value})} required />
              </div>

              <button type="submit" style={{ padding: '12px', background: 'var(--color_principal_tres)', color: 'var(--color_principal_cuatro)', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', opacity: user.klee_coins < 2 ? 0.5 : 1 }} disabled={loadingRole || user.klee_coins < 2}>
                {loadingRole ? 'Actualizando...' : 'Actualizar Rol (Costo: 2 🪙)'}
              </button>
            </form>
          </section>
        )}
      </main>

      <DashboardFooter />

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

export default Settings;