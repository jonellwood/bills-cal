<template>
  <section class="admin-layout">
    <!-- Left Column: Add / Edit Bill Form -->
    <form class="card admin-form-card" @submit.prevent="onSubmit">
      <div class="form-header">
        <h2>{{ form.id ? 'Edit Bill Details' : 'Record New Bill' }}</h2>
        <span v-if="form.id" class="badge edit-badge">Editing mode</span>
      </div>

      <label>
        Payee / Bill Title
        <input v-model="form.title" placeholder="e.g. Electric Bill (Duke)" required />
      </label>

      <div class="form-row-2">
        <label>
          Category
          <select v-model="form.category" required>
            <option disabled value="">Select a Category</option>
            <option v-for="cat in categories" :key="cat" :value="cat">{{ cat }}</option>
          </select>
        </label>

        <label>
          Amount ($)
          <input v-model.number="form.amount" type="number" step="0.01" min="0.00" placeholder="0.00" required />
        </label>
      </div>

      <div class="form-row-2">
        <label>
          Due Date
          <input v-model="form.start" type="datetime-local" required />
        </label>

        <label>
          Payment URL
          <input v-model="form.pay_url" type="url" placeholder="https://..." />
        </label>
      </div>

      <label>
        Notes / Account Info
        <textarea v-model="form.notes" rows="2" placeholder="Account # or pay schedule reminders..."></textarea>
      </label>

      <!-- Recurrence Box -->
      <section class="recurrence-box">
        <label class="inline-toggle">
          <input v-model="form.repeatEnabled" type="checkbox" :disabled="Boolean(form.id)" />
          <span>Repeat this payment schedule</span>
        </label>

        <div v-if="form.repeatEnabled" class="recurrence-grid">
          <label>
            Every
            <input v-model.number="form.repeatInterval" type="number" min="1" required />
          </label>

          <label>
            Unit
            <select v-model="form.repeatFrequency">
              <option value="day">Day(s)</option>
              <option value="week">Week(s)</option>
              <option value="month">Month(s)</option>
              <option value="year">Year(s)</option>
            </select>
          </label>

          <label>
            Occurrences
            <input v-model.number="form.repeatCount" type="number" min="2" max="120" required />
          </label>
        </div>

        <p v-if="form.repeatEnabled" class="muted input-hint">{{ repeatSummary }}</p>
        <p v-if="form.id" class="muted input-hint">Recurrence is only applied when creating a new bill series.</p>
      </section>

      <!-- Form Actions -->
      <div class="row form-actions-row">
        <button type="submit" :disabled="submitting">
          {{ submitting ? 'Saving...' : (form.id ? 'Update Bill' : 'Add Bill') }}
        </button>
        <button type="button" class="secondary" @click="resetForm">Clear</button>
        <button type="button" class="secondary" @click="downloadJson" title="Download all bills as JSON">
          Backup JSON
        </button>
      </div>

      <!-- Feedbacks -->
      <p v-if="status" :class="statusType" class="status-msg">{{ status }}</p>
      <p v-if="error" class="error status-msg">{{ error }}</p>
    </form>

    <!-- Right Column: Searchable Bills Manager List -->
    <section class="card manager-list-card">
      <div class="panel-header-search">
        <h2>Active Bills Ledger</h2>
        <div class="search-input-wrap">
          <input v-model="searchText" placeholder="Filter ledger by payee..." class="ledger-search" />
        </div>
      </div>
      
      <p v-if="loading" class="muted py-4 text-center">Loading ledger entries...</p>

      <div v-else class="ledger-container">
        <ul class="event-list ledger-list">
          <li v-for="bill in filteredLedger" :key="bill.id" class="ledger-item" :class="{ 'ledger-paid': bill.status === 'paid' }">
            <div class="ledger-top">
              <div class="ledger-title-group">
                <span class="status-dot" :style="{ backgroundColor: bill.status === 'paid' ? '#10b981' : '#f43f5e' }"></span>
                <strong class="ledger-title">{{ bill.title }}</strong>
                <span class="cat-badge compact" :style="{ backgroundColor: getCategoryBg(bill.category), color: getCategoryColor(bill.category) }">
                  {{ getCategoryIcon(bill.category) }} {{ bill.category }}
                </span>
              </div>
              <span class="ledger-amount">${{ formatCurrency(bill.amount) }}</span>
            </div>
            
            <div class="ledger-meta">
              <span>📅 Due: {{ new Date(bill.start).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) }}</span>
              <span v-if="bill.pay_url">
                • 🔗 <a class="map-link" :href="locationHref(bill.pay_url)" target="_blank" rel="noopener noreferrer">Pay Portal</a>
              </span>
            </div>

            <div v-if="bill.notes" class="ledger-notes text-xs muted">
              {{ bill.notes }}
            </div>

            <div class="row ledger-actions">
              <button type="button" class="btn-xs" @click="editBill(bill)">Edit</button>
              <button type="button" class="secondary btn-xs" @click="deleteBill(bill.id)">Delete</button>
              <button type="button" class="secondary btn-xs pay-btn" @click="togglePaid(bill.id)">
                {{ bill.status === 'paid' ? 'Unpaid' : 'Paid' }}
              </button>
            </div>
          </li>
        </ul>
        <p v-if="filteredLedger.length === 0" class="muted text-center py-4">No ledger items match your search.</p>
      </div>
    </section>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useBills } from '../composables/useBills';

const { bills, sortedBills, loading, error, loadBills, upsertBill, removeBill, replaceBills, togglePaidStatus } = useBills();

const status = ref('');
const statusType = ref('muted');
const submitting = ref(false);
const searchText = ref('');

const categories = ['Rent / Mortgage', 'Utilities', 'Subscriptions', 'Insurance', 'Credit Card', 'Loans', 'Other'];

const form = reactive({
  id: '',
  title: '',
  category: '',
  amount: '',
  start: '',
  pay_url: '',
  notes: '',
  repeatEnabled: false,
  repeatInterval: 1,
  repeatFrequency: 'month',
  repeatCount: 2,
});

function toIsoDate(value) {
  return new Date(value).toISOString();
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString([], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatRangeDate(value) {
  return new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function addInterval(date, frequency, steps) {
  const next = new Date(date);
  if (frequency === 'day') {
    next.setDate(next.getDate() + steps);
    return next;
  }
  if (frequency === 'week') {
    next.setDate(next.getDate() + (steps * 7));
    return next;
  }
  if (frequency === 'month') {
    next.setMonth(next.getMonth() + steps);
    return next;
  }
  next.setFullYear(next.getFullYear() + steps);
  return next;
}

function createBillId(index = 0) {
  return `bill-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`;
}

const repeatSummary = computed(() => {
  if (!form.repeatEnabled || !form.start) {
    return 'Create a repeating payment series in one save.';
  }

  const repeatCount = Number(form.repeatCount);
  const repeatInterval = Number(form.repeatInterval);
  if (!Number.isFinite(repeatCount) || repeatCount < 2 || !Number.isFinite(repeatInterval) || repeatInterval < 1) {
    return 'Use at least 2 occurrences and an interval of 1 or more.';
  }

  const first = new Date(form.start);
  const last = addInterval(first, form.repeatFrequency, repeatInterval * (repeatCount - 1));
  return `Creates ${repeatCount} bills spanning ${formatRangeDate(first)} to ${formatRangeDate(last)}.`;
});

function toInputDateTime(value) {
  const date = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function locationHref(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '#';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function resetForm() {
  form.id = '';
  form.title = '';
  form.category = '';
  form.amount = '';
  form.start = '';
  form.pay_url = '';
  form.notes = '';
  form.repeatEnabled = false;
  form.repeatInterval = 1;
  form.repeatFrequency = 'month';
  form.repeatCount = 2;
}

async function onSubmit() {
  const startDate = new Date(form.start);
  if (Number.isNaN(startDate.getTime())) {
    status.value = 'Due date is required.';
    statusType.value = 'error';
    return;
  }

  // Auto set end date to +30 minutes
  const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);

  submitting.value = true;
  status.value = 'Saving bill...';
  statusType.value = 'muted';

  try {
    if (form.id) {
      // Find the existing bill to preserve paid status
      const existing = bills.value.find(b => b.id === form.id);
      const originalStatus = existing ? existing.status : 'unpaid';

      await upsertBill({
        id: form.id,
        title: form.title.trim(),
        category: form.category,
        amount: parseFloat(form.amount) || 0.00,
        start: toIsoDate(startDate),
        end: toIsoDate(endDate),
        pay_url: form.pay_url.trim(),
        notes: form.notes.trim(),
        status: originalStatus
      });

      status.value = 'Bill updated successfully.';
      statusType.value = 'success';
      resetForm();
      return;
    }

    if (form.repeatEnabled) {
      const repeatCount = Number(form.repeatCount);
      const repeatInterval = Number(form.repeatInterval);
      if (!Number.isFinite(repeatCount) || repeatCount < 2 || !Number.isFinite(repeatInterval) || repeatInterval < 1) {
        status.value = 'Recurrence must be at least 2 occurrences with interval 1 or more.';
        statusType.value = 'error';
        submitting.value = false;
        return;
      }

      const durationMs = 30 * 60 * 1000; // 30m duration
      const series = [];
      for (let index = 0; index < repeatCount; index += 1) {
        const nextStart = addInterval(startDate, form.repeatFrequency, repeatInterval * index);
        const nextEnd = new Date(nextStart.getTime() + durationMs);
        series.push({
          id: createBillId(index),
          title: form.title.trim(),
          category: form.category,
          amount: parseFloat(form.amount) || 0.00,
          start: toIsoDate(nextStart),
          end: toIsoDate(nextEnd),
          pay_url: form.pay_url.trim(),
          notes: form.notes.trim(),
          status: 'unpaid'
        });
      }

      await replaceBills([...bills.value, ...series]);
      status.value = `Successfully created ${series.length} recurring bills.`;
      statusType.value = 'success';
      resetForm();
      return;
    }

    const id = createBillId();
    await upsertBill({
      id,
      title: form.title.trim(),
      category: form.category,
      amount: parseFloat(form.amount) || 0.00,
      start: toIsoDate(startDate),
      end: toIsoDate(endDate),
      pay_url: form.pay_url.trim(),
      notes: form.notes.trim(),
      status: 'unpaid'
    });

    status.value = 'Bill saved successfully.';
    statusType.value = 'success';
    resetForm();
  } catch (err) {
    status.value = err.message || 'An error occurred while saving.';
    statusType.value = 'error';
  } finally {
    submitting.value = false;
  }
}

function editBill(bill) {
  form.id = bill.id;
  form.title = bill.title;
  form.category = bill.category;
  form.amount = bill.amount;
  form.start = toInputDateTime(bill.start);
  form.pay_url = bill.pay_url || '';
  form.notes = bill.notes || '';
  form.repeatEnabled = false;
  form.repeatInterval = 1;
  form.repeatFrequency = 'month';
  form.repeatCount = 2;

  // Scroll to form on mobile
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteBill(id) {
  if (confirm('Are you sure you want to delete this bill? This cannot be undone.')) {
    try {
      await removeBill(id);
      status.value = 'Bill deleted successfully.';
      statusType.value = 'success';
    } catch (err) {
      status.value = err.message || 'Failed to delete bill.';
      statusType.value = 'error';
    }
  }
}

async function togglePaid(id) {
  await togglePaidStatus(id);
}

function downloadJson() {
  const payload = JSON.stringify({ bills: sortedBills.value }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'bills.json';
  anchor.click();
  URL.revokeObjectURL(url);
  status.value = 'Backup complete. bills.json downloaded successfully.';
  statusType.value = 'success';
}

const filteredLedger = computed(() => {
  if (!searchText.value.trim()) return sortedBills.value;
  const q = searchText.value.toLowerCase();
  return sortedBills.value.filter(bill => 
    bill.title.toLowerCase().includes(q) || 
    bill.category.toLowerCase().includes(q)
  );
});

// Category lookup colors
const CATEGORIES = {
  'Rent / Mortgage': { bg: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', icon: '🏠' },
  'Utilities': { bg: 'rgba(16, 185, 129, 0.15)', color: '#34d399', icon: '⚡' },
  'Subscriptions': { bg: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa', icon: '🍿' },
  'Insurance': { bg: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', icon: '🛡️' },
  'Credit Card': { bg: 'rgba(244, 63, 94, 0.15)', color: '#fb7185', icon: '💳' },
  'Loans': { bg: 'rgba(6, 182, 212, 0.15)', color: '#22d3ee', icon: '🏦' },
  'Other': { bg: 'rgba(107, 114, 128, 0.15)', color: '#9ca3af', icon: '📦' }
};

function getCategoryBg(name) {
  return CATEGORIES[name]?.bg || CATEGORIES['Other'].bg;
}

function getCategoryColor(name) {
  return CATEGORIES[name]?.color || CATEGORIES['Other'].color;
}

function getCategoryIcon(name) {
  return CATEGORIES[name]?.icon || CATEGORIES['Other'].icon;
}

onMounted(loadBills);
</script>

<style scoped>
.admin-layout {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 1.25rem;
}

@media (max-width: 900px) {
  .admin-layout {
    grid-template-columns: 1fr;
  }
}

.admin-form-card {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  height: fit-content;
}

.form-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--border);
  padding-bottom: 0.5rem;
}

.form-header h2 {
  font-size: 1.15rem;
  font-weight: 600;
}

.edit-badge {
  background: rgba(99, 102, 241, 0.15);
  color: #818cf8;
  font-size: 0.75rem;
  padding: 0.2rem 0.5rem;
}

.form-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

@media (max-width: 480px) {
  .form-row-2 {
    grid-template-columns: 1fr;
  }
}

.form-actions-row {
  border-top: 1px solid var(--border);
  padding-top: 1rem;
}

.status-msg {
  font-size: 0.8rem;
  margin-top: 0.4rem;
  text-align: center;
}

.manager-list-card {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 120px);
  min-height: 500px;
}

@media (max-width: 900px) {
  .manager-list-card {
    height: auto;
    max-height: 600px;
  }
}

.panel-header-search {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border-bottom: 1px solid var(--border);
  padding-bottom: 0.75rem;
  margin-bottom: 0.75rem;
}

.panel-header-search h2 {
  font-size: 1.15rem;
  font-weight: 600;
}

.search-input-wrap input {
  margin: 0 !important;
  font-size: 0.85rem;
  padding: 0.4rem 0.6rem !important;
}

.ledger-container {
  overflow-y: auto;
  flex-grow: 1;
  padding-right: 0.25rem;
}

.ledger-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.ledger-item {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 0.8rem !important;
  background: rgba(255, 255, 255, 0.01);
  transition: all 0.15s ease;
}

.ledger-item:hover {
  border-color: var(--accent);
  background: rgba(255, 255, 255, 0.02);
}

.ledger-paid {
  opacity: 0.75;
  background: rgba(16, 185, 129, 0.01);
}

.ledger-paid .ledger-title {
  text-decoration: line-through;
}

.ledger-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.ledger-title-group {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-grow: 1;
  overflow: hidden;
}

.ledger-title {
  font-size: 0.9rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ledger-amount {
  font-weight: 700;
  font-size: 0.95rem;
}

.ledger-meta {
  font-size: 0.75rem;
  color: var(--muted);
  margin-top: 0.2rem;
  margin-bottom: 0.2rem;
}

.ledger-notes {
  font-size: 0.75rem;
  border-top: 1px dashed var(--border);
  padding-top: 0.3rem;
  margin-top: 0.3rem;
  font-style: italic;
}

.ledger-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.35rem;
  margin-top: 0.5rem;
}

.btn-xs {
  font-size: 0.7rem !important;
  padding: 0.2rem 0.45rem !important;
  border-radius: 4px !important;
}

.pay-btn {
  background: rgba(99, 102, 241, 0.1) !important;
  color: #818cf8 !important;
  border-color: rgba(99, 102, 241, 0.2) !important;
}

.pay-btn:hover {
  background: var(--accent) !important;
  color: #ffffff !important;
  border-color: var(--accent) !important;
}

.status-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  flex-shrink: 0;
}

.py-4 { padding-top: 1rem; padding-bottom: 1rem; }
.text-center { text-align: center; }
.text-xs { font-size: 0.75rem; }
.cat-badge {
  padding: 0.15rem 0.45rem;
  border-radius: 5px;
  font-size: 0.65rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}
.cat-badge.compact {
  font-size: 0.6rem;
  padding: 0.1rem 0.35rem;
}
</style>
