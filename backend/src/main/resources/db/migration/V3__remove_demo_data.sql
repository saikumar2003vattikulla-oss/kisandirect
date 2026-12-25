-- KisanDirect V3: Remove all static/demo seed data from V2__seed_data.sql
-- Cleans FK references (voice_logs, complaints, reviews, orders, products, farmer_profiles)
-- before deleting the exact seeded user UUIDs, preserving any real user-created accounts/data.

DELETE FROM voice_logs
WHERE user_id IN (
    '11111111-1111-1111-1111-111111111101',
    '11111111-1111-1111-1111-111111111102',
    '11111111-1111-1111-1111-111111111103',
    '11111111-1111-1111-1111-111111111104',
    '11111111-1111-1111-1111-111111111105',
    '11111111-1111-1111-1111-111111111106',
    '22222222-2222-2222-2222-222222222201',
    '33333333-3333-3333-3333-333333333301',
    '99999999-9999-9999-9999-999999999901'
);

DELETE FROM complaints
WHERE id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeee01'
   OR reporter_id IN (
    '11111111-1111-1111-1111-111111111101',
    '11111111-1111-1111-1111-111111111102',
    '11111111-1111-1111-1111-111111111103',
    '11111111-1111-1111-1111-111111111104',
    '11111111-1111-1111-1111-111111111105',
    '11111111-1111-1111-1111-111111111106',
    '22222222-2222-2222-2222-222222222201',
    '33333333-3333-3333-3333-333333333301',
    '99999999-9999-9999-9999-999999999901'
   );

DELETE FROM reviews
WHERE id IN (
    'dddddddd-dddd-dddd-dddd-dddddddddd01',
    'dddddddd-dddd-dddd-dddd-dddddddddd02',
    'dddddddd-dddd-dddd-dddd-dddddddddd03'
)
   OR farmer_id IN (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa02',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa03',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa04',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa05',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa06'
   )
   OR buyer_id IN (
    '22222222-2222-2222-2222-222222222201',
    '33333333-3333-3333-3333-333333333301'
   );

DELETE FROM orders
WHERE id IN (
    'cccccccc-cccc-cccc-cccc-cccccccccc01',
    'cccccccc-cccc-cccc-cccc-cccccccccc02',
    'cccccccc-cccc-cccc-cccc-cccccccccc03',
    'cccccccc-cccc-cccc-cccc-cccccccccc04',
    'cccccccc-cccc-cccc-cccc-cccccccccc05'
)
   OR farmer_id IN (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa02',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa03',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa04',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa05',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa06'
   )
   OR buyer_id IN (
    '22222222-2222-2222-2222-222222222201',
    '33333333-3333-3333-3333-333333333301'
   );

DELETE FROM products
WHERE farmer_id IN (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa02',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa03',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa04',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa05',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa06'
);

DELETE FROM farmer_profiles
WHERE id IN (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa02',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa03',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa04',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa05',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa06'
);

DELETE FROM users
WHERE id IN (
    '11111111-1111-1111-1111-111111111101',
    '11111111-1111-1111-1111-111111111102',
    '11111111-1111-1111-1111-111111111103',
    '11111111-1111-1111-1111-111111111104',
    '11111111-1111-1111-1111-111111111105',
    '11111111-1111-1111-1111-111111111106',
    '22222222-2222-2222-2222-222222222201',
    '33333333-3333-3333-3333-333333333301',
    '99999999-9999-9999-9999-999999999901'
);
