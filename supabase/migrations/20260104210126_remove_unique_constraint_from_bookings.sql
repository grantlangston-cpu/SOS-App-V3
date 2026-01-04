/*
  # Remove UNIQUE Constraint from bookings.availability_block_id

  ## Overview
  This migration fixes a critical bug that prevents multiple bookings on the same availability block.
  The original schema incorrectly added a UNIQUE constraint on availability_block_id, which only allows
  one booking per availability block. This defeats the purpose of time-segmented bookings where multiple
  users should be able to book different time slots within the same availability block.

  ## Changes
  1. Drop the existing UNIQUE constraint on bookings.availability_block_id
  
  ## Impact
  - After this change, multiple bookings can be created for the same availability block
  - Each booking will still have different start_time and end_time values
  - The existing composite index on (availability_block_id, start_time, end_time) will help with overlap detection

  ## Notes
  - This fixes the "Failed to Book Slot" error that occurs when trying to book a time slot
  - The constraint name may vary, so we check the information_schema to find it dynamically
*/

DO $$
DECLARE
  constraint_name_var text;
BEGIN
  -- Find the unique constraint name on availability_block_id
  SELECT conname INTO constraint_name_var
  FROM pg_constraint
  WHERE conrelid = 'bookings'::regclass
    AND contype = 'u'  -- unique constraint
    AND array_length(conkey, 1) = 1
    AND conkey[1] = (
      SELECT attnum 
      FROM pg_attribute 
      WHERE attrelid = 'bookings'::regclass 
        AND attname = 'availability_block_id'
    );

  -- Drop the constraint if it exists
  IF constraint_name_var IS NOT NULL THEN
    EXECUTE format('ALTER TABLE bookings DROP CONSTRAINT %I', constraint_name_var);
    RAISE NOTICE 'Dropped unique constraint: %', constraint_name_var;
  ELSE
    RAISE NOTICE 'No unique constraint found on availability_block_id';
  END IF;
END $$;
