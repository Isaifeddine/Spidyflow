const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const path = require('path');
require('dotenv').config();

class WhatsAppBot {
    constructor() {
        this.client = new Client({
            authStrategy: new LocalAuth({
                dataPath: path.resolve(__dirname, '../../')
            }),
            puppeteer: {
                args: ['--no-sandbox', '--disable-setuid-sandbox']
            }
        });

        this.isReady = false;
        this.init();
    }

    init() {
        // QR Code Generation
        this.client.on('qr', (qr) => {
            console.log('📱 QR Code received, scan with WhatsApp:');
            qrcode.generate(qr, { small: true });
        });

        // Ready Event
        this.client.on('ready', () => {
            console.log('✅ WhatsApp Bot is ready!');
            this.isReady = true;
        });

        // Message Event
        this.client.on('message', async (message) => {
            await this.handleMessage(message);
        });

        // Start the client
        this.client.initialize();
    }

    async handleMessage(message) {
        const from = message.from;
        const body = message.body.toLowerCase().trim();

        console.log(`📨 Message from ${from}: ${body}`);

        // Add your message handling logic here
        // This will be connected to commands.js
    }

    async sendMessage(to, message) {
        try {
            const chatId = to.includes('@c.us') ? to : `${to}@c.us`;
            await this.client.sendMessage(chatId, message);
            return true;
        } catch (error) {
            console.error('Error sending message:', error);
            return false;
        }
    }

    async sendReply(originalMessage, replyText) {
        try {
            await originalMessage.reply(replyText);
            return true;
        } catch (error) {
            console.error('Error sending reply:', error);
            return false;
        }
    }
}

module.exports = new WhatsAppBot();