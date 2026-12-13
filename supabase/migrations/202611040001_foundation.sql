-- Amounts are integer minor units (paise), never floating point.
create extension if not exists pgcrypto;
create table public.organizations (
 id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
 settings jsonb not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade, full_name text not null default '', avatar_url text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.organization_members (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 user_id uuid not null references auth.users(id), role text not null check(role in ('platform_owner','org_admin','support_agent','customer')),
 status text not null default 'active' check(status in ('active','suspended')), created_at timestamptz not null default now(), unique(organization_id,user_id)
);
create table public.customers (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 user_id uuid references auth.users(id), name text not null, email text not null, phone text, metadata jsonb not null default '{}',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id), unique(organization_id,user_id), unique(organization_id,email)
);
create table public.products (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null, sku text not null, price_minor bigint not null check(price_minor between 1 and 10000000000), currency text not null default 'INR' check(currency='INR'), unique(organization_id,id), unique(organization_id,sku)
);
create table public.orders (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), customer_id uuid not null,
 order_number text not null, total_minor bigint not null check(total_minor between 1 and 10000000000), currency text not null default 'INR' check(currency='INR'),
 payment_status text not null check(payment_status in ('paid','pending','refunded')), fulfillment_status text not null check(fulfillment_status in ('unfulfilled','processing','shipped','delivered','cancelled')),
 delivery_date timestamptz, tracking_reference text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(organization_id,customer_id) references public.customers(organization_id,id), unique(organization_id,id), unique(organization_id,order_number)
);
create table public.order_items (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), order_id uuid not null, product_id uuid not null,
 quantity integer not null check(quantity>0), unit_price_minor bigint not null check(unit_price_minor>0),
 foreign key(organization_id,order_id) references public.orders(organization_id,id), foreign key(organization_id,product_id) references public.products(organization_id,id)
);
create table public.conversations (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), customer_id uuid not null,
 assigned_agent_id uuid references auth.users(id), status text not null default 'active' check(status in ('active','resolved','escalated')), channel text not null default 'portal',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,customer_id) references public.customers(organization_id,id)
);
create table public.messages (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), conversation_id uuid not null,
 sender_type text not null check(sender_type in ('customer','staff','agent','system')), sender_id uuid references auth.users(id),
 message text not null check(length(message) between 1 and 12000), metadata jsonb not null default '{}', request_key text,
 created_at timestamptz not null default now(), foreign key(organization_id,conversation_id) references public.conversations(organization_id,id), unique(conversation_id,request_key)
);
create table public.support_tickets (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), customer_id uuid not null, conversation_id uuid,
 subject text not null, description text not null, category text not null, priority text not null check(priority in ('low','normal','high','urgent')),
 status text not null default 'open' check(status in ('open','in_progress','resolved')), assigned_to uuid references auth.users(id), resolution_notes text,
 workflow_id uuid unique, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,customer_id) references public.customers(organization_id,id), foreign key(organization_id,conversation_id) references public.conversations(organization_id,id)
);
create table public.policies (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), name text not null,
 category text not null default 'operations' check(category='operations'), version integer not null default 1 check(version>0), rules jsonb not null,
 active boolean not null default true, created_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id)
);
create unique index one_active_policy on public.policies(organization_id,category) where active;
create table public.policy_versions (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), policy_id uuid not null,
 version integer not null, name text not null, rules jsonb not null, active boolean not null, changed_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 foreign key(organization_id,policy_id) references public.policies(organization_id,id), unique(policy_id,version)
);
create table public.agent_runs (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), conversation_id uuid not null, customer_id uuid not null,
 actor_id uuid not null references auth.users(id), request_id uuid not null,
 status text not null default 'RECEIVED' check(status in ('RECEIVED','ANALYZING','CONTEXT_RETRIEVAL','PLANNING','TOOL_SELECTED','POLICY_CHECK','PENDING_APPROVAL','APPROVED','REJECTED','EXECUTING','COMPLETED','ESCALATED','FAILED','CANCELLED')),
 current_node text not null default 'received', input jsonb not null, provider text, model text, token_usage jsonb, error_summary text,
 started_at timestamptz not null default now(), completed_at timestamptz, lease_until timestamptz, lease_owner uuid, attempts integer not null default 0,
 unique(organization_id,id), unique(organization_id,request_id),
 foreign key(organization_id,conversation_id) references public.conversations(organization_id,id), foreign key(organization_id,customer_id) references public.customers(organization_id,id)
);
alter table public.support_tickets add foreign key(organization_id,workflow_id) references public.agent_runs(organization_id,id);
create table public.operation_requests (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), customer_id uuid not null, order_id uuid not null, workflow_id uuid not null unique,
 action_type text not null check(action_type in ('refund','cancel')), requested_minor bigint not null check(requested_minor between 1 and 10000000000), currency text not null default 'INR',
 reason text not null, damaged boolean not null default false, proposed_action jsonb not null, policy_result jsonb not null,
 status text not null check(status in ('eligible','pending_approval','denied','rejected','executed')), idempotency_key text not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id), unique(organization_id,idempotency_key),
 foreign key(organization_id,customer_id) references public.customers(organization_id,id), foreign key(organization_id,order_id) references public.orders(organization_id,id), foreign key(organization_id,workflow_id) references public.agent_runs(organization_id,id)
);
create view public.refund_requests with(security_invoker=true) as select * from public.operation_requests where action_type='refund';
create view public.cancellation_requests with(security_invoker=true) as select * from public.operation_requests where action_type='cancel';
create table public.approval_requests (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), requester_id uuid not null references auth.users(id), approver_id uuid references auth.users(id),
 workflow_id uuid not null unique, action_type text not null, resource_id uuid not null unique, proposed_action jsonb not null, policy_result jsonb not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')), decision_reason text, decided_at timestamptz, created_at timestamptz not null default now(),
 foreign key(organization_id,workflow_id) references public.agent_runs(organization_id,id), foreign key(organization_id,resource_id) references public.operation_requests(organization_id,id)
);
create table public.refund_transactions (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), order_id uuid not null, operation_id uuid not null unique,
 amount_minor bigint not null check(amount_minor>0), currency text not null default 'INR', simulated boolean not null default true check(simulated),
 created_at timestamptz not null default now(), foreign key(organization_id,order_id) references public.orders(organization_id,id), foreign key(organization_id,operation_id) references public.operation_requests(organization_id,id), unique(order_id)
);
create table public.cancellation_records (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), order_id uuid not null unique, operation_id uuid not null unique,
 created_at timestamptz not null default now(), foreign key(organization_id,order_id) references public.orders(organization_id,id), foreign key(organization_id,operation_id) references public.operation_requests(organization_id,id)
);
create table public.idempotency_keys (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), idempotency_key text not null,
 action_type text not null, resource_id uuid not null, status text not null check(status in ('completed')), result jsonb not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,idempotency_key), unique(organization_id,action_type,resource_id)
);
create table public.agent_events (
 id uuid primary key default gen_random_uuid(), agent_run_id uuid not null, organization_id uuid not null references public.organizations(id), event_type text not null, node_name text not null,
 tool_name text, status text not null, input_summary jsonb, output_summary jsonb, duration_ms integer check(duration_ms>=0), created_at timestamptz not null default now(),
 foreign key(organization_id,agent_run_id) references public.agent_runs(organization_id,id)
);
create table public.audit_logs (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), actor_id uuid references auth.users(id), action text not null,
 resource_id uuid, summary jsonb not null default '{}', created_at timestamptz not null default now()
);
create table public.evaluation_runs (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), suite text not null, results jsonb not null,
 passed integer not null, total integer not null, created_at timestamptz not null default now()
);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), customer_id uuid not null,
 workflow_id uuid not null unique, message text not null, read_at timestamptz, created_at timestamptz not null default now(),
 foreign key(organization_id,customer_id) references public.customers(organization_id,id), foreign key(organization_id,workflow_id) references public.agent_runs(organization_id,id)
);

create function public.member_role(org uuid, actor uuid default auth.uid()) returns text language sql stable security definer set search_path='' as $$
 select role from public.organization_members where organization_id=org and user_id=actor and status='active'
$$;
create function public.customer_visible(org uuid, cust uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.member_role(org) in ('platform_owner','org_admin','support_agent') or exists(select 1 from public.customers where organization_id=org and id=cust and user_id=auth.uid() and public.member_role(org)='customer')
$$;
create function public.staff_visible(org uuid) returns boolean language sql stable security definer set search_path='' as $$ select public.member_role(org) in ('platform_owner','org_admin','support_agent') $$;

alter table public.organizations enable row level security;
create policy org_read on public.organizations for select to authenticated using(public.member_role(id) is not null);
alter table public.profiles enable row level security;
create policy profile_read on public.profiles for select to authenticated using(id=auth.uid());
create policy profile_update on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
alter table public.organization_members enable row level security;
create policy membership_read on public.organization_members for select to authenticated using(user_id=auth.uid() or public.member_role(organization_id) in ('org_admin','platform_owner'));

do $$ declare t text; begin
 foreach t in array array['customers','orders','conversations','support_tickets','agent_runs','operation_requests','notifications'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy scoped_read on public.%I for select to authenticated using(public.customer_visible(organization_id,%s))',t,case when t='customers' then 'id' else 'customer_id' end);
 end loop;
 foreach t in array array['products','order_items','policies','policy_versions','approval_requests','refund_transactions','cancellation_records','idempotency_keys','agent_events','audit_logs','evaluation_runs'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy staff_read on public.%I for select to authenticated using(public.staff_visible(organization_id))',t);
 end loop;
end $$;
alter table public.messages enable row level security;
create policy messages_read on public.messages for select to authenticated using(exists(select 1 from public.conversations c where c.id=conversation_id and c.organization_id=messages.organization_id and public.customer_visible(c.organization_id,c.customer_id)));
-- All business writes go through Express with explicit actor checks or restricted RPCs.
revoke all on all tables in schema public from anon;
grant select on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
revoke insert,update,delete on all tables in schema public from authenticated;
grant update(full_name,avatar_url) on public.profiles to authenticated;

create index member_user on public.organization_members(user_id,status);
create index customer_identity on public.customers(user_id);
create index orders_scope on public.orders(organization_id,customer_id,created_at desc);
create index conversation_scope on public.conversations(organization_id,customer_id,updated_at desc);
create index messages_conversation on public.messages(conversation_id,created_at);
create index runs_recovery on public.agent_runs(status,lease_until,started_at);
create index events_timeline on public.agent_events(organization_id,agent_run_id,created_at);
create index approval_queue on public.approval_requests(organization_id,status,created_at);
create index ticket_queue on public.support_tickets(organization_id,status,created_at);
create index operations_scope on public.operation_requests(organization_id,customer_id,created_at);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('policy-documents','policy-documents',false,10485760,array['application/pdf','text/plain']),
 ('customer-attachments','customer-attachments',false,10485760,array['image/jpeg','image/png','application/pdf']),
 ('reports','reports',false,10485760,array['text/csv','application/pdf']) on conflict(id) do nothing;
-- Storage has no client write/read policies: Express signs authorized paths.
