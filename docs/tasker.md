# Hugo Dropbox Tasker - pilot

Shared owner-only service on cardopoli.com. Each site has its own view at `/studio/tasks?site=<hostname>`. Cardopoli has a Tasks link beside Note; existing note popups on other sites have a Tasks link. No new database or GitHub token. JSON remains authoritative; generated private `Back end/page-notes-TODO.md` lists open page references, titles and timestamps. Do not edit or publish this generated file. Manual proposals and approved tasks remain in the relevant repository handover/log, without private note text.

Every successful note save or clear attempts to regenerate the index; index errors never discard saved notes. Daily Worker cron at 08:00 UTC (09:00 BST) retries all three sites and sends an owner-only reminder using existing EMAIL and ALERT_TO if open notes or sync errors exist. No AI execution, approval or website edits occur automatically. No email when all lists are empty. Existing Opportunities workflow unchanged. Same owner cookie; keep Back end private.

Assistant session: read shared START-HERE, latest site handover and log, retrieve three JSON files directly from Dropbox; check unreferenced cardopoli Photos filenames; propose changes, ask for approval, commit to main, verify build/live, check note timestamp/text has not changed before clearing. Record completed work in SITE-KIT-LOG. New-photo discovery and proposal tracking remain manual in pilot.

Before promotion to kit: save real note, verify per-site view and generated Markdown in Dropbox, edit/clear after approval, confirm other sites popup links, test signed-out access, verify daily email. Cron deployment and email credentials must be verified in Cloudflare; no claim of email delivery until observed.
