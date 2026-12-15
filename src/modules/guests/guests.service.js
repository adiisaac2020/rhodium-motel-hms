const db = require('../../database/db');
const auditService = require('../audit/audit.service');
const notificationsService = require('../notifications/notifications.service');
const { AppError } = require('../../middleware/errorHandler');

class GuestsService {
  getAllGuests({ search = null, limit = 50, offset = 0 } = {}) {
    let guests = db.find('guests');

    if (search) {
      const q = search.toLowerCase().trim();
      guests = guests.filter(g =>
        g.full_name.toLowerCase().includes(q) ||
        (g.phone && g.phone.includes(q)) ||
        (g.email && g.email.toLowerCase().includes(q)) ||
        (g.id_number && g.id_number.toLowerCase().includes(q))
      );
    }

    guests.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    const total = guests.length;
    const paginated = guests.slice(offset, offset + limit);

    return { total, limit, offset, guests: paginated };
  }

  getGuestById(id) {
    const guest = db.findById('guests', id);
    if (!guest) throw new AppError('Guest record not found.', 404, 'GUEST_NOT_FOUND');

    // Retrieve stay and reservation history
    const stays = db.find('stays', s => s.guest_id === id).sort((a, b) => new Date(b.check_in_time) - new Date(a.check_in_time));
    const reservations = db.find('reservations', r => r.guest_id === id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const folios = db.find('folios', f => f.guest_id === id);
    const payments = db.find('payments', p => p.guest_id === id);

    // Calculate total spend
    const totalSpent = payments
      .filter(p => p.status === 'Completed')
      .reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);

    return {
      ...guest,
      total_stays: stays.length,
      total_spent: totalSpent,
      stays,
      reservations,
      folios,
      payments
    };
  }

  createGuest(guestData, currentUser, { ipAddress, userAgent } = {}) {
    const {
      full_name,
      phone,
      email,
      id_type,
      id_number,
      nationality,
      address,
      emergency_contact_name,
      emergency_contact_phone,
      notes
    } = guestData;

    if (!full_name || !phone) {
      throw new AppError('Guest full name and phone number are required.', 400, 'VALIDATION_ERROR');
    }

    // Check potential duplicate by phone or ID number
    const duplicateByPhone = db.findOne('guests', g => g.phone.replace(/[\s-]/g, '') === phone.replace(/[\s-]/g, ''));
    if (duplicateByPhone) {
      throw new AppError(`A guest with phone number '${phone}' is already registered (${duplicateByPhone.full_name}, ID: ${duplicateByPhone.id}). Please select existing guest or update phone.`, 409, 'DUPLICATE_GUEST_PHONE');
    }

    if (id_number) {
      const duplicateById = db.findOne('guests', g => g.id_number && g.id_number.trim().toLowerCase() === id_number.trim().toLowerCase());
      if (duplicateById) {
        throw new AppError(`A guest with ID number '${id_number}' is already registered (${duplicateById.full_name}).`, 409, 'DUPLICATE_GUEST_ID');
      }
    }

    const newGuest = db.insert('guests', {
      full_name: full_name.trim(),
      phone: phone.trim(),
      email: email ? email.trim().toLowerCase() : null,
      id_type: id_type || 'National ID',
      id_number: id_number ? id_number.trim() : null,
      nationality: nationality || 'Ugandan',
      address: address || '',
      emergency_contact_name: emergency_contact_name || '',
      emergency_contact_phone: emergency_contact_phone || '',
      notes: notes || ''
    });

    auditService.log({
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'GUEST_REGISTERED',
      entity: 'guests',
      entityId: newGuest.id,
      newValue: { full_name: newGuest.full_name, phone: newGuest.phone },
      ipAddress,
      userAgent
    });

    // Automatically dispatch Welcome SMS and Email to the newly registered guest
    try {
      if (newGuest && (newGuest.phone || newGuest.email)) {
        notificationsService.sendGuestWelcome(newGuest, currentUser);
      }
    } catch (err) {
      console.warn('[Notification Error: Guest Registration Welcome]', err.message);
    }

    return newGuest;
  }

  updateGuest(id, updates, currentUser, { ipAddress, userAgent } = {}) {
    const guest = db.findById('guests', id);
    if (!guest) throw new AppError('Guest not found.', 404, 'GUEST_NOT_FOUND');

    const safeFields = [
      'full_name',
      'phone',
      'email',
      'id_type',
      'id_number',
      'nationality',
      'address',
      'emergency_contact_name',
      'emergency_contact_phone',
      'notes'
    ];

    const payload = {};
    for (const field of safeFields) {
      if (updates[field] !== undefined) {
        payload[field] = updates[field];
      }
    }

    // Phone duplicate check if phone is being changed
    if (payload.phone && payload.phone !== guest.phone) {
      const duplicate = db.findOne('guests', g => g.id !== id && g.phone.replace(/[\s-]/g, '') === payload.phone.replace(/[\s-]/g, ''));
      if (duplicate) {
        throw new AppError(`Phone number '${payload.phone}' is already registered to ${duplicate.full_name}.`, 409, 'DUPLICATE_PHONE');
      }
    }

    const updated = db.update('guests', id, payload);

    auditService.log({
      userId: currentUser.id,
      userName: currentUser.name,
      action: 'GUEST_UPDATED',
      entity: 'guests',
      entityId: id,
      oldValue: { full_name: guest.full_name, phone: guest.phone },
      newValue: { full_name: updated.full_name, phone: updated.phone },
      ipAddress,
      userAgent
    });

    return updated;
  }
}

module.exports = new GuestsService();
