import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import DashboardHeader from '../components/DashboardHeader';
import DashboardFooter from '../components/DashboardFooter';
import { getPublicProfile } from './api/readers';
import { genreLabel } from '../utils/genres';
import '../styles/Profile.css';

const Profile = () => {
  const { username } = useParams(); // undefined => "me"
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('historial'); // 'historial' | 'publicaciones'

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const data = await getPublicProfile(username || 'me');
        if (!cancelled) {
          setProfile(data);
          // dual: si no hay historial pero hay publicaciones, abrir publicaciones
          if (data.role === 'dual' && (data.historial?.length || 0) === 0) {
            setTab('publicaciones');
          }
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [username]);

  if (loading) return (
    <div className="dashboard-container">
      <DashboardHeader />
      <main className="dashboard-home"><p className="empty-msg" style={{ padding: 40 }}>Cargando perfil…</p></main>
    </div>
  );

  if (error || !profile) return (
    <div className="dashboard-container">
      <DashboardHeader />
      <main className="dashboard-home">
        <div className="novel-detail-error">
          <p>{error || 'Perfil no encontrado'}</p>
          <Link to="/dashboard" className="novel-detail-btn">Volver al inicio</Link>
        </div>
      </main>
    </div>
  );

  const role = profile.role;
  const showSaves = role === 'reader' || role === 'dual';
  const showHistorial = role === 'reader' || role === 'dual' || profile.isMe;
  const showPublications = role === 'creator' || role === 'dual';

  return (
    <div className="dashboard-container">
      <DashboardHeader />
      <main className="dashboard-home profile-main">

        {/* HEADER DEL PERFIL */}
        <section className="profile-header">
          <div
            className="profile-cover"
            style={{ 
              backgroundImage: profile.profile_cover_url ? `url(${profile.profile_cover_url})` : 'none',
              backgroundColor: !profile.profile_cover_url ? '#1a1a2e' : 'transparent'
            }}
          />
          <div className="profile-header-inner">
            <div className="profile-avatar-big">
              {profile.avatar_url
                ? <img src={profile.avatar_url} alt={profile.username} />
                : <span>{(profile.username || 'U').charAt(0).toUpperCase()}</span>}
            </div>
            <div className="profile-info">
              <h1 className="profile-username">@{profile.username}</h1>
              <span className={`profile-role-badge role-${role}`}>
                {role === 'creator' ? 'Creador' : role === 'dual' ? 'Dual' : 'Lector'}
              </span>
              {profile.isMe && (
                <Link to="/settings" className="novel-detail-btn" style={{ marginLeft: 12 }}>
                  Editar perfil
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* TABS (solo dual) */}
        {role === 'dual' && (
          <div className="profile-tabs">
            <button className={tab === 'historial' ? 'active' : ''} onClick={() => setTab('historial')}>Historial</button>
            <button className={tab === 'publicaciones' ? 'active' : ''} onClick={() => setTab('publicaciones')}>Publicaciones</button>
          </div>
        )}

        {/* HISTORIAL / ESCENAS GUARDADAS (lector/dual) */}
        {showHistorial && (role !== 'dual' || tab === 'historial') && (
          <>
            {showSaves && (
              <section className="profile-section">
                <h2 className="profile-section-title">Escenas guardadas</h2>
                {(profile.saves || []).length === 0 ? (
                  <p className="empty-msg">No tienes escenas guardadas.</p>
                ) : (
                  <div className="profile-grid">
                    {profile.saves.map((s) => (
                      <Link
                        key={`${s.page}-${s.slot}`}
                        to={`/dashboard/leer/${s.novel_id}`}
                        className="profile-card save-card"
                      >
                        <div className="profile-card-cover" style={{ backgroundImage: s.cover_url ? `url(${s.cover_url})` : 'none' }}>
                          <span className="profile-card-slot">{s.slot}</span>
                        </div>
                        <div className="profile-card-body">
                          <p className="profile-card-title">{s.title || 'Sin título'}</p>
                          <p className="profile-card-sub">{s.clover_title} · {s.petal_title}</p>
                          <p className="profile-card-meta">{s.progress_percent || 0}%</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="profile-section">
              <h2 className="profile-section-title">Historias terminadas</h2>
              {(profile.historial || []).length === 0 ? (
                <p className="empty-msg">Aún no has terminado ninguna historia.</p>
              ) : (
                <div className="profile-grid">
                  {profile.historial.map((n) => (
                    <Link key={n.id} to={`/dashboard/leer/${n.id}`} className="profile-card">
                      <div className="profile-card-cover" style={{ backgroundImage: n.cover_url ? `url(${n.cover_url})` : 'none' }} />
                      <div className="profile-card-body">
                        <p className="profile-card-title">{n.title}</p>
                        <p className="profile-card-meta">{genreLabel(n.genre)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* PUBLICACIONES (creador/dual) */}
        {showPublications && (role !== 'dual' || tab === 'publicaciones') && (
          <section className="profile-section">
            <h2 className="profile-section-title">Publicaciones</h2>
            {(profile.publications || []).length === 0 ? (
              <p className="empty-msg">Este usuario aún no ha publicado historias.</p>
            ) : (
              <div className="profile-grid">
                {profile.publications.map((n) => (
                  <Link key={n.id} to={`/dashboard/leer/${n.id}`} className="profile-card">
                    <div className="profile-card-cover" style={{ backgroundImage: n.cover_url ? `url(${n.cover_url})` : 'none' }} />
                    <div className="profile-card-body">
                      <p className="profile-card-title">{n.title}</p>
                      <p className="profile-card-meta">{genreLabel(n.genre)} · {n.views || 0} vistas</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        <DashboardFooter />
      </main>
    </div>
  );
};

export default Profile;