const _tvdStorage = (typeof browser !== "undefined" && browser.storage && browser.storage.local)
  ? {
      get: (keys, cb) => {
        const p = browser.storage.local.get(keys);
        if (typeof cb === "function") p.then(cb);
        return p;
      },
      set: (items, cb) => {
        const p = browser.storage.local.set(items);
        if (typeof cb === "function") p.then(cb);
        return p;
      },
      remove: (keys, cb) => {
        const p = browser.storage.local.remove(keys);
        if (typeof cb === "function") p.then(cb);
        return p;
      },
      clear: (cb) => {
        const p = browser.storage.local.clear();
        if (typeof cb === "function") p.then(cb);
        return p;
      }
    }
  : chrome.storage.local;

function _tvdSanitizeBgResponse(val, seen) {
  if (val === null || val === undefined) return val;
  const t = typeof val;
  if (t === "string" || t === "number" || t === "boolean") return val;
  if (t === "function" || t === "symbol" || t === "bigint") return undefined;
  if (val instanceof ArrayBuffer || ArrayBuffer.isView(val)) return val;
  if (val instanceof Date) return val.toISOString();
  if (typeof Response !== "undefined" && val instanceof Response) {
    return { ok: val.ok, status: val.status, url: val.url };
  }
  if (val instanceof RegExp) return {};
  if (!seen) seen = new WeakSet();
  if (seen.has(val)) return undefined;
  seen.add(val);
  if (typeof val.toJSON === "function") {
    try {
      return _tvdSanitizeBgResponse(val.toJSON(), seen);
    } catch (e) {
      return {};
    }
  }
  if (Array.isArray(val)) {
    const arr = new Array(val.length);
    for (let i = 0; i < val.length; i++) {
      const v = _tvdSanitizeBgResponse(val[i], seen);
      arr[i] = v === undefined ? null : v;
    }
    return arr;
  }
  const out = {};
  const keys = Object.keys(val);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    try {
      const v = _tvdSanitizeBgResponse(val[k], seen);
      if (v !== undefined) out[k] = v;
    } catch (e) {}
  }
  return out;
}

chrome.runtime.onMessage.addListener((msg, sender, response) => {
  requestFromClientManager(msg, sender)
    .then((res) => response(_tvdSanitizeBgResponse(res)))
    .catch((err) => {
      console.error("Error handling message:", msg?.cmd, err);
      response(null);
    });
  return true;
});

var API_URL = 'https://d72bftb3vdzjo.cloudfront.net/';
var COGNITO_AUTH_URL = 'https://auth.voddownloader.com/oauth2/authorize';
var TOKEN_EXCHANGE_URL = 'https://lgr3wbktwctvs7twjdqqj3kw6i0bpubm.lambda-url.us-east-2.on.aws/'; // Will add after creating Lambda
var CLIENT_ID = '2bfa0uar5rpkq48tcg93rv4b8';
var CHROME_REDIRECT_URI = 'https://gaabmdjigfcnkgeommfpnoinpdmpfhaj.chromiumapp.org/callback.html';
var REDIRECT_URI = typeof browser !== 'undefined' ? CHROME_REDIRECT_URI : chrome.identity.getRedirectURL('callback.html');


var cleanObject = (ob) =>
  Object.entries(ob).reduce((r, [k, v]) => {
    if (v != null && v != undefined && v !== "" && (["string", "number", "boolean", "function", "symbol"].some( (opt) => typeof v == opt,) || (typeof v == "object" && ((Array.isArray(v) && v.length) || Array.isArray(v) != true)))) {
      r[k] = v;
      return r;
    } else {
      return r;
    }
  }, {});
function unqKey(array, key) {
  var q = [];
  var map = new Map();
  for (const item of array) {
    if (!map.has(item[key])) {
      map.set(item[key], true);
      q.push(item);
    }
  }
  return q;
}

async function getLocalStorage(params) {
  return new Promise((res, rej) => {
    _tvdStorage.get([params.key]).then((data) => {
      if (data && data[params.key] !== undefined) res(data[params.key]);
      else res(null);
    });
  });
}
async function setLocalStorage(params) {
  return _tvdStorage.set({ [params?.key]: params?.data });
}


// ===== AUTHENTICATION =====
async function handleLogout() {
  var tokens = await _tvdStorage.get(['access_token', 'refresh_token']);
  // Revoke refresh token (invalidates it server-side)
  if (tokens.refresh_token) {
    let tt = await fetch('https://auth.voddownloader.com/oauth2/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `token=${tokens.refresh_token}&client_id=2bfa0uar5rpkq48tcg93rv4b8`
    });
    await _tvdStorage.remove(['id_token', 'access_token', 'refresh_token', 'token_expiry'], () => console.log('Logged out'));
    return { tt:tt, success: true };
  }
  await _tvdStorage.remove(['id_token', 'access_token', 'refresh_token', 'token_expiry'], () => console.log('Logged out'));
  return { tt:'no refresh token', success: true };
  // await _tvdStorage.clear();

  // return true
}

async function handleGetStreams(params) {
  var { channel, service } = params;
  try {
    var token = await getValidToken();
    if (!token) {
      // console.log('null token');
      return null;
      // await launchAuthFlow();
      // token = await getValidToken();
    }

    if (!token) {
      return { success: false, error: 'Authentication failed' };
    }

    var streams = await queryAPI(channel, service, token);
    // console.log({ streams });
    return { success: true, streams: streams?.map(r => {
      return{
        timestamp:r?.timestamp * 1000,
        timestamp_seconds:r?.timestamp,
        channel_id:r?.channel_id,
        channel_login:r?.channel_name?.toLowerCase(),
        game_name:r?.game_name,
        service:r?.service,
        stream_id:r?.stream_id,
        title:r?.title,
        viewer_count:r?.viewer_count,
        vod_path:r?.vod_path,
      }
    }) };

  } catch (error) {
    console.error('Error in handleGetStreams:', error);
    return { success: false, error: error.message };
  }
}


function _tvdLaunchWebAuthFlow(auth_url) {
  if (typeof browser === 'undefined' || !browser.windows || !browser.webRequest) {
    return new Promise((resolve, reject) => {
      chrome.identity.launchWebAuthFlow({
        url: auth_url,
        interactive: true
      }, (redirect_url) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
          return;
        }
        resolve(redirect_url);
      });
    });
  }

  return new Promise(async (resolve, reject) => {
    let settled = false;
    let popupWinId = null;
    let popupTabId = null;

    function cleanup() {
      try { browser.webRequest.onBeforeRequest.removeListener(onBeforeReq); } catch (e) {}
      try { browser.webRequest.onBeforeRedirect.removeListener(onBeforeRedir); } catch (e) {}
      try { browser.tabs?.onUpdated?.removeListener(onTabUpdated); } catch (e) {}
      try { browser.windows.onRemoved.removeListener(onWinRemoved); } catch (e) {}
    }

    function finish(err, url) {
      if (settled) return;
      settled = true;
      cleanup();
      if (popupWinId !== null) {
        const wid = popupWinId;
        popupWinId = null;
        browser.windows.remove(wid).catch(() => {});
      }
      if (err) reject(err);
      else resolve(url);
    }

    function onBeforeReq(details) {
      if (popupTabId !== null && details.tabId !== popupTabId) return;
      if (details.url && details.url.startsWith(REDIRECT_URI)) {
        finish(null, details.url);
        return { cancel: true };
      }
    }

    function onBeforeRedir(details) {
      if (popupTabId !== null && details.tabId !== popupTabId) return;
      if (details.redirectUrl && details.redirectUrl.startsWith(REDIRECT_URI)) {
        finish(null, details.redirectUrl);
      }
    }

    function onTabUpdated(tabId, changeInfo) {
      if (popupTabId !== null && tabId !== popupTabId) return;
      if (changeInfo.url && changeInfo.url.startsWith(REDIRECT_URI)) {
        finish(null, changeInfo.url);
      }
    }

    function onWinRemoved(winId) {
      if (winId === popupWinId) {
        popupWinId = null;
        finish(new Error('Authentication window closed by user'));
      }
    }

    try {
      browser.webRequest.onBeforeRequest.addListener(
        onBeforeReq,
        { urls: [REDIRECT_URI + '*'], types: ['main_frame'] },
        ['blocking']
      );
      browser.webRequest.onBeforeRedirect.addListener(
        onBeforeRedir,
        { urls: ['https://auth.voddownloader.com/*'], types: ['main_frame'] }
      );
      if (browser.tabs?.onUpdated) {
        browser.tabs.onUpdated.addListener(onTabUpdated);
      }
      browser.windows.onRemoved.addListener(onWinRemoved);

      const win = await browser.windows.create({
        url: auth_url,
        type: 'popup',
        width: 520,
        height: 700
      });
      if (settled) {
        browser.windows.remove(win.id).catch(() => {});
        return;
      }
      popupWinId = win.id;
      popupTabId = win.tabs?.[0]?.id ?? null;
    } catch (err) {
      finish(err);
    }
  });
}

async function launchAuthFlow() {
  // Generate PKCE values
  var { code_verifier, code_challenge } = await generatePKCE();

  // Store verifier for token exchange
  await _tvdStorage.set({ code_verifier: code_verifier });

  // Build authorization URL with PKCE
  var auth_url = `${COGNITO_AUTH_URL}?client_id=${CLIENT_ID}&response_type=code&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=openid+email&code_challenge=${code_challenge}&code_challenge_method=S256`;

  var redirect_url = await _tvdLaunchWebAuthFlow(auth_url);

  // Extract authorization code from redirect
  var url = new URL(redirect_url);
  var code = url.searchParams.get('code');

  if (!code) {
    throw new Error('No authorization code in redirect');
  }

  // Get stored code_verifier
  var result = await _tvdStorage.get(['code_verifier']);
  var stored_verifier = result.code_verifier || code_verifier;

  // Exchange code for tokens
  var tokens = await exchangeCodeForTokens(code, stored_verifier);

  // Store all tokens
  await storeTokens(tokens);

  // Clean up verifier
  await _tvdStorage.remove(['code_verifier']);

  return tokens.id_token;
}

async function exchangeCodeForTokens(code, code_verifier) {
  var response = await fetch(TOKEN_EXCHANGE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: REDIRECT_URI,
      code_verifier: code_verifier
    })
  });

  if (!response.ok) {
    var error_text = await response.text();
    throw new Error(`Token exchange failed: ${error_text}`);
  }

  var tokens = await response.json();
  return tokens;
}

function storeTokens(tokens) {
  var now = Math.floor(Date.now() / 1000);
  var expiry = now + (tokens.expires_in || 3600);

  return _tvdStorage.set({
    id_token: tokens.id_token,
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    token_expiry: expiry
  });
}

async function getValidToken() {
  return new Promise(async (resolve) => {
    var result = await _tvdStorage.get(['id_token', 'token_expiry', 'refresh_token']);
    var now = Math.floor(Date.now() / 1000);

    // Token is still valid (with 5 minute buffer)
    if (result.id_token && result.token_expiry && result.token_expiry > now + 300) {
      resolve(result.id_token);
      return;
    }

    // Token expired but we have refresh token
    if (result.refresh_token) {
      try {
        var new_tokens = await refreshTokens(result.refresh_token);
        await storeTokens(new_tokens);
        resolve(new_tokens.id_token);
        return;
      } catch (error) {
        console.error('Token refresh failed:', error);
        // Clear invalid refresh token
        await _tvdStorage.remove(['id_token', 'access_token', 'refresh_token', 'token_expiry']);
        resolve(null);
        return;
      }
    }

    // No valid token
    resolve(null);
  });
}

async function refreshTokens(refresh_token) {
  var response = await fetch(TOKEN_EXCHANGE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      refresh_token: refresh_token
    })
  });

  if (!response.ok) {
    throw new Error('Token refresh failed');
  }

  var tokens = await response.json();
  return tokens;
}

async function isUserLoggedIn() {
  var token = await getValidToken();
  return token !== null;
}

// async function handleLogout() {
//   await chrome.storage.local.remove(['id_token', 'access_token', 'refresh_token', 'token_expiry']);
//   return { success: true, message: 'Logged out' };
// }

// ===== PKCE HELPER FUNCTIONS =====

async function generatePKCE() {
  // Generate code verifier (random string)
  var code_verifier = generateRandomString(128);

  // Generate code challenge (SHA256 hash of verifier)
  var encoder = new TextEncoder();
  var data = encoder.encode(code_verifier);
  var hash = await crypto.subtle.digest('SHA-256', data);
  var code_challenge = base64URLEncode(hash);

  return { code_verifier, code_challenge };
}

function generateRandomString(length) {
  var array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return base64URLEncode(array);
}

function base64URLEncode(buffer) {
  var bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : buffer;
  var str = String.fromCharCode(...bytes);
  return btoa(str)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}


async function queryAPI(channel, service, token) {
  var url = `${API_URL}?channel=${encodeURIComponent(channel)}&service=${service}&limit=100`;
  var response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }
  var data = await response.json();
  console.log('stream logger data');
  console.log(data);
  return data.streams;
}

async function requestFromClientManager(msg, sender) {
  if (msg.cmd === "handleGetStreams") return await handleGetStreams(msg.params);
  if (msg.cmd === "authComplete") return await handleAuthComplete(msg.params);
  if (msg.cmd === "getValidToken") return await getValidToken();
  if (msg.cmd === "launchAuthFlow") return await launchAuthFlow();
  if (msg.cmd === "handleLogout") return await handleLogout();
  if (msg.cmd === "getSullyStreamsData") return await getSullyStreamsData(msg.params);

  if (msg.cmd === 'fetchJSON') return await fetchJSON(msg.params?.url,msg.params?.opt);

  if (msg.cmd === 'getTwitchChannelInfo') return await getTwitchChannelInfo(msg.params);
  if (msg.cmd === "SHA1") return SHA1(msg.params);
  if (msg.cmd === "getAvailableVODinfo") return await getAvailableVODinfo(msg.params);
  if (msg.cmd === "searchTwitch") return await searchTwitch(msg.params);
  if (msg.cmd === "getStreamDetailsFromStreamId") return await getStreamDetailsFromStreamId(msg.params, sender);
  if (msg.cmd === "probeHiddenVodQuick") return await probeHiddenVodQuick(msg.params);
  if (msg.cmd === "cancelHiddenVodScan") return cancelHiddenVodScan(msg.params);
  if (msg.cmd === "getClipVodInfo") return await getClipVodInfo(msg.params);
  if (msg.cmd === "getCachedHiddenVods") return await getCachedHiddenVods();
  if (msg.cmd === "getValidResolutions") return await getValidResolutions(msg.params);
  if (msg.cmd === "searchKick") return await searchKick(msg.params);
  if (msg.cmd === "getKickVODs") return await getKickVODs(msg.params);
  if (msg.cmd === "getKickChannelV1") return await getKickChannelV1(msg.params);
  if (msg.cmd === "getKickVideoStreamData") return await getKickVideoStreamData(msg.params);
  if (msg.cmd === "getTwitchOrKickManifest") return await getTwitchOrKickManifest(msg.params);

  if (msg.cmd === "getTwitchStreamInformation") return await getTwitchStreamInformation(msg.params);
  if (msg.cmd === "getLivestreamPlaybackToken") return await getLivestreamPlaybackToken(msg.params);
  if (msg.cmd === "getTwitchLivestreamUrl") return await getTwitchLivestreamUrl(msg.params);

  if (msg.cmd === "getTwitchLivestreamManifest") return await getTwitchLivestreamManifest(msg.params);

  if (msg.cmd === "genericGQL") return await genericGQL(msg.params);

  if (msg.cmd === "getLocalStorage") return await getLocalStorage(msg.params);
  if (msg.cmd === "setLocalStorage") return await setLocalStorage(msg.params);
  if (msg.cmd === "getDownloadableArrayBuffer") return await getDownloadableArrayBuffer(msg.params);
  if (msg.cmd === "getAllHighlights") return await getAllHighlights(msg.params);
  if (msg.cmd === "getClipSig") return await getClipSig(msg.params);
  if (msg.cmd === "vodChatExtraction") return await vodChatExtraction(msg.params);
  if (msg.cmd == 'getRobottyChats') return await getRobottyChats(msg.params);
  if (msg.cmd === "getVodVodStreams") return await getVodVodStreams(msg.params);
  if (msg.cmd === "getChannelClipsStreams") return await getChannelClipsStreams(msg.params);
  if (msg.cmd === "recordSeenLiveStream") return await recordSeenLiveStream(msg.params);
  if (msg.cmd === "getSeenLiveStreams") return await getSeenLiveStreams(msg.params);
  if (msg.cmd === "recordSeenKickLiveStream") return await recordSeenKickLiveStream(msg.params);
  if (msg.cmd === "getSeenKickStreams") return await getSeenKickStreams(msg.params);
  if (msg.cmd === "getVideoById") return await getVideoById(msg.params);
  if (msg.cmd === "probeFmp4UnmuteMode") return await probeFmp4UnmuteMode(msg.params);

}

/*
  TODO:
  get dev message from server. {id,msg,timestamp,time_boundary}
    check state of notice message.
    has been delivered
*/

async function checkTSfiles(){

}
async function getDownloadableArrayBuffer(params){
  var { url } = params;
  try{
    var res = await tryFetch(url, {}, 20000);
    if (!res) {
      return { ...params, status: 0, timed_out: true };
    }
    if (!res.ok) {
      try { res.body?.cancel(); } catch (e) {}
      return { ...params, status: res.status };
    }
    var headers = res.headers;
    var content_type = headers.get('content-type');
    var content_length = headers.get('content-length');
    var last_modified = headers.get('last-modified');
    var buffer = await res.arrayBuffer();
    if(buffer?.byteLength){
      if (typeof browser !== 'undefined') {
        return { ...params, binary_data: new Uint8Array(buffer), content_type, content_length, last_modified };
      }
      var bytes = new Uint8Array(buffer);
      var chunks = [];
      var chunkSize = 0x8000;
      for (var i = 0; i < bytes.length; i += chunkSize) {
        chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize)));
      }
      var transport_b64 = btoa(chunks.join(''));
      return { ...params, transport_b64, content_type, content_length, last_modified };
    }else{
      return { ...params, ...{ content_type,content_length,last_modified } };
    }
  }catch(err){
    // console.log(err);
    return params;
  }
}

var rando = (n) => Math.round(Math.random() * n);
var delay = (ms) => new Promise((res) => setTimeout(res, ms));
var everyNth = (i, n) => /\./.test((i / n).toString()) === false && i != 0;
var snakeCaser = (s) =>
  s
    ?.split(/(?<=[a-z])\B(?=[A-Z])/)
    ?.map((i) => i.toLowerCase())
    ?.reduce((a, b) => a + "_" + b);

function snakeCaseObject(obj) {
  // console.log("snakeCaseObject", obj);
  return obj && Object.entries(obj)?.length
    ? Object.entries(obj)
        .map((kv) => {
          let val =
            typeof kv[1] == "object" && Array.isArray(kv[1])
              ? kv[1].map((v) => snakeCaseObject(v))
              : kv[1] && typeof kv[1] == "object"
                ? snakeCaseObject(kv[1])
                : kv[1];
          return {
            ...(/^\$/.test(kv[0])
              ? {}
              : { [snakeCaser(kv[0].replace(/^js/, ""))]: val }),
          };
        })
        .reduce((a, b) => {
          return { ...a, ...b };
        })
    : {}; /*maybe change this to null*/
}

var snakeKeyify = (s) => s?.toLowerCase()?.trim()?.replace(/\W+/g, "_");
var valCleaner = (s) => s?.replace(/^"/, "")?.replace(/"$/, "");

var subArr = (r, n) =>
  r.reduceRight((a, b, c, d) => [...a, d.splice(0, n)], []);
var tryJSON = (s) => {
  try {
    return JSON.parse(s);
  } catch (err) {
    return null;
  }
};

function getHighestKey(ob) {
  var nums = Object.keys(ob)
    .map((d) => (/^\d+/.exec(d)?.[0] ? /^\d+/.exec(d)?.[0] : 0))
    .map((d) => parseInt(d));
  var largest = Math.max(...nums).toString();
  return Object.keys(ob).filter((i) =>
    new RegExp(largest.toString()).test(i),
  )[0];
}
function SHA1(msg) {
  const rotate_left = (n, s) => (n << s) | (n >>> (32 - s));
  function cvt_hex(val) {
    var str = "";
    var i, v;
    for (i = 7; i >= 0; i--) {
      v = (val >>> (i * 4)) & 0x0f;
      str += v.toString(16);
    }
    return str;
  }
  function Utf8Encode(string) {
    string = string.replace(/\r\n/g, "\n");
    var utftext = "";
    for (var n = 0; n < string.length; n++) {
      var c = string.charCodeAt(n);
      if (c < 128) {
        utftext += String.fromCharCode(c);
      } else if (c > 127 && c < 2048) {
        utftext += String.fromCharCode((c >> 6) | 192);
        utftext += String.fromCharCode((c & 63) | 128);
      } else {
        utftext += String.fromCharCode((c >> 12) | 224);
        utftext += String.fromCharCode(((c >> 6) & 63) | 128);
        utftext += String.fromCharCode((c & 63) | 128);
      }
    }
    return utftext;
  }
  var blockstart;
  var i, j;
  var W = new Array(80);
  var H0 = 0x67452301;
  var H1 = 0xefcdab89;
  var H2 = 0x98badcfe;
  var H3 = 0x10325476;
  var H4 = 0xc3d2e1f0;
  var A, B, C, D, E;
  var temp;
  msg = Utf8Encode(msg);
  var msg_len = msg.length;
  var word_array = new Array();
  for (i = 0; i < msg_len - 3; i += 4) {
    j =
      (msg.charCodeAt(i) << 24) |
      (msg.charCodeAt(i + 1) << 16) |
      (msg.charCodeAt(i + 2) << 8) |
      msg.charCodeAt(i + 3);
    word_array.push(j);
  }
  switch (msg_len % 4) {
    case 0:
      i = 0x080000000;
      break;
    case 1:
      i = (msg.charCodeAt(msg_len - 1) << 24) | 0x0800000;
      break;
    case 2:
      i =
        (msg.charCodeAt(msg_len - 2) << 24) |
        (msg.charCodeAt(msg_len - 1) << 16) |
        0x08000;
      break;
    case 3:
      i =
        (msg.charCodeAt(msg_len - 3) << 24) |
        (msg.charCodeAt(msg_len - 2) << 16) |
        (msg.charCodeAt(msg_len - 1) << 8) |
        0x80;
      break;
  }
  word_array.push(i);
  while (word_array.length % 16 != 14) word_array.push(0);
  word_array.push(msg_len >>> 29);
  word_array.push((msg_len << 3) & 0x0ffffffff);
  for (blockstart = 0; blockstart < word_array.length; blockstart += 16) {
    for (i = 0; i < 16; i++) W[i] = word_array[blockstart + i];
    for (i = 16; i <= 79; i++)
      W[i] = rotate_left(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 1);
    A = H0;
    B = H1;
    C = H2;
    D = H3;
    E = H4;
    for (i = 0; i <= 19; i++) {
      temp =
        (rotate_left(A, 5) + ((B & C) | (~B & D)) + E + W[i] + 0x5a827999) &
        0x0ffffffff;
      E = D;
      D = C;
      C = rotate_left(B, 30);
      B = A;
      A = temp;
    }
    for (i = 20; i <= 39; i++) {
      temp =
        (rotate_left(A, 5) + (B ^ C ^ D) + E + W[i] + 0x6ed9eba1) & 0x0ffffffff;
      E = D;
      D = C;
      C = rotate_left(B, 30);
      B = A;
      A = temp;
    }
    for (i = 40; i <= 59; i++) {
      temp =
        (rotate_left(A, 5) +
          ((B & C) | (B & D) | (C & D)) +
          E +
          W[i] +
          0x8f1bbcdc) &
        0x0ffffffff;
      E = D;
      D = C;
      C = rotate_left(B, 30);
      B = A;
      A = temp;
    }
    for (i = 60; i <= 79; i++) {
      temp =
        (rotate_left(A, 5) + (B ^ C ^ D) + E + W[i] + 0xca62c1d6) & 0x0ffffffff;
      E = D;
      D = C;
      C = rotate_left(B, 30);
      B = A;
      A = temp;
    }
    H0 = (H0 + A) & 0x0ffffffff;
    H1 = (H1 + B) & 0x0ffffffff;
    H2 = (H2 + C) & 0x0ffffffff;
    H3 = (H3 + D) & 0x0ffffffff;
    H4 = (H4 + E) & 0x0ffffffff;
  }
  var temp =
    cvt_hex(H0) + cvt_hex(H1) + cvt_hex(H2) + cvt_hex(H3) + cvt_hex(H4);
  return temp.toLowerCase();
}

async function getSullyStreamsData(params) {
  try{
    // url: `https://sullygnome.com/channel/${params?.channel_login}/30/streams`, endpoint changed. fixed 2 Dec 2025.
    var text = await fetchWithTimeout({
      url: `https://sullygnome.com/channel/${params?.channel_login}/streams`,
      timeout: 5000,
      type: 'text'
    });
    var channel_id = /(?<=PageInfo.{1,1000}?"id":)\d+/.exec(text)?.[0];
    if (channel_id) {
      var d = await fetchWithTimeout({
        url: `https://sullygnome.com/api/tables/channeltables/streams/90/${channel_id}/%20/1/1/desc/0/100`,
        timeout: 5000,
        type: 'json'
      });
      var parsed = d?.data
        ?.map((r) => {
          let sgGame = typeof r?.gamesplayed === "string"
            ? r.gamesplayed.split("§").map((g) => g.split("|")[0]?.trim()).filter((n) => n && !/^unlisted on twitch$/i.test(n)).join(", ")
            : "";
          return cleanObject({
            ...{
              duration: r?.length ? r?.length * 60000 : 0,
              channel_login: r?.channelurl,
              game_name: sgGame || undefined,
              stream_id:
                /(?<=stream\/)\d+/.exec(r?.streamUrl)?.[0] || r?.streamId,
              timestamp: new Date(r?.startDateTime).getTime(),
              timestamp_seconds: Math.floor(
                new Date(r?.startDateTime).getTime() / 1000,
              ),
            },
            ...r,
          });
        })
        .filter(
          (r) => r.timestamp > new Date().getTime() - 86400000 * 61,
        ); /*filteres to last 60 days of streams*/
      return parsed;
    } else {
      return null;
    }
  }
  catch(err){
      return null
  }
}
function bobber(s) {
  return btoa(encodeURIComponent(s))
    ?.split("")
    ?.map((t) => (/[A-Z]/.test(t) ? t.toLowerCase() : t.toUpperCase()))
    .reduce((a, b) => a + b);
}

async function searchKick(params) {
  var { query } = params;
  var res = await fetch("https://search.kick.com/multi_search", {
    headers: {
      accept: "*/*",
      "accept-language": "en-US,en;q=0.5",
      "content-type": "text/plain;charset=UTF-8",
      priority: "u=1, i",
      "sec-ch-ua-mobile": "?0",
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "sec-fetch-site": "same-site",
      "sec-gpc": "1",
      "x-typesense-api-key": "nXIMW0iEN6sMujFYjFuhdrSwVow3pDQu",
    },
    referrer: "https://kick.com/",
    referrerPolicy: "strict-origin-when-cross-origin",
    body: `{\"searches\":[{\"preset\":\"channel_search\",\"q\":\"${query}\"}]}`,
    method: "POST",
    mode: "cors",
    credentials: "omit",
  });
  var d = await res.json();
  var dat = d?.results
    ?.map((s) =>
      s?.hits?.map((r) => {
        return {
          channel_login: r?.document?.slug,
          channel_id: r?.document?.id,
          followers: r?.document?.followers_count,
          is_banned: r?.document?.is_banned,
          is_live: r?.document?.is_live,
          is_verified: r?.document?.verified,
        };
      }),
    )
    ?.flat();
  return dat;
}
async function getGQL(params) {
  var { device_id, client_id, oauth, vod_id, channel_login,token } = params;
  var stored_tokens = await getLocalStorage({ key: "tvd_twitch_tokens" });
  var authHeader = oauth || stored_tokens?.oauth;
  var clientIdHeader = client_id || stored_tokens?.client_id || "kimne78kx3ncx6brgo4mv6wki5h1ko";
  var deviceIdHeader = device_id || stored_tokens?.device_id;
  var res = await fetch("https://gql.twitch.tv/gql", {
    headers: {
      accept: "*/*",
      "accept-language": "en-US",
      ...(authHeader ? { authorization: authHeader } : {}),
      "client-id": clientIdHeader,
      ...(token ? { "client-integrity": token } : {}),
      "content-type": "text/plain;charset=UTF-8",
      "sec-ch-ua-mobile": "?0",
      "sec-ch-ua-platform": '"Windows"',
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "sec-fetch-site": "same-site",
      ...(deviceIdHeader ? { "x-device-id": deviceIdHeader } : {}),
    },
    referrer: "https://www.twitch.tv/",
    referrerPolicy: "strict-origin-when-cross-origin",
    body: params?.body,
    method: "POST",
    mode: "cors",
    credentials: "include",
  });
  var d = await res.json();
  return d;
}

async function getIntegrityToken(params){
  var { device_id, client_id, oauth } = params;
    var res = await fetch("https://gql.twitch.tv/integrity", {
      "headers": {
        "accept": "*/*",
        "accept-language": "en-US,en;q=0.9",
        "client-id": client_id,
        "priority": "u=1, i",
        "sec-ch-ua": "\"Not A(Brand\";v=\"8\", \"Chromium\";v=\"132\", \"Microsoft Edge\";v=\"132\"",
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": "\"macOS\"",
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-site",
        "x-device-id": device_id,
      },
      "referrer": "https://www.twitch.tv/",
      "referrerPolicy": "strict-origin-when-cross-origin",
      "body": null,
      "method": "POST",
      "mode": "cors",
      "credentials": "omit"
    });
    var d = await res.json();
    return d;
}




const _tvdChannelInfoCache = new Map();
const _tvdResolutionsCache = new Map();

async function getTwitchChannelInfo(params){
  var {channel_login} = params;
  var cacheKey = (channel_login || '').toLowerCase();
  if (cacheKey) {
    var cached = _tvdChannelInfoCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts) < 600000) {
      return cached.data;
    }
  }
  var d1 = await getGQL({
    ...params,
    ...{
      body: `{\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"84e25789b04ac4dcaefd673cfb4259d39d03c6422838d09a4ed2aaf9b67054d8\"}},\"operationName\":\"HomeOfflineCarousel\",\"variables\":{\"channelLogin\":\"${channel_login}\",\"includeTrailerUpsell\":false,\"trailerUpsellVideoID\":\"\"}}`,
    },
  });
// console.log({d1})
  var info = {
      is_partner:d1?.data?.user?.roles?.isPartner,
      is_affiliate:d1?.data?.user?.roles?.isAffiliate,
      is_staff:d1?.data?.user?.roles?.isStaff,
      channel_id:d1?.data?.user?.id,
  }
  var d2 = await getGQL({
    ...params,
    ...{
      body: `{\"operationName\":\"ViewerCard\",\"variables\":{\"channelID\":\"${info?.channel_id}\",\"channelLogin\":\"${channel_login}\",\"hasChannelID\":true,\"giftRecipientLogin\":\"${channel_login}\",\"isViewerBadgeCollectionEnabled\":true,\"withStandardGifting\":true,\"badgeSourceChannelID\":\"${info?.channel_id}\",\"badgeSourceChannelLogin\":\"${channel_login}\"},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"80c53fe04c79a6414484104ea573c28d6a8436e031a235fc6908de63f51c74fd\"}}}`,
    },
  });
  // console.log({d2})
  var badge_ids = d2?.data?.channelViewer?.earnedBadges?.map(r=> (r?.setID));
  var info = {
    ...info, ...{
      badge_ids: badge_ids,
      is_prime: badge_ids?.some(id => id == 'premium'),
      is_turbo: badge_ids?.some(id => id == 'turbo'),
    }
  }
  var vod_keep_days = info?.is_staff === true ? 90 : info?.is_turbo === true || info?.is_prime === true || info?.is_partner === true ? 60 : info?.is_affiliate === true ? 14 : [info?.is_turbo,info?.is_prime,info?.is_partner,info?.is_affiliate].every(i=> i === false) ? 7 : 60;
  var info = {...{vod_keep_days:vod_keep_days},...info};
  if (cacheKey && info?.channel_id) {
    if (_tvdChannelInfoCache.size > 100) _tvdChannelInfoCache.clear();
    _tvdChannelInfoCache.set(cacheKey, { ts: Date.now(), data: info });
  }
  return info;
}

async function searchTwitch(params) {
  var { query } = params;
  var d = await getGQL({
    ...params,
    ...{
      body: `[{\"operationName\":\"SearchTray_SearchSuggestions\",\"variables\":{\"requestID\":\"\",\"queryFragment\":\"${query}\",\"withOfflineChannelContent\":true,\"includeIsDJ\":true},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"2749d8bc89a2ddd37518e23742a4287becd3064c40465d8b57317cabd0efe096\"}}}]`,
    },
  });
  // console.log("searchTwitch", d);
  return d?.[0]?.data?.searchSuggestions?.edges
    ?.map((r) => {
      return cleanObject({
        channel_login: r.node?.content?.login,
        channel_id: r.node?.content?.id,
        is_live: r.node?.content?.isLive,
        is_verified: r.node?.content?.isVerified,
        profile_image_url: r.node?.content?.profileImageURL,
        is_dj: r.node?.content?.user?.roles?.isParticipatingDJ,
        stream_id: r.node?.content?.stream?.id,
      });
    })
    ?.filter((r) => r.channel_login);
}

async function getAvailableVODinfo(params) {
  /* retrieves the most recent available vods (up to 75)*/
  var { device_id, client_id, oauth, vod_id, channel_login } = params;

  // var stored_tokens = await getLocalStorage({'key':'tvd_twitch_tokens'});
  var d = await getGQL({
    ...params,
    ...{
      body: `[{\"operationName\":\"FilterableVideoTower_Videos\",\"variables\":{\"limit\":75,\"channelOwnerLogin\":\"${channel_login}\",\"broadcastType\":\"ARCHIVE\",\"videoSort\":\"TIME\"},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"67004f7881e65c297936f32c75246470629557a393788fb5a69d6d9a25a8fd5f\"}}}]`,
    },
  });
  if (!d?.[0]?.data?.user?.videos?.edges?.length && d?.[0]?.errors?.some(r => r.message === 'service error')){
    //retry
    await delay(2000);
    var d = await getGQL({
      ...params,
      ...{
        body: `[{\"operationName\":\"FilterableVideoTower_Videos\",\"variables\":{\"limit\":30,\"channelOwnerLogin\":\"${channel_login}\",\"broadcastType\":\"ARCHIVE\",\"videoSort\":\"TIME\"},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"67004f7881e65c297936f32c75246470629557a393788fb5a69d6d9a25a8fd5f\"}}}]`,
      },
    });
  }

  // oldsha:a937f1d22e269e39a03b509f65a7490f9fc247d7f83d6ac1421523e3b68042cb
  let vods = d?.[0]?.data?.user?.videos?.edges?.map((r) => {
    let m3u8_path = /\w+\.cloudfront.net\/\w{20}_\w+_\d+_\d+(?=\/)/.exec(
      r?.node?.animatedPreviewURL,
    )?.[0];
    let m3u8_tokens = /(\w{20})_([_\w])+_(\d+)_(\d+)/.exec(
      /(?<=\/)\w{20}_\w+_\d+_\d+(?=\/)/.exec(
        r?.node?.previewThumbnailURL,
      )?.[0] ||
      /(?<=\/)\w{20}_[_\w]+_\d+_\d+(?=\/)/.exec(r?.node?.animatedPreviewURL)?.[0]
    )
    // console.log({m3u8_tokens});
    let m3u8_server = /\w+(?=\.cloudfront.net\/\w{20}_[_\w]+_\d+_\d+\/)/.exec(
      r?.node?.animatedPreviewURL,
    )?.[0];
    return cleanObject({
      channel_id:d?.[0]?.data?.user?.id,
      vod_id: r.node?.id,
      timestamp: r.node?.publishedAt
        ? new Date(r.node?.publishedAt).getTime()
        : m3u8_tokens?.[4]
          ? m3u8_tokens[4] * 1000
          : null,
      published_at: r.node?.publishedAt,
      title: r.node?.title,
      duration: r.node?.lengthSeconds ? r.node?.lengthSeconds * 1000 : 0,
      animated_preview_url: r?.node?.animatedPreviewURL,
      view_count: r?.node?.viewCount,
      preview_url: r?.node?.previewThumbnailURL,
      m3u8_path: m3u8_path,
      m3u8_tokens: m3u8_tokens,
      stream_id: m3u8_tokens?.[3],
      hash: m3u8_tokens?.[1],
      source: m3u8_path ? `https://${m3u8_path}/chunked/index-dvr.m3u8` : "",
      src: m3u8_path ? `https://${m3u8_path}/chunked/index-dvr.m3u8` : "",
      stream_start_seconds: m3u8_tokens?.[4] ? parseInt(m3u8_tokens[4]) : 0,
      timestamp_seconds: m3u8_tokens?.[4] ? parseInt(m3u8_tokens[4]) : 0,
      m3u8_server: m3u8_server,
      midpath: m3u8_tokens ? `${m3u8_tokens[1]}_${channel_login}_${m3u8_tokens[3]}_${m3u8_tokens[4]}` : "",
      channel_login: channel_login,
    });
  });
  // Self-learn any CloudFront domains returned by Twitch GQL for this channel!
  if (vods?.length) {
    let seenSrvs = new Set();
    for (let i = 0; i < vods.length; i++) {
      let s = vods[i]?.m3u8_server;
      if (s && !seenSrvs.has(s)) {
        seenSrvs.add(s);
        _tvdLearnCdnHost(channel_login, s);
      }
    }
  }
  return vods;
}

// ===== NEXT-LEVEL HIDDEN VOD RECOVERY ENGINE =====
const _TVD_PRIMARY_CDNS = [
  "d3stzm2eumvgb4",
  "d2nvs31859zcd8",
  "d3fi1amfgojobc",
  "d3vd9lfkzbru3h",
  "d2vi6trrdongqn",
  "dgeft87wbj63p",
  "d1m7jfoe9zdc1j",
];
const _TVD_TWITCH_ORIGINS = [
  "vod-secure.twitch.tv",
  "vod-metro.twitch.tv",
  "vod-pop-secure.twitch.tv",
];
const _TVD_LEGACY_CDNS = [
  "d1ndex63qxojbr",
  "d2e2de1etea730",
  "dqrpb9wgowsf5",
  "ds0h3roq6wcgc",
  "d2vjef5jvl6bfs",
  "d3c27h4odz752x",
  "d1ymi26ma8va5x",
  "d1g1f25tn8m2e6",
  "d1mhjrowxxagfy",
  "d1oca24q5dwo6d",
  "d1w2poirtb3as9",
  "d1xhnb4ptk05mw",
  "d2aba1wr3818hz",
  "d2dylwb3shzel1",
  "d2um2qdswy1tb0",
  "d2xmjdvx03ij56",
  "d36nr0u3xmc4mm",
  "d3aqoihi2n8ty8",
  "d6d4ismr40iw",
  "d6tizftlrpuof",
  "ddacn6pr5v0tl",
  "dykkng5hnh52u",
  "d2v02itv0y9u9t",
  "d1mjs7qzzz669v",
];

function _tvdServerToOrigin(srv) {
  let s = String(srv || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!s) return "";
  return s.includes(".") ? `https://${s}` : `https://${s}.cloudfront.net`;
}

var _tvdCdnAffinityMem = null;
var _tvdCdnAffinitySaveTimer = null;
const _tvdActiveHiddenScans = new Map();
const _tvdFmp4UnmuteCache = new Map();
const _tvdVodVodCache = new Map();
const _tvdSyntheticPlaylists = new Map();

async function _tvdLoadCdnAffinity() {
  if (_tvdCdnAffinityMem) return _tvdCdnAffinityMem;
  let stored = await getLocalStorage({ key: "tvd_cdn_affinity" });
  if (stored && typeof stored === "object" && !Array.isArray(stored)) {
    _tvdCdnAffinityMem = {
      channels: stored.channels || {},
      globalHits: stored.globalHits || {},
      discovered: Array.isArray(stored.discovered) ? stored.discovered : [],
    };
  } else {
    _tvdCdnAffinityMem = { channels: {}, globalHits: {}, discovered: [] };
  }
  return _tvdCdnAffinityMem;
}

function _tvdScheduleSaveAffinity() {
  if (_tvdCdnAffinitySaveTimer) return;
  _tvdCdnAffinitySaveTimer = setTimeout(() => {
    _tvdCdnAffinitySaveTimer = null;
    if (_tvdCdnAffinityMem) {
      setLocalStorage({ key: "tvd_cdn_affinity", data: _tvdCdnAffinityMem });
    }
  }, 800);
}

async function _tvdLearnCdnHost(channel_login, host) {
  if (!host || !(/^([a-z0-9]{8,24}|vod-[a-z-]+\.twitch\.tv)$/i.test(host))) return;
  let h = host.toLowerCase();
  let aff = await _tvdLoadCdnAffinity();
  aff.globalHits[h] = (aff.globalHits[h] || 0) + 1;
  if (!_TVD_PRIMARY_CDNS.includes(h) && !_TVD_TWITCH_ORIGINS.includes(h) && !_TVD_LEGACY_CDNS.includes(h) && !aff.discovered.includes(h)) {
    aff.discovered.unshift(h);
    if (aff.discovered.length > 30) aff.discovered.length = 30;
  }
  if (channel_login) {
    let ch = String(channel_login).toLowerCase();
    let list = Array.isArray(aff.channels[ch]) ? aff.channels[ch].filter((x) => x !== h) : [];
    list.unshift(h);
    if (list.length > 5) list.length = 5;
    aff.channels[ch] = list;
    let chKeys = Object.keys(aff.channels);
    if (chKeys.length > 150) {
      delete aff.channels[chKeys[0]];
    }
  }
  _tvdScheduleSaveAffinity();
}

async function _tvdGetRankedServers(channel_login, priorityServers) {
  let aff = await _tvdLoadCdnAffinity();
  let ch = channel_login ? String(channel_login).toLowerCase() : "";
  let chServers = (ch && Array.isArray(aff.channels[ch])) ? aff.channels[ch] : [];
  let hits = aff.globalHits || {};
  let primarySorted = [..._TVD_PRIMARY_CDNS].sort((a, b) => (hits[b] || 0) - (hits[a] || 0));
  let discoveredSorted = [...(aff.discovered || [])].sort((a, b) => (hits[b] || 0) - (hits[a] || 0));
  let legacySorted = [..._TVD_LEGACY_CDNS].sort((a, b) => (hits[b] || 0) - (hits[a] || 0));

  let seen = new Set();
  let primaryTier = [];
  let secondaryTier = [];
  const pushUnique = (target, arr) => {
    for (let i = 0; i < (arr?.length || 0); i++) {
      let s = String(arr[i] || "").toLowerCase();
      if (s && !seen.has(s)) {
        seen.add(s);
        target.push(s);
      }
    }
  };
  pushUnique(primaryTier, priorityServers || []);
  pushUnique(primaryTier, chServers);
  pushUnique(primaryTier, discoveredSorted);
  pushUnique(primaryTier, primarySorted);
  pushUnique(primaryTier, _TVD_TWITCH_ORIGINS);
  pushUnique(secondaryTier, legacySorted);
  return { primaryTier, secondaryTier, all: [...primaryTier, ...secondaryTier] };
}

async function getCachedHiddenVods() {
  let map = await getLocalStorage({ key: "tvd_found_hidden_vods" });
  return (map && typeof map === "object" && !Array.isArray(map)) ? map : {};
}

async function _tvdSaveCachedHiddenVod(streamId, entry) {
  if (!streamId || !entry?.source) return;
  let map = await getCachedHiddenVods();
  map[String(streamId)] = { ...entry, cached_at: Date.now() };
  let keys = Object.keys(map);
  if (keys.length > 120) {
    keys.sort((a, b) => (map[b]?.cached_at || 0) - (map[a]?.cached_at || 0));
    let next = {};
    for (let i = 0; i < 120; i++) next[keys[i]] = map[keys[i]];
    map = next;
  }
  await setLocalStorage({ key: "tvd_found_hidden_vods", data: map });
}

function _tvdBuildSpiralOffsets(minAbs, maxAbs) {
  let out = [];
  if (minAbs === 0) out.push(0);
  let start = Math.max(1, minAbs);
  for (let d = start; d <= maxAbs; d++) {
    out.push(d, -d);
  }
  return out;
}

function _tvdNormalizeTimestampSec(params) {
  if (params?.force_timestamp_seconds && params.force_timestamp_seconds > 160000000) {
    return Math.floor(params.force_timestamp_seconds);
  }
  if (params?.timestamp_seconds && params.timestamp_seconds > 160000000) {
    return Math.floor(params.timestamp_seconds);
  }
  if (params?.timestamp && params.timestamp > 160000000000) {
    return Math.floor(params.timestamp / 1000);
  }
  if (params?.startDateTime) {
    let t = new Date(params.startDateTime).getTime();
    if (!isNaN(t) && t > 160000000000) return Math.floor(t / 1000);
  }
  return 0;
}

function _tvdEmitScanProgress(tabId, payload) {
  if (!tabId) return;
  try {
    chrome.tabs.sendMessage(tabId, { cmd: "tvdHiddenScanProgress", ...payload }, () => {
      void chrome.runtime.lastError;
    });
  } catch (e) {}
}

async function _tvdVerifyWinningPlaylistUrl(url) {
  let res = await tryFetch(url, {}, 7500);
  if (!res || !res.ok) {
    try { res?.body?.cancel(); } catch (e) {}
    return null;
  }
  let text = await res.text();
  if (!/[\d\.]+,\r?\n[^\r\n#]+?\.(ts|mp4)/i.test(text || "")) return null;
  return {
    ...parseTsfileInformation(text),
    url: res.url || url,
    source: res.url || url,
  };
}

async function _tvdProbeHeadTasks(tasks, opts) {
  let { concurrency = 48, parentSignal = null, onProgress = null, stats = null } = opts || {};
  if (!tasks.length) return null;
  if (parentSignal?.aborted) return null;

  let localCtrl = new AbortController();
  const onParentAbort = () => localCtrl.abort();
  if (parentSignal) parentSignal.addEventListener("abort", onParentAbort, { once: true });

  let winner = null;
  let idx = 0;
  let lastProgressTs = 0;

  async function worker() {
    while (!winner && !localCtrl.signal.aborted && idx < tasks.length) {
      let item = tasks[idx++];
      let perReqCtrl = new AbortController();
      let reqTimer = setTimeout(() => perReqCtrl.abort(), 4000);
      const onLocalAbort = () => perReqCtrl.abort();
      localCtrl.signal.addEventListener("abort", onLocalAbort, { once: true });
      try {
        let res = await fetch(item.url, { method: "HEAD", signal: perReqCtrl.signal });
        if (stats) stats.probes++;
        if (res && res.ok && !winner) {
          let verified = await _tvdVerifyWinningPlaylistUrl(item.url);
          if (verified && !winner) {
            winner = { ...verified, _hit: item };
            localCtrl.abort();
            return;
          }
        }
      } catch (e) {
        if (stats && !localCtrl.signal.aborted) stats.probes++;
      } finally {
        clearTimeout(reqTimer);
        localCtrl.signal.removeEventListener("abort", onLocalAbort);
      }
      if (onProgress && stats) {
        let now = Date.now();
        if (now - lastProgressTs > 180) {
          lastProgressTs = now;
          onProgress(stats.probes);
        }
      }
    }
  }

  try {
    let count = Math.min(concurrency, tasks.length);
    await Promise.all(Array.from({ length: count }, worker));
  } finally {
    if (parentSignal) parentSignal.removeEventListener("abort", onParentAbort);
  }
  return winner;
}

function _tvdBuildTasksForGrid(login, streamId, baseSec, offsets, servers, visited, variants, endPath) {
  let tasks = [];
  let ep = endPath || "index-dvr";
  let quals = variants?.length ? variants : ["chunked"];
  for (let oi = 0; oi < offsets.length; oi++) {
    let off = offsets[oi];
    let sec = baseSec + off;
    if (sec <= 160000000) continue;
    let hash = SHA1(`${login}_${streamId}_${sec}`).slice(0, 20);
    for (let qi = 0; qi < quals.length; qi++) {
      let q = quals[qi];
      for (let si = 0; si < servers.length; si++) {
        let srv = servers[si];
        let origin = _tvdServerToOrigin(srv);
        if (!origin) continue;
        let vKey = `${srv}|${sec}|${q}|${ep}`;
        if (visited.has(vKey)) continue;
        visited.add(vKey);
        tasks.push({
          srv,
          sec,
          off,
          qual: q,
          url: `${origin}/${hash}_${login}_${streamId}_${sec}/${q}/${ep}.m3u8`,
        });
      }
    }
  }
  return tasks;
}

async function getVodVodStreams(params) {
  let login = String(params?.channel_login || "").trim().toLowerCase();
  if (!login) return [];
  let cached = _tvdVodVodCache.get(login);
  if (cached && (Date.now() - cached.ts) < 180000) {
    return cached.list;
  }
  try {
    let res = await tryFetch(`https://api.vodvod.top/channels/@${encodeURIComponent(login)}`, {}, 4500);
    if (!res || !res.ok) return [];
    let arr = await res.json();
    if (!Array.isArray(arr) || !arr.length) {
      if (_tvdVodVodCache.size > 80) _tvdVodVodCache.clear();
      _tvdVodVodCache.set(login, { ts: Date.now(), list: [] });
      return [];
    }
    let cutoff = Date.now() - 86400000 * 63;
    let list = arr
      .map((item) => {
        let m = item?.Metadata || {};
        let tsMs = m.StartTime ? new Date(m.StartTime).getTime() : 0;
        if (!m.StreamID || !tsMs || isNaN(tsMs) || tsMs < cutoff) return null;
        let durSec = m.HlsDurationSeconds?.Valid && m.HlsDurationSeconds?.Float64 > 0 ? m.HlsDurationSeconds.Float64 : 0;
        let loginAtStart = (m.StreamerLoginAtStart || login).toLowerCase();
        return cleanObject({
          stream_id: String(m.StreamID),
          channel_login: loginAtStart,
          alt_logins: loginAtStart !== login ? [loginAtStart, login] : undefined,
          timestamp: tsMs,
          timestamp_seconds: Math.floor(tsMs / 1000),
          startDateTime: m.StartTime,
          title: m.TitleAtStart || "",
          game_name: m.GameNameAtStart || "",
          duration: durSec ? Math.round(durSec * 1000) : 0,
          vodvod_link: item?.Link || undefined,
          is_vodvod_hidden: m.Public?.Valid ? !m.Public.Bool : undefined,
        });
      })
      .filter(Boolean);
    if (_tvdVodVodCache.size > 80) _tvdVodVodCache.clear();
    _tvdVodVodCache.set(login, { ts: Date.now(), list });
    return list;
  } catch (e) {
    return [];
  }
}

async function _tvdResolveVodVodLink(vodvodLink, login) {
  if (!vodvodLink) return null;
  let fullUrl = vodvodLink.startsWith("http") ? vodvodLink : `https://api.vodvod.top${vodvodLink}`;
  try {
    let res = await tryFetch(fullUrl, {}, 5000);
    if (!res || !res.ok) return null;
    let text = await res.text();
    if (!text) return null;
    let segMatch = /(https:\/\/([a-z0-9-]+(?:\.cloudfront\.net|\.twitch\.tv))\/[a-z0-9]{20}_[a-z0-9_]+_\d+_\d+\/chunked)\/[^\r\n#]+?\.(ts|mp4)/i.exec(text);
    if (segMatch) {
      let cdnBase = segMatch[1];
      let hostRaw = segMatch[2].toLowerCase();
      let srvKey = hostRaw.endsWith(".cloudfront.net") ? hostRaw.replace(/\.cloudfront\.net$/, "") : hostRaw;
      let dvrVerified = await _tvdVerifyWinningPlaylistUrl(`${cdnBase}/index-dvr.m3u8`);
      if (dvrVerified) {
        _tvdLearnCdnHost(login, srvKey);
        return { ...dvrVerified, m3u8_server: srvKey, _vodvod_resolved: true };
      }
      // Fallback: Twitch deleted index-dvr.m3u8, verify if raw segment is still alive on CDN!
      let firstSegUrl = segMatch[0];
      let segProbe = await tryFetch(firstSegUrl, { method: "HEAD" }, 3500);
      if (segProbe && segProbe.ok) {
        let parsed = parseTsfileInformation(text);
        if (parsed?.fragments?.length) {
          _tvdLearnCdnHost(login, srvKey);
          let durSec = parsed.total_seconds || parsed.fragments.reduce((a, b) => a + (b.dur || 0), 0);
          return {
            ...parsed,
            total_seconds: durSec,
            url: fullUrl,
            source: fullUrl,
            m3u8_server: srvKey,
            _vodvod_synthetic: true,
          };
        }
      }
    }
    return null;
  } catch (e) {
    return null;
  }
}

async function getChannelClipsStreams(params) {
  let login = String(params?.channel_login || "").trim().toLowerCase();
  if (!login) return [];
  try {
    let d = await getGQL({
      ...params,
      body: JSON.stringify({
        query: `query($login: String!) {
          user(login: $login) {
            clipsMonth: clips(first: 100, criteria: { period: LAST_MONTH }) {
              edges { node { slug title createdAt videoOffsetSeconds thumbnailURL viewCount game { name } broadcast { id } video { id createdAt title lengthSeconds } } }
            }
            clipsWeek: clips(first: 50, criteria: { period: LAST_WEEK }) {
              edges { node { slug title createdAt videoOffsetSeconds thumbnailURL viewCount game { name } broadcast { id } video { id createdAt title lengthSeconds } } }
            }
          }
        }`,
        variables: { login },
      }),
    });
    let monthEdges = d?.data?.user?.clipsMonth?.edges || [];
    let weekEdges = d?.data?.user?.clipsWeek?.edges || [];
    let edges = [...weekEdges, ...monthEdges];
    if (!edges.length) return [];
    let byBroadcast = new Map();
    for (let i = 0; i < edges.length; i++) {
      let n = edges[i]?.node;
      let bid = n?.broadcast?.id ? String(n.broadcast.id) : null;
      if (!bid) continue;
      let vodMs = n.video?.createdAt ? new Date(n.video.createdAt).getTime() : 0;
      let clipMs = n.createdAt ? new Date(n.createdAt).getTime() : 0;
      let estMs = (clipMs && typeof n.videoOffsetSeconds === "number") ? (clipMs - n.videoOffsetSeconds * 1000) : 0;
      // When VOD was deleted, clip creation is typically 35-90s after the clipped moment
      let adjEstMs = (!vodMs && estMs) ? (estMs - 40000) : estMs;
      let bestMs = vodMs || adjEstMs;
      let altSec = [];
      if (vodMs) altSec.push(Math.floor(vodMs / 1000));
      if (adjEstMs && (!vodMs || Math.abs(adjEstMs - vodMs) > 2000)) altSec.push(Math.floor(adjEstMs / 1000));
      if (!vodMs && estMs && Math.abs(estMs - adjEstMs) > 2000) altSec.push(Math.floor(estMs / 1000));
      let cur = byBroadcast.get(bid);
      let views = Number(n.viewCount || 0);
      if (!cur) {
        byBroadcast.set(bid, cleanObject({
          stream_id: bid,
          channel_login: login,
          timestamp: bestMs || undefined,
          timestamp_seconds: bestMs ? Math.floor(bestMs / 1000) : undefined,
          alt_timestamps: altSec.length ? altSec : undefined,
          title: n.video?.title || "",
          game_name: n.game?.name || "",
          duration: n.video?.lengthSeconds ? n.video.lengthSeconds * 1000 : 0,
          clip_thumbnail_url: n.thumbnailURL || undefined,
          clip_title: n.title || undefined,
          clip_offset_seconds: typeof n.videoOffsetSeconds === "number" ? n.videoOffsetSeconds : undefined,
          _topViews: views,
        }));
      } else {
        if (altSec.length) {
          let mergedAlts = Array.from(new Set([...(cur.alt_timestamps || []), ...altSec]));
          cur.alt_timestamps = mergedAlts;
        }
        if (!cur.timestamp && bestMs) {
          cur.timestamp = bestMs;
          cur.timestamp_seconds = Math.floor(bestMs / 1000);
        }
        if (views > (cur._topViews || -1) && n.thumbnailURL) {
          cur.clip_thumbnail_url = n.thumbnailURL;
          cur.clip_title = n.title || cur.clip_title;
          cur._topViews = views;
        }
        if (!cur.game_name && n.game?.name) cur.game_name = n.game.name;
        if (!cur.title && n.video?.title) cur.title = n.video.title;
      }
    }
    // Keep ALL broadcasts (even deleted-VOD clips with offset=null!) so they enrich SullyGnome/VodVod rows with real thumbnails!
    return Array.from(byBroadcast.values());
  } catch (e) {
    return [];
  }
}

async function getVideoById(params) {
  let vodId = String(params?.vod_id || "").trim();
  if (!/^\d+$/.test(vodId)) return null;
  try {
    let d = await getGQL({
      ...params,
      body: JSON.stringify({
        query: `query($id: ID!) { video(id: $id) { id title createdAt lengthSeconds broadcastType animatedPreviewURL previewThumbnailURL owner { login } broadcast { id } } }`,
        variables: { id: vodId },
      }),
    });
    let v = d?.data?.video;
    if (!v) return null;
    let channel_login = v.owner?.login?.toLowerCase() || params?.channel_login?.toLowerCase() || "";
    let createdMs = v.createdAt ? new Date(v.createdAt).getTime() : null;
    let urlCand = v.animatedPreviewURL || v.previewThumbnailURL || "";
    let m3u8_path = /[a-z0-9-]+\.cloudfront\.net\/[a-z0-9]{20}_[a-z0-9_]+_\d+_\d+(?=\/)/i.exec(urlCand)?.[0]
      || (/(cf_vods\/([a-z0-9]+)\/([a-z0-9]{20}_[a-z0-9_]+_\d+_\d+))/i.exec(urlCand)
        ? `${/cf_vods\/([a-z0-9]+)\/([a-z0-9]{20}_[a-z0-9_]+_\d+_\d+)/i.exec(urlCand)[1]}.cloudfront.net/${/cf_vods\/([a-z0-9]+)\/([a-z0-9]{20}_[a-z0-9_]+_\d+_\d+)/i.exec(urlCand)[2]}`
        : null);
    let m3u8_tokens = /([a-z0-9]{20})_([a-z0-9_]+)_(\d+)_(\d+)/i.exec(urlCand);
    let m3u8_server = m3u8_path ? m3u8_path.split(".")[0].toLowerCase() : null;
    if (m3u8_server && channel_login) _tvdLearnCdnHost(channel_login, m3u8_server);
    let isHighlight = /HIGHLIGHT/i.test(v.broadcastType || "");
    let directSource = m3u8_path
      ? `https://${m3u8_path}/chunked/${isHighlight ? `highlight-${v.id}` : "index-dvr"}.m3u8`
      : null;
    return cleanObject({
      vod_id: v.id,
      channel_login,
      stream_id: v.broadcast?.id ? String(v.broadcast.id) : (m3u8_tokens?.[3] || null),
      title: v.title || "",
      timestamp: createdMs || (m3u8_tokens?.[4] ? parseInt(m3u8_tokens[4], 10) * 1000 : null),
      timestamp_seconds: m3u8_tokens?.[4] ? parseInt(m3u8_tokens[4], 10) : (createdMs ? Math.floor(createdMs / 1000) : null),
      duration: v.lengthSeconds ? v.lengthSeconds * 1000 : 0,
      animated_preview_url: v.animatedPreviewURL || undefined,
      preview_url: v.previewThumbnailURL || undefined,
      m3u8_server: m3u8_server || undefined,
      source: directSource || undefined,
      src: directSource || undefined,
      is_highlight: isHighlight || undefined,
      is_vod: true,
    });
  } catch (e) {
    return null;
  }
}

async function getSeenKickStreams(params) {
  let login = String(params?.channel_login || "").trim().toLowerCase();
  let list = await getLocalStorage({ key: "tvd_seen_kick_vods" });
  if (!Array.isArray(list)) return [];
  let cutoff = Date.now() - 86400000 * 63;
  let valid = list.filter((x) => x && x.stream_hsh && x.timestamp >= cutoff);
  return login ? valid.filter((x) => x.channel_login === login) : valid;
}

async function recordSeenKickLiveStream(params) {
  let login = String(params?.channel_login || "").trim().toLowerCase();
  if (!login) return null;
  try {
    let vods = await getKickVODs({ channel_login: login });
    if (!Array.isArray(vods) || !vods.length) return null;
    let existing = await getLocalStorage({ key: "tvd_seen_kick_vods" });
    let arr = Array.isArray(existing) ? existing : [];
    let cutoff = Date.now() - 86400000 * 63;
    let byHsh = new Map();
    for (let i = 0; i < arr.length; i++) {
      let x = arr[i];
      if (x && x.stream_hsh && x.timestamp >= cutoff) byHsh.set(x.stream_hsh, x);
    }
    let added = 0;
    for (let i = 0; i < Math.min(5, vods.length); i++) {
      let v = vods[i];
      let hsh = /\w+(?=\/media\/)/.exec(v?.source || "")?.[0];
      let ts = v?.created_at ? new Date(v.created_at).getTime() : 0;
      if (!hsh || !ts || isNaN(ts)) continue;
      if (!byHsh.has(hsh)) added++;
      byHsh.set(hsh, cleanObject({
        stream_hsh: hsh,
        channel_login: login,
        source: v.source,
        timestamp: ts,
        created_at: v.created_at,
        duration: v.duration || 0,
        title: v.title || v.session_title || "",
        thumbnail: v.thumbnail || undefined,
        is_local_seen: true,
        seen_at: Date.now(),
      }));
    }
    if (added > 0 || byHsh.size !== arr.length) {
      let next = Array.from(byHsh.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 150);
      await setLocalStorage({ key: "tvd_seen_kick_vods", data: next });
    }
    return { logged: added };
  } catch (e) {
    return null;
  }
}

async function getSeenLiveStreams(params) {
  let login = String(params?.channel_login || "").trim().toLowerCase();
  let list = await getLocalStorage({ key: "tvd_seen_live_streams" });
  if (!Array.isArray(list)) return [];
  let cutoff = Date.now() - 86400000 * 63;
  let valid = list.filter((x) => x && x.stream_id && x.timestamp >= cutoff);
  return login ? valid.filter((x) => x.channel_login === login) : valid;
}

async function recordSeenLiveStream(params) {
  let login = String(params?.channel_login || "").trim().toLowerCase();
  if (!login) return null;
  try {
    let d = await getGQL({
      ...params,
      body: JSON.stringify({
        query: `query($login: String!) { user(login: $login) { stream { id createdAt title game { name } } } }`,
        variables: { login },
      }),
    });
    let st = d?.data?.user?.stream;
    if (!st?.id || !st?.createdAt) return null;
    let tsMs = new Date(st.createdAt).getTime();
    if (!tsMs || isNaN(tsMs)) return null;
    let entry = cleanObject({
      stream_id: String(st.id),
      channel_login: login,
      timestamp: tsMs,
      timestamp_seconds: Math.floor(tsMs / 1000),
      startDateTime: st.createdAt,
      title: st.title || "",
      game_name: st.game?.name || "",
      is_local_seen: true,
      seen_at: Date.now(),
    });
    let existing = await getLocalStorage({ key: "tvd_seen_live_streams" });
    let arr = Array.isArray(existing) ? existing : [];
    let cutoff = Date.now() - 86400000 * 63;
    let filtered = arr.filter((x) => x && x.timestamp >= cutoff && String(x.stream_id) !== entry.stream_id);
    filtered.unshift(entry);
    if (filtered.length > 250) filtered.length = 250;
    await setLocalStorage({ key: "tvd_seen_live_streams", data: filtered });
    return entry;
  } catch (e) {
    return null;
  }
}

async function probeFmp4UnmuteMode(params) {
  let { source, fragments, is_mp4 } = params || {};
  if (!is_mp4 || !source || !Array.isArray(fragments) || !fragments.length) {
    return { mode: "muted", restored: false };
  }
  let sampleFrag = fragments.find((f) => f?.path && /-(un)?muted\.mp4/i.test(f.path));
  if (!sampleFrag) return { mode: "none", restored: false };

  let baseUrl = source.replace(/[^\/]+\.m3u8.*$/, "");
  let cached = _tvdFmp4UnmuteCache.get(baseUrl);
  if (cached && (Date.now() - cached.ts) < 600000) {
    return cached.res;
  }

  let rawPath = sampleFrag.path;
  let resolveSeg = (p) => /^https?:\/\//i.test(p) ? p : `${baseUrl}${p}`;
  let barePath = rawPath.replace(/-(un)?muted(?=\.mp4)/i, "");
  let unmPath = rawPath.replace(/-muted(?=\.mp4)/i, "-unmuted");
  let mutPath = rawPath.replace(/-unmuted(?=\.mp4)/i, "-muted");

  const headCheck = async (url) => {
    let r = await tryFetch(url, { method: "HEAD" }, 3500);
    if (!r || !r.ok) return { ok: false, len: 0 };
    return { ok: true, len: parseInt(r.headers.get("content-length") || "0", 10) || 0 };
  };

  let [bareRes, unmRes, mutRes] = await Promise.all([
    headCheck(resolveSeg(barePath)),
    headCheck(resolveSeg(unmPath)),
    headCheck(resolveSeg(mutPath)),
  ]);

  let result = { mode: "muted", restored: false };
  if (bareRes.ok && (!mutRes.ok || bareRes.len >= mutRes.len)) {
    result = { mode: "bare", restored: !mutRes.ok || bareRes.len > mutRes.len };
  } else if (unmRes.ok && (!mutRes.ok || unmRes.len >= mutRes.len)) {
    result = { mode: "unmuted", restored: !mutRes.ok || unmRes.len > mutRes.len };
  }

  if (_tvdFmp4UnmuteCache.size > 60) _tvdFmp4UnmuteCache.clear();
  _tvdFmp4UnmuteCache.set(baseUrl, { ts: Date.now(), res: result });
  return result;
}

function cancelHiddenVodScan(params) {
  let scanId = params?.scanId;
  if (scanId && _tvdActiveHiddenScans.has(scanId)) {
    try { _tvdActiveHiddenScans.get(scanId).abort(); } catch (e) {}
    _tvdActiveHiddenScans.delete(scanId);
    return { cancelled: true };
  }
  return { cancelled: false };
}

async function probeHiddenVodQuick(params) {
  let login = String(params?.channel_login || "").trim().toLowerCase();
  let streamId = String(params?.stream_id || "").trim();
  if (!login || !streamId) return null;

  // Check persistent recovered cache first
  let cachedMap = await getCachedHiddenVods();
  let cached = cachedMap[streamId];
  if (cached?.source) {
    let stillAlive = await tryFetch(cached.source, { method: "HEAD" }, 3500);
    if (stillAlive && stillAlive.ok) {
      return { ...cached, from_cache: true };
    }
  }

  // Wave 0C: Direct api.vodvod.top resolution (resolves hidden VODs in 1 request!)
  if (params?.vodvod_link) {
    let vvHit = await _tvdResolveVodVodLink(params.vodvod_link, login);
    if (vvHit?.source) {
      let totalDurMs = vvHit.total_seconds ? Math.round(vvHit.total_seconds * 1000) : (vvHit.fragments?.length ? Math.round(vvHit.fragments.reduce((a, b) => a + (b.dur || 0), 0) * 1000) : 0);
      let savedEntry = {
        source: vvHit.source,
        url: vvHit.url,
        m3u8_server: vvHit.m3u8_server,
        timestamp_seconds: _tvdNormalizeTimestampSec(params) || undefined,
        duration: totalDurMs || undefined,
        is_mp4: !!vvHit.is_mp4,
      };
      await _tvdSaveCachedHiddenVod(streamId, savedEntry);
      return { ...vvHit, ...savedEntry };
    }
  }

  let baseSec = _tvdNormalizeTimestampSec(params);
  let altSecs = Array.isArray(params?.alt_timestamps) ? params.alt_timestamps.map((x) => Math.floor(Number(x) || 0)).filter((x) => x > 160000000) : [];
  let bases = [];
  if (baseSec > 160000000) bases.push(baseSec);
  for (let i = 0; i < altSecs.length; i++) {
    if (!bases.includes(altSecs[i])) bases.push(altSecs[i]);
  }
  if (!bases.length) return null;

  let { primaryTier } = await _tvdGetRankedServers(login, params?.priority_m3u8_servers);
  let visited = new Set();
  let tasks = [];
  let quickOffsets = [0, 1, -1, 2, -2];
  let probeLogins = [login];
  if (Array.isArray(params?.alt_logins)) {
    for (let i = 0; i < params.alt_logins.length; i++) {
      let l = String(params.alt_logins[i] || "").trim().toLowerCase();
      if (l && !probeLogins.includes(l)) probeLogins.push(l);
    }
  }
  for (let li = 0; li < probeLogins.length; li++) {
    for (let bi = 0; bi < bases.length; bi++) {
      tasks.push(..._tvdBuildTasksForGrid(probeLogins[li], streamId, bases[bi], quickOffsets, primaryTier, visited, ["chunked"], params?.end_path));
    }
  }
  let hit = await _tvdProbeHeadTasks(tasks, { concurrency: 28 });
  if (!hit) return null;

  _tvdLearnCdnHost(login, hit._hit.srv);
  let totalDurMs = hit.total_seconds ? Math.round(hit.total_seconds * 1000) : (hit.fragments?.length ? Math.round(hit.fragments.reduce((a, b) => a + (b.dur || 0), 0) * 1000) : 0);
  let savedEntry = {
    source: hit.source,
    url: hit.url,
    m3u8_server: hit._hit.srv,
    timestamp_seconds: hit._hit.sec,
    duration: totalDurMs || undefined,
    is_mp4: !!hit.is_mp4,
  };
  await _tvdSaveCachedHiddenVod(streamId, savedEntry);
  return { ...hit, ...savedEntry };
}

async function _tvdReconstructSyntheticPlaylist(baseChunkedUrl, isMp4, parentSignal) {
  let ext = isMp4 ? "mp4" : "ts";
  const segExists = async (n) => {
    if (parentSignal?.aborted) return false;
    let r = await tryFetch(`${baseChunkedUrl}/${n}.${ext}`, { method: "HEAD", signal: parentSignal || undefined }, 3000);
    if (r && r.ok) return true;
    // Also check -muted variant for segment index n
    let r2 = await tryFetch(`${baseChunkedUrl}/${n}-muted.${ext}`, { method: "HEAD", signal: parentSignal || undefined }, 2500);
    return !!(r2 && r2.ok);
  };
  if (!(await segExists(0))) return null;
  // Exponential probe to find upper bound (up to 4096 segments ≈ 11.3 hours)
  let lo = 0;
  let hi = 1;
  while (hi < 4096 && !parentSignal?.aborted) {
    if (await segExists(hi)) {
      lo = hi;
      hi *= 2;
    } else {
      break;
    }
  }
  if (parentSignal?.aborted) return null;
  // Binary search exact last existing segment index
  let right = Math.min(hi, 4096);
  while (lo + 1 < right && !parentSignal?.aborted) {
    let mid = (lo + right) >> 1;
    if (await segExists(mid)) lo = mid;
    else right = mid;
  }
  let count = lo + 1;
  let totalSec = count * 10;
  let lines = [
    "#EXTM3U",
    `#EXT-X-VERSION:${isMp4 ? 6 : 3}`,
    "#EXT-X-TARGETDURATION:10",
    "#EXT-X-PLAYLIST-TYPE:EVENT",
    "#EXT-X-MEDIA-SEQUENCE:0",
    `#EXT-X-TWITCH-TOTAL-SECS:${totalSec}.000`,
  ];
  if (isMp4) lines.push(`#EXT-X-MAP:URI="init-0.mp4"`);
  for (let i = 0; i < count; i++) {
    lines.push("#EXTINF:10.000,", `${i}.${ext}`);
  }
  lines.push("#EXT-X-ENDLIST");
  let m3u8Text = lines.join("\n");
  let syntheticUrl = `${baseChunkedUrl}/tvd-synthetic.m3u8`;
  if (_tvdSyntheticPlaylists.size > 25) _tvdSyntheticPlaylists.clear();
  _tvdSyntheticPlaylists.set(syntheticUrl, m3u8Text);
  return {
    ...parseTsfileInformation(m3u8Text),
    total_seconds: totalSec,
    url: syntheticUrl,
    source: syntheticUrl,
    _synthetic_recovered: true,
  };
}

async function _tvdProbeRawSegmentsWave5(logins, streamId, bases, servers, parentSignal, stats) {
  let offsets = _tvdBuildSpiralOffsets(0, 3);
  let tasks = [];
  let seen = new Set();
  for (let li = 0; li < logins.length; li++) {
    let login = logins[li];
    for (let bi = 0; bi < bases.length; bi++) {
      let baseSec = bases[bi];
      for (let oi = 0; oi < offsets.length; oi++) {
        let off = offsets[oi];
        let sec = baseSec + off;
        if (sec <= 160000000) continue;
        let hash = SHA1(`${login}_${streamId}_${sec}`).slice(0, 20);
        for (let si = 0; si < servers.length; si++) {
          let srv = servers[si];
          let origin = _tvdServerToOrigin(srv);
          if (!origin) continue;
          let baseChunked = `${origin}/${hash}_${login}_${streamId}_${sec}/chunked`;
          if (seen.has(baseChunked)) continue;
          seen.add(baseChunked);
          tasks.push({ srv, sec, off, baseChunked, isMp4: false, url: `${baseChunked}/0.ts` });
          tasks.push({ srv, sec, off, baseChunked, isMp4: true, url: `${baseChunked}/init-0.mp4` });
        }
      }
    }
  }
  if (!tasks.length || parentSignal?.aborted) return null;

  let localCtrl = new AbortController();
  const onParentAbort = () => localCtrl.abort();
  if (parentSignal) parentSignal.addEventListener("abort", onParentAbort, { once: true });
  let foundItem = null;
  let idx = 0;
  async function worker() {
    while (!foundItem && !localCtrl.signal.aborted && idx < tasks.length) {
      let item = tasks[idx++];
      let reqCtrl = new AbortController();
      let timer = setTimeout(() => reqCtrl.abort(), 3200);
      const onLoc = () => reqCtrl.abort();
      localCtrl.signal.addEventListener("abort", onLoc, { once: true });
      try {
        let r = await fetch(item.url, { method: "HEAD", signal: reqCtrl.signal });
        if (stats) stats.probes++;
        if (r && r.ok && !foundItem) {
          foundItem = item;
          localCtrl.abort();
          return;
        }
      } catch (e) {
        if (stats && !localCtrl.signal.aborted) stats.probes++;
      } finally {
        clearTimeout(timer);
        localCtrl.signal.removeEventListener("abort", onLoc);
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(40, tasks.length) }, worker));
  } finally {
    if (parentSignal) parentSignal.removeEventListener("abort", onParentAbort);
  }
  if (!foundItem || parentSignal?.aborted) return null;
  let rebuilt = await _tvdReconstructSyntheticPlaylist(foundItem.baseChunked, foundItem.isMp4, parentSignal);
  return rebuilt ? { ...rebuilt, _hit: foundItem } : null;
}

async function getStreamDetailsFromStreamId(params, sender) {
  let startedAt = Date.now();
  let login = String(params?.channel_login || "").trim().toLowerCase();
  let streamId = String(params?.stream_id || "").trim();
  let tabId = sender?.tab?.id || null;
  let scanId = params?.scanId || `scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // Wave 0A: Direct preview URL shortcut
  let directMatch = /.+cloudfront\.net\/.{20}_[a-zA-Z\d_]+?_\d+_\d+/.exec(params?.animated_preview_url || "");
  if (directMatch?.[0]) {
    let directUrl = `${directMatch[0]}/chunked/${params?.end_path || "index-dvr"}.m3u8`;
    let verified = await _tvdVerifyWinningPlaylistUrl(directUrl);
    if (verified) return verified;
  }

  if (!login || !streamId) return null;

  // Wave 0B: Persistent recovered hidden VOD cache
  if (!params?.skip_cache) {
    let cachedMap = await getCachedHiddenVods();
    let cached = cachedMap[streamId];
    if (cached?.source) {
      let verified = await _tvdVerifyWinningPlaylistUrl(cached.source);
      if (verified) {
        let cachedDurMs = cached.duration || (verified.total_seconds ? Math.round(verified.total_seconds * 1000) : undefined);
        return {
          ...verified,
          m3u8_server: cached.m3u8_server,
          duration: cachedDurMs,
          recovered_meta: { server: cached.m3u8_server, offset_sec: 0, wave: "cache", probes: 1, elapsed_ms: Date.now() - startedAt },
        };
      }
    }
  }

  // Wave 0C: Universal api.vodvod.top lookup (works even for manual IDs, clips, and tracker URLs!)
  let vodvodLink = params?.vodvod_link || null;
  let vodvodMatch = null;
  if (!vodvodLink) {
    let vvList = await getVodVodStreams({ channel_login: login });
    vodvodMatch = vvList?.find((x) => String(x.stream_id) === streamId) || null;
    if (vodvodMatch?.vodvod_link) vodvodLink = vodvodMatch.vodvod_link;
  }
  if (vodvodLink) {
    _tvdEmitScanProgress(tabId, { scanId, stage: "wave0c", text: "Wave 0 · Checking VodVod archive…", probes: 1 });
    let vvHit = await _tvdResolveVodVodLink(vodvodLink, login);
    if (vvHit?.source) {
      let totalDurMs = vvHit.total_seconds ? Math.round(vvHit.total_seconds * 1000) : (vvHit.fragments?.length ? Math.round(vvHit.fragments.reduce((a, b) => a + (b.dur || 0), 0) * 1000) : 0);
      await _tvdSaveCachedHiddenVod(streamId, {
        source: vvHit.source,
        url: vvHit.url,
        m3u8_server: vvHit.m3u8_server,
        timestamp_seconds: _tvdNormalizeTimestampSec(params) || vodvodMatch?.timestamp_seconds || undefined,
        duration: totalDurMs || undefined,
        is_mp4: !!vvHit.is_mp4,
      });
      let elapsed = Date.now() - startedAt;
      _tvdEmitScanProgress(tabId, { scanId, stage: "found", text: `Found via VodVod (${(elapsed / 1000).toFixed(1)}s)`, probes: 1 });
      return {
        ...vvHit,
        duration: totalDurMs || undefined,
        recovered_meta: { server: vvHit.m3u8_server || "vodvod.top", offset_sec: 0, wave: "wave0_vodvod", probes: 1, elapsed_ms: elapsed },
      };
    }
  }

  // Build deduplicated candidate logins (supports renamed Twitch accounts!)
  let candidateLogins = [login];
  const pushLogin = (l) => {
    let clean = String(l || "").trim().toLowerCase();
    if (clean && !candidateLogins.includes(clean)) candidateLogins.push(clean);
  };
  if (Array.isArray(params?.alt_logins)) params.alt_logins.forEach(pushLogin);
  if (vodvodMatch?.channel_login) pushLogin(vodvodMatch.channel_login);
  if (Array.isArray(vodvodMatch?.alt_logins)) vodvodMatch.alt_logins.forEach(pushLogin);

  // Build deduplicated candidate base timestamps
  let primarySec = _tvdNormalizeTimestampSec(params);
  let altSecs = Array.isArray(params?.alt_timestamps) ? params.alt_timestamps.map((x) => Math.floor(Number(x) || 0)).filter((x) => x > 160000000) : [];
  let candidateBases = [];
  const pushBase = (sec) => {
    let s = Math.floor(Number(sec) || 0);
    if (s > 160000000 && !candidateBases.includes(s)) candidateBases.push(s);
  };
  pushBase(primarySec);
  if (vodvodMatch?.timestamp_seconds) pushBase(vodvodMatch.timestamp_seconds);
  altSecs.forEach(pushBase);
  if (!candidateBases.length) return null;

  // Bidirectional UTC/Local timezone offset candidates (+tz AND -tz!)
  let utcCandidates = [];
  if (params?.utc_offset_seconds && Math.abs(params.utc_offset_seconds) >= 60) {
    let tz = Math.round(params.utc_offset_seconds);
    [candidateBases[0] + tz, candidateBases[0] - tz].forEach((cand) => {
      if (cand > 160000000 && !candidateBases.includes(cand) && !utcCandidates.includes(cand)) {
        utcCandidates.push(cand);
      }
    });
  }

  let { primaryTier, secondaryTier } = await _tvdGetRankedServers(login, params?.priority_m3u8_servers);
  let scanCtrl = new AbortController();
  _tvdActiveHiddenScans.set(scanId, scanCtrl);
  let visited = new Set();
  let stats = { probes: 0 };

  const buildAcrossBases = (bases, offsets, servers, variants, endPath) => {
    let out = [];
    for (let li = 0; li < candidateLogins.length; li++) {
      for (let bi = 0; bi < bases.length; bi++) {
        out.push(..._tvdBuildTasksForGrid(candidateLogins[li], streamId, bases[bi], offsets, servers, visited, variants, endPath));
      }
    }
    return out;
  };

  const finalizeHit = async (hit, waveName) => {
    _tvdLearnCdnHost(login, hit._hit.srv);
    let totalDurMs = hit.total_seconds ? Math.round(hit.total_seconds * 1000) : (hit.fragments?.length ? Math.round(hit.fragments.reduce((a, b) => a + (b.dur || 0), 0) * 1000) : 0);
    if (!hit._synthetic_recovered) {
      await _tvdSaveCachedHiddenVod(streamId, {
        source: hit.source,
        url: hit.url,
        m3u8_server: hit._hit.srv,
        timestamp_seconds: hit._hit.sec,
        duration: totalDurMs || undefined,
        is_mp4: !!hit.is_mp4,
      });
    }
    let elapsed = Date.now() - startedAt;
    _tvdEmitScanProgress(tabId, { scanId, stage: "found", text: `Found (${hit._hit.srv}, ${hit._hit.off >= 0 ? "+" : ""}${hit._hit.off}s · ${(elapsed / 1000).toFixed(1)}s)`, probes: stats.probes });
    return {
      ...hit,
      m3u8_server: hit._hit.srv,
      duration: totalDurMs || undefined,
      recovered_meta: {
        server: hit._hit.srv,
        offset_sec: hit._hit.off,
        wave: waveName,
        probes: stats.probes,
        elapsed_ms: elapsed,
      },
    };
  };

  try {
    // WAVE 1: Lightning Affinity & Active CDNs + Twitch Origins Spiral (±12s across ALL bases & logins)
    _tvdEmitScanProgress(tabId, { scanId, stage: "wave1", text: "Wave 1 · Priority CDNs (±12s)", probes: 0 });
    let w1Tasks = buildAcrossBases(candidateBases, _tvdBuildSpiralOffsets(0, 12), primaryTier, ["chunked"], params?.end_path);
    let hit = await _tvdProbeHeadTasks(w1Tasks, {
      concurrency: 56,
      parentSignal: scanCtrl.signal,
      stats,
      onProgress: (p) => _tvdEmitScanProgress(tabId, { scanId, stage: "wave1", text: `Wave 1 · Priority CDNs (${p})`, probes: p }),
    });
    if (hit) return await finalizeHit(hit, "wave1_priority");
    if (scanCtrl.signal.aborted) return null;

    // WAVE 2A: Extended Spiral (±65s across Priority CDNs on ALL bases)
    _tvdEmitScanProgress(tabId, { scanId, stage: "wave2", text: `Wave 2 · Scanning ±65s (${stats.probes})`, probes: stats.probes });
    let w2Tasks = buildAcrossBases(candidateBases, _tvdBuildSpiralOffsets(13, 65), primaryTier, ["chunked"], params?.end_path);
    hit = await _tvdProbeHeadTasks(w2Tasks, {
      concurrency: 56,
      parentSignal: scanCtrl.signal,
      stats,
      onProgress: (p) => _tvdEmitScanProgress(tabId, { scanId, stage: "wave2", text: `Wave 2 · Scanning ±65s (${p})`, probes: p }),
    });
    if (hit) return await finalizeHit(hit, "wave2_primary65");
    if (scanCtrl.signal.aborted) return null;

    // WAVE 2B: Legacy CDNs ±30s across ALL bases
    let w2LegacyTasks = buildAcrossBases(candidateBases.slice(0, 3), _tvdBuildSpiralOffsets(0, 30), secondaryTier, ["chunked"], params?.end_path);
    hit = await _tvdProbeHeadTasks(w2LegacyTasks, {
      concurrency: 56,
      parentSignal: scanCtrl.signal,
      stats,
      onProgress: (p) => _tvdEmitScanProgress(tabId, { scanId, stage: "wave2b", text: `Wave 2 · Legacy CDNs (${p})`, probes: p }),
    });
    if (hit) return await finalizeHit(hit, "wave2_legacy");
    if (scanCtrl.signal.aborted) return null;

    // WAVE 3A: Bidirectional UTC/Local Timezone Offset Strike (±45s on BOTH +tz and -tz!)
    if (utcCandidates.length) {
      _tvdEmitScanProgress(tabId, { scanId, stage: "wave3a", text: `Wave 3 · Timezone offset ±tz (${stats.probes})`, probes: stats.probes });
      let w3aTasks = buildAcrossBases(utcCandidates, _tvdBuildSpiralOffsets(0, 45), primaryTier, ["chunked"], params?.end_path);
      hit = await _tvdProbeHeadTasks(w3aTasks, {
        concurrency: 56,
        parentSignal: scanCtrl.signal,
        stats,
        onProgress: (p) => _tvdEmitScanProgress(tabId, { scanId, stage: "wave3a", text: `Wave 3 · Timezone offset (${p})`, probes: p }),
      });
      if (hit) return await finalizeHit(hit, "wave3_timezone");
      if (scanCtrl.signal.aborted) return null;
    }

    // WAVE 3B: Deep Clock-Drift Scan (±66s..±180s across top bases on Priority CDNs)
    _tvdEmitScanProgress(tabId, { scanId, stage: "wave3b", text: `Wave 3 · Deep ±3m drift (${stats.probes})`, probes: stats.probes });
    let w3bTasks = buildAcrossBases(candidateBases.slice(0, 2), _tvdBuildSpiralOffsets(66, 180), primaryTier, ["chunked"], params?.end_path);
    hit = await _tvdProbeHeadTasks(w3bTasks, {
      concurrency: 56,
      parentSignal: scanCtrl.signal,
      stats,
      onProgress: (p) => _tvdEmitScanProgress(tabId, { scanId, stage: "wave3b", text: `Wave 3 · Deep ±3m drift (${p})`, probes: p }),
    });
    if (hit) return await finalizeHit(hit, "wave3_deep180");
    if (scanCtrl.signal.aborted) return null;

    // WAVE 4: Non-Chunked Variants + index.m3u8 Fallback across all bases
    _tvdEmitScanProgress(tabId, { scanId, stage: "wave4", text: `Wave 4 · Alt qualities & index.m3u8 (${stats.probes})`, probes: stats.probes });
    let w4Tasks = [
      ...buildAcrossBases(candidateBases.slice(0, 2), _tvdBuildSpiralOffsets(0, 3), primaryTier, ["chunked"], "index"),
      ...buildAcrossBases(candidateBases.slice(0, 2), _tvdBuildSpiralOffsets(0, 5), primaryTier, ["1080p60", "720p60", "480p30", "360p30", "audio_only"], params?.end_path),
    ];
    hit = await _tvdProbeHeadTasks(w4Tasks, {
      concurrency: 48,
      parentSignal: scanCtrl.signal,
      stats,
    });
    if (hit) return await finalizeHit(hit, "wave4_alt_quality");
    if (scanCtrl.signal.aborted) return null;

    // WAVE 5: Raw Segment Synthetic Reconstruction (0.ts / init-0.mp4 when index-dvr.m3u8 was deleted!)
    _tvdEmitScanProgress(tabId, { scanId, stage: "wave5", text: `Wave 5 · Raw chunk probe (${stats.probes})`, probes: stats.probes });
    let w5Hit = await _tvdProbeRawSegmentsWave5(candidateLogins, streamId, candidateBases.slice(0, 2), primaryTier, scanCtrl.signal, stats);
    if (w5Hit) return await finalizeHit(w5Hit, "wave5_raw_chunks");

    return null;
  } finally {
    _tvdActiveHiddenScans.delete(scanId);
  }
}

async function getClipVodInfo(params) {
  let slug = params?.slug;
  if (!slug) return null;
  try {
    let d = await getGQL({
      ...params,
      body: JSON.stringify({
        query: `query($slug: ID!) { clip(slug: $slug) { slug title createdAt videoOffsetSeconds durationSeconds broadcaster { login } broadcast { id } video { id createdAt title } } }`,
        variables: { slug },
      }),
    });
    let clip = d?.data?.clip;
    if (!clip) return null;
    let channel_login = clip.broadcaster?.login?.toLowerCase() || params?.channel_login?.toLowerCase() || "";
    let stream_id = clip.broadcast?.id ? String(clip.broadcast.id) : null;
    let videoCreatedMs = clip.video?.createdAt ? new Date(clip.video.createdAt).getTime() : null;
    let clipCreatedMs = clip.createdAt ? new Date(clip.createdAt).getTime() : null;
    let offsetEstMs = (clipCreatedMs && typeof clip.videoOffsetSeconds === "number")
      ? (clipCreatedMs - (clip.videoOffsetSeconds * 1000))
      : null;

    let vodvodLink = null;
    let trackerTsMs = null;
    let trackerTitle = "";
    let alt_timestamps = [];
    const pushAlt = (ms) => {
      let s = Math.floor((Number(ms) || 0) / 1000);
      if (s > 160000000 && !alt_timestamps.includes(s)) alt_timestamps.push(s);
    };

    // If VOD was deleted (videoCreatedMs is null — or offset is null!), cross-reference broadcast.id across all metadata sources!
    if (!videoCreatedMs && stream_id && channel_login) {
      let [vvList, sullyList, localSeen, tvdRes] = await Promise.all([
        getVodVodStreams({ channel_login }),
        getSullyStreamsData({ channel_login }),
        getSeenLiveStreams({ channel_login }),
        handleGetStreams({ channel: channel_login, service: "twitch" }).catch(() => null),
      ]);
      let all = [
        ...(vvList || []),
        ...(localSeen || []),
        ...(sullyList || []),
        ...(tvdRes?.streams || []),
      ].filter((x) => x && String(x.stream_id) === stream_id);
      for (let i = 0; i < all.length; i++) {
        let m = all[i];
        if (m.vodvod_link && !vodvodLink) vodvodLink = m.vodvod_link;
        if (m.title && !trackerTitle) trackerTitle = m.title;
        if (m.timestamp) {
          if (!trackerTsMs) trackerTsMs = m.timestamp;
          pushAlt(m.timestamp);
        }
      }
    }

    if (videoCreatedMs) pushAlt(videoCreatedMs);
    // Empirically, clip.createdAt - videoOffsetSeconds is ALWAYS ahead of actual broadcast start by clip processing delay (~35-120s)
    let clipDurMs = (Number(clip.durationSeconds) || 30) * 1000;
    let adjOffsetMs = offsetEstMs ? (offsetEstMs - Math.max(35000, clipDurMs)) : null;
    if (adjOffsetMs) {
      pushAlt(adjOffsetMs);
      if (!videoCreatedMs && !trackerTsMs) {
        pushAlt(adjOffsetMs - 40000);
        pushAlt(adjOffsetMs - 90000);
        pushAlt(offsetEstMs);
      }
    }
    let timestamp = videoCreatedMs || trackerTsMs || adjOffsetMs || offsetEstMs || null;
    return cleanObject({
      slug: clip.slug,
      channel_login,
      stream_id,
      vod_id: clip.video?.id || null,
      vodvod_link: vodvodLink || undefined,
      title: clip.video?.title || trackerTitle || clip.title || "",
      timestamp,
      timestamp_seconds: timestamp ? Math.floor(timestamp / 1000) : null,
      alt_timestamps: alt_timestamps.length ? alt_timestamps : null,
      clip_offset_seconds: typeof clip.videoOffsetSeconds === "number" ? clip.videoOffsetSeconds : null,
    });
  } catch (e) {
    return null;
  }
}


async function checkResolutionUrlValid(optUrl) {
  const res = await tryFetch(optUrl, {}, 5500);
  if (!res) return { is_valid: false, url: null };
  if (!res.ok) {
    try { res.body?.cancel(); } catch (e) {}
    return { is_valid: false, url: res.url };
  }
  const reTs = /[\d\.]+,\r?\n\d+(?:-\w+)?\.ts/i;
  const reMp4 = /\d+(?:-\w+)?\.mp4/i;
  if (res.body && typeof res.body.getReader === "function") {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let acc = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        if (reTs.test(acc) || reMp4.test(acc)) {
          reader.cancel().catch(() => {});
          return { is_valid: true, url: res.url };
        }
        if (acc.length > 65536) {
          acc = acc.slice(-256);
        }
      }
    } catch (e) {
      return { is_valid: false, url: res.url };
    }
    return { is_valid: reTs.test(acc) || reMp4.test(acc), url: res.url };
  }
  const text = await res.text();
  return { is_valid: reTs.test(text) || reMp4.test(text), url: res.url };
}

async function getValidResolutions(params) {
  var { url, source } = params;
  var baseUrl = url || source;
  if (baseUrl) {
    if (/api\.vodvod\.top\/m3u8\//i.test(baseUrl) || /\/tvd-synthetic\.m3u8$/i.test(baseUrl)) {
      return [{
        ...params,
        is_valid: true,
        name: "chunked",
        source: baseUrl,
      }];
    }
    var cacheKey = baseUrl.replace(/\/\w+\/(?=[\w\d-]+\.m3u8)/, '/__RES__/');
    var cached = _tvdResolutionsCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts) < 300000) {
      return cached.list.map((opt) => ({
        ...params,
        is_valid: true,
        name: opt.name,
        source: opt.source,
      }));
    }
    var res_opts = [
      "2160","1440","1200","1080","1050","1024","960","936","900","864","810","720","648","616","540","480","432","392","360","160",
    ].map((r) => {
        let fps = ["24", "30", "48", "50", "60"].reverse();
        return fps.map((f) => `${r}p${f}`);
      }).flat();
    var options = [...["chunked"], ...res_opts, ...["audio_only"]].map((opt) => {
      return baseUrl.replace(/\/\w+\/(?=[\w\d-]+\.m3u8)/, `/${opt}/`);
    });

    // Fast Phase 1: Parallel HEAD check across all 102 resolution slots (~350ms, zero body download)
    const headOk = new Array(options.length).fill(false);
    let headIdx = 0;
    async function headWorker() {
      while (headIdx < options.length) {
        const idx = headIdx++;
        const r = await tryFetch(options[idx], { method: "HEAD" }, 4000);
        if (r && r.ok) headOk[idx] = true;
      }
    }
    await Promise.all(Array.from({ length: 36 }, headWorker));

    // Phase 2: Verify only the 200 OK candidates with streaming GET (or fallback if HEAD blocked)
    let candidates = [];
    for (let i = 0; i < options.length; i++) {
      if (headOk[i]) candidates.push(options[i]);
    }
    if (!candidates.length) candidates = [baseUrl];

    const results = await Promise.all(candidates.map((u) => checkResolutionUrlValid(u)));
    let validCore = results
      .filter((opt) => opt && opt.is_valid)
      .map((opt) => ({
        name: /\w+(?=\/[\w\d-]+\.m3u8)/.exec(opt.url)?.[0],
        source: opt.url,
      }));
    if (validCore.length) {
      if (_tvdResolutionsCache.size > 60) _tvdResolutionsCache.clear();
      _tvdResolutionsCache.set(cacheKey, { ts: Date.now(), list: validCore });
    }
    return validCore.map((opt) => ({
      ...params,
      is_valid: true,
      name: opt.name,
      source: opt.source,
    }));
  } else {
    return null;
  }
}

async function getTwitchStreamInformation(params) {
  var { device_id, client_id, oauth, vod_id, channel_login, login } = params;
  var d = await getGQL({
    ...params,
    ...{
      body: `[{\"operationName\":\"UseLive\",\"variables\":{\"channelLogin\":\"${channel_login ? channel_login : ""}\"},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"639d5f11bfb8bf3053b424d9ef650d04c4ebb7d94711d644afb08fe9a0fad5d9\"}}}]`,
    },
  });
  // console.log(d);
  // console.log(['getStreamInformation',d]);Ω
  let timestamp_seconds = d[0]?.data?.user?.stream?.createdAt
    ? Math.floor(
      new Date(d[0]?.data?.user?.stream?.createdAt).getTime() / 1000,
    )
    : null;
  let outob = {
    is_live: d[0]?.data?.user?.stream?.id ? true : false,
    stream_id: d[0]?.data?.user?.stream?.id,
    timestamp: new Date(d[0]?.data?.user?.stream?.createdAt).getTime(),
    start_timestamp_seconds: timestamp_seconds,
    timestamp_seconds:timestamp_seconds,
  };
  return {
    ...params,
    ...outob,
    ...{
      hash: SHA1(
        `${String(channel_login ? channel_login : login || "").toLowerCase()}_${outob.stream_id}_${outob.start_timestamp_seconds}`,
      ).slice(0, 20),
    },
  };
}

var floatString = (s) => parseFloat(/[\d,\.]+/.exec(s)?.[0]?.replace(/,/g, ""));
/*input float, number of desired decimal places, Math function for rounding, 'round','floor','ceil'. 'floor' is default if null parameter */
var nthFloat = (n, m, t) => {
  const p = 10 ** m;
  return Math[t ? t : "floor"](n * p) / p;
};
var getDecimal = (n, m, t) => nthFloat(n % 1, m || 3, t || "round");
var floatIfFloat = (s) =>
  s &&
  !/^0[1-9]/.test(s) &&
  /^[\d,\.]+$/.test(s) &&
  (!s.match(/\./g) || s.match(/\./g)?.length < 2)
    ? floatString(s)
    : s;

function parseStreamManifest(text) {
  var toKV = (r) => ({
    [r[0].toLowerCase()]: floatIfFloat(r[1]?.replace(/^"|"$/g, "")),
  });
  return Array.from(text.match(/#EXT-X-MEDIA[\s\S\n]+?m3u8/gi) || []).map(
    (t) => {
      let medias = /(?<=#EXT-X-MEDIA:).+/
        .exec(t)?.[0]
        ?.split(/[,](?=(?:[^\"]|\"[^\"]*\")*$)/)
        ?.map((r) => toKV(r.split(/=/)));
      let stream_info = /(?<=#EXT-X-STREAM-INF:).+/
        .exec(t)?.[0]
        ?.split(/[,](?=(?:[^\"]|\"[^\"]*\")*$)/)
        ?.map((r) => toKV(r.split(/=/)));
      let data = {
        ...{ playlist_url: /http.+?m3u8/.exec(t)?.[0] },
        ...(stream_info?.length
          ? stream_info.reduce((a, b) => ({ ...a, ...b }))
          : {}),
        ...(medias?.length ? medias.reduce((a, b) => ({ ...a, ...b })) : {}),
      };
      return {
        ...data,
        ...{
          resolution_width: floatIfFloat(
            /\d+(?=x)/.exec(data?.resolution)?.[0],
          ),
          resolution_height: floatIfFloat(
            /(?<=x)\d+/.exec(data?.resolution)?.[0],
          ),
        },
      };
    },
  );
}

function parseLivestreamManifest(params) {
  var { text, timestamp } = params;
  var playlist_creation_timestamp = floatIfFloat(
    /(?<=#EXT-X-DATERANGE:ID="playlist-creation-)\d+/.exec(text)?.[0],
  );
  var playlist_session_timestamp = floatIfFloat(
    /(?<=#EXT-X-DATERANGE:ID="playlist-session-)\d+/.exec(text)?.[0],
  );
  var media_sequence = floatIfFloat(
    /(?<=#EXT-X-MEDIA-SEQUENCE:)[\d\.]+/.exec(text)?.[0],
  );

  let fragments = Array.from(
    text?.match(
      /#EXT-X-PROGRAM-DATE-TIME:(\d{4}-\d+-\d+\w[\d:\.]+\w)\n#EXTINF:([\d\.]+),live\n(https:.+?\.ts)/gm,
    ) || [],
  ).map((r) => {
    let info =
      /#EXT-X-PROGRAM-DATE-TIME:(\d{4}-\d+-\d+\w[\d:\.]+\w)\n#EXTINF:([\d\.]+),live\n(https:.+?\.ts)/.exec(
        r,
      );
    let dur = floatIfFloat(info?.[2]);
    let frag_time = info?.[1] ? new Date(info?.[1]).getTime() : null;
    /* current fragment timestamp - start of stream timestamp / 1000 to get seconds since start*/
    /*TODO Need to add an expiration timestamp so we know when a livestream url is no longer valid. This can then be used to toss and revert to the VOD segment */
    return {
      dur: dur,
      timestamp: frag_time,
      ts: info?.[3],
      seg_text: info?.[0],
      seconds_mark: Math.floor((frag_time - timestamp) / 1000),
    };
  });
  var next_sn = media_sequence - fragments?.[0]?.dur;
  let remaped_fragments = fragments.map((r, i) => {
    next_sn = next_sn + r.dur;
    return {
      ...r,
      ...{ sn: next_sn },
    };
  });
  return {
    elapsed_secs: floatIfFloat(
      /(?<=#EXT-X-TWITCH-ELAPSED-SECS:)[\d\.]+/.exec(text)?.[0],
    ),
    total_secs: floatIfFloat(
      /(?<=#EXT-X-TWITCH-TOTAL-SECS:)[\d\.]+/.exec(text)?.[0],
    ),
    target_duration: floatIfFloat(
      /(?<=#EXT-X-TWITCH-TARGETDURATION:)[\d\.]+/.exec(text)?.[0],
    ),
    media_sequence: media_sequence,
    live_sequence: floatIfFloat(
      /(?<=#EXT-X-TWITCH-LIVE-SEQUENCE:)[\d\.]+/.exec(text)?.[0],
    ),
    playlist_creation_timestamp: playlist_creation_timestamp
      ? playlist_creation_timestamp * 1000
      : playlist_creation_timestamp,
    playlist_session_timestamp: playlist_session_timestamp
      ? playlist_session_timestamp * 1000
      : playlist_session_timestamp,
    session_id: /(?<=X-TV-TWITCH-SESSIONID=")\d+/.exec(text)?.[0],
    fragments: remaped_fragments,
  };
}
function parseTsfileInformation(text) {
  let fragments = [];
  if (text) {
    const fragRe = /([\d\.]+),\r?\n([^\r\n#]+?\.(mp4|ts)(?:\?[^\r\n]*)?)/gi;
    let m;
    while ((m = fragRe.exec(text)) !== null) {
      let path = m[2].trim();
      let numMatch = /^(\d+)/.exec(path);
      fragments.push({
        i: m[3].toLowerCase() === 'ts' && numMatch ? numMatch[1] : undefined,
        path: path,
        dur: m[1] ? parseFloat(m[1]) : 0,
      });
    }
  }
  let is_mp4 = /\.mp4/i.test(text || '');
  let initMatch = /#EXT-X-MAP:URI="([^"]+)"/i.exec(text || '');
  let init_uri = initMatch ? initMatch[1] : null;
  let totalMatch = /(?<=TOTAL-SECS:)[\d\.]+/.exec(text || '');
  let head_text = is_mp4
    ? (/^[\s\S\n]+?URI="[^"]+"/i.exec(text || '')?.[0] || (text || '').split(/#EXTINF:/i)[0])
    : (/^[\s\S\n]+?TOTAL-SECS:/.exec(text || '')?.[0] || (text || '').split(/#EXTINF:/i)[0]);
  return {
    total_seconds: totalMatch ? parseFloat(totalMatch[0]) : 0,
    fragments: fragments,
    head_text: head_text || '',
    foot_text: /#EXT-X-ENDLIST[\s\S\n]*/.exec(text || '')?.[0] || '',
    is_mp4: is_mp4,
    init_uri: init_uri,
  };
}


async function fetchWithTimeout(params) {
  var { url, options, timeout, type } = params;
  var controller = new AbortController();
  var timeout_id = setTimeout(() => controller.abort(), timeout);
  var res = await tryFetch(url, { ...(options || {}), signal: controller.signal });
  clearTimeout(timeout_id);
  if(res && type){
    return await res[type]();
  }
}

async function tryFetch(url, options, timeoutMs) {
  var controller = null;
  var timer = null;
  try {
    var opts = options ? { ...options } : {};
    if (timeoutMs && !opts.signal && typeof AbortController !== 'undefined') {
      controller = new AbortController();
      opts.signal = controller.signal;
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }
    return await fetch(url, opts);
  } catch (err) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchTexts(arr, options) {
  let res = await Promise.all(arr.map((e) => tryFetch(e, options || {}, 7500)));
  return await Promise.all(
    res.map(async (e) => {
      if (e == null) {
        return { text: null, url: null };
      }
      if (!e.ok) {
        try { e.body?.cancel(); } catch (err) {}
        return { text: "", url: e.url };
      }
      let text = await e.text();
      return {
        text: text,
        url: e.url,
      };
    }),
  );
}

async function fetchText(url, options) {
  try {
    var res = await fetch(url, options || {});
    var text = await res.text();
    return text;
  } catch (err) {
    return null;
  }
}

async function fetchJSON(url, opt) {
  try {
    var res = await fetch(url, opt || {});
    var d = await res.json();
    return d;
  } catch (err) {
    return null;
  }
}

function getResolutions(text) {
  if (!text) return [];
  var resolutionSplit = (s) => (s ? s.split(/x/)?.map((n) => parseFloat(n)) : null);
  var floater = (s) => (/^\d+$|^\d+\.\d+$/.test(s) ? parseFloat(s) : s);
  let matches = text.match(/#EXT-X-MEDIA:.+?\n#EXT-X-[A-Z-]+:.+?\n.+?m3u8/g);
  let resolutions = matches?.length
    ? Array.from(matches).map((m) => {
        let rows = m.split(/\n/);
        let keyed_vals = rows
          .filter((r) => /^.+?:/.test(r))
          .map((row) =>
            row
              ?.replace(/^.+?:/, "")
              ?.split(/[,](?=(?:[^\"]|\"[^\"]*\")*$)/)
              .map((v) => v.split(/=/))
              .map((kv) => ({
                [snakeKeyify(kv[0])]: floater(valCleaner(kv[1])),
              }))
              .reduce((a, b) => {
                return { ...a, ...b };
              }),
          )
          .reduce((a, b) => {
            return { ...a, ...b };
          });
        let split_res = resolutionSplit(keyed_vals?.resolution);

        return {
          ...keyed_vals,
          ...(split_res?.length
            ? {
                resolution_width: split_res?.[0],
                resolution_height: split_res?.[1],
              }
            : {}),
          ...{ path: rows.at(-1) },
        };
      })
    : [];
  return resolutions;
}
async function validateKickEndpoint(url){
    var text = await fetchText(url);
    if(/<Code>AccessDenied<\/Code>/.test(text)){
        var alt_url = url?.replace(/3c81249a5ce0\//,'');
        var alt_text = await fetchText(alt_url);
        if(/playlist.m3u8/.test(alt_text)){
            return alt_url;
        }
    }else{
        return url;
    }
}
async function getKickVideoStreamData(params) {
  let effectiveSource = params?.source;
  let vod_m3u8 = await fetchText(effectiveSource);
  if ((!vod_m3u8 || /<Code>AccessDenied<\/Code>/.test(vod_m3u8)) && effectiveSource && /3c81249a5ce0\//.test(effectiveSource)) {
    let altSource = effectiveSource.replace(/3c81249a5ce0\//, '');
    let altM3u8 = await fetchText(altSource);
    if (altM3u8 && /m3u8/i.test(altM3u8)) {
      effectiveSource = altSource;
      vod_m3u8 = altM3u8;
    }
  }
  let resolutions = getResolutions(vod_m3u8);
  let mapped_resolutions = resolutions.map((r) => ({
    ...params,
    ...r,
    ...{
      src: effectiveSource?.replace(/[a-z-]+\.m3u8/i, r.path),
      source: effectiveSource?.replace(/[a-z-]+\.m3u8/i, r.path),
    },
  }));
  // ?.map(r=> ({[r.name]:r.src}));
  // console.log(resolutions);
  return mapped_resolutions;
  // ?.length ? mapped_resolutions.reduce((a,b)=>({...a,...b})) : null;
}


// let kick_endpoint = await validateKickEndpoint(kick_m3u8);
function parseEndpoint(r){
  let kick_thumbnail_ids = /(?<=images.kick.com\/video_thumbnails\/)\w+?\/\w+(?=\/\d)/.exec(r?.thumbnail?.src)?.[0]?.split(/\//);
  let year_month_day_hour_min = r?.start_time?.replace(/-/g, '/')?.replace(/\s+/g, '/')?.replace(/:\d+$/, '')?.replace(/:/g, '/')?.replace(/(?<=\/)0/g,'');
  let kick_m3u8 = year_month_day_hour_min && kick_thumbnail_ids ? `https://stream.kick.com/3c81249a5ce0/ivs/v1/196233775518/${kick_thumbnail_ids?.[0]}/${year_month_day_hour_min}/${kick_thumbnail_ids?.[1]}/media/hls/master.m3u8` : '';
  return kick_m3u8;
}
async function getKickVODs(params) {
  var { channel_slug, slug, channel_login } = params;
  var d = await fetchJSON(
    `https://kick.com/api/v2/channels/${channel_login || channel_slug || slug}/videos`,
    {},
  );
  return d?.map(r => {
    let kick_thumbnail_ids = /(?<=images.kick.com\/video_thumbnails\/)\w+?\/\w+(?=\/\d)/.exec(r?.thumbnail?.src)?.[0]?.split(/\//);
    let year_month_day_hour_min = r?.start_time?.replace(/-/g, '/')?.replace(/\s+/g, '/')?.replace(/:\d+$/, '')?.replace(/:/g, '/')?.replace(/(?<=\/)0/g,'');
    let kick_m3u8 = year_month_day_hour_min && kick_thumbnail_ids ? `https://stream.kick.com/3c81249a5ce0/ivs/v1/196233775518/${kick_thumbnail_ids?.[0]}/${year_month_day_hour_min}/${kick_thumbnail_ids?.[1]}/media/hls/master.m3u8` : '';

    return {
      ...r,
      ...(kick_m3u8 ? { source: r?.source || kick_m3u8 } : {})
    }
  });
}

async function getKickChannelV1(params) {
  var { slug, channel_slug, channel_login } = params;
  var d = await fetchJSON(
    `https://kick.com/api/v1/channels/${channel_login || slug || channel_slug}`,
    {},
  );
  return d;
}
async function getTwitchLivestreamManifest(params) {
  var text = await fetchText(params?.src || params?.source);
  // console.log("getTwitchLivestreamManifest", text);
  var data = parseLivestreamManifest({
    text: text,
    timestamp: params?.timestamp,
  });
  // console.log({ data, text });
  return { data, text };
}
async function getTwitchOrKickManifest(params) {
  var targetUrl = params?.src || params?.source;
  if (targetUrl && _tvdSyntheticPlaylists.has(targetUrl)) {
    var synText = _tvdSyntheticPlaylists.get(targetUrl);
    return { data: parseTsfileInformation(synText), text: synText };
  }
  var text = await fetchText(targetUrl);
  var data = parseTsfileInformation(text);
  return { data, text };
}
// getLivestreamM3u8({
//     client_id:"kimne78kx3ncx6brgo4mv6wki5h1ko",
//     device_id:"VLyc7v7TsQPTa6qvq1Ryh38SA1J7CmQz",
//     channel_login:'shroud',
// })
//

async function genericGQL(params) {
  var d = await getGQL({
    ...params,
    ...{
      body: `{\"operationName\":\"${atob(
        params?.operation_name
          ?.split("")
          ?.map((t) => (/[A-Z]/.test(t) ? t.toLowerCase() : t.toUpperCase()))
          .reduce((a, b) => a + b),
      )}\",\"variables\":{},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"${params?.op_hash}\"}}}`,
    },
  });
  return snakeCaseObject(parsival(d));
}

function parsival(d) {
  let kvs =
    d?.data && Object.values(d?.data)?.[0]
      ? Object.entries(Object.values(d?.data)?.[0])
      : {};
  let vs = kvs?.length
    ? kvs
        .filter((kv) => !/^_/.test(kv[0]) && typeof kv[1] == "string")
        .map((kv) => ({ [kv[0]]: kv[1] }))
    : null;
  let ss = kvs?.length
    ? kvs.filter(
        (kv) =>
          kv[1] !== null &&
          typeof kv[1] == "object" &&
          Object.values(kv[1])?.some((v) => typeof v == "object"),
      )?.[0]?.[1]
    : null;
  let twof = ss
    ? (
        Object.entries(
          Object.entries(ss)?.filter(
            (kv) => kv[1] !== null && typeof kv[1] == "object",
          )?.[0]?.[1] || {},
        )?.filter((kv) => !/^_/.test(kv[0])) || ["", ""]
      ).map((kv) => ({ [kv[0]]: kv[1] }))
    : null;
  return {
    ...(vs?.length ? vs.reduce((a, b) => ({ ...a, ...b })) : {}),
    ...(twof?.length ? twof.reduce((a, b) => ({ ...a, ...b })) : {}),
  };
}

async function getCurrentTwitchLivestreamTsData(params) {
  var { source, src } = params;
  var m3u8 = await fetchText();
}

function parseTwitchPlaylistOptions(params) {
  var { text, playlist_url } = params;
  let options = text.match(/,NAME="(.+?)".+\n.+\n.+/g);
  return options
    ? Array.from(options).map((r) => {
        let name = /,NAME="(.+?)"/.exec(r)?.[1];
        return {
          src: /https:\/\/video-weaver.+?m3u8/.exec(r)?.[0],
          source: /https:\/\/video-weaver.+?m3u8/.exec(r)?.[0],
          name: /source/.test(name)
            ? "chunked"
            : name?.replace(/_.+/, "")?.replace(/\s.+/, ""),
          resolution: name?.replace(/\s.+/, ""),
          playlist_url: playlist_url,
        };
      })
    : [];
  //.reduce((a,b)=> {return {...a,...b}}) : {};
}
async function getTwitchVidResOptions(url) {
  var res = await fetch(url);
  var text = await res.text();
  // console.log("getVidResOptions", text);
  return parseTwitchPlaylistOptions({ text: text, playlist_url: url });
}
async function getTwitchLivestreamUrl(params) {
  // console.log(params);
  var {
    device_id,
    client_id,
    authorization,
    channel_login,
    user_id,
    channel_login,
  } = params;
  var d = await getGQL({
    ...params,
    ...{
      body: `{\"query\":\"query(\\n\\t\\t\\t\\t\\t\\t$login: String!\\n\\t\\t\\t\\t\\t\\t$disableHTTPS: Boolean!\\n\\t\\t\\t\\t\\t) {\\n\\t\\t\\t\\t\\t\\tstreamPlaybackAccessToken(\\n\\t\\t\\t\\t\\t\\t\\tchannelName: $login\\n\\t\\t\\t\\t\\t\\t\\tparams: {\\n\\t\\t\\t\\t\\t\\t\\t\\tdisableHTTPS: $disableHTTPS\\n\\t\\t\\t\\t\\t\\t\\t\\thasAdblock: true\\n\\t\\t\\t\\t\\t\\t\\t\\tplatform: \\\"web\\\"\\n\\t\\t\\t\\t\\t\\t\\t\\tplayerBackend: \\\"mediaplayer\\\"\\n\\t\\t\\t\\t\\t\\t\\t\\tplayerType: \\\"site\\\"\\n\\t\\t\\t\\t\\t\\t\\t}\\n\\t\\t\\t\\t\\t\\t) {\\n\\t\\t\\t\\t\\t\\t\\tvalue\\n\\t\\t\\t\\t\\t\\t\\tsignature\\n\\t\\t\\t\\t\\t\\t}\\n\\t\\t\\t\\t\\t}\",\"variables\":{\"login\":\"${channel_login}\",\"disableHTTPS\":false}}`,
    },
  });

  // console.log("getTwitchLivestreamUrl", d);
  var data = user_id
    ? d?.data?.streamPlaybackAccessToken?.value?.replace(
        /user_id":null/,
        'user_id":' + user_id + "",
      )
    : d?.data?.streamPlaybackAccessToken?.value;
  var sig = d?.data?.streamPlaybackAccessToken?.signature;
  if (!data || !sig) return [];
  var url = `https://usher.ttvnw.net/api/channel/hls/${channel_login}.m3u8?allow_source=true&allow_audio_only=true&supported_codecs=avc1&token=${encodeURIComponent(data)}&sig=${sig}`;
  var resolutions = await getTwitchVidResOptions(url);
  return resolutions;
}
async function getLivestreamPlaybackToken(params) {
  var d = await getGQL({
    ...params,
    ...{
      body: `{\"operationName\":\"PlaybackAccessToken_Template\",\"query\":\"query PlaybackAccessToken_Template($login: String!, $isLive: Boolean!, $vodID: ID!, $isVod: Boolean!, $playerType: String!, $platform: String!) {  streamPlaybackAccessToken(channelName: $login, params: {platform: $platform, playerBackend: \\\"mediaplayer\\\", playerType: $playerType}) @include(if: $isLive) {    value    signature   authorization { isForbidden forbiddenReasonCode }   __typename  }  videoPlaybackAccessToken(id: $vodID, params: {platform: $platform, playerBackend: \\\"mediaplayer\\\", playerType: $playerType}) @include(if: $isVod) {    value    signature   __typename  }}\",\"variables\":{\"isLive\":true,\"login\":\"${params?.channel_login}\",\"isVod\":false,\"vodID\":\"\",\"playerType\":\"site\",\"platform\":\"web\"}}`,
    },
  });
  var signature = d?.data?.streamPlaybackAccessToken?.signature;
  var token = encodeURIComponent(d?.data?.streamPlaybackAccessToken?.value);
  return { signature, token };
}













/*
          CLIPS
*/
async function getClipsByCursor(params){
    var {authorization,client_id,device_id,channel_login,criteria,cursor} = params;
    var d = await getGQL({
      ...params,
      ...{
        body: `{\"operationName\":\"ClipsCards__User\",\"variables\":{\"login\":\"${channel_login}\",\"limit\":100,\"criteria\":{\"filter\":\"${criteria}\"}${(cursor ? ',\"cursor\":\"'+cursor+'\"' : '')}},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"b73ad2bfaecfd30a9e6c28fada15bd97032c83ec77a0440766a56fe0bd632777\"}}}`,
      },
    });
    var clips = d?.data?.user?.clips?.edges?.map(p=> {
        return {
            url:p?.node?.url,
            title:p?.node?.title,
            category:p?.node?.game?.name,
            curator_username:p?.node?.curator?.login,
            curator_id:p?.node?.curator?.id,
            broadcaster_id:p?.node?.broadcaster?.id,
            broadcaster_username:p?.node?.broadcaster?.login,
            viewcount:p?.node?.viewCount,
            clip_id:p?.node?.id,
            slug:p?.node?.slug,
            duration_seconds:p?.node?.durationSeconds,
            creation_timestamp:p?.node?.createdAt ? new Date(p?.node?.createdAt).getTime() : p?.node?.createdAt,
            creation_date:p?.node?.createdAt,
            cursor:p?.cursor,
            has_next_page:d?.[0]?.data?.user?.clips?.pageInfo?.hasNextPage,
        }
    }).sort((a,b)=> a.creation_timestamp > b.creation_timestamp ? -1 : 0);
    // has_next_page:p?.
    // console.log(clips);
    return clips;
}

async function getClipSig(params){
    // var {authorization,client_id,device_id,slug} = params;
    var d = await getGQL({
      ...params,
      ...{
        body: `{\"operationName\":\"VideoAccessToken_Clip\",\"variables\":{\"slug\":\"${params?.slug}\"},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"36b89d2507fce29e5ca551df756d27c1cfe079e2609642b4390aa4c35796eb11\"}}}`,
      },
    });
    var sourceUrl = d?.data?.clip?.videoQualities?.[0]?.sourceURL;
    var sig = d?.data?.clip?.playbackAccessToken?.signature;
    var token = d?.data?.clip?.playbackAccessToken?.value;
    if (!sourceUrl || !sig || !token) return null;
    var url = `${sourceUrl}?sig=${sig}&token=${encodeURIComponent(token)}`;
    return url;
}



/*
          HIGHLIGHTS
*/


async function getHighlights(params){
    var {channel_login,cursor}=params;
    var next_cursor = cursor ? `,\"cursor\":\"${cursor}\"` : `,\"cursor\":null`;
    var d = await getGQL({
      ...params,
      ...{
        body: `{\"operationName\":\"FilterableVideoTower_Videos\",\"variables\":{\"includePreviewBlur\":false,\"limit\":100,\"channelOwnerLogin\":\"${channel_login}\",\"broadcastType\":\"HIGHLIGHT\",\"videoSort\":\"TIME\"${next_cursor}},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"acea7539a293dfd30f0b0b81a263134bb5d9a7175592e14ac3f7c77b192de416\"}}}`,
      },
    });
    return d;
}
function parseHighlights(d){
    var highlights = d?.data?.user?.videos?.edges?.map(r=> {
        var partial_url = /.+cloudfront.net\/\w+\/(?=storyboards)/.exec(r?.node?.animatedPreviewURL)?.[0];
        var highlight_id = r?.node?.id
        return {
            cursor:`${r?.node?.id}|${r?.node?.viewCount}|${r?.node?.publishedAt}|${r?.node?.lengthSeconds}`,
            source:`${partial_url}chunked/highlight-${highlight_id}.m3u8`,
            highlight_id:highlight_id,
            published_at:r?.node?.publishedAt,
            title:r?.node?.title,
            animated_preview_url:r?.node?.animatedPreviewURL,
            thumbnail:r?.node?.previewThumbnailURL,
            channel_login:r?.node?.owner?.login,
        }
    });
    var has_next = d?.data?.user?.videos?.pageInfo?.hasNextPage;
    return {highlights,has_next};
}
async function getAllHighlights(params){
    var integrity_token = await getIntegrityToken(params);
    var d = await getHighlights({...params,...integrity_token});
    var parsed = parseHighlights(d);
    // var cursor = parsed?.highlights?.at(-1)?.cursor;
    var highlights = parsed?.highlights?.length ? parsed?.highlights : [];
    var seenSources = new Set(highlights.map(h => h.source));
    if(parsed?.highlights?.length && parsed?.has_next){
        for(let i=0; i<10; i++){
          // console.log(highlights?.at(-1)?.cursor);
          await delay(rando(611)+511);
            let res = await getHighlights({...params,...{ token: 'twilight.14dc9770d7ce6547cd13f6793c57c2ab' },...{cursor:highlights?.at(-1)?.cursor}});
            let data = parseHighlights(res);
            let next_cursor = data?.highlights?.at(-1)?.cursor;
          if (!data?.highlights) { break; }
            if(data?.highlights?.length){
                let hasNew = false;
                for (let j = 0; j < data.highlights.length; j++) {
                  let item = data.highlights[j];
                  if (!seenSources.has(item.source)) {
                    seenSources.add(item.source);
                    hasNew = true;
                  }
                  highlights.push(item);
                }
                if(!hasNew){
                  break;
                }
            }
        }
    }
    // console.log(unqKey(highlights,'source'));
    return unqKey(highlights,'source');
}




async function vodChatExtraction(params){
  var {cursor,offset_seconds,vod_id,highlight_id,id} = params;
  var d= await getGQL({
    ...params,
    ...{
      body: `[{\"operationName\":\"VideoCommentsByOffsetOrCursor\",\"variables\":{\"videoID\":\"${(vod_id || highlight_id || id)}\",${offset_seconds ? '\"contentOffsetSeconds\":' + (offset_seconds - 1) : '\"contentOffsetSeconds\":0'}},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"b70a3591ff0f4e0313d126c6a1502d79a1c02baebb288227c582044aa76adf6a\"}}},{\"operationName\":\"VideoCommentsByOffsetOrCursor\",\"variables\":{\"videoID\":\"${(vod_id || highlight_id || id)}\",${offset_seconds && cursor ? '\"cursor\":\"' + cursor + '\"' : '\"contentOffsetSeconds\":0'}},\"extensions\":{\"persistedQuery\":{\"version\":1,\"sha256Hash\":\"b70a3591ff0f4e0313d126c6a1502d79a1c02baebb288227c582044aa76adf6a\"}}}]`
    }
  });
  // console.log('chats',d)
  return d;
}




async function getRecentStreamsFromStreamCharts(params){/* get 20 recent streams from streamcharts */
    var {channel_login} = params;
    var res = await fetch(`https://streamscharts.com/channels/${channel_login}/streams`);
    var text = await res.text();
    var text_blocks = text.match(/<tr[\s\S\n]+?<\/tr>/gi);
    var rows = text_blocks?.[0] ? Array.from(text_blocks)?.map(html=> {
        let atag = /<a href="https:\/\/streamscharts.com\/channels\/\w+\/streams[\s\S\n]+?<\/a>/i.exec(html)?.[0];
        let thumbnail = /<img src="(.+?)"/.exec(html)?.[1];
        let date_str = /LIVE<\/span>([\s\S\n]+?\d)<\/span>/i.exec(atag)?.[1] ? /LIVE<\/span>([\s\S\n]+?\d)<\/span>/i.exec(atag)?.[1]?.trim() : /<span class="text-sm font-bold">([\s\S\n]+?)<\/span>/.exec(atag)?.[1]?.trim();
        let target_date = /\d{4},\s+\d{2}:\d{2}/.test(date_str) ? new Date(date_str) : getAmbuiousDate(date_str);
        let stream_start_timestamp = target_date.getTime() + (-(target_date.getTimezoneOffset()*60000));
        let spans = atag?.match(/<span[\s+\S+\n]+?<\/span>/gi) ? Array.from(atag.match(/<span[\s+\S+\n]+?<\/span>/gi)).map(span=> span?.replace(/<span[\s+\S+\n]+?>/,'').replace(/<\/span>/,'').trim()) : [];
        let duration = /([\d\sh]+\d+[mh])[\s\S\n]{0,325}?<div class="t_p">/i.exec(html)?.[1]?.trim();
        return cleanObject({
            stream_id:/https:\/\/streamscharts.com\/channels\/\w+\/streams\/(\d+)/.exec(atag)?.[1],
            title:spans?.at(-1),
            timestamp:stream_start_timestamp,
            timestamp_seconds:Math.floor(stream_start_timestamp/1000),
            channel_login:channel_login,
            stream_start_date: new Date(stream_start_timestamp),
            date_str:date_str,
            thumbnail_url:thumbnail,
            duration:duration,
        })
    })?.filter(r=> r.stream_id) : [];
    return rows;
}






async function getTwitchTrackerStreams(params){
    var {channel_login}=params;
    var res = await fetch("https://twitchtracker.com/"+channel_login);
    var milsec_offset = ()=> (-(new Date().getTimezoneOffset())) * 60000;
    var text = await res.text();
    var chunks = Array.from(text.match(/<a class="entity entity-line"[\n\s\S]+?<\/a>/g) || []).map(t=> {
        let timestamp = /(?<=data-dt=").+?(?=")/.exec(t)?.[0] ? new Date(/(?<=data-dt=").+?(?=")/.exec(t)?.[0]).getTime()+(milsec_offset()) : null;
        let duration = /(?<=class="to-time-lg">)\d+/.exec(t)?.[0] ? parseInt(/(?<=class="to-time-lg">)\d+/.exec(t)?.[0]) * 60 : 0;
        return {
            channel_login:channel_login,
            stream_id:/(?<=\/streams\/)\d+/.exec(t)?.[0],
            timestamp:timestamp,
            timestamp_seconds: Math.floor(timestamp/1000),
            duration:duration,
        }
    });
  // console.log(chunks);
  return chunks;
}
// getTwitchTrackerStreams({channel_login:''})
async function twitchtrackerDateFallback(params){
    var {channel_login,stream_id} = params;
    var milsec_offset = ()=> (-(new Date().getTimezoneOffset())) * 60000;
    var res = await fetch(`https://twitchtracker.com/${channel_login}/streams/${stream_id}`);
    var text = await res.text();
    var match_str = /stream-timestamp-dt.+?<\//i.exec(text)?.[0];
    var date_str = /(?<=>).+?(?=<)/.exec(match_str)?.[0]?.trim();
    // console.log(['date_str',date_str])
    var timestamp = new Date(date_str).getTime() + milsec_offset();
    // console.log([new Date(timestamp),timestamp]);
    // console.log({titles:[],timestamp:timestamp})
  return { titles: [], timestamp: timestamp };
}

function parseIRC(d){
    return d?.messages?.map(r=>{
        return r.split(/;\b/)
    })
}

async function getRobottyChats(params){
    var {after,before,channel_login,limit}=params || {};
    if (!channel_login) return null;
    try {
      var afterP = after ? `after=${after}` : '';
      var beforeP = before ? `before=${before}` : '';
      var limitP = limit ? `limit=${limit}` : '';
      let args = [afterP, beforeP, limitP].filter(Boolean);
      let q = args.length ? `&${args.join('&')}` : '';
      let res = await tryFetch(`https://recent-messages.robotty.de/api/v2/recent-messages/${encodeURIComponent(String(channel_login).toLowerCase())}?hide_moderation_messages=true${q}`, {}, 4500);
      if (!res || !res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
}
