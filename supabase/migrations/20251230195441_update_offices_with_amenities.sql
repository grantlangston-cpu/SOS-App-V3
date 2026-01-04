/*
  # Update Offices with Amenities and Photo Support

  ## Overview
  This migration updates the offices table to include amenity information
  and photo storage capabilities for a richer office listing experience.

  ## Changes to `offices` Table

  ### New Columns
  - `address` (text, nullable) - Physical address or room location
  - `capacity` (integer, default 1) - Number of people the office can accommodate
  - `has_table` (boolean, default false) - Whether the office has a table
  - `has_phone` (boolean, default false) - Whether the office has a phone
  - `is_private` (boolean, default false) - Whether the office is a private space
  - `photo_url` (text, nullable) - URL to office photo in Supabase Storage

  ### Modified Columns
  - `room_number` - Now nullable as some offices may only have an address

  ## Security
  - Existing RLS policies remain unchanged
  - All authenticated users can view offices (for demo purposes)

  ## Notes
  - All new fields have sensible defaults
  - Capacity defaults to 1 person
  - Amenity flags default to false
  - Migration is safe and non-destructive
*/

-- Add new columns to offices table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'offices' AND column_name = 'address'
  ) THEN
    ALTER TABLE offices ADD COLUMN address text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'offices' AND column_name = 'capacity'
  ) THEN
    ALTER TABLE offices ADD COLUMN capacity integer NOT NULL DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'offices' AND column_name = 'has_table'
  ) THEN
    ALTER TABLE offices ADD COLUMN has_table boolean NOT NULL DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'offices' AND column_name = 'has_phone'
  ) THEN
    ALTER TABLE offices ADD COLUMN has_phone boolean NOT NULL DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'offices' AND column_name = 'is_private'
  ) THEN
    ALTER TABLE offices ADD COLUMN is_private boolean NOT NULL DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'offices' AND column_name = 'photo_url'
  ) THEN
    ALTER TABLE offices ADD COLUMN photo_url text;
  END IF;
END $$;

-- Make room_number nullable as some offices may only have an address
ALTER TABLE offices ALTER COLUMN room_number DROP NOT NULL;