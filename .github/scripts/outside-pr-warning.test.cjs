'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const yaml = require('js-yaml');
const {LABEL, MARKER, parseKnown, isKnown, run} = require('./outside-pr-warning.cjs');

function fake(login, existingComments = []) {
  const calls = {labels: [], comments: [], warnings: []};
  const github = {
    paginate: async () => existingComments,
    rest: {issues: {
      addLabels: async (args) => calls.labels.push(args),
      createComment: async (args) => calls.comments.push(args),
      listComments: () => {},
    }},
  };
  const context = {repo: {owner: 'sefaction', repo: 'MTG-Archives'}, payload: {pull_request: {number: 7, user: {login}}}};
  const core = {info: () => {}, warning: (m) => calls.warnings.push(m)};
  return {calls, args: {github, context, core}};
}

test('parses logins, ignoring comments, blanks and case', () => {
  assert.deepEqual([...parseKnown('# note\nSefaction\n\n  Friend  # pal\r\n')], ['sefaction', 'friend']);
});

test('owner is always known; unlisted and missing logins are not', () => {
  const known = parseKnown('friend');
  assert.equal(isKnown('SEFACTION', 'sefaction', known), true);
  assert.equal(isKnown('Friend', 'sefaction', known), true);
  assert.equal(isKnown('stranger', 'sefaction', known), false);
  assert.equal(isKnown(undefined, 'sefaction', known), false);
});

test('known author gets no label or comment', async () => {
  const {calls, args} = fake('friend');
  assert.equal(await run(args, 'friend\n'), 'known');
  assert.deepEqual(calls, {labels: [], comments: [], warnings: []});
});

test('unknown author is labelled, warned and the owner is mentioned once', async () => {
  const {calls, args} = fake('stranger');
  assert.equal(await run(args, 'friend\n'), 'warned');
  assert.deepEqual(calls.labels[0].labels, [LABEL]);
  assert.equal(calls.comments.length, 1);
  assert.match(calls.comments[0].body, /@sefaction/);
  assert.match(calls.comments[0].body, /@stranger/);
  assert.equal(calls.warnings.length, 1);
});

test('reopening does not post a second warning', async () => {
  const {calls, args} = fake('stranger', [{body: `${MARKER}\nearlier`}]);
  await run(args, '');
  assert.equal(calls.labels.length, 1);
  assert.equal(calls.comments.length, 0);
});

test('workflow never checks out pull request code', () => {
  const wf = yaml.load(readFileSync('.github/workflows/outside-pr-warning.yml', 'utf8'));
  assert.deepEqual(Object.keys(wf.on), ['pull_request_target']);
  const steps = wf.jobs.warn.steps;
  const checkout = steps.find((s) => String(s.uses).startsWith('actions/checkout@'));
  assert.equal(checkout.with.ref, '${{ github.event.repository.default_branch }}');
  assert.equal(checkout.with['persist-credentials'], false);
  assert.doesNotMatch(JSON.stringify(steps), /pull_request\.head|github\.head_ref/);
});

test('repository owner is on the known list file', () => {
  assert.equal(parseKnown(readFileSync('.github/known-contributors.txt', 'utf8')).has('sefaction'), true);
});
