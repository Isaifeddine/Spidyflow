const express = require('express');
const cron = require('node-cron');
require('dotenv').config();

// Import modules
const db = require('./database/db');
const models = require('./database/models');
const whatsappBot = require('./bot/whatsapp');
const commandHandler = require('./bot/commands');
const taskManager = require('./tasks/manager');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize database
models.initDatabase();

// Connect WhatsApp bot to command handler
whatsappBot.client.on('message', async (message) => {
    await commandHandler.processMessage(message);
});

// Schedule daily reports (8 AM every day)
cron.schedule('0 8 * * *', () => {
    console.log('📅 Sending daily reports...');
    commandHandler.sendDailyReport();
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'online',
        whatsapp: whatsappBot.isReady ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString()
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 SpideyFlow server running on port ${PORT}`);
    console.log(`📱 WhatsApp Bot initializing...`);
    console.log(`🔗 Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('👋 Shutting down gracefully...');
    if (whatsappBot.client) {
        whatsappBot.client.destroy();
    }
    process.exit(0);
});