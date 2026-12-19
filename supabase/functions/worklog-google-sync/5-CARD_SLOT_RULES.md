# Card date -> work slot rules (already applied to the live project)
- work_entries.time_source (auto/manual); worklog_date_slot_notices (reason: no_slot / over_8h / short_slot)
- worklog_find_slot_v1: first free gap 09:00-18:00, lunch 12-13 (pushed later by scheduled work), null = no gap
- worklog_day_total_v1 / worklog_tail_minutes_v1 helpers
- worklog_task_dates_changed(): create / move / remove entries; manual slots never overwritten;
  no gap -> notice no_slot; total+hours > 8h -> notice over_8h; < 1h left -> notice short_slot
