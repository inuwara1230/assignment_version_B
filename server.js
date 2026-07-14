require('dotenv').config();

const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'your_super_secret_university_assignment_key';

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// DATABASE CONNECTION CONFIGURATION
// Replace these with your actual MySQL credentials
const dbConfig = {
    host: process.env.HOST ,
    user: process.env.USER ,
    password: process.env.PASSWORD ,
    database: process.env.DATABASE 
};

let db;

// Establish database connection
async function connectDB() {
    try {
        db = await mysql.createPool(dbConfig);
        console.log('Connected to MySQL database successfully.');
    } catch (err) {
        console.error('Database connection failed:', err.message);
        process.exit(1);
    }
}
connectDB();

// AUTHENTICATION MIDDLEWARE
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ message: 'Access Denied. No token provided.' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ message: 'Invalid or expired token.' });
        req.user = user;
        next();
    });
};

// --- AUTHENTICATION ROUTES ---

// Login Endpoint
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;

    console.log('\n=== [DEBUG] NEW LOGIN ATTEMPT ===');
    console.log(`👉 Username entered: "${username}"`);
    console.log(`👉 Password entered: "${password}"`);

    if (!username || !password) {
        console.log('❌ Error: Username or password was empty.');
        return res.status(400).json({ message: 'Please provide username and password.' });
    }

    try {
        console.log('🔍 Step 1: Querying database for user...');
        const [rows] = await db.execute('SELECT * FROM users WHERE username = ?', [username]);
        console.log(`📊 Step 2: Database returned ${rows.length} rows.`)
        if (rows.length === 0) {
            console.log('❌ Error: User not found.');
            return res.status(401).json({ message: 'Invalid username or password.' });
        }

        const user = rows[0];
        console.log(`ℹ️ User found in database! Hashed password in DB: ${user.password}`);
        console.log('🔒 Step 3: Comparing entered password with database hash...');
        const validPassword = await bcrypt.compare(password, user.password);
        console.log(`⚖️ Password matches: ${validPassword}`);
        if (!validPassword) {
            console.log('❌ Login Failed: Password does not match.');
            return res.status(401).json({ message: 'Invalid username or password.' });
        }
        console.log('✅ Login SUCCESS! Token generated.');
        const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '2h' });
        res.json({ token, username: user.username });
    } catch (error) {
        console.error('💥 SYSTEM ERROR DURING LOGIN:', error);
        res.status(500).json({ error: error.message });
    }
});

// --- INVENTORY CRUD ROUTES (Protected) ---

// Get all inventory items
app.get('/api/inventory', authenticateToken, async (req, res) => {
    try {
        const [items] = await db.execute('SELECT * FROM inventory ORDER BY id DESC');
        res.json(items);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add a new inventory item
app.post('/api/inventory', authenticateToken, async (req, res) => {
    const { item_name, sku, quantity, price, category } = req.body;

    if (!item_name || !sku || quantity === undefined || price === undefined) {
        return res.status(400).json({ message: 'Missing required fields.' });
    }

    try {
        await db.execute(
            'INSERT INTO inventory (item_name, sku, quantity, price, category) VALUES (?, ?, ?, ?, ?)',
            [item_name, sku, quantity, price, category || null]
        );
        res.status(201).json({ message: 'Item added successfully.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'An item with this SKU already exists.' });
        }
        res.status(500).json({ error: error.message });
    }
});

// Update an existing inventory item
app.put('/api/inventory/:id', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const { item_name, sku, quantity, price, category } = req.body;

    try {
        const [result] = await db.execute(
            'UPDATE inventory SET item_name = ?, sku = ?, quantity = ?, price = ?, category = ? WHERE id = ?',
            [item_name, sku, quantity, price, category || null, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Item not found.' });
        }
        res.json({ message: 'Item updated successfully.' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete an inventory item
app.delete('/api/inventory/:id', authenticateToken, async (req, res) => {
    const { id } = req.params;

    try {
        const [result] = await db.execute('DELETE FROM inventory WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Item not found.' });
        }
        res.json({ message: 'Item deleted successfully.' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Fallback to send index.html for frontend routing
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});