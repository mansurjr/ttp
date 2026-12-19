-- The daily AI limit (spec 6.6) and the parent's confirmation for training (spec 6.11) must not be
-- changeable by the student. Students may read their own rows; only the server (service role) writes.
revoke insert, update, delete on public.ai_usage, public.consents from authenticated;
