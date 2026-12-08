#!/usr/bin/env python3
"""Static files + shared SQLite personal bests. Run at the app root; no external dependencies."""
import argparse,json,sqlite3,time
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlparse,parse_qs
p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8765);p.add_argument('--host',default='127.0.0.1');p.add_argument('--root',default='.');p.add_argument('--db',default='../leaderboard.sqlite3');args=p.parse_args()
root=Path(args.root).resolve();database=Path(args.db).resolve()
def db():
 c=sqlite3.connect(database,timeout=10);c.execute('CREATE TABLE IF NOT EXISTS pb (boss TEXT, namekey TEXT, name TEXT, ms INTEGER, PRIMARY KEY(boss,namekey))');return c
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
 def reply(self,data,status=200):
  body=json.dumps(data).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def do_GET(self):
  u=urlparse(self.path)
  if u.path!='/api/leaderboards':
   if u.path.lower().endswith(('.sqlite3','.db','.sqlite3-wal','.sqlite3-shm','.sqlite3-journal','.db-wal','.db-shm','.db-journal')):self.send_error(403);return
   return super().do_GET()
  boss=parse_qs(u.query).get('boss',[''])[0]
  with db() as c:rows=c.execute('SELECT name,ms FROM pb WHERE boss=? ORDER BY ms,name LIMIT 100',(boss,)).fetchall()
  self.reply([dict(name=n,ms=ms) for n,ms in rows])
 def do_POST(self):
  if urlparse(self.path).path!='/api/leaderboards':self.send_error(404);return
  try:
   length=int(self.headers.get('Content-Length',0))
   if not 0<length<=4096:raise ValueError()
   d=json.loads(self.rfile.read(length));boss=d['boss'];name=d['name'].strip();ms=d['ms']
   if not isinstance(boss,str) or not 0<len(boss)<=80 or not 0<len(name)<=32 or type(ms)!=int or not 0<ms<=86400000 or any(ord(c)<32 for c in name+boss):raise ValueError()
   with db() as c:c.execute('INSERT INTO pb VALUES (?,?,?,?) ON CONFLICT(boss,namekey) DO UPDATE SET name=excluded.name,ms=excluded.ms WHERE excluded.ms<pb.ms',(boss,name.casefold(),name,ms))
   self.reply({'ok':True})
  except (ValueError,TypeError,KeyError,AttributeError):self.reply({'error':'Invalid submission'},400)
if __name__=='__main__':ThreadingHTTPServer((args.host,args.port),Handler).serve_forever()
