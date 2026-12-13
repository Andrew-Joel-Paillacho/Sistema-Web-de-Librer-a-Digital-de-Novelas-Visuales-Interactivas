import { supabaseAdmin, supabaseAdminAuth, createAuthClient } from '../config/supabase.js';
import { archiveActivity, archiveResolvedReports } from '../services/archive.service.js';

// ---------- HELPERS ----------
const validateAdminPayload = ({ full_name, username, email }) => {
  if (!full_name || !username || !email) {
    return 'Nombre completo, usuario y correo son obligatorios';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'El correo no tiene un formato válido';
  }
  if (username.length < 3) {
    return 'El nombre de usuario debe tener al menos 3 caracteres';
  }
  return null;
};

// Elimina (si existe) el perfil que el trigger handle_new_user creó por error
const cleanupProfileFor = async (id) => {
  try {
    await supabaseAdmin.from('profiles').delete().eq('id', id);
  } catch (e) {
    console.warn('cleanupProfileFor:', e.message);
  }
};

// ---------- GET /api/admin/me ----------
export const getAdminMe = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('admin_users')
      .select('*')
      .eq('id', req.user.userId)
      .maybeSingle();

    if (error || !data) return res.status(404).json({ error: 'Administrador no encontrado' });

    res.json({
      id: data.id,
      full_name: data.full_name,
      username: data.username,
      email: data.email,
      role: data.role,
      is_blocked: data.is_blocked,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- PUT /api/admin/me  (solo master actualiza su info) ----------
export const updateAdminProfile = async (req, res) => {
  try {
    const { full_name, username, email } = req.body;
    const invalid = validateAdminPayload({ full_name, username, email });
    if (invalid) return res.status(400).json({ error: invalid });

    const id = req.user.userId;

    // Conflictos con otros admins
    const { data: conflict } = await supabaseAdmin
      .from('admin_users')
      .select('id')
      .or(`username.eq.${username},email.eq.${email}`)
      .neq('id', id)
      .maybeSingle();
    if (conflict) {
      return res.status(400).json({ error: 'El nombre de usuario o el correo ya están en uso' });
    }

    // Actualizar email en Supabase Auth si cambió
    const { data: current } = await supabaseAdmin
      .from('admin_users')
      .select('email')
      .eq('id', id)
      .single();

    if (current && current.email !== email) {
      const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(id, {
        email,
        email_confirm: true,
      });
      if (authErr) {
        return res.status(400).json({ error: 'No se pudo actualizar el correo en Auth: ' + authErr.message });
      }
    }

    const { data, error } = await supabaseAdmin
      .from('admin_users')
      .update({ full_name, username, email })
      .eq('id', id)
      .select('*')
      .single();
    if (error) return res.status(400).json({ error: error.message });

    res.json({
      message: 'Perfil actualizado correctamente',
      admin: {
        id: data.id,
        full_name: data.full_name,
        username: data.username,
        email: data.email,
        role: data.role,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- GET /api/admin/admins ----------
export const listAdmins = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('admin_users')
      .select('*')
      .order('role', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    res.json({ admins: data || [] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- POST /api/admin/admins  (solo master) ----------
export const createAdmin = async (req, res) => {
  try {
    const { full_name, username, email, password } = req.body;
    const invalid = validateAdminPayload({ full_name, username, email });
    if (invalid) return res.status(400).json({ error: invalid });
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    // 1. Verificar duplicados
    const { data: dup } = await supabaseAdmin
      .from('admin_users')
      .select('id, username, email')
      .or(`username.eq.${username},email.eq.${email}`);

    if (dup && dup.length > 0) {
      return res.status(400).json({ error: 'Ya existe un administrador con ese usuario o correo' });
    }

    // 2. Verificar que el email no exista en profiles
    const { data: prof } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (prof) {
      return res.status(400).json({ error: 'Ese correo ya pertenece a un usuario normal' });
    }

    // 3. Crear usuario en Supabase Auth
    const { data: created, error: authErr } = await supabaseAdminAuth.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nombre: full_name, username },
    });

    if (authErr) {
      if (authErr.message.includes('already been registered')) {
        return res.status(400).json({ error: 'Ese correo ya está registrado en el sistema' });
      }
      return res.status(400).json({ error: authErr.message });
    }

    const newId = created.user.id;

    // 4. Insertar en admin_users (siempre como 'administrator', nunca 'master')
    const { data: adminRow, error: insertErr } = await supabaseAdmin
      .from('admin_users')
      .insert({ id: newId, full_name, username, email, role: 'administrator' })
      .select('*')
      .single();

    if (insertErr) {
      // rollback
      await supabaseAdmin.auth.admin.deleteUser(newId).catch(() => {});
      return res.status(500).json({ error: 'No se pudo crear el administrador: ' + insertErr.message });
    }

    // 5. Limpiar el perfil que el trigger haya creado
    await cleanupProfileFor(newId);

    res.status(201).json({
      message: 'Administrador creado correctamente',
      admin: adminRow,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- PUT /api/admin/admins/:id  (solo master) ----------
export const updateAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { full_name, username, email } = req.body;
    const invalid = validateAdminPayload({ full_name, username, email });
    if (invalid) return res.status(400).json({ error: invalid });

    const { data: target } = await supabaseAdmin
      .from('admin_users')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!target) return res.status(404).json({ error: 'Administrador no encontrado' });
    if (target.role === 'master') {
      return res.status(403).json({ error: 'No puedes editar al Master desde aquí' });
    }

    // Conflictos
    const { data: conflict } = await supabaseAdmin
      .from('admin_users')
      .select('id')
      .or(`username.eq.${username},email.eq.${email}`)
      .neq('id', id)
      .maybeSingle();

    if (conflict) return res.status(400).json({ error: 'El usuario o correo ya están en uso' });

    // Actualizar email en Auth si cambió
    if (target.email !== email) {
      const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(id, {
        email,
        email_confirm: true,
      });
      if (authErr) return res.status(400).json({ error: authErr.message });
    }

    const { data, error } = await supabaseAdmin
      .from('admin_users')
      .update({ full_name, username, email })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });

    res.json({ message: 'Administrador actualizado', admin: data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- PATCH /api/admin/admins/:id/block  (solo master) ----------
export const blockAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { blocked } = req.body;

    if (typeof blocked !== 'boolean') {
      return res.status(400).json({ error: 'El campo "blocked" debe ser booleano' });
    }

    const { data: target } = await supabaseAdmin
      .from('admin_users')
      .select('role')
      .eq('id', id)
      .maybeSingle();

    if (!target) return res.status(404).json({ error: 'Administrador no encontrado' });
    if (target.role === 'master') {
      return res.status(403).json({ error: 'No puedes bloquear al Master' });
    }

    const { data, error } = await supabaseAdmin
      .from('admin_users')
      .update({ is_blocked: blocked })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });

    res.json({
      message: blocked ? 'Administrador bloqueado' : 'Administrador desbloqueado',
      admin: data,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- DELETE /api/admin/admins/:id  (solo master) ----------
export const deleteAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: target } = await supabaseAdmin
      .from('admin_users')
      .select('role')
      .eq('id', id)
      .maybeSingle();

    if (!target) return res.status(404).json({ error: 'Administrador no encontrado' });
    if (target.role === 'master') {
      return res.status(403).json({ error: 'No puedes eliminar al Master' });
    }

    // Borrar de Auth (CASCADE elimina admin_users)
    const { error: authErr } = await supabaseAdmin.auth.admin.deleteUser(id);
    if (authErr) return res.status(400).json({ error: authErr.message });

    res.json({ message: 'Administrador eliminado correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- GET /api/admin/reports ----------
export const getReports = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('reports')
      .select(`
        *,
        novels (id, title, cover_url, creator_id),
        reporter:profiles!reports_reporter_id_fkey (id, nombre, username, email),
        reported:profiles!reports_creator_id_fkey (id, nombre, username, email)
      `)
      .eq('status', 'sin_accion')
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    res.json({ reports: data || [] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- PUT /api/admin/reports/:id/review ----------
export const sendToReviewQueue = async (req, res) => {
  const { id } = req.params;
  const admin_id = req.user.userId;

  try {
    const { data: report } = await supabaseAdmin.from('reports').select('*').eq('id', id).single();
    if (!report) return res.status(404).json({ error: 'Reporte no encontrado' });

    await supabaseAdmin.from('reports').update({ status: 'en_revision' }).eq('id', id);

    let type = 'novela';
    if (report.review_id) type = 'reseña';
    else if (report.text_position) type = 'texto';

    await supabaseAdmin.from('review_queue').insert({
      report_id: id,
      admin_id,
      report_type: type,
      accion_tomada: 'en_revision' // <-- Nuevo campo
    });

    res.json({ message: 'Reporte enviado a la cola de revisión' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ---------- GET /api/admin/reviews ---------- 
export const getReviewQueue = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('review_queue')
      .select(`
        id,
        report_type,
        created_at,
        reports (
          *,
          novels (id, title, cover_url, creator_id),
          reporter:profiles!reports_reporter_id_fkey (id, nombre, username, email),
          reported:profiles!reports_creator_id_fkey (id, nombre, username, email)
        )
      `)
      .eq('admin_id', req.user.userId)
      .eq('accion_tomada', 'en_revision') // <-- AGREGAR ESTO
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    res.json({ reviewQueue: data || [] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- POST /api/admin/reports/:id/resolve ----------
export const resolveAction = async (req, res) => {
  const { id } = req.params; // ID del reporte
  const { actionType, targetUserId, reason, duration } = req.body; // actionType: 'notify', 'block', 'delete_review'
  const admin_id = req.user.userId;

  if (!reason || reason.trim() === '') {
    return res.status(400).json({ error: 'El motivo es obligatorio' });
  }

  try {
    // 1. Obtener info del reporte
    const { data: report } = await supabaseAdmin.from('reports').select('*, novels(creator_id)').eq('id', id).single();
    if (!report) return res.status(404).json({ error: 'Reporte no encontrado' });

    // OBTENER EL USERNAME DEL AFECTADO
    const { data: targetUser } = await supabaseAdmin.from('profiles').select('username').eq('id', targetUserId).single();
    const usernameTag = targetUser ? `(@${targetUser.username})` : '';

    let accionTexto = 'Notificado';
    let notifType = 'general';

    // 2. Ejecutar acción correspondiente
    if (actionType === 'block') {
      // Calcular fechas: Inicia en 3 días, termina según la duración
      const start = new Date();
      start.setDate(start.getDate() + 3); // 3 días de gracia
      
      const end = new Date(start);
      const days = { '1_week': 7, '2_weeks': 14, '1_month': 30, '3_months': 90, '6_months': 180, 'permanent': 36500 };
      end.setDate(end.getDate() + (days[duration] || 7));

      const { error: updateErr } = await supabaseAdmin.from('profiles').update({
        block_starts_at: start.toISOString(),
        blocked_until: end.toISOString(),
        block_reason: reason
      }).eq('id', targetUserId);

      if (updateErr) throw updateErr;
      
      const duraciones = { '1_week': '1 Semana', '2_weeks': '2 Semanas', '1_month': '1 Mes', '3_months': '3 Meses', '6_months': '6 Meses', 'permanent': 'Definitivo' };
      accionTexto = `Bloqueado ${usernameTag} (${duraciones[duration]})`;
      notifType = 'block';
      
    } else if (actionType === 'notify') {
      accionTexto = `Notificado (@${targetUser.username})`;
    } else if (actionType === 'delete_review') {
      accionTexto = `Reseña Eliminada (@${targetUser.username})`;
    } else if (actionType === 'delete_review' && report.review_id) {
      await supabaseAdmin.from('reviews').delete().eq('id', report.review_id);
      accionTexto = `Reseña Eliminada ${usernameTag}`;
      notifType = 'review_deleted';
    } else {
      accionTexto = `Notificado ${usernameTag}`;
    }

    // 3. Crear Notificación
    await supabaseAdmin.from('notifications').insert({
      user_id: targetUserId,
      sender_id: admin_id,
      reason: reason,
      type: notifType,
      novel_id: report.novel_id
    });

    // 4. Actualizar el reporte y la cola de revisión
    await supabaseAdmin.from('reports').update({ status: 'revisado' }).eq('id', id);
    await supabaseAdmin.from('review_queue').update({ accion_tomada: accionTexto }).eq('report_id', id);

    res.json({ message: `Acción realizada: ${accionTexto}`, accionTexto });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
};

// función para ver toda la actividad (Solo Master)
export const getAdminActivity = async (req , res) => {
  try {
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
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });
    res.json({ activity: data || [] });
  } catch (error) {
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- PUT /api/admin/me/password ---------- 
export const changeAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmNewPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios' });
    }
    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({ error: 'Las nuevas contraseñas no coinciden' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
    }

    const id = req.user.userId;

    const { data: admin } = await supabaseAdmin
      .from('admin_users')
      .select('email')
      .eq('id', id)
      .maybeSingle();
    if (!admin) return res.status(404).json({ error: 'Administrador no encontrado' });

    // Verificar contraseña actual
    const authClient = createAuthClient();
    const { error: authErr } = await authClient.auth.signInWithPassword({
      email: admin.email,
      password: currentPassword,
    });
    if (authErr) return res.status(401).json({ error: 'La contraseña actual es incorrecta' });

    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(id, {
      password: newPassword,
    });
    if (updateErr) throw updateErr;

    res.json({ message: 'Contraseña actualizada correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- GET /api/admin/users ---------- 
export const listUsers = async (req, res) => {
  try {
    const { q = '', role = '', page = '1', limit = '50' } = req.query;
    const pageNum  = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
    const from = (pageNum - 1) * limitNum;
    const to   = from + limitNum - 1;

    let query = supabaseAdmin
      .from('profiles')
      .select(
        'id, nombre, username, email, role, klee_coins, avatar_url, blocked_until, created_at',
        { count: 'exact' }
      )
      .in('role', ['reader', 'creator', 'dual']);

    if (role) query = query.eq('role', role);
    if (q) {
      query = query.or(
        `nombre.ilike.%${q}%,username.ilike.%${q}%,email.ilike.%${q}%,id.eq.${q}`
      );
    }

    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw error;

    const users = (data || []).map((u) => ({
      ...u,
      is_blocked: !!(u.blocked_until && new Date(u.blocked_until) > new Date()),
    }));

    res.json({ users, total: count || 0, page: pageNum, limit: limitNum });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- PATCH /api/admin/users/:id/block ---------- 
export const blockUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { duration, reason } = req.body; // duration: null | '1_week' | ... | 'permanent'
    const admin_id = req.user.userId;

    // Obtener username del afectado para el registro
    const { data: targetUser } = await supabaseAdmin
      .from('profiles')
      .select('username')
      .eq('id', id)
      .maybeSingle();

    if (!targetUser) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const usernameTag = `(@${targetUser.username})`;

    // ---- DESBLOQUEAR ----
    if (duration === null) {
      const { data, error } = await supabaseAdmin
        .from('profiles')
        .update({
          blocked_until: null,
          block_starts_at: null,
          block_reason: null,
        })
        .eq('id', id)
        .select('id, username, blocked_until')
        .single();

      if (error) throw error;

      // Registrar en actividad administrativa
      const accionTexto = `Desbloqueado ${usernameTag}`;
      await supabaseAdmin.from('review_queue').insert({
        admin_id,
        report_id: null,
        report_type: 'acción directa',
        accion_tomada: accionTexto,
      });

      // Notificación al usuario (opcional pero recomendado)
      await supabaseAdmin.from('notifications').insert({
        user_id: id,
        sender_id: admin_id,
        reason: reason || 'Tu cuenta ha sido desbloqueada.',
        type: 'unblock',
        novel_id: null,
      });

      return res.json({ message: 'Usuario desbloqueado', blocked_until: null });
    }

    // ---- BLOQUEAR ----
    const durations = {
      '1_week':    7,
      '2_weeks':   14,
      '1_month':   30,
      '3_months':  90,
      '6_months':  180,
      'permanent': 36500,
    };
    const days = durations[duration];
    if (!days) return res.status(400).json({ error: 'Duración inválida' });

    const start = new Date();
    start.setDate(start.getDate() + 3); // 3 días de gracia

    const blockedUntil = new Date(start.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({
        block_starts_at: start.toISOString(),
        blocked_until: blockedUntil,
        block_reason: reason || 'Infracción de las normas',
      })
      .eq('id', id)
      .select('id, username, blocked_until')
      .single();
    if (error) throw error;

    // Registrar en actividad administrativa
    const duraciones = {
      '1_week': '1 Semana', '2_weeks': '2 Semanas', '1_month': '1 Mes',
      '3_months': '3 Meses', '6_months': '6 Meses', 'permanent': 'Definitivo',
    };
    const accionTexto = `Bloqueado ${usernameTag} (${duraciones[duration]})`;

    await supabaseAdmin.from('review_queue').insert({
      admin_id,
      report_id: null,
      report_type: 'acción directa',
      accion_tomada: accionTexto,
    });

    // Notificación al usuario
    await supabaseAdmin.from('notifications').insert({
      user_id: id,
      sender_id: admin_id,
      reason: reason || `Has sido bloqueado por ${duraciones[duration]}.`,
      type: 'block',
      novel_id: null,
    });

    res.json({ message: 'Usuario bloqueado', user: data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- POST /api/admin/notify ---------- 
export const notifyUser = async (req, res) => {
  try {
    const { userId, reason, type, novelId } = req.body;
    const senderId = req.user.userId;

    if (!userId || !reason) {
      return res.status(400).json({ error: 'Faltan datos obligatorios' });
    }

    const { error } = await supabaseAdmin
      .from('notifications')
      .insert({
        user_id: userId,
        sender_id: senderId,
        reason,
        type: type || 'general',
        novel_id: novelId || null
      });

    if (error) throw error;
    res.json({ ok: true, message: 'Notificación enviada correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// ---------- POST /api/admin/direct-action ----------
export const resolveDirectAction = async (req, res) => {
  const { 
    actionType, targetUserId, novelId, reviewId, reason, 
    duration, reportIds = [] 
  } = req.body; 
  const admin_id = req.user.userId;

  if (!reason || reason.trim() === '') {
    return res.status(400).json({ error: 'El motivo es obligatorio' });
  }

  try {
    // Obtener username del afectado
    const { data: targetUser } = await supabaseAdmin
      .from('profiles')
      .select('username')
      .eq('id', targetUserId)
      .single();
    
    const usernameTag = targetUser ? `(@${targetUser.username})` : '';
    let accionTexto = 'Notificado';
    let notifType = 'general';

    // 1. Ejecutar la acción principal
    if (actionType === 'block') {
      if (duration === null) {
        await supabaseAdmin.from('profiles').update({ 
          blocked_until: null, 
          block_starts_at: null, 
          block_reason: null 
        }).eq('id', targetUserId);
        accionTexto = `Desbloqueado ${usernameTag}`;
        notifType = 'unblock';
      } else {
        const start = new Date();
        start.setDate(start.getDate() + 3); // 3 días de gracia
        const end = new Date(start);
        const days = { '1_week': 7, '2_weeks': 14, '1_month': 30, '3_months': 90, '6_months': 180, 'permanent': 36500 };
        end.setDate(end.getDate() + (days[duration] || 7));

        await supabaseAdmin.from('profiles').update({
          block_starts_at: start.toISOString(),
          blocked_until: end.toISOString(),
          block_reason: reason
        }).eq('id', targetUserId);

        const duraciones = { '1_week': '1 Semana', '2_weeks': '2 Semanas', '1_month': '1 Mes', '3_months': '3 Meses', '6_months': '6 Meses', 'permanent': 'Definitivo' };
        accionTexto = `Bloqueado ${usernameTag} (${duraciones[duration]})`;
        notifType = 'block';
      }
    } 
    else if (actionType === 'unpublish') {
      await supabaseAdmin.from('novels').update({ status: 'draft' }).eq('id', novelId);
      accionTexto = `Novela Despublicada ${usernameTag}`;
      notifType = 'unpublished';
    } 
    else if (actionType === 'delete_review' && reviewId) {
      await supabaseAdmin.from('reviews').delete().eq('id', reviewId);
      accionTexto = `Reseña Eliminada ${usernameTag}`;
      notifType = 'review_deleted';
    } 
    else {
      accionTexto = `Notificado ${usernameTag}`;
    }

    // 2. Crear la notificación
    await supabaseAdmin.from('notifications').insert({
      user_id: targetUserId,
      sender_id: admin_id,
      reason: reason,
      type: notifType,
      novel_id: novelId || null
    });

    // 3. Resolver reportes seleccionados (si los hay)
    if (reportIds.length > 0) {
      await supabaseAdmin.from('reports').update({ status: 'revisado' }).in('id', reportIds);
      
      for (const reportId of reportIds) {
        const { data: existing } = await supabaseAdmin.from('review_queue').select('id').eq('report_id', reportId).maybeSingle();
        
        if (existing) {
          await supabaseAdmin.from('review_queue').update({ 
            accion_tomada: accionTexto
          }).eq('id', existing.id);
        } else {
          await supabaseAdmin.from('review_queue').insert({
            report_id: reportId,
            admin_id,
            report_type: actionType === 'delete_review' ? 'reseña' : (actionType === 'block' ? 'directa' : 'novela'),
            accion_tomada: accionTexto
          });
        }
      }
    } else {
      // Si no hay reportes asociados, registramos la acción como "Acción Directa"
      await supabaseAdmin.from('review_queue').insert({
        admin_id,
        report_id: null, // <-- IMPORTANTE: Asegúrate de que tu BD permita NULL en report_id
        report_type: 'acción directa',
        accion_tomada: accionTexto
      });
    }

    res.json({ message: `Acción realizada: ${accionTexto}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
};

// POST /api/admin/archive/activity  (solo master)
export const archiveAdminActivity = async (req, res) => {
  try {
    const result = await archiveActivity();
    res.json({
      message: result.archived
        ? `Se archivaron ${result.archived} registros en ${result.file}`
        : 'No había actividad del mes anterior para archivar',
      ...result,
    });
  } catch (err) {
    console.error('archiveAdminActivity:', err);
    res.status(500).json({ error: err.message });
  }
};

// POST /api/admin/archive/reports  (solo master)
export const archiveAdminReports = async (req, res) => {
  try {
    const result = await archiveResolvedReports();
    res.json({
      message: result.archived
        ? `Se archivaron ${result.archived} reportes en ${result.file}`
        : 'No había reportes resueltos del mes anterior',
      ...result,
    });
  } catch (err) {
    console.error('archiveAdminReports:', err);
    res.status(500).json({ error: err.message });
  }
};

// POST /api/admin/archive/all
export const archiveAllData = async (req, res) => {
  try {
    // Ejecutamos ambas funciones
    const activityResult = await archiveActivity();
    const reportsResult = await archiveResolvedReports();

    // Construimos el mensaje de respuesta
    let message = 'Archivado completado. ';
    message += activityResult.archived 
      ? `Se guardaron ${activityResult.archived} registros de actividad en ${activityResult.file}. ` 
      : 'No había actividad del mes anterior. ';
      
    message += reportsResult.archived 
      ? `Se guardaron ${reportsResult.archived} reportes en ${reportsResult.file}.` 
      : 'No había reportes resueltos del mes anterior.';

    res.json({ message, activityResult, reportsResult });
  } catch (err) {
    console.error('archiveAllData:', err);
    res.status(500).json({ error: err.message });
  }
};

export const getReportsForStats = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('reports')
      .select(`
        id, 
        novel_id,
        novels (
          title, 
          cover_url,
          reviews (count)
        )
      `)
      .in('status', ['sin_accion', 'en_revision']); 

    if (error) return res.status(400).json({ error: error.message });
    
    res.json({ reports: data || [] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};
