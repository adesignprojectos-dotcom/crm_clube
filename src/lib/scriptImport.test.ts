import assert from 'node:assert/strict';
import test from 'node:test';
import { describeDetection, parseScriptsText } from './scriptImport';

test('detecta um único script em texto simples (título + mensagem)', () => {
  const parse = parseScriptsText('Boas-vindas ao parceiro\nOlá {{nome}}, seja bem-vindo à parceria!');
  assert.equal(parse.scripts.length, 1);
  assert.equal(parse.scripts[0].title, 'Boas-vindas ao parceiro');
  assert.equal(parse.scripts[0].message, 'Olá {{nome}}, seja bem-vindo à parceria!');
  assert.equal(describeDetection(parse), '1 script detectado');
});

test('detecta vários scripts em blocos Campo: valor separados por ---', () => {
  const text = [
    'Título: Boas-vindas ao parceiro',
    'Categoria: Parceiros',
    'Canal: WhatsApp',
    'Mensagem:',
    'Olá {{nome}},',
    'bem-vindo!',
    '',
    '---',
    '',
    'Título: Seguimento pós-proposta',
    'Canal: Telefone',
    'Mensagem: Olá {{nome}}, viu a proposta?',
    'Próximo passo: Agendar chamada',
  ].join('\n');

  const parse = parseScriptsText(text);
  assert.equal(parse.scripts.length, 2);
  assert.equal(parse.format, 'blocos');

  const [first, second] = parse.scripts;
  assert.equal(first.title, 'Boas-vindas ao parceiro');
  assert.equal(first.category, 'Parceiros');
  assert.equal(first.channel, 'WhatsApp');
  assert.equal(first.message, 'Olá {{nome}},\nbem-vindo!', 'a mensagem multiline é preservada');
  assert.equal(second.title, 'Seguimento pós-proposta');
  assert.equal(second.recommendedNextStep, 'Agendar chamada');
  assert.match(describeDetection(parse), /^2 scripts detectados/);
});

test('lê JSON com array de scripts e campos em português', () => {
  const json = JSON.stringify([
    { titulo: 'Abordagem', categoria: 'WhatsApp', canal: 'WhatsApp', mensagem: 'Olá {{nome}}', argumentos: ['a', 'b'] },
    { title: 'Seguimento', message: 'Segunda mensagem' },
  ]);
  const parse = parseScriptsText(json);
  assert.equal(parse.format, 'json');
  assert.equal(parse.scripts.length, 2);
  assert.equal(parse.scripts[0].title, 'Abordagem');
  assert.equal(parse.scripts[0].argumentsList, 'a\nb');
  assert.equal(parse.scripts[1].message, 'Segunda mensagem');
});

test('JSON inválido devolve erro em vez de quebrar', () => {
  const parse = parseScriptsText('[{"titulo": ');
  assert.equal(parse.scripts.length, 0);
  assert.ok(parse.error);
  assert.match(describeDetection(parse), /JSON inválido/);
});

test('conteúdo vazio não detecta scripts', () => {
  const parse = parseScriptsText('   ');
  assert.equal(parse.scripts.length, 0);
  assert.match(describeDetection(parse), /Cole ou carregue/);
});
