const categories = {
    hardware: ['printer', 'computer', 'laptop', 'monitor', 'keyboard', 'mouse', 'server'],
    software: ['software', 'application', 'program', 'windows', 'office', 'email'],
    network: ['internet', 'wifi', 'network', 'connection', 'router'],
    account: ['password', 'login', 'account', 'access'],
    other: ['general', 'unknown']
};

const priorities = {
    emergency: ['urgent', 'emergency', 'asap', 'immediately', 'critical'],
    high: ['important', 'high', 'priority'],
    normal: [] // Default
};

function detectCategory(text) {
    const lowerText = text.toLowerCase();

    for (const [category, keywords] of Object.entries(categories)) {
        for (const keyword of keywords) {
            if (lowerText.includes(keyword)) {
                return category;
            }
        }
    }

    return 'other';
}

function detectPriority(text) {
    const lowerText = text.toLowerCase();

    for (const [priority, keywords] of Object.entries(priorities)) {
        for (const keyword of keywords) {
            if (lowerText.includes(keyword)) {
                return priority;
            }
        }
    }

    return 'normal';
}

function detectLocation(text) {
    // Simple location detection - can be enhanced
    const locations = ['wakra', 'doha', 'al khor', 'lusail', 'west bay'];

    const lowerText = text.toLowerCase();
    for (const location of locations) {
        if (lowerText.includes(location)) {
            return location;
        }
    }

    return 'unknown';
}

module.exports = {
    categories,
    priorities,
    detectCategory,
    detectPriority,
    detectLocation
};