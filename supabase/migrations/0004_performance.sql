-- Index pour garder l'application rapide quand les données grossissent. Rejouable sans risque.
create index if not exists contributions_teacher_idx on contributions(teacher_id);
create index if not exists deductions_teacher_idx    on deductions(teacher_id);
create index if not exists deductions_promotion_idx  on deductions(event_id, promotion_id);
create index if not exists users_status_idx          on users(status);
create index if not exists users_role_idx            on users(role);
create index if not exists events_statut_idx         on funeral_events(statut, created_at desc);
create index if not exists audit_event_idx           on audit_logs ((details->>'event_id'));
create index if not exists teacher_assign_promo_idx  on teacher_assignments(promotion_id) where ended_at is null;
