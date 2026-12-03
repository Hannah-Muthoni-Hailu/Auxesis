-- Sample farms and batches (placeholder names; edit or delete freely).
-- NOT a migration (it lives outside migrations/ so it is never applied automatically). Run once if you want the sample data:  npm run db:seed:local

insert into farms (name, county, farmer, is_own_farm) values
  ('Auxesis Karatina Farm', 'Nyeri',     'Auxesis',         1),
  ('Sample Grower A',       'Kirinyaga', 'Sample farmer A', 0),
  ('Sample Grower B',       'Nakuru',    'Sample farmer B', 0),
  ('Sample Grower C',       'Kajiado',   'Sample farmer C', 0);

insert into production_batches
  (farm_id, batch_code, crop, variety, stage, planted_on, expected_harvest,
   harvested_on, market_ready_on, quantity_kg, grade, notes)
values
  ((select id from farms where name = 'Auxesis Karatina Farm'), 'AUX-KAR-001', 'English Cucumber', 'Ashley F1', 'ready_for_market',
   date('now', '-95 days'), date('now', '-95 days', '+54 days'), date('now', '-39 days'), date('now', '-37 days'), 1800, 'A', 'Sleeved and crated, available at the Marikiti stall.'),
  ((select id from farms where name = 'Auxesis Karatina Farm'), 'AUX-KAR-002', 'Red Capsicum', 'Admiral F1', 'growing',
   date('now', '-40 days'), date('now', '-40 days', '+60 days'), null, null, 900, 'A', 'Under cover, colouring expected soon.'),
  ((select id from farms where name = 'Sample Grower A'), 'AUX-SMA-001', 'Local Cucumber', 'Tokyo F1', 'grading_packing',
   date('now', '-60 days'), date('now', '-60 days', '+52 days'), date('now', '-6 days'), null, 2400, 'A/B', 'Sorting and crating at the collection point.'),
  ((select id from farms where name = 'Sample Grower A'), 'AUX-SMA-002', 'Chillies', 'Bird Eye', 'harvesting',
   date('now', '-95 days'), date('now', '-95 days', '+87 days'), null, null, 350, 'A', 'Hand-picking in progress, two pickings per week.'),
  ((select id from farms where name = 'Sample Grower C'), 'AUX-SMC-001', 'Yellow Capsicum', 'Golden Sun', 'planted',
   date('now', '-14 days'), date('now', '-14 days', '+71 days'), null, null, 750, 'A', 'Seedlings transplanted to greenhouse block 2.'),
  ((select id from farms where name = 'Sample Grower B'), 'AUX-SMB-001', 'Butternuts', 'Waltham', 'ready_for_market',
   date('now', '-115 days'), date('now', '-115 days', '+90 days'), date('now', '-23 days'), date('now', '-15 days'), 5200, 'A', 'Cured and bagged in 20kg sacks, ready for bulk wholesale.'),
  ((select id from farms where name = 'Sample Grower B'), 'AUX-SMB-002', 'Local Cucumber', 'Ashley', 'dispatched',
   date('now', '-80 days'), date('now', '-80 days', '+55 days'), date('now', '-23 days'), date('now', '-21 days'), 1600, 'B', 'Delivered to Marikiti traders last week.');

-- Stage history for the sample batches, from the dates above.
insert or ignore into batch_events (batch_id, stage, occurred_on)
select id, 'planted', planted_on from production_batches;

insert or ignore into batch_events (batch_id, stage, occurred_on)
select id, 'harvested', harvested_on from production_batches
where harvested_on is not null and stage in ('harvested','grading_packing','ready_for_market','dispatched');

insert or ignore into batch_events (batch_id, stage, occurred_on)
select id, 'ready_for_market', market_ready_on from production_batches
where market_ready_on is not null and stage in ('ready_for_market','dispatched');

insert or ignore into batch_events (batch_id, stage, occurred_on)
select id, stage, date('now') from production_batches;
