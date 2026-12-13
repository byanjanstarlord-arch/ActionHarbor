create function public.enqueue_action_run(p_org uuid,p_actor uuid,p_order uuid,p_request uuid,p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.orders; w public.agent_runs; c uuid; begin
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||p_request::text,0));
 select * into o from public.orders where organization_id=p_org and id=p_order;
 if o.id is null then raise exception 'NOT_FOUND'; end if;
 perform public.assert_actor(p_org,p_actor,o.customer_id);
 select * into w from public.agent_runs where organization_id=p_org and request_id=p_request;
 if w.id is not null then
  if w.actor_id<>p_actor or w.input<>p_input or w.customer_id<>o.customer_id then raise exception 'INVALID_STATE'; end if;
  return to_jsonb(w);
 end if;
 insert into public.conversations(organization_id,customer_id) values(p_org,o.customer_id) returning id into c;
 return public.enqueue_run(p_org,p_actor,c,p_request,p_input);
end $$;

create function public.transition_run(p_org uuid,p_actor uuid,p_run uuid,p_to text,p_node text) returns void language plpgsql security definer set search_path='' as $$
declare w public.agent_runs; allowed jsonb := '{"RECEIVED":["ANALYZING","FAILED","CANCELLED"],"ANALYZING":["CONTEXT_RETRIEVAL","ESCALATED","FAILED"],"CONTEXT_RETRIEVAL":["PLANNING","ESCALATED","FAILED"],"PLANNING":["TOOL_SELECTED","ESCALATED","FAILED"],"TOOL_SELECTED":["POLICY_CHECK","EXECUTING","ESCALATED","FAILED"],"POLICY_CHECK":["PENDING_APPROVAL","EXECUTING","REJECTED","FAILED"],"PENDING_APPROVAL":["APPROVED","REJECTED","CANCELLED","FAILED"],"APPROVED":["EXECUTING","REJECTED","FAILED"],"EXECUTING":["COMPLETED","ESCALATED","FAILED"]}'; begin
 select * into w from public.agent_runs where organization_id=p_org and id=p_run for update;
 if w.id is null then raise exception 'NOT_FOUND'; end if;
 perform public.assert_actor(p_org,p_actor,w.customer_id);
 if w.status=p_to then return; end if;
 if exists(select 1 from public.agent_events where agent_run_id=w.id and event_type='STATE_'||p_to) then return; end if;
 if not coalesce((allowed->w.status) ? p_to,false) then raise exception 'INVALID_STATE'; end if;
 update public.agent_runs set status=p_to,current_node=p_node,error_summary=null where id=w.id;
 insert into public.agent_events(organization_id,agent_run_id,event_type,node_name,status) values(p_org,p_run,'STATE_'||p_to,p_node,p_to);
end $$;
revoke execute on function public.enqueue_action_run(uuid,uuid,uuid,uuid,jsonb),public.transition_run(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.enqueue_action_run(uuid,uuid,uuid,uuid,jsonb),public.transition_run(uuid,uuid,uuid,text,text) to service_role;
