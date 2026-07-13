# Backup, restore, and upgrade

## Backup

Run a database backup before upgrades, cluster deletion, or significant testing.

macOS/Linux:

```bash
sh scripts/backup.sh
```

Windows:

```powershell
.\scripts\backup.ps1
```

The timestamped SQL file is written to `backups/`, excluded from Git, and set to owner-only permissions on macOS/Linux. Store required backups in an organization-approved encrypted location; the script does not encrypt them.

## Restore

Restoring replaces database objects represented in the backup. Use the correct local cluster and take a current backup first.

macOS/Linux:

```bash
sh scripts/restore.sh backups/choicecraft-YYYYMMDD-HHMMSS.sql
```

Windows:

```powershell
.\scripts\restore.ps1 -BackupFile backups\choicecraft-YYYYMMDD-HHMMSS.sql
```

The application is restarted after a successful restore.

## Safe upgrade

The upgrade script verifies requirements, creates a backup, performs a fast-forward-only `git pull` when `origin` exists, rebuilds/imports the image, reapplies Kubernetes resources, waits for rollout, and runs smoke tests.

macOS/Linux:

```bash
sh scripts/upgrade.sh
```

Windows:

```powershell
.\scripts\upgrade.ps1
```

For a local source tree without a remote, set `SKIP_GIT_PULL=1` and the script upgrades from current files.

## Rollback

1. Keep the pre-upgrade SQL backup.
2. Check out the previously approved application version.
3. Set `SKIP_GIT_PULL=1` and run the upgrade script to rebuild it.
4. Restore the pre-upgrade SQL file if the database format or data changed.
5. Run the verification script and a known-answer decision test.

Database migrations are not currently present. A future schema migration must include an explicit forward and rollback procedure before release.
