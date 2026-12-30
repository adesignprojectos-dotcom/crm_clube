-- Documentos dos saques de comissão (cópia do BI, fotografia do parceiro e
-- comprovativo de pagamento) em Supabase Storage, bucket privado.
-- Os ficheiros só são lidos pelo servidor (service_role) e apresentados
-- ao utilizador via URLs assinadas temporárias.
-- NOTA: se o bucket já foi criado via API, este INSERT é um no-op (ON CONFLICT).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'commission-documents',
  'commission-documents',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::text[]
)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "SCI commission documents are private" ON storage.objects;
CREATE POLICY "SCI commission documents are private"
ON storage.objects FOR ALL
TO anon, authenticated
USING (bucket_id = 'commission-documents' AND false)
WITH CHECK (bucket_id = 'commission-documents' AND false);

-- Paths dos objectos no bucket (alternativa aos data_url em base64).
ALTER TABLE public.commission_withdrawals
  ADD COLUMN IF NOT EXISTS bi_document_path text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_proof_path text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS partner_photo_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS partner_photo_path text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS partner_photo_data_url text NOT NULL DEFAULT '';
