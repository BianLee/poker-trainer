// Runs beside the simulator for test/tour.js: takes a picture when the page asks, and prints what it says. node helper.mjs DEVICE-ID FOLDER
import {createServer} from 'node:http';
import {execFile, spawn} from 'node:child_process';
const [id, folder] = process.argv.slice(2);
let film;
createServer((q, r) => {
  let body = ''; q.on('data', d => body += d); q.on('end', () => {
    const end = () => { r.writeHead(200, {'Access-Control-Allow-Origin': '*'}); r.end('ok'); }, [, what, name] = q.url.split('/');
    if (what === 'log') console.log(new Date().toISOString().slice(11, 19), body);
    if (what === 'snap' && /^[\w-]+$/.test(name)) return execFile('xcrun', ['simctl', 'io', id, 'screenshot', `${folder}/${name}.png`], {timeout: 60e3}, e => { if (e) console.log('no picture', name, e.message.slice(0, 200)); end(); });
    if (what === 'film' && name === 'start') film = spawn('xcrun', ['simctl', 'io', id, 'recordVideo', '--codec', 'h264', '--force', `${folder}/film.mp4`], {stdio: 'inherit'});
    if (what === 'film' && name === 'stop') { film.on('exit', end); return film.kill('SIGINT'); }
    end(); if (what === 'done') setTimeout(() => process.exit(0), 300);
  });
}).listen(8199, '127.0.0.1');
setTimeout(() => { console.log('the tour did not finish in time'); process.exit(1); }, 25 * 60e3);
