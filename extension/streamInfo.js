async function getAvailableVODinfo(params){
    var tokens = getTokensFromCookies();
    // console.log({...params,...tokens});
    var vods = await requestFromBackground({cmd:'getAvailableVODinfo',params:{...params,...tokens}});
    return vods;
}

async function searchTwitch(params){
    var tokens = getTokensFromCookies();
    let results = await requestFromBackground({cmd:'searchTwitch',params:{...params,...tokens}});
    return results;
}
async function searchKick(params){
    return await requestFromBackground({cmd:'searchKick',params:params});
}
async function getKickChannelV1(params){
    return await requestFromBackground({cmd:'getKickChannelV1',params:params});
}
async function getKickVODs(params){
    return await requestFromBackground({cmd:'getKickVODs',params:params});
}
function _tvdCollectAltTimestamps(a, b) {
    var set = new Set();
    const pushSec = (val) => {
        let n = Math.floor(Number(val) || 0);
        if (n > 160000000) set.add(n);
    };
    [a, b].forEach((item) => {
        if (!item) return;
        if (item.timestamp_seconds) pushSec(item.timestamp_seconds);
        else if (item.timestamp > 160000000000) pushSec(item.timestamp / 1000);
        if (item.stream_start_seconds) pushSec(item.stream_start_seconds);
        if (Array.isArray(item.alt_timestamps)) item.alt_timestamps.forEach(pushSec);
    });
    return set.size ? Array.from(set) : undefined;
}

function _tvdMergeStreamPair(base, extra) {
    if (!base) return extra ? { ...extra } : null;
    if (!extra) return { ...base };
    var merged = { ...base, ...extra };
    merged.title = extra.title || base.title || "";
    merged.game_name = extra.game_name || base.game_name || "";
    merged.duration = (extra.duration && extra.duration > 0) ? extra.duration : (base.duration || 0);
    merged.channel_login = (extra.channel_login || base.channel_login || "").toLowerCase();
    var loginSet = new Set();
    [base.channel_login, extra.channel_login, ...(base.alt_logins || []), ...(extra.alt_logins || [])].forEach((l) => {
        let cl = String(l || "").trim().toLowerCase();
        if (cl) loginSet.add(cl);
    });
    if (loginSet.size > 1) merged.alt_logins = Array.from(loginSet);
    merged.source = extra.source || base.source || "";
    merged.src = extra.src || base.src || merged.source || "";
    merged.vod_id = extra.vod_id || base.vod_id;
    merged.is_vod = !!(extra.is_vod || base.is_vod);
    merged.animated_preview_url = extra.animated_preview_url || base.animated_preview_url;
    merged.preview_url = extra.preview_url || base.preview_url;
    merged.clip_thumbnail_url = extra.clip_thumbnail_url || base.clip_thumbnail_url;
    merged.clip_title = extra.clip_title || base.clip_title;
    merged.clip_offset_seconds = extra.clip_offset_seconds ?? base.clip_offset_seconds;
    merged.vodvod_link = extra.vodvod_link || base.vodvod_link;
    merged.m3u8_server = extra.m3u8_server || base.m3u8_server;
    merged.startDateTime = extra.startDateTime || base.startDateTime;
    if (!merged.timestamp && base.timestamp) merged.timestamp = base.timestamp;
    if (!merged.timestamp_seconds && base.timestamp_seconds) merged.timestamp_seconds = base.timestamp_seconds;
    var alts = _tvdCollectAltTimestamps(base, extra);
    if (alts?.length) merged.alt_timestamps = alts;
    return merged;
}

function mergeVODsWithSullyGnome(params){
    var {sully_data,vods}=params;
    var byId = new Map();
    if (sully_data?.length) {
        for (let i = 0; i < sully_data.length; i++) {
            let item = sully_data[i];
            if (!item?.stream_id) continue;
            let key = String(item.stream_id);
            byId.set(key, byId.has(key) ? _tvdMergeStreamPair(byId.get(key), item) : { ...item });
        }
    }
    if (vods?.length) {
        for (let i = 0; i < vods.length; i++) {
            let item = vods[i];
            let key = item?.stream_id ? String(item.stream_id) : (item?.vod_id ? `vod_${item.vod_id}` : null);
            if (!key) continue;
            byId.set(key, byId.has(key) ? _tvdMergeStreamPair(byId.get(key), item) : { ...item });
        }
    }
    var sixty_three_days_ago = Date.now() - 5443200000;
    return Array.from(byId.values())
        .sort((a,b)=> (b.timestamp || 0) - (a.timestamp || 0))
        .filter(r=> (r.timestamp || 0) > sixty_three_days_ago);
}

async function getClipSlugFromHref(){
    var x = /twitch.tv\/(\w+)\/clip\/(.+?)(?=\?|$)/.exec(window.location.href);
    var params = x?.[2] ? {
        channel_login:x?.[1],
        slug:x?.[2],
    } : null;
    if(params?.slug){
      let tokens = getTokensFromCookies();
      let url = await requestFromBackground({ cmd: 'getClipSig', params: { ...tokens, ...params } });
      return {
        url:url,
        channel_login:x?.[1],
        slug:x?.[2],
      };
    }else{
      return null;
    }
}


function getHighlightSourceFromDOM(){
    let channel_login = getChannelLogin();
    let id = /(?<=\.tv\/videos\/)\d+/.exec(window.location.href)?.[0];
    let x = new RegExp(`cf_vods\\/(\\w+)\\/([\\w_]+)\\/\\/thumb\\/thumb(${id})`);
    var extractPath = (elms,key)=> {
        if (!elms) return undefined;
        for (let i = 0; i < elms.length; i++) {
            let val = elms[i][key];
            if (!val) continue;
            let m = x.exec(val);
            if (m) {
                return {
                    source:`https://${m[1]}.cloudfront.net/${m[2]}/chunked/highlight-${m[3]}.m3u8`,
                    channel_login:channel_login,
                };
            }
        }
        return undefined;
    };
    return extractPath(document.getElementsByTagName('img'),'src')
        || extractPath(document.getElementsByTagName('meta'),'content')
        || extractPath(document.querySelectorAll('[type="application/ld+json"]'),'textContent');
}

async function getCurrentVODHighlightSource(){
    let channel_login = getChannelLogin();
    let id = /(?<=\.tv\/videos\/)\d+/.exec(window.location.href)?.[0];
    let vod_path = getHighlightSourceFromDOM();
    // console.log(vod_path);
    if(vod_path?.source){
        return vod_path;
    }else{

        let tokens = getTokensFromCookies();
        let highlights = await requestFromBackground({
            cmd: 'getAllHighlights',
            params: { ...tokens, ...{ channel_login: channel_login } }
        });
        // console.log(highlights);
        return highlights?.filter(r=> r.highlight_id == id)?.[0];
    }
}


async function getStreamrecorderAvailabilty(params){
  var { channel_name, channel_login, slug, channel_slug, service } = params;
  var s = service == 'twitch' ? 1 : service == 'kick' ? 5 : null;
  var c = channel_login || channel_name || slug || channel_slug;
  console.log(s, c);
  if(s && c){
    var channel_info = await requestFromBackground({ cmd: 'fetchJSON', params: { url: `https://streamrecorder.io/api/pub/target/${s}/${c}`, opt: {} } });
    console.log('channel_info',channel_info)
    if(channel_info?.id){
      var rec = await requestFromBackground({ cmd: 'fetchJSON', params: {url:`https://streamrecorder.io/api/pub/latestrecordings/${channel_info?.id}`, opt: {} } });
      console.log('rec,', rec);
      return rec?.latestRecordings;
    }
  }
  return null;
}

function filterRecorderVODsWithin24h(params){
    var {target,latest_recordings} =params;
    var thresh = 84600000;
    var timestamp = target.timestamp ? target.timestamp : target.timestamp_seconds ? (target.timestamp_seconds * 1000) : 0;
    var bottom_thresh = timestamp - thresh;
    var top_thresh = timestamp + thresh;

    return latest_recordings?.filter(r=> new Date(r?.recorded_at).getTime() >= bottom_thresh && new Date(r?.recorded_at).getTime() <= top_thresh);
}

// getStreamrecorderAvailabilty({channel_name:'',service:''})
