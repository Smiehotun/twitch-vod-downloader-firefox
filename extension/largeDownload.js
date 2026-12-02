// /**
// https://developer.chrome.com/docs/capabilities/web-apis/file-system-access

// https://wicg.github.io/file-system-access/#api-showsavefilepicker

// https://github.com/GoogleChromeLabs/text-editor/blob/main/src/inline-scripts/fs-helpers.js
// */

var wakeLock = null;

const requestWakeLock = async () => {
  try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => {
      // console.log(`Wake Lock was released at ${new Date()}, ${new Date().getTime()}`)
    });
    // console.log(`Wake Lock was actived at  ${new Date()}, ${new Date().getTime()}`);
  } catch (err) {
    // console.error(`${err.name}, ${err.message}`);
  }
};

const releaseWakeLock = async () => {
  if (!wakeLock) {
    return;
  }
  try {
    await wakeLock.release();
    wakeLock = null;
  } catch (err) {
    // console.error(`${err.name}, ${err.message}`);
  }
};

var tab_inactive_start = 0;
var is_downloading_full = false;
document.addEventListener('visibilitychange', function() {
  if (!document.hidden) {
    tab_inactive_start = 0;
    if (is_downloading_full) {
      requestWakeLock();
    }
  }
  if (document.hidden) {
    tab_inactive_start = new Date().getTime();
  }
});

function extractBufferFromResponse(res) {
  if (!res) return null;
  if (res.binary_data) {
    if (res.binary_data instanceof ArrayBuffer) return res.binary_data;
    if (ArrayBuffer.isView(res.binary_data)) {
      return res.binary_data.byteOffset === 0 && res.binary_data.byteLength === res.binary_data.buffer.byteLength
        ? res.binary_data.buffer
        : res.binary_data.buffer.slice(res.binary_data.byteOffset, res.binary_data.byteOffset + res.binary_data.byteLength);
    }
  }
  if (res.transport_b64) {
    let bin = atob(res.transport_b64);
    let bytes = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
    return bytes.buffer;
  }
  if (res.transport_data) {
    return new Uint8Array(JSON.parse(res.transport_data).data).buffer;
  }
  return null;
}

function resolveSegmentUrl(source, segPath) {
  if (!segPath) return null;
  if (/^https?:\/\//i.test(segPath)) return segPath;
  try {
    return new URL(segPath, source).href;
  } catch (e) {
    return source?.replace(/[^\/]+?m3u8.*$/, segPath);
  }
}

async function fetchSegmentBufferWithFallback(source, fragPath, maxRetries = 3, unmuteMode = null) {
  let candidates = [];
  if (/-(un)?muted\.mp4/i.test(fragPath || "")) {
    let barePath = fragPath.replace(/-(un)?muted(?=\.mp4)/i, "");
    let unmPath = fragPath.replace(/-muted(?=\.mp4)/i, "-unmuted");
    let mutPath = fragPath.replace(/-unmuted(?=\.mp4)/i, "-muted");
    if (unmuteMode === "muted") {
      candidates = [mutPath, barePath];
    } else if (unmuteMode === "unmuted") {
      candidates = [unmPath, barePath, mutPath];
    } else {
      candidates = [barePath, unmPath, mutPath];
    }
  } else {
    let mutedPath = fragPath.replace(/unmuted/, "muted");
    candidates = mutedPath !== fragPath ? [mutedPath, fragPath] : [mutedPath];
  }
  let urls = Array.from(new Set(candidates.map((p) => resolveSegmentUrl(source, p)).filter(Boolean)));
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    for (let ui = 0; ui < urls.length; ui++) {
      let res = await requestFromBackground({ cmd: 'getDownloadableArrayBuffer', params: { url: urls[ui] } });
      let buffer = extractBufferFromResponse(res);
      if (buffer && buffer.byteLength) return buffer;
    }
    if (attempt < maxRetries - 1) {
      await delay(350 * (attempt + 1) * (attempt + 1));
    }
  }
  return null;
}

function sanitizeDownloadFilename(name) {
  return String(name || 'stream_file')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '') || 'stream_file';
}

function formatDownloadEta(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '';
  let s = Math.ceil(seconds);
  let h = Math.floor(s / 3600);
  let m = Math.floor((s % 3600) / 60);
  let sec = s % 60;
  if (h > 0) return `${h}h ${m}m left`;
  if (m > 0) return `${m}m ${sec < 10 ? '0' + sec : sec}s left`;
  return `${sec}s left`;
}

function createSegmentPipeline(source, fragments, concurrency = 6) {
  const inflight = new Map();
  let cancelled = false;
  let total = fragments?.length || 0;
  let hasMutedMp4 = Array.isArray(fragments) && fragments.some((f) => f?.path && /-(un)?muted\.mp4/i.test(f.path));
  let unmuteModePromise = hasMutedMp4
    ? requestFromBackground({ cmd: 'probeFmp4UnmuteMode', params: { source, fragments, is_mp4: true } }).then((r) => r?.mode || null).catch(() => null)
    : Promise.resolve(null);
  const schedule = (idx) => {
    if (cancelled || idx >= total || inflight.has(idx)) return;
    inflight.set(idx, unmuteModePromise.then((mode) => fetchSegmentBufferWithFallback(source, fragments[idx].path, 3, mode)));
  };
  const prime = (fromIdx) => {
    let end = Math.min(total, fromIdx + concurrency);
    for (let k = fromIdx; k < end; k++) schedule(k);
  };
  return {
    prime,
    async next(idx) {
      if (!inflight.has(idx)) schedule(idx);
      const p = inflight.get(idx);
      const buf = await p;
      inflight.delete(idx);
      if (!cancelled) schedule(idx + concurrency);
      return buf;
    },
    cancel() {
      cancelled = true;
    }
  };
}

function _readMp4BoxHeader(dv, off, end) {
  if (off + 8 > end) return null;
  let size = dv.getUint32(off, false);
  let type = dv.getUint32(off + 4, false);
  let hdrSize = 8;
  if (size === 0) {
    size = end - off;
  } else if (size === 1) {
    if (off + 16 > end) return null;
    size = Number(dv.getBigUint64(off + 8, false));
    hdrSize = 16;
  }
  if (size < hdrSize || off + size > end) return null;
  return { size, type, hdrSize };
}

function parseFmp4TrackTimescales(initBuf) {
  const timescales = new Map();
  if (!initBuf || !initBuf.byteLength) return timescales;
  try {
    const dv = new DataView(initBuf);
    const MOOV = 0x6d6f6f76, TRAK = 0x7472616b, TKHD = 0x746b6864, MDIA = 0x6d646961, MDHD = 0x6d646864;
    let off = 0, end = dv.byteLength;
    while (off + 8 <= end) {
      const box = _readMp4BoxHeader(dv, off, end);
      if (!box) break;
      if (box.type === MOOV) {
        let p = off + box.hdrSize, pEnd = off + box.size;
        while (p + 8 <= pEnd) {
          const cbox = _readMp4BoxHeader(dv, p, pEnd);
          if (!cbox) break;
          if (cbox.type === TRAK) {
            let trackId = null, ts = null;
            let q = p + cbox.hdrSize, qEnd = p + cbox.size;
            while (q + 8 <= qEnd) {
              const tbox = _readMp4BoxHeader(dv, q, qEnd);
              if (!tbox) break;
              if (tbox.type === TKHD) {
                const ver = dv.getUint8(q + tbox.hdrSize);
                const idOff = q + tbox.hdrSize + (ver === 1 ? 20 : 12);
                if (idOff + 4 <= q + tbox.size) trackId = dv.getUint32(idOff, false);
              } else if (tbox.type === MDIA) {
                let r = q + tbox.hdrSize, rEnd = q + tbox.size;
                while (r + 8 <= rEnd) {
                  const mbox = _readMp4BoxHeader(dv, r, rEnd);
                  if (!mbox) break;
                  if (mbox.type === MDHD) {
                    const ver = dv.getUint8(r + mbox.hdrSize);
                    const tsOff = r + mbox.hdrSize + (ver === 1 ? 20 : 12);
                    if (tsOff + 4 <= r + mbox.size) ts = dv.getUint32(tsOff, false);
                  }
                  r += mbox.size;
                }
              }
              q += tbox.size;
            }
            if (trackId !== null && ts) timescales.set(trackId, ts);
          }
          p += cbox.size;
        }
      }
      off += box.size;
    }
  } catch (e) {}
  return timescales;
}

function rebaseFmp4Segment(segBuf, trackTimescales, state) {
  if (!segBuf || !segBuf.byteLength || !state) return;
  try {
    const dv = new DataView(segBuf);
    const MOOF = 0x6d6f6f66, MFHD = 0x6d666864, TRAF = 0x74726166, TFHD = 0x74666864, TFDT = 0x74666474;
    const end = dv.byteLength;

    if (state.baseTimeSec === null) {
      let firstEntries = [];
      let off = 0;
      while (off + 8 <= end) {
        const box = _readMp4BoxHeader(dv, off, end);
        if (!box) break;
        if (box.type === MOOF) {
          let p = off + box.hdrSize, pEnd = off + box.size;
          while (p + 8 <= pEnd) {
            const cbox = _readMp4BoxHeader(dv, p, pEnd);
            if (!cbox) break;
            if (cbox.type === TRAF) {
              let tid = null, bmdt = null;
              let q = p + cbox.hdrSize, qEnd = p + cbox.size;
              while (q + 8 <= qEnd) {
                const tbox = _readMp4BoxHeader(dv, q, qEnd);
                if (!tbox) break;
                if (tbox.type === TFHD && q + tbox.hdrSize + 8 <= q + tbox.size) {
                  tid = dv.getUint32(q + tbox.hdrSize + 4, false);
                } else if (tbox.type === TFDT) {
                  const ver = dv.getUint8(q + tbox.hdrSize);
                  if (ver === 1 && q + tbox.hdrSize + 12 <= q + tbox.size) {
                    bmdt = dv.getBigUint64(q + tbox.hdrSize + 4, false);
                  } else if (ver === 0 && q + tbox.hdrSize + 8 <= q + tbox.size) {
                    bmdt = BigInt(dv.getUint32(q + tbox.hdrSize + 4, false));
                  }
                }
                q += tbox.size;
              }
              if (tid !== null && bmdt !== null) firstEntries.push([tid, bmdt]);
            }
            p += cbox.size;
          }
          if (firstEntries.length) break;
        }
        off += box.size;
      }
      if (firstEntries.length) {
        let minSec = Infinity;
        for (let i = 0; i < firstEntries.length; i++) {
          let [tid, bmdt] = firstEntries[i];
          let ts = trackTimescales?.get(tid);
          if (ts) {
            let sec = Number(bmdt) / ts;
            if (sec < minSec) minSec = sec;
          }
        }
        if (isFinite(minSec)) {
          state.baseTimeSec = minSec;
          trackTimescales.forEach((ts, tid) => {
            state.trackOffsets.set(tid, BigInt(Math.round(minSec * ts)));
          });
        } else {
          state.baseTimeSec = 0;
          for (let i = 0; i < firstEntries.length; i++) {
            state.trackOffsets.set(firstEntries[i][0], firstEntries[i][1]);
          }
        }
      }
    }

    let off = 0;
    while (off + 8 <= end) {
      const box = _readMp4BoxHeader(dv, off, end);
      if (!box) break;
      if (box.type === MOOF) {
        let p = off + box.hdrSize, pEnd = off + box.size;
        while (p + 8 <= pEnd) {
          const cbox = _readMp4BoxHeader(dv, p, pEnd);
          if (!cbox) break;
          if (cbox.type === MFHD && p + cbox.hdrSize + 8 <= p + cbox.size) {
            dv.setUint32(p + cbox.hdrSize + 4, state.seqNum++, false);
          } else if (cbox.type === TRAF) {
            let tid = null;
            let q = p + cbox.hdrSize, qEnd = p + cbox.size;
            while (q + 8 <= qEnd) {
              const tbox = _readMp4BoxHeader(dv, q, qEnd);
              if (!tbox) break;
              if (tbox.type === TFHD && q + tbox.hdrSize + 8 <= q + tbox.size) {
                tid = dv.getUint32(q + tbox.hdrSize + 4, false);
              } else if (tbox.type === TFDT && tid !== null) {
                const ver = dv.getUint8(q + tbox.hdrSize);
                if (ver === 1 && q + tbox.hdrSize + 12 <= q + tbox.size) {
                  const bmdt = dv.getBigUint64(q + tbox.hdrSize + 4, false);
                  if (!state.trackOffsets.has(tid)) state.trackOffsets.set(tid, bmdt);
                  const offTicks = state.trackOffsets.get(tid);
                  const next = bmdt > offTicks ? bmdt - offTicks : 0n;
                  dv.setBigUint64(q + tbox.hdrSize + 4, next, false);
                } else if (ver === 0 && q + tbox.hdrSize + 8 <= q + tbox.size) {
                  const bmdt = BigInt(dv.getUint32(q + tbox.hdrSize + 4, false));
                  if (!state.trackOffsets.has(tid)) state.trackOffsets.set(tid, bmdt);
                  const offTicks = state.trackOffsets.get(tid);
                  const next = bmdt > offTicks ? bmdt - offTicks : 0n;
                  dv.setUint32(q + tbox.hdrSize + 4, Number(next > 0xffffffffn ? 0xffffffffn : next), false);
                }
              }
              q += tbox.size;
            }
          }
          p += cbox.size;
        }
      }
      off += box.size;
    }
  } catch (e) {}
}



function buildDownloadStatusUI(params) {
  var { parent_elm, actor,warn } = params;
  let rect = actor ? actor?.getBoundingClientRect() : 10;
  let cont = ele();
  (parent_elm || document).appendChild(cont);
  inlineStyler(cont, `{padding:8px 4px; display:grid; grid-gap:10px; font-size:13px;}`);
  if(warn){
    let warning_cont = ele();
    a(warning_cont,[['id','warning_container']])
    cont.appendChild(warning_cont);
    inlineStyler(warning_cont, `{border:1px solid rgba(239,68,68,0.45); background:rgba(239,68,68,0.06); border-radius:8px; padding:8px 12px; font-size:12px; color:#991b1b;}`);

      let donotclose = ele();
      warning_cont.appendChild(donotclose);
      inlineStyler(donotclose, `{text-align:left; font-weight:600; margin-bottom:2px;}`);
      donotclose.textContent = `Do not close this tab.`;

      let navigation_adv = ele();
      warning_cont.appendChild(navigation_adv);
      inlineStyler(navigation_adv, `{text-align:left; opacity:0.88;}`);
      navigation_adv.textContent = `Keep this tab open until the download completes.`
  }

  let status_cont = ele();
  inlineStyler(status_cont, `{display:grid; grid-gap:6px;}`);
  cont.appendChild(status_cont);

    let section_downloading_display = ele();
    inlineStyler(section_downloading_display, `{font-weight:600; font-size:13px; text-align:left;}`);
    status_cont.appendChild(section_downloading_display);

    let status_bar = ele();
    status_cont.appendChild(status_bar);
    inlineStyler(status_bar, `{border-radius:8px; width:100%; text-align:center; font-variant-numeric:tabular-nums; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.50); color:#ffffff; padding:9px 12px; font-size:12.5px; font-weight:600; border:1px solid #1644b8; background: linear-gradient(90deg, #0b2c87 0%, #1d54db 0.5%, rgba(29,84,219,0.12) 1%, rgba(29,84,219,0.12) 100%);}`);
    status_bar.textContent = 'Initiating download…';

    let options_cont = ele();
    cont.appendChild(options_cont);
    inlineStyler(options_cont, `{display:grid; grid-gap:8px;}`);

      let info_display_cont = ele();
      options_cont.appendChild(info_display_cont);
      a(info_display_cont, [['class', 'tvd_dl_stats_card']]);

          let file_size_display = ele();
          info_display_cont.appendChild(file_size_display);
          let duration_display = ele();
          info_display_cont.appendChild(duration_display);
          let vod_position_display = ele();
          info_display_cont.appendChild(vod_position_display);

      let download_btn = ele();
      options_cont.appendChild(download_btn);
      a(download_btn, [['class', 'gen_btn tvd_dl_primary_cta']]);
      inlineStyler(download_btn, `{width:fit-content; min-width:220px; justify-self:center;}`);
      download_btn.textContent = "Stop and Save Progress";
      if (actor && rect && typeof rect.top === 'number') {
        let offset = cont.getBoundingClientRect().top - rect.top;
        inlineStyler(cont, `{transform:translate(0px,-${offset}px);}`);
      }
  return { status_bar, options_cont,cont,download_btn,file_size_display,vod_position_display,duration_display,section_downloading_display };
}



async function buildDownloadVODUI(params){
  var { fragments, source, filename, start_in, is_mp4, init_uri, container_elm, valid_resolutions, video_elm, is_inline, slider_id, onDownloadStateChange } = params;

  var resolutions = valid_resolutions?.length
    ? valid_resolutions
    : await requestFromBackground({ cmd: 'getValidResolutions', params: { source } });
  if (!is_inline) {
    var ext_dl_notif = document.getElementById('ext_dl_notif');
    var ext_download_cont = document.getElementById('ext_download_cont');
    if(ext_dl_notif){ext_dl_notif.remove()}
    if(ext_download_cont){ext_download_cont.remove()}
  }

  if(!fragments?.length){
    var playlist = await requestFromBackground({
      cmd: "getTwitchOrKickManifest",
      params: {source},
    });
    fragments = playlist?.data?.fragments || [];
    is_mp4 = playlist?.is_mp4 || playlist?.data?.is_mp4;
    init_uri = playlist?.data?.init_uri || (is_mp4 ? 'init-0.mp4' : null);
  }
  var total_duration = fragments?.length ? fragments.map(r => r.dur).reduce((a, b) => a + b, 0) : 0;
  var download_view_holder = container_elm || document.getElementById('download_view_holder');
  if (!download_view_holder || !download_view_holder.isConnected) return;
  if (is_inline) download_view_holder.innerHTML = '';

  let cont = ele();
  download_view_holder.appendChild(cont);

  let resolutions_cont = ele();
  cont.appendChild(resolutions_cont);
  inlineStyler(resolutions_cont, `{display:flex; flex-wrap:wrap; align-items:center; gap:8px; font-weight:600; font-size:12.5px;}`);
  resolutions_cont.innerHTML = `<div>Quality</div>`;

    let incoming_resolution = /(?<=\/)[\w-_]+(?=\/[\w\d-]+\.m3u8)/.exec(source)?.[0] || params?.resolution;
    let resolutionList = resolutions?.length ? resolutions : [{ name: incoming_resolution || 'source', source: source }];
    let resolutions_opt = ele('select');
    resolutions_cont.appendChild(resolutions_opt);
    a(resolutions_opt,[['id', is_inline ? 'tvd_local_resolutions_opt' : 'resolutions_opt']]);

    let selection_dur_badge = ele();
    a(selection_dur_badge, [['id', is_inline ? 'tvd_local_selection_dur_badge' : 'tvd_selection_dur_badge']]);
    inlineStyler(selection_dur_badge, `{margin-left:auto; padding:4px 10px; border-radius:999px; background:${main_app_colors()?.edge}1a; color:${main_app_colors()?.edge}; font-size:11.5px; font-weight:600; font-variant-numeric:tabular-nums;}`);
    selection_dur_badge.textContent = `Selected: ${parseTimeOffset(total_duration)}`;
    resolutions_cont.appendChild(selection_dur_badge);

    resolutionList.forEach(t => {
      let type = ele('option');
      a(type, [['value', t.name]]);
      resolutions_opt.appendChild(type);
      type.textContent = t.name == 'chunked' ? 'source' : t.name;
      if(t.name == incoming_resolution || (t.name == 'chunked' && incoming_resolution == 'source')){
        type.selected = true;
      }
    });

    let activeSource = source;
    let activeFragments = fragments;
    let activeIsMp4 = is_mp4;
    let activeInitUri = init_uri;
    let pendingResSwitch = null;

    resolutions_opt.addEventListener('change', () => {
      const selectedName = resolutions_opt.value;
      const chosen = resolutionList.find(r => r.name == selectedName);
      if (!chosen?.source || chosen.source === activeSource) return;
      pendingResSwitch = (async () => {
        const nextPlaylist = await requestFromBackground({
          cmd: "getTwitchOrKickManifest",
          params: { source: chosen.source },
        });
        if (nextPlaylist?.data?.fragments?.length) {
          activeSource = chosen.source;
          activeFragments = nextPlaylist.data.fragments;
          activeIsMp4 = nextPlaylist.is_mp4 || nextPlaylist.data.is_mp4;
          activeInitUri = nextPlaylist.data.init_uri || (activeIsMp4 ? 'init-0.mp4' : null);
        }
      })();
    });

  let options_cont = ele();
  cont.appendChild(options_cont);

    addBuffer({ parent_elm: options_cont, height: 8, });

    let opt_display_text = ele();
    inlineStyler(opt_display_text, `{font-size:12.5px; text-align:left; font-weight:500; line-height:1.45;}`);
    options_cont.appendChild(opt_display_text);
    let safeChName = escapeHtml(params?.channel_login || 'stream');
    opt_display_text.innerHTML = `<span>Select start and end time of&nbsp;</span><span style="color:${main_app_colors()?.edge}; font-weight:600;">${safeChName}</span><span>&nbsp;to download${is_inline ? ' directly here' : ''}.</span>`;

    let start_end_cont = ele();
    inlineStyler((start_end_cont), `{display:flex; flex-wrap:wrap; text-align:left; font-size:11.5px; opacity:0.70; margin-top:2px;}`);
    options_cont.appendChild(start_end_cont);
    start_end_cont.textContent = `Drag handles or click the time boxes below to type exact timestamps.`;

    let quickRow = null;
    if (is_inline && video_elm && total_duration > 30) {
      quickRow = ele();
      a(quickRow, [['class', 'tvd_dl_quick_row']]);
      options_cont.appendChild(quickRow);
    }

  let slider_container = ele();
  cont.appendChild(slider_container);
  addBuffer({parent_elm:options_cont, height: 10});

  let instruction_warning_cont = ele();
  cont.appendChild(instruction_warning_cont);

  let chunked_dl_warning = ele();
  inlineStyler(chunked_dl_warning, `{width:54%;}`);
  instruction_warning_cont.appendChild(chunked_dl_warning);

  let full_dl_warning = ele();
  instruction_warning_cont.appendChild(full_dl_warning);
  inlineStyler(full_dl_warning, `{font-size:11.5px; opacity:0.75; padding: 4px 0; text-align:left; width:fit-content;}`);

  let dl_option_cont = ele();
  cont.appendChild(dl_option_cont);
  inlineStyler(dl_option_cont, `{display:flex; flex-wrap:wrap; gap:10px; justify-content:center; margin-top:4px;}`);

  const supportsSavePicker = !navigator.brave && typeof window.showSaveFilePicker === 'function';
  let dl_chunked = ele();
  dl_chunked.textContent = is_inline
    ? (supportsSavePicker ? `Download in Parts` : `Download Video`)
    : `Download as Multiple 1gb Files`;
  dl_option_cont.appendChild(dl_chunked);
  a(dl_chunked, [['class', is_inline ? 'gen_btn tvd_dl_primary_cta' : 'gen_btn']]);
  if (is_inline) {
    inlineStyler(dl_chunked, `{min-width:${supportsSavePicker ? '44%' : '210px'};}`);
  } else {
    inlineStyler(dl_chunked, `{text-align:center; font-size:13px; font-weight:600; cursor:pointer; background:linear-gradient(135deg, #1d54db, #0e38a8); color:#ffffff; padding:9px 18px; border-radius:9px; border:none; box-shadow:0 3px 12px rgba(14, 56, 168, 0.26);${supportsSavePicker ? 'min-width:44%; margin-right:auto;' : 'width:fit-content; margin:auto;'}}`);
  }

  const getSelectedRange = () => {
    let slider_values = Array.from(cont.getElementsByClassName('vid_time_display') || []).map(r => getTimeValueFromInputString(r.value));
    let end = Math.max(...slider_values);
    let start = Math.min(...slider_values);
    return { start, end };
  };
  const getSelectedResolution = () => resolutions_opt?.value;

  dl_chunked.addEventListener('click', async () => {
    if (pendingResSwitch) await pendingResSwitch;
    let { start, end } = getSelectedRange();
    downloadAsChunkedFiles({
      ...params,
      ...{
        source: activeSource,
        is_mp4: activeIsMp4,
        init_uri: activeInitUri,
        fragments: activeFragments,
        parent_elm: download_view_holder,
        start_offset: start,
        end_offset: end ? end : (end + 11),
        opt_cont: cont,
        getSelectedResolution,
        onDownloadStateChange,
      }
    });
  });

  if(supportsSavePicker){
    let dl_full_btn = ele();
    dl_full_btn.textContent = is_inline ? `Save as Single File` : `Download as One File`;
    dl_option_cont.appendChild(dl_full_btn);
    a(dl_full_btn, [['class', is_inline ? 'gen_btn tvd_dl_secondary_cta' : 'gen_btn']]);
    if (is_inline) {
      inlineStyler(dl_full_btn, `{min-width:44%;}`);
    } else {
      inlineStyler(dl_full_btn, `{text-align:center; font-size:13px; font-weight:600; cursor:pointer; background:linear-gradient(135deg, #1d54db, #0e38a8); color:#ffffff; padding:9px 18px; border-radius:9px; border:none; box-shadow:0 3px 12px rgba(14, 56, 168, 0.26); min-width:44%; margin-left:auto;}`);
    }

    inlineStyler(instruction_warning_cont, `{display:flex; flex-wrap:wrap;}`);
    inlineStyler(full_dl_warning, `{width:100%;}`);
    full_dl_warning.textContent = `Keep this tab open while downloading a single large file.`;

    dl_full_btn.addEventListener('click', async () => {
      if (pendingResSwitch) await pendingResSwitch;
      let { start, end } = getSelectedRange();
      downloadFullSelection({
        ...params,
        ...{
          source: activeSource,
          is_mp4: activeIsMp4,
          init_uri: activeInitUri,
          fragments: activeFragments,
          parent_elm: download_view_holder,
          start_offset: start,
          end_offset: end ? end : (end + 11),
          opt_cont: cont,
          warn: true,
          getSelectedResolution,
          onDownloadStateChange,
        }
      });
    });
  } else if (is_inline) {
    let hint = ele();
    a(hint, [['class', 'tvd_dl_hint']]);
    hint.textContent = 'Saves directly to Downloads · >1 GB auto-splits into parts';
    cont.appendChild(hint);
  }

  let running_time = 0;
  var available_fragments = fragments.map((p) => {
    let current_time = running_time;
    running_time += p.dur;
    let ceilDur = Math.ceil(p.dur);
    let seconds = new Array(ceilDur);
    for (let s = 0; s < ceilDur; s++) seconds[s] = current_time + s;
    return {
      ...p,
      current_time,
      seconds,
    };
  });
  let last_time = available_fragments.length ? available_fragments[available_fragments.length - 1].current_time : 0;
  for (let i = 0; i < available_fragments.length; i++) {
    available_fragments[i].percent = last_time > 0 ? (available_fragments[i].current_time / last_time) : 0;
  }

  var video_progress_controls_cont = buildPlayerOptionsContainer({
    parent_elm: slider_container,
    width: "100%",
    height: 98,
    id: is_inline ? "tvd_local_progress_controls_cont" : "video_progress_controls_cont",
    background: "transparent",
  });

  var video_progress_params = {
    id: slider_id || "progress",
    parent_elm: video_progress_controls_cont.cont,
    bar_height: 8,
    display_width: 82,
    display_height: 22,
    display_font_size: 11,
    display_key: "current_time",
    available_fragments: available_fragments,
    balls: [
      { height: 28, width: 22 },
      { height: 28, width: 22 },
    ],
    valueToDisplay: parseTimeOffset,
    displayToValue: getTimeValueFromInputString,
  };

  var sliderControls = buildVideoProgressBar(video_progress_params);
  const updateSelectionDurationBadge = () => {
    let vals = Array.from(cont.getElementsByClassName('vid_time_display') || []).map(r => getTimeValueFromInputString(r.value));
    if (vals.length >= 2) {
      let diff = Math.max(0, Math.max(...vals) - Math.min(...vals));
      selection_dur_badge.textContent = `Selected: ${parseTimeOffset(diff)}`;
    }
  };
  slider_container.addEventListener('tvd-range-change', updateSelectionDurationBadge);
  updateSelectionDurationBadge();

  if (quickRow && sliderControls?.setRangeSeconds) {
    const addQuickPill = (label, fn) => {
      let b = ele('button');
      a(b, [['type', 'button'], ['class', 'tvd_dl_quick_btn']]);
      b.textContent = label;
      b.addEventListener('click', fn);
      quickRow.appendChild(b);
    };
    addQuickPill('Start = Now', () => {
      let t = Math.floor(video_elm?.currentTime || 0);
      sliderControls.setRangeSeconds(t, null);
      updateSelectionDurationBadge();
    });
    addQuickPill('End = Now', () => {
      let t = Math.max(10, Math.floor(video_elm?.currentTime || 0));
      sliderControls.setRangeSeconds(null, t);
      updateSelectionDurationBadge();
    });
    addQuickPill('±2m Around Now', () => {
      let t = Math.floor(video_elm?.currentTime || 0);
      sliderControls.setRangeSeconds(Math.max(0, t - 120), Math.min(Math.floor(total_duration), t + 120));
      updateSelectionDurationBadge();
    });
    addQuickPill('Full VOD', () => {
      sliderControls.setRangeSeconds(0, Math.floor(total_duration));
      updateSelectionDurationBadge();
    });
  }
}

async function openLocalDownloadPanel(params) {
  if (document.fullscreenElement) {
    try { await document.exitFullscreen(); } catch (e) {}
  }
  let existing = gi(document, 'tvd_local_dl_cont');
  if (existing && window._tvdLocalDlActive) {
    existing.style.setProperty('z-index', `${topZIndexer()}`, 'important');
    return;
  }
  if (existing) existing.remove();

  let refRect = params?.ref_rect;
  let estW = 510;
  let leftPos = refRect ? Math.round(refRect.left + Math.max(16, (refRect.width - estW) / 2)) : Math.round((window.innerWidth - estW) / 2);
  let topPos = refRect ? Math.round(refRect.top + 36) : 72;
  leftPos = Math.min(Math.max(12, leftPos), Math.max(12, window.innerWidth - estW - 16));
  topPos = Math.min(Math.max(16, topPos), Math.max(16, window.innerHeight - 360));

  let cancelActiveDownload = null;
  let dlCont = buildContainer({
    ...uiSettings(),
    top: topPos,
    left: leftPos,
    container_id: 'tvd_local_dl_cont',
    header_height: 22,
    close_btn_px: 15,
    parent_elm: document.body,
    movable_footer: false,
    close_action: () => {
      if (typeof cancelActiveDownload === 'function') {
        try { cancelActiveDownload(true); } catch (e) {}
      }
      window._tvdLocalDlActive = false;
      dlCont.cont.remove();
    },
  });

  let hdrLabel = gi(document, 'tvd_local_dl_cont_top_label');
  if (hdrLabel) {
    hdrLabel.textContent = 'Local Download';
    inlineStyler(hdrLabel, `{text-align:center; font-size:10.5px; font-weight:600; opacity:0.78; letter-spacing:0.02em;}`);
  }

  dlCont.menu_body.innerHTML = `<div style="padding:18px 8px; text-align:center; font-size:12px; opacity:0.72;">Loading stream timeline…</div>`;
  keepContInBoundary(dlCont);

  await buildDownloadVODUI({
    ...params,
    start_in: 'downloads',
    container_elm: dlCont.menu_body,
    is_inline: true,
    slider_id: 'tvd_local_progress',
    onDownloadStateChange: (active, cancelFn) => {
      window._tvdLocalDlActive = !!active;
      cancelActiveDownload = active ? cancelFn : null;
      if (hdrLabel) {
        hdrLabel.textContent = active ? 'Local Download · Downloading…' : 'Local Download';
      }
    },
  });
  keepContInBoundary(dlCont);
}


function trimFragmentListByOffsets(params){
  var { fragments,start_offset,end_offset } = params;
  var current_offset = 0;
  var mapped = (fragments || []).map(r => {
    current_offset = (current_offset + r.dur);
    return {
      ...r,
      ...{ offset: (current_offset - r.dur) }
    }
  });
  var with_offsets = mapped.filter(r => r.offset >= start_offset && r.offset <= end_offset);
  if (!with_offsets.length && mapped.length) {
    with_offsets = mapped.filter(r => (r.offset + r.dur) > start_offset && r.offset <= end_offset);
  }
  return with_offsets;
}

var funct = {
    awsDateTime:awsDateTime,
    parseTimeOffset:parseTimeOffset,
}
function buildFilenameFromSettings(params){
    var {filename_options}=params;
    let filename_arr = filename_options.map(r=>{
        return r.separator ? r.separator :
            r.fn ? funct[r.fn](params[r.key])
            : params[r.key]
    });
    return filename_arr?.length ? filename_arr.reduce((a,b)=>a+b) : '';
}




//Full Download
async function downloadFullSelection(params) {
  var { fragments, source, filename, start_in,start_offset,end_offset,opt_cont,is_mp4,init_uri } = params;
  inlineStyler(opt_cont, `{display:none;}`);
  var fragments = trimFragmentListByOffsets(params);
  var vod_info = getInfoFromM3u8Link(params);
  let tvd_filetype_setting = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_filetype_setting'} });
  var isAudioOnly = vod_info.resolution == 'audio_only';
  var file_type = isAudioOnly ? (is_mp4 ? 'm4a' : 'wav') : is_mp4 ? 'mp4' : tvd_filetype_setting ? tvd_filetype_setting : 'ts';
  var mime_type = isAudioOnly ? (is_mp4 ? 'audio/mp4' : 'audio/wave') : is_mp4 ? 'video/mp4' : 'video/MP2T';
  // console.log({ mime_type });
  // console.log(fragments);
  var filename_options = await buildFileFormatOptions();
  let selected_resolution = params?.getSelectedResolution?.() || Array.from(tn(document.getElementById('resolutions_opt'), 'option') || []).filter(ss => ss.selected)?.[0]?.value;
  let file_name_info = {
    channel_login: vod_info?.channel_login || params?.channel_login,
    start_time: fragments?.[0]?.offset,
    end_time: fragments?.at(-1)?.offset+fragments?.at(-1)?.dur,
    timestamp: vod_info?.timestamp || params?.timestamp,
    dateString: vod_info?.timestamp || params?.timestamp,
    resolution: selected_resolution || vod_info?.resolution,
    filename_options: filename_options?.filter(r => r.include === true),
  };
  let file_name = sanitizeDownloadFilename(buildFilenameFromSettings({ ...file_name_info }));
  var appended_filename = `${file_name}.${file_type}`;

  const newHandle = await window.showSaveFilePicker({
    types: [
      {
        description: 'mpeg transport stream',
        accept: {
          [mime_type]: ['.ts','.mp4','.mkv','.m4v','.m4a','.wav'],
        },
      },
    ],
    startIn:(start_in || "downloads"),
    suggestedName: appended_filename || '',
  });
  const writableStream = await newHandle.createWritable({mode:"siloed"});
  is_downloading_full = true;
  requestWakeLock();
  var bytes = 0;
  var trackTimescales = null;
  var fmp4State = null;
  if (is_mp4) {
    let initUrl = resolveSegmentUrl(source, init_uri || 'init-0.mp4');
    let initRes = initUrl ? await requestFromBackground({ cmd: 'getDownloadableArrayBuffer', params: { url: initUrl } }) : null;
    let initBuf = extractBufferFromResponse(initRes);
    if (initBuf?.byteLength) {
      trackTimescales = parseFmp4TrackTimescales(initBuf);
      fmp4State = { baseTimeSec: null, trackOffsets: new Map(), seqNum: 1 };
      await writableStream.write({
        type: "write",
        data: initBuf,
        position: 0,
        size: 0,
      });
      bytes = initBuf.byteLength;
    }
  }
  var { status_bar, options_cont, cont, download_btn,file_size_display,vod_position_display,duration_display,section_downloading_display } = buildDownloadStatusUI(params);
  var end_download = false;
  var error_occured = false;
  section_downloading_display.textContent = `Downloading ${parseTimeOffset(fragments?.[0]?.offset)} → ${parseTimeOffset(fragments?.at(-1)?.offset + fragments?.at(-1)?.dur)} (${fragments.length} segments)`;

  const pipeline = createSegmentPipeline(source, fragments, 6);
  pipeline.prime(0);
  const startedAt = Date.now();
  let abortFull = () => {
    end_download = true;
    pipeline.cancel();
  };
  params?.onDownloadStateChange?.(true, abortFull);

  download_btn.addEventListener('click', () => {
    download_btn.remove();
    status_bar.textContent = `Finalizing file…`;
    abortFull();
  });
  var total_duration_saved = 0;
  for (let i = 0; i < fragments?.length; i++) {
    try{
      if (document.hidden && tab_inactive_start != 0) {
        let tab_inactive_seconds = ((new Date().getTime() - tab_inactive_start) / 1000);
        if(tab_inactive_seconds >= 120){
          error_occured = true;
          pipeline.cancel();
          break;
        }
      }
      if (end_download === true) { break; }
      let buffer = await pipeline.next(i);
      if (end_download === true) { break; }
      if(buffer?.byteLength){
        if (is_mp4 && fmp4State) {
          rebaseFmp4Segment(buffer, trackTimescales, fmp4State);
        }
        await writableStream.write({
          type: "write",
          data: buffer,
          position: bytes,
          size: bytes,
        });
        bytes += buffer.byteLength;
        total_duration_saved += fragments[i].dur;
        buffer = null;
      }

      let perc_complete = nthFloat((((i + 1) / fragments.length) * 100), 1, 'round');
      let elapsedSec = Math.max(0.25, (Date.now() - startedAt) / 1000);
      let mbPerSec = (bytes / 1048576) / elapsedSec;
      let etaSec = (i + 1) > 0 ? (elapsedSec / (i + 1)) * (fragments.length - (i + 1)) : 0;
      let etaStr = formatDownloadEta(etaSec);
      status_bar.textContent = `${perc_complete}%  ·  ${i + 1}/${fragments.length}  ·  ${mbPerSec.toFixed(1)} MB/s${etaStr ? '  ·  ' + etaStr : ''}`;
      inlineStyler(status_bar, `{width:100%; background: linear-gradient(90deg, #0b2c87 ${Math.max(0, perc_complete - 1)}%, #1d54db ${perc_complete}%, rgba(29,84,219,0.14) ${Math.min(100, perc_complete + 0.5)}%, rgba(29,84,219,0.14) 100%);}`);

      let mb_saved = nthFloat((bytes / 1048576), 2, 'round');
      file_size_display.textContent = `Size: ${mb_saved >= 1024 ? (mb_saved / 1024).toFixed(2) + ' GB' : mb_saved + ' MB'}`;
      duration_display.textContent = `Saved: ${parseTimeOffset(total_duration_saved)}`;
      vod_position_display.textContent = `Position: ${parseTimeOffset(fragments[i].offset)}`;
      download_btn.textContent = `Stop and Save Progress`;
    }catch(err){
      error_occured = true;
      pipeline.cancel();
      status_bar.textContent = `Error Occured`;
      download_btn.textContent = `Error Occured - ${parseTimeOffset(total_duration_saved)}`;
      break;
    }
  }
  pipeline.cancel();
  if (error_occured === false) {
    status_bar.textContent = `Finalizing file…`;
  }
  if(error_occured === true){
    status_bar.textContent = `Error occured — finalizing ${parseTimeOffset(total_duration_saved)}…`;
  }
  await writableStream.close();
  if (error_occured === false) {
    status_bar.textContent = `Download complete`;
  }
  if(error_occured === true){
    status_bar.textContent = `Saved partial download (${parseTimeOffset(total_duration_saved)})`;
    await delay(6000);
  }
  await delay(1200);
  cont.remove();
  is_downloading_full = false;
  params?.onDownloadStateChange?.(false, null);
  releaseWakeLock();
  inlineStyler(opt_cont, `{display:block;}`);
}



// CHUNKED DOWNLOAD
async function downloadAsChunkedFiles(params){
  var { fragments, source, filename, start_in,start_offset,end_offset,opt_cont,is_mp4,init_uri } = params;
  if(document.getElementById('warning_container')){
    document.getElementById('warning_container').remove();
  }
  inlineStyler(opt_cont, `{display:none;}`);
  var fragments = trimFragmentListByOffsets(params);
  var vod_info = getInfoFromM3u8Link(params);
  var { status_bar, options_cont, cont, download_btn,file_size_display,vod_position_display,duration_display,section_downloading_display } = buildDownloadStatusUI(params);
  duration_display.remove();
  var end_download = false;
  var time_position_start = fragments?.[0]?.offset;
  var time_position_end = fragments?.[0]?.offset;
  var frags_downloaded = 0;
  var bytes_saved = 0;
  var total_bytes_all = 0;
  var file = [];
  var initBytes = null;
  var trackTimescales = null;
  var fmp4State = null;
  if (is_mp4) {
    let initUrl = resolveSegmentUrl(source, init_uri || 'init-0.mp4');
    let initRes = initUrl ? await requestFromBackground({ cmd: 'getDownloadableArrayBuffer', params: { url: initUrl } }) : null;
    let initBuf = extractBufferFromResponse(initRes);
    if (initBuf?.byteLength) {
      initBytes = new Uint8Array(initBuf);
      trackTimescales = parseFmp4TrackTimescales(initBuf);
      fmp4State = { baseTimeSec: null, trackOffsets: new Map(), seqNum: 1 };
    }
  }
  section_downloading_display.textContent = `Downloading ${parseTimeOffset(fragments?.[0]?.offset)} → ${parseTimeOffset(fragments?.at(-1)?.offset + fragments?.at(-1)?.dur)} (${fragments.length} segments)`;

  const pipeline = createSegmentPipeline(source, fragments, 6);
  pipeline.prime(0);
  const startedAt = Date.now();
  let discardOnAbort = false;
  let abortChunked = (discard) => {
    if (discard) discardOnAbort = true;
    end_download = true;
    pipeline.cancel();
  };
  params?.onDownloadStateChange?.(true, abortChunked);

  download_btn.addEventListener('click', () => {
    download_btn.remove();
    status_bar.textContent = `Saving downloaded progress…`;
    abortChunked(false);
  });

  var filename_options = await buildFileFormatOptions();

  let tvd_filetype_setting = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_filetype_setting'} });
  let selected_resolution = params?.getSelectedResolution?.() || Array.from(tn(document.getElementById('resolutions_opt'), 'option') || []).filter(ss => ss.selected)?.[0]?.value;
  var isAudioOnly = vod_info.resolution == 'audio_only';
  var chunkMime = isAudioOnly ? (is_mp4 ? 'audio/mp4' : 'audio/vnd.wave;codec=0') : (is_mp4 ? 'video/mp4' : 'video/MP2T');
  var chunkExt = isAudioOnly ? (is_mp4 ? 'm4a' : 'wav') : (is_mp4 ? 'mp4' : (tvd_filetype_setting ? tvd_filetype_setting : 'ts'));
  let file_name_info = {
    channel_login: vod_info?.channel_login || params?.channel_login,
    start_time: fragments?.[0]?.offset,
    end_time: fragments?.at(-1)?.offset + fragments?.at(-1)?.dur,
    timestamp: vod_info?.timestamp || params?.timestamp,
    dateString: vod_info?.timestamp || params?.timestamp,
    resolution: selected_resolution || vod_info?.resolution,
    filename_options: filename_options?.filter(r => r.include === true),
  };

  for (let i = 0; i < fragments?.length; i++){
    if(end_download === true){
      break;
    }
    try{
      let buffer = await pipeline.next(i);
      if (end_download === true) { break; }
      if (!buffer?.byteLength) continue;
      if (is_mp4 && initBytes && file.length === 0) {
        file.push(initBytes);
        bytes_saved += initBytes.byteLength;
      }
      if (is_mp4 && fmp4State) {
        rebaseFmp4Segment(buffer, trackTimescales, fmp4State);
      }
      bytes_saved += buffer.byteLength;
      total_bytes_all += buffer.byteLength;
      file.push(buffer);
      time_position_end = (fragments[i].offset + fragments[i].dur);

      let perc_downloaded = nthFloat((((frags_downloaded) / fragments.length) * 100), 1, 'round');
      let perc_complete = nthFloat((((i + 1) / fragments.length) * 100), 1, 'round');
      let elapsedSec = Math.max(0.25, (Date.now() - startedAt) / 1000);
      let mbPerSec = (total_bytes_all / 1048576) / elapsedSec;
      let etaSec = (i + 1) > 0 ? (elapsedSec / (i + 1)) * (fragments.length - (i + 1)) : 0;
      let etaStr = formatDownloadEta(etaSec);
      status_bar.textContent = `${perc_complete}%  ·  ${i + 1}/${fragments.length}  ·  ${mbPerSec.toFixed(1)} MB/s${etaStr ? '  ·  ' + etaStr : ''}`;
      inlineStyler(status_bar, `{width:100%; background: linear-gradient(90deg, ${perc_downloaded ? '#16a34a ' + perc_downloaded + '%,' : ''} #0b2c87 ${Math.max(0, perc_complete - 1)}%, #1d54db ${perc_complete}%, rgba(29,84,219,0.14) ${Math.min(100, perc_complete + 0.5)}%, rgba(29,84,219,0.14) 100%);}`);

      let mb_saved = nthFloat((bytes_saved / 1048576), 2, 'round');
      file_size_display.textContent = `Part Size: ${mb_saved >= 1024 ? (mb_saved / 1024).toFixed(2) + ' GB' : mb_saved + ' MB'}`;
      vod_position_display.textContent = `Position: ${parseTimeOffset(fragments[i].offset)}`;
      download_btn.textContent = `Stop and Save Progress`;

      if(bytes_saved >= 1000000000){ // ~954 MiB chunk cap
        let blob_dl = new Blob(file, { type: chunkMime });
        let link = document.createElement('a');
        let blobUrl = window.URL.createObjectURL(blob_dl);
        link.href = blobUrl;
        let f = sanitizeDownloadFilename(buildFilenameFromSettings({ ...file_name_info, ...{ start_time: time_position_start, end_time: (fragments[i].offset + fragments[i].dur) } }));
        link.download = `${f}.${chunkExt}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
        await delay(900);
        time_position_start = (fragments[i].offset + fragments[i].dur);
        bytes_saved = 0;
        file = [];
        if (is_mp4 && initBytes) {
          fmp4State = { baseTimeSec: null, trackOffsets: new Map(), seqNum: 1 };
        }
        frags_downloaded = i + 1;
      }
    }catch(err){
      // continue on isolated error
    }
  }
  pipeline.cancel();
  if(file.length && !discardOnAbort){
    let blob_dl = new Blob(file, { type: chunkMime });
    let link = document.createElement('a');
    let blobUrl = window.URL.createObjectURL(blob_dl);
    link.href = blobUrl;
    let f = sanitizeDownloadFilename(buildFilenameFromSettings({ ...file_name_info, ...{ start_time: time_position_start, end_time: (time_position_end) } }));
    link.download = `${f}.${chunkExt}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    file = [];
  } else {
    file = [];
  }
  params?.onDownloadStateChange?.(false, null);
  if (discardOnAbort || !cont.isConnected) return;
  status_bar.textContent = `Download complete`;
  inlineStyler(status_bar, `{width:100%; background: linear-gradient(90deg, #15803d 0%, #16a34a 100%); border-color:#15803d;}`);
  if (download_btn && download_btn.isConnected) download_btn.remove();
  let done_btn = ele();
  a(done_btn, [['class', 'gen_btn tvd_dl_primary_cta']]);
  inlineStyler(done_btn, `{width:fit-content; min-width:200px; justify-self:center;}`);
  done_btn.textContent = 'Download Another Clip';
  done_btn.addEventListener('click', () => {
    cont.remove();
    inlineStyler(opt_cont, `{display:block;}`);
  });
  options_cont.appendChild(done_btn);
}
async function downloadBuffer(params) {

}



















  function customPlayerControls() {
    var ball = gi(document, "player_vid_control_ball_0");
    ball.innerHTML = svgs.play;
    ball.addEventListener("mouseup", () => {
      var val = gi(document, "player_vid_control_time_0").value;
      if (val) {
        tn(video_viewer_cont.menu_body, "video")[0].currentTime =
          getTimeValueFromInputString(val);
      }
      // console.log(val);
    });
  }
  // customPlayerControls();
