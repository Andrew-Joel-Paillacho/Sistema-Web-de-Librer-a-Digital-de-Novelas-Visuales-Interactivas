import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import "../styles/Register.css";
import logo from "../assets/logo_kleeBunko.png";
import { registerUser } from "./api/auth";
import { getTopByRating } from "./api/public";
import PasswordRequirements, { isPasswordValid } from "../components/PasswordRequirements";

const BookIcon = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    <line x1="8" y1="7" x2="16" y2="7" />
    <line x1="8" y1="11" x2="16" y2="11" />
  </svg>
);

const PenIcon = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
  </svg>
);

const BoltIcon = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);

const ROLE_OPTIONS = [
  { value: 'reader',  label: 'Lector',  icon: <BookIcon />, desc: 'Explora y descubre historias' },
  { value: 'creator', label: 'Creador', icon: <PenIcon />,  desc: 'Comparte tus propias historias' },
  { value: 'dual',    label: 'Dual',    icon: <BoltIcon />, desc: 'Lee y crea en una sola cuenta' },
];

const Register = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Notificación personalizada (modal centrado)
  const [customAlert, setCustomAlert] = useState(null); // { message, type }

  const showAlert = (message, type = "success") => {
    setCustomAlert({ message, type });
  };

  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    nombre: "",
    usuario: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "reader",
    terminos: false,
  });

  // --- Estados para la imagen de fondo rotativa ---
  const [heroStories, setHeroStories] = useState([]);
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    getTopByRating(3)
      .then(setHeroStories)
      .catch((e) => console.error('hero stories', e));
  }, []);

  useEffect(() => {
    if (heroStories.length < 2) return;
    const t = setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroStories.length);
    }, 6000);
    return () => clearInterval(t);
  }, [heroStories.length]);

  const currentHero = heroStories[heroIndex] || heroStories[0];
  // ------------------------------------------------

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm({
      ...form,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setCustomAlert(null);

    if (form.password !== form.confirmPassword) {
      showAlert("Las contraseñas no coinciden", "error");
      return;
    }

    if (!isPasswordValid(form.password)) {
      showAlert("La contraseña no cumple los requisitos de seguridad.", "error");
      return;
    }

    try {
      setLoading(true);
      const data = await registerUser({
        nombre: form.nombre,
        username: form.usuario,
        email: form.email,
        password: form.password,
        confirmPassword: form.confirmPassword,
        role: form.role,
      });

      showAlert(data.message || "Registro exitoso. Revisa tu correo.", "success");
      setTimeout(() => navigate("/login"), 2500);
    } catch (err) {
      showAlert(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-container">
      {/* Lado izquierdo - Imagen de fondo y textos personalizados */}
      <div className="register-left">
        <div className="hero-showcase">
          {/* Capa de fondo dinámica */}
          <div
            className="hero-showcase-bg"
            style={{
              backgroundImage: currentHero?.cover_url
                ? `url(${currentHero.cover_url})`
                : "none",
            }}
          />

          {/* Contenido por encima del fondo */}
          <div className="hero-showcase-content register-showcase-content">
            <span className="hero-showcase-genre">
              Historias que se leen, mundos que se comparten
            </span>
            
            <h2 className="hero-showcase-title register-hero-title">
              Tu próxima historia comienza contigo.
            </h2>
            
            <p className="hero-showcase-synopsis register-synopsis">
              Haz de Klee Bunko tu lugar. Descubre nuevas voces, guarda tus favoritas y vive cada historia a tu manera.
            </p>

            {/* Lista de ventajas con iconos */}
            <div className="register-features-list">
              <div className="register-feature-item">
                <div className="register-check-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <div className="register-feature-text">
                  <h4>Biblioteca personal</h4>
                  <p>Tus historias favoritas, siempre a mano. Continúa donde lo dejaste.</p>
                </div>
              </div>

              <div className="register-feature-item">
                <div className="register-check-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <div className="register-feature-text">
                  <h4>Contenido exclusivo</h4>
                  <p>Descubre relatos, estrenos y universos reservados para la comunidad.</p>
                </div>
              </div>

              <div className="register-feature-item">
                <div className="register-check-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <div className="register-feature-text">
                  <h4>Soporte</h4>
                  <p>Estamos contigo para que solo te preocupes de tu próximo Klee.</p>
                </div>
              </div>
            </div>

            {/* Separador y texto final */}
            <div className="register-divider"></div>
            <p className="register-bottom-text">Un universo de historias, un lugar para ti.</p>
          </div>
        </div>
      </div>

      {/* Lado derecho - Formulario de registro */}
      <div className="register-right">
        <div className="register-form-wrapper">
          <div className="register-header">
            <img src={logo} alt="Logo KleeBunko" className="register-logo" />
            <h1 className="register-title">
              <span className="title-word-one">Klee</span>{" "}
              <span className="title-word-two">Bunko</span>
            </h1>
          </div>

          <h2 className="register-subtitle">Crea tu cuenta</h2>
          <p className="register-text">
            Únete y empieza a gestionar tu contenido.
          </p>

          <form onSubmit={handleSubmit} className="register-form">
            <div className="form-group">
              <label htmlFor="nombre">Nombre</label>
              <input
                type="text"
                id="nombre"
                name="nombre"
                value={form.nombre}
                onChange={handleChange}
                placeholder="Ingresa tu nombre"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="usuario">Nombre de usuario</label>
              <input
                type="text"
                id="usuario"
                name="usuario"
                value={form.usuario}
                onChange={handleChange}
                placeholder="Elige un nombre de usuario"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="email">Correo electrónico</label>
              <input
                type="email"
                id="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="Ingresa tu correo"
                required
              />
            </div>

            <div className="form-group">
              <label>Tipo de cuenta</label>
              <div className="role-selector">
                {ROLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`role-option ${form.role === opt.value ? 'selected' : ''}`}
                    onClick={() => setForm({ ...form, role: opt.value })}
                  >
                    <span className="role-option-icon">{opt.icon}</span>
                    <span className="role-option-label">{opt.label}</span>
                    <span className="role-option-desc">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Contraseña</label>
              <div className="password-wrapper">
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Ingresa tu contraseña"
                  required
                />
                <button
                  type="button"
                  className="toggle-password"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? (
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
              <PasswordRequirements password={form.password} />
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">Confirmar contraseña</label>
              <div className="password-wrapper">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  id="confirmPassword"
                  name="confirmPassword"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="Repite tu contraseña"
                  required
                />
                <button
                  type="button"
                  className="toggle-password"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showConfirmPassword ? (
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

            <div className="form-options">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  name="terminos"
                  checked={form.terminos}
                  onChange={handleChange}
                  required
                />
                <span>
                  Acepto los{" "}
                  <a href="#" className="terms-link">
                    términos y condiciones
                  </a>
                </span>
              </label>
            </div>

            <button type="submit" className="btn-register" disabled={loading || !isPasswordValid(form.password)}>
              {loading ? "Creando cuenta..." : "Crear cuenta"}
            </button>
          </form>

          <p className="login-text-bottom">
            ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
          </p>

          <footer className="register-footer">© 2026 Klee Bunko</footer>
        </div>
      </div>

      {/* MODAL DE NOTIFICACIÓN CENTRADO */}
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
              {customAlert.type === 'error' ? 'Error' : 'Éxito'}
            </h3>
            <p style={{ color: 'var(--color_principal_uno)', marginBottom: '20px' }}>
              {customAlert.message}
            </p>
            <button
              className="admin-btn-primary"
              onClick={() => setCustomAlert(null)}
              style={{ padding: '10px 24px', borderRadius: '8px' }}
            >
              Aceptar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Register;