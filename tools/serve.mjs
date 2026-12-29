import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const mime = {html:'text/html', js:'text/javascript', mjs:'text/javascript', svg:'image/svg+xml', css:'text/css', tsv:'text/tab-separated-values'};
const server = createServer(async (req,res)=>{
  // CI must never contact a forecast service, even if interception breaks.
  if (process.env.SAMEMOON_TEST==='1') res.setHeader('Content-Security-Policy',"connect-src 'self'");
  try {
    const path = new URL(req.url,'http://localhost').pathname;
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (!/^(?:(?:index|404)\.html|style\.css|icon\.svg|sw\.js|cities\.tsv|src\/[a-z]+\.mjs)$/.test(file)) throw Error();
    const data = await readFile(new URL(file,root));
    res.writeHead(200,{'Content-Type':mime[file.split('.').at(-1)]+'; charset=utf-8','Cache-Control':'no-cache'});
    res.end(data);
  } catch {
    res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});
    res.end(await readFile(new URL('404.html',root)));
  }
});
server.listen(4404,'127.0.0.1',()=>console.log('SameMoon · http://127.0.0.1:4404/'));
