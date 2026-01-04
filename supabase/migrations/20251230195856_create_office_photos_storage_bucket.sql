-- Create Office Photos Storage Bucket
--
-- Overview:
-- This migration creates a storage bucket for office photos with public read access
-- and authenticated write access.

-- Create the storage bucket for office photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('office-photos', 'office-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public to view photos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public can view office photos'
  ) THEN
    CREATE POLICY "Public can view office photos"
    ON storage.objects FOR SELECT
    TO public
    USING (bucket_id = 'office-photos');
  END IF;
END $$;

-- Allow authenticated users to upload photos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated users can upload office photos'
  ) THEN
    CREATE POLICY "Authenticated users can upload office photos"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'office-photos');
  END IF;
END $$;

-- Allow users to update their own photos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can update own office photos'
  ) THEN
    CREATE POLICY "Users can update own office photos"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (bucket_id = 'office-photos');
  END IF;
END $$;

-- Allow users to delete their own photos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can delete own office photos'
  ) THEN
    CREATE POLICY "Users can delete own office photos"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (bucket_id = 'office-photos');
  END IF;
END $$;