# DB Migration Spec Template

````markdown
# Migration: [name]

**Date:** YYYY-MM-DD  
**Author:** ...

## Purpose

...

## Up

```sql
-- CREATE / ALTER ...
```
````

## Down (rollback)

```sql

```

## Indexes

...

## Data backfill

...

## Affected services

...

## Testing

- [ ] Migration runs on staging
- [ ] Rollback tested

```

Update `wiki/architecture/database-schema.md` after merge.
```
