const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  messageId: { type: String, required: true, unique: true },
  metaMsgId: { type: String },
  from: { type: String, required: true },
  to: { type: String },
  waId: { type: String, required: true },
  contactName: { type: String },
  displayPhoneNumber: { type: String },
  text: { type: String },
  type: { type: String, default: 'text' },
  timestamp: { type: Number, required: true },
  status: { 
    type: String, 
    enum: ['sent', 'delivered', 'read', 'failed'],
    default: 'sent'
  },
  isIncoming: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

messageSchema.index({ waId: 1, timestamp: -1 });
messageSchema.index({ messageId: 1 });
messageSchema.index({ metaMsgId: 1 });

module.exports = mongoose.model('ProcessedMessage', messageSchema, 'processed_messages');