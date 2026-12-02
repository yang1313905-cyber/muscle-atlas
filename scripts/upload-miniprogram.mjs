#!/usr/bin/env node
/**
 * Official `miniprogram-ci` upload & preview helper.
 * Reads the upload private key strictly from WX_PRIVATE_KEY_PATH (NEVER hardcode secrets in git!).
 *
 * Usage:
 *   WX_PRIVATE_KEY_PATH=/abs/path/to/private.wxf59fea0aebc560d9.key \
 *   npm run upload:mp -- --mode preview|upload|both --version 1.0.0 --desc "首版提审"
 */

import fs from 'node:fs';
import path from 'node:path';

const projectConfigPath = path.join(process.cwd(), 'project.config.json');
const defaultAppId = fs.existsSync(projectConfigPath)
  ? JSON.parse(fs.readFileSync(projectConfigPath, 'utf8')).appid
  : '';

const appid = (process.env.WX_APPID || defaultAppId || '').trim();
const privateKeyPath = process.env.WX_PRIVATE_KEY_PATH?.trim();

const args = process.argv.slice(2);
const readFlag = (name, fallback) => {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
};

const mode = readFlag('mode', 'upload');
const version = readFlag('version', '1.0.0');
const desc = readFlag('desc', '肌图志 Muscle Atlas 小程序版本');

if (!appid || appid === 'touristappid') {
  console.error('缺少有效的微信小程序 AppID（请设置 WX_APPID 或更新 project.config.json）。');
  process.exit(1);
}

if (!privateKeyPath) {
  console.error('缺少必要环境变量：WX_PRIVATE_KEY_PATH。');
  console.error('示例：WX_PRIVATE_KEY_PATH=/path/to/private.wx....key npm run upload:mp');
  process.exit(1);
}

if (!fs.existsSync(privateKeyPath)) {
  console.error(`未找到上传密钥文件：${privateKeyPath}`);
  process.exit(1);
}

/**
 * Normalizes a PEM private key whether read from a raw .key file or pasted via a single-line input.
 */
function normalizePemPrivateKey(raw) {
  let trimmed = raw.trim().replace(/^['"]|['"]$/g, '');
  if (!trimmed.includes('-----BEGIN') && fs.existsSync(trimmed) && fs.statSync(trimmed).isFile()) {
    trimmed = fs.readFileSync(trimmed, 'utf8').trim();
  }
  const match = trimmed.match(/(-----BEGIN [A-Z0-9 ]+-----)([\s\S]+?)(-----END [A-Z0-9 ]+-----)/);
  if (!match) {
    throw new Error('上传密钥格式无效：未检测到标准 PEM 头尾（-----BEGIN ... PRIVATE KEY-----）。');
  }
  const [, header, body, footer] = match;
  const compactBase64 = body.replace(/\s+/g, '');
  const wrapped = compactBase64.match(/.{1,64}/g)?.join('\n') ?? compactBase64;
  return `${header}\n${wrapped}\n${footer}\n`;
}

let privateKey;
try {
  privateKey = normalizePemPrivateKey(fs.readFileSync(privateKeyPath, 'utf8'));
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

let ci;
try {
  ci = await import('miniprogram-ci');
} catch {
  console.error('尚未安装 miniprogram-ci，请先运行：npm i -D miniprogram-ci');
  process.exit(1);
}

const ciMod = ci.default ?? ci;
const project = new ciMod.Project({
  appid,
  type: 'miniProgram',
  projectPath: path.join(process.cwd(), 'miniprogram'),
  privateKey,
  ignores: ['node_modules/**/*'],
});

const setting = {
  es6: true,
  es7: true,
  minify: true,
  minifyWXSS: true,
  minifyWXML: true,
  autoPrefixWXSS: true,
  ignoreUploadUnusedFiles: false,
};

if (mode === 'upload' || mode === 'both') {
  const res = await ciMod.upload({
    project,
    version,
    desc,
    setting,
    onProgressUpdate: (info) => console.log('[upload]', info.message ?? info),
  });
  console.log(`上传成功！版本 ${version} 已进入微信公众平台 -> 版本管理 -> 开发版本，可设为体验版或提交审核。`);
  console.log(res);
}

if (mode === 'preview' || mode === 'both') {
  const qrcodeOutputDest = path.join(process.cwd(), 'dist', 'mp-preview-qr.jpg');
  fs.mkdirSync(path.dirname(qrcodeOutputDest), { recursive: true });
  const res = await ciMod.preview({
    project,
    desc,
    setting,
    qrcodeFormat: 'image',
    qrcodeOutputDest,
    onProgressUpdate: (info) => console.log('[preview]', info.message ?? info),
  });
  console.log('预览二维码已生成：', qrcodeOutputDest);
  console.log(res);
}
