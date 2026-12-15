const db = require('../../database/db');
const config = require('../../config');
const { AppError } = require('../../middleware/errorHandler');

class InvoicesService {
  getAllInvoices() {
    const invoices = db.find('invoices');
    return invoices.map(inv => {
      let guest = inv.guest_id ? db.findById('guests', inv.guest_id) : null;
      if (!guest && inv.guest_id) guest = db.findOne('guests', g => g.id === inv.guest_id);
      const stay = db.findById('stays', inv.stay_id);
      const room = stay ? db.findById('rooms', stay.room_id) : null;
      return {
        ...inv,
        guest_name: guest ? guest.full_name : 'Valued Guest',
        room_number: room ? room.room_number : 'N/A'
      };
    }).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  getInvoiceById(id) {
    const invoice = db.findById('invoices', id);
    if (!invoice) throw new AppError('Invoice not found.', 404, 'INVOICE_NOT_FOUND');

    const guest = db.findById('guests', invoice.guest_id);
    const stay = db.findById('stays', invoice.stay_id);
    const room = stay ? db.findById('rooms', stay.room_id) : null;
    const folio = db.findById('folios', invoice.folio_id);
    const items = folio ? db.find('folio_items', i => i.folio_id === folio.id) : [];
    const payments = folio ? db.find('payments', p => p.folio_id === folio.id) : [];

    return {
      invoice,
      hotel: config.hotel,
      guest,
      stay,
      room,
      folio,
      items,
      payments
    };
  }

  getReceiptByPaymentId(paymentId) {
    const payment = db.findById('payments', paymentId);
    if (!payment) throw new AppError('Payment not found.', 404, 'PAYMENT_NOT_FOUND');

    const guest = db.findById('guests', payment.guest_id);
    const folio = db.findById('folios', payment.folio_id);
    const stay = folio ? db.findById('stays', folio.stay_id) : null;
    const room = stay ? db.findById('rooms', stay.room_id) : null;
    const receivedBy = payment.received_by_user_id ? db.findById('users', payment.received_by_user_id) : null;

    return {
      receipt_number: `REC-${payment.payment_number}`,
      payment,
      hotel: config.hotel,
      guest,
      room_number: room ? room.room_number : 'N/A',
      received_by: receivedBy ? receivedBy.name : 'Front Desk Officer',
      balance_remaining: folio ? folio.balance : 0
    };
  }
}

module.exports = new InvoicesService();
