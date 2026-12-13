'use strict';
const axios = require('axios');

async function probe(url) {
  try {
    const res = await axios.head(url, {
      timeout: 15000,
      maxRedirects: 5,
      validateStatus: () => true,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    const ct = String(res.headers['content-type'] || res.headers['Content-Type'] || '');
    const cl = res.headers['content-length'] || res.headers['Content-Length'];
    return { ct, total: cl ? Number(cl) : 0, status: res.status };
  } catch (e) {
    try {
      const res = await axios.get(url, {
        timeout: 15000,
        maxRedirects: 5,
        responseType: 'stream',
        headers: { Range: 'bytes=0-0', 'User-Agent': 'Mozilla/5.0' },
        validateStatus: () => true,
      });
      const ct = String(res.headers['content-type'] || '');
      const cl = res.headers['content-range']?.split('/')?.[1] || res.headers['content-length'] || 0;
      res.data.destroy?.();
      return { ct, total: Number(cl) || 0, status: res.status };
    } catch {
      return { ct: '', total: 0, status: 0 };
    }
  }
}

async function getBuffer(url, { maxMB = 60 } = {}) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 120000,
    maxRedirects: 5,
    maxContentLength: maxMB * 1048576,
    maxBodyLength: maxMB * 1048576,
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  return Buffer.from(res.data);
}

module.exports = { probe, getBuffer };
