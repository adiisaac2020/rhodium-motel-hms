const db = require('../../database/db');
const auditService = require('../audit/audit.service');
const { AppError } = require('../../middleware/errorHandler');

class BillingService {
  getAllFolios(filters = {}) {
    const { status, guest_id } = filters;
    let folios = db.find('folios', f => {
      if (status && f.status !== status) return false;
      if (guest_id && f.guest_id !== guest_id) return false;
      return true;
    });

    return folios.map(f => {
      const guest = db.findById('guests', f.guest_id);
      const stay = db.findById('stays', f.stay_id);
      const room = stay ? db.findById('rooms', stay.room_id) : null;
      return {
        ...f,
        guest_name: guest ? guest.full_name : 'Unknown Guest',
        room_number: room ? room.room_number : 'N/A'
      };
    }).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  getFolioById(id) {
    const folio = db.findById('folios', id);
    if (!folio) throw new AppError('Folio record not found.', 404, 'FOLIO_NOT_FOUND');

    const items = db.find('folio_items', item => item.folio_id === id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const payments = db.find('payments', p => p.folio_id === id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const refunds = db.find('refunds', r => r.folio_id === id);
    const guest = db.findById('guests', folio.guest_id);
    const stay = db.findById('stays', folio.stay_id);
    const room = stay ? db.findById('rooms', stay.room_id) : null;

    return {
      ...folio,
      guest,
      stay,
      room,
      items,
      payments,
      refunds
    };
  }

  addCharge(folioId, { category, description, quantity = 1, unit_price }, currentUser, { ipAddress, userAgent } = {}) {
    const folio = db.findById('folios', folioId);
    if (!folio) throw new AppError('Folio not found.', 404, 'FOLIO_NOT_FOUND');
    if (folio.status === 'Closed') {
      throw new AppError('Cannot post charges to a closed folio.', 400, 'FOLIO_CLOSED');
    }

    const qty = parseInt(quantity, 10) || 1;
    const price = parseFloat(unit_price);
    if (qty <= 0 || isNaN(price) || price < 0) {
      throw new AppError('Quantity must be positive and unit price cannot be negative.', 400, 'VALIDATION_ERROR');
    }

    const totalAmount = Math.round(qty * price * 100) / 100;

    return db.transaction(() => {
      const item = db.insert('folio_items', {
        folio_id: folioId,
        category: category || 'Other',
        description: description || `${category} charge`,
        quantity: qty,
        unit_price: price,
        total_amount: totalAmount,
        posted_by_user_id: currentUser.id
      });

      const newTotalCharges = Math.round((folio.total_charges + totalAmount) * 100) / 100;
      const newBalance = Math.round((newTotalCharges - folio.total_payments - folio.total_credits) * 100) / 100;

      db.update('folios', folioId, {
        total_charges: newTotalCharges,
        balance: newBalance
      });

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'FOLIO_CHARGE_ADDED',
        entity: 'folios',
        entityId: folioId,
        newValue: { category, description, totalAmount, newBalance },
        ipAddress,
        userAgent
      });

      return {
        item,
        folio: db.findById('folios', folioId)
      };
    });
  }

  addPayment(folioId, { amount, payment_method = 'Cash', reference_number = '', notes = '' }, currentUser, { ipAddress, userAgent } = {}) {
    const folio = db.findById('folios', folioId);
    if (!folio) throw new AppError('Folio not found.', 404, 'FOLIO_NOT_FOUND');

    const paymentAmount = parseFloat(amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      throw new AppError('Payment amount must be greater than zero.', 400, 'INVALID_AMOUNT');
    }

    const validMethods = ['Cash', 'Mobile Money', 'Bank Transfer', 'Card/POS', 'Other'];
    if (!validMethods.includes(payment_method)) {
      throw new AppError(`Invalid payment method. Allowed: ${validMethods.join(', ')}`, 400, 'INVALID_METHOD');
    }

    return db.transaction(() => {
      const payCount = db.count('payments') + 1;
      const paymentNumber = db.generateCode('PAY', payCount, 4);

      const payment = db.insert('payments', {
        payment_number: paymentNumber,
        folio_id: folioId,
        guest_id: folio.guest_id,
        amount: paymentAmount,
        payment_method,
        reference_number: reference_number || `${payment_method.toUpperCase().substring(0, 3)}-${Date.now()}`,
        status: 'Completed',
        received_by_user_id: currentUser.id,
        notes: notes || ''
      });

      const newTotalPayments = Math.round((folio.total_payments + paymentAmount) * 100) / 100;
      const newBalance = Math.round((folio.total_charges - newTotalPayments - folio.total_credits) * 100) / 100;

      db.update('folios', folioId, {
        total_payments: newTotalPayments,
        balance: newBalance
      });

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'PAYMENT_RECORDED',
        entity: 'payments',
        entityId: payment.id,
        newValue: {
          payment_number: paymentNumber,
          amount: paymentAmount,
          method: payment_method,
          newBalance
        },
        ipAddress,
        userAgent
      });

      return {
        payment,
        folio: db.findById('folios', folioId)
      };
    });
  }

  applyDiscount(folioId, { amount, reason }, currentUser, { ipAddress, userAgent } = {}) {
    const folio = db.findById('folios', folioId);
    if (!folio) throw new AppError('Folio not found.', 404, 'FOLIO_NOT_FOUND');
    if (folio.status === 'Closed') throw new AppError('Cannot apply discount to a closed folio.', 400, 'FOLIO_CLOSED');

    const discountAmount = parseFloat(amount);
    if (isNaN(discountAmount) || discountAmount <= 0) {
      throw new AppError('Discount amount must be a positive number.', 400, 'INVALID_AMOUNT');
    }

    if (!reason) {
      throw new AppError('A valid authorization reason is required to post a discount.', 400, 'REASON_REQUIRED');
    }

    return db.transaction(() => {
      const newCredits = Math.round((folio.total_credits + discountAmount) * 100) / 100;
      const newBalance = Math.round((folio.total_charges - folio.total_payments - newCredits) * 100) / 100;

      db.insert('folio_items', {
        folio_id: folioId,
        category: 'Discount',
        description: `Authorized Discount: ${reason}`,
        quantity: 1,
        unit_price: -discountAmount,
        total_amount: -discountAmount,
        posted_by_user_id: currentUser.id
      });

      db.update('folios', folioId, {
        total_credits: newCredits,
        balance: newBalance
      });

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'FOLIO_DISCOUNT_APPLIED',
        entity: 'folios',
        entityId: folioId,
        newValue: { discountAmount, reason, newBalance },
        ipAddress,
        userAgent
      });

      return db.findById('folios', folioId);
    });
  }

  processRefund(paymentId, { amount, reason }, currentUser, { ipAddress, userAgent } = {}) {
    const payment = db.findById('payments', paymentId);
    if (!payment) throw new AppError('Original payment record not found.', 404, 'PAYMENT_NOT_FOUND');

    if (payment.status !== 'Completed') {
      throw new AppError(`Cannot refund a payment with status '${payment.status}'.`, 400, 'INVALID_PAYMENT_STATUS');
    }

    const refundAmount = parseFloat(amount);
    if (isNaN(refundAmount) || refundAmount <= 0 || refundAmount > payment.amount) {
      throw new AppError(`Refund amount must be between 0.01 and original payment (${payment.amount}).`, 400, 'INVALID_REFUND_AMOUNT');
    }

    if (!reason) {
      throw new AppError('Reason is required to process a financial refund.', 400, 'REASON_REQUIRED');
    }

    const folio = db.findById('folios', payment.folio_id);

    return db.transaction(() => {
      const refCount = db.count('refunds') + 1;
      const refundNumber = db.generateCode('REF', refCount, 4);

      const refund = db.insert('refunds', {
        refund_number: refundNumber,
        payment_id: payment.id,
        folio_id: folio.id,
        amount: refundAmount,
        reason,
        approved_by_user_id: currentUser.id
      });

      // Update payment status
      db.update('payments', payment.id, {
        status: refundAmount === payment.amount ? 'Refunded' : 'Completed',
        notes: `${payment.notes || ''} [Refunded ${refundAmount} via ${refundNumber}]`
      });

      // Recalculate folio payments & balance
      const newTotalPayments = Math.max(0, folio.total_payments - refundAmount);
      const newBalance = Math.round((folio.total_charges - newTotalPayments - folio.total_credits) * 100) / 100;

      db.update('folios', folio.id, {
        total_payments: newTotalPayments,
        balance: newBalance
      });

      auditService.log({
        userId: currentUser.id,
        userName: currentUser.name,
        action: 'PAYMENT_REFUNDED',
        entity: 'refunds',
        entityId: refund.id,
        newValue: {
          refund_number: refundNumber,
          payment_number: payment.payment_number,
          amount: refundAmount,
          reason
        },
        ipAddress,
        userAgent
      });

      return {
        refund,
        folio: db.findById('folios', folio.id)
      };
    });
  }
}

module.exports = new BillingService();
