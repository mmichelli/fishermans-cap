// Language: the link (?lang=sv), then what was chosen last, then the browser. Set before anything is drawn.
{
  const asked = new URLSearchParams(location.search).get('lang');
  let saved; try { saved = localStorage.getItem('fiskarmossa-lang') } catch (e) {}
  const known = l => l === 'sv' || l === 'en';
  document.documentElement.lang = known(asked) ? asked : known(saved) ? saved : /^sv/i.test(navigator.language) ? 'sv' : 'en';
}
