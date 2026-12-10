insert into public.members (name, email, role, status)
values ('kairat-1', 'sadyrbek@union.edu', 'member', 'invited')
returning id, email, status;