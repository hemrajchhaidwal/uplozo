import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDevTestPage } from '../../src/lib/devpage.js';

test('DEV test hooks: only the W3Schools Try-it page', () => {
  for (const u of ['https://www.w3schools.com/tags/tryit.asp?filename=tryhtml5_input_type_file', 'https://www.w3schools.com/tags/tryit.asp', 'https://www.w3schools.com/tags/tryit.asp#x']) assert.equal(isDevTestPage(u), true, u);
  for (const u of ['http://www.w3schools.com/tags/tryit.asp', 'https://www.w3schools.com/tags/tryit.aspx', 'https://www.w3schools.com/tags/tag_input.asp', 'https://w3schools.com/tags/tryit.asp',
    'https://www.w3schools.com.evil.example/tags/tryit.asp', 'https://evil.example/https://www.w3schools.com/tags/tryit.asp', 'https://ssc.gov.in/', 'about:blank', '', null, undefined]) assert.equal(isDevTestPage(u), false, String(u));
});
