#!/usr/bin/env python3
"""Read only planned public official pages; never accept a student account or search URL."""
import datetime, json, re, sys, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from html.parser import HTMLParser
HOSTS = {'w3.braude.ac.il', 'info.braude.ac.il', 'braude.ac.il'}
UA = 'BraudeAcademicAssistant/0.3 (bounded public information lookup)'
def safe(url):
 try:
  p = urllib.parse.urlsplit(url)
  if p.scheme != 'https' or p.hostname not in HOSTS or p.username or p.password or p.port not in (None, 443):return False
  decoded = urllib.parse.unquote(p.path).lower()
  if '..' in decoded or re.search(r'login|wp-admin|wp-json|search|account|menucall|register', decoded):return False
  if p.query and not (p.hostname == 'info.braude.ac.il' and p.path.lower() == '/yedion/fireflyweb.aspx' and p.query == 'prgname=Enter_Search'):return False
  return True
 except ValueError:return False
class PublicPage(HTMLParser):
 def __init__(self):
  super().__init__();self.skip = 0;self.in_title = False;self.title = [];self.text = [];self.links = [];self.anchor = None
 def handle_starttag(self, tag, attrs):
  a = dict(attrs)
  if tag in ('script', 'style', 'noscript', 'nav', 'header', 'footer'):self.skip += 1
  if tag == 'title':self.in_title = True
  if tag in ('p', 'br', 'div', 'li', 'tr', 'h1', 'h2', 'h3'):self.text.append('\n')
  if tag in ('td', 'th'):self.text.append(' | ')
  if tag == 'a' and not self.skip:self.anchor = [a.get('href', ''), '']
 def handle_endtag(self, tag):
  if tag in ('script', 'style', 'noscript', 'nav', 'header', 'footer'):self.skip = max(0, self.skip - 1)
  if tag == 'title':self.in_title = False
  if tag == 'a' and self.anchor:self.links.append(self.anchor);self.anchor = None
 def handle_data(self, text):
  if self.in_title:self.title.append(text)
  if not self.skip:
   self.text.append(text)
   if self.anchor:self.anchor[1] += text
class Fetcher:
 def __init__(self):
  self.last = 0;self.robots = {};self.delay = 1.2
  owner = self
  class Redirect(urllib.request.HTTPRedirectHandler):
   def redirect_request(self, req, fp, code, msg, headers, url):
    if not safe(url) or not owner.allowed(url):raise ValueError('redirect_blocked')
    return super().redirect_request(req, fp, code, msg, headers, url)
  self.opener = urllib.request.build_opener(Redirect())
 def request(self, url):
  time.sleep(max(0, self.delay - (time.monotonic() - self.last)));self.last = time.monotonic()
  return self.opener.open(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=10)
 def allowed(self, url):
  origin = 'https://' + urllib.parse.urlsplit(url).netloc
  if origin not in self.robots:
   # A pending marker fails closed if robots itself redirects recursively.
   self.robots[origin] = False
   try:
    with self.request(origin + '/robots.txt') as r:
     body = r.read(200001)
     if len(body) > 200000:return False
     parser = urllib.robotparser.RobotFileParser();parser.parse(body.decode('utf8', 'replace').splitlines());self.robots[origin] = parser
   except urllib.error.HTTPError as e:self.robots[origin] = e.code == 404
   except Exception:self.robots[origin] = False
  policy = self.robots[origin]
  if isinstance(policy, bool):return policy
  self.delay = max(self.delay, float(policy.crawl_delay(UA) or policy.crawl_delay('*') or 0))
  return policy.can_fetch(UA, url)
 def fetch(self, url):
  record = {'url': url, 'retrievedAt': datetime.datetime.now(datetime.timezone.utc).isoformat()}
  try:
   if not safe(url):raise ValueError('public_url_policy')
   if not self.allowed(url):record.update(status='robots_unavailable_or_disallowed');return record
   with self.request(url) as r:
    record['httpStatus'] = r.status
    if r.headers.get_content_type() != 'text/html':record.update(status='unsupported_document');return record
    body = r.read(2000001)
    if len(body) > 2000000:record.update(status='size_limit');return record
    html = body.decode(r.headers.get_content_charset() or 'utf8', 'replace')
    fragment = urllib.parse.urlsplit(url).fragment
    if fragment:
     if not re.fullmatch(r'section-id-\d+', fragment):record.update(status='unsupported_section');return record
     parts = re.split(r"id=['\"]" + re.escape(fragment) + r"['\"]", html, maxsplit=1)
     if len(parts) != 2:record.update(status='section_not_found');return record
     html = re.split(r"id=['\"]section-id-\d+['\"]", parts[1], maxsplit=1)[0]
    page = PublicPage();page.feed(html)
    text = '\n'.join(x.strip() for x in ''.join(page.text).splitlines() if x.strip())
    if re.search(r'captcha|verify you are human|access denied', text, re.I):record.update(status='access_challenge');return record
    links = [];seen = set()
    for href, title in page.links:
     target = urllib.parse.urljoin(r.url, href)
     if safe(target) and target not in seen and title.strip():links.append({'url': target, 'title': ' '.join(title.split())[:180]});seen.add(target)
    record.update(status='accessed', url=url, title=''.join(page.title).strip(), text=text[:160000], links=links[:250])
  except urllib.error.HTTPError as e:record.update(status='http_error', httpStatus=e.code, error='HTTP ' + str(e.code))
  except Exception:record.update(status='unavailable', error='המקור לא נגיש כרגע דרך החיבור המותר; לא בוצעה עקיפה.')
  return record
if __name__ == '__main__':
 try:
  payload = json.loads(sys.argv[1]);urls = payload['urls']
  if not isinstance(urls, list) or not 1 <= len(urls) <= 2 or any(not isinstance(u, str) or not safe(u) for u in urls):raise ValueError('Invalid public source plan')
  worker = Fetcher();print(json.dumps({'pages': [worker.fetch(url) for url in urls]}, ensure_ascii=False))
 except Exception:print(json.dumps({'pages': [], 'error': 'Invalid public source plan'}));sys.exit(1)
