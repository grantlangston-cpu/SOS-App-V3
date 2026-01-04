/*
  # Update RLS Policies for Production Security

  ## Overview
  This migration replaces the permissive demo RLS policies with proper restrictive
  policies that enforce user ownership and authentication requirements.

  ## Changes Made

  1. Drop Demo Policies
    - Remove permissive "Allow all for demo" policies from offices table
    - Remove permissive "Allow all for demo" policies from availability_blocks table

  2. Offices Table - New Restrictive Policies
    - SELECT: Users can only view their own offices (auth.uid() = user_id)
    - INSERT: Users can only create offices with their own user_id
    - UPDATE: Users can only update their own offices
    - DELETE: Users can only delete their own offices

  3. Availability Blocks Table - New Restrictive Policies
    - SELECT: Users can view availability blocks for their own offices
    - INSERT: Users can create availability blocks for their own offices
    - UPDATE: Users can update availability blocks for their own offices
    - DELETE: Users can delete availability blocks for their own offices

  ## Security Notes
  - All policies check auth.uid() for authentication and ownership
  - No anonymous access is allowed
  - Users can only access data they own
  - Availability blocks inherit ownership from parent office
*/

-- Drop all existing policies
DROP POLICY IF EXISTS "Allow all for demo" ON offices;
DROP POLICY IF EXISTS "Users can view own offices" ON offices;
DROP POLICY IF EXISTS "Users can create own offices" ON offices;
DROP POLICY IF EXISTS "Users can update own offices" ON offices;
DROP POLICY IF EXISTS "Users can delete own offices" ON offices;

DROP POLICY IF EXISTS "Allow all for demo" ON availability_blocks;
DROP POLICY IF EXISTS "Users can view availability blocks for own offices" ON availability_blocks;
DROP POLICY IF EXISTS "Users can create availability blocks for own offices" ON availability_blocks;
DROP POLICY IF EXISTS "Users can update availability blocks for own offices" ON availability_blocks;
DROP POLICY IF EXISTS "Users can delete availability blocks for own offices" ON availability_blocks;

-- Create restrictive RLS policies for offices table
CREATE POLICY "Users can view own offices"
  ON offices FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own offices"
  ON offices FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own offices"
  ON offices FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own offices"
  ON offices FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create restrictive RLS policies for availability_blocks table
CREATE POLICY "Users can view availability blocks for own offices"
  ON availability_blocks FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM offices
      WHERE offices.id = availability_blocks.office_id
      AND offices.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create availability blocks for own offices"
  ON availability_blocks FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM offices
      WHERE offices.id = availability_blocks.office_id
      AND offices.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update availability blocks for own offices"
  ON availability_blocks FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM offices
      WHERE offices.id = availability_blocks.office_id
      AND offices.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM offices
      WHERE offices.id = availability_blocks.office_id
      AND offices.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete availability blocks for own offices"
  ON availability_blocks FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM offices
      WHERE offices.id = availability_blocks.office_id
      AND offices.user_id = auth.uid()
    )
  );
