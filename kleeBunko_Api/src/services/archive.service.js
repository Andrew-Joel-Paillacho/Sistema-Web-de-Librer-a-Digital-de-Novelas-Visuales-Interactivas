import ExcelJS from 'exceljs';
import { supabaseAdmin } from '../config/supabase.js';

const BUCKET = 'KleeBunko_Acividad_Administrativa';

// Devuelve { year, month, key } del MES ANTERIOR al actual
const getPreviousMonth = () => {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const months = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ];
  return {
    year: prev.getFullYear(),
    month: months[prev.getMonth()],
    monthIndex: prev.getMonth(),
    key: `${months[prev.getMonth()]}_${prev.getFullYear()}`,
  };
};

// Asegura que el bucket exista (idempotente)
const ensureBucket = async () => {
  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  const exists = buckets?.some((b) => b.name === BUCKET);
  if (!exists) {
    const { error } = await supabaseAdmin.storage.createBucket(BUCKET, { public: false });
    if (error && !error.message.includes('already exists')) {
      throw new Error(`No se pudo crear el bucket: ${error.message}`);
    }
  }
};

// ---------- ARCHIVAR ACTIVIDAD ADMINISTRATIVA ----------
export const archiveActivity = async () => {
  const { month, year, monthIndex, key } = getPreviousMonth();

  // Filtrar por el mes anterior (review_queue.created_at)
  const start = new Date(year, monthIndex, 1).toISOString();
  const end = new Date(year, monthIndex + 1, 1).toISOString();

  const { data, error } = await supabaseAdmin
    .from('review_queue')
    .select(`
      id,
      accion_tomada,
      report_type,
      created_at,
      admin_users ( full_name, email ),
      reports ( reason, novels (title) )
    `)
    .gte('created_at', start)
    .lt('created_at', end)
    .order('created_at', { ascending: true });

  if (error) throw new Error(`Error leyendo review_queue: ${error.message}`);

  if (!data || data.length === 0) {
    return { archived: 0, file: null, month, year };
  }

  // Construir Excel
  const wb = new ExcelJS.Workbook();
  wb.creator = 'KleeBunko';
  wb.created = new Date();
  const ws = wb.addWorksheet(`Actividad ${month} ${year}`);

  ws.columns = [
    { header: 'Fecha', key: 'fecha', width: 22 },
    { header: 'Hora', key: 'hora', width: 12 },
    { header: 'Administrador', key: 'admin', width: 28 },
    { header: 'Correo Admin', key: 'email', width: 30 },
    { header: 'Tipo', key: 'tipo', width: 16 },
    { header: 'Novela', key: 'novela', width: 30 },
    { header: 'Motivo', key: 'motivo', width: 40 },
    { header: 'Acción tomada', key: 'accion', width: 40 },
  ];
  ws.getRow(1).font = { bold: true };

  data.forEach((row) => {
    const fecha = new Date(row.created_at);
    ws.addRow({
      fecha: fecha.toLocaleDateString('es-ES'),
      hora: fecha.toLocaleTimeString('es-ES'),
      admin: row.admin_users?.full_name || '—',
      email: row.admin_users?.email || '—',
      tipo: row.report_type || '—',
      novela: row.reports?.novels?.title || '—',
      motivo: row.reports?.reason || '—',
      accion: row.accion_tomada || '—',
    });
  });

  const buffer = await wb.xlsx.writeBuffer();
  const fileName = `actividad_administrativa_${key}.xlsx`;

  await ensureBucket();
  const { error: upErr } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(fileName, buffer, {
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      upsert: true,
    });

  if (upErr) throw new Error(`Error subiendo Excel: ${upErr.message}`);

  // Borrar solo los registros archivados
  const ids = data.map((r) => r.id);
  const { error: delErr } = await supabaseAdmin
    .from('review_queue')
    .delete()
    .in('id', ids);

  if (delErr) throw new Error(`Error borrando review_queue: ${delErr.message}`);

  return { archived: ids.length, file: fileName, month, year };
};

// ---------- ARCHIVAR REPORTES RESUELTOS ----------
export const archiveResolvedReports = async () => {
  const { month, year, monthIndex, key } = getPreviousMonth();

  const start = new Date(year, monthIndex, 1).toISOString();
  const end = new Date(year, monthIndex + 1, 1).toISOString();

  const { data, error } = await supabaseAdmin
    .from('reports')
    .select(`
      *,
      novels (id, title, cover_url, creator_id),
      reporter:profiles!reports_reporter_id_fkey (id, nombre, username, email),
      reported:profiles!reports_creator_id_fkey (id, nombre, username, email)
    `)
    .eq('status', 'revisado')
    .gte('created_at', start)
    .lt('created_at', end);

  if (error) throw new Error(`Error leyendo reports: ${error.message}`);

  if (!data || data.length === 0) {
    return { archived: 0, file: null, month, year };
  }

  const jsonBuffer = Buffer.from(JSON.stringify(data, null, 2), 'utf-8');
  const fileName = `reportes_${key}.json`;

  await ensureBucket();
  const { error: upErr } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(fileName, jsonBuffer, {
      contentType: 'application/json',
      upsert: true,
    });

  if (upErr) throw new Error(`Error subiendo JSON: ${upErr.message}`);

  const ids = data.map((r) => r.id);
  const { error: delErr } = await supabaseAdmin
    .from('reports')
    .delete()
    .in('id', ids);

  if (delErr) throw new Error(`Error borrando reports: ${delErr.message}`);

  return { archived: ids.length, file: fileName, month, year };
};