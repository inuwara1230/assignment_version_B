const API_URL = ''; // Leave blank since frontend is hosted on the same port

// State variables
let token = localStorage.getItem('token');
let editingItemId = null;

// DOM Elements
const loginSection = document.getElementById('login-section');
const inventorySection = document.getElementById('inventory-section');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const userDisplay = document.getElementById('user-display');
const logoutBtn = document.getElementById('logout-btn');

const inventoryForm = document.getElementById('inventory-form');
const formTitle = document.getElementById('form-title');
const submitBtn = document.getElementById('submit-btn');
const cancelBtn = document.getElementById('cancel-btn');
const inventoryList = document.getElementById('inventory-list');

// Inputs
const itemIdInput = document.getElementById('item-id');
const itemNameInput = document.getElementById('item-name');
const itemSkuInput = document.getElementById('item-sku');
const itemQuantityInput = document.getElementById('item-quantity');
const itemPriceInput = document.getElementById('item-price');
const itemCategoryInput = document.getElementById('item-category');

// INITIALIZATION
document.addEventListener('DOMContentLoaded', () => {
    if (token) {
        showInventoryScreen();
    } else {
        showLoginScreen();
    }
});

// UI SCREEN TOGGLERS
function showLoginScreen() {
    loginSection.classList.remove('hidden');
    inventorySection.classList.add('hidden');
    localStorage.removeItem('token');
    token = null;
}

function showInventoryScreen() {
    loginSection.classList.add('hidden');
    inventorySection.classList.remove('hidden');
    const username = localStorage.getItem('username') || 'User';
    userDisplay.textContent = `Logged in as: ${username}`;
    loadInventory();
}

// AUTHENTICATION LOGIC
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.textContent = '';

    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    try {
        const response = await fetch(`${API_URL}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('username', data.username);
            token = data.token;
            showInventoryScreen();
            loginForm.reset();
        } else {
            loginError.textContent = data.message || 'Login failed';
        }
    } catch (err) {
        loginError.textContent = 'Could not connect to the server.';
    }
});

logoutBtn.addEventListener('click', () => {
    showLoginScreen();
});

// CRUD OPERATIONAL LOGIC

// Fetch and Render Inventory Items
async function loadInventory() {
    try {
        const response = await fetch(`${API_URL}/api/inventory`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401 || response.status === 403) {
            showLoginScreen();
            return;
        }

        const items = await response.json();
        renderInventoryTable(items);
    } catch (err) {
        alert('Error loading inventory data.');
    }
}

function renderInventoryTable(items) {
    inventoryList.innerHTML = '';

    if (items.length === 0) {
        inventoryList.innerHTML = `<tr><td colspan="6" class="text-center">No inventory records found.</td></tr>`;
        return;
    }

    items.forEach(item => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${escapeHTML(item.item_name)}</td>
            <td><code>${escapeHTML(item.sku)}</code></td>
            <td>${item.quantity}</td>
            <td>$${parseFloat(item.price).toFixed(2)}</td>
            <td>${escapeHTML(item.category || 'N/A')}</td>
            <td class="actions-cell">
                <button class="btn-secondary" onclick="editItem(${JSON.stringify(item).replace(/"/g, '&quot;')})">Edit</button>
                <button class="btn-danger" onclick="deleteItem(${item.id})">Delete</button>
            </td>
        `;
        inventoryList.appendChild(row);
    });
}

// Add or Update Form Submission
inventoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const payload = {
        item_name: itemNameInput.value,
        sku: itemSkuInput.value,
        quantity: parseInt(itemQuantityInput.value),
        price: parseFloat(itemPriceInput.value),
        category: itemCategoryInput.value
    };

    const method = editingItemId ? 'PUT' : 'POST';
    const endpoint = editingItemId ? `/api/inventory/${editingItemId}` : '/api/inventory';

    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: method,
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (response.ok) {
            alert(data.message);
            resetForm();
            loadInventory();
        } else {
            alert(data.message || 'Operation failed');
        }
    } catch (err) {
        alert('Error saving data.');
    }
});

// Edit Mode Activation
window.editItem = function(item) {
    editingItemId = item.id;
    formTitle.textContent = 'Edit Item';
    submitBtn.textContent = 'Update Item';
    cancelBtn.classList.remove('hidden');

    // Populate Fields
    itemNameInput.value = item.item_name;
    itemSkuInput.value = item.sku;
    itemQuantityInput.value = item.quantity;
    itemPriceInput.value = item.price;
    itemCategoryInput.value = item.category || '';
};

// Delete Logic
window.deleteItem = async function(id) {
    if (!confirm('Are you sure you want to delete this inventory item?')) return;

    try {
        const response = await fetch(`${API_URL}/api/inventory/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await response.json();

        if (response.ok) {
            loadInventory();
            if (editingItemId === id) resetForm();
        } else {
            alert(data.message || 'Failed to delete');
        }
    } catch (err) {
        alert('Error deleting item.');
    }
};

// Reset Form State
cancelBtn.addEventListener('click', resetForm);

function resetForm() {
    editingItemId = null;
    formTitle.textContent = 'Add New Item';
    submitBtn.textContent = 'Save Item';
    cancelBtn.classList.add('hidden');
    inventoryForm.reset();
}

// Security: Prevent basic Cross-Site Scripting (XSS)
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
}