// Global State
const state = {
    user: null,         // { username }
    trips: [],          // Array of trips
    activeTrip: null,   // Active trip object
    transactions: []    // Active trip transactions
};

// API Fetch Helper with Authorization and Token Refresh Handling
async function apiFetch(url, options = {}) {
    if (!options.headers) {
        options.headers = {};
    }
    
    // Inject token if available
    const token = localStorage.getItem('splitwise_access_token');
    if (token) {
        options.headers['Authorization'] = `Bearer ${token}`;
    }
    
    // Request with credentials (cookies) to support HttpOnly refresh token
    options.credentials = 'include';
    
    try {
        const response = await fetch(url, options);
        
        // Intercept Authorization header for refreshed tokens
        const authHeader = response.headers.get('Authorization') || response.headers.get('authorization');
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const newToken = authHeader.substring(7);
            localStorage.setItem('splitwise_access_token', newToken);
        }
        
        if (response.status === 401) {
            // If it's not the initial self-check, redirect to login
            if (url !== '/api/auth/me' && url !== '/api/auth/login' && url !== '/api/auth/register') {
                localStorage.removeItem('splitwise_access_token');
                state.user = null;
                showView('view-auth');
                toggleNavbarUserMenu(false);
                showAlert('Session expired. Please log in again.', 'danger');
            }
        }
        
        return response;
    } catch (error) {
        console.error('API Fetch Error:', error);
        showAlert('Network error. Please check your connection.', 'danger');
        throw error;
    }
}

// Format Currency Utility
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

// Format Date Utility
function formatDate(dateString) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
}

// Show Alerts / Notifications
function showAlert(message, type = 'success') {
    const container = document.getElementById('alerts-container');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    
    let iconName = 'check-circle';
    if (type === 'danger') iconName = 'alert-circle';
    if (type === 'warning') iconName = 'help-circle';
    
    alert.innerHTML = `
        <i data-lucide="${iconName}" style="width: 18px; height: 18px;"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(alert);
    lucide.createIcons();
    
    // Auto-dismiss alert after 4 seconds
    setTimeout(() => {
        alert.style.opacity = '0';
        alert.style.transform = 'translateY(-10px)';
        alert.style.transition = 'all 0.3s ease';
        setTimeout(() => alert.remove(), 300);
    }, 4000);
}

// Modal Controllers
function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
        modal.classList.remove('active');
        // Clear forms inside modal on close
        const form = modal.querySelector('form');
        if (form) form.reset();
    }
}

// Navigation / View Router
function showView(viewId) {
    const views = ['view-auth', 'view-dashboard', 'view-trip-details'];
    views.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            if (id === viewId) {
                el.classList.remove('hidden');
            } else {
                el.classList.add('hidden');
            }
        }
    });
    
    // Refresh Icons on view change
    lucide.createIcons();
}

function toggleNavbarUserMenu(isLoggedIn) {
    const userMenu = document.getElementById('user-navbar-menu');
    if (userMenu) {
        if (isLoggedIn && state.user) {
            userMenu.classList.remove('hidden');
            document.getElementById('user-display-name').textContent = state.user.username;
        } else {
            userMenu.classList.add('hidden');
        }
    }
    lucide.createIcons();
}

/* Authentication Handlers */
async function checkAuthSession() {
    try {
        const response = await apiFetch('/api/auth/me');
        if (response.ok) {
            const data = await response.json();
            state.user = data.userData;
            if (data.accessToken) {
                localStorage.setItem('splitwise_access_token', data.accessToken);
            }
            toggleNavbarUserMenu(true);
            loadDashboard();
        } else {
            // Not authenticated, show auth view
            showView('view-auth');
            toggleNavbarUserMenu(false);
        }
    } catch (e) {
        showView('view-auth');
        toggleNavbarUserMenu(false);
    }
}

// Login Submit
document.getElementById('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const usernameInput = document.getElementById('login-username');
    const passwordInput = document.getElementById('login-password');
    
    try {
        const response = await apiFetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: usernameInput.value.trim(),
                password: passwordInput.value
            })
        });
        
        const data = await response.json();
        if (response.ok) {
            state.user = data.userData;
            localStorage.setItem('splitwise_access_token', data.accessToken);
            showAlert('Logged in successfully!');
            toggleNavbarUserMenu(true);
            loadDashboard();
            e.target.reset();
        } else {
            showAlert(data.message || 'Login failed. Please check credentials.', 'danger');
        }
    } catch (err) {
        showAlert('An error occurred during login.', 'danger');
    }
});

// Register Submit
document.getElementById('form-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    const usernameInput = document.getElementById('register-username');
    const passwordInput = document.getElementById('register-password');
    
    try {
        const response = await apiFetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: usernameInput.value.trim(),
                password: passwordInput.value
            })
        });
        
        const data = await response.json();
        if (response.ok) {
            state.user = data.userData;
            localStorage.setItem('splitwise_access_token', data.accessToken);
            showAlert('Account created successfully!');
            toggleNavbarUserMenu(true);
            loadDashboard();
            e.target.reset();
        } else {
            showAlert(data.message || 'Registration failed.', 'danger');
        }
    } catch (err) {
        showAlert('An error occurred during registration.', 'danger');
    }
});

// Logout Button
document.getElementById('btn-logout').addEventListener('click', async () => {
    try {
        await apiFetch('/api/auth/logout', { method: 'POST' });
        localStorage.removeItem('splitwise_access_token');
        state.user = null;
        state.trips = [];
        state.activeTrip = null;
        state.transactions = [];
        toggleNavbarUserMenu(false);
        showView('view-auth');
        showAlert('Logged out successfully.');
    } catch (err) {
        showAlert('Error logging out.', 'danger');
    }
});

// Toggle Auth Views
document.getElementById('link-to-register').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('auth-login-card').classList.add('hidden');
    document.getElementById('auth-register-card').classList.remove('hidden');
});

document.getElementById('link-to-login').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('auth-register-card').classList.add('hidden');
    document.getElementById('auth-login-card').classList.remove('hidden');
});

document.getElementById('nav-logo').addEventListener('click', (e) => {
    e.preventDefault();
    if (state.user) {
        loadDashboard();
    } else {
        showView('view-auth');
    }
});


/* Dashboard Controller */
async function loadDashboard() {
    showView('view-dashboard');
    const emptyState = document.getElementById('dashboard-empty-state');
    const gridContainer = document.getElementById('trips-grid-container');
    
    // Set customized greeting
    document.getElementById('dashboard-welcome').textContent = `Hello, ${state.user.username}!`;
    
    try {
        const response = await apiFetch('/api/trips');
        if (response.ok) {
            const data = await response.json();
            state.trips = data.trips || [];
            
            if (state.trips.length === 0) {
                emptyState.classList.remove('hidden');
                gridContainer.classList.add('hidden');
            } else {
                emptyState.classList.add('hidden');
                gridContainer.classList.remove('hidden');
                renderTripsGrid(state.trips);
            }
        }
    } catch (err) {
        showAlert('Error loading trips.', 'danger');
    }
}

// Render Grid of Trips
function renderTripsGrid(trips) {
    const gridContainer = document.getElementById('trips-grid-container');
    gridContainer.innerHTML = '';
    
    trips.forEach(trip => {
        const card = document.createElement('div');
        card.className = 'card card-hover trip-card';
        card.addEventListener('click', () => openTripDetails(trip._id));
        
        const count = trip.users.length;
        const desc = trip.description || 'No description provided.';
        const owner = trip.ownerId ? trip.ownerId.username : 'Unknown';
        
        card.innerHTML = `
            <div class="trip-name">${escapeHTML(trip.name)}</div>
            <div class="trip-description">${escapeHTML(desc)}</div>
            <div class="trip-meta">
                <div class="trip-members-count">
                    <i data-lucide="users" style="width: 14px; height: 14px;"></i>
                    <span>${count} member${count !== 1 ? 's' : ''}</span>
                </div>
                <div>Created by <strong>${escapeHTML(owner)}</strong></div>
            </div>
        `;
        
        gridContainer.appendChild(card);
    });
    
    lucide.createIcons();
}

// Open modals from dashboard
document.getElementById('btn-open-create-trip-modal').addEventListener('click', () => openModal('modal-create-trip'));
document.getElementById('btn-create-first-trip').addEventListener('click', () => openModal('modal-create-trip'));

// Submit Create Trip Form
document.getElementById('form-create-trip').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameInput = document.getElementById('create-trip-name');
    const descInput = document.getElementById('create-trip-desc');
    
    try {
        const response = await apiFetch('/api/trips', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: nameInput.value.trim(),
                description: descInput.value.trim()
            })
        });
        
        const data = await response.json();
        if (response.ok) {
            closeModal('modal-create-trip');
            showAlert('Trip created successfully!');
            // Automatically navigate to the new trip workspace
            openTripDetails(data.trip._id);
        } else {
            showAlert(data.message || 'Error creating trip.', 'danger');
        }
    } catch (err) {
        showAlert('Error creating trip.', 'danger');
    }
});


/* Trip Detail View Controller */
async function openTripDetails(tripId) {
    showView('view-trip-details');
    
    try {
        // Fetch Trip Details
        const tripResponse = await apiFetch(`/api/trips/${tripId}`);
        if (!tripResponse.ok) {
            showAlert('Could not load trip details.', 'danger');
            loadDashboard();
            return;
        }
        
        const tripData = await tripResponse.json();
        state.activeTrip = tripData.trip;
        
        // Fetch Transactions
        await fetchTransactions(tripId);
        
        // Render Workspace
        renderTripWorkspace();
    } catch (err) {
        showAlert('Error loading trip workspace.', 'danger');
        loadDashboard();
    }
}

async function fetchTransactions(tripId) {
    try {
        const transResponse = await apiFetch(`/api/transacts/${tripId}`);
        if (transResponse.ok) {
            const data = await transResponse.json();
            state.transactions = data.transactions || [];
        }
    } catch (err) {
        showAlert('Failed to fetch expenses.', 'danger');
    }
}

function renderTripWorkspace() {
    const trip = state.activeTrip;
    const transactions = state.transactions;
    const isOwner = trip.ownerId && trip.ownerId.username === state.user.username;
    
    // Header
    document.getElementById('trip-details-name').textContent = trip.name;
    document.getElementById('trip-details-description').textContent = trip.description || 'No description provided.';
    
    // Owner actions (Delete Trip)
    const ownerActions = document.getElementById('trip-owner-actions');
    if (isOwner) {
        ownerActions.innerHTML = `
            <button class="btn btn-danger btn-sm" onclick="deleteTrip('${trip._id}')">
                <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i> Delete Trip
            </button>
        `;
    } else {
        ownerActions.innerHTML = '';
    }
    
    // Members Badge
    document.getElementById('trip-members-badge').innerHTML = `
        <i data-lucide="users" style="width: 16px;"></i> ${trip.users.length} member${trip.users.length !== 1 ? 's' : ''}
    `;
    
    // Add Member Option (Visible only to owner)
    const addMemberSec = document.getElementById('add-member-section');
    if (isOwner) {
        addMemberSec.classList.remove('hidden');
    } else {
        addMemberSec.classList.add('hidden');
    }
    
    // Render Members List
    const membersList = document.getElementById('trip-members-list');
    membersList.innerHTML = '';
    
    trip.users.forEach(member => {
        const isMemberOwner = trip.ownerId && trip.ownerId._id === member._id;
        const item = document.createElement('div');
        item.className = 'member-item';
        
        let deleteBtn = '';
        // If current user is owner, they can remove other members (but not themselves)
        if (isOwner && !isMemberOwner) {
            deleteBtn = `
                <button class="btn btn-danger btn-sm btn-icon-only" onclick="removeMember('${member._id}')" title="Remove member">
                    <i data-lucide="user-x" style="width: 14px; height: 14px;"></i>
                </button>
            `;
        }
        
        item.innerHTML = `
            <div class="member-name">
                <i data-lucide="user" style="width: 16px; height: 16px; color: var(--text-muted);"></i>
                <span>${escapeHTML(member.username)}</span>
                ${isMemberOwner ? '<span class="owner-badge">Owner</span>' : ''}
            </div>
            ${deleteBtn}
        `;
        
        membersList.appendChild(item);
    });
    
    // Calculate & Render Spending Summaries
    const totals = calculateUserSpendings(trip.users, transactions);
    document.getElementById('trip-total-spent').textContent = formatCurrency(totals.totalSpent);
    
    const spendingList = document.getElementById('trip-user-spending-list');
    spendingList.innerHTML = '';
    
    trip.users.forEach(member => {
        const userSpent = totals.userSpent[member.username] || 0;
        
        const item = document.createElement('div');
        item.className = 'spending-stat';
        item.innerHTML = `
            <span class="spending-user">${escapeHTML(member.username)}</span>
            <span class="spending-amount">${formatCurrency(userSpent)}</span>
        `;
        spendingList.appendChild(item);
    });
    
    // Render Ledger Ledger
    const ledgerEmpty = document.getElementById('ledger-empty-state');
    const ledgerList = document.getElementById('trip-transactions-list');
    
    if (transactions.length === 0) {
        ledgerEmpty.classList.remove('hidden');
        ledgerList.classList.add('hidden');
    } else {
        ledgerEmpty.classList.add('hidden');
        ledgerList.classList.remove('hidden');
        
        ledgerList.innerHTML = '';
        transactions.forEach(t => {
            const payer = t.userId ? t.userId.username : 'Unknown';
            const item = document.createElement('div');
            item.className = 'transaction-item';
            
            let deleteBtn = '';
            // Users can delete only their own logged transactions
            if (t.userId && t.userId.username === state.user.username) {
                deleteBtn = `
                    <button class="btn btn-danger btn-sm btn-icon-only" onclick="deleteTransaction('${t._id}')" title="Delete expense">
                        <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                    </button>
                `;
            }
            
            item.innerHTML = `
                <div>
                    <div class="trans-desc">${escapeHTML(t.description || 'Expense')}</div>
                    <div class="trans-meta">
                        Paid by <strong>${escapeHTML(payer)}</strong> on ${formatDate(t.date)}
                    </div>
                </div>
                <div class="trans-amount-area">
                    <span class="trans-amount">${formatCurrency(t.amount)}</span>
                    ${deleteBtn}
                </div>
            `;
            ledgerList.appendChild(item);
        });
    }
    
    lucide.createIcons();
}

// Calculate total and per-user spendings
function calculateUserSpendings(members, transactions) {
    const userSpent = {};
    members.forEach(m => {
        userSpent[m.username] = 0;
    });
    
    let totalSpent = 0;
    transactions.forEach(t => {
        const username = t.userId ? t.userId.username : null;
        if (username && userSpent[username] !== undefined) {
            userSpent[username] += t.amount;
        }
        totalSpent += t.amount;
    });
    
    return {
        totalSpent,
        userSpent
    };
}

// Back to Dashboard
document.getElementById('btn-back-to-dashboard').addEventListener('click', loadDashboard);

// Add Member Submission
document.getElementById('form-add-member').addEventListener('submit', async (e) => {
    e.preventDefault();
    const usernameInput = document.getElementById('add-member-username');
    const trip = state.activeTrip;
    
    try {
        const response = await apiFetch(`/api/trips/${trip._id}/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: usernameInput.value.trim() })
        });
        
        const data = await response.json();
        if (response.ok) {
            showAlert('Member added successfully!');
            state.activeTrip = data.trip;
            renderTripWorkspace();
            usernameInput.value = '';
        } else {
            showAlert(data.message || 'Could not add member.', 'danger');
        }
    } catch (err) {
        showAlert('Error adding member.', 'danger');
    }
});

// Remove Member Handler
async function removeMember(userId) {
    const trip = state.activeTrip;
    if (!confirm('Are you sure you want to remove this member from the trip team?')) {
        return;
    }
    
    try {
        const response = await apiFetch(`/api/trips/${trip._id}/users/${userId}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        if (response.ok) {
            showAlert('Member removed successfully!');
            state.activeTrip = data.trip;
            // Refetch transactions in case we need to recompute totals without their entries, 
            // though they might still have logged transactions.
            await fetchTransactions(trip._id);
            renderTripWorkspace();
        } else {
            showAlert(data.message || 'Error removing member.', 'danger');
        }
    } catch (err) {
        showAlert('Error removing member.', 'danger');
    }
}

// Delete Trip Handler
async function deleteTrip(tripId) {
    if (!confirm('WARNING: Are you sure you want to delete this trip? This will delete all its expenses and members data permanently! This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await apiFetch(`/api/trips/${tripId}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        if (response.ok) {
            showAlert('Trip deleted successfully.');
            state.activeTrip = null;
            state.transactions = [];
            loadDashboard();
        } else {
            showAlert(data.message || 'Could not delete trip.', 'danger');
        }
    } catch (err) {
        showAlert('Error deleting trip.', 'danger');
    }
}

// Add Expense Modals open
document.getElementById('btn-open-add-expense-modal').addEventListener('click', () => {
    // Default the date input to today
    const dateInput = document.getElementById('expense-date');
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;
    
    openModal('modal-add-expense');
});

// Add Expense Submission
document.getElementById('form-add-expense').addEventListener('submit', async (e) => {
    e.preventDefault();
    const amountInput = document.getElementById('expense-amount');
    const descInput = document.getElementById('expense-desc');
    const dateInput = document.getElementById('expense-date');
    const trip = state.activeTrip;
    
    const amount = parseFloat(amountInput.value);
    if (isNaN(amount) || amount <= 0) {
        showAlert('Please enter a valid amount greater than 0.', 'danger');
        return;
    }
    
    try {
        const response = await apiFetch('/api/transacts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                amount: amount,
                description: descInput.value.trim(),
                date: dateInput.value,
                tripId: trip._id
            })
        });
        
        const data = await response.json();
        if (response.ok) {
            closeModal('modal-add-expense');
            showAlert('Expense logged successfully!');
            // Refetch transactions and re-render
            await fetchTransactions(trip._id);
            renderTripWorkspace();
        } else {
            showAlert(data.message || 'Error logging expense.', 'danger');
        }
    } catch (err) {
        showAlert('Error logging expense.', 'danger');
    }
});

// Delete Transaction Handler
async function deleteTransaction(transactionId) {
    if (!confirm('Are you sure you want to delete this expense?')) {
        return;
    }
    
    try {
        const response = await apiFetch(`/api/transacts/${transactionId}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        if (response.ok) {
            showAlert('Expense deleted successfully.');
            await fetchTransactions(state.activeTrip._id);
            renderTripWorkspace();
        } else {
            showAlert(data.message || 'Could not delete expense.', 'danger');
        }
    } catch (err) {
        showAlert('Error deleting expense.', 'danger');
    }
}


/* Debt Simplifier - Minimizing Transactions (Splitwise Greedy Algorithm) */
document.getElementById('btn-calculate-splitting').addEventListener('click', () => {
    const trip = state.activeTrip;
    const transactions = state.transactions;
    
    if (!trip || trip.users.length <= 1) {
        showAlert('You need at least 2 members in the trip to calculate splits.', 'warning');
        return;
    }
    
    const settlements = calculateSettlements(trip.users, transactions);
    const container = document.getElementById('settlement-results-container');
    container.innerHTML = '';
    
    if (settlements.length === 0) {
        container.innerHTML = `
            <div class="settled-state">
                <i data-lucide="check-circle-2" style="width: 24px; height: 24px;"></i>
                <span>Everyone is settled up! No transactions needed.</span>
            </div>
        `;
    } else {
        const list = document.createElement('div');
        list.className = 'settlement-list';
        
        settlements.forEach(s => {
            const item = document.createElement('div');
            item.className = 'settlement-item';
            item.innerHTML = `
                <div>
                    <span class="settlement-party settlement-party-debtor">${escapeHTML(s.from)}</span>
                    <span class="settlement-arrow">&rarr;</span>
                    <span class="settlement-party settlement-party-creditor">${escapeHTML(s.to)}</span>
                </div>
                <div class="settlement-amount">${formatCurrency(s.amount)}</div>
            `;
            list.appendChild(item);
        });
        
        container.appendChild(list);
    }
    
    openModal('modal-settlements');
    lucide.createIcons();
});

// Debt simplification algorithm (Minimizing settlements)
function calculateSettlements(members, transactions) {
    const balances = {};
    members.forEach(m => {
        balances[m.username] = 0;
    });
    
    // Sum how much each member spent
    let totalSpent = 0;
    transactions.forEach(t => {
        const username = t.userId ? t.userId.username : null;
        if (username && balances[username] !== undefined) {
            balances[username] += t.amount;
        }
        totalSpent += t.amount;
    });
    
    const k = members.length;
    if (k <= 1) return [];
    
    // Average spent per user
    const share = totalSpent / k;
    
    // Net balance = Spent - Share
    const netBalances = [];
    for (const username in balances) {
        const net = balances[username] - share;
        // Check if value is significant (more than a penny) to prevent float rounding bugs
        if (Math.abs(net) > 0.009) {
            netBalances.push({ username, balance: net });
        }
    }
    
    // Separate into debtors (owes money, balance < 0) and creditors (is owed money, balance > 0)
    const debtors = netBalances
        .filter(x => x.balance < 0)
        .map(x => ({ username: x.username, balance: Math.abs(x.balance) }));
    const creditors = netBalances
        .filter(x => x.balance > 0);
        
    const payments = [];
    
    // Greedy Matcher
    // Sort both groups by magnitude descending to settle largest sums first, minimizing splits
    debtors.sort((a, b) => b.balance - a.balance);
    creditors.sort((a, b) => b.balance - a.balance);
    
    let dIdx = 0;
    let cIdx = 0;
    
    while (dIdx < debtors.length && cIdx < creditors.length) {
        const debtor = debtors[dIdx];
        const creditor = creditors[cIdx];
        
        // Settle minimum of what debtor owes vs what creditor is owed
        const amountToSettle = Math.min(debtor.balance, creditor.balance);
        
        if (amountToSettle > 0.009) {
            payments.push({
                from: debtor.username,
                to: creditor.username,
                amount: Number(amountToSettle.toFixed(2)) // Round to 2 decimal places
            });
        }
        
        debtor.balance -= amountToSettle;
        creditor.balance -= amountToSettle;
        
        // Move pointers if settled
        if (debtor.balance < 0.009) {
            dIdx++;
        }
        if (creditor.balance < 0.009) {
            cIdx++;
        }
    }
    
    return payments;
}


/* Helper Utilities */
function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}


// Start Auth Session check on load
window.addEventListener('DOMContentLoaded', () => {
    checkAuthSession();
});
