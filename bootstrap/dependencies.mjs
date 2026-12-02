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

export function parseDependencies(body, repo) {
  const references = new Map();
  const localRepo = repo.toLowerCase();
  // Consume URLs as a whole so their fragments and paths cannot become local shorthand.
  const tokens = /((?:[a-z][\w+.-]*:)?\/\/[^\s<>()\[\]`"']+)|(?<![\w./#-])(?:([\w.-]+\/[\w.-]+)#|#|GH-)(\d+)(?![\w/-])/gi;
  const githubTarget = /^https?:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(issues|pull)\/(\d+)\/?(?:[?#].*)?$/i;
  for (const [, url, qualifiedRepo, shorthand] of dependencySection(body).matchAll(tokens)) {
    const target = url && githubTarget.exec(url.replace(/[.,;:!]+$/, ''));
    if (url && !target) continue;
    const [, targetRepo = qualifiedRepo, kind, id = shorthand] = target || [];
    if (targetRepo && targetRepo.toLowerCase() !== localRepo) continue;
    const number = Number(id);
    if (!Number.isSafeInteger(number) || number < 1) continue;
    const pullOnly = kind?.toLowerCase() === 'pull';
    if (!pullOnly || !references.has(number)) references.set(number, { number, pullOnly });
  }
  return [...references.values()];
}
