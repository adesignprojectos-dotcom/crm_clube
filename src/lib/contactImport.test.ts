import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_IMPORT_LIMIT,
  findExistingContact,
  normalizeContactIdentity,
  previewImportRows,
  type ExistingContactRecord,
  type ImportRow,
} from './contactImport';

const base: ExistingContactRecord[] = [
  { id: 'c1', fullName: 'Ana Silva', email: 'ana@empresa.ao', phone: '+244 923 111 222', whatsapp: '' },
  { id: 'c2', fullName: 'Bruno Costa', email: '', phone: '923444555', whatsapp: '923444555' },
  { id: 'c3', fullName: 'Contacto Arquivado', email: 'antigo@x.ao', phone: '', whatsapp: '', archived: true },
];

test('normaliza identidades de contacto para comparação', () => {
  assert.equal(normalizeContactIdentity(' +244 (923) 111-222 '), '244923111222');
  assert.equal(normalizeContactIdentity('ANA@Empresa.AO'), 'ana@empresaao', 'pontos também são removidos (regra histórica)');
  assert.equal(normalizeContactIdentity(null), '');
});

test('encontra contactos já cadastrados por email, telefone ou whatsapp', () => {
  assert.equal(findExistingContact({ email: 'ana@empresa.ao' }, base)?.id, 'c1');
  assert.equal(findExistingContact({ phone: '+244 923 111 222' }, base)?.id, 'c1');
  assert.equal(findExistingContact({ whatsapp: '923 444 555' }, base)?.id, 'c2');
  assert.equal(findExistingContact({ email: 'antigo@x.ao' }, base), null, 'contactos arquivados não contam');
  assert.equal(findExistingContact({ email: '', phone: '', whatsapp: '' }, base), null, 'sem identidade não compara');
});

test('pré-análise separa novos, já cadastrados, repetidos e fora do limite', () => {
  const rows: ImportRow[] = [
    { fullName: 'Ana Silva', email: 'ana@empresa.ao' },
    { fullName: 'Novo Um', email: 'novo1@x.ao' },
    { fullName: 'Novo Um repetido', email: 'novo1@x.ao' },
    { fullName: 'Novo Dois', phone: '+244 911 000 111' },
    { fullName: 'Novo Três', email: 'novo3@x.ao' },
  ];

  const preview = previewImportRows(rows, base, 4);

  assert.equal(preview.total, 5);
  assert.equal(preview.limit, 4);
  assert.equal(preview.fresh.length, 2, 'só a primeira ocorrência de cada identidade é nova');
  assert.equal(preview.registered.length, 1);
  assert.equal(preview.registered[0].contact.id, 'c1');
  assert.equal(preview.registered[0].rowName, 'Ana Silva');
  assert.equal(preview.repeated.length, 1);
  assert.equal(preview.overLimit, 1);
});

test('sem limite definido usa o limite por omissão de importação', () => {
  const preview = previewImportRows([{ fullName: 'A', email: 'a@x.ao' }], base, 0);
  assert.equal(preview.limit, DEFAULT_IMPORT_LIMIT);
  assert.equal(DEFAULT_IMPORT_LIMIT, 500);
});
