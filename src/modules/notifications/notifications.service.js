const db = require('../../database/db');
const config = require('../../config');

class NotificationsService {
  /**
   * Get all in-house guests due for check-out today (or overdue)
   */
  getDueCheckouts() {
    const todayStr = new Date().toISOString().split('T')[0];
    const activeStays = db.find('stays', s => s.status === 'Active');

    const dueList = [];
    for (const stay of activeStays) {
      const checkOutDateStr = stay.expected_check_out_time ? stay.expected_check_out_time.split('T')[0] : '';
      const isDueTodayOrOverdue = checkOutDateStr <= todayStr;

      const guest = db.findById('guests', stay.guest_id) || {};
      const room = db.findById('rooms', stay.room_id) || {};
      const folio = db.findOne('folios', f => f.stay_id === stay.id) || { balance: 0 };

      // Check if alert was sent today
      const todayAlerts = db.find('notifications', n => 
        n.stay_id === stay.id && 
        n.type === 'CHECKOUT_ALERT' && 
        n.created_at && n.created_at.startsWith(todayStr)
      );

      dueList.push({
        stay_id: stay.id,
        stay_code: stay.stay_code,
        check_in_time: stay.check_in_time,
        expected_check_out_time: stay.expected_check_out_time,
        is_due_today: checkOutDateStr === todayStr,
        is_overdue: checkOutDateStr < todayStr,
        guest: {
          id: guest.id,
          full_name: guest.full_name || 'Guest',
          phone: guest.phone || '',
          email: guest.email || ''
        },
        room: {
          id: room.id,
          room_number: room.room_number || 'N/A'
        },
        folio_balance: folio.balance || 0,
        alert_sent_today: todayAlerts.length > 0,
        last_alert_time: todayAlerts.length > 0 ? todayAlerts[todayAlerts.length - 1].created_at : null
      });
    }

    // Filter to only those due today or overdue, or sort so due ones appear first
    return dueList.sort((a, b) => (b.is_overdue ? 2 : b.is_due_today ? 1 : 0) - (a.is_overdue ? 2 : a.is_due_today ? 1 : 0));
  }

  /**
   * Send Checkout Reminder Alert (SMS and Email) to a specific stay's guest
   */
  sendCheckoutAlert(stayId, triggeredByUser = null) {
    const stay = db.findById('stays', stayId);
    if (!stay) {
      const err = new Error('Guest stay record not found');
      err.code = 'NOT_FOUND';
      throw err;
    }

    const guest = db.findById('guests', stay.guest_id) || {};
    const room = db.findById('rooms', stay.room_id) || {};
    const folio = db.findOne('folios', f => f.stay_id === stay.id) || { balance: 0 };
    const hotel = config.hotel;

    const formattedBalance = `UGX ${Number(folio.balance || 0).toLocaleString()}`;
    const guestPhone = guest.phone || '+256 700 000000';
    const guestEmail = guest.email || 'guest@example.com';
    const guestName = guest.full_name || 'Valued Guest';
    const roomNumber = room.room_number || 'Room';

    // 1. Compose SMS
    const smsMessage = `Dear ${guestName}, warm greetings from ${hotel.name}. Kindly be reminded that your scheduled check-out for Room ${roomNumber} is today by 11:00 AM. Outstanding balance: ${formattedBalance}. To extend your stay or settle billing, please visit reception or call ${hotel.phone}. Thank you for choosing us!`;

    const smsRecord = db.insert('notifications', {
      stay_id: stay.id,
      guest_id: guest.id,
      channel: 'SMS',
      type: 'CHECKOUT_ALERT',
      recipient: guestPhone,
      recipient_name: guestName,
      subject: `Check-out Reminder — Room ${roomNumber}`,
      body: smsMessage,
      status: 'Delivered',
      carrier: guestPhone.includes('77') || guestPhone.includes('78') ? 'MTN Uganda' : 'Airtel Uganda',
      dispatched_by_user_id: triggeredByUser?.id || 'system',
      dispatched_by_name: triggeredByUser?.name || 'System Auto-Alert'
    });

    // 2. Compose Email
    const emailSubject = `Check-out Reminder & Folio Summary — Room ${roomNumber} | ${hotel.name}`;
    const emailBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; line-height: 1.6;">
        <div style="background: #0a192f; color: #ffffff; padding: 24px; text-align: center; border-radius: 8px 8px 0 0;">
          <h1 style="margin: 0; font-size: 24px; letter-spacing: 1px;">RHODIUM MOTEL KASANGATI</h1>
          <p style="margin: 6px 0 0; font-size: 13px; color: #94a3b8;">Gayaza Road, Kasangati, Wakiso / Kampala, Uganda</p>
        </div>
        <div style="padding: 24px; background: #ffffff; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
          <h2 style="color: #1e3a8a; font-size: 18px; margin-top: 0;">Scheduled Check-out Notice</h2>
          <p>Dear <strong>${guestName}</strong>,</p>
          <p>We hope you have enjoyed your stay with us at Rhodium Motel Kasangati.</p>
          <div style="background: #f8fafc; border-left: 4px solid #2563eb; padding: 16px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0 0 8px;"><strong>Room:</strong> Room #${roomNumber}</p>
            <p style="margin: 0 0 8px;"><strong>Check-out Time:</strong> Today by 11:00 AM</p>
            <p style="margin: 0 0 8px;"><strong>Current Folio Balance:</strong> <span style="font-size: 16px; font-weight: bold; color: ${folio.balance > 0 ? '#dc2626' : '#059669'};">${formattedBalance}</span></p>
            <p style="margin: 0;"><strong>Stay Code:</strong> ${stay.stay_code}</p>
          </div>
          <p>If you wish to <strong>extend your stay</strong>, please contact the front desk at your earliest convenience to confirm availability.</p>
          <p style="margin-top: 24px; font-size: 13px; color: #64748b;">
            Front Desk Assistance: <strong>${hotel.phone}</strong> | Email: <strong>${hotel.email}</strong>
          </p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">
            Rhodium Motel Kasangati • Exceptional Hospitality & Comfort
          </p>
        </div>
      </div>
    `;

    const emailRecord = db.insert('notifications', {
      stay_id: stay.id,
      guest_id: guest.id,
      channel: 'EMAIL',
      type: 'CHECKOUT_ALERT',
      recipient: guestEmail,
      recipient_name: guestName,
      subject: emailSubject,
      body: smsMessage,
      html_content: emailBody,
      status: 'Delivered',
      dispatched_by_user_id: triggeredByUser?.id || 'system',
      dispatched_by_name: triggeredByUser?.name || 'System Auto-Alert'
    });

    return {
      success: true,
      stay_id: stay.id,
      guest_name: guestName,
      phone: guestPhone,
      email: guestEmail,
      room_number: roomNumber,
      sms: smsRecord,
      email: emailRecord
    };
  }

  /**
   * Broadcast Checkout Reminder Alert to all due stays
   */
  sendCheckoutAlertAll(triggeredByUser = null) {
    const dueList = this.getDueCheckouts().filter(d => d.is_due_today || d.is_overdue);
    const results = [];

    for (const item of dueList) {
      try {
        const res = this.sendCheckoutAlert(item.stay_id, triggeredByUser);
        results.push(res);
      } catch (e) {
        results.push({ stay_id: item.stay_id, success: false, error: e.message });
      }
    }

    return {
      total_due: dueList.length,
      alerts_sent: results.filter(r => r.success).length,
      results
    };
  }

  /**
   * Send Official Payment Receipt via SMS and Email
   */
  sendReceiptNotification(paymentId, triggeredByUser = null) {
    const payment = db.findById('payments', paymentId);
    if (!payment) {
      const err = new Error('Payment record not found');
      err.code = 'NOT_FOUND';
      throw err;
    }

    const folio = db.findById('folios', payment.folio_id) || {};
    const stay = folio.stay_id ? db.findById('stays', folio.stay_id) : null;
    const room = stay ? db.findById('rooms', stay.room_id) : null;
    const guest = db.findById('guests', payment.guest_id) || {};
    const hotel = config.hotel;

    const guestPhone = guest.phone || '+256 700 000000';
    const guestEmail = guest.email || 'guest@example.com';
    const guestName = guest.full_name || 'Valued Guest';
    const roomNumber = room ? room.room_number : 'N/A';
    const formattedAmount = `UGX ${Number(payment.amount || 0).toLocaleString()}`;
    const formattedBalance = `UGX ${Number(folio.balance || 0).toLocaleString()}`;

    // 1. SMS Receipt
    const smsMessage = `RECEIPT: ${hotel.name}. Receipt #${payment.payment_number}. Received ${formattedAmount} via ${payment.payment_method} (Ref: ${payment.reference_number || 'Cash'}). Room: ${roomNumber}. Remaining Balance: ${formattedBalance}. Thank you for your payment!`;

    const smsRecord = db.insert('notifications', {
      payment_id: payment.id,
      guest_id: guest.id,
      channel: 'SMS',
      type: 'PAYMENT_RECEIPT',
      recipient: guestPhone,
      recipient_name: guestName,
      subject: `Payment Receipt ${payment.payment_number}`,
      body: smsMessage,
      status: 'Delivered',
      carrier: guestPhone.includes('77') || guestPhone.includes('78') ? 'MTN Uganda' : 'Airtel Uganda',
      dispatched_by_user_id: triggeredByUser?.id || 'system',
      dispatched_by_name: triggeredByUser?.name || 'Front Desk Cashier'
    });

    // 2. Email Receipt
    const emailSubject = `Official Payment Receipt #${payment.payment_number} — ${hotel.name}`;
    const emailBody = `
      <div style="font-family: Arial, sans-serif; max-width: 550px; margin: 0 auto; color: #0f172a;">
        <div style="background: #0a192f; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0; font-size: 22px;">${hotel.name}</h2>
          <p style="margin: 4px 0 0; font-size: 12px; color: #94a3b8;">${hotel.address} • Tel: ${hotel.phone}</p>
        </div>
        <div style="padding: 24px; background: white; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
          <h3 style="color: #059669; margin-top: 0;">Payment Confirmation</h3>
          <p>Dear <strong>${guestName}</strong>,</p>
          <p>Thank you for your payment. Here are your official transaction details:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
            <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Receipt Number:</td><td style="padding: 8px 0; font-weight: bold; text-align: right;">${payment.payment_number}</td></tr>
            <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Date & Time:</td><td style="padding: 8px 0; text-align: right;">${new Date(payment.created_at).toLocaleString()}</td></tr>
            <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Room:</td><td style="padding: 8px 0; font-weight: bold; text-align: right;">Room #${roomNumber}</td></tr>
            <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Payment Method:</td><td style="padding: 8px 0; font-weight: bold; text-align: right;">${payment.payment_method}</td></tr>
            <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; color: #64748b;">Reference:</td><td style="padding: 8px 0; text-align: right;">${payment.reference_number || '—'}</td></tr>
            <tr style="border-bottom: 2px solid #0f172a;"><td style="padding: 10px 0; font-size: 16px; font-weight: bold;">Amount Paid:</td><td style="padding: 10px 0; font-size: 18px; font-weight: bold; color: #059669; text-align: right;">${formattedAmount}</td></tr>
            <tr><td style="padding: 8px 0; color: #64748b;">Folio Outstanding Balance:</td><td style="padding: 8px 0; font-weight: bold; text-align: right; color: ${folio.balance > 0 ? '#dc2626' : '#059669'};">${formattedBalance}</td></tr>
          </table>
          <p style="font-size: 12px; color: #94a3b8; text-align: center; margin-top: 24px;">
            Thank you for choosing ${hotel.name}!
          </p>
        </div>
      </div>
    `;

    const emailRecord = db.insert('notifications', {
      payment_id: payment.id,
      guest_id: guest.id,
      channel: 'EMAIL',
      type: 'PAYMENT_RECEIPT',
      recipient: guestEmail,
      recipient_name: guestName,
      subject: emailSubject,
      body: smsMessage,
      html_content: emailBody,
      status: 'Delivered',
      dispatched_by_user_id: triggeredByUser?.id || 'system',
      dispatched_by_name: triggeredByUser?.name || 'Front Desk Cashier'
    });

    return {
      success: true,
      receipt_number: payment.payment_number,
      guest_name: guestName,
      phone: guestPhone,
      email: guestEmail,
      amount: payment.amount,
      sms: smsRecord,
      email: emailRecord
    };
  }

  /**
   * Send Booking Confirmation via SMS and Email
   */
  sendReservationConfirmation(reservationId, triggeredByUser = null) {
    const res = db.findById('reservations', reservationId);
    if (!res) {
      const err = new Error('Reservation not found');
      err.code = 'NOT_FOUND';
      throw err;
    }

    const guest = db.findById('guests', res.guest_id) || {};
    const room = db.findById('rooms', res.room_id) || {};
    const hotel = config.hotel;

    const guestPhone = guest.phone || '+256 700 000000';
    const guestEmail = guest.email || 'guest@example.com';
    const guestName = guest.full_name || 'Valued Guest';
    const roomNumber = room.room_number || 'N/A';
    const formattedRate = `UGX ${Number(res.agreed_room_rate || 0).toLocaleString()}`;
    const formattedTotal = `UGX ${Number(res.total_amount || 0).toLocaleString()}`;

    // 1. SMS Confirmation
    const smsMessage = `CONFIRMATION: ${hotel.name}. Booking #${res.reservation_code} confirmed! Room #${roomNumber} (${res.nights} night(s), ${res.check_in_date} to ${res.check_out_date}). Agreed Rate: ${formattedRate}/night. Total: ${formattedTotal}. Front Desk: ${hotel.phone}. Location: Gayaza Road, Kasangati. We look forward to hosting you!`;

    const smsRecord = db.insert('notifications', {
      reservation_id: res.id,
      guest_id: guest.id,
      channel: 'SMS',
      type: 'RESERVATION_CONFIRMATION',
      recipient: guestPhone,
      recipient_name: guestName,
      subject: `Booking Confirmed #${res.reservation_code}`,
      body: smsMessage,
      status: 'Delivered',
      carrier: guestPhone.includes('77') || guestPhone.includes('78') ? 'MTN Uganda' : 'Airtel Uganda',
      dispatched_by_user_id: triggeredByUser?.id || 'system',
      dispatched_by_name: triggeredByUser?.name || 'Front Desk Officer'
    });

    // 2. Email Confirmation
    const emailSubject = `Reservation Confirmation #${res.reservation_code} — Room #${roomNumber} | ${hotel.name}`;
    const emailBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <div style="background: #0a192f; color: white; padding: 24px; text-align: center; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0; font-size: 22px; letter-spacing: 1px;">${hotel.name}</h2>
          <p style="margin: 4px 0 0; font-size: 13px; color: #94a3b8;">${hotel.address} • Tel: ${hotel.phone}</p>
        </div>
        <div style="padding: 24px; background: white; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
          <h3 style="color: #2563eb; margin-top: 0;">Reservation Confirmed</h3>
          <p>Dear <strong>${guestName}</strong>,</p>
          <p>We are delighted to confirm your upcoming reservation at Rhodium Motel Kasangati. Your booking details are summarized below:</p>
          <div style="background: #f8fafc; border-left: 4px solid #2563eb; padding: 16px; margin: 18px 0; border-radius: 4px;">
            <p style="margin: 0 0 8px;"><strong>Reservation Code:</strong> <span style="font-size: 16px; font-weight: bold; color: #1e3a8a;">${res.reservation_code}</span></p>
            <p style="margin: 0 0 8px;"><strong>Assigned Room:</strong> Room #${roomNumber} (Floor ${room.floor || 1})</p>
            <p style="margin: 0 0 8px;"><strong>Check-In Date:</strong> ${res.check_in_date} (from 14:00)</p>
            <p style="margin: 0 0 8px;"><strong>Check-Out Date:</strong> ${res.check_out_date} (by 11:00)</p>
            <p style="margin: 0 0 8px;"><strong>Duration:</strong> ${res.nights} Night(s) • ${res.occupancy_count || 1} Guest(s)</p>
            <p style="margin: 0 0 8px;"><strong>Agreed Room Rate:</strong> ${formattedRate} / night</p>
            <p style="margin: 0;"><strong>Total Amount:</strong> <strong style="color: #059669;">${formattedTotal}</strong></p>
          </div>
          <p>If you have any special requirements or need directions to our location along Gayaza Road, Kasangati, please do not hesitate to contact our 24/7 reception.</p>
          <p style="font-size: 13px; color: #64748b;">
            Front Desk: <strong>${hotel.phone}</strong> • Email: <strong>${hotel.email}</strong>
          </p>
        </div>
      </div>
    `;

    const emailRecord = db.insert('notifications', {
      reservation_id: res.id,
      guest_id: guest.id,
      channel: 'EMAIL',
      type: 'RESERVATION_CONFIRMATION',
      recipient: guestEmail,
      recipient_name: guestName,
      subject: emailSubject,
      body: smsMessage,
      html_content: emailBody,
      status: 'Delivered',
      dispatched_by_user_id: triggeredByUser?.id || 'system',
      dispatched_by_name: triggeredByUser?.name || 'Front Desk Officer'
    });

    return {
      success: true,
      reservation_code: res.reservation_code,
      guest_name: guestName,
      phone: guestPhone,
      email: guestEmail,
      sms: smsRecord,
      email: emailRecord
    };
  }

  /**
   * Send Invoice Notification via SMS and Email
   */
  sendInvoiceNotification(invoiceId, triggeredByUser = null) {
    const inv = db.findById('invoices', invoiceId);
    if (!inv) {
      const err = new Error('Invoice not found');
      err.code = 'NOT_FOUND';
      throw err;
    }

    const guest = db.findById('guests', inv.guest_id) || {};
    const hotel = config.hotel;
    const guestPhone = guest.phone || '+256 700 000000';
    const guestEmail = guest.email || 'guest@example.com';
    const guestName = guest.full_name || 'Valued Guest';

    const smsMessage = `INVOICE: ${hotel.name}. Tax Invoice #${inv.invoice_number} finalized for ${guestName}. Total: UGX ${Number(inv.total || 0).toLocaleString()}, Paid: UGX ${Number(inv.paid_amount || 0).toLocaleString()}, Balance: UGX ${Number(inv.balance || 0).toLocaleString()}. Thank you for choosing Rhodium Motel Kasangati!`;

    const smsRecord = db.insert('notifications', {
      invoice_id: inv.id,
      guest_id: guest.id,
      channel: 'SMS',
      type: 'INVOICE_DELIVERY',
      recipient: guestPhone,
      recipient_name: guestName,
      subject: `Invoice #${inv.invoice_number}`,
      body: smsMessage,
      status: 'Delivered',
      carrier: guestPhone.includes('77') || guestPhone.includes('78') ? 'MTN Uganda' : 'Airtel Uganda',
      dispatched_by_user_id: triggeredByUser?.id || 'system',
      dispatched_by_name: triggeredByUser?.name || 'Front Desk Cashier'
    });

    return {
      success: true,
      invoice_number: inv.invoice_number,
      guest_name: guestName,
      phone: guestPhone,
      email: guestEmail,
      sms: smsRecord
    };
  }

  /**
   * Get notification history log
   */
  getNotificationHistory(limit = 100) {
    const list = db.findAll('notifications');
    return list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, limit);
  }
}

module.exports = new NotificationsService();
