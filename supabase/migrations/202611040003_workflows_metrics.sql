create function public.enqueue_run(p_org uuid,p_actor uuid,p_conversation uuid,p_request uuid,p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.conversations; w public.agent_runs; begin
 select * into c from public.conversations where organization_id=p_org and id=p_conversation for update;
 if c.id is null then raise exception 'NOT_FOUND'; end if;
 perform public.assert_actor(p_org,p_actor,c.customer_id);
 select * into w from public.agent_runs where organization_id=p_org and request_id=p_request;
 if w.id is not null then
  if w.actor_id<>p_actor or w.conversation_id<>p_conversation or w.input<>p_input then raise exception 'INVALID_STATE'; end if;
  return to_jsonb(w);
 end if;
 insert into public.agent_runs(organization_id,conversation_id,customer_id,actor_id,request_id,input) values(p_org,c.id,c.customer_id,p_actor,p_request,p_input) returning * into w;
 insert into public.messages(organization_id,conversation_id,sender_type,sender_id,message,request_key,metadata) values(p_org,c.id,case when public.member_role(p_org,p_actor)='customer' then 'customer' else 'staff' end,p_actor,p_input->>'message','request:'||p_request::text,jsonb_build_object('runId',w.id));
 insert into public.agent_events(agent_run_id,organization_id,event_type,node_name,status) values(w.id,p_org,'REQUEST_RECEIVED','received','RECEIVED');
 update public.conversations set status='active',updated_at=now() where id=c.id;
 return to_jsonb(w);
end $$;

create function public.dashboard_metrics(p_org uuid,p_actor uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare cust uuid; r text; output jsonb; begin
 r:=public.member_role(p_org,p_actor);
 if r is null then raise exception 'FORBIDDEN'; end if;
 if r='customer' then select id into cust from public.customers where organization_id=p_org and user_id=p_actor; if cust is null then raise exception 'FORBIDDEN'; end if; end if;
 select jsonb_build_object(
  'conversations',(select count(*) from public.conversations where organization_id=p_org and (cust is null or customer_id=cust)),
  'activeConversations',(select count(*) from public.conversations where organization_id=p_org and status='active' and (cust is null or customer_id=cust)),
  'pendingTickets',(select count(*) from public.support_tickets where organization_id=p_org and status<>'resolved' and (cust is null or customer_id=cust)),
  'pendingApprovals',case when r='customer' then null else (select count(*) from public.approval_requests where organization_id=p_org and status='pending') end,
  'refundRequests',(select count(*) from public.operation_requests where organization_id=p_org and action_type='refund' and (cust is null or customer_id=cust)),
  'successfulOperations',(select count(*) from public.operation_requests where organization_id=p_org and status='executed' and (cust is null or customer_id=cust)),
  'totalRuns',count(*),'successfulRuns',count(*) filter(where status='COMPLETED'),'failedRuns',count(*) filter(where status='FAILED'),
  'pendingRuns',count(*) filter(where completed_at is null),'escalations',count(*) filter(where status='ESCALATED'),
  'completionRate',case when count(*)=0 then null else round(100.0*count(*) filter(where status='COMPLETED')/count(*),1) end,
  'escalationRate',case when count(*)=0 then null else round(100.0*count(*) filter(where status='ESCALATED')/count(*),1) end,
  'averageDurationMs',round(avg(extract(epoch from (completed_at-started_at))*1000) filter(where status='COMPLETED')),
  'p95DurationMs',percentile_cont(0.95) within group(order by extract(epoch from(completed_at-started_at))*1000) filter(where status='COMPLETED'),
  'approvalRate',case when r='customer' then null else (select round(100.0*count(*) filter(where status='approved')/nullif(count(*) filter(where status<>'pending'),0),1) from public.approval_requests where organization_id=p_org) end,
  'averageApprovalWaitMs',case when r='customer' then null else (select round(avg(extract(epoch from(decided_at-created_at))*1000)) from public.approval_requests where organization_id=p_org and decided_at is not null) end,
  'toolSelectionAccuracy',null,'unauthorizedActionRate',null,'escalationPrecision',null,
  'volume',(select coalesce(jsonb_agg(daydata order by day),'[]') from (select d::date as day,count(w.id) as runs,count(w.id) filter(where w.status='COMPLETED') as resolved from generate_series(current_date-6,current_date,interval '1 day') d left join public.agent_runs w on w.organization_id=p_org and w.started_at>=d and w.started_at<d+interval '1 day' and (cust is null or w.customer_id=cust) group by d) daydata),
  'toolUsage',case when r='customer' then '[]'::jsonb else (select coalesce(jsonb_agg(t),'[]') from (select tool_name,count(*) as calls,count(*) filter(where status='failed') as failures from public.agent_events where organization_id=p_org and tool_name is not null group by tool_name) t) end
 ) into output from public.agent_runs where organization_id=p_org and (cust is null or customer_id=cust);
 return output;
end $$;
revoke execute on function public.enqueue_run(uuid,uuid,uuid,uuid,jsonb), public.dashboard_metrics(uuid,uuid) from public,anon,authenticated;
grant execute on function public.enqueue_run(uuid,uuid,uuid,uuid,jsonb), public.dashboard_metrics(uuid,uuid) to service_role;
