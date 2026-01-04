/*
  # Add updated_at column to offices table

  ## Overview
  This migration adds the missing `updated_at` column to the `offices` table.
  This column is required for tracking when office details are last modified.

  ## Changes to `offices` Table

  ### New Columns
  - `updated_at` (timestamptz, default now()) - Timestamp tracking last update to office details

  ## Notes
  - Uses IF NOT EXISTS pattern to ensure safe migration
  - Sets default value to now() for existing records
  - Non-destructive migration
*/

-- Add updated_at column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'offices' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE offices ADD COLUMN updated_at timestamptz DEFAULT now() NOT NULL;
  END IF;
END $$;
