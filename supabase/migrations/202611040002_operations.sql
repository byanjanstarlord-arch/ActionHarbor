-- Restricted functions are the final authority. A service-role caller must supply
-- the actor already verified by Supabase Auth. Clients cannot execute these RPCs.
create function public.assert_actor(p_org uuid,p_actor uuid,p_customer uuid default null,p_admin boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare r text; begin
 r:=public.member_role(p_org,p_actor);
 if r is null then raise exception 'FORBIDDEN'; end if;
 if p_admin and r not in ('org_admin','platform_owner') then raise exception 'FORBIDDEN'; end if;
 if r='customer' and (p_customer is null or not exists(select 1 from public.customers where organization_id=p_org and id=p_customer and user_id=p_actor)) then raise exception 'FORBIDDEN'; end if;
end $$;

create function public.evaluate_operation(p_org uuid,p_order uuid,p_action text,p_amount bigint,p_damaged boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; p public.policies; d text:='ALLOW'; r text:='Eligible under current policy'; risk text:='low'; begin
 select * into o from public.orders where organization_id=p_org and id=p_order;
 select * into p from public.policies where organization_id=p_org and active and category='operations' for share;
 if o.id is null or p.id is null then d:='DENY'; r:='Order or active policy unavailable';
 elsif p_action='refund' then
  if p_amount is null or p_amount<=0 or p_amount>o.total_minor then d:='DENY'; r:='Amount exceeds eligible order value';
  elsif o.fulfillment_status<>'delivered' or o.payment_status<>'paid' then d:='DENY'; r:='Only paid delivered orders are eligible';
  elsif o.delivery_date is null or o.delivery_date>now() or o.delivery_date<now()-make_interval(days=>(p.rules->>'refundWindowDays')::int) then d:='DENY'; r:='Outside the refund window';
  elsif exists(select 1 from public.refund_transactions where order_id=o.id) then d:='DENY'; r:='Order already refunded';
  elsif p_amount>(p.rules->>'autoRefundLimitMinor')::bigint or (p_damaged and (p.rules->>'damagedRequiresReview')::boolean) then d:='REQUIRE_HUMAN_APPROVAL'; r:='Refund requires administrator review'; risk:='high'; end if;
 elsif p_action='cancel' then
  if o.fulfillment_status='cancelled' or exists(select 1 from public.cancellation_records where order_id=o.id) then d:='DENY'; r:='Order already cancelled';
  elsif o.fulfillment_status in ('shipped','delivered','processing') then
   if p.rules->>'shippedCancellation'='review' then d:='REQUIRE_HUMAN_APPROVAL'; r:='Fulfillment has started; review required'; risk:='high'; else d:='DENY'; r:='Fulfillment has already started'; end if;
  elsif (p.rules->>'cancellationRequiresApproval')::boolean then d:='REQUIRE_HUMAN_APPROVAL'; r:='Cancellation requires approval'; risk:='high'; end if;
 else d:='DENY'; r:='Unknown action'; end if;
 return jsonb_build_object('decision',d,'reason',r,'policyIds',case when p.id is null then '[]'::jsonb else jsonb_build_array(p.id) end,'policyVersions',case when p.id is null then '[]'::jsonb else jsonb_build_array(p.version) end,'evaluatedAt',now(),'evidence',jsonb_build_array(p_order),'risk',risk);
end $$;

create function public.prepare_operation(p_org uuid,p_actor uuid,p_run uuid,p_order uuid,p_action text,p_amount bigint,p_reason text,p_damaged boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; w public.agent_runs; x public.operation_requests; result jsonb; proposal jsonb; begin
 select * into w from public.agent_runs where organization_id=p_org and id=p_run for update;
 if w.id is null then raise exception 'NOT_FOUND'; end if;
 perform public.assert_actor(p_org,p_actor,w.customer_id);
 if w.actor_id<>p_actor then raise exception 'FORBIDDEN'; end if;
 select * into x from public.operation_requests where workflow_id=p_run;
 if x.id is not null then return to_jsonb(x); end if;
 if w.status<>'POLICY_CHECK' then raise exception 'INVALID_STATE'; end if;
 select * into o from public.orders where organization_id=p_org and id=p_order and customer_id=w.customer_id for update;
 if o.id is null then raise exception 'NOT_FOUND'; end if;
 result:=public.evaluate_operation(p_org,p_order,p_action,p_amount,p_damaged);
 proposal:=jsonb_build_object('orderId',o.id,'customerId',o.customer_id,'action',p_action,'amountMinor',p_amount,'reason',p_reason,'damaged',p_damaged);
 insert into public.operation_requests(organization_id,customer_id,order_id,workflow_id,action_type,requested_minor,reason,damaged,proposed_action,policy_result,status,idempotency_key)
 values(p_org,o.customer_id,o.id,p_run,p_action,p_amount,p_reason,p_damaged,proposal,result,case result->>'decision' when 'ALLOW' then 'eligible' when 'DENY' then 'denied' else 'pending_approval' end,p_run::text) returning * into x;
 if result->>'decision'='REQUIRE_HUMAN_APPROVAL' then
  insert into public.approval_requests(organization_id,requester_id,workflow_id,action_type,resource_id,proposed_action,policy_result) values(p_org,p_actor,p_run,p_action,x.id,proposal,result);
 end if;
 insert into public.audit_logs(organization_id,actor_id,action,resource_id,summary) values(p_org,p_actor,'operation_prepared',x.id,result);
 return to_jsonb(x);
end $$;

create function public.decide_approval(p_org uuid,p_actor uuid,p_id uuid,p_decision text,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.approval_requests; begin
 perform public.assert_actor(p_org,p_actor,null,true);
 if p_decision not in ('approved','rejected') or length(trim(p_reason))<3 then raise exception 'INVALID_DECISION'; end if;
 select * into a from public.approval_requests where organization_id=p_org and id=p_id for update;
 if a.id is null then raise exception 'NOT_FOUND'; end if;
 if a.status<>'pending' then
  if a.status=p_decision then return to_jsonb(a); end if;
  raise exception 'ALREADY_DECIDED';
 end if;
 update public.approval_requests set status=p_decision,approver_id=p_actor,decision_reason=p_reason,decided_at=now() where id=a.id returning * into a;
 if p_decision='rejected' then update public.operation_requests set status='rejected',updated_at=now() where id=a.resource_id; end if;
 insert into public.audit_logs(organization_id,actor_id,action,resource_id,summary) values(p_org,p_actor,'approval_'||p_decision,a.id,jsonb_build_object('reason',p_reason));
 return to_jsonb(a);
end $$;

create function public.execute_operation(p_org uuid,p_actor uuid,p_operation uuid,p_owner uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare x public.operation_requests; o public.orders; a public.approval_requests; prior jsonb; result jsonb; tx uuid; output jsonb; begin
 select * into x from public.operation_requests where organization_id=p_org and id=p_operation for update;
 if x.id is null then raise exception 'NOT_FOUND'; end if;
 perform public.assert_actor(p_org,p_actor,x.customer_id);
 select result into prior from public.idempotency_keys where organization_id=p_org and idempotency_key=x.idempotency_key;
 if prior is not null then return prior; end if;
 if x.status in ('rejected','denied') then raise exception 'POLICY_DENIED'; end if;
 if not exists(select 1 from public.agent_runs where id=x.workflow_id and organization_id=p_org and status='EXECUTING' and lease_owner=p_owner and lease_until>now()) then raise exception 'INVALID_STATE'; end if;
 select * into o from public.orders where organization_id=p_org and id=x.order_id and customer_id=x.customer_id for update;
 if o.id is null then raise exception 'NOT_FOUND'; end if;
 -- Lock the current policy through transaction completion; re-evaluate all conditions.
 result:=public.evaluate_operation(p_org,o.id,x.action_type,x.requested_minor,x.damaged);
 if result->>'decision'='DENY' then raise exception 'POLICY_DENIED'; end if;
 select * into a from public.approval_requests where organization_id=p_org and resource_id=x.id for share;
 if a.id is not null or result->>'decision'='REQUIRE_HUMAN_APPROVAL' then
  if a.id is null or a.status<>'approved' or a.proposed_action<>x.proposed_action or a.approver_id is null or a.decided_at is null or coalesce(public.member_role(p_org,a.approver_id),'') not in ('org_admin','platform_owner') then raise exception 'APPROVAL_REQUIRED'; end if;
  if a.policy_result->'policyIds'<>result->'policyIds' or a.policy_result->'policyVersions'<>result->'policyVersions' then raise exception 'POLICY_CHANGED_REVIEW_AGAIN'; end if;
 end if;
 if x.action_type='refund' then
  insert into public.refund_transactions(organization_id,order_id,operation_id,amount_minor) values(p_org,o.id,x.id,x.requested_minor) returning id into tx;
  update public.orders set payment_status='refunded',updated_at=now() where id=o.id;
 else
  insert into public.cancellation_records(organization_id,order_id,operation_id) values(p_org,o.id,x.id) returning id into tx;
  update public.orders set fulfillment_status='cancelled',updated_at=now() where id=o.id;
 end if;
 output:=jsonb_build_object('operationId',x.id,'transactionId',tx,'action',x.action_type,'amountMinor',x.requested_minor,'simulated',true,'status','completed');
 insert into public.idempotency_keys(organization_id,idempotency_key,action_type,resource_id,status,result) values(p_org,x.idempotency_key,x.action_type,o.id,'completed',output);
 update public.operation_requests set status='executed',policy_result=result,updated_at=now() where id=x.id;
 insert into public.audit_logs(organization_id,actor_id,action,resource_id,summary) values(p_org,p_actor,'simulated_'||x.action_type||'_executed',x.id,output);
 insert into public.agent_events(agent_run_id,organization_id,event_type,node_name,tool_name,status,output_summary) values(x.workflow_id,p_org,'OPERATION_EXECUTED','execute',case x.action_type when 'refund' then 'execute_refund' else 'cancel_order' end,'success',output);
 return output;
end $$;

create function public.save_policy(p_org uuid,p_actor uuid,p_id uuid,p_name text,p_rules jsonb,p_active boolean,p_expected integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.policies; archived public.policies; begin
 perform public.assert_actor(p_org,p_actor,null,true);
 perform 1 from public.organizations where id=p_org for update;
 if jsonb_typeof(p_rules->'refundWindowDays') is distinct from 'number' or (p_rules->>'refundWindowDays')::numeric not between 1 and 365
 or jsonb_typeof(p_rules->'autoRefundLimitMinor') is distinct from 'number' or (p_rules->>'autoRefundLimitMinor')::numeric not between 0 and 10000000000
 or jsonb_typeof(p_rules->'damagedRequiresReview') is distinct from 'boolean' or jsonb_typeof(p_rules->'cancellationRequiresApproval') is distinct from 'boolean'
 or coalesce(p_rules->>'shippedCancellation','') not in ('deny','review') then raise exception 'INVALID_POLICY'; end if;
 if p_id is null then
  if p_expected<>0 then raise exception 'VERSION_CONFLICT'; end if;
  if p_active then
   for archived in update public.policies set active=false,version=version+1,updated_at=now() where organization_id=p_org and active returning * loop
    insert into public.policy_versions(organization_id,policy_id,version,name,rules,active,changed_by) values(p_org,archived.id,archived.version,archived.name,archived.rules,false,p_actor);
   end loop;
  end if;
  insert into public.policies(organization_id,name,rules,active,created_by) values(p_org,p_name,p_rules,p_active,p_actor) returning * into p;
 else
  select * into p from public.policies where id=p_id and organization_id=p_org for update;
  if p.id is null then raise exception 'NOT_FOUND'; end if;
  if p.version<>p_expected then raise exception 'VERSION_CONFLICT'; end if;
  if p_active then
   for archived in update public.policies set active=false,version=version+1,updated_at=now() where organization_id=p_org and active and id<>p_id returning * loop
    insert into public.policy_versions(organization_id,policy_id,version,name,rules,active,changed_by) values(p_org,archived.id,archived.version,archived.name,archived.rules,false,p_actor);
   end loop;
  end if;
  update public.policies set name=p_name,rules=p_rules,active=p_active,version=version+1,updated_at=now() where id=p.id returning * into p;
 end if;
 insert into public.policy_versions(organization_id,policy_id,version,name,rules,active,changed_by) values(p_org,p.id,p.version,p.name,p.rules,p.active,p_actor);
 insert into public.audit_logs(organization_id,actor_id,action,resource_id,summary) values(p_org,p_actor,'policy_saved',p.id,jsonb_build_object('version',p.version));
 return to_jsonb(p);
end $$;

create function public.claim_run(p_run uuid,p_owner uuid) returns boolean language plpgsql security definer set search_path='' as $$ begin
 update public.agent_runs set lease_owner=p_owner,lease_until=now()+interval '5 minutes',attempts=attempts+1 where id=p_run and (lease_until is null or lease_until<now()) and completed_at is null and attempts<10;
 return found;
end $$;

create function public.onboard_workspace(p_actor uuid,p_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare org uuid; begin
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select organization_id into org from public.organization_members where user_id=p_actor and status='active' order by created_at limit 1;
 if org is not null then return org; end if;
 insert into public.organizations(name,slug) values(p_name,'workspace-'||gen_random_uuid()::text) returning id into org;
 insert into public.profiles(id,full_name) values(p_actor,'') on conflict(id) do nothing;
 insert into public.organization_members(organization_id,user_id,role) values(org,p_actor,'org_admin');
 insert into public.policies(organization_id,name,rules,created_by) values(org,'Standard commerce policy','{"refundWindowDays":30,"autoRefundLimitMinor":500000,"damagedRequiresReview":false,"shippedCancellation":"deny","cancellationRequiresApproval":false}',p_actor);
 return org;
end $$;

-- Default PostgreSQL function privileges include PUBLIC: explicitly revoke them.
revoke execute on all functions in schema public from public,anon,authenticated;
grant execute on function public.member_role(uuid,uuid), public.customer_visible(uuid,uuid), public.staff_visible(uuid) to authenticated;
grant execute on all functions in schema public to service_role;
