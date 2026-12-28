# Telegram reminders

The production Mini App verifies the Supabase session and Telegram launch before it can read or change the schedule. The server derives both IDs. A user must tap the enable button in Telegram once. Each account can link one private chat. Send /stop in that chat to remove the subscription. Logging out of FitAI does not unsubscribe.

## Deployment

- Use two independent random 32-byte values encoded as hex in Vercel Production, FITAI_CLOCK_KEY and TELEGRAM_WEBHOOK_SECRET. Neither belongs in a client variable. Keep the existing bot token, FitAI HTTPS URL and Supabase URL and public anon key.
- In the linked CalZen project with pg_cron and pg_net, install supabase/fitai-reminders.sql once as postgres in a transaction. Store only the SHA-256 digest of the ASCII clock key. Supply the digest via a trusted admin client. Use the actual FitAI host.
- The scheduler starts empty. It contacts Vercel only with a one-use ticket when a delivery is due. Pending tickets expire in 90 seconds. Avoid logging tickets, chat IDs, message contents or credentials.

```sql
insert into fitai_reminders.config(digest,endpoint)
values(decode('<hex digest>', 'hex'), 'https://<host>/api/fitai-clock');
select cron.schedule('fitai-clock','* * * * *','select fitai_reminders.wake()');
```

After Production is ready, run `select fitai_reminders.wake('probe')` as postgres. Check the returned request id in net._http_response for HTTP 200 and state connected. To register the bot, run `select fitai_reminders.wake('setup')` once. The endpoint checks the expected FitAI bot and domain, refuses to replace an external webhook and retains pending updates. Look for state ready. Repeat setup after changing webhook credentials. These checks do not send a chat message.

## Operations

Times use the saved IANA zone. Users can switch to their device zone in the profile. The scheduler looks back four minutes for daily slots and 90 seconds for rest timers. A claim is committed before sending, so a failed delivery can be missed instead of being sent twice. A confirmed blocked chat is removed. No server job can see unsynced local edits. To pause only this scheduler, use `select cron.alter_job(jobid,active:=false) from cron.job where jobname='fitai-clock'`. Set active to true to resume. Never rerun the installation against a live schema or reset the diary tables.
