const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const Message = require('./models/Message');
const { processAllPayloads } = require('./utils/payloadProcessor');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: [
    'http://localhost:5173', 
    'http://localhost:5174', 
    'http://localhost:3000',
    'https://webclone-4d2170.netlify.app',
    'https://whatsapp-clone-frontend.netlify.app'
  ],
  credentials: true
}));
app.use(express.json());

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/whatsapp', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('Connected to MongoDB');
  processAllPayloads().then(() => {
    console.log('Initial payload processing complete');
  }).catch(err => {
    console.error('Error processing initial payloads:', err);
  });
}).catch(err => {
  console.error('MongoDB connection error:', err);
});

app.get('/api/conversations', async (req, res) => {
  try {
    const conversations = await Message.aggregate([
      {
        $sort: { timestamp: -1 }
      },
      {
        $group: {
          _id: '$waId',
          contactName: { $first: '$contactName' },
          lastMessage: { $first: '$text' },
          lastMessageTime: { $first: '$timestamp' },
          unreadCount: {
            $sum: {
              $cond: [
                { $and: [
                  { $eq: ['$isIncoming', true] },
                  { $ne: ['$status', 'read'] }
                ]},
                1,
                0
              ]
            }
          }
        }
      },
      {
        $sort: { lastMessageTime: -1 }
      }
    ]);
    
    res.json(conversations);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

app.get('/api/messages/:waId', async (req, res) => {
  try {
    const { waId } = req.params;
    const messages = await Message.find({ waId })
      .sort({ timestamp: 1 })
      .lean();
    
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

app.post('/api/messages', async (req, res) => {
  try {
    const { waId, text, contactName } = req.body;
    
    if (!waId || !text) {
      return res.status(400).json({ error: 'waId and text are required' });
    }
    
    const newMessage = new Message({
      messageId: `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      from: process.env.DISPLAY_PHONE_NUMBER || '918329446654',
      to: waId,
      waId: waId,
      contactName: contactName || 'Unknown',
      displayPhoneNumber: process.env.DISPLAY_PHONE_NUMBER || '918329446654',
      text: text,
      type: 'text',
      timestamp: Math.floor(Date.now() / 1000),
      status: 'sent',
      isIncoming: false
    });
    
    const savedMessage = await newMessage.save();
    
    setTimeout(async () => {
      await Message.findByIdAndUpdate(savedMessage._id, { status: 'delivered' });
    }, 1000);
    
    setTimeout(async () => {
      await Message.findByIdAndUpdate(savedMessage._id, { status: 'read' });
    }, 2000);
    
    res.status(201).json(savedMessage);
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

app.post('/api/webhook', async (req, res) => {
  try {
    console.log('Received webhook:', JSON.stringify(req.body, null, 2));
    res.status(200).send('OK');
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).send('Error');
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});