-- ============================================================================
-- Creek View Inn — Budget & Financial Management Migration (Additive & Safe)
-- Run in Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- Connects automated Front Desk earnings with hotel expenses, category budgets,
-- recurring bills, and daily petty cash shift reconciliation.
-- ============================================================================

-- ============================================================================
-- 1. BUDGET CATEGORIES & MONTHLY TARGET CAPS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.budget_categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  monthly_limit NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (monthly_limit >= 0),
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed 6 default Nuwara Eliya boutique hotel expense categories idempotently
INSERT INTO public.budget_categories (slug, name, description, monthly_limit, sort_order)
VALUES
  ('kitchen', 'Kitchen & Groceries', 'Vegetables, meats, spices, gas cylinders & dining provisions', 120000, 1),
  ('utilities', 'Utilities', 'CEB electricity, water, SLT fiber Wi-Fi, firewood & room heaters', 45000, 2),
  ('payroll', 'Staff Salaries, Overtime & Driver Fees', 'Monthly staff pay, overtime allowances & tour driver commissions', 180000, 3),
  ('fleet', 'Vehicle Fleet', 'Fuel, servicing, repairs, tyres, revenue license & insurance', 50000, 4),
  ('housekeeping', 'Housekeeping & Maintenance', 'Linen, toiletries, cleaning supplies, plumbing & electrical fixes', 35000, 5),
  ('other', 'Taxes, Marketing & Other', 'Municipal rates, booking commissions, printing & miscellaneous', 25000, 6)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. HOTEL EXPENSES LEDGER
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.hotel_expenses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category_id UUID NULL REFERENCES public.budget_categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL,
  vendor_payee TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (payment_method IN ('Cash', 'Card', 'Bank Transfer')),
  source TEXT NOT NULL DEFAULT 'direct_payment' CHECK (source IN ('petty_cash', 'direct_payment')),
  note TEXT,
  receipt_ref TEXT,
  recorded_by TEXT NOT NULL DEFAULT 'Front Desk Officer',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hotel_expenses_date ON public.hotel_expenses (expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_hotel_expenses_category_id ON public.hotel_expenses (category_id);

-- ============================================================================
-- 3. RECURRING BILLS & FIXED OBLIGATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.recurring_bills (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  category_id UUID NULL REFERENCES public.budget_categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL,
  vendor_payee TEXT NOT NULL,
  default_amount NUMERIC(12, 2) NOT NULL CHECK (default_amount >= 0),
  frequency TEXT NOT NULL DEFAULT 'Monthly' CHECK (frequency IN ('Monthly', 'Quarterly', 'Annual')),
  due_day INT NOT NULL DEFAULT 1 CHECK (due_day >= 1 AND due_day <= 31),
  next_due_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT NOT NULL DEFAULT 'Bank Transfer' CHECK (payment_method IN ('Cash', 'Card', 'Bank Transfer')),
  last_paid_at TIMESTAMPTZ NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recurring_bills_due_date ON public.recurring_bills (next_due_date ASC);

-- ============================================================================
-- 4. PETTY CASH & SHIFT CASH RECONCILIATION
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.petty_cash_shifts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  shift_date DATE NOT NULL DEFAULT CURRENT_DATE,
  opening_float NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (opening_float >= 0),
  cash_collected NUMERIC(12, 2) NOT NULL DEFAULT 0,
  cash_expenses NUMERIC(12, 2) NOT NULL DEFAULT 0,
  expected_cash NUMERIC(12, 2) NOT NULL DEFAULT 0,
  actual_counted_cash NUMERIC(12, 2) NULL,
  variance NUMERIC(12, 2) NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_by TEXT NOT NULL DEFAULT 'Front Desk Officer',
  closed_by TEXT NULL,
  notes TEXT,
  opened_at TIMESTAMPTZ DEFAULT NOW(),
  closed_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_petty_cash_shifts_date ON public.petty_cash_shifts (shift_date DESC, opened_at DESC);

-- ============================================================================
-- 5. RLS POLICIES & REALTIME PUBLICATION
-- ============================================================================
ALTER TABLE public.budget_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.petty_cash_shifts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "Allow front desk finance operations on budget_categories" ON public.budget_categories;
  CREATE POLICY "Allow front desk finance operations on budget_categories" ON public.budget_categories FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Allow front desk finance operations on hotel_expenses" ON public.hotel_expenses;
  CREATE POLICY "Allow front desk finance operations on hotel_expenses" ON public.hotel_expenses FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Allow front desk finance operations on recurring_bills" ON public.recurring_bills;
  CREATE POLICY "Allow front desk finance operations on recurring_bills" ON public.recurring_bills FOR ALL USING (true) WITH CHECK (true);

  DROP POLICY IF EXISTS "Allow front desk finance operations on petty_cash_shifts" ON public.petty_cash_shifts;
  CREATE POLICY "Allow front desk finance operations on petty_cash_shifts" ON public.petty_cash_shifts FOR ALL USING (true) WITH CHECK (true);
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.budget_categories;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.hotel_expenses;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.recurring_bills;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.petty_cash_shifts;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
