const db = require('../database/db');
const allowedNumbers = process.env.ALLOWED_NUMBERS.split(',').map(num => num.trim());

class UserManager {
    async getUser(phoneNumber) {
        return new Promise((resolve, reject) => {
            // Format phone number (remove + and @c.us if present)
            const cleanNumber = phoneNumber.replace('@c.us', '').replace('+', '');

            db.get(
                'SELECT * FROM users WHERE phone_number = ?',
                [cleanNumber],
                (err, user) => {
                    if (err) reject(err);

                    if (user) {
                        resolve(user);
                    } else {
                        // Check if number is allowed
                        const isAllowed = allowedNumbers.includes(cleanNumber);
                        if (isAllowed) {
                            // Auto-create user
                            this.createUser(cleanNumber).then(resolve);
                        } else {
                            resolve(null); // User not allowed
                        }
                    }
                }
            );
        });
    }

    async createUser(phoneNumber) {
        return new Promise((resolve, reject) => {
            // Check if user is admin
            const adminNumbers = process.env.ADMIN_NUMBERS.split(',').map(num => num.trim());
            const role = adminNumbers.includes(phoneNumber) ? 'admin' : 'member';

            db.run(
                'INSERT INTO users (phone_number, role) VALUES (?, ?)',
                [phoneNumber, role],
                function (err) {
                    if (err) reject(err);

                    const newUser = {
                        id: this.lastID,
                        phone_number: phoneNumber,
                        role: role
                    };
                    resolve(newUser);
                }
            );
        });
    }

    async updateLastActive(userId) {
        db.run(
            'UPDATE users SET last_active = CURRENT_TIMESTAMP WHERE id = ?',
            [userId]
        );
    }

    async isAdmin(userId) {
        return new Promise((resolve, reject) => {
            db.get(
                'SELECT role FROM users WHERE id = ?',
                [userId],
                (err, user) => {
                    if (err) reject(err);
                    resolve(user?.role === 'admin');
                }
            );
        });
    }

    async getAllUsers() {
        return new Promise((resolve, reject) => {
            db.all('SELECT * FROM users ORDER BY created_at DESC', [], (err, users) => {
                if (err) reject(err);
                resolve(users || []);
            });
        });
    }
}

module.exports = new UserManager();