#!/usr/bin/env node
/**
 * Official `miniprogram-ci` upload & preview helper.
 * Reads credentials strictly from environment variables (NEVER hardcode AppID/keys in git!).
 *
 * Usage:
 *   WX_APPID=wx1234567890abcdef \
 *   WX_PRIVATE_KEY_PATH=/abs/path/to/private.wx1234567890abcdef.key \
 *   npm run upload:mp -- --mode preview|upload --version 1.0.0 --desc "首版提审"
 */

import fs from 'node:fs';
import path from 'node:path';

const appid = process.env.WX_APPID?.trim();
const privateKeyPath = process.env.WX_PRIVATE_KEY_PATH?.trim();

const args = process.argv.slice(2);
const readFlag = (name, fallback) => {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
};

const mode = readFlag('mode', 'upload');
const version = readFlag('version', '1.0.0');
const desc = readFlag('desc', '肌图志 Muscle Atlas 小程序版本');

if (!appid || !privateKeyPath) {
  console.error('缺少必要环境变量：WX_APPID 与 WX_PRIVATE_KEY_PATH。');
  console.error('示例：WX_APPID=wx... WX_PRIVATE_KEY_PATH=/path/to/private.wx....key npm run upload:mp');
  process.exit(1);
}

if (!fs.existsSync(privateKeyPath)) {
  console.error(`未找到上传密钥文件：${privateKeyPath}`);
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
  privateKeyPath,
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

if (mode === 'preview') {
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
} else {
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
