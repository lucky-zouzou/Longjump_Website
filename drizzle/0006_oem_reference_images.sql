-- Private buyer references. The inquiry, its attachments and the sync trigger
-- are written in one DB batch. Do not expose these blobs via public media.
CREATE TABLE oem_reference_images (
  id TEXT PRIMARY KEY,
  inquiry_id TEXT NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL CHECK(mime = 'image/jpeg'),
  size INTEGER NOT NULL CHECK(size BETWEEN 1 AND 184320),
  position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 2),
  data BLOB NOT NULL CHECK(length(data) = size),
  UNIQUE(inquiry_id,position)
);
