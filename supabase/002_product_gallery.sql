-- Step 1: Drop the product_gallery table (not needed)
drop table if exists product_gallery cascade;

-- Step 2: Add is_visible toggle to fabric_swatches
alter table fabric_swatches
  add column if not exists is_visible boolean default true;

-- Update existing swatches to be visible by default
update fabric_swatches set is_visible = true where is_visible is null;
