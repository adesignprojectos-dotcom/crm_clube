import assert from 'node:assert/strict';
import test from 'node:test';
import { parseContactsText } from './contactDocumentImport';

/**
 * Reproduz o ficheiro real "parceiros-2026-12-30_lista.csv": cabeçalho sem
 * coluna "Nome" (usa a 1.ª coluna), separador ";" e nomes que contêm as
 * letras de um cabeçalho ("wate**la**", "**Tel**mo") — antes, a leitura
 * parava na 7.ª linha e só 7 de 92 contactos eram identificados.
 */
const HEADER = 'parceiro;codigo;email;telefone;vendido_kz;vendas;a_receber_kz;recebida_kz;estado;desde';
const row = (nome: string, codigo: string, email: string, tel: string) =>
  `${nome};${codigo};${email};${tel};0;0;0;0;ACTIVO;28/12/2026`;

const realWorldCsv = [
  HEADER,
  row('Delfina Paulo Quindumbo', 'DF-DEL-X579', 'delfinapaulo235@gmail.com', '923255007'),
  row('Eugénio Congo', 'DF-EUG-9G49', 'zuacongo32@gmail.com', '942515641'),
  row('Enoque Gabriel', 'DF-ENO-82AX', 'enoquegabriel258@gmail.com', '945009108'),
  row('ANTONIA MUNHENGUE BERNARDO MAJOR', 'DF-ANT-KCCK', 'antoniabernardomajor@gmail.com', '244937952669'),
  row('Ana Manuel de Carvalho', 'DF-ANA-P7SF', 'sanyanadecarvalho@gmail.com', '939358631'),
  row('Janete Marta Mputo', 'DF-JAN-MPPV', 'janethmputo@gmail.com', '922153507'),
  row('Luis Luhaco', 'DF-LUI-UJVB', 'eduardoluhacoluis@gmail.com', '244930629744'),
  row('Marcos Kulimola Watela', 'DF-MAR-4YH5', 'marcoskulimola123@gmail.com', '930950041'),
  row('Sampaio Jimi', 'DF-SAM-79VQ', 'gimilsonsampaiogimilson@gmail.com', '924411455'),
  row('Mauro Manuel', 'DF-MAU-HSZU', 'leandrostelves@gmail.com', '935368685'),
  row('Teresa Celestino', 'DF-TER-72FL', 'teresacelestinotess@gmail.com', '930957503'),
  row('Telmo dos Santos', 'DF-TEL-1A2B', 'telmo@example.com', '911222333'),
  'Nota: lista actualizada em 30/12/2026',
].join('\r\n');

test('lê todas as linhas de uma lista sem coluna "Nome" e com nomes tipo "watela"/"Telmo"', () => {
  const rows = parseContactsText(realWorldCsv, 'Importação CSV');
  assert.equal(rows.length, 12, 'as 12 linhas de dados têm de ser lidas, não 7');
  assert.equal(rows[0].fullName, 'Delfina Paulo Quindumbo');
  assert.equal(rows[0].email, 'delfinapaulo235@gmail.com');
  assert.equal(rows[0].phone, '923255007');
  assert.equal(rows[7].fullName, 'Marcos Kulimola Watela', 'a linha com "watela" não interrompe a leitura');
  assert.equal(rows[7].phone, '930950041');
  assert.equal(rows[11].fullName, 'Telmo dos Santos', 'nome que começa com "Tel" também não interrompe');
});

test('uma linha curta no meio da lista não mata as linhas seguintes', () => {
  const csv = [
    'Nome,Email,Telefone',
    'Ana Silva,ana@x.ao,911111111',
    'Total: 1 contacto',
    'Bruno Costa,bruno@x.ao,922222222',
  ].join('\n');
  const rows = parseContactsText(csv, 'Importação CSV');
  assert.deepEqual(rows.map((r) => r.fullName), ['Ana Silva', 'Bruno Costa']);
});

test('uma segunda tabela (cabeçalho real) termina a leitura da primeira', () => {
  const csv = [
    'Nome,Email,Telefone',
    'Ana Silva,ana@x.ao,911111111',
    'Nome,Email,Telefone',
    'Bruno Costa,bruno@x.ao,922222222',
  ].join('\n');
  const rows = parseContactsText(csv, 'Importação CSV');
  assert.deepEqual(rows.map((r) => r.fullName), ['Ana Silva'], 'para no segundo cabeçalho');
});

test('cabeçalhos com "Tel." e "E-mail" continuam a ser reconhecidos', () => {
  const csv = ['Nome,E-mail,Tel.', 'Ana Silva,ana@x.ao,911 111 111'].join('\n');
  const rows = parseContactsText(csv, 'Importação CSV');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].email, 'ana@x.ao');
  assert.equal(rows[0].phone, '911 111 111');
});
