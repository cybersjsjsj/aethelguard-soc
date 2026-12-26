'use strict';

// Netlify Function adapter: runs the existing Node HTTP server as a Lambda handler.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const SRC_DATA = path.join(__dirname, 'data');
const TMP_DATA = path.join(os.tmpdir(), 'aethelguard-data');

// Netlify's function filesystem is read-only except /tmp — copy seed data there.
try {
  fs.mkdirSync(TMP_DATA, { recursive: true });
  for (const f of fs.readdirSync(SRC_DATA)) {
    const src = path.join(SRC_DATA, f);
    const dst = path.join(TMP_DATA, f);
    try {
      // auth_config.json is deploy-time config, not user data — always refresh it.
      if (fs.statSync(src).isFile() && (f === 'auth_config.json' || !fs.existsSync(dst))) fs.copyFileSync(src, dst);
    } catch (_) {}
  }
} catch (_) {}
process.env.AETHEL_DATA_DIR = TMP_DATA;

const serverless = require('serverless-http');
const { server } = require('../../server.js');
const proxy = serverless(server, { binary: false });

let connectLambda = null;
try {
  ({ connectLambda } = require('@netlify/blobs'));
} catch (_) {}

exports.handler = async (event, context) => {
  // Lambda compatibility rejimində Netlify Blobs kontekstini qoş
  if (connectLambda) {
    try {
      connectLambda(event);
    } catch (err) {
      console.error('[api] Netlify Blobs konteksti qoşulmadı:', err && err.message ? err.message : err);
    }
  }

  let p = event.path || '/';
  p = p.replace(/^\/\.netlify\/functions\/api/, '');
  if (!p.startsWith('/')) p = '/' + p;
  if (!p.startsWith('/api')) p = '/api' + p;

  // Lambda cannot hold an infinite SSE stream — send one event and close.
  if (p === '/api/threats/stream') {
    const payload = {
      cve: { cveID: 'CVE-2021-44228', knownRansomwareCampaignUse: 'Known' },
      severity: 'CRITICAL',
      time: new Date().toISOString()
    };
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Access-Control-Allow-Origin': '*'
      },
      body:
        'event: connected\ndata: {"message":"AethelGuard SOC Real-Time Stream Connected"}\n\n' +
        'event: threat\ndata: ' + JSON.stringify(payload) + '\n\n'
    };
  }

  const qs = event.rawQueryString
    ? '?' + event.rawQueryString
    : event.queryStringParameters
      ? '?' + new URLSearchParams(event.queryStringParameters).toString()
      : '';
  const host = (event.headers && (event.headers.host || event.headers.Host)) || 'localhost';
  event.path = p;
  event.rawUrl = 'https://' + host + p + qs;
  return proxy(event, context);
};
