-- Runs once, the first time the Docker volume is created.
-- A separate database for automated tests so tests never wipe your dev data.
CREATE DATABASE shop_test OWNER shop;
