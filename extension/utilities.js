function _tvdSanitizeMessage(val, seen) {
  if (val === null || val === undefined) return val;
  const t = typeof val;
  if (t === "string" || t === "number" || t === "boolean") return val;
  if (t === "function" || t === "symbol" || t === "bigint") return undefined;
  if (typeof Node !== "undefined" && val instanceof Node) return {};
  if (typeof Window !== "undefined" && val instanceof Window) return {};
  if (val instanceof Date) return val.toISOString();
  if (val instanceof RegExp) return {};
  if (val instanceof ArrayBuffer || ArrayBuffer.isView(val)) return val;
  if (!seen) seen = new WeakSet();
  if (seen.has(val)) return undefined;
  seen.add(val);
  if (typeof val.toJSON === "function") {
    try {
      return _tvdSanitizeMessage(val.toJSON(), seen);
    } catch (e) {
      return {};
    }
  }
  if (Array.isArray(val)) {
    const arr = new Array(val.length);
    for (let i = 0; i < val.length; i++) {
      const v = _tvdSanitizeMessage(val[i], seen);
      arr[i] = v === undefined ? null : v;
    }
    return arr;
  }
  const out = {};
  const keys = Object.keys(val);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    try {
      const v = _tvdSanitizeMessage(val[k], seen);
      if (v !== undefined) out[k] = v;
    } catch (e) {}
  }
  return out;
}

async function requestFromBackground(obj) {
  const safeObj = _tvdSanitizeMessage(obj);
  return new Promise((res, rej) =>
    chrome.runtime.sendMessage(safeObj, (response) => {
      if (chrome.runtime.lastError) {
        res(null);
        return;
      }
      res(response);
    }),
  );
}

/*
https://voddownloader.com
**Now allows for viewing/downloading stories, highlights and clips.
Version 3.19 update: (4 Feb 2025)
1)

*/
const ext_version_number = "1.0";
const ext_last_updated = `Firefox Port`;
const ext_github_url = "https://github.com/Smiehotun/twitch-vod-downloader-firefox";
const ext_updates = [
  {
    date: `Firefox Port & Enhancements`,
    version: '1.0',
    items: [
      `<b>Firefox / Gecko MV2 Port:</b> Full support for Firefox, Floorp, LibreWolf, and Zen Browser with native binary transfers and Cognito OAuth popup handling.`,
      `<b>In-Page Local Downloader:</b> Download full VODs or trimmed segments right on the page without redirects (6-way parallel fetching, fMP4 init-0.mp4 fix, quick presets: Start/End = Now, ±2m, Full VOD) while keeping voddownloader.com as a secondary option.`,
      `<b>Next-Gen Hidden VOD Recovery:</b> Multi-wave spiral HEAD scanner with api.vodvod.top archive support, 2026 CloudFront + Twitch VOD origins, self-learning CDN affinity, renamed-channel (alt_logins) & bidirectional timezone (±tz) strike, live HUD scan pill with cancel, and Wave 5 synthetic playlist reconstruction from raw CDN chunks (0.ts / init-0.mp4).`,
      `<b>Background Hidden VOD Radar & Previews:</b> Automatically probes hidden streams in Recent Streams (Ready / Scan… / Deep) and populates native cf_vods CDN thumbnails on Ready streams plus clip thumbnails on deleted VODs.`,
      `<b>Smart URL & Clip Recovery:</b> Paste Twitch Clip URLs, twitch.tv/videos/&lt;id&gt; links, SullyGnome or TwitchTracker URLs — plus Watch Full VOD From Clip on clip pages, including deleted-VOD clips cross-referenced by broadcast ID.`,
      `<b>Audio, Chat & Passive Loggers:</b> Smart fMP4 auto-unmute, archived chat replay via recent-messages.robotty.de for hidden VODs, and local passive live-stream loggers for Twitch and Kick.`,
      `<b>Speed & UI Polish:</b> 2-phase HEAD-first quality detection (~3–4× faster player startup), refined cinema player & preview scrubber, responsive navbar button tracking, and clean window alignment.`,
      `<i>Ported and enhanced from the original Twitch VOD Downloader.</i>`,
    ]
  },
];

const subArr = (r, n) => r.reduceRight((a, b, c, d) => [...a, d.splice(0, n)], []);
const btoaJSON = (s) => btoa(encodeURIComponent(JSON.stringify(s)));
const atobJSON = (s) => JSON.parse(decodeURIComponent(atob(s)));

var nthFloat = (n, m, t) => {
  const p = 10 ** m;
  return Math[t ? t : "floor"](n * p) / p;
};
var getDecimal = (n, m, t) => nthFloat(n % 1, m || 3, t || "round");

function chopSequence(logs, key) {
  let next_logs = [[logs[0]]];
  for (let i = 1; i < logs.length; i++) {
    if (logs[i][key] == logs[i - 1][key] + 1) next_logs.at(-1).push(logs[i]);
    else next_logs.push([logs[i]]);
  }
  return next_logs;
}
const delay = (ms) => new Promise((res) => setTimeout(res, ms));
const rando = (n) => Math.round(Math.random() * n);
var unqHsh = (a, o) => a.filter((i) => (o.hasOwnProperty(i) ? false : (o[i] = true)));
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

function parseURIasJSON(uri) {
  var obj = {};
  var url = uri ? uri : window.location.href;
  if (url.match(/(?<=\?|\&)\S+?(?=\&|$)/g))
    url
      .match(/(?<=\?|\&)\S+?(?=\&|$)/g)
      .map((r) => (r ? r.split(/\=/) : [[]]))
      .forEach((r) => (obj[r[0]] = r[1]));
  return obj;
}

var cleanObject = (ob) =>
  ob
    ? Object.entries(ob).reduce((r, [k, v]) => {
        if (
          v != null &&
          v != undefined &&
          v !== "" &&
          (["string", "number", "boolean", "function", "symbol"].some(
            (opt) => typeof v == opt,
          ) ||
            (typeof v == "object" &&
              ((Array.isArray(v) && v.length) || Array.isArray(v) != true)))
        ) {
          r[k] = v;
          return r;
        } else {
          return r;
        }
      }, {})
    : null;
function domplate(output) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(output).catch(() => {
      var el = document.createElement("textarea");
      document.body.appendChild(el);
      el.value = output;
      el.select();
      document.execCommand("copy");
      el.remove();
    });
    return;
  }
  var el = document.createElement("textarea");
  document.body.appendChild(el);
  el.value = output;
  el.select();
  document.execCommand("copy");
  el.remove();
}

async function parseURI(d) {
  var reader = new FileReader();
  reader.readAsDataURL(d);
  return new Promise(
    (res, rej) => (reader.onload = (e) => res(e.target.result)),
  );
}
function dateString(d) {
  var months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec",];
  var date = new Date(d);
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function dateTimeString(d) {
  var week = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec",];
  var date = new Date(d);
  let hours = date.getHours();
  let mins = date.getMinutes();
  let hour =
    hours > 12
      ? hours - 12 > 9
        ? `${hours - 12}`
        : `0${hours - 12}`
      : hours == 0
        ? "12"
        : `${hours}`;
  let min = mins > 9 ? `${mins}` : `0${mins}`;
  let am_pm = hours >= 12 ? "PM" : "AM";
  return `${week[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()} ${hour}:${min} ${am_pm}`;
}

var isValidDate = (s) => !new Date(s).valueOf() === false;
function normalizeDateTimeInput(str) {
  if (!str) return false;
  var trimmed = String(str).trim();
  if (/^\d{10}$/.test(trimmed)) {
    let dUnix = new Date(parseInt(trimmed, 10) * 1000);
    return !isNaN(dUnix.getTime()) ? dUnix : false;
  }
  if (/^\d{13}$/.test(trimmed)) {
    let dUnixMs = new Date(parseInt(trimmed, 10));
    return !isNaN(dUnixMs.getTime()) ? dUnixMs : false;
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    let dIso = new Date(trimmed);
    return !isNaN(dIso.getTime()) ? dIso : false;
  }
  var str = trimmed.replace(/\Bpm$|\Bam$/gi, (s) => ` ${s}`);
  if (isValidDate(str)) {
    var pm = /pm$/i.exec(str)?.[0];
    var time_map = Array.from(
      str.match(/\d{1,2}(?=:)|(?<=:)\d{2}/g) || [],
    )?.map((t) => parseInt(t?.replace(/^0/, "")));
    // console.log("time_map", time_map);
    var date_string = dateString(str);
    if (time_map.length > 1) {
      var fixed_time_map =
        time_map.length == 2
          ? [
              pm && time_map[0] < 12 && time_map[0] != 0
                ? time_map[0] + 12
                : time_map[0],
              time_map[1],
              0,
            ]
          : time_map.length == 3
            ? time_map.slice(0, 3)
            : [""];
      var time_string = fixed_time_map
        ?.map((t) => (t < 10 ? `0${t}` : `${t}`))
        .reduce((a, b) => a + ":" + b);
      var date_time_string = `${date_string} ${time_string}`;
      // console.log("date_time_string", date_time_string);
      return isValidDate(date_time_string) ? new Date(date_time_string) : false;
    } else {
      // console.log('date_string',date_string);
      return new Date(date_string);
    }
  } else {
    // console.log('Invalid Date')
    return false;
  }
}
function validateRecentYearInDateString(str){
    let has_year =  /\b20\d\d\b/.test(str);
    let input_year = new Date(str).getFullYear();
    let current_year = new Date().getFullYear();
    let input_month = new Date(str).getMonth();
    let current_month = new Date().getMonth();
    // let months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    // let now = new Date().getTime();
    if(has_year){
        return str;
    }else{
        let current = str.replace(/(?=\d{1,2}:\d{1,2})/,`${current_year} `);
        let last = str.replace(/(?=\d{1,2}:\d{1,2})/,`${current_year-1} `);
        // let d1 = new Date(current).getTime();
        // let d2 = new Date(last).getTime();
        return current_month >= input_month ? current : last;
    }
}


function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseTimeOffset(s) {
  let total = Math.max(0, Math.floor(Number(s) || 0));
  let h = Math.floor(total / 3600);
  let m = Math.floor((total % 3600) / 60);
  let sec = total % 60;
  const pad = (n) => (n < 10 ? "0" + n : String(n));
  return `${pad(h)}h${pad(m)}m${pad(sec)}s`;
}
function fixUTClocalityTimestamp(params) {
  //passes time back through to ensure we are getting the correct offset for the time of year (daylight savings time). This will fail if the time happens to be within the scope of a time change.
  var { timestamp, timestamp_seconds, startDateTime, published_at } = params;
  var time =
    timestamp ||
    (timestamp_seconds ? timestamp_seconds * 1000 : null) ||
    (startDateTime
      ? new Date(startDateTime).getTime()
      : published_at
        ? new Date(published_at).getTime()
        : null);
  if (time && !isNaN(time)) {
    return time + -(new Date(time).getTimezoneOffset() * 60000);
  } else {
    return null;
  }
}

function getTimeValueFromInputString(s) {
  if (!s) return 0;
  const intFromStringTime = (v, k) => {
    const m = new RegExp(`(\\d+)${k}`, "i").exec(v);
    return m ? parseInt(m[1], 10) : 0;
  };
  if (/:/.test(s)) {
    const parts = s
      .split(/:/)
      .map((i) => i.trim())
      .filter((i) => /\d+/.test(i))
      .map((i) => parseInt(i, 10));
    const sh = (parts.length >= 3 ? parts.at(-3) : 0) * 3600;
    const sm = (parts.length >= 2 ? parts.at(-2) : 0) * 60;
    const ss = parts.length >= 1 ? parts.at(-1) : 0;
    return sh + sm + ss;
  }
  return intFromStringTime(s, "h") * 3600 + intFromStringTime(s, "m") * 60 + intFromStringTime(s, "s");
}

const unqDiveKey = (a, o, keys) =>
  a.filter((i) =>
    o.hasOwnProperty(dive(i, keys)) ? false : (o[dive(i, keys)] = true),
  );
const dive = (ob, keys) => keys.map((itm) => (ob = ob?.[itm])).at(-1);
function getParamsFromM3u8Link(url) {
  //ISSUE timestamp will b inaccurate here for collections and highlights as they do not use timestamps as the key
  var m = /cloudfront.net\/(\w+)_(\w+)_(\d+)_(\d+)/.exec(url);
  var tsSec = m?.[4] ? parseInt(m[4]) : null;
  var tsMs = tsSec !== null ? tsSec * 1000 : null;
  return {
    hash: m?.[1],
    channel_login: m?.[2],
    stream_id: m?.[3],
    timestamp: tsMs,
    timestamp_start: tsMs,
    stream_start_seconds: tsSec !== null ? tsSec : m?.[4],
    server_id: /\w+(?=\.cloudfront)/.exec(url)?.[0],
    url: url,
  };
}
var _tvdCachedClientId = null;
function getTokensFromCookies() {
  var c = document.cookie;
  var authMatch = /(?<=%22authToken%22:%22).+?(?=%22)/.exec(c)?.[0];
  var authHeader = authMatch ? "OAuth " + authMatch : "";
  var clientSessionId;
  var imgs = document.getElementsByTagName("img");
  for (var i = 0; i < imgs.length; i++) {
    var sm = /(?<=sessionid=)\S+?(?=\&)/.exec(imgs[i].src);
    if (sm) {
      clientSessionId = sm[0];
      break;
    }
  }
  if (!_tvdCachedClientId) {
    var scripts = document.getElementsByTagName("script");
    var clientIdRe = /(?<="Client-ID":"|clientId=").+?(?=")/;
    for (var j = 0; j < scripts.length; j++) {
      var text = scripts[j].textContent;
      if (!text) continue;
      var cm = clientIdRe.exec(text);
      if (cm) {
        _tvdCachedClientId = cm[0];
        break;
      }
    }
  }
  return cleanObject({
    client_session_id: clientSessionId,
    video_id: /twitch\.tv\/videos\/(\d+)/.exec(window.location.href)?.[1],
    // channel_login: !/twitch\.tv\/videos\/(\d+)|twitch\.tv\/\w+\/videos/.test(window.location.href) ? /(?<=tv\/)\w+/.exec(window.location.href)?.[0] : null,
    api_token: /(?<=api_token\=).+?(?=;)/.exec(c)?.[0],
    device_id: /(?<=unique_id\=).+?(?=;)/.exec(c)?.[0],
    authorization: authHeader,
    oauth: authHeader,
    client_id: _tvdCachedClientId || "kimne78kx3ncx6brgo4mv6wki5h1ko",
    user_id: /%22id%22:%22(\d+)%/.exec(c)?.[1],
    user_login: /%22login%22:%22(\w+)%/.exec(c)?.[1],
  });
}
function getChannelLogin() {
  var channelHref = () => {
    let mod_view = /(?<=twitch.tv\/moderator\/)\w+/.exec(window.location.href)?.[0];
    let kick_channel = document.getElementById("channel-username")?.textContent?.toLocaleLowerCase() || /(?<=kick\.com\/)\w+/.exec(window.location.href)?.[0];
    let twitch_channel_href = Array.from(document.getElementById('live-channel-stream-information')?.getElementsByTagName('h1') || [])?.[0]?.parentElement?.href;
    let twitch_channel = document.getElementsByClassName("channel-info-content")?.[0]?.getElementsByTagName("section")?.[0]?.getElementsByTagName("a");
    return mod_view ? `twitch.tv/${mod_view}` : kick_channel ? `kick.com/${kick_channel}` : twitch_channel_href || Array.from(twitch_channel || []).filter((r) => /(?<=\.tv\/)\w+|(?<=kick\.com\/)\w+/.test(r?.href),)?.[1]?.href;
  };
  let channel_login = /(?<=\.tv\/)\w+|(?<=kick\.com\/)\w+/.exec(channelHref(),)?.[0];
  if (channel_login) {
    return channel_login?.toLowerCase();
  } else {
    return /(?<=tv\/)\w+|(?<=kick\.com\/)\w+/.exec(channelHref())?.[0]?.toLowerCase();
  }
}

async function getDownloadableArrayBuffer(params){
  var { url } = params;
  try{
    var res = await fetch(url);
    var headers = res.headers;
    var content_type = headers.get('content-type');
    var content_length = headers.get('content-length');
    var last_modified = headers.get('last-modified')
    var buffer = await res.arrayBuffer();
    if(buffer?.byteLength){
      return { ...params, ...{ buffer,content_type,content_length,last_modified } };
    }else{
      return { ...params, ...{ content_type,content_length,last_modified } };
    }
  }catch(err){
    return params;
  }
}
//
// async function getDownloadableArrayBuffer(url) {
//   function getResBlob(url) {
//     return new Promise((res) => {
//       var xhr = new XMLHttpRequest();
//       xhr.open("GET", url, true);
//       xhr.responseType = "arraybuffer";
//       var content_type = xhr.getResponseHeader('Content-Type');
//       xhr.onload = function (e) {
//         if (this.status == 200) {
//           res(this.response);
//         } else {
//           res(false);
//         }
//       };
//       xhr.send();
//     });
//   }
//   return await getResBlob(url);
// }
async function fetchText(url) {
  try {
    var res = await fetch(url);
    var text = await res.text();
    return text;
  } catch (err) {
    return null;
  }
}

const getLiveTimeFromDOM = () =>
  document.getElementsByClassName("live-time")[0]
    ? getTimeValueFromInputString(
        document.getElementsByClassName("live-time")[0].innerText,
      )
    : null;


var awsDateTime = (d) => {
  if (!d) return '';
  let dt = new Date(d);
  return isNaN(dt.getTime()) ? '' : dt.toISOString()?.replace(/\.\d+?(?=Z)/, '')?.replace(/\W+/g, '');
};

var floatString = (s)=> {
  var m = /[\d,\.]+/.exec(s);
  return m?.[0] ? parseFloat(m[0].replace(/,/g,'')) : 0;
};
var nthFloat = (n,m,t)=> {
  const p = 10 ** m;
  return Math[(t ? t : 'floor')](n * p) / p;
};
var getDecimal = (n,m,t)=> nthFloat((n % 1),(m||3),(t||'round'));


var unqMultiKey = (a,o,keys) => {
    return a.filter(i=> {
        let mergekey = (keys.map(key=> i[key]).reduce((a,b)=> a+b));
        return o.hasOwnProperty(mergekey) ? false : (o[mergekey] = true);
    })
};

function validateTimeInput(params){
    var {input} = params;
    var zeroFront = (str)=> str < 10 ? `0${str}` : str;
    // var valid = /\d{1,2}\D{1}\d{1,2}\D{1}\d{1,2}/.exec(input)?.[0];
    var nums = input?.split(/\D/);
    var hour = floatString(nums?.[0]);
    var min = parseTimeOver60(floatString(nums?.[1]));
    var sec = parseTimeOver60(floatString(nums?.[2]));
    var s = sec.base;
    var m = min.base + sec.overage;
    var h = hour + min.overage;
    return `${zeroFront(h)}h${zeroFront(m)}m${zeroFront(s)}s`;
}
function parseTimeOver60(t){
    let num = Math.floor(t/60);
    let base = t-(num * 60);
    return {base:base,overage:num};
}

function getInfoFromM3u8Link(params){
    var {source} = params;
    var extraction = /(?<=https:\/\/)([a-z0-9-]+(?:\.cloudfront\.net|\.twitch\.tv))\/([a-z0-9]+)_([a-z0-9_]+)_(\d+)_(\d+)\/([^\/]+)\//i.exec(source);
    var tsSec = extraction?.[5] ? parseInt(extraction[5], 10) : null;
    var hostRaw = extraction?.[1] || "";
    var srvName = /\.cloudfront\.net$/i.test(hostRaw) ? hostRaw.replace(/\.cloudfront\.net$/i, "") : hostRaw;
    return {
        source:source,
        m3u8_server:srvName || undefined,
        hash:extraction?.[2],
        channel_login:extraction?.[3] || params?.channel_login,
        stream_id:extraction?.[4] || /api\.vodvod\.top\/m3u8\/(\d+)\//i.exec(source)?.[1],
        timestamp_seconds:tsSec || ( /api\.vodvod\.top\/m3u8\/\d+\/(\d+)\//i.exec(source)?.[1] ? parseInt(/api\.vodvod\.top\/m3u8\/\d+\/(\d+)\//i.exec(source)[1], 10) : null ),
        timestamp:tsSec !== null ? tsSec * 1000 : (params?.timestamp || null),
        name:extraction?.[6] || /(?<=\/)[\w-_]+(?=\/[\w\d-]+\.m3u8)/.exec(source)?.[0] || params?.resolution || "chunked",
        resolution:extraction?.[6] || /(?<=\/)[\w-_]+(?=\/[\w\d-]+\.m3u8)/.exec(source)?.[0] || params?.resolution || "chunked",
    }
}

function parseSmartStreamInput(raw) {
    var s = String(raw || "").trim();
    if (!s) return null;
    if (/https?:\/\/([a-z0-9-]+\.cloudfront\.net|vod-(?:secure|metro|pop-secure)\.twitch\.tv|api\.vodvod\.top|stream\.kick\.com)\/.+\.m3u8/i.test(s)) {
        return { type: "m3u8", source: s };
    }
    var clipM = /twitch\.tv\/([a-zA-Z0-9_]+)\/clip\/([a-zA-Z0-9_-]+)/i.exec(s)
      || /clips\.twitch\.tv\/(?:embed\?[^#]*clip=)?([a-zA-Z0-9_-]+)/i.exec(s);
    if (clipM) {
        return {
            type: "clip",
            channel_login: clipM.length >= 3 ? clipM[1].toLowerCase() : null,
            slug: clipM.length >= 3 ? clipM[2] : clipM[1],
        };
    }
    var vodM = /twitch\.tv\/videos\/(\d+)/i.exec(s);
    if (vodM) {
        return { type: "vod", vod_id: vodM[1] };
    }
    var ttM = /twitchtracker\.com\/([a-zA-Z0-9_]+)\/streams\/(\d+)/i.exec(s);
    if (ttM) {
        return { type: "tracker", channel_login: ttM[1].toLowerCase(), stream_id: ttM[2] };
    }
    var sgM = /sullygnome\.com\/(?:channel\/([a-zA-Z0-9_]+)\/)?(?:[^\/]+\/)*stream\/(\d+)/i.exec(s);
    if (sgM) {
        return { type: "tracker", channel_login: sgM[1] ? sgM[1].toLowerCase() : null, stream_id: sgM[2] };
    }
    var scM = /streamscharts\.com\/channels\/([a-zA-Z0-9_]+)\/streams\/(\d+)/i.exec(s);
    if (scM) {
        return { type: "tracker", channel_login: scM[1].toLowerCase(), stream_id: scM[2] };
    }
    if (/^\d{7,}$/.test(s)) {
        return { type: "stream_id", stream_id: s };
    }
    return { type: "raw", stream_id: s };
}

function pauseOtherVideoElms(){
    Array.from(document.getElementsByTagName('video'))?.filter(v=> !/pop_out_video/.test(v.className)).forEach(v=> {
        if(v.paused === false){
            v.pause()
        }
    })
}













/*
TT
Array.from(document.querySelectorAll('[type="application/json"]') || []).map(r=> JSON.parse(r.innerHTML))
    ?.map(r=> r?.['__DEFAULT_SCOPE__']?.['webapp.video-detail']?.['itemInfo']?.['itemStruct']?.['video']?.['bitrateInfo']?.map(b=> b?.PlayAddr))?.filter(r=> r)?.[0]?.map(r=> {
        return {
            ...r,
            ...{
                resolution:/(?<=_)\d+(?=p_)/.exec(r?.UrlKey)?.[0] ? parseInt(/(?<=_)\d+(?=p_)/.exec(r?.UrlKey)?.[0]) : '',
                name:/(?<=_)\d+p(?=_)/.exec(r?.UrlKey)?.[0],
                url:r?.['UrlList']?.[1],
                size:r?.DataSize ? parseInt(r?.DataSize) : 0,
            }
        }
    }).sort((a,b)=> a.resolution > b.resolution ? -1 : 0)
*/


// parseTimeOver60(59)
// `00h00m00s
// 00h60m02s
// 00:00:00`.split(/\n/)?.map(r=> validateTimeInput({input:r}))


/**


Version 2.30 update: (16 Nov 2024)
1) Copy m3u8 icon on livestream view will now copy the livestream m3u8 link instead of the VOD.
2) Added storage permission so the application can make fewer requests by storing your twitch tokens in local storage. This will also allow for users to change UI settings in the next update.
3) Fixed text color issue with UI on Twitch Light mode.

Version 2.29 update: (19 Sep 2024)
1) partial patch bringing back SOME functionality on the "recent streams" option.

Version 2.28 update: (8 Jan 2024)
1) Added chat history for VODs which HAVE NOT been deleted/unpublished. Deleted/unpublished chats will NOT be available.

Version 2.27 update: (6 Jan 2024)
1) Small patch which will fix SOME of the issues with retrieving streams.

Version 2.26 update: (26 Dec 2023)
1) Fixed bug introduced in v2.25 that caused miscount in segments.
2) Information update on "find recent vods" option.

Version 2.25 update: (23 Dec 2023)
1) Fixed bug introduced in v2.24 that caused full VOD downloads to fail.
2) Small UI bugfix on the progress download indicator.

Version 2.24 update: (22 Dec 2023)
1) Fixed VOD selection clipping issue where selection timing did not align.

Version 2.23 update: (18 Dec 2023)
1) Bug fixes and minor UI changes.
2) Changed video output to m4v file to help with loading into video editor tools.

Version 2.22 update: (21 Oct 2023)
1) Added ability to seek in video viewer by 10 seconds. Shift+ArrowUp will go forward 10 seconds and Shift+ArrowDown will go back 10 seconds.

Version 2.19 updates: (4 July 2023)
1) Fixed some UI bugs related to displaying the stream date
2) Added discord invite link to menu (discord.gg/sSJsqjKyYg)

Version 2.17 updates: (2 Jul 2023)
1) Fixed issue with retrieving recent VODs
2) Added donation button

Version 2.16 updates: (25 Jan 2023)
1) Changed download to mp4 format
2) Video player now attempts to find the first valid VOD segment before playing. This fixes the hang-up when a deleted VOD is available but has missing segments. This is just a partial fix. It will drop you where the first valid segment exists, but it will not skip over missing segments.
3) Changed the UI behavior. Hovering over the button no longer pulls up the menu. Clicking now opens the menu and you can click from there for further actions.

Version 2.14 updates: (22 Nov 2022)
1) UI improvements

Version 2.12 updates: (21 Nov 2022)
1) Fixed bug introduced in 2.11 where livestream download segment selection caused failure.
2) Added UI notices for why a VOD is failing to download for the leech bed blobs who complain about free software not holding their hand.

Version 2.11 updates: (16 Nov 2022)
1) Added ability to pull stream with streamcharts or twitchtracker stream link
2) UI changes
3) refactoring and bug fixes

Version 1.26 updates: (6 Nov 2022)
Reversion to v1.24 due to stability issues in 1.25

Version 1.25 updates: (5 Nov 2022)
    1) Added ability to watch current stream within the VOD viewer. Using this to view the current live stream bypasses ads. This approach is a bit choppy and will have a 10-15 second delay from the stream.
    2) Added ability to slow and speed up video player from 0.1x to 3.0x
    3) Added ability select quality options on VOD Viewer including audio only

Version 1.24 updates: (28 Oct 2022)
    1) Added resolution download options to deleted VODs
    2) Bug fixes from 1.23 updates

Version 1.23 updates: (27 Oct 2022)
    1) Added ability to play VOD from within the individual VOD download section. This allows one to bypass ads and view sub-only VODs.
    2) Added ability to one-click skip to the unmuted portion of a VOD while in the VOD viewer.
    3) Fixed issue with muted audio being deleted from be download
    4) Fixed issue with being unable to watch VODs with muted sections

Version 1.22 updates: (26 Oct 2022)
    1) Added ability to view the 20 most recent streams regardless of if the VODs were deleted.
    2) Fixed issue with not being able to download sub only VODs (can only download if the VOD was recent)

Version 1.20 updates: (25 Oct 2022)
    1) bug fixes and small UI updates.

Version 1.19 updates: (24 Oct 2022)
    1) Added ability to download the 20 most recent streams regardless of if the VODs were deleted. This can be run from the main channel or the videos section of a stream but not within a specific VOD.

Version 1.18 updates: (20 Oct 2022)
    1) Bugfix - audio-only download was broken from changes in v1.17

Version 1.17 updates: (17 Oct 2022)
    1) Added ability to download current stream

Version 1.16 updates: (12 Oct 2022)
    1) Added ability to download an audio only file
    2) Filename download now includes the date of the VOD

Version 1.15 updates:
    1) Improved video slider selection
    2) selections can be manually entered within the slider labels
    3) fixed issue with the button failing to load on navigation

Version 1.14 updates:
    1) added ability to select video quality
    2) user interface is now proportional to the width of the current window

*/
