import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, asks } from '../scripts/claim.mjs';

const issue = (labels = ['good first issue'], assignees = [], more = {}) => ({ state: 'open', labels: labels.map((name) => ({ name })), assignees: assignees.map((login) => ({ login })), ...more });
const comment = (body = "I'd like to work on this", more = {}) => ({ body, user: { login: 'ana', type: 'User' }, author_association: 'NONE', ...more });

test('a comment that asks for the issue is told from one that only talks about it', () => {
  for (const yes of ["I'd like to work on this", 'I’ll take this one!', 'Can I take this?', '/take', 'Please assign this to me.', "> Leave a comment\n\nI'd love to do this one", 'Hi! I want to work on this issue.', "I'll take it. Two wings and stripes."]) assert.ok(asks(yes), yes);
  for (const no of ['Opened #421 for this', "I can't work on this any more", "> I'd like to work on this\n\nIs it still free?", "I'll take a look at the other one", 'How big should it be?', "I'll do it later maybe", '@ben do you want to take this?']) assert.ok(!asks(no), no);
});

test('the first who asks gets it, and three at once is the most', () => {
  assert.equal(answer({ issue: issue(), comment: comment() }), 'ana');
  assert.equal(answer({ issue: issue(undefined, ['ben']), comment: comment() }), null);
  assert.equal(answer({ issue: issue(), comment: comment(), busy: 2 }), 'ana');
  assert.equal(answer({ issue: issue(), comment: comment(), busy: 3 }), null);
});

test('bigger jobs, issues for many people, pull requests, bots and our own comments are left alone', () => {
  for (const labels of [['help wanted', 'bigger job'], ['good first issue', 'open to many'], ['rfc'], []]) assert.equal(answer({ issue: issue(labels), comment: comment() }), null);
  assert.equal(answer({ issue: issue(undefined, [], { pull_request: {} }), comment: comment() }), null);
  assert.equal(answer({ issue: issue(undefined, [], { state: 'closed' }), comment: comment() }), null);
  assert.equal(answer({ issue: issue(), comment: comment(undefined, { author_association: 'OWNER' }) }), null);
  assert.equal(answer({ issue: issue(), comment: comment(undefined, { user: { login: 'x[bot]', type: 'Bot' } }) }), null);
});
