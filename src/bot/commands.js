const userManager = require('../users/manager');
const taskManager = require('../tasks/manager');
const categories = require('../tasks/categories');
const bot = require('./whatsapp');

// Store pending confirmations
const pendingConfirmations = new Map();

class CommandHandler {
    async processMessage(message) {
        const from = message.from;
        const body = message.body.trim();
        const user = await userManager.getUser(from);

        if (!user) {
            await bot.sendReply(message, '❌ You are not authorized to use this bot.');
            return;
        }

        await userManager.updateLastActive(user.id);

        // Check for pending confirmation
        if (pendingConfirmations.has(user.id)) {
            await this.handleConfirmation(user, message);
            return;
        }

        // Process commands
        const command = this.parseCommand(body);

        switch (command.action) {
            case 'add':
                await this.handleAddTask(user, message, command.data);
                break;
            case 'my':
                await this.handleMyTasks(user, message);
                break;
            case 'all':
                await this.handleAllTasks(user, message);
                break;
            case 'help':
                await this.handleHelp(user, message);
                break;
            case 'stats':
                await this.handleStats(user, message);
                break;
            default:
                await this.handleAutoTask(user, message, body);
        }
    }

    parseCommand(text) {
        const lowerText = text.toLowerCase();

        if (lowerText.startsWith('add ')) {
            return { action: 'add', data: text.substring(4).trim() };
        }

        if (lowerText.startsWith('my tasks')) {
            return { action: 'my' };
        }

        if (lowerText.startsWith('all tasks')) {
            return { action: 'all' };
        }

        if (lowerText.includes('stats') || lowerText.includes('summary')) {
            return { action: 'stats' };
        }

        if (lowerText.includes('help')) {
            return { action: 'help' };
        }

        return { action: 'auto' };
    }

    async handleAutoTask(user, message, text) {
        if (text.length < 5) {
            await bot.sendReply(message, 'Please provide more details about the task.');
            return;
        }

        const detectedCategory = categories.detectCategory(text);
        const detectedPriority = categories.detectPriority(text);
        const detectedLocation = categories.detectLocation(text);

        const confirmationMessage = `
🎯 *New Task Detected*
        
*Title:* ${text.substring(0, 50)}${text.length > 50 ? '...' : ''}
*Category:* ${detectedCategory.toUpperCase()}
*Priority:* ${detectedPriority.toUpperCase()}
*Location:* ${detectedLocation.toUpperCase()}

Reply with:
✅ *YES* - to confirm
✏️ *EDIT* - to modify
❌ *CANCEL* - to discard
        `.trim();

        pendingConfirmations.set(user.id, {
            type: 'task',
            data: {
                title: text,
                category: detectedCategory,
                priority: detectedPriority,
                location: detectedLocation
            },
            timestamp: Date.now()
        });

        await bot.sendReply(message, confirmationMessage);
    }

    async handleConfirmation(user, message) {
        const response = message.body.toLowerCase().trim();
        const pending = pendingConfirmations.get(user.id);

        if (!pending) return;

        pendingConfirmations.delete(user.id);

        if (response === 'yes' || response === '✅') {
            if (pending.type === 'task') {
                const task = await taskManager.createTask(user.id, pending.data);
                await bot.sendReply(message, `✅ Task created successfully!\nID: ${task.id}\nView with: MY TASKS`);
            }
        } else if (response === 'edit' || response === '✏️') {
            await bot.sendReply(message, 'Edit feature coming soon! For now, please resend the task with corrections.');
        } else if (response === 'cancel' || response === '❌') {
            await bot.sendReply(message, '❌ Task creation cancelled.');
        } else {
            await bot.sendReply(message, 'Invalid response. Please use YES, EDIT, or CANCEL.');
        }
    }

    async handleAddTask(user, message, taskText) {
        if (!taskText) {
            await bot.sendReply(message, 'Please provide task details. Example: ADD Printer not working in Wakra');
            return;
        }

        const detectedCategory = categories.detectCategory(taskText);
        const detectedPriority = categories.detectPriority(taskText);
        const detectedLocation = categories.detectLocation(taskText);

        const confirmationMessage = `
🎯 *New Task*
        
*Title:* ${taskText}
*Category:* ${detectedCategory.toUpperCase()}
*Priority:* ${detectedPriority.toUpperCase()}
*Location:* ${detectedLocation.toUpperCase()}

Reply with:
✅ *YES* - to confirm
✏️ *EDIT* - to modify
❌ *CANCEL* - to discard
        `.trim();

        pendingConfirmations.set(user.id, {
            type: 'task',
            data: {
                title: taskText,
                category: detectedCategory,
                priority: detectedPriority,
                location: detectedLocation
            },
            timestamp: Date.now()
        });

        await bot.sendReply(message, confirmationMessage);
    }

    async handleMyTasks(user, message) {
        const tasks = await taskManager.getUserTasks(user.id);

        if (tasks.length === 0) {
            await bot.sendReply(message, '📭 You have no tasks.');
            return;
        }

        let response = `📋 *Your Tasks (${tasks.length})*\n\n`;

        tasks.slice(0, 10).forEach(task => {
            const emoji = task.priority === 'emergency' ? '🚨' :
                task.priority === 'high' ? '⚠️' : '📌';
            response += `${emoji} *${task.id}* - ${task.title}\n`;
            response += `   Status: ${task.status} | Category: ${task.category}\n`;
            response += `   Created: ${new Date(task.created_at).toLocaleDateString()}\n\n`;
        });

        if (tasks.length > 10) {
            response += `... and ${tasks.length - 10} more tasks.\n`;
        }

        response += '\nUse: *ALL TASKS* (admin only) to see all tasks';

        await bot.sendReply(message, response);
    }

    async handleAllTasks(user, message) {
        const isAdmin = await userManager.isAdmin(user.id);

        if (!isAdmin) {
            await bot.sendReply(message, '❌ Admin access required for ALL TASKS command.');
            return;
        }

        const tasks = await taskManager.getAllTasks();

        if (tasks.length === 0) {
            await bot.sendReply(message, '📭 No tasks in the system.');
            return;
        }

        // Group by status
        const grouped = {
            emergency: tasks.filter(t => t.priority === 'emergency'),
            pending: tasks.filter(t => t.status === 'pending'),
            ongoing: tasks.filter(t => t.status === 'ongoing'),
            done: tasks.filter(t => t.status === 'done')
        };

        let response = `📊 *All Tasks - Summary*\n\n`;

        response += `🚨 Emergency: ${grouped.emergency.length}\n`;
        response += `📌 Pending: ${grouped.pending.length}\n`;
        response += `🔄 Ongoing: ${grouped.ongoing.length}\n`;
        response += `✅ Done: ${grouped.done.length}\n\n`;

        if (grouped.emergency.length > 0) {
            response += `*🚨 EMERGENCY TASKS:*\n`;
            grouped.emergency.slice(0, 3).forEach(task => {
                response += `• ${task.title} (${task.user_phone})\n`;
            });
            if (grouped.emergency.length > 3) {
                response += `... and ${grouped.emergency.length - 3} more\n`;
            }
            response += '\n';
        }

        response += 'Use filters:\n';
        response += '• *PENDING* - Show pending tasks\n';
        response += '• *HARDWARE* - Show hardware tasks\n';
        response += '• *TODAY* - Today\'s tasks\n';

        await bot.sendReply(message, response);
    }

    async handleStats(user, message) {
        const stats = await taskManager.getStatistics();

        const response = `
📈 *Task Statistics*
        
Total Tasks: ${stats.total || 0}
Pending: ${stats.pending || 0}
Ongoing: ${stats.ongoing || 0}
Completed: ${stats.done || 0}
Emergency: ${stats.emergency || 0}

*Today's Tasks:*
Use *TODAY* to see today's tasks
        `.trim();

        await bot.sendReply(message, response);
    }

    async handleHelp(user, message) {
        const isAdmin = await userManager.isAdmin(user.id);

        let response = `
🕷️ *SpideyFlow Help*
        
*Basic Commands:*
• Just type your task (e.g., "Printer not working in Wakra urgent")
• ADD [task] - Explicitly add a task
• MY TASKS - View your tasks
• STATS - View statistics

*Examples:*
• "Wakra printer not working urgent"
• "ADD Software installation needed"
• "My tasks"
        `.trim();

        if (isAdmin) {
            response += '\n\n*Admin Commands:*\n';
            response += '• ALL TASKS - View all tasks\n';
            response += '• PENDING - Show pending tasks\n';
            response += '• HARDWARE - Filter by category\n';
            response += '• TODAY - Today\'s tasks\n';
        }

        await bot.sendReply(message, response);
    }

    async sendDailyReport() {
        const stats = await taskManager.getStatistics();
        const today = new Date().toISOString().split('T')[0];
        const todayTasks = await taskManager.getTasksByDate(today);

        const adminNumbers = process.env.ADMIN_NUMBERS.split(',');

        for (const adminNumber of adminNumbers) {
            const report = `
📊 *Daily Report - ${today}*
            
*Summary:*
New Today: ${todayTasks.length}
Total Pending: ${stats.pending || 0}
Emergency: ${stats.emergency || 0}

*Recent Tasks:*
${todayTasks.slice(0, 3).map(t => `• ${t.title}`).join('\n')}
${todayTasks.length > 3 ? `... and ${todayTasks.length - 3} more` : ''}

Have a productive day! 🕷️
            `.trim();

            await bot.sendMessage(adminNumber.trim(), report);
        }
    }
}

module.exports = new CommandHandler();