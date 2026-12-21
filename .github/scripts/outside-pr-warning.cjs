'use strict';
const {readFileSync} = require('node:fs');

const LABEL = 'outside contributor';
const MARKER = '<!-- outside-pr-warning -->';

// Reads one login per line; blank lines and # comments are ignored.
function parseKnown(text) {
  return new Set(
    text
      .split(/\r?\n/)
      .map((line) => line.replace(/#.*/, '').trim().toLowerCase())
      .filter(Boolean),
  );
}

function isKnown(login, owner, known) {
  const name = String(login || '').toLowerCase();
  return name !== '' && (name === String(owner).toLowerCase() || known.has(name));
}

function warning(owner, login) {
  return `${MARKER}
@${owner} this pull request is from **@${login}**, who is not on the known-contributors list (\`.github/known-contributors.txt\`).

Before approving its CI run or merging it, check who opened it and read every changed file. If you know this person, add their login to the list.`;
}

// Runs from the base branch only; never checks out or executes pull request code.
async function run({github, context, core}, knownText = readFileSync('.github/known-contributors.txt', 'utf8')) {
  const pr = context.payload.pull_request;
  const {owner, repo} = context.repo;
  const login = pr.user && pr.user.login;
  if (isKnown(login, owner, parseKnown(knownText))) {
    core.info(`${login} is a known contributor.`);
    return 'known';
  }
  core.warning(`Pull request #${pr.number} is from ${login}, who is not on the known-contributors list.`);
  await github.rest.issues.addLabels({owner, repo, issue_number: pr.number, labels: [LABEL]});
  const comments = await github.paginate(github.rest.issues.listComments, {owner, repo, issue_number: pr.number, per_page: 100});
  if (!comments.some((c) => (c.body || '').includes(MARKER))) {
    await github.rest.issues.createComment({owner, repo, issue_number: pr.number, body: warning(owner, login)});
  }
  return 'warned';
}

module.exports = {LABEL, MARKER, parseKnown, isKnown, warning, run};
