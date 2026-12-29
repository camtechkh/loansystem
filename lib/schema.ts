import { exec } from "./db";

export const DDL = `
CREATE TABLE IF NOT EXISTS orgs (
  id serial PRIMARY KEY,
  name text NOT NULL,
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  telegram text NOT NULL DEFAULT '',
  logo text NOT NULL DEFAULT '',
  mode text NOT NULL DEFAULT 'multi',
  agent_mode text NOT NULL DEFAULT 'agents',
  font text NOT NULL DEFAULT 'Kantumruy Pro',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS branches (
  id serial PRIMARY KEY,
  org_id int NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  name text NOT NULL,
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  org_id int NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  branch_id int REFERENCES branches(id) ON DELETE SET NULL,
  username text NOT NULL UNIQUE,
  pass_hash text NOT NULL,
  name text NOT NULL,
  role text NOT NULL DEFAULT 'agent',
  phone text NOT NULL DEFAULT '',
  photo text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS customers (
  id serial PRIMARY KEY,
  org_id int NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  branch_id int REFERENCES branches(id) ON DELETE SET NULL,
  agent_id int REFERENCES users(id) ON DELETE SET NULL,
  name text NOT NULL,
  gender text NOT NULL DEFAULT '',
  dob text NOT NULL DEFAULT '',
  id_no text NOT NULL DEFAULT '',
  id_date text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  photo text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS loans (
  id serial PRIMARY KEY,
  org_id int NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  branch_id int REFERENCES branches(id) ON DELETE SET NULL,
  agent_id int REFERENCES users(id) ON DELETE SET NULL,
  customer_id int NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  code text NOT NULL DEFAULT '',
  principal double precision NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  rate double precision NOT NULL DEFAULT 0,
  rate_type text NOT NULL DEFAULT 'monthly',
  term int NOT NULL,
  term_unit text NOT NULL DEFAULT 'month',
  start_date text NOT NULL,
  loan_type text NOT NULL DEFAULT 'fixed',
  freq text NOT NULL DEFAULT 'monthly',
  day_rule text NOT NULL DEFAULT 'none',
  adm_type text NOT NULL DEFAULT '',
  adm_val double precision NOT NULL DEFAULT 0,
  col_type text NOT NULL DEFAULT '',
  col_val double precision NOT NULL DEFAULT 0,
  fee_mode text NOT NULL DEFAULT 'included',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS payments (
  id serial PRIMARY KEY,
  org_id int NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  branch_id int REFERENCES branches(id) ON DELETE SET NULL,
  agent_id int REFERENCES users(id) ON DELETE SET NULL,
  loan_id int NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  customer_id int NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  pay_date text NOT NULL,
  inst_nos int[] NOT NULL DEFAULT '{}',
  kind text NOT NULL DEFAULT 'regular',
  principal double precision NOT NULL DEFAULT 0,
  interest double precision NOT NULL DEFAULT 0,
  fee double precision NOT NULL DEFAULT 0,
  discount double precision NOT NULL DEFAULT 0,
  receiver text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  created_by int,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS holidays (
  id serial PRIMARY KEY,
  org_id int NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  hdate text NOT NULL,
  name text NOT NULL DEFAULT '',
  UNIQUE (org_id, hdate)
);
CREATE INDEX IF NOT EXISTS idx_loans_org ON loans(org_id);
CREATE INDEX IF NOT EXISTS idx_pay_org ON payments(org_id, pay_date);
CREATE INDEX IF NOT EXISTS idx_pay_loan ON payments(loan_id);
CREATE INDEX IF NOT EXISTS idx_cust_org ON customers(org_id)
`;

const MIGRATE = `
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS theme text NOT NULL DEFAULT 'ocean';
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS tg_token text NOT NULL DEFAULT '';
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS tg_chat text NOT NULL DEFAULT '';
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS tg_on_loan boolean NOT NULL DEFAULT true;
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS tg_on_pay boolean NOT NULL DEFAULT true;
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS tg_daily boolean NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_on boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS tx (
  id serial PRIMARY KEY,
  org_id int NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  branch_id int REFERENCES branches(id) ON DELETE SET NULL,
  tx_date text NOT NULL,
  kind text NOT NULL,
  category text NOT NULL DEFAULT '',
  amount double precision NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  note text NOT NULL DEFAULT '',
  by_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tx_org ON tx(org_id, tx_date);
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false;
ALTER TABLE branches ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false;
`;

declare global { var __schemaReady: Promise<void> | undefined }

/** បង្កើតតារាងប្រសិនបើមិនទាន់មាន (ដំណើរការម្ដងក្នុងមួយ instance) */
export function ensureSchema() {
  if (!globalThis.__schemaReady) {
    globalThis.__schemaReady = exec(DDL + ";\n" + MIGRATE).catch((e) => {
      globalThis.__schemaReady = undefined;
      throw e;
    });
  }
  return globalThis.__schemaReady;
}
