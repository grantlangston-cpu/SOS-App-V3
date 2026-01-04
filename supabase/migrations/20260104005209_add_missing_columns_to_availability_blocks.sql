/*
  # Add Missing Columns to Availability Blocks

  1. Changes
    - Add `is_booked` column (boolean) to track booking status
    - Add `booked_by` column (text) to store booker's name
    - Add `booked_by_phone` column (text) to store booker's phone number
  
  2. Purpose
    - These columns are required by the application code to handle bookings directly on availability blocks
    - The columns were defined in the original migration but never applied to the production database
  
  3. Notes
    - Using IF NOT EXISTS to safely add columns without errors if they already exist
    - is_booked defaults to false (not booked initially)
    - booked_by and booked_by_phone are nullable (empty until someone books)
*/

DO $$
BEGIN
  -- Add is_booked column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'availability_blocks' AND column_name = 'is_booked'
  ) THEN
    ALTER TABLE availability_blocks ADD COLUMN is_booked boolean DEFAULT false NOT NULL;
  END IF;

  -- Add booked_by column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'availability_blocks' AND column_name = 'booked_by'
  ) THEN
    ALTER TABLE availability_blocks ADD COLUMN booked_by text;
  END IF;

  -- Add booked_by_phone column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'availability_blocks' AND column_name = 'booked_by_phone'
  ) THEN
    ALTER TABLE availability_blocks ADD COLUMN booked_by_phone text;
  END IF;
END $$;
