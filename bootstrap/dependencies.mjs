function dependencySection(body) {
  const lines = [];
  let inSection = false;
  let inComment = false;
  let fence;
  for (let line of (body ?? '').split(/\r?\n/)) {
    const fenceLine = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (fenceLine?.[1].startsWith(fence) && !fenceLine[2].trim()) fence = undefined;
      continue;
    }
    if (!inComment && fenceLine) {
      fence = fenceLine[1];
      continue;
    }
    if (inComment) {
      const end = line.indexOf('-->');
      if (end < 0) continue;
      line = ` ${line.slice(end + 3)}`;
      inComment = false;
    }
    line = line.replace(/<!--.*?(-->|$)/g, (_, end) => {
      inComment = !end;
      return ' ';
    });
    const heading = /^ {0,3}(#{1,6})(?=[ \t]|$)[ \t]*(.*)$/.exec(line);
    if (heading && heading[1].length <= 2) {
      if (inSection) break;
      inSection = heading[1] === '##' && /^Dependencies(?:[ \t]+#+)?[ \t]*$/i.test(heading[2]);
    } else if (inSection) lines.push(line);
  }
  return lines.join('\n');
}

// Match inline links before scanning for standalone references. Neither the label nor the
// optional title identifies a dependency, even if the destination resolves to no local target.
const linkLabel = /\[(?:\\.|[^\[\]\\]|\[(?:\\.|[^\[\]\\])*\])*\]/;
const linkDestination = /(?:<(?<angled>[^<>\n]*)>|(?<bare>(?:\\.|[^\s()\\<>]|\((?:\\.|[^\s()\\<>])*\))*))/;
const linkTitle = /(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\((?:\\.|[^()\\])*\))/;
const inlineLink = new RegExp(`${linkLabel.source}\\(\\s*${linkDestination.source}(?:\\s+${linkTitle.source})?\\s*\\)`);
// Consume standalone URLs as a whole so fragments and paths cannot become local shorthand.
const urlToken = /(?<url>(?:[a-z][\w+.-]*:)?\/\/[^\s<>()\[\]`"']+)/;
const shorthandToken = /(?<![\w./#-])(?:(?<qualifiedRepo>[\w.-]+\/[\w.-]+)#|#|GH-)(?<shorthand>\d+)(?![\w/-])/;
const tokens = new RegExp(`${inlineLink.source}|${urlToken.source}|${shorthandToken.source}`, 'gi');
const githubTarget = /^https?:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(issues|pull)\/(\d+)\/?(?:[?#].*)?$/i;

export function parseDependencies(body, repo) {
  const references = new Map();
  const localRepo = repo.toLowerCase();
  for (const { groups: { angled, bare, url, qualifiedRepo, shorthand } } of dependencySection(body).matchAll(tokens)) {
    const destination = angled ?? bare ?? url?.replace(/[.,;:!]+$/, '');
    const target = destination !== undefined && githubTarget.exec(destination);
    if (destination !== undefined && !target) continue;
    const [, targetRepo = qualifiedRepo, kind, id = shorthand] = target || [];
    if (targetRepo && targetRepo.toLowerCase() !== localRepo) continue;
    const number = Number(id);
    if (!Number.isSafeInteger(number) || number < 1) continue;
    const pullOnly = kind?.toLowerCase() === 'pull';
    if (!pullOnly || !references.has(number)) references.set(number, { number, pullOnly });
  }
  return [...references.values()];
}
