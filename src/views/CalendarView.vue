<template>
  <section class="card calendar-card-container">
    <!-- Top Filter & Search Controls -->
    <div class="calendar-filters">
      <div class="search-box">
        <span class="search-icon">🔍</span>
        <input v-model="filterSearch" placeholder="Search payee or notes..." />
      </div>

      <div class="filters-row">
        <label class="compact-label">
          Category
          <select v-model="filterCategory">
            <option value="all">All Categories</option>
            <option v-for="cat in categories" :key="cat" :value="cat">{{ cat }}</option>
          </select>
        </label>

        <label class="compact-label">
          Status
          <select v-model="filterStatus">
            <option value="all">All Statuses</option>
            <option value="paid">Paid Only</option>
            <option value="unpaid">Unpaid Only</option>
          </select>
        </label>

        <button type="button" class="clear-filters-btn" @click="resetFilters" :disabled="!isFiltering">
          Reset
        </button>
      </div>
    </div>

    <!-- Mini-Stats Header for Currently Displayed Month -->
    <div v-if="!loading && !error" class="calendar-month-stats">
      <div class="month-stat-item">
        <span class="stat-lbl">Active Month Due</span>
        <span class="stat-val">${{ formatCurrency(monthStats.total) }}</span>
      </div>
      <div class="month-stat-item">
        <span class="stat-lbl">Paid</span>
        <span class="stat-val text-success">${{ formatCurrency(monthStats.paid) }}</span>
      </div>
      <div class="month-stat-item">
        <span class="stat-lbl">Outstanding</span>
        <span class="stat-val text-warning">${{ formatCurrency(monthStats.unpaid) }}</span>
      </div>
      <div class="month-stat-item hide-mobile">
        <span class="stat-lbl">Paid Bills</span>
        <span class="stat-val">{{ monthStats.paidCount }} / {{ monthStats.totalCount }}</span>
      </div>
    </div>

    <!-- Mode Selector Toolbar -->
    <div class="toolbar calendar-toolbar">
      <button :class="{ active: mode === 'month' }" @click="mode = 'month'">Month</button>
      <button :class="{ active: mode === 'week' }" @click="mode = 'week'">Week</button>
      <button :class="{ active: mode === 'agenda' }" @click="mode = 'agenda'">Agenda</button>
    </div>

    <!-- Loading & Error States -->
    <p v-if="loading" class="muted text-center py-6">Loading bills from database...</p>
    <p v-else-if="error" class="error text-center py-6">{{ error }}</p>

    <!-- Month Layout View -->
    <div v-else-if="mode === 'month'">
      <div class="month-header">
        <button type="button" class="nav-arrow-btn" @click="shiftMonth(-1)">&larr; Previous</button>
        <h2>{{ monthTitle }}</h2>
        <button type="button" class="nav-arrow-btn" @click="shiftMonth(1)">Next &rarr;</button>
      </div>

      <div class="weekday-row" aria-hidden="true">
        <div v-for="label in weekdayLabels" :key="label" class="weekday-label">{{ label }}</div>
      </div>

      <div class="calendar-grid">
        <article v-for="day in monthDays" :key="day.iso" class="day" :class="{ past: day.isPast, 'outside-month': !day.isCurrentMonth }">
          <div class="day-number-row">
            <span class="day-number">{{ day.date.getDate() }}</span>
            <span v-if="day.dayTotal > 0" class="day-total-badge">${{ Math.round(day.dayTotal) }}</span>
          </div>
          <div class="day-events-list">
            <article
              v-for="bill in day.events.slice(0, 4)"
              :key="bill.id"
              class="month-event bill-cell"
              :class="[bill.status === 'paid' ? 'bill-paid' : 'bill-unpaid']"
              :style="{ borderLeftColor: getCategoryColor(bill.category) }"
              tabindex="0"
              :title="eventTooltipText(bill)"
              @mouseenter="openTooltip(tooltipKey(bill, day.iso))"
              @focusin="openTooltip(tooltipKey(bill, day.iso))"
              @mouseleave="deferHideTooltip(tooltipKey(bill, day.iso))"
              @focusout="deferHideTooltip(tooltipKey(bill, day.iso))"
            >
              <div class="small-event">
                <span class="status-dot" :style="{ backgroundColor: bill.status === 'paid' ? '#10b981' : '#f43f5e' }"></span>
                <span class="bill-title-cell">{{ bill.title }}</span>
                <span class="bill-amount-cell">${{ Math.round(bill.amount) }}</span>
              </div>

              <!-- Premium Enhanced Tooltip -->
              <div class="event-tooltip" :class="{ visible: isTooltipVisible(tooltipKey(bill, day.iso)) }" role="tooltip">
                <div class="tooltip-header">
                  <strong>{{ bill.title }}</strong>
                  <span class="cat-badge compact" :style="{ backgroundColor: getCategoryBg(bill.category), color: getCategoryColor(bill.category) }">
                    {{ getCategoryIcon(bill.category) }} {{ bill.category }}
                  </span>
                </div>
                <div class="tooltip-amount">${{ formatCurrency(bill.amount) }}</div>
                <div class="tooltip-detail">📅 Due: {{ formatDateTime(bill.start) }}</div>
                <div v-if="bill.notes" class="tooltip-detail tooltip-notes">📝 {{ bill.notes }}</div>
                
                <div class="tooltip-actions">
                  <a v-if="bill.pay_url" class="pay-link" :href="locationHref(bill.pay_url)" target="_blank" rel="noopener noreferrer">
                    Pay Online ↗
                  </a>
                  <button type="button" class="tooltip-pay-btn" @click.stop="togglePaid(bill.id)">
                    {{ bill.status === 'paid' ? 'Mark Unpaid' : 'Mark Paid ✓' }}
                  </button>
                </div>
              </div>
            </article>
            <div v-if="day.events.length > 4" class="more-indicator muted">
              +{{ day.events.length - 4 }} more
            </div>
          </div>
        </article>
      </div>
    </div>

    <!-- Week Layout View -->
    <div v-else-if="mode === 'week'">
      <div class="month-header">
        <button type="button" class="nav-arrow-btn" @click="shiftWeek(-1)">&larr; Previous</button>
        <h2>{{ weekTitle }}</h2>
        <button type="button" class="nav-arrow-btn" @click="shiftWeek(1)">Next &rarr;</button>
      </div>
      
      <div class="week-grid">
        <article v-for="day in weekDays" :key="day.iso" class="week-day" :class="{ past: day.isPast }">
          <div class="week-day-header">
            <h3>{{ day.label }}</h3>
            <span v-if="day.dayTotal > 0" class="day-total-badge">${{ Math.round(day.dayTotal) }}</span>
          </div>
          <div class="week-events-list">
            <article
              v-for="bill in day.events"
              :key="bill.id"
              class="week-event bill-cell"
              :class="[bill.status === 'paid' ? 'bill-paid' : 'bill-unpaid']"
              :style="{ borderLeftColor: getCategoryColor(bill.category) }"
              tabindex="0"
              :title="eventTooltipText(bill)"
              @mouseenter="openTooltip(tooltipKey(bill, day.iso))"
              @focusin="openTooltip(tooltipKey(bill, day.iso))"
              @mouseleave="deferHideTooltip(tooltipKey(bill, day.iso))"
              @focusout="deferHideTooltip(tooltipKey(bill, day.iso))"
            >
              <div class="small-event">
                <span class="status-dot" :style="{ backgroundColor: bill.status === 'paid' ? '#10b981' : '#f43f5e' }"></span>
                <span class="bill-time-cell">{{ formatTime(bill.start) }}</span>
                <span class="bill-title-cell">{{ bill.title }}</span>
                <span class="bill-amount-cell">${{ formatCurrency(bill.amount) }}</span>
              </div>

              <!-- Enhanced Tooltip -->
              <div class="event-tooltip" :class="{ visible: isTooltipVisible(tooltipKey(bill, day.iso)) }" role="tooltip">
                <div class="tooltip-header">
                  <strong>{{ bill.title }}</strong>
                  <span class="cat-badge compact" :style="{ backgroundColor: getCategoryBg(bill.category), color: getCategoryColor(bill.category) }">
                    {{ getCategoryIcon(bill.category) }} {{ bill.category }}
                  </span>
                </div>
                <div class="tooltip-amount">${{ formatCurrency(bill.amount) }}</div>
                <div class="tooltip-detail">📅 Due: {{ formatDateTime(bill.start) }}</div>
                <div v-if="bill.notes" class="tooltip-detail tooltip-notes">📝 {{ bill.notes }}</div>
                
                <div class="tooltip-actions">
                  <a v-if="bill.pay_url" class="pay-link" :href="locationHref(bill.pay_url)" target="_blank" rel="noopener noreferrer">
                    Pay Online ↗
                  </a>
                  <button type="button" class="tooltip-pay-btn" @click.stop="togglePaid(bill.id)">
                    {{ bill.status === 'paid' ? 'Mark Unpaid' : 'Mark Paid ✓' }}
                  </button>
                </div>
              </div>
            </article>
          </div>
        </article>
      </div>
    </div>

    <!-- Agenda Layout View -->
    <div v-else>
      <h2>Agenda Queue</h2>
      <div class="agenda-list">
        <article v-for="bill in filteredBills" :key="bill.id" class="event-item agenda-item" :class="{ past: isPast(bill.start), 'bill-paid': bill.status === 'paid' }">
          <div class="agenda-header-row">
            <div class="agenda-title-block">
              <span class="status-dot" :style="{ backgroundColor: bill.status === 'paid' ? '#10b981' : '#f43f5e' }"></span>
              <strong>{{ bill.title }}</strong>
              <span class="cat-badge" :style="{ backgroundColor: getCategoryBg(bill.category), color: getCategoryColor(bill.category) }">
                {{ getCategoryIcon(bill.category) }} {{ bill.category }}
              </span>
            </div>
            <div class="agenda-amount">${{ formatCurrency(bill.amount) }}</div>
          </div>
          <div class="agenda-meta">
            <span>📅 Due: {{ formatDateTime(bill.start) }}</span>
            <span v-if="bill.pay_url">
              • 🔗 <a class="map-link" :href="locationHref(bill.pay_url)" target="_blank" rel="noopener noreferrer">Pay Online</a>
            </span>
          </div>
          <div v-if="bill.notes" class="muted agenda-notes">{{ bill.notes }}</div>
          
          <div class="agenda-actions">
            <button type="button" class="agenda-pay-btn" @click="togglePaid(bill.id)">
              {{ bill.status === 'paid' ? 'Mark Unpaid' : 'Mark Paid ✓' }}
            </button>
          </div>
        </article>
        <p v-if="filteredBills.length === 0" class="muted text-center py-6">No matching bills found in database.</p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useBills } from '../composables/useBills';

const mode = ref('month');
const { sortedBills, loading, error, loadBills, togglePaidStatus } = useBills();
const monthCursor = ref(null);
const openTooltipId = ref('');
const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
let hideTooltipTimer = null;

// Categories for filter
const categories = ['Rent / Mortgage', 'Utilities', 'Subscriptions', 'Insurance', 'Credit Card', 'Loans', 'Other'];

// State filters
const filterSearch = ref('');
const filterCategory = ref('all');
const filterStatus = ref('all');

const isFiltering = computed(() => {
  return filterSearch.value !== '' || filterCategory.value !== 'all' || filterStatus.value !== 'all';
});

function resetFilters() {
  filterSearch.value = '';
  filterCategory.value = 'all';
  filterStatus.value = 'all';
}

const today = new Date(2026, 4, 27); // Standard base date May 27, 2026
today.setHours(0, 0, 0, 0);

function startOfDay(value) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString([], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDateTime(value) {
  const date = new Date(value);
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatTime(value) {
  const date = new Date(value);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function locationHref(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '#';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function eventTooltipText(bill) {
  const details = [
    bill.title,
    `[${bill.category}] - $${formatCurrency(bill.amount)}`,
    `Status: ${bill.status.toUpperCase()}`,
    `Due: ${formatDateTime(bill.start)}`,
  ];

  if (bill.notes) {
    details.push(`Notes: ${bill.notes}`);
  }

  return details.join('\n');
}

function tooltipKey(bill, dayIso) {
  return `${bill.id}-${dayIso}`;
}

function clearHideTooltipTimer() {
  if (hideTooltipTimer) {
    clearTimeout(hideTooltipTimer);
    hideTooltipTimer = null;
  }
}

function openTooltip(id) {
  clearHideTooltipTimer();
  openTooltipId.value = id;
}

function deferHideTooltip(id) {
  clearHideTooltipTimer();
  hideTooltipTimer = setTimeout(() => {
    if (openTooltipId.value === id) {
      openTooltipId.value = '';
    }
  }, 4000);
}

function isTooltipVisible(id) {
  return openTooltipId.value === id;
}

function isPast(value) {
  return startOfDay(value) < today;
}

async function togglePaid(id) {
  await togglePaidStatus(id);
}

// Master Filtered List for Calendar / Agenda
const filteredBills = computed(() => {
  return sortedBills.value.filter(bill => {
    // Search filter
    if (filterSearch.value.trim() !== '') {
      const q = filterSearch.value.toLowerCase();
      const matchTitle = bill.title.toLowerCase().includes(q);
      const matchNotes = bill.notes ? bill.notes.toLowerCase().includes(q) : false;
      if (!matchTitle && !matchNotes) return false;
    }

    // Category filter
    if (filterCategory.value !== 'all') {
      if (bill.category !== filterCategory.value) return false;
    }

    // Status filter
    if (filterStatus.value !== 'all') {
      if (bill.status !== filterStatus.value) return false;
    }

    return true;
  });
});

// Month selection / base date (matches local seed base May 2026)
function chooseBaseDate() {
  return new Date(2026, 4, 1); // Start in May 2026
}

const baseDate = computed(() => chooseBaseDate());

const activeBaseDate = computed(() => {
  return monthCursor.value || baseDate.value;
});

// Stats for active cursor month (based on original unfiltered list or filtered list? Unfiltered list is better for absolute totals, let's use filtered list to represent matching results!)
const monthStats = computed(() => {
  const year = activeBaseDate.value.getFullYear();
  const month = activeBaseDate.value.getMonth();

  // Compute month totals based on matching filtered bills
  const matching = filteredBills.value.filter(bill => {
    const d = new Date(bill.start);
    return d.getFullYear() === year && d.getMonth() === month;
  });

  let totalSum = 0;
  let paidSum = 0;
  let unpaidSum = 0;
  let paidCount = 0;

  matching.forEach(bill => {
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
    totalCount: matching.length,
    paidCount: paidCount
  };
});

function shiftMonth(delta) {
  const next = new Date(activeBaseDate.value);
  next.setDate(1);
  next.setMonth(next.getMonth() + delta);
  monthCursor.value = next;
}

function shiftWeek(deltaWeeks) {
  const next = new Date(activeBaseDate.value);
  next.setDate(next.getDate() + (deltaWeeks * 7));
  monthCursor.value = next;
}

const monthTitle = computed(() => {
  return activeBaseDate.value.toLocaleDateString([], { month: 'long', year: 'numeric' });
});

const monthDays = computed(() => {
  const year = activeBaseDate.value.getFullYear();
  const month = activeBaseDate.value.getMonth();
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());

  const result = [];
  for (let i = 0; i < 42; i += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const iso = date.toISOString().slice(0, 10);
    const dayEvents = filteredBills.value.filter((bill) => bill.start.slice(0, 10) === iso);
    
    // Sum amount of bills on this day
    const dayTotal = dayEvents.reduce((sum, bill) => sum + (parseFloat(bill.amount) || 0), 0);

    result.push({
      iso,
      date,
      dayTotal,
      isPast: startOfDay(date) < today,
      isCurrentMonth: date.getMonth() === month,
      events: dayEvents,
    });
  }
  return result;
});

const weekTitle = computed(() => {
  const start = new Date(activeBaseDate.value);
  start.setDate(activeBaseDate.value.getDate() - activeBaseDate.value.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return `${start.toLocaleDateString([], { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
});

const weekDays = computed(() => {
  const start = new Date(activeBaseDate.value);
  start.setDate(activeBaseDate.value.getDate() - activeBaseDate.value.getDay());

  const result = [];
  for (let i = 0; i < 7; i += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const iso = date.toISOString().slice(0, 10);
    const dayEvents = filteredBills.value.filter((bill) => bill.start.slice(0, 10) === iso);
    
    // Sum amount of bills on this day
    const dayTotal = dayEvents.reduce((sum, bill) => sum + (parseFloat(bill.amount) || 0), 0);

    result.push({
      iso,
      date,
      dayTotal,
      label: date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }),
      isPast: startOfDay(date) < today,
      events: dayEvents,
    });
  }
  return result;
});

// Category lookup table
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
  if (!monthCursor.value) {
    monthCursor.value = new Date(baseDate.value);
  }
});

onBeforeUnmount(() => {
  clearHideTooltipTimer();
});
</script>

<style scoped>
/* Specific calendar scoped items. Standard grid spacing rules are declared in styles.css */
.calendar-card-container {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.calendar-filters {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  border-bottom: 1px dashed var(--border);
  padding-bottom: 1rem;
}

.search-box {
  position: relative;
  flex-grow: 1;
  max-width: 400px;
  min-width: 250px;
}

.search-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 0.85rem;
  color: var(--muted);
}

.search-box input {
  padding-left: 32px !important;
  margin: 0 !important;
}

.filters-row {
  display: flex;
  align-items: flex-end;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.compact-label {
  display: flex;
  flex-direction: column;
  font-size: 0.75rem;
  color: var(--muted);
  font-weight: 600;
  margin: 0;
  gap: 0.2rem;
}

.compact-label select {
  margin: 0 !important;
  padding: 0.35rem 0.5rem !important;
  font-size: 0.8rem;
  min-width: 140px;
}

.clear-filters-btn {
  padding: 0.35rem 0.75rem !important;
  font-size: 0.8rem;
}

.calendar-month-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1rem;
  background: rgba(255, 255, 255, 0.01);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 0.75rem 1rem;
}

@media (max-width: 650px) {
  .calendar-month-stats {
    grid-template-columns: repeat(3, 1fr);
  }
  .hide-mobile {
    display: none;
  }
}

.month-stat-item {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.stat-lbl {
  font-size: 0.7rem;
  color: var(--muted);
  font-weight: 500;
}

.stat-val {
  font-size: 1.15rem;
  font-weight: 700;
}

.text-success { color: #10b981; }
.text-warning { color: #f43f5e; }

.day-number-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

.day-total-badge {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border);
  border-radius: 5px;
  font-size: 0.65rem;
  padding: 0.05rem 0.25rem;
  color: var(--muted);
  font-weight: 600;
}

.day-events-list,
.week-events-list {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  margin-top: 0.35rem;
  flex-grow: 1;
}

.bill-cell {
  border-left: 3px solid var(--border);
  border-radius: 4px;
  overflow: visible !important;
  background: rgba(255, 255, 255, 0.02);
  transition: all 0.15s ease;
}

.bill-cell:hover {
  background: rgba(255, 255, 255, 0.05);
}

.small-event {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.15rem 0.35rem;
  border-radius: 4px;
  background: transparent !important;
}

.status-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  flex-shrink: 0;
}

.bill-title-cell {
  flex-grow: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.bill-amount-cell {
  font-weight: 700;
  flex-shrink: 0;
  opacity: 0.9;
}

.bill-time-cell {
  color: var(--muted);
  font-size: 0.65rem;
  font-weight: 600;
}

.bill-paid {
  background: rgba(16, 185, 129, 0.04);
  opacity: 0.8;
}

.bill-paid .bill-title-cell {
  text-decoration: line-through;
  opacity: 0.7;
}

.bill-unpaid {
  background: rgba(244, 63, 94, 0.04);
}

.more-indicator {
  font-size: 0.65rem;
  font-weight: 600;
  text-align: center;
  padding: 0.1rem;
}

/* Enhanced Tooltip Styling */
.event-tooltip {
  width: 260px;
  padding: 0.85rem !important;
  background: #111827 !important; /* Fixed dark background */
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5) !important;
}

.tooltip-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
}

.tooltip-header strong {
  font-size: 0.9rem;
  line-height: 1.2;
}

.tooltip-amount {
  font-size: 1.3rem;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 0.4rem;
}

.tooltip-detail {
  font-size: 0.75rem;
  color: #9ca3af;
  margin-bottom: 0.2rem;
}

.tooltip-notes {
  border-top: 1px dashed rgba(255, 255, 255, 0.1);
  padding-top: 0.4rem;
  margin-top: 0.4rem;
  font-style: italic;
}

.tooltip-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding-top: 0.5rem;
}

.pay-link {
  color: #60a5fa !important;
  font-size: 0.75rem;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.pay-link:hover {
  color: #93c5fd !important;
}

.tooltip-pay-btn {
  background: #10b981 !important;
  border-color: #10b981 !important;
  color: #ffffff !important;
  font-size: 0.7rem !important;
  padding: 0.2rem 0.5rem !important;
  font-weight: 600;
  border-radius: 4px;
}

.tooltip-pay-btn:hover {
  background: #059669 !important;
}

/* Agenda list updates */
.agenda-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.agenda-item {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 1rem !important;
  transition: border-color 0.2s ease;
}

.agenda-item:hover {
  border-color: var(--accent);
}

.agenda-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.agenda-title-block {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.agenda-title-block strong {
  font-size: 1rem;
}

.agenda-amount {
  font-size: 1.15rem;
  font-weight: 700;
}

.agenda-meta {
  display: flex;
  gap: 0.75rem;
  font-size: 0.8rem;
  color: var(--muted);
}

.agenda-notes {
  font-size: 0.8rem;
  border-top: 1px dashed var(--border);
  padding-top: 0.4rem;
  margin-top: 0.2rem;
  font-style: italic;
}

.agenda-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 0.5rem;
}

.agenda-pay-btn {
  font-size: 0.75rem !important;
  padding: 0.25rem 0.6rem !important;
}

.py-6 { padding-top: 1.5rem; padding-bottom: 1.5rem; }
.text-center { text-align: center; }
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
