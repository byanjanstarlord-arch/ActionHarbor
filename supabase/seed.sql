-- Demonstration commerce data only. No credentials or fabricated auth users.
insert into public.organizations(id,name,slug,settings) values('10000000-0000-4000-8000-000000000001','Harbor Supply','harbor-supply','{"demo":true}') on conflict do nothing;
insert into public.customers(id,organization_id,name,email) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Ananya Sharma','ananya@example.test'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Rohan Mehta','rohan@example.test') on conflict do nothing;
insert into public.products(id,organization_id,name,sku,price_minor) values
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Studio headphones','STUDIO-01',200000),
 ('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Creator display','DISPLAY-01',2500000) on conflict do nothing;
insert into public.orders(id,organization_id,customer_id,order_number,total_minor,payment_status,fulfillment_status,delivery_date) values
 ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','AH-1042',200000,'paid','delivered',now()-interval '5 days'),
 ('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','AH-1043',2500000,'paid','delivered',now()-interval '3 days'),
 ('40000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','AH-1044',200000,'paid','unfulfilled',null),
 ('40000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','AH-1045',2500000,'paid','shipped',null) on conflict do nothing;
insert into public.order_items(organization_id,order_id,product_id,quantity,unit_price_minor)
select o.organization_id,o.id,case when o.total_minor=200000 then '30000000-0000-4000-8000-000000000001'::uuid else '30000000-0000-4000-8000-000000000002'::uuid end,1,o.total_minor from public.orders o where o.organization_id='10000000-0000-4000-8000-000000000001' and not exists(select 1 from public.order_items i where i.order_id=o.id);
insert into public.policies(organization_id,name,rules) select '10000000-0000-4000-8000-000000000001','Standard commerce policy','{"refundWindowDays":30,"autoRefundLimitMinor":500000,"damagedRequiresReview":false,"shippedCancellation":"deny","cancellationRequiresApproval":false}' where not exists(select 1 from public.policies where organization_id='10000000-0000-4000-8000-000000000001' and active);
