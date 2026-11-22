-- Keep legacy notes unchanged. Images live in the same transactional database
-- as their note, so normal SQLite backups also preserve the full feedback.
CREATE TABLE ops_note_images (
  id TEXT PRIMARY KEY,
  note_id TEXT NOT NULL REFERENCES ops_notes(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL CHECK(mime IN ('image/jpeg','image/png','image/webp')),
  size INTEGER NOT NULL CHECK(size > 0 AND size <= 2097152),
  position INTEGER NOT NULL,
  data BLOB NOT NULL,
  UNIQUE(note_id,position)
);
CREATE INDEX ops_notes_history_idx ON ops_notes(inquiry_id,created_at,id);
CREATE TABLE ops_note_requests (
  actor TEXT NOT NULL,
  request_key TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  note_id TEXT NOT NULL REFERENCES ops_notes(id),
  PRIMARY KEY(actor,request_key)
);
