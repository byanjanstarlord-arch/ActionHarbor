-- Service-only terminal reporting. Uses persisted operation evidence so failures
-- never falsely tell a customer that an executed operation did not happen.
create function public.fail_workflow(p_run uuid,p_owner uuid,p_summary text) returns void language plpgsql security definer set search_path='' as $$
declare w public.agent_runs; response text; begin
 select * into w from public.agent_runs where id=p_run for update;
 if w.id is null or w.completed_at is not null then return; end if;
 if p_owner is not null then
  if w.lease_owner is distinct from p_owner then return; end if;
 elsif w.lease_until is not null and w.lease_until>now() then return;
 end if;
 response:=case when exists(select 1 from public.operation_requests where workflow_id=p_run and status='executed')
 then 'Your simulated operation is recorded as executed, but workflow reporting encountered a problem. Human support has been asked to review it. No real bank payment occurred.'
 else 'Your request could not be completed. It has been sent to human support for review. No sensitive operation is recorded as executed for this workflow.' end;
 update public.agent_runs set status='FAILED',current_node='failed',completed_at=now(),error_summary=p_summary where id=w.id;
 insert into public.messages(organization_id,conversation_id,sender_type,message,request_key,metadata) values(w.organization_id,w.conversation_id,'agent',response,'run:'||w.id::text,jsonb_build_object('runId',w.id)) on conflict(conversation_id,request_key) do nothing;
 insert into public.notifications(organization_id,customer_id,workflow_id,message) values(w.organization_id,w.customer_id,w.id,response) on conflict(workflow_id) do nothing;
 insert into public.support_tickets(organization_id,customer_id,conversation_id,subject,description,category,priority,workflow_id) values(w.organization_id,w.customer_id,w.conversation_id,'Workflow needs human review',p_summary,'general','high',w.id) on conflict(workflow_id) do nothing;
 update public.conversations set status='escalated',updated_at=now() where id=w.conversation_id;
 insert into public.agent_events(organization_id,agent_run_id,event_type,node_name,status,output_summary) values(w.organization_id,w.id,'WORKFLOW_FAILED','failed','FAILED',jsonb_build_object('summary',p_summary));
end $$;
revoke execute on function public.fail_workflow(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.fail_workflow(uuid,uuid,text) to service_role;
