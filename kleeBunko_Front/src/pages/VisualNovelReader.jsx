import { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getNovelForReading } from './api/readers';
import LinearReader from './LinearReader';
import BranchedReader from './BranchedReader';

const VisualNovelReader = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [novel, setNovel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const data = await getNovelForReading(id);
        if (!cancelled) setNovel(data);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) return <div className="vn-loader">Cargando historia…</div>;
  if (error || !novel)
    return (
      <div className="vn-error">
        <p>{error || 'Historia no encontrada'}</p>
        <button
          className="vn-btn-back"
          onClick={() => navigate('/dashboard/biblioteca')}
        >
          Volver
        </button>
      </div>
    );

  if (novel.story_type === 'branched') {
    return <BranchedReader novel={novel} />;
  }
  return <LinearReader novel={novel} />;
};

export default VisualNovelReader;