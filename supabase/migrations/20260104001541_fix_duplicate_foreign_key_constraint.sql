/*
  # Fix Duplicate Foreign Key Constraint on Offices Table

  ## Problem
  The offices.user_id column has two foreign key constraints:
  - offices_office_holder_id_fkey (old, points to office_holders table)
  - offices_user_id_fkey (correct, points to auth.users)

  ## Solution
  Drop the old constraint that references the office_holders table.

  ## Changes
  - Remove offices_office_holder_id_fkey constraint
  - Keep offices_user_id_fkey constraint pointing to auth.users(id)
*/

ALTER TABLE offices 
DROP CONSTRAINT IF EXISTS offices_office_holder_id_fkey;