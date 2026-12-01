REVOKE UPDATE ON editorial.export_batch FROM openmedtalk_app;
GRANT UPDATE(status,pull_request,updated_at) ON editorial.export_batch TO openmedtalk_app;
