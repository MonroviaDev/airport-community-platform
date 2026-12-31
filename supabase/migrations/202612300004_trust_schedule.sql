begin;
create extension if not exists pg_cron;
select cron.schedule('gateway-document-notices','10 5 * * *','select gateway_private.check_expiry()');
select gateway_private.check_expiry();
commit;
