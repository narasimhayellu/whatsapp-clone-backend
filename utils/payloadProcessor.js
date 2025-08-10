const fs = require('fs').promises;
const path = require('path');
const Message = require('../models/Message');

async function processPayloadFile(filePath) {
  try {
    const data = await fs.readFile(filePath, 'utf8');
    const payload = JSON.parse(data);
    
    if (!payload.metaData || !payload.metaData.entry) {
      console.log(`Skipping invalid payload: ${filePath}`);
      return null;
    }

    const results = [];
    
    for (const entry of payload.metaData.entry) {
      if (!entry.changes) continue;
      
      for (const change of entry.changes) {
        if (!change.value) continue;
        
        if (change.value.messages && Array.isArray(change.value.messages)) {
          for (const msg of change.value.messages) {
            const contact = change.value.contacts?.find(c => c.wa_id === msg.from) || {};
            const displayPhoneNumber = change.value.metadata?.display_phone_number;
            
            const messageData = {
              messageId: msg.id,
              metaMsgId: msg.id,
              from: msg.from,
              to: displayPhoneNumber || '',
              waId: msg.from === displayPhoneNumber ? contact.wa_id || msg.from : msg.from,
              contactName: contact.profile?.name || 'Unknown',
              displayPhoneNumber: displayPhoneNumber,
              text: msg.text?.body || '',
              type: msg.type || 'text',
              timestamp: parseInt(msg.timestamp),
              status: 'sent',
              isIncoming: msg.from !== displayPhoneNumber
            };
            
            const savedMessage = await Message.findOneAndUpdate(
              { messageId: messageData.messageId },
              messageData,
              { upsert: true, new: true }
            );
            
            results.push(savedMessage);
            console.log(`Processed message: ${msg.id}`);
          }
        }
        
        if (change.value.statuses && Array.isArray(change.value.statuses)) {
          for (const status of change.value.statuses) {
            const updateData = {
              status: status.status,
              updatedAt: new Date()
            };
            
            const query = status.meta_msg_id 
              ? { metaMsgId: status.meta_msg_id }
              : { messageId: status.id };
            
            const updatedMessage = await Message.findOneAndUpdate(
              query,
              updateData,
              { new: true }
            );
            
            if (updatedMessage) {
              results.push(updatedMessage);
              console.log(`Updated status for message: ${status.id || status.meta_msg_id} to ${status.status}`);
            } else {
              console.log(`Message not found for status update: ${status.id || status.meta_msg_id}`);
            }
          }
        }
      }
    }
    
    return results;
  } catch (error) {
    console.error(`Error processing file ${filePath}:`, error);
    return null;
  }
}

async function processAllPayloads() {
  const payloadDir = path.join(__dirname, '..', 'sample-payloads');
  
  try {
    const files = await fs.readdir(payloadDir);
    const jsonFiles = files.filter(file => file.endsWith('.json'));
    
    console.log(`Found ${jsonFiles.length} payload files to process`);
    
    const results = [];
    for (const file of jsonFiles) {
      const filePath = path.join(payloadDir, file);
      console.log(`Processing: ${file}`);
      const result = await processPayloadFile(filePath);
      if (result) {
        results.push(...(Array.isArray(result) ? result : [result]));
      }
    }
    
    console.log(`Successfully processed ${results.length} messages`);
    return results;
  } catch (error) {
    console.error('Error processing payloads:', error);
    throw error;
  }
}

module.exports = {
  processPayloadFile,
  processAllPayloads
};