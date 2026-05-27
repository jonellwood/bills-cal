import { computed, ref } from 'vue';
import { supabase } from '../supabase';

const bills = ref([]);
const loading = ref(false);
const error = ref('');
const initialized = ref(false);

const DEFAULT_BILLS = [
  // May 2026 (Historical & Paid/Unpaid)
  {
    id: 'seed-may-rent',
    title: 'Monthly Rent',
    amount: 1800.00,
    category: 'Rent / Mortgage',
    start: '2026-05-01T12:00:00.000Z',
    end: '2026-05-01T12:30:00.000Z',
    status: 'paid',
    pay_url: 'https://www.rentcafe.com',
    notes: 'Confirm transaction clearance on resident portal'
  },
  {
    id: 'seed-may-electric',
    title: 'Electric Bill (Duke)',
    amount: 142.50,
    category: 'Utilities',
    start: '2026-05-12T12:00:00.000Z',
    end: '2026-05-12T12:30:00.000Z',
    status: 'paid',
    pay_url: 'https://www.duke-energy.com',
    notes: 'Duke Energy account #99831-28'
  },
  {
    id: 'seed-may-netflix',
    title: 'Netflix Standard',
    amount: 15.49,
    category: 'Subscriptions',
    start: '2026-05-18T12:00:00.000Z',
    end: '2026-05-18T12:30:00.000Z',
    status: 'paid',
    pay_url: 'https://www.netflix.com/youraccount',
    notes: 'Auto-draft from primary checking'
  },
  {
    id: 'seed-may-gym',
    title: 'OrangeTheory Fitness',
    amount: 79.00,
    category: 'Subscriptions',
    start: '2026-05-20T12:00:00.000Z',
    end: '2026-05-20T12:30:00.000Z',
    status: 'paid',
    pay_url: 'https://www.orangetheory.com',
    notes: 'Hanahan location monthly membership'
  },
  {
    id: 'seed-may-carloan',
    title: 'Auto Loan Payment',
    amount: 320.00,
    category: 'Loans',
    start: '2026-05-25T12:00:00.000Z',
    end: '2026-05-25T12:30:00.000Z',
    status: 'paid',
    pay_url: 'https://www.chase.com/personal/auto-loans',
    notes: 'Chase Auto Finance installment #18/60'
  },
  {
    id: 'seed-may-cc',
    title: 'Chase Sapphire Card',
    amount: 210.35,
    category: 'Credit Card',
    start: '2026-05-28T12:00:00.000Z',
    end: '2026-05-28T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.chase.com',
    notes: 'Statement balance due'
  },
  // June 2026 (Upcoming & Unpaid)
  {
    id: 'seed-june-rent',
    title: 'Monthly Rent',
    amount: 1800.00,
    category: 'Rent / Mortgage',
    start: '2026-06-01T12:00:00.000Z',
    end: '2026-06-01T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.rentcafe.com',
    notes: 'Rent due first of the month'
  },
  {
    id: 'seed-june-internet',
    title: 'Xfinity Internet',
    amount: 79.99,
    category: 'Utilities',
    start: '2026-06-05T12:00:00.000Z',
    end: '2026-06-05T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.xfinity.com',
    notes: 'Gigabit Plan auto-pay'
  },
  {
    id: 'seed-june-electric',
    title: 'Electric Bill (Duke)',
    amount: 155.20,
    category: 'Utilities',
    start: '2026-06-12T12:00:00.000Z',
    end: '2026-06-12T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.duke-energy.com',
    notes: 'Higher estimated summer cooling costs'
  },
  {
    id: 'seed-june-netflix',
    title: 'Netflix Standard',
    amount: 15.49,
    category: 'Subscriptions',
    start: '2026-06-18T12:00:00.000Z',
    end: '2026-06-18T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.netflix.com/youraccount',
    notes: 'Auto-draft'
  },
  {
    id: 'seed-june-gym',
    title: 'OrangeTheory Fitness',
    amount: 79.00,
    category: 'Subscriptions',
    start: '2026-06-20T12:00:00.000Z',
    end: '2026-06-20T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.orangetheory.com',
    notes: ' Hanahan membership fee'
  },
  {
    id: 'seed-june-carloan',
    title: 'Auto Loan Payment',
    amount: 320.00,
    category: 'Loans',
    start: '2026-06-25T12:00:00.000Z',
    end: '2026-06-25T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.chase.com/personal/auto-loans',
    notes: 'Chase Auto Finance installment #19/60'
  },
  {
    id: 'seed-june-insurance',
    title: 'GEICO Auto Insurance',
    amount: 125.40,
    category: 'Insurance',
    start: '2026-06-28T12:00:00.000Z',
    end: '2026-06-28T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.geico.com',
    notes: 'Semi-annual premium schedule auto-payment'
  },
  // July 2026
  {
    id: 'seed-july-rent',
    title: 'Monthly Rent',
    amount: 1800.00,
    category: 'Rent / Mortgage',
    start: '2026-07-01T12:00:00.000Z',
    end: '2026-07-01T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.rentcafe.com',
    notes: ''
  },
  {
    id: 'seed-july-internet',
    title: 'Xfinity Internet',
    amount: 79.99,
    category: 'Utilities',
    start: '2026-07-05T12:00:00.000Z',
    end: '2026-07-05T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.xfinity.com',
    notes: ''
  },
  {
    id: 'seed-july-electric',
    title: 'Electric Bill (Duke)',
    amount: 168.45,
    category: 'Utilities',
    start: '2026-07-12T12:00:00.000Z',
    end: '2026-07-12T12:30:00.000Z',
    status: 'unpaid',
    pay_url: 'https://www.duke-energy.com',
    notes: ''
  }
];

async function seedDatabaseIfEmpty() {
  try {
    const { data, error: fetchErr } = await supabase.from('bills').select('id').limit(1);
    if (fetchErr) throw fetchErr;

    if (!data || data.length === 0) {
      console.log('Database is empty. Seeding default bill tracker entries...');
      const { error: seedErr } = await supabase.from('bills').insert(DEFAULT_BILLS);
      if (seedErr) throw seedErr;
      console.log('Successfully seeded database with May/June/July 2026 sample bills.');
    }
  } catch (err) {
    console.error('Failed to auto-seed database:', err.message);
  }
}

async function loadBills() {
  loading.value = true;
  error.value = '';

  try {
    // Check if we need to auto-seed
    await seedDatabaseIfEmpty();

    const { data, error: selectErr } = await supabase
      .from('bills')
      .select('*')
      .order('start', { ascending: true });

    if (selectErr) throw selectErr;

    bills.value = data || [];
    initialized.value = true;
  } catch (err) {
    console.error('Error fetching bills from Supabase:', err);
    error.value = err.message || 'Failed to connect to the bills database.';
  } finally {
    loading.value = false;
  }
}

async function upsertBill(bill) {
  loading.value = true;
  error.value = '';
  try {
    const formattedBill = {
      id: bill.id,
      title: bill.title.trim(),
      amount: parseFloat(bill.amount) || 0.00,
      category: bill.category,
      start: bill.start,
      end: bill.end,
      status: bill.status || 'unpaid',
      pay_url: bill.pay_url ? bill.pay_url.trim() : null,
      notes: bill.notes ? bill.notes.trim() : null
    };

    const { error: upsertErr } = await supabase
      .from('bills')
      .upsert([formattedBill]);

    if (upsertErr) throw upsertErr;

    // Refresh state locally
    const index = bills.value.findIndex(item => item.id === bill.id);
    if (index >= 0) {
      bills.value[index] = formattedBill;
    } else {
      bills.value.push(formattedBill);
    }
  } catch (err) {
    console.error('Error saving bill to Supabase:', err);
    error.value = err.message || 'Failed to save bill.';
    throw err;
  } finally {
    loading.value = false;
  }
}

async function removeBill(id) {
  loading.value = true;
  error.value = '';
  try {
    const { error: deleteErr } = await supabase
      .from('bills')
      .delete()
      .eq('id', id);

    if (deleteErr) throw deleteErr;

    // Remove locally
    const index = bills.value.findIndex(item => item.id === id);
    if (index >= 0) {
      bills.value.splice(index, 1);
    }
  } catch (err) {
    console.error('Error deleting bill in Supabase:', err);
    error.value = err.message || 'Failed to delete bill.';
    throw err;
  } finally {
    loading.value = false;
  }
}

async function replaceBills(nextBills) {
  loading.value = true;
  error.value = '';
  try {
    const formattedBills = nextBills.map(bill => ({
      id: bill.id,
      title: bill.title.trim(),
      amount: parseFloat(bill.amount) || 0.00,
      category: bill.category,
      start: bill.start,
      end: bill.end,
      status: bill.status || 'unpaid',
      pay_url: bill.pay_url ? bill.pay_url.trim() : null,
      notes: bill.notes ? bill.notes.trim() : null
    }));

    const { error: upsertErr } = await supabase
      .from('bills')
      .upsert(formattedBills);

    if (upsertErr) throw upsertErr;

    // Refresh local lists
    await loadBills();
  } catch (err) {
    console.error('Error batch upserting bills in Supabase:', err);
    error.value = err.message || 'Failed to batch save bills.';
    throw err;
  } finally {
    loading.value = false;
  }
}

async function togglePaidStatus(id) {
  const index = bills.value.findIndex(item => item.id === id);
  if (index < 0) return;

  const currentBill = bills.value[index];
  const nextStatus = currentBill.status === 'paid' ? 'unpaid' : 'paid';

  // Optimistic update
  const originalStatus = currentBill.status;
  currentBill.status = nextStatus;

  try {
    const { error: updateErr } = await supabase
      .from('bills')
      .update({ status: nextStatus })
      .eq('id', id);

    if (updateErr) throw updateErr;
  } catch (err) {
    console.error('Failed to toggle paid status in Supabase. Rolling back.', err);
    // Rollback
    currentBill.status = originalStatus;
    error.value = 'Failed to update payment status.';
  }
}

const sortedBills = computed(() => {
  return [...bills.value].sort((a, b) => new Date(a.start) - new Date(b.start));
});

export function useBills() {
  return {
    bills,
    sortedBills,
    loading,
    error,
    loadBills,
    upsertBill,
    removeBill,
    replaceBills,
    togglePaidStatus
  };
}
