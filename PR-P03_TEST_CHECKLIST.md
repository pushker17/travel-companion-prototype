# PR-P03 — Acceptance & preservation checklist

Use synthetic records in local/staging browser first. Do not delete or change real records for acceptance; confirm real device recovery read-only after deployment.

## Candidate automated results

- [x] Verified exact GitHub PR-P02 baseline for all ten replaced paths.
- [x] All 31 Node smoke suites and syntax checks passed.
- [x] P03 time-zone runs passed in Asia/Kolkata, America/New_York and Pacific/Auckland.
- [x] Rendered projection parsed against allowlisted view tags/attributes; hostile title rendered literally; notes omitted.
- [x] Account simulation preserves guest data and prevents account exposure/copy/upload.
- [x] Security regressions, no additional network/storage operations, current CSP and unchanged CSS/config/backend/CI.
- [ ] Local browser acceptance (Chromium unavailable; test supplied).
- [ ] Physical mobile and post-deployment acceptance.

## Manual validation

1. Recover synthetic PR-P02 records (with trip, activities, saved places, archived trip, priorities and completion history). Verify original app appearance/navigation and My Priorities P02 controls.
2. Save a Goa trip 3–10 January 2027. Add opted-in one-time priorities for 2 January (family), 5 January (bill), 7 January (family), 12 January (return), then expand **Priorities around this trip** in My trip and My Priorities. Confirm before/during/after counts 1/2/1; clear reasons and suggestions. No changes to trip or priority records from opening the review.
3. Check start/end inclusivity: 3 and 10 January belong during; 27 December and 17 January are included in before/after; a future 18 January task falls outside. A much older unresolved occurrence appears once before trip.
4. Add a daily repeat, weekly repeat, monthly (31st), quarterly and leap-day yearly commitments. Verify only unfinished dates in the review window plus earliest older backlog. Mark complete in My Priorities and confirm that date disappears from the review; projected later dates remain.
5. Snooze an original due date to a date during/after travel. Original scheduled date stays in its original group; snoozed date and phase are displayed. Clear snooze and verify projection updates.
6. Set a timed priority within a valid planned activity's interval. Verify Possible time overlap; no warning for an untimed priority, exact end of interval, completed/skipped activity, or missing/invalid duration. Original dates/times remain unchanged.
7. Turn off Travel relevance or archive a priority; it disappears from the review, not from stored records. Restore/opt in to show it again. Completed one-time or completed repeat dates are not shown. Confirm no notes or opted-out title appears in the My trip comparison.
8. Change saved trip dates to 11–15 January. Verify the 12 January return priority moves into During, and 5 January becomes Before. No automatic priority or itinerary modification. Compare again after reopen, reload/guest recovery, new trip/archive and cancelled/postponed trip.
9. Open trip with no dates or no opted-in commitments: existing trip controls remain, no false conflict; My Priorities explains how to opt in. Current trip data only; no automatic archival comparison.
10. Use a synthetic hostile title like literal HTML markup; it displays as text, not executable DOM. Check no unexpected outbound request or CSP violation. Compare account and guest sessions: priorities and review stay device-local; scratch/sample changes do not affect real records.
11. Recheck original travel functionality: Home, day/all-days views, generation, optimisation, named visits, Explore, Plan B, Today, Ask, Travel DNA, retrospective, journeys, privacy, backup, settings and navigation. Today has not been changed; those integrations are P04.
12. Test 320, 390, 768 and 1440 px with the review collapsed/expanded. Ensure dates, long titles, group counts and navigation buttons wrap safely; no horizontal overflow or clipping.
13. After deployment, check **Pilot release PR-P03**, then verify with memory-only synthetic guest data. Recover real device-local records for read-only verification if required. Do not clear storage.

## Rollback

Preserve a current protected backup. P03 stores no derived records, so code rollback to P02 is compatible with the same records. Do not downgrade directly to P01 if P02 occurrence history exists.
