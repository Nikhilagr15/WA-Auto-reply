const upiId = 'nikhilagr152@ybl';
const recipientName = 'Nikhil Gupta';

export const supportPaymentUrl = upiId
  ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
      recipientName,
    )}&cu=INR`
  : undefined;
