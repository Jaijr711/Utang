const STORAGE_KEY = 'loan_manager_data';

// --- Data Logic ---
function getLoans() {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
}

function saveLoans(loans) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(loans));
}

function addLoan(title, amount, description) {
    console.log('addLoan called', title, amount);
    const loans = getLoans();
    const newLoan = {
        id: Date.now().toString(),
        title,
        totalAmount: parseFloat(amount),
        currentBalance: parseFloat(amount),
        description,
        history: [],
        createdAt: new Date().toISOString()
    };
    loans.unshift(newLoan);
    saveLoans(loans);
    console.log('Loan saved, count:', loans.length);
}

function addPayment(loanId, amount) {
    const loans = getLoans();
    const loanIndex = loans.findIndex(l => l.id === loanId);
    if (loanIndex > -1) {
        const payAmount = parseFloat(amount);
        loans[loanIndex].currentBalance -= payAmount;
        loans[loanIndex].history.unshift({
            id: Date.now().toString(),
            type: 'payment',
            amount: payAmount,
            date: new Date().toISOString()
        });
        saveLoans(loans);
    }
}

function borrowMore(loanId, amount) {
    const loans = getLoans();
    const loanIndex = loans.findIndex(l => l.id === loanId);
    if (loanIndex > -1) {
        const borrowAmount = parseFloat(amount);
        loans[loanIndex].totalAmount += borrowAmount;
        loans[loanIndex].currentBalance += borrowAmount;
        loans[loanIndex].history.unshift({
            id: Date.now().toString(),
            type: 'borrow',
            amount: borrowAmount,
            date: new Date().toISOString()
        });
        saveLoans(loans);
    }
}

function editLoan(id, newTitle, newAmount, newDesc) {
    const loans = getLoans();
    const loanIndex = loans.findIndex(l => l.id === id);
    if (loanIndex > -1) {
        const loan = loans[loanIndex];
        const oldAmount = loan.totalAmount;
        const diff = parseFloat(newAmount) - oldAmount;
        
        loan.title = newTitle;
        loan.totalAmount = parseFloat(newAmount);
        loan.description = newDesc;
        loan.currentBalance += diff; 
        
        saveLoans(loans);
    }
}

function deleteLoan(id) {
    let loans = getLoans();
    loans = loans.filter(l => l.id !== id);
    saveLoans(loans);
}

// --- UI Helpers ---
function showLoading(callback) {
    console.log('showLoading called');
    const overlay = document.getElementById('loading-overlay');
    if (!overlay) {
        console.error('Loading overlay not found!');
        if (callback) callback();
        return;
    }
    overlay.classList.remove('hidden');
    setTimeout(() => {
        console.log('showLoading timeout finished');
        try {
            if (callback) callback();
        } catch (e) {
            console.error('Error in showLoading callback', e);
        }
        overlay.classList.add('hidden');
    }, 500);
}

let pendingDeleteId = null;

function openConfirmModal(id) {
    pendingDeleteId = id;
    document.getElementById('confirm-modal').classList.remove('hidden');
}

function closeConfirmModal() {
    pendingDeleteId = null;
    document.getElementById('confirm-modal').classList.add('hidden');
}

// --- Navigation ---
const screens = ['home-screen', 'add-loan-screen', 'detail-screen'];
let currentLoanId = null;
let editingLoanId = null;

function navigateTo(screenId) {
    screens.forEach(id => {
        document.getElementById(id).classList.add('hidden');
    });
    document.getElementById(screenId).classList.remove('hidden');

    const backBtn = document.getElementById('back-btn');
    const title = document.getElementById('page-title');
    
    if (screenId === 'home-screen') {
        backBtn.classList.add('hidden');
        title.textContent = 'My Utang';
        renderHome();
    } else if (screenId === 'add-loan-screen') {
        backBtn.classList.remove('hidden');
        title.textContent = editingLoanId ? 'Edit Utang' : 'Add Utang';
    } else if (screenId === 'detail-screen') {
        backBtn.classList.remove('hidden');
        title.textContent = 'Utang Details';
    }
}

function startEdit(id) {
    const loans = getLoans();
    const loan = loans.find(l => l.id === id);
    if (!loan) return;

    editingLoanId = id;
    document.getElementById('loan-title').value = loan.title;
    document.getElementById('loan-amount').value = loan.totalAmount;
    document.getElementById('loan-desc').value = loan.description || '';
    
    navigateTo('add-loan-screen');
}

function confirmDelete(id) {
    openConfirmModal(id);
}

// --- UI Rendering ---
function renderHome() {
    const list = document.getElementById('loan-list');
    list.innerHTML = '';
    const loans = getLoans();

    if (loans.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:#666; margin-top:20px;">No utang yet. Tap + to add one.</p>';
        return;
    }

    loans.forEach(loan => {
        const wrapper = document.createElement('div');
        wrapper.className = 'list-item-wrapper';

        const actions = document.createElement('div');
        actions.className = 'swipe-actions';
        actions.innerHTML = `
            <div class="swipe-btn edit">Edit</div>
            <div class="swipe-btn delete">Delete</div>
        `;
        actions.querySelector('.edit').onclick = (e) => { e.stopPropagation(); startEdit(loan.id); };
        actions.querySelector('.delete').onclick = (e) => { e.stopPropagation(); confirmDelete(loan.id); };

        const card = document.createElement('div');
        card.className = 'list-item';
        let isSwiping = false;
        card.onclick = () => {
            if (!isSwiping) openDetail(loan.id);
        };
        
        const balanceClass = loan.currentBalance <= 0 ? 'paid' : '';
        card.innerHTML = `
            <div class="item-info">
                <h3>${loan.title}</h3>
                <p>Total: ₱${loan.totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
            </div>
            <div class="item-balance ${balanceClass}">
                ₱${loan.currentBalance.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
            </div>
        `;

        let startX = 0;
        let currentX = 0;
        
        card.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            card.style.transition = 'none';
        }, {passive: true});

        card.addEventListener('touchmove', (e) => {
            const touchX = e.touches[0].clientX;
            const diffX = touchX - startX;

            if (Math.abs(diffX) > 10) {
                isSwiping = true;
                currentX = diffX;
                if (currentX > 100) currentX = 100; 
                if (currentX < -100) currentX = -100;
                card.style.transform = `translateX(${currentX}px)`;
            }
        }, {passive: true});

        card.addEventListener('touchend', () => {
            card.style.transition = 'transform 0.2s ease-out';
            if (currentX > 50) {
                card.style.transform = 'translateX(100px)';
                isSwiping = true;
            } else if (currentX < -50) {
                card.style.transform = 'translateX(-100px)';
                isSwiping = true;
            } else {
                card.style.transform = 'translateX(0)';
                setTimeout(() => { isSwiping = false; }, 200);
            }
            currentX = 0;
        });

        wrapper.appendChild(actions);
        wrapper.appendChild(card);
        list.appendChild(wrapper);
    });
}

function openDetail(id) {
    currentLoanId = id;
    const loans = getLoans();
    const loan = loans.find(l => l.id === id);
    if (!loan) return;

    document.getElementById('detail-title').textContent = loan.title;
    document.getElementById('detail-desc').textContent = loan.description || 'No description';
    document.getElementById('detail-total').textContent = `₱${loan.totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    
    const balanceEl = document.getElementById('detail-balance');
    balanceEl.textContent = `₱${loan.currentBalance.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    balanceEl.style.color = loan.currentBalance <= 0 ? 'var(--success)' : 'var(--danger)';

    const historyList = document.getElementById('history-list');
    historyList.innerHTML = '';
    if (loan.history.length === 0) {
        historyList.innerHTML = '<li style="background:none; border:none; color:#666;">No history yet.</li>';
    } else {
        loan.history.forEach(item => {
            const li = document.createElement('li');
            const isBorrow = item.type === 'borrow';
            const label = isBorrow ? 'Borrowed' : 'Paid';
            const colorClass = isBorrow ? 'style="color: var(--danger)"' : 'style="color: var(--success)"';
            
            li.innerHTML = `
                <span>${new Date(item.date).toLocaleDateString()}</span>
                <strong ${colorClass}>${label} ₱${item.amount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</strong>
            `;
            historyList.appendChild(li);
        });
    }

    navigateTo('detail-screen');
}

// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', () => {
    renderHome();

    // Navigation
    document.getElementById('fab-add').onclick = () => {
        editingLoanId = null;
        document.getElementById('loan-title').value = '';
        document.getElementById('loan-amount').value = '';
        document.getElementById('loan-desc').value = '';
        navigateTo('add-loan-screen');
    };
    document.getElementById('back-btn').onclick = () => navigateTo('home-screen');

    // Add/Edit Loan
    document.getElementById('btn-save-loan').onclick = (e) => {
        e.preventDefault(); // Prevent any form submission behavior just in case
        console.log('Save clicked');
        const title = document.getElementById('loan-title').value;
        const amount = document.getElementById('loan-amount').value;
        const desc = document.getElementById('loan-desc').value;

        console.log('Values:', title, amount);

        if (!title || !amount) {
            console.error('Missing fields');
            alert('Please enter title and amount');
            return;
        }

        showLoading(() => {
            if (editingLoanId) {
                editLoan(editingLoanId, title, amount, desc);
            } else {
                addLoan(title, amount, desc);
            }
            
            document.getElementById('loan-title').value = '';
            document.getElementById('loan-amount').value = '';
            document.getElementById('loan-desc').value = '';
            editingLoanId = null;
            
            navigateTo('home-screen');
        });
    };

    // Payment Logic
    document.getElementById('btn-pay').onclick = () => {
        const amountInput = document.getElementById('payment-amount');
        const amount = amountInput.value;

        if (!amount || isNaN(amount)) {
            alert('Please enter a valid amount');
            return;
        }

        showLoading(() => {
            addPayment(currentLoanId, amount);
            amountInput.value = '';
            openDetail(currentLoanId);
        });
    };

    // Borrow Logic
    document.getElementById('btn-borrow').onclick = () => {
        const amountInput = document.getElementById('borrow-amount');
        const amount = amountInput.value;

        if (!amount || isNaN(amount)) {
            alert('Please enter a valid amount');
            return;
        }

        showLoading(() => {
            borrowMore(currentLoanId, amount);
            amountInput.value = '';
            openDetail(currentLoanId);
        });
    };

    // Modal Logic
    document.getElementById('btn-cancel-modal').onclick = closeConfirmModal;
    document.getElementById('btn-confirm-modal').onclick = () => {
        if (pendingDeleteId) {
            const idToDelete = pendingDeleteId;
            closeConfirmModal();
            showLoading(() => {
                deleteLoan(idToDelete);
                renderHome();
            });
        }
    };
});
