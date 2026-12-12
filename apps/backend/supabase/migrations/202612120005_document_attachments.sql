update storage.buckets set allowed_mime_types = array[
  'image/png','image/jpeg','image/webp','image/gif',
  'audio/webm','audio/ogg','audio/wav','audio/x-wav','audio/mpeg','audio/mp4',
  'application/pdf','text/plain','text/markdown','text/csv','application/json',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
] where id = 'workspace-files';
