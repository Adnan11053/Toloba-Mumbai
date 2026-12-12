-- "Paid other way": the member paid without a screenshot (cash, bank transfer, etc.).
-- The incharge marks it; admin calls the incharge to confirm how it was paid, then approves.
-- Run once in the Supabase SQL Editor BEFORE deploying the matching app version.

alter table members add column if not exists paid_other boolean not null default false;
