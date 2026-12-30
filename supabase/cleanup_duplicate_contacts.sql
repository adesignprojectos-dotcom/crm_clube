-- Limpeza das fichas CSV duplicadas já arquivadas.
-- O contacto mais antigo e activo é preservado. Execute este ficheiro completo
-- no SQL Editor do Supabase. A pré-visualização é apenas leitura; a limpeza é
-- executada numa única instrução DO, sem depender de tabelas temporárias.

-- 1) Pré-visualização dos pares que serão consolidados.
SELECT duplicate.workspace_id,
       duplicate.id AS duplicate_id,
       duplicate.full_name AS ficha_a_remover,
       duplicate.email AS email_ficha_a_remover,
       duplicate.phone AS telefone_ficha_a_remover,
       survivor.id AS survivor_id,
       survivor.full_name AS ficha_a_manter
FROM public.contacts AS duplicate
JOIN LATERAL (
  SELECT existing.id, existing.full_name
  FROM public.contacts AS existing
  WHERE existing.workspace_id = duplicate.workspace_id
    AND existing.archived = false
    AND existing.id <> duplicate.id
    AND existing.created_at <= duplicate.created_at
    AND (
      (NULLIF(lower(btrim(duplicate.email)), '') IS NOT NULL
       AND lower(btrim(existing.email)) = lower(btrim(duplicate.email)))
      OR (length(regexp_replace(coalesce(duplicate.phone, ''), '[^0-9]', '', 'g')) >= 6
          AND regexp_replace(coalesce(existing.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(duplicate.phone, ''), '[^0-9]', '', 'g'))
      OR (length(regexp_replace(coalesce(duplicate.whatsapp, ''), '[^0-9]', '', 'g')) >= 6
          AND regexp_replace(coalesce(existing.whatsapp, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(duplicate.whatsapp, ''), '[^0-9]', '', 'g'))
      OR (length(regexp_replace(coalesce(duplicate.phone, ''), '[^0-9]', '', 'g')) >= 6
          AND regexp_replace(coalesce(existing.whatsapp, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(duplicate.phone, ''), '[^0-9]', '', 'g'))
      OR (length(regexp_replace(coalesce(duplicate.whatsapp, ''), '[^0-9]', '', 'g')) >= 6
          AND regexp_replace(coalesce(existing.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(duplicate.whatsapp, ''), '[^0-9]', '', 'g'))
    )
  ORDER BY existing.created_at, existing.id
  LIMIT 1
) AS survivor ON true
WHERE duplicate.archived = true
  AND lower(btrim(coalesce(duplicate.source, ''))) = lower('Importação CSV')
ORDER BY duplicate.full_name, duplicate.created_at;

-- 2) Reatribui as referências e apaga cada duplicado numa transação atómica.
DO $$
DECLARE
  item record;
  removed_count integer := 0;
BEGIN
  FOR item IN
    SELECT duplicate.id AS duplicate_id,
           survivor.id AS survivor_id,
           duplicate.full_name AS duplicate_name
    FROM public.contacts AS duplicate
    JOIN LATERAL (
      SELECT existing.id
      FROM public.contacts AS existing
      WHERE existing.workspace_id = duplicate.workspace_id
        AND existing.archived = false
        AND existing.id <> duplicate.id
        AND existing.created_at <= duplicate.created_at
        AND (
          (NULLIF(lower(btrim(duplicate.email)), '') IS NOT NULL
           AND lower(btrim(existing.email)) = lower(btrim(duplicate.email)))
          OR (length(regexp_replace(coalesce(duplicate.phone, ''), '[^0-9]', '', 'g')) >= 6
              AND regexp_replace(coalesce(existing.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(duplicate.phone, ''), '[^0-9]', '', 'g'))
          OR (length(regexp_replace(coalesce(duplicate.whatsapp, ''), '[^0-9]', '', 'g')) >= 6
              AND regexp_replace(coalesce(existing.whatsapp, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(duplicate.whatsapp, ''), '[^0-9]', '', 'g'))
          OR (length(regexp_replace(coalesce(duplicate.phone, ''), '[^0-9]', '', 'g')) >= 6
              AND regexp_replace(coalesce(existing.whatsapp, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(duplicate.phone, ''), '[^0-9]', '', 'g'))
          OR (length(regexp_replace(coalesce(duplicate.whatsapp, ''), '[^0-9]', '', 'g')) >= 6
              AND regexp_replace(coalesce(existing.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(duplicate.whatsapp, ''), '[^0-9]', '', 'g'))
        )
      ORDER BY existing.created_at, existing.id
      LIMIT 1
    ) AS survivor ON true
    WHERE duplicate.archived = true
      AND lower(btrim(coalesce(duplicate.source, ''))) = lower('Importação CSV')
    ORDER BY duplicate.created_at, duplicate.id
  LOOP
    RAISE NOTICE 'A consolidar "%" (% -> %)', item.duplicate_name, item.duplicate_id, item.survivor_id;

    UPDATE public.communication_logs SET contact_id = item.survivor_id WHERE contact_id = item.duplicate_id;
    UPDATE public.contact_companies SET contact_id = item.survivor_id WHERE contact_id = item.duplicate_id;
    UPDATE public.contact_relationships SET contact_id = item.survivor_id WHERE contact_id = item.duplicate_id;
    UPDATE public.goals SET partner_contact_id = item.survivor_id WHERE partner_contact_id = item.duplicate_id;
    UPDATE public.leads SET contact_id = item.survivor_id WHERE contact_id = item.duplicate_id;
    UPDATE public.leads SET referred_by_contact_id = item.survivor_id WHERE referred_by_contact_id = item.duplicate_id;
    UPDATE public.opportunities SET contact_id = item.survivor_id WHERE contact_id = item.duplicate_id;
    UPDATE public.opportunities SET referred_by_contact_id = item.survivor_id WHERE referred_by_contact_id = item.duplicate_id;
    UPDATE public.proposals SET contact_id = item.survivor_id WHERE contact_id = item.duplicate_id;
    UPDATE public.referrals SET partner_contact_id = item.survivor_id WHERE partner_contact_id = item.duplicate_id;
    UPDATE public.referrals SET client_contact_id = item.survivor_id WHERE client_contact_id = item.duplicate_id;
    UPDATE public.sales SET contact_id = item.survivor_id WHERE contact_id = item.duplicate_id;
    UPDATE public.sales SET referred_by_contact_id = item.survivor_id WHERE referred_by_contact_id = item.duplicate_id;
    UPDATE public.tasks SET contact_id = item.survivor_id WHERE contact_id = item.duplicate_id;

    DELETE FROM public.contacts WHERE id = item.duplicate_id;
    removed_count := removed_count + 1;
  END LOOP;

  RAISE NOTICE 'Limpeza concluída: % fichas duplicadas removidas.', removed_count;
END
$$;
