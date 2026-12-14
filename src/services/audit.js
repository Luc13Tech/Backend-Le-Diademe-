import { AuditLog } from '../models/AuditLog.js';

/** Inscrit une action dans le journal. Ne bloque jamais la requête en cas d'échec. */
export async function audit(req, { action, targetType = '', targetId = '', label = '', details = null, actor } = {}) {
  try {
    const a = actor || (req?.admin ? { type: 'admin', id: req.admin.id, email: req.admin.email } : req?.member ? { type: 'member', id: String(req.member._id), email: req.member.email } : { type: 'system' });
    await AuditLog.create({
      actorType: a.type,
      actorId: a.id || '',
      actorEmail: a.email || '',
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      label: String(label || '').slice(0, 300),
      details,
      ip: a.type === 'admin' ? String(req?.clientIp || '').slice(0, 60) : '',
      country: req?.countryCode || '',
    });
  } catch (err) {
    console.error('[audit]', err.message);
  }
}
