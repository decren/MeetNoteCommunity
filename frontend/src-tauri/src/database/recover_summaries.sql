-- Called only during single-instance startup, before any new local tasks exist.
UPDATE summary_processes
SET status = CASE WHEN COALESCE(result, result_backup) IS NULL THEN 'cancelled' ELSE 'completed' END,
    result = COALESCE(result, result_backup),
    end_time = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    error = NULL
WHERE lower(status) = 'pending';
