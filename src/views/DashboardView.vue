<template>
  <div class="dashboard-container">
    <!-- Filters & Month Selector -->
    <div class="dashboard-header card">
      <div class="month-selector">
        <button type="button" @click="shiftMonth(-1)">&larr; Previous</button>
        <h2>{{ monthTitle }} Overview</h2>
        <button type="button" @click="shiftMonth(1)">Next &rarr;</button>
      </div>
      <div class="quick-summary">
        <span class="muted">Status:</span>
        <span class="badge" :class="monthProgressPercent === 100 ? 'success' : 'warning'">
          {{ monthProgressPercent }}% Paid
        </span>
      </div>
    </div>

    <!-- Loading & Errors -->
    <p v-if="loading" class="muted text-center">Loading dashboard metrics...</p>
    <p v-else-if="error" class="error text-center">{{ error }}</p>

    <div v-else class="dashboard-grid">
      <!-- Left Column: KPIs & Charts -->
      <section class="main-stats-section">
        <!-- KPI Cards Grid -->
        <div class="kpi-grid">
          <div class="kpi-card card">
            <div class="kpi-icon rent-color">💵</div>
            <div class="kpi-content">
              <span class="kpi-label">Total Bills Due</span>
              <span class="kpi-value">${{ formatCurrency(stats.total) }}</span>
            </div>
          </div>

          <div class="kpi-card card">
            <div class="kpi-icon paid-color">✓</div>
            <div class="kpi-content">
              <span class="kpi-label">Total Paid</span>
              <span class="kpi-value text-success">${{ formatCurrency(stats.paid) }}</span>
            </div>
          </div>

          <div class="kpi-card card">
            <div class="kpi-icon unpaid-color">⚠</div>
            <div class="kpi-content">
              <span class="kpi-label">Remaining Balance</span>
              <span class="kpi-value text-warning">${{ formatCurrency(stats.unpaid) }}</span>
            </div>
          </div>
        </div>

        <!-- Progress Wheel Card -->
        <div class="analytics-card card">
          <div class="chart-header">
            <h3>Payment Rate</h3>
            <span class="muted">Selected Month Progress</span>
          </div>
          <div class="radial-progress-container">
            <svg class="radial-progress" viewBox="0 0 100 100">
              <circle class="radial-bg" cx="50" cy="50" r="40" />
              <circle
                class="radial-bar"
                cx="50"
                cy="50"
                r="40"
                :style="{ strokeDashoffset: radialOffset }"
              />
              <text class="radial-text" x="50" y="55">{{ monthProgressPercent }}%</text>
            </svg>
            <div class="radial-legend">
              <p><strong>{{ stats.paidCount }}</strong> of <strong>{{ stats.totalCount }}</strong> bills paid</p>
              <span class="muted">Auto-refreshes on status updates</span>
            </div>
          </div>
        </div>

        <!-- Category Expenses Chart Card -->
        <div class="analytics-card card">
          <div class="chart-header">
            <h3>Expenses by Category</h3>
            <span class="muted">Distribution in {{ monthTitle }}</span>
          </div>
          <div class="category-chart">
            <div v-for="cat in categoryData" :key="cat.name" class="chart-row">
              <div class="row-info">
                <span class="cat-badge" :style="{ backgroundColor: getCategoryBg(cat.name), color: getCategoryColor(cat.name) }">
                  {{ getCategoryIcon(cat.name) }} {{ cat.name }}
                </span>
                <span class="cat-amount">
                  <strong>${{ formatCurrency(cat.amount) }}</strong>
                  <span class="muted text-xs"> ({{ cat.percentage }}%)</span>
                </span>
              </div>
              <div class="progress-track">
                <div
                  class="progress-fill"
                  :style="{
                    width: cat.percentage + '%',
                    backgroundColor: getCategoryColor(cat.name)
                  }"
                ></div>
              </div>
            </div>
            <p v-if="categoryData.length === 0" class="muted text-center py-4">No bills recorded for this month.</p>
          </div>
        </div>
      </section>

      <!-- Right Column: Upcoming Unpaid Queue -->
      <section class="side-panel-section">
        <div class="card upcoming-card">
          <div class="panel-header">
            <h3>Upcoming Unpaid Bills</h3>
            <span class="badge count-badge">{{ upcomingUnpaid.length }} Pending</span>
          </div>
          <p class="panel-subtitle muted">Next upcoming payments across all months</p>

          <div class="upcoming-list">
            <article v-for="bill in upcomingUnpaid" :key="bill.id" class="upcoming-item">
              <div class="upcoming-main">
                <div class="item-title-row">
                  <h4>{{ bill.title }}</h4>
                  <span class="item-amount">${{ formatCurrency(bill.amount) }}</span>
                </div>
                <div class="item-meta-row">
                  <span class="cat-badge compact" :style="{ backgroundColor: getCategoryBg(bill.category), color: getCategoryColor(bill.category) }">
                    {{ getCategoryIcon(bill.category) }} {{ bill.category }}
                  </span>
                  <span class="due-text" :class="{ 'overdue': isOverdue(bill.start) }">
                    📅 {{ formatDueDate(bill.start) }}
                  </span>
                </div>
                <div v-if="bill.notes" class="item-notes text-xs muted">
                  {{ bill.notes }}
                </div>
              </div>
              
              <div class="upcoming-actions">
                <a v-if="bill.pay_url" :href="bill.pay_url" target="_blank" rel="noopener noreferrer" class="pay-link-btn" title="Pay Online">
                  Pay ↗
                </a>
                <button type="button" class="pay-toggle-btn" @click="payBill(bill.id)" title="Mark as Paid">
                  ✓ Paid
                </button>
              </div>
            </article>

            <p v-if="upcomingUnpaid.length === 0" class="muted text-center py-4">🎉 Excellent! No pending unpaid bills.</p>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useBills } from '../composables/useBills';

const { bills, loading, error, loadBills, togglePaidStatus } = useBills();

// Start with standard datecursor pointing to today or May 2026
const cursorDate = ref(new Date(2026, 4, 27)); // May 27, 2026 (matches local seed)

function formatCurrency(value) {
  return Number(value || 0).toLocaleString([], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function shiftMonth(delta) {
  const next = new Date(cursorDate.value);
  next.setDate(1);
  next.setMonth(next.getMonth() + delta);
  cursorDate.value = next;
}

const monthTitle = computed(() => {
  return cursorDate.value.toLocaleDateString([], { month: 'long', year: 'numeric' });
});

// Stats for current selected month
const stats = computed(() => {
  const year = cursorDate.value.getFullYear();
  const month = cursorDate.value.getMonth();

  const monthBills = bills.value.filter(bill => {
    const d = new Date(bill.start);
    return d.getFullYear() === year && d.getMonth() === month;
  });

  let totalSum = 0;
  let paidSum = 0;
  let unpaidSum = 0;
  let paidCount = 0;

  monthBills.forEach(bill => {
    const amt = parseFloat(bill.amount) || 0;
    totalSum += amt;
    if (bill.status === 'paid') {
      paidSum += amt;
      paidCount++;
    } else {
      unpaidSum += amt;
    }
  });

  return {
    total: totalSum,
    paid: paidSum,
    unpaid: unpaidSum,
    totalCount: monthBills.length,
    paidCount: paidCount
  };
});

const monthProgressPercent = computed(() => {
  if (stats.value.total === 0) return 0;
  return Math.round((stats.value.paid / stats.value.total) * 100);
});

// Radial dashboard progress indicator (Circumference of r=40 is ~251.2)
const radialOffset = computed(() => {
  const pct = monthProgressPercent.value;
  const circ = 2 * Math.PI * 40; // ~251.3
  return circ - (pct / 100) * circ;
});

// Category distribution for current month
const categoryData = computed(() => {
  const year = cursorDate.value.getFullYear();
  const month = cursorDate.value.getMonth();

  const monthBills = bills.value.filter(bill => {
    const d = new Date(bill.start);
    return d.getFullYear() === year && d.getMonth() === month;
  });

  const groups = {};
  monthBills.forEach(bill => {
    const amt = parseFloat(bill.amount) || 0;
    groups[bill.category] = (groups[bill.category] || 0) + amt;
  });

  const total = stats.value.total || 1; // avoid division by zero
  const results = Object.keys(groups).map(name => {
    const amt = groups[name];
    return {
      name,
      amount: amt,
      percentage: Math.round((amt / total) * 100)
    };
  });

  return results.sort((a, b) => b.amount - a.amount);
});

// Upcoming Unpaid Queue (across all months starting today or past due, limit 5)
const upcomingUnpaid = computed(() => {
  const today = new Date(2026, 4, 27); // Standard base date May 27, 2026
  today.setHours(0, 0, 0, 0);

  return bills.value
    .filter(bill => bill.status !== 'paid')
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .slice(0, 5);
});

function isOverdue(value) {
  const today = new Date(2026, 4, 27);
  today.setHours(0, 0, 0, 0);
  const due = new Date(value);
  due.setHours(0, 0, 0, 0);
  return due < today;
}

function formatDueDate(value) {
  const today = new Date(2026, 4, 27);
  today.setHours(0, 0, 0, 0);

  const due = new Date(value);
  due.setHours(0, 0, 0, 0);

  const diffTime = due - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  const localDateStr = due.toLocaleDateString([], { month: 'short', day: 'numeric' });

  if (diffDays === 0) return `Today (${localDateStr})`;
  if (diffDays === 1) return `Tomorrow (${localDateStr})`;
  if (diffDays === -1) return `Yesterday (${localDateStr}) - OVERDUE`;
  if (diffDays < -1) return `${Math.abs(diffDays)} days ago (${localDateStr}) - OVERDUE`;
  return `In ${diffDays} days (${localDateStr})`;
}

async function payBill(id) {
  await togglePaidStatus(id);
}

// Category helpers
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

onMounted(async () => {
  await loadBills();
  // Sync selected month cursor with system base date (May 2026)
  cursorDate.value = new Date(2026, 4, 1);
});
</script>

<style scoped>
/* Scoped layout rules specific to Dashboard elements. Main color tokens and general grid structures inherit from styles.css */
.dashboard-container {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.month-selector {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.dashboard-grid {
  display: grid;
  grid-template-columns: 1.6fr 1fr;
  gap: 1.25rem;
}

@media (max-width: 950px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
}

.main-stats-section {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

@media (max-width: 600px) {
  .kpi-grid {
    grid-template-columns: 1fr;
  }
}

.kpi-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.2rem;
}

.kpi-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.4rem;
}

.rent-color { background: rgba(59, 130, 246, 0.15); color: #3b82f6; }
.paid-color { background: rgba(16, 185, 129, 0.15); color: #10b981; font-weight: bold; }
.unpaid-color { background: rgba(244, 63, 94, 0.15); color: #f43f5e; font-weight: bold; }

.kpi-content {
  display: flex;
  flex-direction: column;
}

.kpi-label {
  font-size: 0.8rem;
  color: var(--muted);
  font-weight: 500;
}

.kpi-value {
  font-size: 1.4rem;
  font-weight: 700;
  letter-spacing: -0.5px;
}

.analytics-card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.chart-header {
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid var(--border);
  padding-bottom: 0.5rem;
}

.chart-header h3 {
  font-size: 1.1rem;
  font-weight: 600;
}

.radial-progress-container {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2rem;
  padding: 1rem;
  flex-wrap: wrap;
}

.radial-progress {
  width: 130px;
  height: 130px;
  transform: rotate(-90deg);
}

.radial-bg {
  fill: none;
  stroke: var(--border);
  stroke-width: 8px;
}

.radial-bar {
  fill: none;
  stroke: var(--accent);
  stroke-width: 8px;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.6s cubic-bezier(0.4, 0, 0.2, 1);
  stroke-dasharray: 251.3; /* Circumference for r=40 */
}

.radial-text {
  fill: var(--text);
  font-size: 1.1rem;
  font-weight: 700;
  text-anchor: middle;
  transform: rotate(90deg);
  transform-origin: 50px 50px;
}

.radial-legend {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.95rem;
}

.category-chart {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.chart-row {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.row-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.cat-badge {
  padding: 0.2rem 0.6rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.cat-badge.compact {
  padding: 0.15rem 0.45rem;
  font-size: 0.7rem;
}

.cat-amount {
  font-size: 0.85rem;
}

.progress-track {
  width: 100%;
  height: 8px;
  background: var(--border);
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.6s ease;
}

.upcoming-card {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.25rem;
}

.panel-header h3 {
  font-size: 1.1rem;
  font-weight: 600;
}

.panel-subtitle {
  font-size: 0.8rem;
  margin-bottom: 1rem;
}

.count-badge {
  background: rgba(244, 63, 94, 0.15);
  color: #f43f5e;
  font-size: 0.75rem;
  padding: 0.2rem 0.5rem;
}

.upcoming-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  max-height: 520px;
  overflow-y: auto;
}

.upcoming-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 0.85rem;
  background: rgba(255, 255, 255, 0.015);
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.upcoming-item:hover {
  transform: translateX(3px);
  border-color: var(--accent);
}

.upcoming-main {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  flex-grow: 1;
}

.item-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.item-title-row h4 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
}

.item-amount {
  font-weight: 700;
  font-size: 0.95rem;
}

.item-meta-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.due-text {
  font-size: 0.75rem;
  color: var(--muted);
  font-weight: 500;
}

.due-text.overdue {
  color: #f43f5e;
  font-weight: 600;
}

.item-notes {
  border-top: 1px dashed var(--border);
  padding-top: 0.3rem;
  margin-top: 0.2rem;
}

.upcoming-actions {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 60px;
}

.pay-link-btn {
  display: block;
  text-align: center;
  background: var(--border);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 0.25rem 0.45rem;
  font-size: 0.75rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pay-link-btn:hover {
  background: var(--text);
  color: var(--card);
}

.pay-toggle-btn {
  background: rgba(16, 185, 129, 0.1);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.2);
  border-radius: 6px;
  padding: 0.25rem 0.45rem;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pay-toggle-btn:hover {
  background: #10b981;
  color: #ffffff;
  border-color: #10b981;
}

.text-success { color: #10b981; }
.text-warning { color: #f43f5e; }
.overdue { color: #f43f5e; }
.py-4 { padding-top: 1rem; padding-bottom: 1rem; }
.text-center { text-align: center; }
.text-xs { font-size: 0.75rem; }
</style>
