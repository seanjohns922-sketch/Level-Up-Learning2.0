-- Street Tree: a free street piece (Level 1 in the build picker's Street tab) that smart streets plant along new
-- roads. Additive catalogue only: its three upgrades, XP purchases through the existing
-- purchase_economy_item_secure; no functions, grants or other rows change. Generated from
-- lib/world3d/premium-homes.ts (checked by scripts/city-life-set2-audit.mjs). 3 rows.
-- Rollback: delete from public.economy_items where item_key ~ '^central_world_street_upgrade_street_tree_[234]$';
begin;
insert into public.economy_items (item_key, name, description, category, realm_id, rarity, price, icon, accent, active, purchasable, discoverable, sort_order, metadata) values
('central_world_street_upgrade_street_tree_2', 'Street Tree: Shady Tree', 'Upgrades every Street Tree you place to level 2: Shady Tree.', 'decoration', null, 'rare', 100, 'trees', '#6f9e45', true, true, true, 902, '{"marketplaceCategory":"home_upgrades","marketplaceHidden":true,"premiumHome":"street_tree","premiumHomeLevel":2}'::jsonb),
('central_world_street_upgrade_street_tree_3', 'Street Tree: Blossom & Guard', 'Upgrades every Street Tree you place to level 3: Blossom & Guard.', 'decoration', null, 'epic', 200, 'trees', '#6f9e45', true, true, true, 903, '{"marketplaceCategory":"home_upgrades","marketplaceHidden":true,"premiumHome":"street_tree","premiumHomeLevel":3}'::jsonb),
('central_world_street_upgrade_street_tree_4', 'Street Tree: Fairy Lights', 'Upgrades every Street Tree you place to level 4: Fairy Lights.', 'decoration', null, 'legendary', 400, 'trees', '#6f9e45', true, true, true, 904, '{"marketplaceCategory":"home_upgrades","marketplaceHidden":true,"premiumHome":"street_tree","premiumHomeLevel":4}'::jsonb)
on conflict (item_key) do nothing;
commit;
