-- KisanDirect V2 Seed Data (Andhra Pradesh & Telangana)
-- Demo login OTP in dev mode: 123456
-- Demo accounts:
--   Farmer 1: +919848011111 (Ramesh Reddy, Medchal/Hyderabad)
--   Farmer 2: +919848022222 (Lakshmi Devi, Tenali/Guntur)
--   Farmer 3: +919848033333 (Venkatesh Naidu, Vijayawada)
--   Farmer 4: +919848044444 (Suresh Goud, Warangal)
--   Farmer 5: +919848055555 (Anitha Rao, Kurnool)
--   End User: +919000011111 (Priya Sharma, Hyderabad)
--   Retailer: +919000022222 (Balaji Fresh Mart, Hyderabad)
--   Admin:    +919999900000 (KisanDirect Admin)

INSERT INTO users (id, phone, full_name, role, preferred_language, latitude, longitude, location, address) VALUES
('11111111-1111-1111-1111-111111111101', '+919848011111', 'Ramesh Reddy',      'FARMER',   'te', 17.6297, 78.4814, ST_SetSRID(ST_MakePoint(78.4814, 17.6297), 4326), 'Medchal Farm Road, Medchal-Malkajgiri, Telangana'),
('11111111-1111-1111-1111-111111111102', '+919848022222', 'Lakshmi Devi',      'FARMER',   'te', 16.2428, 80.6400, ST_SetSRID(ST_MakePoint(80.6400, 16.2428), 4326), 'Angalakuduru Road, Tenali, Guntur, AP'),
('11111111-1111-1111-1111-111111111103', '+919848033333', 'Venkatesh Naidu',   'FARMER',   'te', 16.5062, 80.6480, ST_SetSRID(ST_MakePoint(80.6480, 16.5062), 4326), 'Kankipadu Canal Road, Vijayawada, AP'),
('11111111-1111-1111-1111-111111111104', '+919848044444', 'Suresh Goud',       'FARMER',   'te', 17.9689, 79.5941, ST_SetSRID(ST_MakePoint(79.5941, 17.9689), 4326), 'Enumamula Agri Lane, Warangal, Telangana'),
('11111111-1111-1111-1111-111111111105', '+919848055555', 'Anitha Rao',        'FARMER',   'ta', 15.8281, 78.0373, ST_SetSRID(ST_MakePoint(78.0373, 15.8281), 4326), 'Nandyal Highway Farm, Kurnool, AP'),
('11111111-1111-1111-1111-111111111106', '+919848066666', 'Kavitha Murthy',    'FARMER',   'ta', 17.3457, 78.5522, ST_SetSRID(ST_MakePoint(78.5522, 17.3457), 4326), 'LB Nagar Outer Farm, Ranga Reddy, Telangana'),
('22222222-2222-2222-2222-222222222201', '+919000011111', 'Priya Sharma',      'END_USER', 'en', 17.3850, 78.4867, ST_SetSRID(ST_MakePoint(78.4867, 17.3850), 4326), 'Banjara Hills Road No 12, Hyderabad, Telangana'),
('33333333-3333-3333-3333-333333333301', '+919000022222', 'Balaji Fresh Mart', 'RETAILER', 'en', 17.4401, 78.3489, ST_SetSRID(ST_MakePoint(78.3489, 17.4401), 4326), 'Gachibowli Market Complex, Hyderabad, Telangana'),
('99999999-9999-9999-9999-999999999901', '+919999900000', 'KisanDirect Admin', 'ADMIN',    'en', 17.3850, 78.4867, ST_SetSRID(ST_MakePoint(78.4867, 17.3850), 4326), 'KisanDirect HQ, Hyderabad, Telangana')
ON CONFLICT (phone) DO NOTHING;

INSERT INTO farmer_profiles (id, user_id, farm_name, village, district, state, verification_status, verified_at, verified_by, average_rating, review_count) VALUES
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01', '11111111-1111-1111-1111-111111111101', 'Sri Sai Organic Farm',     'Medchal',    'Medchal-Malkajgiri', 'Telangana',      'VERIFIED', NOW(), '99999999-9999-9999-9999-999999999901', 4.80, 2),
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa02', '11111111-1111-1111-1111-111111111102', 'Lakshmi Green Acres',      'Tenali',     'Guntur',             'Andhra Pradesh', 'VERIFIED', NOW(), '99999999-9999-9999-9999-999999999901', 4.70, 1),
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa03', '11111111-1111-1111-1111-111111111103', 'Krishna Valley Produce',   'Kankipadu',  'NTR',                'Andhra Pradesh', 'VERIFIED', NOW(), '99999999-9999-9999-9999-999999999901', 4.50, 1),
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa04', '11111111-1111-1111-1111-111111111104', 'Kakatiya Millet Farms',    'Enumamula',  'Warangal',           'Telangana',      'VERIFIED', NOW(), '99999999-9999-9999-9999-999999999901', 4.60, 0),
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa05', '11111111-1111-1111-1111-111111111105', 'Rayalaseema Harvest Hub',  'Nandyal Rd', 'Kurnool',            'Andhra Pradesh', 'PENDING',  NULL,  NULL,                                   0.00, 0),
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa06', '11111111-1111-1111-1111-111111111106', 'Musi Greens Collective',   'Hayathnagar','Ranga Reddy',        'Telangana',      'VERIFIED', NOW(), '99999999-9999-9999-9999-999999999901', 4.90, 1)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO products (
    id, farmer_id, crop_name_en, crop_name_te, crop_name_ta, category, description,
    retail_price, unit, wholesale_price, wholesale_moq, available_quantity,
    image_urls, status, is_voice_draft, latitude, longitude, location, village, district
) VALUES
('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb01', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
 'Country Tomatoes', 'నాటు టమాటాలు', 'நாட்டுத் தக்காளி', 'VEGETABLES',
 'Fresh morning-picked chemical-free country tomatoes directly from Medchal black soil beds.',
 32.00, 'KG', 24.00, 25.00, 450.00,
 '["https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 17.6297, 78.4814, ST_SetSRID(ST_MakePoint(78.4814, 17.6297), 4326), 'Medchal', 'Medchal-Malkajgiri'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb02', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa06',
 'Fresh Spinach (Palak)', 'పాలకూర', 'பசலைக்கீரை', 'VEGETABLES',
 'Hydro-clean morning harvest spinach bundles tied fresh at dawn.',
 20.00, 'BUNDLE', 14.00, 30.00, 200.00,
 '["https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 17.3457, 78.5522, ST_SetSRID(ST_MakePoint(78.5522, 17.3457), 4326), 'Hayathnagar', 'Ranga Reddy'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb03', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
 'Green Chillies', 'పచ్చి మిర్చి', 'பச்சை மிளகாய்', 'VEGETABLES',
 'Spicy Guntur-seed green chillies grown naturally with drip irrigation.',
 55.00, 'KG', 42.00, 20.00, 180.00,
 '["https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 17.6297, 78.4814, ST_SetSRID(ST_MakePoint(78.4814, 17.6297), 4326), 'Medchal', 'Medchal-Malkajgiri'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb04', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa06',
 'Farm Brinjal (Purple)', 'వంకాయ', 'கத்தரிக்காய்', 'VEGETABLES',
 'Tender seedless purple brinjals ideal for gutti vankaya and daily cooking.',
 38.00, 'KG', 29.00, 25.00, 260.00,
 '["https://images.unsplash.com/photo-1615484477778-ca3b77940c25?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 17.3457, 78.5522, ST_SetSRID(ST_MakePoint(78.5522, 17.3457), 4326), 'Hayathnagar', 'Ranga Reddy'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb05', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa02',
 'Toor Dal (Red Gram)', 'కంది పప్పు', 'துவரம் பருப்பு', 'PULSES',
 'Unpolished sun-dried Tenali red gram dal rich in protein and natural aroma.',
 142.00, 'KG', 124.00, 50.00, 800.00,
 '["https://images.unsplash.com/photo-1585996746458-6a79e3e94851?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 16.2428, 80.6400, ST_SetSRID(ST_MakePoint(80.6400, 16.2428), 4326), 'Tenali', 'Guntur'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb06', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa02',
 'Guntur Teja Red Chillies', 'గుంటూరు ఎండు మిర్చి', 'குண்டூர் சிவப்பு மிளகாய்', 'OTHERS',
 'Sun-cured premium stemless Teja dry red chillies from Guntur belt.',
 240.00, 'KG', 205.00, 25.00, 320.00,
 '["https://images.unsplash.com/photo-1583119022894-919a68a3d0e3?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 16.2428, 80.6400, ST_SetSRID(ST_MakePoint(80.6400, 16.2428), 4326), 'Tenali', 'Guntur'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb07', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa03',
 'Sona Masoori Rice (Old)', 'సోనా మసూరి బియ్యం', 'சோனா மசூரி அரிசி', 'GRAINS',
 '12-month aged Krishna delta Sona Masoori rice. Soft, aromatic, low GI.',
 62.00, 'KG', 5400.00, 1.00, 1200.00,
 '["https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 16.5062, 80.6480, ST_SetSRID(ST_MakePoint(80.6480, 16.5062), 4326), 'Kankipadu', 'NTR'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb08', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa03',
 'Farm Fresh Bananas (Robusta)', 'అరటి పండ్లు', 'வாழைப்பழம்', 'OTHERS',
 'Naturally ripened carbide-free Robusta bananas sold by the dozen.',
 50.00, 'DOZEN', 38.00, 15.00, 140.00,
 '["https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 16.5062, 80.6480, ST_SetSRID(ST_MakePoint(80.6480, 16.5062), 4326), 'Kankipadu', 'NTR'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb09', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa04',
 'Foxtail Millet (Korralu)', 'కొర్రలు', 'தினை', 'GRAINS',
 'Stone-cleaned rain-fed Warangal foxtail millet straight from harvest.',
 95.00, 'KG', 78.00, 30.00, 500.00,
 '["https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 17.9689, 79.5941, ST_SetSRID(ST_MakePoint(79.5941, 17.9689), 4326), 'Enumamula', 'Warangal'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb10', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa04',
 'Green Moong Dal (Whole)', 'పెసలు', 'பச்சை பயறு', 'PULSES',
 'Freshly threshed whole green gram with zero polish or chemicals.',
 118.00, 'KG', 102.00, 40.00, 360.00,
 '["https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 17.9689, 79.5941, ST_SetSRID(ST_MakePoint(79.5941, 17.9689), 4326), 'Enumamula', 'Warangal'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb11', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa05',
 'Kurnool Red Onions', 'ఉల్లిపాయలు', 'வெங்காயம்', 'VEGETABLES',
 'Firm sun-cured red onions with long shelf life, harvested this week.',
 36.00, 'KG', 28.00, 50.00, 900.00,
 '["https://images.unsplash.com/photo-1518977956812-cd3dbadaaf31?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 15.8281, 78.0373, ST_SetSRID(ST_MakePoint(78.0373, 15.8281), 4326), 'Nandyal Rd', 'Kurnool'),

('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb12', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
 'Fresh Coriander (Kothimeera)', 'కొత్తిమీర', 'கொத்தமல்லி', 'VEGETABLES',
 'Aromatic morning-harvested coriander bunches from Medchal.',
 15.00, 'BUNDLE', 10.00, 40.00, 300.00,
 '["https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=70"]'::jsonb,
 'ACTIVE', FALSE, 17.6297, 78.4814, ST_SetSRID(ST_MakePoint(78.4814, 17.6297), 4326), 'Medchal', 'Medchal-Malkajgiri')
ON CONFLICT (id) DO NOTHING;

-- Completed orders to demonstrate verified reviews
INSERT INTO orders (
    id, order_number, product_id, buyer_id, farmer_id, order_tier, fulfillment_type,
    quantity, unit_price, total_amount, payment_status, payment_reference, status,
    delivery_address, delivery_latitude, delivery_longitude, notes
) VALUES
('cccccccc-cccc-cccc-cccc-cccccccccc01', 'KD-2026-1001',
 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb01', '22222222-2222-2222-2222-222222222201', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
 'RETAIL', 'DELIVERY', 5.00, 32.00, 160.00, 'PAID', 'pay_mock_1001', 'COMPLETED',
 'Banjara Hills Road No 12, Hyderabad', 17.3850, 78.4867, 'Morning delivery preferred'),

('cccccccc-cccc-cccc-cccc-cccccccccc02', 'KD-2026-1002',
 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb02', '22222222-2222-2222-2222-222222222201', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa06',
 'RETAIL', 'FARM_PICKUP', 4.00, 20.00, 80.00, 'PAID', 'pay_mock_1002', 'COMPLETED',
 'Farm pickup at Hayathnagar', 17.3457, 78.5522, 'Picking up at 7 AM'),

('cccccccc-cccc-cccc-cccc-cccccccccc03', 'KD-2026-1003',
 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb03', '33333333-3333-3333-3333-333333333301', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
 'WHOLESALE', 'DELIVERY', 25.00, 42.00, 1050.00, 'PAID', 'pay_mock_1003', 'COMPLETED',
 'Gachibowli Market Complex, Hyderabad', 17.4401, 78.3489, 'Unload at gate 2'),

('cccccccc-cccc-cccc-cccc-cccccccccc04', 'KD-2026-1004',
 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb05', '22222222-2222-2222-2222-222222222201', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa02',
 'RETAIL', 'DELIVERY', 3.00, 142.00, 426.00, 'PAID', 'pay_mock_1004', 'COMPLETED',
 'Banjara Hills Road No 12, Hyderabad', 17.3850, 78.4867, 'Leave at reception'),

('cccccccc-cccc-cccc-cccc-cccccccccc05', 'KD-2026-1005',
 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb01', '33333333-3333-3333-3333-333333333301', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01',
 'WHOLESALE', 'DELIVERY', 40.00, 24.00, 960.00, 'PENDING', 'pay_mock_1005', 'CONFIRMED',
 'Gachibowli Market Complex, Hyderabad', 17.4401, 78.3489, 'Pack in crates')
ON CONFLICT (order_number) DO NOTHING;

INSERT INTO reviews (id, order_id, product_id, farmer_id, buyer_id, rating, comment, image_urls, is_visible) VALUES
('dddddddd-dddd-dddd-dddd-dddddddddd01', 'cccccccc-cccc-cccc-cccc-cccccccccc01', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb01', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01', '22222222-2222-2222-2222-222222222201', 5, 'Very fresh country tomatoes, lasted a full week and tasted amazing!', '[]'::jsonb, TRUE),
('dddddddd-dddd-dddd-dddd-dddddddddd02', 'cccccccc-cccc-cccc-cccc-cccccccccc03', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb03', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa01', '33333333-3333-3333-3333-333333333301', 5, 'Consistent quality for our store. Zero damaged crates.', '[]'::jsonb, TRUE),
('dddddddd-dddd-dddd-dddd-dddddddddd03', 'cccccccc-cccc-cccc-cccc-cccccccccc02', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb02', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaa06', '22222222-2222-2222-2222-222222222201', 5, 'Crisp clean spinach, super easy pickup with Google Maps pin.', '[]'::jsonb, TRUE)
ON CONFLICT (order_id) DO NOTHING;

INSERT INTO complaints (id, reporter_id, order_id, product_id, subject, description, status) VALUES
('eeeeeeee-eeee-eeee-eeee-eeeeeeeeee01', '22222222-2222-2222-2222-222222222201', 'cccccccc-cccc-cccc-cccc-cccccccccc04', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbb05',
 'Slight delay in courier handoff', 'Order arrived 1 day after expected date, quality was good though.', 'OPEN')
ON CONFLICT (id) DO NOTHING;
