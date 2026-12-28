import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../utils/supabaseClient";
import logo from "../assets/logo_kleeBunko.png";
import "../styles/Login.css"; // Reutilizamos los estilos del login

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [customAlert, setCustomAlert] = useState(null); // { message, type }

  const showAlert = (message, type = "success") => {
    setCustomAlert({ message, type });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setCustomAlert(null);
    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) throw error;

      showAlert("Te hemos enviado un correo con las instrucciones para recuperar tu contraseña.", "success");
      setEmail("");
    } catch (err) {
      showAlert(err.message || "Error al enviar el correo de recuperación.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-right" style={{ width: '100%', margin: '0 auto' }}>
        <div className="login-form-wrapper">
          <div className="login-header">
            <img src={logo} alt="Logo KleeBunko" className="login-logo" />
            <h1 className="login-title">
              <span className="title-word-one">Klee</span>{" "}
              <span className="title-word-two">Bunko</span>
            </h1>
          </div>
          
          <h2 className="login-subtitle">Recuperar contraseña</h2>
          <p className="login-text">
            Ingresa tu correo electrónico y te enviaremos un enlace para que puedas crear una nueva contraseña.
          </p>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label htmlFor="email">Correo electrónico</label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Ingresa tu correo"
                required
              />
            </div>

            <button type="submit" className="btn-login" disabled={loading}>
              {loading ? "Enviando..." : "Enviar enlace de recuperación"}
            </button>
          </form>

          <p className="register-text" style={{ marginTop: '20px' }}>
            <Link to="/login">Volver al inicio de sesión</Link>
          </p>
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

export default ForgotPassword;