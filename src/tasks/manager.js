const db = require('../database/db');

class TaskManager {
    async createTask(userId, taskData) {
        return new Promise((resolve, reject) => {
            const {
                title,
                description = '',
                category = 'general',
                priority = 'normal',
                location = '',
                due_date = null
            } = taskData;

            db.run(
                `INSERT INTO tasks 
                 (user_id, title, description, category, priority, location, due_date) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [userId, title, description, category, priority, location, due_date],
                function (err) {
                    if (err) reject(err);

                    const taskId = this.lastID;
                    this.addToHistory(taskId, userId, 'created', `Task created: ${title}`);

                    resolve({
                        id: taskId,
                        user_id: userId,
                        title,
                        description,
                        category,
                        priority,
                        location,
                        status: 'pending',
                        created_at: new Date().toISOString()
                    });
                }
            );
        });
    }

    async getTask(taskId) {
        return new Promise((resolve, reject) => {
            db.get(
                `SELECT t.*, u.phone_number as user_phone 
                 FROM tasks t 
                 LEFT JOIN users u ON t.user_id = u.id 
                 WHERE t.id = ?`,
                [taskId],
                (err, task) => {
                    if (err) reject(err);
                    resolve(task);
                }
            );
        });
    }

    async getUserTasks(userId) {
        return new Promise((resolve, reject) => {
            db.all(
                `SELECT * FROM tasks 
                 WHERE user_id = ? 
                 ORDER BY 
                     CASE priority 
                         WHEN 'emergency' THEN 1
                         WHEN 'high' THEN 2
                         WHEN 'medium' THEN 3
                         ELSE 4
                     END,
                     created_at DESC`,
                [userId],
                (err, tasks) => {
                    if (err) reject(err);
                    resolve(tasks || []);
                }
            );
        });
    }

    async getAllTasks(filters = {}) {
        return new Promise((resolve, reject) => {
            let query = `SELECT t.*, u.phone_number as user_phone 
                        FROM tasks t 
                        LEFT JOIN users u ON t.user_id = u.id`;

            const conditions = [];
            const params = [];

            if (filters.status) {
                conditions.push('t.status = ?');
                params.push(filters.status);
            }

            if (filters.category) {
                conditions.push('t.category = ?');
                params.push(filters.category);
            }

            if (filters.priority) {
                conditions.push('t.priority = ?');
                params.push(filters.priority);
            }

            if (conditions.length > 0) {
                query += ' WHERE ' + conditions.join(' AND ');
            }

            query += ' ORDER BY t.created_at DESC';

            db.all(query, params, (err, tasks) => {
                if (err) reject(err);
                resolve(tasks || []);
            });
        });
    }

    async updateTask(taskId, updates, userId) {
        return new Promise((resolve, reject) => {
            const allowedFields = ['title', 'description', 'category', 'status', 'priority', 'location'];
            const setClauses = [];
            const params = [];

            for (const [field, value] of Object.entries(updates)) {
                if (allowedFields.includes(field)) {
                    setClauses.push(`${field} = ?`);
                    params.push(value);
                }
            }

            if (setClauses.length === 0) {
                resolve(false);
                return;
            }

            params.push(taskId);

            const query = `UPDATE tasks 
                          SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP 
                          WHERE id = ?`;

            db.run(query, params, function (err) {
                if (err) reject(err);

                if (this.changes > 0) {
                    const changesText = Object.keys(updates).map(k => `${k}:${updates[k]}`).join(', ');
                    this.addToHistory(taskId, userId, 'updated', `Updated: ${changesText}`);
                    resolve(true);
                } else {
                    resolve(false);
                }
            });
        });
    }

    async addToHistory(taskId, userId, action, details) {
        db.run(
            'INSERT INTO task_history (task_id, action, performed_by, details) VALUES (?, ?, ?, ?)',
            [taskId, action, userId, details]
        );
    }

    async getTasksByDate(date) {
        return new Promise((resolve, reject) => {
            db.all(
                `SELECT * FROM tasks 
                 WHERE DATE(created_at) = DATE(?) 
                 ORDER BY created_at DESC`,
                [date],
                (err, tasks) => {
                    if (err) reject(err);
                    resolve(tasks || []);
                }
            );
        });
    }

    async getStatistics() {
        return new Promise((resolve, reject) => {
            db.get(
                `SELECT 
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
                    SUM(CASE WHEN status = 'ongoing' THEN 1 ELSE 0 END) as ongoing,
                    SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as done,
                    SUM(CASE WHEN priority = 'emergency' THEN 1 ELSE 0 END) as emergency
                 FROM tasks`,
                [],
                (err, stats) => {
                    if (err) reject(err);
                    resolve(stats || {});
                }
            );
        });
    }
}

module.exports = new TaskManager();