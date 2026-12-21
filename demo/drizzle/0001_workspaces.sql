CREATE TABLE workspaces (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, credential TEXT UNIQUE NOT NULL,
 public_key TEXT NOT NULL, counter INTEGER NOT NULL
);
CREATE TABLE sessions (id TEXT PRIMARY KEY, workspace TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE challenges (id TEXT PRIMARY KEY, value TEXT NOT NULL, name TEXT, expires INTEGER NOT NULL);
ALTER TABLE cases ADD COLUMN workspace TEXT NOT NULL DEFAULT 'legacy';
ALTER TABLE cases ADD COLUMN visitor TEXT;
ALTER TABLE cases ADD COLUMN thread TEXT NOT NULL DEFAULT '[]';
CREATE INDEX workspace_cases ON cases(workspace,id);
CREATE INDEX visitor_cases ON cases(workspace,visitor,id);
CREATE INDEX session_expiry ON sessions(expires);
CREATE INDEX challenge_expiry ON challenges(expires);
