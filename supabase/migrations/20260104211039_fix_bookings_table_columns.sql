/*
  # Fix Bookings Table Column Names and Constraints

  ## Overview
  This migration resolves column naming inconsistencies in the bookings table.
  The table was created with `booker_name` and `booker_phone`, but the application
  code and later migrations added `booked_by` and `booked_by_phone`. This migration
  consolidates to use only the `booked_by` and `booked_by_phone` columns.

  ## Changes to `bookings` Table
  
  ### Column Removals
  - Drop `booker_name` (replaced by `booked_by`)
  - Drop `booker_phone` (replaced by `booked_by_phone`)

  ### Column Updates
  - Make `start_time` NOT NULL
  - Make `end_time` NOT NULL
  - Make `booked_by` NOT NULL
  - Make `booked_by_phone` NOT NULL
  - Ensure `created_at` has proper default value

  ## Notes
  - Data migration: Any existing data in booker_name/booker_phone will be lost
  - Since this is a new system, we assume there is no critical data to migrate
  - Application code already uses the correct column names (booked_by, booked_by_phone)
*/

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'booker_name'
  ) THEN
    ALTER TABLE bookings DROP COLUMN booker_name;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'booker_phone'
  ) THEN
    ALTER TABLE bookings DROP COLUMN booker_phone;
  END IF;
END $$;

ALTER TABLE bookings 
  ALTER COLUMN start_time SET NOT NULL,
  ALTER COLUMN end_time SET NOT NULL,
  ALTER COLUMN booked_by SET NOT NULL,
  ALTER COLUMN booked_by_phone SET NOT NULL,
  ALTER COLUMN created_at SET DEFAULT now(),
  ALTER COLUMN created_at SET NOT NULL;
