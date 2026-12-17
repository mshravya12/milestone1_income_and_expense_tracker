'use strict';

/**
 * FinSync — Income & Expense Tracker
 * Vanilla ES6+ application logic using browser localStorage.
 */

// ---------------------------------------------------------------------------
// 1. Application Constants & State
// ---------------------------------------------------------------------------
const STORAGE_KEY = 'finsync_transactions';
const THEME_STORAGE_KEY = 'finsync_theme';

const CATEGORY_LABELS = {
  salary: 'Salary',
  freelance: 'Freelance',
  investments: 'Investments',
  food: 'Food & Dining',
  housing: 'Housing & Utilities',
  transportation: 'Transportation',
  entertainment: 'Entertainment',
  healthcare: 'Healthcare',
  shopping: 'Shopping',
  other: 'Other',
};

const TYPE_LABELS = {
  income: 'Income',
  expense: 'Expense',
};

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// In-memory store for all saved transactions
let transactions = [];

// Cached DOM element references (populated once on DOMContentLoaded)
const dom = {};

// ---------------------------------------------------------------------------
// 2. Formatting & Helper Utilities
// ---------------------------------------------------------------------------

/**
 * Format a numeric value in Indian Rupees (e.g. ₹1,25,000.00).
 * @param {number} amount
 * @returns {string}
 */
function formatCurrency(amount) {
  return inrFormatter.format(amount);
}

/**
 * Return today's local date formatted as YYYY-MM-DD for <input type="date"> and <time>.
 * @param {Date} [dateObj]
 * @returns {string}
 */
function getLocalISODate(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Generate a unique ID for each transaction.
 * @returns {string}
 */
function generateTransactionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `txn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Validate whether a string is a real calendar date in YYYY-MM-DD format.
 * @param {string} dateStr
 * @returns {boolean}
 */
function isValidISODate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }

  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);

  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

/**
 * Display the current date in the dashboard header and set default form date.
 */
function displayCurrentDate() {
  const today = new Date();
  const formattedDate = today.toLocaleDateString('en-IN', {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const isoDate = getLocalISODate(today);

  if (dom.currentDate) {
    dom.currentDate.textContent = formattedDate;
    dom.currentDate.dateTime = isoDate;
  }

  if (dom.dateInput && !dom.dateInput.value) {
    dom.dateInput.value = isoDate;
  }
}

// ---------------------------------------------------------------------------
// 3. LocalStorage Persistence
// ---------------------------------------------------------------------------

/**
 * Load saved transactions from localStorage safely.
 * Initializes an empty array if none exist or if stored data is invalid.
 * @returns {Array<Object>}
 */
function loadTransactions() {
  try {
    const rawData = localStorage.getItem(STORAGE_KEY);
    if (!rawData) {
      transactions = [];
      return transactions;
    }

    const parsed = JSON.parse(rawData);
    if (!Array.isArray(parsed)) {
      transactions = [];
      return transactions;
    }

    // Keep only well-formed transaction records
    transactions = parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.description === 'string' &&
        typeof item.amount === 'number' &&
        Number.isFinite(item.amount) &&
        item.amount > 0 &&
        (item.type === 'income' || item.type === 'expense') &&
        typeof item.category === 'string' &&
        typeof item.date === 'string'
    );
  } catch (error) {
    console.error('Failed to load transactions from localStorage:', error);
    transactions = [];
  }

  return transactions;
}

/**
 * Persist the current transactions array to localStorage.
 */
function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (error) {
    console.error('Failed to save transactions to localStorage:', error);
    showFormError('Unable to save changes to browser storage. Please check your storage settings.');
  }
}

// ---------------------------------------------------------------------------
// 4. Form Validation & Error Feedback
// ---------------------------------------------------------------------------

/**
 * Display a validation or status error message in the form alert container.
 * @param {string} message
 */
function showFormError(message) {
  if (dom.formError) {
    dom.formError.textContent = message;
  }
}

/**
 * Clear any visible form validation message.
 */
function clearFormError() {
  if (dom.formError) {
    dom.formError.textContent = '';
  }
}

/**
 * Validate transaction input values collected from the form.
 * @param {Object} rawInput
 * @returns {{ isValid: boolean, errorMessage: string, focusElement: HTMLElement|null, data: Object|null }}
 */
function validateTransactionInput(rawInput) {
  const description = rawInput.description.trim();
  const amount = Number(rawInput.amount);
  const type = rawInput.type;
  const category = rawInput.category;
  const date = rawInput.date;

  if (!description) {
    return {
      isValid: false,
      errorMessage: 'Please enter a transaction description.',
      focusElement: dom.descriptionInput,
      data: null,
    };
  }

  if (!rawInput.amount || !Number.isFinite(amount) || amount <= 0) {
    return {
      isValid: false,
      errorMessage: 'Please enter a valid positive amount greater than 0.',
      focusElement: dom.amountInput,
      data: null,
    };
  }

  if (type !== 'income' && type !== 'expense') {
    return {
      isValid: false,
      errorMessage: 'Please select a transaction type (Income or Expense).',
      focusElement: dom.typeSelect,
      data: null,
    };
  }

  if (!category || !Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, category)) {
    return {
      isValid: false,
      errorMessage: 'Please select a valid category.',
      focusElement: dom.categorySelect,
      data: null,
    };
  }

  if (!isValidISODate(date)) {
    return {
      isValid: false,
      errorMessage: 'Please enter a valid transaction date.',
      focusElement: dom.dateInput,
      data: null,
    };
  }

  return {
    isValid: true,
    errorMessage: '',
    focusElement: null,
    data: {
      description,
      amount: Math.round(amount * 100) / 100,
      type,
      category,
      date,
    },
  };
}

// ---------------------------------------------------------------------------
// 5. CRUD Operations (Add, Update, Delete, Reset)
// ---------------------------------------------------------------------------

/**
 * Create and save a new transaction.
 * @param {Object} transactionData
 */
function addTransaction(transactionData) {
  const newTransaction = {
    id: generateTransactionId(),
    ...transactionData,
  };

  transactions.unshift(newTransaction);
  saveTransactions();
}

/**
 * Update an existing transaction by ID without creating duplicates.
 * @param {string} id
 * @param {Object} updatedData
 */
function updateTransaction(id, updatedData) {
  const index = transactions.findIndex((item) => item.id === id);
  if (index === -1) {
    showFormError('The selected transaction could not be found.');
    return;
  }

  transactions[index] = {
    id,
    ...updatedData,
  };

  saveTransactions();
}

/**
 * Populate the form with a transaction's details to begin editing.
 * @param {string} id
 */
function startEditTransaction(id) {
  const target = transactions.find((item) => item.id === id);
  if (!target) {
    return;
  }

  clearFormError();
  dom.transactionIdInput.value = target.id;
  dom.descriptionInput.value = target.description;
  dom.amountInput.value = target.amount.toFixed(2);
  dom.typeSelect.value = target.type;
  dom.categorySelect.value = target.category;
  dom.dateInput.value = target.date;

  if (dom.formHeading) {
    dom.formHeading.textContent = 'Edit Transaction';
  }
  if (dom.submitBtn) {
    dom.submitBtn.textContent = 'Update Transaction';
  }
  if (dom.resetBtn) {
    dom.resetBtn.textContent = 'Cancel Edit';
  }

  dom.formSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  dom.descriptionInput.focus();
}

/**
 * Ask for confirmation and delete a transaction by ID.
 * @param {string} id
 */
function deleteTransaction(id) {
  const target = transactions.find((item) => item.id === id);
  if (!target) {
    return;
  }

  const confirmed = window.confirm(
    `Are you sure you want to delete "${target.description}" (${formatCurrency(target.amount)})?`
  );

  if (!confirmed) {
    return;
  }

  transactions = transactions.filter((item) => item.id !== id);

  // If the deleted transaction was currently open in edit mode, reset the form
  if (dom.transactionIdInput.value === id) {
    resetForm();
  }

  saveTransactions();
  renderTransactions();
  updateSummary();
}

/**
 * Reset the transaction form and restore Add mode labels.
 */
function resetForm() {
  if (dom.form) {
    dom.form.reset();
  }

  if (dom.transactionIdInput) {
    dom.transactionIdInput.value = '';
  }

  if (dom.dateInput) {
    dom.dateInput.value = getLocalISODate();
  }

  if (dom.formHeading) {
    dom.formHeading.textContent = 'Add Transaction';
  }

  if (dom.submitBtn) {
    dom.submitBtn.textContent = 'Add Transaction';
  }

  if (dom.resetBtn) {
    dom.resetBtn.textContent = 'Clear';
  }

  clearFormError();
}

// ---------------------------------------------------------------------------
// 6. Filtering, Rendering & Summary Calculations
// ---------------------------------------------------------------------------

/**
 * Return transactions matching the current search query, type filter, and category filter.
 * @returns {Array<Object>}
 */
function filterTransactions() {
  const searchTerm = (dom.searchInput?.value || '').trim().toLowerCase();
  const selectedType = dom.filterTypeSelect?.value || 'all';
  const selectedCategory = dom.filterCategorySelect?.value || 'all';

  return transactions.filter((transaction) => {
    const matchesSearch =
      !searchTerm || transaction.description.toLowerCase().includes(searchTerm);
    const matchesType =
      selectedType === 'all' || transaction.type === selectedType;
    const matchesCategory =
      selectedCategory === 'all' || transaction.category === selectedCategory;

    return matchesSearch && matchesType && matchesCategory;
  });
}

/**
 * Render filtered transactions into the table body using <template id="transaction-row-template">.
 */
function renderTransactions() {
  if (!dom.tableBody || !dom.rowTemplate || !dom.emptyState) {
    return;
  }

  const filtered = filterTransactions();
  dom.tableBody.textContent = '';

  if (filtered.length === 0) {
    dom.emptyState.hidden = false;
    const emptyText = dom.emptyState.querySelector('p');
    if (emptyText) {
      emptyText.textContent =
        transactions.length === 0
          ? 'No transactions found. Add a new income or expense using the form above.'
          : 'No transactions match your current search or filter criteria.';
    }
    return;
  }

  dom.emptyState.hidden = true;
  const fragment = document.createDocumentFragment();

  filtered.forEach((transaction) => {
    const rowClone = dom.rowTemplate.content.cloneNode(true);
    const row = rowClone.querySelector('tr');

    row.dataset.id = transaction.id;
    row.dataset.type = transaction.type;

    const dateCell = row.querySelector('[data-field="date"]');
    const descriptionCell = row.querySelector('[data-field="description"]');
    const categoryCell = row.querySelector('[data-field="category"]');
    const typeCell = row.querySelector('[data-field="type"]');
    const amountCell = row.querySelector('[data-field="amount"]');
    const editBtn = row.querySelector('[data-action="edit"]');
    const deleteBtn = row.querySelector('[data-action="delete"]');

    dateCell.textContent = transaction.date;
    descriptionCell.textContent = transaction.description;
    categoryCell.textContent = CATEGORY_LABELS[transaction.category] || transaction.category;
    typeCell.textContent = TYPE_LABELS[transaction.type] || transaction.type;

    const formattedAmount = formatCurrency(transaction.amount);
    amountCell.textContent =
      transaction.type === 'income' ? `+${formattedAmount}` : `-${formattedAmount}`;
    amountCell.classList.add(
      transaction.type === 'income' ? 'amount-income' : 'amount-expense'
    );

    if (editBtn) {
      editBtn.setAttribute('aria-label', `Edit ${transaction.description}`);
    }
    if (deleteBtn) {
      deleteBtn.setAttribute('aria-label', `Delete ${transaction.description}`);
    }

    fragment.appendChild(rowClone);
  });

  dom.tableBody.appendChild(fragment);
}

/**
 * Calculate and update Total Income, Total Expenses, and Current Balance
 * using all saved transactions (independent of active filters).
 */
function updateSummary() {
  let totalIncome = 0;
  let totalExpenses = 0;

  transactions.forEach((transaction) => {
    if (transaction.type === 'income') {
      totalIncome += transaction.amount;
    } else if (transaction.type === 'expense') {
      totalExpenses += transaction.amount;
    }
  });

  const currentBalance = totalIncome - totalExpenses;

  if (dom.totalIncome) {
    dom.totalIncome.textContent = formatCurrency(totalIncome);
  }
  if (dom.totalExpenses) {
    dom.totalExpenses.textContent = formatCurrency(totalExpenses);
  }
  if (dom.currentBalance) {
    dom.currentBalance.textContent = formatCurrency(currentBalance);
  }
}

// ---------------------------------------------------------------------------
// 7. Theme Toggle (Dark / Light Mode)
// ---------------------------------------------------------------------------

/**
 * Apply the selected theme to the root HTML element and update toggle button state.
 * @param {'light'|'dark'} theme
 */
function applyTheme(theme) {
  const isDark = theme === 'dark';

  if (isDark) {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }

  if (dom.themeToggleBtn) {
    dom.themeToggleBtn.setAttribute('aria-pressed', String(isDark));
    dom.themeToggleBtn.textContent = isDark ? 'Light Mode' : 'Dark Mode';
  }
}

/**
 * Load the persisted theme preference from localStorage on startup.
 */
function loadTheme() {
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    applyTheme(savedTheme === 'dark' ? 'dark' : 'light');
  } catch (error) {
    console.error('Failed to read theme preference:', error);
    applyTheme('light');
  }
}

/**
 * Toggle between dark and light themes and save the selection in localStorage.
 */
function toggleTheme() {
  const isCurrentlyDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const nextTheme = isCurrentlyDark ? 'light' : 'dark';

  applyTheme(nextTheme);

  try {
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  } catch (error) {
    console.error('Failed to save theme preference:', error);
  }
}

// ---------------------------------------------------------------------------
// 8. CSV Export
// ---------------------------------------------------------------------------

/**
 * Escape a field value according to CSV rules (quotes and commas).
 * @param {string|number} value
 * @returns {string}
 */
function escapeCSVField(value) {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Export all saved transactions as a downloadable CSV file.
 */
function exportCSV() {
  if (transactions.length === 0) {
    window.alert('There are no saved transactions to export.');
    return;
  }

  const headers = ['ID', 'Description', 'Amount', 'Type', 'Category', 'Date'];
  const csvRows = [headers.join(',')];

  transactions.forEach((transaction) => {
    const row = [
      escapeCSVField(transaction.id),
      escapeCSVField(transaction.description),
      escapeCSVField(transaction.amount.toFixed(2)),
      escapeCSVField(transaction.type),
      escapeCSVField(CATEGORY_LABELS[transaction.category] || transaction.category),
      escapeCSVField(transaction.date),
    ];
    csvRows.push(row.join(','));
  });

  const csvContent = csvRows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const downloadUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = `finsync-transactions-${getLocalISODate()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(downloadUrl);
}

// ---------------------------------------------------------------------------
// 9. Event Handlers & Initialization
// ---------------------------------------------------------------------------

/**
 * Handle Add / Update transaction form submission.
 * @param {SubmitEvent} event
 */
function handleFormSubmit(event) {
  event.preventDefault();

  const validation = validateTransactionInput({
    description: dom.descriptionInput.value,
    amount: dom.amountInput.value,
    type: dom.typeSelect.value,
    category: dom.categorySelect.value,
    date: dom.dateInput.value,
  });

  if (!validation.isValid) {
    showFormError(validation.errorMessage);
    validation.focusElement?.focus();
    return;
  }

  clearFormError();
  const editingId = dom.transactionIdInput.value.trim();

  if (editingId) {
    updateTransaction(editingId, validation.data);
  } else {
    addTransaction(validation.data);
  }

  resetForm();
  renderTransactions();
  updateSummary();
}

/**
 * Handle Edit and Delete button clicks using event delegation on the table body.
 * @param {MouseEvent} event
 */
function handleTableAction(event) {
  const actionButton = event.target.closest('button[data-action]');
  if (!actionButton) {
    return;
  }

  const row = actionButton.closest('tr');
  const transactionId = row?.dataset.id;
  if (!transactionId) {
    return;
  }

  const action = actionButton.dataset.action;
  if (action === 'edit') {
    startEditTransaction(transactionId);
  } else if (action === 'delete') {
    deleteTransaction(transactionId);
  }
}

/**
 * Handle sidebar navigation link clicks cleanly without breaking disabled items.
 * @param {MouseEvent} event
 */
function handleNavigationClick(event) {
  const link = event.target.closest('.nav-link');
  if (!link) {
    return;
  }

  if (link.getAttribute('aria-disabled') === 'true') {
    event.preventDefault();
    return;
  }

  dom.navLinks.forEach((navLink) => {
    navLink.classList.remove('active');
    navLink.removeAttribute('aria-current');
  });

  link.classList.add('active');
  link.setAttribute('aria-current', 'page');
}

/**
 * Cache DOM elements and attach all event listeners once.
 */
function cacheDomElements() {
  dom.currentDate = document.getElementById('current-date');
  dom.themeToggleBtn = document.getElementById('theme-toggle-btn');
  dom.exportCsvBtn = document.getElementById('export-csv-btn');
  dom.sidebarNav = document.getElementById('sidebar-nav');
  dom.navLinks = document.querySelectorAll('.nav-link');

  dom.totalIncome = document.getElementById('total-income');
  dom.totalExpenses = document.getElementById('total-expenses');
  dom.currentBalance = document.getElementById('current-balance');

  dom.formSection = document.getElementById('add-transaction-section');
  dom.formHeading = document.getElementById('form-heading');
  dom.form = document.getElementById('transaction-form');
  dom.transactionIdInput = document.getElementById('transaction-id');
  dom.formError = document.getElementById('form-error-message');
  dom.descriptionInput = document.getElementById('transaction-description');
  dom.amountInput = document.getElementById('transaction-amount');
  dom.typeSelect = document.getElementById('transaction-type');
  dom.categorySelect = document.getElementById('transaction-category');
  dom.dateInput = document.getElementById('transaction-date');
  dom.submitBtn = document.getElementById('submit-transaction-btn');
  dom.resetBtn = document.getElementById('reset-form-btn');

  dom.searchInput = document.getElementById('search-transactions');
  dom.filterTypeSelect = document.getElementById('filter-type');
  dom.filterCategorySelect = document.getElementById('filter-category');

  dom.tableBody = document.getElementById('transactions-table-body');
  dom.rowTemplate = document.getElementById('transaction-row-template');
  dom.emptyState = document.getElementById('empty-state');
}

/**
 * Register all application event listeners once.
 */
function bindEventListeners() {
  if (dom.form) {
    dom.form.addEventListener('submit', handleFormSubmit);
    dom.form.addEventListener('reset', (event) => {
      event.preventDefault();
      resetForm();
    });
  }

  dom.tableBody?.addEventListener('click', handleTableAction);
  dom.searchInput?.addEventListener('input', renderTransactions);
  dom.filterTypeSelect?.addEventListener('change', renderTransactions);
  dom.filterCategorySelect?.addEventListener('change', renderTransactions);
  dom.themeToggleBtn?.addEventListener('click', toggleTheme);
  dom.exportCsvBtn?.addEventListener('click', exportCSV);
  dom.sidebarNav?.addEventListener('click', handleNavigationClick);
}

/**
 * Initialize the FinSync application.
 */
function initApp() {
  cacheDomElements();

  if (dom.form) {
    // Use custom accessible validation in #form-error-message instead of native browser popups
    dom.form.noValidate = true;
  }

  loadTheme();
  displayCurrentDate();
  loadTransactions();
  renderTransactions();
  updateSummary();
  bindEventListeners();
}

document.addEventListener('DOMContentLoaded', initApp);
