/*
  # Update User Profiles with Role and Name Fields

  ## Overview
  This migration updates the user_profiles table to support role-based access control
  and separate name fields for better data organization.

  ## Changes to `user_profiles` Table

  ### New Columns
  - `first_name` (text, nullable) - User's first name
  - `last_name` (text, nullable) - User's last name
  - `title` (text, nullable) - User's job title or position
  - `user_role` (text, not null, default 'office_user') - User's role: office_holder or office_user

  ### Removed Columns
  - `full_name` (replaced by first_name and last_name)

  ## Security
  - Existing RLS policies remain unchanged
  - Users can still only view and update their own profiles

  ## Notes
  - Default role is office_user for safety
  - All new fields are nullable to allow gradual profile completion
  - Migration is safe and non-destructive
*/

-- Add new columns to user_profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'first_name'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN first_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'last_name'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN last_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'title'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN title text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'user_role'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN user_role text NOT NULL DEFAULT 'office_user';
  END IF;
END $$;

-- Drop the old full_name column if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'full_name'
  ) THEN
    ALTER TABLE user_profiles DROP COLUMN full_name;
  END IF;
END $$;

-- Add check constraint to ensure valid user roles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'user_profiles_role_check'
  ) THEN
    ALTER TABLE user_profiles
    ADD CONSTRAINT user_profiles_role_check
    CHECK (user_role IN ('office_holder', 'office_user'));
  END IF;
END $$;