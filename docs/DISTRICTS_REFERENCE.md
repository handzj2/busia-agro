# Uganda regions and districts — reference

**Reference date:** Composite administrative dataset for content mapping, aligned to
district lists commonly published for **2020–2024** (Wikipedia “Districts of Uganda”
~2020 baseline; local-government and UBOS census boundary discussions through 2024).

**Regions (4):** Central, Eastern, Northern, Western — stable geographic groupings.

**Completeness notes**

- Seed includes the majority of rural districts used for field activity and product
  logistics references.
- Late-2024 sources report approximately **135–146** district-level units when
  cities are counted separately (UBOS 2024 census boundary materials; OSM wiki).
- **Cities** (e.g. Mbale City, Gulu City) are not seeded as separate rows; use the
  parent district name for location filters unless you add city rows deliberately.
- Non-district place names (e.g. **Butiru**) are not in the canonical district table.
- Historical free-text `location` fields on activities/projects are preserved and
  are not force-mapped to district IDs.

**Corrections applied in migration**

- Added: Bugweri, Butebo, Namayingo, Bukwo, Amolatar, Bundibugyo, Ntoroko,
  Kyegegwa, Kiboga, Kyankwanzi.
- Pakwach forced to Northern region.
- Removed non-district seeds: butiru, fort-portal, buvuma-islands.

**Verification**

```sql
SELECT r.name, count(d.id) FROM regions r
LEFT JOIN districts d ON d.region_id = r.id
GROUP BY r.name ORDER BY r.name;

SELECT name, slug FROM districts ORDER BY name;
```

Extend with:

```sql
INSERT INTO districts (name, slug, region_id)
SELECT 'New District', 'new-district', id FROM regions WHERE slug = 'eastern'
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, region_id = EXCLUDED.region_id;
```
