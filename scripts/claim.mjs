// Gives an open issue to the first person who asks for it in a comment, so two people don't make the same
// thing. It says nothing: GitHub tells the person, and the talking is for us. Run by .github/workflows/claim.yml. What it does not understand it leaves to us.
import { pathToFileURL } from 'node:url';

const MANY = 'open to many', BIG = 'bigger job', MOST = 3;
const ASKS = [
  /^\/(take|claim)\b/,
  /\b(i'?d like to|i'?d love to|i would like to|i would love to|i want to|i'?ll|i will|i can|can i|could i|may i|let me|happy to) (please )?(take|claim|grab|pick up|work on|do|try|make|build) (this|it|that)\b(?! (later|tomorrow|next))/,
  /\b(assign|give) (this|it)( issue| one)? to me\b/,
  /^(i'?ll take (this|it)|mine|dibs)[.! ]*$/,
];
// Does a comment ask for the issue? Quoted lines are somebody else's words, and a long comment is a talk, not a claim.
export const asks = (text) => {
  const own = text.split('\n').filter((l) => !/^\s*>/.test(l)).join(' ').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
  return own.length <= 600 && ASKS.some((a) => a.test(own));
};

// Who gets the issue after one comment, or null to leave it to us: taken already, more than three at once, a bigger job
// that needs a plan first. `busy` is how many open issues the person has.
export function answer({ issue, comment, busy = 0 }) {
  const labels = issue.labels.map((l) => l.name);
  if (issue.pull_request || issue.state !== 'open' || issue.assignees.length || comment.user.type === 'Bot' || comment.author_association === 'OWNER') return null;
  if (!asks(comment.body) || busy >= MOST || labels.includes(MANY) || labels.includes(BIG)) return null;
  return labels.some((l) => l === 'good first issue' || l === 'medium job' || l === 'help wanted') ? comment.user.login : null;
}

async function main() {
  const { REPO: repo, NUMBER: number, COMMENT: id, GH_TOKEN: token } = process.env;
  const api = async (path, body) => {
    const res = await fetch(`https://api.github.com/repos/${repo}/${path}`, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
    return res.json();
  };
  // Read afresh rather than from the event: somebody may have got it a moment ago.
  const [issue, comment] = await Promise.all([api(`issues/${number}`), api(`issues/comments/${id}`)]);
  const mine = asks(comment.body) ? await api(`issues?state=open&per_page=100&assignee=${encodeURIComponent(comment.user.login)}`) : [];
  const who = answer({ issue, comment, busy: mine.filter((i) => !i.pull_request).length });
  if (who) await api(`issues/${number}/assignees`, { assignees: [who] });
  console.log(who ? `#${number} is for ${who}.` : 'Nothing to do.');
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
