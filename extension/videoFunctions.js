var hls = null;
var _tvdPlaylistObjURL = null;
var _tvdManifestParsedHandler = null;
var _tvdHlsErrorHandler = null;
var _tvdActiveVideo = null;
var _tvdActiveVodKey = null;
var _tvdActiveVodDur = 0;
var _tvdActiveVodIsLive = false;
var _tvdIdleCleanup = null;
var _tvdOsdTimer = null;

function showPlayerToast(text) {
  let body = document.getElementById('tvd_video_viewer_menu_body');
  if (!body || !text) return;
  let toast = document.getElementById('tvd_osd_toast');
  if (!toast) {
    toast = ele();
    a(toast, [['id', 'tvd_osd_toast'], ['class', 'tvd_osd_toast']]);
    body.appendChild(toast);
  }
  toast.textContent = text;
  toast.classList.add('visible');
  if (_tvdOsdTimer) clearTimeout(_tvdOsdTimer);
  _tvdOsdTimer = setTimeout(() => {
    _tvdOsdTimer = null;
    if (toast) toast.classList.remove('visible');
  }, 850);
}

function toggleVideoViewerFullscreen() {
  let body = document.getElementById('tvd_video_viewer_menu_body');
  if (!body) return;
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else if (body.requestFullscreen) {
    body.requestFullscreen().catch(() => {});
  }
}

function _tvdGetVodResumeKey(vod) {
  if (!vod) return null;
  if (vod.vod_id) return `vod_${vod.vod_id}`;
  if (vod.stream_id) return `stream_${vod.stream_id}`;
  let src = vod.source || vod.src;
  if (src) return src.replace(/\/\w+\/[\w\d-]+\.m3u8.*$/, '');
  return null;
}

async function _tvdSaveVodPosition(vodKey, curSec, totalDur) {
  if (!vodKey || _tvdActiveVodIsLive) return;
  let t = Math.floor(curSec || 0);
  if (t < 15 || (totalDur > 60 && t > totalDur - 20)) return;
  try {
    let map = (await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_vod_positions' } })) || {};
    if (typeof map !== 'object' || Array.isArray(map)) map = {};
    map[vodKey] = { t, u: Date.now() };
    let keys = Object.keys(map);
    if (keys.length > 30) {
      keys.sort((a, b) => (map[b]?.u || 0) - (map[a]?.u || 0));
      let trimmed = {};
      for (let i = 0; i < 30; i++) trimmed[keys[i]] = map[keys[i]];
      map = trimmed;
    }
    requestFromBackground({ cmd: 'setLocalStorage', params: { key: 'tvd_vod_positions', data: map } });
  } catch (e) {}
}

function _tvdShowResumePill(savedSec, video) {
  let body = document.getElementById('tvd_video_viewer_menu_body');
  if (!body || !video) return;
  let old = document.getElementById('tvd_resume_pill');
  if (old) old.remove();
  let pill = ele();
  a(pill, [['id', 'tvd_resume_pill'], ['class', 'tvd_resume_pill']]);
  let label = ele('span');
  label.textContent = `Resume ${parseTimeOffset(savedSec)}`;
  let dismiss = ele('span');
  a(dismiss, [['class', 'tvd_resume_dismiss']]);
  dismiss.textContent = '×';
  pill.appendChild(label);
  pill.appendChild(dismiss);
  body.appendChild(pill);
  let hideTimer = setTimeout(() => { if (pill.isConnected) pill.remove(); }, 9000);
  pill.addEventListener('click', (e) => {
    e.stopPropagation();
    clearTimeout(hideTimer);
    if (e.target === dismiss) {
      pill.remove();
      return;
    }
    video.currentTime = savedSec;
    pill.remove();
    showPlayerToast(`Resumed ${parseTimeOffset(savedSec)}`);
  });
}

function _tvdSetupPlayerIdle(video) {
  if (_tvdIdleCleanup) {
    _tvdIdleCleanup();
    _tvdIdleCleanup = null;
  }
  let body = document.getElementById('tvd_video_viewer_menu_body');
  if (!body || !video) return;
  let idleTimer = null;
  let overControls = false;
  const resetIdle = () => {
    body.classList.remove('tvd_idle');
    if (idleTimer) clearTimeout(idleTimer);
    if (!video.paused && !overControls) {
      idleTimer = setTimeout(() => {
        if (body.isConnected && !video.paused && !overControls) {
          body.classList.add('tvd_idle');
        }
      }, 2600);
    }
  };
  const onMove = (e) => {
    overControls = !!(e.target && e.target.closest && e.target.closest('.custom_video_controls_cont, .video_controls_cont, .tvd_resume_pill'));
    resetIdle();
  };
  const onLeave = () => {
    overControls = false;
    if (idleTimer) clearTimeout(idleTimer);
    body.classList.remove('tvd_idle');
  };
  const onPauseWake = () => {
    if (idleTimer) clearTimeout(idleTimer);
    body.classList.remove('tvd_idle');
    if (_tvdActiveVodKey) {
      _tvdSaveVodPosition(_tvdActiveVodKey, video.currentTime, _tvdActiveVodDur);
    }
  };
  const onPlayIdle = () => resetIdle();
  body.addEventListener('mousemove', onMove);
  body.addEventListener('mouseleave', onLeave);
  video.addEventListener('pause', onPauseWake);
  video.addEventListener('play', onPlayIdle);
  _tvdIdleCleanup = () => {
    if (idleTimer) clearTimeout(idleTimer);
    body.classList.remove('tvd_idle');
    body.removeEventListener('mousemove', onMove);
    body.removeEventListener('mouseleave', onLeave);
    video.removeEventListener('pause', onPauseWake);
    video.removeEventListener('play', onPlayIdle);
  };
}

function cleanupTwitchVideoViewer() {
  if (_tvdActiveVideo && _tvdActiveVodKey && !_tvdActiveVodIsLive) {
    _tvdSaveVodPosition(_tvdActiveVodKey, _tvdActiveVideo.currentTime, _tvdActiveVodDur);
  }
  _tvdActiveVodKey = null;
  _tvdActiveVodDur = 0;
  _tvdActiveVodIsLive = false;
  if (_tvdIdleCleanup) {
    _tvdIdleCleanup();
    _tvdIdleCleanup = null;
  }
  if (_tvdOsdTimer) {
    clearTimeout(_tvdOsdTimer);
    _tvdOsdTimer = null;
  }
  if (_tvdPlaylistObjURL) {
    URL.revokeObjectURL(_tvdPlaylistObjURL);
    _tvdPlaylistObjURL = null;
  }
  if (hls) {
    if (_tvdManifestParsedHandler) {
      hls.off(Hls.Events.MANIFEST_PARSED, _tvdManifestParsedHandler);
      _tvdManifestParsedHandler = null;
    }
    if (_tvdHlsErrorHandler) {
      hls.off(Hls.Events.ERROR, _tvdHlsErrorHandler);
      _tvdHlsErrorHandler = null;
    }
    try {
      hls.stopLoad();
      hls.detachMedia();
    } catch (e) {}
  }
  if (_tvdActiveVideo) {
    if (_tvdActiveVideo._tvdTimeUpdateHandler) {
      _tvdActiveVideo.removeEventListener('timeupdate', _tvdActiveVideo._tvdTimeUpdateHandler);
      _tvdActiveVideo._tvdTimeUpdateHandler = null;
    }
    if (_tvdActiveVideo._tvdClickHandler) {
      _tvdActiveVideo.removeEventListener('click', _tvdActiveVideo._tvdClickHandler);
      _tvdActiveVideo._tvdClickHandler = null;
    }
    if (_tvdActiveVideo._tvdDblClickHandler) {
      _tvdActiveVideo.removeEventListener('dblclick', _tvdActiveVideo._tvdDblClickHandler);
      _tvdActiveVideo._tvdDblClickHandler = null;
    }
    if (_tvdActiveVideo._tvdPlayHandler) {
      _tvdActiveVideo.removeEventListener('play', _tvdActiveVideo._tvdPlayHandler);
      _tvdActiveVideo._tvdPlayHandler = null;
    }
    if (_tvdActiveVideo._tvdPauseHandler) {
      _tvdActiveVideo.removeEventListener('pause', _tvdActiveVideo._tvdPauseHandler);
      _tvdActiveVideo._tvdPauseHandler = null;
    }
    try {
      _tvdActiveVideo.pause();
      _tvdActiveVideo.removeAttribute('src');
      _tvdActiveVideo.load();
    } catch (e) {}
    _tvdActiveVideo = null;
  }
  if (window._tvdArrowKeyHandler) {
    window.removeEventListener('keydown', window._tvdArrowKeyHandler);
    window._tvdArrowKeyHandler = null;
  }
}

function _tvdRewriteSegmentPath(rawPath, isMp4, unmuteMode) {
  if (!rawPath) return "";
  if (isMp4 && /-(un)?muted\.mp4/i.test(rawPath)) {
    if (unmuteMode === "bare") return rawPath.replace(/-(un)?muted(?=\.mp4)/i, "");
    if (unmuteMode === "unmuted") return rawPath.replace(/-muted(?=\.mp4)/i, "-unmuted");
    return rawPath.replace(/-unmuted(?=\.mp4)/i, "-muted");
  }
  return rawPath.replace(/unmuted/, "muted");
}

function remapTSFilesToAbsolutePaths(params) {
  var { fragments, source, src, is_mp4, unmute_mode } = params;
  return fragments?.map((r) => {
    let path = _tvdRewriteSegmentPath(r.path, is_mp4, unmute_mode);
    let tsUrl = /^https?:\/\//i.test(path) ? path : (source || src)?.replace(/[\w-]+\.m3u8$/, path);
    return {
      ...r,
      ...{
        ts: tsUrl,
        path: path,
      },
    };
  });
}
// buildVideoSourceFromTSInformation({fragments,total_seconds,head_text,foot_text,url,extendby,extend_frag_dur})
function buildVideoSourceFromTSInformation(params) {
  var {
    fragments,
    total_seconds,
    head_text,
    foot_text,
    source,
    extendby,
    extend_frag_dur,
    url,
    start_offset_seconds,
    is_mp4,
    unmute_mode,
  } = params;
  var force2Point = (n) => /\.\d\d\d/.test(`${n}`)
      ? `${n}`
      : /\.\d\d\b/.test(`${n}`)
        ? `${n}0`
        : /\.\d\b/.test(`${n}`)
          ? `${n}00`
          : `${n}.000`;
  let baseSource = source?.replace(/[\w-]+\.m3u8$/, '') || '';
  let midParts = new Array(fragments.length);
  for (let i = 0; i < fragments.length; i++) {
    let f = fragments[i];
    let segPath = _tvdRewriteSegmentPath(f.path, is_mp4, unmute_mode);
    let fullSeg = /^https?:\/\//i.test(segPath) ? segPath : `${baseSource}${segPath}`;
    midParts[i] = `#EXTINF:${force2Point(f.dur)},\n${fullSeg}\n`;
  }
  let mid = midParts.join("");
  let extended = "";
  let fragDur = extend_frag_dur || 10;
  if (extendby && extendby / fragDur > 0) {
    let extCount = Math.ceil(extendby / fragDur);
    let extBase = (source || url)?.replace(/[\w-]+?\.m3u8$/, '') || '';
    let extSuffix = is_mp4 ? 'mp4' : 'ts';
    let extParts = new Array(extCount);
    let fragLen = fragments.length;
    for (let i = 0; i < extCount; i++) {
      extParts[i] = `#EXTINF:${fragDur}.000,\n${extBase}${fragLen + i}.${extSuffix}\n`;
    }
    extended = extParts.join("");
  }
  let safeHead = head_text || "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:10\n";
  let head_text_ = is_mp4 ? safeHead.replace(/EXT-X-MAP:URI="([^"]+)"/i, (_, uri) => `EXT-X-MAP:URI="${/^https?:\/\//i.test(uri) ? uri : (baseSource + uri)}"\n`)
    : safeHead.replace(/(?<=#EXT-X-MEDIA-SEQUENCE:\d+)\n/, `\n#EXT-X-START:TIME-OFFSET=${start_offset_seconds},PRECISE=YES\n`);
  if (!head_text_.endsWith("\n")) head_text_ += "\n";
  let playlist_file = `${head_text_.replace(/(?<=EXT-X-TWITCH-TOTAL-SECS:)[\d\.]+/, total_seconds + (extendby || 0) + '\n')}${mid}${extended}${extendby > 0 ? "" : (foot_text || "")}`;
  // console.log(playlist_file );
  return playlist_file;

}

function buildVideoSourceForRewindableLivestream(params) {
  var { fragments, total_seconds, head_text, foot_text, url, extendby } =
    params;
}

function buildVideoSource() {
  // playlist?.text?.replace(/\d+\.ts/g,i=> `${valid_resolutions[0]?.src?.replace(/playlist.m3u8/,'')}${i}`)?.replace(/#EXT-X-ENDLIST\n/,'')
}

function buildInfinitePlaylist(params) {
  var { head_text, total_seconds, fragments } = params;
  var stream_start_timestamp;
  var vod_fragments;
  var livestream_fragments;
  // `${head_text}359990\n${fragments.map(r=> r.)}`
  // ÷function get averageduration from fragments
  // return the avaegae. account for median not mean.
  // add median durtation as a function of the (99hours - current_duration) +
  // then build off duration fragments
  // thea add livertream fragment as alternate url_value within hls on response timeout
  //
}
// function buildVideoSourceFromTSInformation(params){
//     var {fragments,total_seconds,head_text,foot_text,url,source,extendby} = params;
//     // console.log(params)
//     var force2Point = (n)=> /\.\d\d\d/.test(`${n}`) ? `${n}` : /\.\d\d\b/.test(`${n}`) ? `${n}0` : /\.\d\b/.test(`${n}`) ? `${n}00` : `${n}.000`;
//     let mid = fragments.map(f=> `#EXTINF:${force2Point(f.s)},\n${source?.replace(/[\w-]+\.m3u8$/, f.path.replace(/unmuted/,'muted'))}\n`).reduce((a,b)=> a+b);
//     let extended = extendby && (extendby/10) > 0 ? Array(Math.ceil(extendby/10)).fill().map((_,i)=> `#EXTINF:10.000,\n${url?.replace(/[\w-]+?\.m3u8$/, `${fragments.length+(i)}.ts`)}\n`).reduce((a,b)=> a+b) : '';
//     return `${head_text}${total_seconds}\n${mid}${extended}${foot_text}`
// }
function getSelectedResolutionName(params) {
  var { options } =
    params; /*getting the element from the global window could be an issue if we decide to let multiple video views run at once. But allowing this would also break all of our HLS stuff, so fuck it.*/
  let resolution = Array.from(cn(document, "res_option checked"))?.[0]?.getAttribute("data-res_option");
  return options.filter((r) => r.name == resolution)?.[0] || options?.[0];
}

async function getTwitchVODManifestInformation(params) {
  var { vod, video, is_update, cls_btn, is_live, livestream_urls } = params;
  var { src, source } = vod;
  // console.log('getTwitchVODManifestInformation')
  var tokens = getTokensFromCookies();
  var playlist = await requestFromBackground({
    cmd: "getTwitchOrKickManifest",
    params: vod,
  });
  // console.log({playlist})
  if(!playlist?.data?.fragments?.length){
    // console.log('bad playlist endpoint');
  }
  if (is_live) {
    var livestream_urls = await requestFromBackground({
      cmd: "getTwitchLivestreamUrl",
      params: { ...tokens, ...vod },
    });
    // console.log("livestream_url=>", livestream_urls);
    var livestream_url = getSelectedResolutionName({
      options: livestream_urls,
    });
    var livestream_playlist = await requestFromBackground({
      cmd: "getTwitchLivestreamManifest",
      params: {
        ...livestream_urls[0],
        ...{ timestamp: vod?.timestamp },
      },
    });
    // console.log("livestream_playlist", livestream_playlist);
    return { ...params, ...{ playlist, livestream_playlist, livestream_url } };
  } else {
    return { ...params, ...{ playlist } };
  }
}

async function attachTwitchSourceToVideoElm(params) {
  var { vod, video, is_update, cls_btn, is_live, livestream_urls } = params;
  var { src, source } = vod;
  var manifest_info = await getTwitchVODManifestInformation(params);
  var last_time = video.currentTime;
  var { playlist, livestream_url, livestream_playlist } = manifest_info;
  // console.log("attachTwitchSourceToVideoElm manifest_info", manifest_info);
  let ninety_nine_hours = 359960;
  let total_seconds = playlist?.data?.fragments?.length ? playlist.data.fragments.map((r) => r.dur).reduce((a, b) => a + b, 0) : 0;
  let extendby = manifest_info?.is_live === true ? Math.ceil(ninety_nine_hours-total_seconds) : 0;
  let unmuteRes = null;
  if (playlist?.data?.is_mp4 && playlist?.data?.fragments?.some((f) => f?.path && /-(un)?muted\.mp4/i.test(f.path))) {
    unmuteRes = await requestFromBackground({
      cmd: "probeFmp4UnmuteMode",
      params: { source: source, fragments: playlist.data.fragments, is_mp4: true },
    });
  }
  let custom_source_text = buildVideoSourceFromTSInformation({
    start_offset_seconds: manifest_info?.is_live ? Math.floor(total_seconds)-30 : 1,
    fragments: playlist?.data?.fragments || [],
    total_seconds: Math.ceil(total_seconds + extendby),
    head_text: playlist?.data?.head_text,
    foot_text: playlist?.data?.foot_text,
    source: source,
    extendby: Math.ceil(extendby),
    extend_frag_dur: 10,
    is_mp4:playlist?.data?.is_mp4,
    unmute_mode: unmuteRes?.mode || "muted",
  });
  if (unmuteRes?.restored && !is_update) {
    setTimeout(() => showPlayerToast('Unmuted audio restored'), 650);
  }
  video.src = vod.src || vod.source;

  if (!hls) {
    hls = new Hls({
      enableWorker: true,
      maxBufferLength: 45,
      maxMaxBufferLength: 90,
      fragLoadingMaxRetry: 4,
      fragLoadingRetryDelay: 700,
      nudgeMaxRetry: 6,
    });
  }
  _tvdActiveVideo = video;
  _tvdActiveVodKey = _tvdGetVodResumeKey(vod);
  _tvdActiveVodDur = Math.ceil(total_seconds);
  _tvdActiveVodIsLive = manifest_info?.is_live === true;

  var enc = new TextEncoder("utf-8");
  if (_tvdPlaylistObjURL) {
    URL.revokeObjectURL(_tvdPlaylistObjURL);
    _tvdPlaylistObjURL = null;
  }
  let objURL = URL.createObjectURL(
    new Blob([enc.encode(custom_source_text)]),
  );
  _tvdPlaylistObjURL = objURL;
  hls.loadSource(objURL);
  if (!is_update) {
    hls.attachMedia(video);
  }
  if (_tvdManifestParsedHandler) {
    hls.off(Hls.Events.MANIFEST_PARSED, _tvdManifestParsedHandler);
  }
  _tvdManifestParsedHandler = () => {
    pauseOtherVideoElms();
    if(last_time){
      video.currentTime = last_time;
    }
  };
  hls.on(Hls.Events.MANIFEST_PARSED, _tvdManifestParsedHandler);

  if (_tvdHlsErrorHandler) {
    hls.off(Hls.Events.ERROR, _tvdHlsErrorHandler);
  }
  let _netRetries = 0;
  let _mediaRecoveries = 0;
  let _lastMediaRecTs = 0;
  _tvdHlsErrorHandler = (event, data) => {
    if (!data || !data.fatal || !hls) return;
    if (data.type === Hls.ErrorTypes.NETWORK_ERROR && _netRetries < 4) {
      _netRetries++;
      showPlayerToast('Reconnecting…');
      setTimeout(() => { try { hls.startLoad(); } catch (e) {} }, 600 * _netRetries);
    } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR && _mediaRecoveries < 3) {
      let now = Date.now();
      if (now - _lastMediaRecTs > 2500) {
        _lastMediaRecTs = now;
        _mediaRecoveries++;
        showPlayerToast('Recovering stream…');
        try { hls.recoverMediaError(); } catch (e) {}
      }
    }
  };
  hls.on(Hls.Events.ERROR, _tvdHlsErrorHandler);
  _tvdSetupPlayerIdle(video);

  if (!is_update && !_tvdActiveVodIsLive && _tvdActiveVodKey) {
    requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_vod_positions' } }).then((map) => {
      let saved = map && map[_tvdActiveVodKey];
      if (saved && saved.t >= 15 && saved.t < total_seconds - 20 && video.isConnected && video.currentTime < 10) {
        _tvdShowResumePill(saved.t, video);
      }
    });
  }
  let tvd_settings_seek_default = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_settings_seek_default' } });
  var seeker_adjustment = (tvd_settings_seek_default || 30);

  var contolsParams = {
    data_ref: {
      current_time: Math.floor(video.currentTime),
      max: Math.ceil(total_seconds),
      is_live:manifest_info?.is_live === true ? true : false,
      // offset_timestamp: new Date().getTime(),
      duration:Math.ceil(total_seconds + extendby),
      stream_start_timestamp:manifest_info?.vod?.timestamp,
    },
    video:video,
    seeker_adjustment: seeker_adjustment,
    // parent_elm: video,
    parent_elm: document.getElementById('tvd_video_viewer_menu_body') || document.getElementById('tvd_video_viewer_footer'),
    // parent_elm: video?.parentElement
  };
  // console.log('contolsParams', contolsParams);
  var {cont,forward,backward,play_pause,seeker_input,current_seek,volume_bar,volume_btn,speed_bar,speed_btn,speed_display} = await addCustomVideoControls(contolsParams);

  backward.addEventListener('click',async ()=>	{
      let tvd_settings_seek_default = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_settings_seek_default' } });
      let step = parseFloat(tvd_settings_seek_default || 30);
      let nextTime = Math.max(0, parseFloat(video.currentTime) - step);
      video.currentTime = nextTime;
      seeker_input.value = nextTime;
      showPlayerToast(`-${step}s`);
	});
  forward.addEventListener('click',async ()=>	{
    let tvd_settings_seek_default = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_settings_seek_default' } });
    let step = parseFloat(tvd_settings_seek_default || 30);
    let rawNext = parseFloat(video.currentTime) + step;
    let nextTime = (video.duration && isFinite(video.duration)) ? Math.min(video.duration, rawNext) : rawNext;
    video.currentTime = nextTime;
    seeker_input.value = nextTime;
    showPlayerToast(`+${step}s`);
  });
  speed_btn.addEventListener('click',()=> {
    video.playbackRate = 1; speed_bar.value = 100; speed_display.textContent = `1.00x`;
    showPlayerToast('1.00x');
  })
  speed_bar.addEventListener('input',()=> {
    let speed = nthFloat((parseFloat(speed_bar.value) / 100), 2, "round"); video.playbackRate = speed; speed_display.textContent = `${speed.toFixed(2)}x`;
    showPlayerToast(`${speed.toFixed(2)}x`);
  })
  let tvd_settings_volume = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_settings_volume' } });
  let initVol = (tvd_settings_volume !== null && tvd_settings_volume !== undefined && tvd_settings_volume !== '') ? Math.max(0, Math.min(100, parseFloat(tvd_settings_volume))) : 60;
  let lastNonZeroVol = initVol > 0 ? initVol : 60;
  var lastMutedState = initVol === 0;
  video.volume = initVol / 100;
  volume_bar.value = initVol;
  if (initVol === 0) {
    volume_btn.innerHTML = svgs()?.muted;
  }
  const saveVolume = () => {
    requestFromBackground({ cmd: 'setLocalStorage', params: { key: 'tvd_settings_volume', data: volume_bar.value } });
  };
  volume_btn.addEventListener('click', () => {
    if (volume_btn.getElementsByTagName('svg')?.[0]?.id == 'volume_on') {
      let curVal = parseFloat(volume_bar.value);
      if (curVal > 0) lastNonZeroVol = curVal;
      volume_btn.innerHTML = svgs()?.muted;
      video.volume = 0;
      volume_bar.value = 0;
      lastMutedState = true;
      showPlayerToast('Muted');
    } else {
      let restoreVol = lastNonZeroVol > 0 ? lastNonZeroVol : 60;
      volume_btn.innerHTML = svgs()?.volume;
      video.volume = restoreVol / 100;
      volume_bar.value = restoreVol;
      lastMutedState = false;
      showPlayerToast(`Volume ${Math.round(restoreVol)}%`);
    }
    saveVolume();
  });
  volume_bar.addEventListener('input', () => {
    let volVal = parseFloat(volume_bar.value);
    video.volume = (volVal / 100);
    if (volVal > 0) lastNonZeroVol = volVal;
    let isMuted = volVal == 0;
    if (isMuted !== lastMutedState) {
      lastMutedState = isMuted;
      volume_btn.innerHTML = isMuted ? svgs()?.muted : svgs()?.volume;
    }
  });
  volume_bar.addEventListener('change', saveVolume);
  volume_bar.addEventListener('blur', saveVolume);

  if (video._tvdTimeUpdateHandler) {
    video.removeEventListener('timeupdate', video._tvdTimeUpdateHandler);
  }
  let _lastSeekerSec = -1;
  let _lastSeekerMax = -1;
  let _lastSavedPosSec = 0;
  let _isLive = manifest_info?.is_live === true;
  let _ceilTotalSecs = Math.ceil(total_seconds);
  let _totalDur = Math.ceil(total_seconds + extendby);
  let _streamStartTs = manifest_info?.vod?.timestamp;
  video._tvdTimeUpdateHandler = () => {
    //ACCOUNTING FOR WHEN A LIVESTREAM VIEWER IS UP AGAINST THE MAX INPUT WALL => slow playback rate to 1x;
    let vod_delay = 32;
    let variable_max = _isLive ? Math.floor((Date.now() - _streamStartTs) / 1000) - vod_delay : 0;
    if(_isLive && video.playbackRate > 1 && ((video.currentTime+5) >= variable_max)){
      video.playbackRate = 1;
      speed_display.textContent = `1.00x`;
      speed_bar.value = 100;
    }
    let curSec = Math.floor(video.currentTime);
    let curMax = _isLive ? variable_max : _ceilTotalSecs;
    if (curSec !== _lastSeekerSec || curMax !== _lastSeekerMax) {
      _lastSeekerSec = curSec;
      _lastSeekerMax = curMax;
      if (!_isLive && _tvdActiveVodKey && Math.abs(curSec - _lastSavedPosSec) >= 8) {
        _lastSavedPosSec = curSec;
        _tvdSaveVodPosition(_tvdActiveVodKey, curSec, _ceilTotalSecs);
      }
      updateSeekerDisplay({
        data_ref: {
          current_time: curSec,
          max: _ceilTotalSecs,
          is_live: _isLive,
          duration: _totalDur,
          stream_start_timestamp: _streamStartTs,
        },
        seeker_input: seeker_input,
        current_seek: current_seek
      });
      seeker_input.value = curSec;
      seeker_input.setAttribute('value', curSec);
    }
  };
  video.addEventListener('timeupdate', video._tvdTimeUpdateHandler);
  let viewer_cont_id = video?.parentElement.id?.replace(/_menu_body/, '');
  let viewer_cont = document.getElementById(viewer_cont_id);
  let foot_resizer = document.getElementById(`${viewer_cont_id}_foot_resizer`);
  var parent_dimensions = foot_resizer.getAttribute('data-parent_dimensions') ? atobJSON(foot_resizer.getAttribute('data-parent_dimensions')) : null;
  var resize_elm_ids = foot_resizer.getAttribute('data-resize-id').split(/,/);
  var cbod = document.getElementById(resize_elm_ids[0]);
  var tbod = document.getElementById(resize_elm_ids[1]);
  let new_width = Math.round(Math.min(window.innerWidth * 0.74, (window.innerHeight - 88) * (16 / 9), 1120));
  if (new_width < 480) new_width = Math.min(window.innerWidth - 24, 480);
  if((cbod.getBoundingClientRect().width-50) < window.innerWidth){
    inlineStyler(cbod, `{width:${new_width}px;}`);
    if(tbod){
        inlineStyler(tbod,`{width: ${((new_width-((parent_dimensions?.left_panel_width || 0) + (parent_dimensions?.right_panel_width || 0))))}px; opacity: 1;}`);
    }
  }
  // refitVideoCont({cont:video?.parentElement});
  return manifest_info;
}



async function attachSourceToVideoElm(params){
  var { vod, video, is_update, cls_btn, is_live, livestream_urls } = params;
  // var { src, source } = vod;
  if(vod){
    let manifest_info = await attachTwitchSourceToVideoElm(params);
    // console.log({manifest_info})
    // console.log('attachSourceToVideoElm', params);
    return manifest_info;
  }else{
    return null;
  }
}
