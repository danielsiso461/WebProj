import importlib.util, pathlib, unittest, io, urllib.error
spec=importlib.util.spec_from_file_location('worker',pathlib.Path(__file__).resolve().parents[1]/'scripts/live-retrieve.py')
worker=importlib.util.module_from_spec(spec);spec.loader.exec_module(worker)
class SourcesTest(unittest.TestCase):
 def test_public_url_policy(self):
  for url in ['http://w3.braude.ac.il/','https://127.0.0.1/','https://w3.braude.ac.il.evil.example/','https://name:secret@w3.braude.ac.il/','https://w3.braude.ac.il:8080/','https://w3.braude.ac.il/wp-admin/','https://w3.braude.ac.il/?s=anything','https://w3.braude.ac.il/%77p-admin/','https://info.braude.ac.il/yedion/fireflyweb.aspx?prgname=MenuCall']:
   self.assertFalse(worker.safe(url),url)
  self.assertTrue(worker.safe('https://w3.braude.ac.il/forms/'))
  self.assertTrue(worker.safe('https://info.braude.ac.il/yedion/fireflyweb.aspx?prgname=Enter_Search'))
 def test_robots_and_unavailable_fail_closed(self):
  f=worker.Fetcher();f.request=lambda url:io.BytesIO(b'User-agent: *\nDisallow: /private/\n')
  self.assertFalse(f.allowed('https://w3.braude.ac.il/private/'))
  self.assertTrue(f.allowed('https://w3.braude.ac.il/forms/'))
  g=worker.Fetcher()
  def unavailable(url):raise OSError('offline')
  g.request=unavailable
  self.assertFalse(g.allowed('https://w3.braude.ac.il/forms/'))
 def test_main_page_excludes_scripts_and_navigation(self):
  p=worker.PublicPage();p.feed('<title>Official</title><nav>not content</nav><main><p>Public fact</p><script>secret()</script><a href="/forms/">Forms</a></main>')
  self.assertIn('Public fact',''.join(p.text));self.assertNotIn('secret',''.join(p.text));self.assertNotIn('not content',''.join(p.text));self.assertEqual(p.links,[['/forms/','Forms']])
 def test_masters_section_isolation(self):
  from email.message import Message
  class Response(io.BytesIO):
   status=200
   url='https://w3.braude.ac.il/shnaton-26-27/msc/'
   headers=Message()
  Response.headers['Content-Type']='text/html; charset=utf-8'
  html=b"<div id='section-id-3'></div><p>OTHER PROGRAM CONTENT</p><div id='section-id-4'></div><p>SELECTED PROGRAM CONTENT</p><div id='section-id-5'></div><p>ANOTHER PROGRAM CONTENT</p>"
  f=worker.Fetcher();f.allowed=lambda url:True;f.request=lambda url:Response(html)
  result=f.fetch(Response.url+'#section-id-4')
  self.assertEqual(result['httpStatus'],200)
  self.assertIn('SELECTED PROGRAM CONTENT',result['text'])
  self.assertNotIn('OTHER PROGRAM CONTENT',result['text'])
  self.assertNotIn('ANOTHER PROGRAM CONTENT',result['text'])
  self.assertTrue(result['url'].endswith('#section-id-4'))
if __name__=='__main__':unittest.main()
