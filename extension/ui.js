






const _tvdScanProgressListeners = new Map();
if (!window._tvdScanMsgBound && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
  window._tvdScanMsgBound = true;
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.cmd === 'tvdHiddenScanProgress' && msg.scanId) {
      let cb = _tvdScanProgressListeners.get(msg.scanId);
      if (typeof cb === 'function') {
        try { cb(msg); } catch (e) {}
      }
    }
  });
}

function createHiddenScanPill(params) {
  let { left = 40, top = 40, initialText = 'Scanning hidden VOD…', onCancel } = params || {};
  let pill = ele();
  a(pill, [['class', 'tvd_scan_pill']]);
  let clampedLeft = Math.min(Math.max(10, Math.round(left)), Math.max(10, window.innerWidth - 290));
  let clampedTop = Math.min(Math.max(10, Math.round(top)), Math.max(10, window.innerHeight - 44));
  inlineStyler(pill, `{top:${clampedTop}px; left:${clampedLeft}px; z-index:${topZIndexer()};}`);

  let dot = ele('span');
  a(dot, [['class', 'tvd_radar_dot']]);
  let textEl = ele('span');
  a(textEl, [['class', 'tvd_scan_text']]);
  textEl.textContent = initialText;

  pill.appendChild(dot);
  pill.appendChild(textEl);

  if (typeof onCancel === 'function') {
    let cancelBtn = ele('button');
    a(cancelBtn, [['type', 'button'], ['class', 'tvd_scan_cancel'], ['title', 'Cancel scan']]);
    cancelBtn.textContent = '×';
    cancelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onCancel();
    });
    pill.appendChild(cancelBtn);
  }

  document.body.appendChild(pill);
  return {
    el: pill,
    setText: (t) => { if (textEl) textEl.textContent = t; },
    setFound: (t) => {
      pill.classList.add('tvd_scan_found');
      if (textEl) textEl.textContent = t || 'Recovered!';
    },
    remove: () => { if (pill && pill.parentElement) pill.remove(); },
  };
}

function _tvdFindNavSearchRect() {
  let nav = document.querySelector('nav[data-a-target="top-nav-container"]') || document.getElementsByTagName("nav")?.[0];
  let searchEl = null;
  let maxSearchW = Math.min(600, Math.max(320, window.innerWidth * 0.52));
  let searchInput = (nav || document).querySelector('input[type="search"], input[role="combobox"], [data-a-target="nav-search-box"] input');
  if (searchInput) {
    let ir = searchInput.getBoundingClientRect();
    if (ir && ir.width > 0 && ir.height > 0 && (!nav || nav.contains(searchInput))) {
      searchEl = searchInput;
      let cur = searchInput.parentElement;
      while (cur && cur !== nav && cur !== document.body) {
        let r = cur.getBoundingClientRect();
        if (r.width > maxSearchW || r.height > 54) break;
        if (r.width >= ir.width && r.height >= 26) {
          searchEl = cur;
        }
        cur = cur.parentElement;
      }
    }
  }
  if (!searchEl) {
    let fallback = document.querySelector('[data-a-target="nav-search-box"]') || nav?.querySelector('.top-nav__search-container');
    if (fallback) {
      let fr = fallback.getBoundingClientRect();
      if (fr.width > 0 && fr.width <= maxSearchW && fr.height > 0 && fr.height <= 60) {
        searchEl = fallback;
      }
    }
  }
  if (!searchEl) return null;
  let rect = searchEl.getBoundingClientRect();
  return rect && rect.width > 0 && rect.height > 0 ? rect : null;
}

function _tvdRectsOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function _tvdApplyInitBtnPosition(cont, saved_position) {
  if (!cont || !cont.isConnected || cont.classList.contains('tvd_dragging')) return;
  let contRect = cont.getBoundingClientRect();
  let btnW = contRect.width || 30;
  let btnH = contRect.height || 30;
  let searchRect = _tvdFindNavSearchRect();

  if (saved_position && saved_position.top !== undefined && saved_position.left !== undefined && saved_position.top >= 100) {
    let sTop = Math.min(Math.max(100, saved_position.top), Math.max(100, window.innerHeight - btnH - 8));
    let sLeft = Math.min(Math.max(8, saved_position.left), Math.max(8, window.innerWidth - btnW - 8));
    let candidate = { left: sLeft, top: sTop, right: sLeft + btnW, bottom: sTop + btnH };
    let paddedSearch = searchRect ? { left: searchRect.left - 6, top: searchRect.top - 6, right: searchRect.right + 6, bottom: searchRect.bottom + 6 } : null;
    if (!paddedSearch || !_tvdRectsOverlap(candidate, paddedSearch)) {
      cont.dataset.tvdUserDragged = '1';
      let rTop = Math.round(sTop);
      let rLeft = Math.round(sLeft);
      if (cont._tvdLastTop !== rTop || cont._tvdLastLeft !== rLeft) {
        cont._tvdLastTop = rTop;
        cont._tvdLastLeft = rLeft;
        inlineStyler(cont, `{top:${rTop}px; left:${rLeft}px;}`);
      }
      return;
    }
  }

  if (cont.dataset.tvdUserDragged === '1') {
    if (searchRect) {
      let paddedSearch = { left: searchRect.left - 6, top: searchRect.top - 6, right: searchRect.right + 6, bottom: searchRect.bottom + 6 };
      if (!_tvdRectsOverlap(contRect, paddedSearch)) return;
      delete cont.dataset.tvdUserDragged;
    } else {
      return;
    }
  }

  let targetLeft = searchRect ? Math.max(8, Math.round(searchRect.left - btnW - 10)) : 50;
  let targetTop = searchRect ? Math.max(2, Math.round(searchRect.top + (searchRect.height - btnH) / 2)) : 9;
  if (cont._tvdLastTop !== targetTop || cont._tvdLastLeft !== targetLeft) {
    cont._tvdLastTop = targetTop;
    cont._tvdLastLeft = targetLeft;
    inlineStyler(cont, `{top:${targetTop}px; left:${targetLeft}px;}`);
  }
}

async function addInitTVDBtn() {
  if (window._tvdInitPosCleanup) {
    window._tvdInitPosCleanup();
    window._tvdInitPosCleanup = null;
  }
  if (gi(document, "init_tvd_program_btn")) {gi(document, "init_tvd_program_btn").remove();}
  let main_btn_settings = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvb_btn_dimensions' } });
  let scale = main_btn_settings ? (parseFloat(main_btn_settings) / 10) : 1;
  let btn_border = {
    top: Math.max(3, Math.round(scale * 4)),
    left: Math.max(3, Math.round(scale * 4)),
    right: Math.max(3, Math.round(scale * 4)),
    bottom: Math.max(3, Math.round(scale * 4)),
    size: Math.max(12, Math.round(scale * 22))
  };
  let search_rect = _tvdFindNavSearchRect();
  let estW = btn_border.left + btn_border.size + btn_border.right;
  let estH = btn_border.top + btn_border.size + btn_border.bottom;
  let initialLeft = search_rect ? Math.max(8, Math.round(search_rect.left - estW - 10)) : 50;
  let initialTop = search_rect ? Math.max(2, Math.round(search_rect.top + (search_rect.height - estH) / 2)) : 9;
  var init_program_cont = buildContainer({
    ...{top: initialTop, left: initialLeft, container_id: "init_tvd_program_btn",
    close_action: () => {
      // console.log("do nothing")
    },
    },
    ...uiSettings(),
    ...{
      resizeable: false,
      header_height: (btn_border?.top),
      left_panel_width: (btn_border?.left),
      right_panel_width: (btn_border?.right),
      footer_height: (btn_border?.bottom),
    },
  });
  init_program_cont.cls_btn.firstChild.remove();
  inlineStyler(init_program_cont.menu_body, `{overflow:clip; display:flex; align-items:center; justify-content:center;}`);
  resetMainBtnColor();

  a(init_program_cont.cls_btn, [["class", ""],["style", ""]]);

  let btn = ele();
  btn.innerHTML = svgs()?.clipper_logo?.replace(/svg width="[\d\.]+px" height="[\d\.]+px"/, `svg width="${btn_border?.size}px" height="${btn_border?.size}px"`);

  inlineStyler(btn, `{height:${btn_border?.size}px; width:${btn_border?.size}px; cursor:pointer; display:flex; align-items:center; justify-content:center;}`);
  btn.addEventListener("click", () => {
    let existingMain = gi(document, "tvd_main_cont");
    if (existingMain) {
      existingMain.remove();
      gi(document, "tvd_search_dropdown")?.remove();
      return;
    }
    initUI(init_program_cont);
  });
  init_program_cont.menu_body.appendChild(btn);

  Array.from(btn.getElementsByClassName("vlogo") || []).forEach((elm) => {
    a(elm, [["stroke", main_app_colors()?.icon_color],["stroke-width", "0.2"],["fill", main_app_colors()?.icon_color],]);
  });
  let saved_position = await requestFromBackground({
    cmd: "getLocalStorage",
    params: {key: "init_tvd_program_btn",},
  });
  _tvdApplyInitBtnPosition(init_program_cont.cont, saved_position);

  let _realignRaf = 0;
  const syncNow = () => {
    if (_realignRaf) return;
    _realignRaf = requestAnimationFrame(() => {
      _realignRaf = 0;
      _tvdApplyInitBtnPosition(init_program_cont.cont, null);
    });
  };
  let ro = null;
  let mo = null;
  let navEl = document.querySelector('nav[data-a-target="top-nav-container"]') || document.getElementsByTagName("nav")?.[0];
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(syncNow);
    ro.observe(document.documentElement);
    if (navEl) {
      ro.observe(navEl);
      if (navEl.parentElement) ro.observe(navEl.parentElement);
    }
    let searchBoxEl = document.querySelector('[data-a-target="nav-search-box"]');
    if (searchBoxEl) {
      ro.observe(searchBoxEl);
      if (searchBoxEl.parentElement) ro.observe(searchBoxEl.parentElement);
    }
  }
  if (navEl && typeof MutationObserver !== 'undefined') {
    mo = new MutationObserver(syncNow);
    mo.observe(navEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
  }
  const onLayoutClick = () => {
    if (init_program_cont.cont.dataset.tvdUserDragged !== '1') {
      syncNow();
      setTimeout(syncNow, 180);
    }
  };
  document.addEventListener('click', onLayoutClick, true);
  window.addEventListener('resize', syncNow);
  let t1 = setTimeout(syncNow, 350);
  let t2 = setTimeout(syncNow, 1200);
  let driftInterval = setInterval(() => {
    if (!init_program_cont.cont || !init_program_cont.cont.isConnected) {
      clearInterval(driftInterval);
      return;
    }
    _tvdApplyInitBtnPosition(init_program_cont.cont, null);
  }, 250);
  window._tvdInitPosCleanup = () => {
    if (_realignRaf) cancelAnimationFrame(_realignRaf);
    clearTimeout(t1);
    clearTimeout(t2);
    clearInterval(driftInterval);
    if (ro) ro.disconnect();
    if (mo) mo.disconnect();
    document.removeEventListener('click', onLayoutClick, true);
    window.removeEventListener('resize', syncNow);
  };

  resetMainBtnIndexForTheatreMode()
}





/*

  BUILD MENU UI ON BTN CLICK

*/

async function initUI(params) {
  let is_kick = /kick\.com/.test(window.location.href);
  let is_twitch = /twitch\.tv/.test(window.location.href);
  var page_channel_login = getChannelLogin();
  var init_btn_rect = params.cont.getBoundingClientRect();
  var nav_el = document.querySelector('nav[data-a-target="top-nav-container"]') || document.getElementsByTagName('nav')?.[0];
  var nav_rect = nav_el ? nav_el.getBoundingClientRect() : null;
  var in_nav = nav_rect && init_btn_rect.top >= (nav_rect.top - 10) && init_btn_rect.bottom <= (nav_rect.bottom + 10);
  var main_top = in_nav
    ? Math.round(Math.max(init_btn_rect.bottom + 8, nav_rect.bottom + 6))
    : Math.round(init_btn_rect.bottom + 8);
  var main_left = init_btn_rect?.left ? Math.max(10, Math.round(init_btn_rect.left)) : 12;
  var main_contaier = buildContainer({
    ...{
      top: main_top,
      left: main_left,
      container_id: "tvd_main_cont",
    },
    ...uiSettings()
  });
  inlineStyler(main_contaier.menu_body, `{min-width: 244px; padding: 6px 8px 6px 8px;}`);
  // inlineStyler(main_contaier?.menu_body,`{background-color:${main_app_colors()?.menu_bg}; color:${main_app_colors()?.text};}`,);
  var is_auth_user = await requestFromBackground({ cmd: 'getValidToken' });
  addAuthBtn({
    parent_elm: main_contaier.menu_body,
    text: !is_auth_user ? 'Login / Sign Up' : 'Logout',
    cmd: !is_auth_user ? 'launchAuthFlow' : 'handleLogout'
  })
  addBuffer({parent_elm:main_contaier.menu_body, height: 5 });

  let view_live_btn_cont = ele();
  a(view_live_btn_cont, [["id", "view_live_btn_cont"]]);
  main_contaier.menu_body.appendChild(view_live_btn_cont);
  addBuffer({ parent_elm: main_contaier.menu_body, height: 4 });

  let view_vod_btn_cont = ele();
  a(view_vod_btn_cont, [["id", "view_vod_btn_cont"]]);
  main_contaier.menu_body.appendChild(view_vod_btn_cont);

  let dl_clip_btn_cont = ele();
  a(dl_clip_btn_cont, [['id', 'dl_clip_btn_cont']]);
  main_contaier.menu_body.appendChild(dl_clip_btn_cont);

  var main_inputs = addInputs({
    parent_elm: main_contaier.menu_body,
    options: main_input_fields,
  });
  main_inputs.recent_streams_channel.input.value = page_channel_login || "";

  // Populate optional context buttons (Watch VOD / Live / Clip) asynchronously
  // so main inputs & Recent Streams buttons are 100% interactive on frame 0!
  (async () => {
    var tokens = getTokensFromCookies();
    var isVodPage = /twitch.tv\/videos\/\d+/.test(window.location.href);
    var vods = (is_twitch && (page_channel_login || isVodPage))
      ? await getCachedAvailableVODinfo(page_channel_login, tokens)
      : null;
    if (!main_contaier.cont.isConnected) return;

    if (isVodPage) {
      let vod_id = /(?<=twitch.tv\/videos\/)\d+/.exec(window.location.href)?.[0];
      let vod = vods?.filter(r => r.vod_id == vod_id)?.[0];
      let view_vod_btn = addViewVodBtn({ parent_elm: view_vod_btn_cont });
      if (!vod) {
        let directVod = await requestFromBackground({ cmd: 'getVideoById', params: { ...tokens, vod_id } });
        if (!main_contaier.cont.isConnected) return;
        if (directVod?.source) {
          view_vod_btn.textContent = `${directVod.is_highlight ? 'Watch Highlight' : 'Watch VOD ID'}: ${vod_id||''}`;
          view_vod_btn.addEventListener('click', async () => {
            runTwitchSourceBuild({ ...directVod, ref_elm: view_vod_btn?.parentElement });
          });
        } else {
          let highlight = await getCurrentVODHighlightSource();
          if (!main_contaier.cont.isConnected) return;
          if (highlight) {
            view_vod_btn.textContent = `Watch Highlight: ${vod_id||''}`;
            view_vod_btn.addEventListener('click', async () => {
              runTwitchSourceBuild({ ...highlight, ...{ ref_elm: view_vod_btn?.parentElement } });
            });
          } else if (directVod?.stream_id && directVod?.timestamp && directVod?.channel_login) {
            view_vod_btn.textContent = `Recover Hidden VOD: ${vod_id||''}`;
            view_vod_btn.addEventListener('click', async () => {
              getStreamInformationAndBuildUI({ ...directVod, ref_elm: view_vod_btn?.parentElement });
            });
          } else {
            view_vod_btn_cont.remove();
          }
        }
      } else {
        view_vod_btn.textContent = `Watch VOD ID: ${vod_id||''}`;
        view_vod_btn.addEventListener('click', async () => {
          runTwitchSourceBuild({ ...vod, ...{ ref_elm: view_vod_btn?.parentElement } });
        });
      }
    }

    if (page_channel_login) {
      var view_live_btn = ele();
      view_live_btn_cont.appendChild(view_live_btn);
      addViewLiveBtn({
        parent_elm: view_live_btn_cont,
        elm: view_live_btn,
        query: page_channel_login,
      });
      view_live_btn.addEventListener('click', async () => {
        runTwitchLiveView({ channel_login: page_channel_login, ref_elm: view_live_btn, vods: vods });
      });
    } else {
      view_live_btn_cont.remove();
    }

    let clip_info = await getClipSlugFromHref();
    if (!main_contaier.cont.isConnected) return;
    if (clip_info?.url) {
      a(dl_clip_btn_cont, [['class', 'gen_btn'], ['id', 'dl_clip_btn_cont'], ['data-channel_login', clip_info?.channel_login]]);
      inlineStyler(dl_clip_btn_cont, `{height:31px; border-radius:8px; text-align:center; margin:auto; cursor:pointer; width:100%; padding:0 10px; display: flex; justify-content: space-between; align-items: center; font-size:11.5px; font-weight:600;}`);
      dl_clip_btn_cont.innerHTML = `<div style="margin:auto;">Download ${escapeHtml(clip_info?.channel_login)} Clip</div>${svgs()?.clipper?.replace(/width="28px" height="28px"/, 'width="16px" height="16px"') || ''}`;
      dl_clip_btn_cont.addEventListener('click', () => {
        window.open(clip_info?.url);
      });
    }
    if (clip_info?.slug) {
      let clipVod = await requestFromBackground({
        cmd: 'getClipVodInfo',
        params: { ...tokens, slug: clip_info.slug, channel_login: clip_info.channel_login },
      });
      if (!clipVod?.stream_id || !clipVod?.timestamp || !main_contaier.cont.isConnected) return;
      if (gi(document, 'tvd_clip_full_vod_btn')) gi(document, 'tvd_clip_full_vod_btn').remove();
      let fullVodBtn = ele();
      a(fullVodBtn, [
        ['class', 'gen_btn tvd_clip_vod_btn'],
        ['id', 'tvd_clip_full_vod_btn'],
        ['title', clipVod.clip_offset_seconds != null ? `Recover full broadcast (clip @ ${parseTimeOffset(clipVod.clip_offset_seconds)})` : 'Recover full broadcast from this clip'],
      ]);
      inlineStyler(fullVodBtn, `{height:31px; border-radius:8px; text-align:center; margin:5px auto 0 auto; cursor:pointer; width:100%; padding:0 10px; display:flex; justify-content:center; align-items:center; gap:6px; font-size:11.5px; font-weight:600;}`);
      fullVodBtn.innerHTML = `<span class="tvd_badge_dot tvd_dot_accent"></span><span>Watch Full VOD From Clip</span>`;
      if (dl_clip_btn_cont.parentElement) {
        dl_clip_btn_cont.parentElement.insertBefore(fullVodBtn, dl_clip_btn_cont.nextSibling);
      }
      fullVodBtn.addEventListener('click', () => {
        getStreamInformationAndBuildUI({
          channel_login: clipVod.channel_login || clip_info.channel_login,
          stream_id: clipVod.stream_id,
          timestamp: clipVod.timestamp,
          timestamp_seconds: clipVod.timestamp_seconds,
          alt_timestamps: clipVod.alt_timestamps,
          vodvod_link: clipVod.vodvod_link,
          title: clipVod.title,
          ref_elm: fullVodBtn,
        });
      });
    }
    keepContInBoundary(main_contaier);
  })();

  main_inputs.m3u8_url.btn.addEventListener('click', async () => {
    let val = (main_inputs?.m3u8_url?.input?.value)?.trim();
    let is_valid = /https?:\/\/stream\.kick\.com\/.+?m3u8/i.test(val)
      || /https?:\/\/([a-z0-9-]+\.cloudfront\.net|vod-(?:secure|metro|pop-secure)\.twitch\.tv|api\.vodvod\.top)\/.+\.m3u8/i.test(val);
    if (is_valid) {
      let stream_info = getInfoFromM3u8Link({ source: val });
      getStreamInformationAndBuildUI({
        ...stream_info,
        ...{ ref_elm: main_inputs.m3u8_url.btn.parentElement },
      });
    }
  });

  if(main_inputs.stream_start){
    main_inputs.stream_start.input.addEventListener("keyup", () => {
      validateDateTimeFormat(main_inputs.stream_start.input);
    });

    const resolveClipUrlIntoInputs = async (parsed, refElm) => {
      let rect = refElm?.getBoundingClientRect?.() || main_contaier.cont.getBoundingClientRect();
      let pill = createHiddenScanPill({ left: rect.left, top: rect.top - 36, initialText: 'Resolving clip metadata…' });
      let clipVod = await requestFromBackground({
        cmd: 'getClipVodInfo',
        params: { ...getTokensFromCookies(), slug: parsed.slug, channel_login: parsed.channel_login },
      });
      pill.remove();
      if (clipVod?.channel_login) {
        main_inputs.recent_streams_channel.input.value = clipVod.channel_login;
      }
      if (clipVod?.stream_id) {
        main_inputs.stream_id.input.value = clipVod.stream_id;
        main_inputs.stream_id.input._tvdClipMeta = clipVod;
      }
      if (clipVod?.timestamp) {
        main_inputs.stream_start.input.value = new Date(clipVod.timestamp).toISOString();
      }
      return clipVod;
    };

    main_inputs.stream_id.input.addEventListener("paste", () => {
      setTimeout(async () => {
        let parsed = parseSmartStreamInput(main_inputs.stream_id.input.value);
        if (!parsed) return;
        if (parsed.type === 'tracker') {
          main_inputs.stream_id.input.value = parsed.stream_id;
          if (parsed.channel_login) {
            main_inputs.recent_streams_channel.input.value = parsed.channel_login;
          }
        } else if (parsed.type === 'clip') {
          await resolveClipUrlIntoInputs(parsed, main_inputs.stream_id.input);
        }
      }, 0);
    });

    const runManualStreamFind = async (elm) => {
      let rawId = main_inputs.stream_id.input.value?.trim();
      let parsed = parseSmartStreamInput(rawId);
      if (parsed?.type === 'm3u8') {
        let m3u8Info = getInfoFromM3u8Link({ source: parsed.source });
        getStreamInformationAndBuildUI({
          ...m3u8Info,
          ref_elm: elm.btn.parentElement,
          ref_ob: elm,
        });
        return;
      }
      if (parsed?.type === 'vod') {
        let rect = elm.btn.parentElement.getBoundingClientRect();
        let pill = createHiddenScanPill({ left: rect.left, top: rect.top - 36, initialText: `Resolving VOD ${parsed.vod_id}…` });
        let vodMeta = await requestFromBackground({
          cmd: 'getVideoById',
          params: { ...getTokensFromCookies(), vod_id: parsed.vod_id },
        });
        pill.remove();
        if (vodMeta?.source) {
          runTwitchSourceBuild({ ...vodMeta, ref_elm: elm.btn.parentElement });
        } else if (vodMeta?.stream_id && vodMeta?.timestamp && vodMeta?.channel_login) {
          main_inputs.recent_streams_channel.input.value = vodMeta.channel_login;
          main_inputs.stream_id.input.value = vodMeta.stream_id;
          main_inputs.stream_start.input.value = new Date(vodMeta.timestamp).toISOString();
          getStreamInformationAndBuildUI({ ...vodMeta, ref_elm: elm.btn.parentElement, ref_ob: elm });
        } else {
          warnMissingInput(main_inputs.stream_id.input);
        }
        return;
      }
      if (parsed?.type === 'clip') {
        let clipVod = await resolveClipUrlIntoInputs(parsed, elm.btn.parentElement);
        if (clipVod?.stream_id && clipVod?.timestamp && clipVod?.channel_login) {
          getStreamInformationAndBuildUI({
            channel_login: clipVod.channel_login,
            stream_id: clipVod.stream_id,
            timestamp: clipVod.timestamp,
            timestamp_seconds: clipVod.timestamp_seconds,
            alt_timestamps: clipVod.alt_timestamps,
            vodvod_link: clipVod.vodvod_link,
            title: clipVod.title,
            ref_elm: elm.btn.parentElement,
            ref_ob: elm,
          });
        } else {
          warnMissingInput(main_inputs.stream_id.input);
        }
        return;
      }
      if (parsed?.type === 'tracker') {
        main_inputs.stream_id.input.value = parsed.stream_id;
        if (parsed.channel_login) {
          main_inputs.recent_streams_channel.input.value = parsed.channel_login;
        }
      }

      let stream_id = main_inputs.stream_id.input.value?.trim();
      let channel_login = main_inputs.recent_streams_channel.input.value?.trim()?.toLowerCase();
      let startVal = main_inputs.stream_start.input.value?.trim();
      let normalized_date = startVal ? normalizeDateTimeInput(validateRecentYearInDateString(startVal)) : false;
      let timestamp = normalized_date !== false ? new Date(normalized_date).getTime() : null;
      let clipMeta = main_inputs.stream_id.input._tvdClipMeta;
      let matchedClipMeta = (clipMeta && String(clipMeta.stream_id) === String(stream_id)) ? clipMeta : null;

      // Auto-resolve missing timestamp via VodVod + SullyGnome + TVD DB + Local Live Logger!
      if (!timestamp && stream_id && channel_login) {
        let rect = elm.btn.parentElement.getBoundingClientRect();
        let lookupPill = createHiddenScanPill({ left: rect.left, top: rect.top - 36, initialText: 'Looking up stream date…' });
        let [sullyList, tvdRes, vodvodList, localSeen] = await Promise.all([
          requestFromBackground({ cmd: "getSullyStreamsData", params: { channel_login } }),
          requestFromBackground({ cmd: "handleGetStreams", params: { channel: channel_login, service: "twitch" } }),
          requestFromBackground({ cmd: "getVodVodStreams", params: { channel_login } }),
          requestFromBackground({ cmd: "getSeenLiveStreams", params: { channel_login } }),
        ]);
        lookupPill.remove();
        let combined = [
          ...(tvdRes?.streams?.length ? tvdRes.streams : []),
          ...(sullyList?.length ? sullyList : []),
          ...(vodvodList?.length ? vodvodList : []),
          ...(localSeen?.length ? localSeen : []),
        ].filter((s) => s && String(s.stream_id) === String(stream_id));
        if (combined.length) {
          let merged = combined.reduce((acc, cur) => _tvdMergeStreamPair(acc, cur));
          if (merged?.timestamp) {
            timestamp = merged.timestamp;
            main_inputs.stream_start.input.value = new Date(timestamp).toISOString();
            getStreamInformationAndBuildUI({
              ...merged,
              channel_login,
              stream_id,
              timestamp,
              timestamp_seconds: merged.timestamp_seconds || Math.floor(timestamp / 1000),
              ref_elm: elm.btn.parentElement,
              ref_ob: elm,
            });
            return;
          }
        }
      }

      if (timestamp && stream_id && channel_login) {
        getStreamInformationAndBuildUI({
          timestamp,
          timestamp_seconds: Math.floor(timestamp / 1000),
          stream_id,
          channel_login,
          ...(matchedClipMeta?.alt_timestamps ? { alt_timestamps: matchedClipMeta.alt_timestamps } : {}),
          ...(matchedClipMeta?.vodvod_link ? { vodvod_link: matchedClipMeta.vodvod_link } : {}),
          ...(matchedClipMeta?.title ? { title: matchedClipMeta.title } : {}),
          ref_elm: elm.btn.parentElement,
          ref_ob: elm,
        });
      } else {
        [
          main_inputs.stream_id.input,
          main_inputs.recent_streams_channel.input,
          main_inputs.stream_start.input,
        ].forEach((inp) => warnMissingInput(inp));
      }
    };

    [main_inputs.stream_id, main_inputs.stream_start].forEach((elm) => {
      elm.btn.addEventListener("click", () => runManualStreamFind(elm));
      elm.input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") runManualStreamFind(elm);
      });
    });
  }


  main_inputs.recent_streams_channel.btn.addEventListener("click", () => {
    var channel_login_input_val = main_inputs.recent_streams_channel.input.value?.trim();
    // console.log("channel_login_input_val", channel_login_input_val);
    var channel_login = getChannelLogin();
    let rect = main_contaier.cont.getBoundingClientRect();
    // let rect = main_inputs.recent_streams_channel.input.parentElement.getBoundingClientRect();
    if(channel_login_input_val || channel_login){
      runRecentStreamsExtractor({
        channel_login: channel_login_input_val || channel_login,
        rect: {
          left: rect.left,
          top: rect.top,
          width: rect?.width,
          height: rect?.height,
        },
      });
    }
  });
  let _searchDebounceTimer = null;
  let _searchReqSeq = 0;
  main_inputs.recent_streams_channel.input.addEventListener(
    "keyup",
    async (e) => {
      let val = main_inputs.recent_streams_channel.input.value?.trim();
      if (_searchDebounceTimer) {
        clearTimeout(_searchDebounceTimer);
        _searchDebounceTimer = null;
      }
      if (val?.length == 0) {
        _searchReqSeq++;
        gi(document, "tvd_search_dropdown")?.remove();
        return;
      }
      if (val.length > 1) {
        if (e.key === "Enter") {
          _searchReqSeq++;
          var channel_login_input_val = val;
          let rect = main_contaier.cont.getBoundingClientRect();
          await runRecentStreamsExtractor({
            channel_login: channel_login_input_val,
            rect: {
              left: rect.left,
              top: rect.top,
              width: rect?.width,
              height: rect?.height,
            },
          });
          gi(document, "tvd_search_dropdown")?.remove();
          return;
        }
        const seq = ++_searchReqSeq;
        _searchDebounceTimer = setTimeout(async () => {
          _searchDebounceTimer = null;
          var results;
          if (is_twitch) {
            results = await searchTwitch({ query: val });
          }
          if (is_kick) {
            results = await searchKick({ query: val });
          }
          if (seq !== _searchReqSeq) return;
          if (results?.length) {
            buildSearchResAutoDropdown({
              id: "tvd_search_dropdown",
              results: results,
              ref_elm: main_inputs.recent_streams_channel.input,
              input_ref: main_inputs.recent_streams_channel.input,
            });
            Array.from(cn(document, "is_live_search_result") || []).forEach(
              (live) => {
                let page_channel_login = live.getAttribute("data-channel_login");
                if (page_channel_login) {
                  var view_live_btn = ele();
                  view_live_btn_cont.appendChild(view_live_btn);
                  addViewLiveBtn({
                    parent_elm: view_live_btn_cont,
                    elm: view_live_btn,
                    query: page_channel_login,
                  });

                  view_live_btn.addEventListener('click', () => {
                    runTwitchLiveView({ channel_login: page_channel_login, ref_elm: view_live_btn })
                  });
                }
              },
            );
          } else {
            gi(document, "tvd_search_dropdown")?.remove();
          }
        }, 200);
      }
    },
  );
    addBuffer({parent_elm:main_contaier.menu_body, height: 6 });

  let settings_btn = addSettingsBtn({ parent_elm: main_contaier.menu_body });

  addBuffer({parent_elm:main_contaier.menu_body, height: 5 });
  addDiscordBtn({ parent_elm: main_contaier.menu_body });
  settings_btn.addEventListener('click', () => {
    openSettingsMenu({ ref_elm: settings_btn });
  });

  addBuffer({parent_elm:main_contaier.menu_body, height: 6 });
  addVersionNumber({ parent_elm: main_contaier.menu_body, });
  keepContInBoundary(main_contaier);
  // console.log(main_contaier);
}



async function runTwitchLiveView(params){
  // runTwitchLiveView({ channel_login,ref_elm,vods })
  var { channel_login,ref_elm,vods } = params;
  var tokens = getTokensFromCookies();
  if(!vods?.length){
    var vods = await requestFromBackground({ cmd: 'getAvailableVODinfo', params: {...tokens,...{channel_login:channel_login}} });
  }
  var channel_info = await requestFromBackground({
    cmd: "getTwitchStreamInformation",
    params: { ...tokens, ...params, ...{ channel_login: channel_login } },
  });
  // console.log({getTwitchStreamInformation: channel_info });
  // console.log({['channel_info?.start_timestamp_seconds']:channel_info?.start_timestamp_seconds,vods:vods?.[0]})
  let vod = vods?.filter(r =>  (r.stream_id && channel_info?.stream_id && r.stream_id == channel_info.stream_id) || (r.stream_start_seconds == channel_info?.start_timestamp_seconds))?.[0];
  if(vod){
    runTwitchSourceBuild({ ...vod, ...{ is_live: true,ref_elm:ref_elm?.parentElement } });
  }else{
    // console.log('runTwitchLiveView',{channel_info})
    getStreamInformationAndBuildUI({
      ...channel_info,
      ...{
        ref_elm: ref_elm.parentElement,
      },});
  }
}
var _tvdPendingVodsReq = { key: null, promise: null, ts: 0 };
function getCachedAvailableVODinfo(channel_login, tokens) {
  let now = Date.now();
  let key = channel_login || '';
  if (_tvdPendingVodsReq.key === key && _tvdPendingVodsReq.promise && (now - _tvdPendingVodsReq.ts) < 5000) {
    return _tvdPendingVodsReq.promise;
  }
  _tvdPendingVodsReq.key = key;
  _tvdPendingVodsReq.ts = now;
  _tvdPendingVodsReq.promise = requestFromBackground({ cmd: 'getAvailableVODinfo', params: { ...tokens, ...{ channel_login: channel_login } } });
  return _tvdPendingVodsReq.promise;
}

async function addVODViewBypass() {
  if (!/twitch.tv\/videos\/\d+/.test(window.location.href)) return;
  await delay(1111);
  if (!/twitch.tv\/videos\/\d+/.test(window.location.href)) return;
  var page_channel_login = getChannelLogin();
  var tokens = getTokensFromCookies();
  var vods = await getCachedAvailableVODinfo(page_channel_login, tokens);
  // console.log({ vods });
  let vod_id = /(?<=twitch.tv\/videos\/)\d+/.exec(window.location.href)?.[0];
  let vod = vods?.filter(r => r.vod_id == vod_id)?.[0];
  let second_vod_view_btn = await subOnlyBypass();
  if(second_vod_view_btn){
    if(!vod){
      let highlight = await getCurrentVODHighlightSource();
      // console.log(highlight);
      second_vod_view_btn.addEventListener('click', async () => {
        runTwitchSourceBuild({ ...highlight, ...{ ref_elm: second_vod_view_btn?.parentElement } });
      });
    }else{
      second_vod_view_btn.addEventListener('click', async () => {
        runTwitchSourceBuild({ ...vod, ...{ ref_elm: second_vod_view_btn?.parentElement } });
      });
    }
  }
}




/*

              ADD SETTINGS MENU

*/

async function updateMainBtnParams(params){
  var { input } = params;
  await requestFromBackground({ cmd: 'setLocalStorage', params: { key: 'tvb_btn_dimensions', data: (input.value || 10) } });
  addInitTVDBtn()
}

async function openSettingsMenu(params) {
  let existing = gi(document, 'tvd_settings_cont');
  if (existing) {
    existing.remove();
    gi(document, 'tvd_filename_format_cont')?.remove();
    return;
  }
  ['tvd_updates_cont', 'tvd_recent_streams_cont', 'tvd_filename_format_cont'].forEach((id) => gi(document, id)?.remove());
  let tvd_settings_seek_default = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_settings_seek_default' } });
  let main_btn_settings = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvb_btn_dimensions' } });
  let anchor = _tvdGetSideAnchor('tvd_main_cont', 10);
  let settings_cont = buildContainer({
    ...{
      top: anchor.top,
      left: anchor.left,
      container_id: "tvd_settings_cont",
      close_action: () => {
        gi(document, 'tvd_filename_format_cont')?.remove();
        settings_cont.cont.remove();
      },
    },
    ...uiSettings()
  });
  settings_cont._tvdAnchorRect = anchor.anchor_rect;
  inlineStyler(settings_cont.menu_body, `{min-width: 244px; padding: 8px 10px 10px 10px; display:grid; grid-gap:6px;}`);

  let icon_size_label = ele();
  settings_cont.menu_body.appendChild(icon_size_label);
  inlineStyler(icon_size_label, `{font-size:11px; font-weight:600; opacity:0.78; letter-spacing:0.01em;}`);
  icon_size_label.textContent = `Button Size`;

  let icon_size_cont = ele();
  settings_cont.menu_body.appendChild(icon_size_cont);
  inlineStyler(icon_size_cont, `{display:flex; align-items:center; padding:0 0 4px 0;}`);

  let icon_size_adjustment = ele('input');
  icon_size_cont.appendChild(icon_size_adjustment);
  a(icon_size_adjustment, [['type','range'],['min', 5], ['max', 20],['value', main_btn_settings || 10]]);
  inlineStyler(icon_size_adjustment, `{width:100%;}`);
  let _btnSizeTimer = null;
  icon_size_adjustment.addEventListener('input', ()=>{
    if (_btnSizeTimer) clearTimeout(_btnSizeTimer);
    _btnSizeTimer = setTimeout(() => {
      _btnSizeTimer = null;
      updateMainBtnParams({ input: icon_size_adjustment });
    }, 100);
  });

  let border_mode_label = ele();
  settings_cont.menu_body.appendChild(border_mode_label);
  inlineStyler(border_mode_label, `{font-size:11px; font-weight:600; opacity:0.78; letter-spacing:0.01em;}`);
  border_mode_label.textContent = `Accent Border`;

  let border_mode_cont = ele();
  settings_cont.menu_body.appendChild(border_mode_cont);
  inlineStyler(border_mode_cont, `{display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:6px; padding:2px 0 6px 0;}`);

  bg_classes.forEach(c=>{
    let pill = ele();
    border_mode_cont.appendChild(pill);
      let swatch = ele();
      pill.appendChild(swatch);
      a(swatch, [['class', `${c.c} tvd_swatch`]]);
      inlineStyler(swatch, `{border-radius:999px; height:18px; width:18px; cursor:pointer; border:1.5px solid rgba(128,128,128,0.42);}`);
      pill.addEventListener('click', () => { updateBgColor(c.c); });
  })


  let color_mode_cont = ele();
  settings_cont.menu_body.appendChild(color_mode_cont);
  inlineStyler(color_mode_cont, `{display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 2px;}`);

  let color_mode_icon = ele();
  inlineStyler(color_mode_icon, `{display:flex; align-items:center; justify-content:center; width:20px; height:20px; flex-shrink:0;}`);
  color_mode_cont.appendChild(color_mode_icon);

  let toggle_dark_mode_label = ele();
  inlineStyler(toggle_dark_mode_label, `{flex:1; font-size:12px; font-weight:500;}`);
  color_mode_cont.appendChild(toggle_dark_mode_label);

  let darkmode_input = ele('input');
  a(darkmode_input, [['type', 'checkbox'],['class','custom_checkbox']]);
  inlineStyler(darkmode_input, `{width:18px; height:18px; flex-shrink:0;}`);
  color_mode_cont.appendChild(darkmode_input);

  let color_settings = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'main_app_colors' } });
  const syncDarkModeRow = (isDarkMode) => {
    color_mode_icon.innerHTML = isDarkMode ? (svgs()?.moon || '') : (svgs()?.sun || '');
    toggle_dark_mode_label.textContent = isDarkMode ? 'Light Mode' : 'Dark Mode';
  };
  syncDarkModeRow(color_settings == 'darkmode');

  if(color_settings == 'darkmode'){
    darkmode_input.checked = true;
  }
  darkmode_input.addEventListener('click', async () => {
    let isDarkMode = !!darkmode_input.checked;
    color_mode = isDarkMode ? 'darkmode' : 'lightmode';
    await requestFromBackground({ cmd: 'setLocalStorage', params: { key: 'main_app_colors', data: color_mode } });
    resetCSS(params);
    resetMainBtnColor();
    syncDarkModeRow(isDarkMode);
  });

  let seek_settings_cont = ele();
  inlineStyler(seek_settings_cont, `{display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 2px;}`);
  settings_cont.menu_body.appendChild(seek_settings_cont);

    let seek_pad_left = ele();
    inlineStyler(seek_pad_left, `{display:flex; align-items:center; justify-content:center; width:20px; height:20px; flex-shrink:0;}`);
    seek_settings_cont.appendChild(seek_pad_left);
    seek_pad_left.innerHTML = svgs()?.forward2;

    let seek_default_label = ele();
    inlineStyler(seek_default_label, `{flex:1; font-size:12px; font-weight:500;}`);
    seek_settings_cont.appendChild(seek_default_label);
    seek_default_label.textContent = 'Default Seek (sec)';

    let seek_default_input = ele('input');
    a(seek_default_input, [['class', 'textarea'],['maxlength','2'],['max','99'],['min','1']]);
    inlineStyler(seek_default_input, `{padding:3px 6px; height:26px; width:44px; text-align:center; font-weight:600; font-size:12px; flex-shrink:0;}`);
    seek_settings_cont.appendChild(seek_default_input);
    seek_default_input.value = tvd_settings_seek_default || 30;

  seek_default_input.addEventListener('blur', async () => {
    await requestFromBackground({ cmd: 'setLocalStorage', params: { key: 'tvd_settings_seek_default', data: floatString(seek_default_input.value) } });
    let seeker_adjustment = parseFloat(seek_default_input.value?.trim());
    ['seek_forward', 'seek_backward'].forEach(id => {
      let btn = document.getElementById(id);
      if (btn) {
        btn.innerHTML = svgs()?.[id?.replace(/seek_/, '')]?.replace(/\d+(?=<\/text>)/, seeker_adjustment);
      }
    });
  });

  let filename_format_btn = ele();
  inlineStyler(filename_format_btn, `{padding-top:4px;}`)
  settings_cont.menu_body.appendChild(filename_format_btn);
  filename_format_btn.innerHTML = `<div class="gen_btn" style="cursor:pointer; border-radius:8px; padding:7px 10px; text-align:center; font-size:11.5px; font-weight:600;">File Name Format Options</div>`;
  filename_format_btn.addEventListener('click',()=>{
    buildFilenameFormatMenu({ parent_elm: filename_format_btn });
  });
  keepContInBoundary({ cont: settings_cont.cont, anchor_rect: settings_cont._tvdAnchorRect, gap: 10 });
}

function resetCSS(params){
  setCSS('tvd_main_app_css',getMainAppCss());
  Array.from(document.getElementsByClassName('poly_fill_icon_color')).forEach(elm => {
    elm.setAttribute('fill', main_app_colors()?.icon_color)
  });
  Array.from(document.getElementsByClassName('poly_fill_contrast_icon')).forEach(elm => {
    elm.setAttribute('fill', main_app_colors()?.contrast_icon)
  });
}


/*

        ADD MENU INPUTS

*/
function addInputs(params) {
  var cont = ele();
  inlineStyler(cont,`{padding:6px 2px; display:grid; grid-template-rows: auto; grid-gap:7px;}`,);
  appender({ ...params, ...{ cont: cont } });

  return params?.options.map((r) => {
      if (r.placeholder == 'm3u8 link') { addBuffer({parent_elm:cont, height: 2 });}
      let opt_cont = ele();
      let opt_label = ele();
      let opt_input_cont = ele();
      let opt_input = ele("input");
      let opt_btn = ele();

      a(opt_btn, [["class", "gen_btn"]]);
      a(opt_input, [["class", "textarea"],["placeholder", r.placeholder],]);

      inlineStyler(opt_label, `{font-size:11px; font-weight:600; opacity:0.78; margin-bottom:3px; letter-spacing:0.01em;}`);
      inlineStyler(opt_input_cont, `{${gridCol(["1fr", "29px"], 5)} align-items:center;}`);
      inlineStyler(opt_input, `{padding:6px 9px; width:100%; height:29px; font-size:12px;}`);
      inlineStyler(opt_btn,`{width:29px; height:29px; cursor:pointer; border-radius:7px; display:flex; align-items:center; justify-content:center;}`);
      opt_btn.innerHTML = svgs()?.play;
      opt_label.textContent = r.label;

      cont.appendChild(opt_cont);
      opt_cont.appendChild(opt_label);
      opt_cont.appendChild(opt_input_cont);
      opt_input_cont.appendChild(opt_input);
      opt_input_cont.appendChild(opt_btn);
      return {[r.id]: { input: opt_input, btn: opt_btn },};
    }).reduce((a, b) => ({ ...a, ...b }));
}




/*
      RUN STREAM FINDER
*/



async function getRecentKickVODs(params){
  if(is_kick){
    var [kick_vods, tvd_streams, local_kick] = await Promise.all([
      getKickVODs(params),
      requestFromBackground({
        cmd: 'handleGetStreams',
        params: { channel: params?.channel_login, service: 'kick' }
      }),
      requestFromBackground({
        cmd: 'getSeenKickStreams',
        params: { channel_login: params?.channel_login }
      }),
    ]);
    var kvs = kick_vods?.map(v=> {
       return {
          ...v,
          ...{
            stream_hsh:/\w+(?=\/media\/)/.exec(v.source)?.[0],
            timestamp:new Date(v.created_at).getTime(),
            title:v?.title || v?.session_title
          },
        }
    });
    var kvds = (tvd_streams?.streams || [])?.map(v=> {
      return {
        ...v,
        ...{
          stream_hsh:/(?<=\d+\/)\w+$/.exec(v.vod_path)?.[0],
          source:`https://stream.kick.com/3c81249a5ce0/ivs/v1/196233775518/${v.vod_path}/media/hls/master.m3u8`
        }
      }
    });
    return unqKey([...(kvs || []),...(kvds || []),...(local_kick || [])],'stream_hsh').sort((a, b) => b.timestamp - a.timestamp);
    //?.filter(r=> r?.video?.status !== 'subscriber_only');
  } else{
    return [];
  }
}

async function getRecentTwitchStreams(params){
  if(is_twitch){
    var tokens = getTokensFromCookies();
    var chLogin = String(params?.channel_login || '').trim().toLowerCase();
    var [tvd_streams, vodvod_streams, sully_streams, local_seen, clip_streams, vods, streamer_info, cached_hidden] = await Promise.all([
      requestFromBackground({
        cmd: 'handleGetStreams',
        params: { channel: chLogin, service: 'twitch' }
      }),
      requestFromBackground({ cmd: 'getVodVodStreams', params: { channel_login: chLogin } }),
      requestFromBackground({ cmd: "getSullyStreamsData", params: { ...params, channel_login: chLogin } }),
      requestFromBackground({ cmd: 'getSeenLiveStreams', params: { channel_login: chLogin } }),
      requestFromBackground({ cmd: 'getChannelClipsStreams', params: { ...tokens, channel_login: chLogin } }),
      getAvailableVODinfo({ ...params, channel_login: chLogin }),
      requestFromBackground({ cmd: 'getTwitchChannelInfo', params: {...tokens,...{ channel_login: chLogin }} }),
      requestFromBackground({ cmd: 'getCachedHiddenVods', params: {} }),
    ]);

    var mergedById = new Map();
    const pushMerged = (list) => {
      if (!list?.length) return;
      for (let i = 0; i < list.length; i++) {
        let item = list[i];
        if (!item?.stream_id) continue;
        let key = String(item.stream_id);
        mergedById.set(key, mergedById.has(key) ? _tvdMergeStreamPair(mergedById.get(key), item) : { ...item });
      }
    };
    // Merge order: Clips (thumbnails + zero-tracker fallback) -> TVD DB -> SullyGnome -> VodVod (exact titles + links) -> Local Passive Logger (0s exact)
    pushMerged(clip_streams);
    pushMerged(tvd_streams?.streams);
    pushMerged(sully_streams);
    pushMerged(vodvod_streams);
    pushMerged(local_seen);

    var streams = mergeVODsWithSullyGnome({
      sully_data: Array.from(mergedById.values()),
      vods: vods?.map(r=> ({...r,...{is_vod:true}})),
    });

    if (cached_hidden && typeof cached_hidden === 'object') {
      streams = streams?.map((r) => {
        if (!r.source && r.stream_id) {
          let hit = cached_hidden[String(r.stream_id)];
          if (hit?.source) {
            return {
              ...r,
              source: hit.source,
              url: hit.url || hit.source,
              m3u8_server: hit.m3u8_server || r.m3u8_server,
              duration: (hit.duration && hit.duration > 0) ? hit.duration : (r.duration || 0),
              is_recovered_hidden: true,
            };
          }
        }
        return r;
      });
    }

    var effective_keep_days = Math.max(streamer_info?.vod_keep_days || 60, 62);
    var timestamp_threshold = Date.now() - (effective_keep_days * 86400000);

    return streams?.filter(r=> r.timestamp >= timestamp_threshold)?.map(r=>({
      ...r,
      ...{vod_keep_days: streamer_info?.vod_keep_days || 60}
    }));
  }else{
    return [];
  }
}


function _tvdBuildCdnThumbFromSource(sourceUrl) {
  let m = /https?:\/\/([a-z0-9-]+)\.cloudfront\.net\/([a-z0-9]{20}_[a-z0-9_]+_\d+_\d+)\//i.exec(sourceUrl || '');
  if (!m) return '';
  return `https://static-cdn.jtvnw.net/cf_vods/${m[1]}/${m[2]}/thumb/thumb0-320x180.jpg`;
}

async function runRecentStreamsExtractor(params) {
  // console.log('runRecentStreamsExtractor(params)', params);
  ['tvd_settings_cont', 'tvd_filename_format_cont', 'tvd_updates_cont'].forEach((id) => gi(document, id)?.remove());
  addLoader({...{ left: params?.rect?.left, top: params?.rect?.top },...{ text: "searching" },});
  if(is_kick){
    var kick_vods = await getRecentKickVODs(params);
  }
  if(is_twitch){
    var twitch_streams = await getRecentTwitchStreams(params)
  }
  stopLoader();
  let anchor = _tvdGetSideAnchor('tvd_main_cont', 10);
  let targetTop = anchor.anchor_rect ? anchor.top : Math.round(params?.rect?.top || 56);
  let targetLeft = anchor.anchor_rect ? anchor.left : (params?.rect?.left && params?.rect?.width ? Math.round(params.rect.left + params.rect.width + 10) : 12);
  var recent_streams_container = buildContainer({
    ...{ top: targetTop, left: targetLeft, container_id: "tvd_recent_streams_cont" },
    ...uiSettings()
  });
    let cont = ele();
    inlineStyler(cont,`{padding:8px 9px; display:grid; grid-template-rows: auto; grid-gap:6px;}`,);
    recent_streams_container.menu_body.appendChild(cont);
    cont.addEventListener('error', (e) => {
      const img = e.target;
      if (img && img.tagName === 'IMG' && img.parentElement && img.parentElement.classList.contains('tvd_thumb_wrap')) {
        const wrap = img.parentElement;
        wrap.classList.remove('tvd_thumb_sprite');
        wrap.classList.add('tvd_thumb_static');
        wrap.innerHTML = svgs()?.hidden || '';
      }
    }, true);

    var allStreams = [...(kick_vods || []),...(twitch_streams || [])];
    var header_bar = ele();
    a(header_bar, [['class', 'tvd_vod_filter_row']]);
    cont.appendChild(header_bar);

    var information_cont = null;
    var radarSummarySpan = null;
    if(!is_kick){
      information_cont = ele();
      header_bar.appendChild(information_cont);
      inlineStyler(information_cont, `{background:${main_app_colors()?.edge}14; border:1px solid ${main_app_colors()?.edge}33; font-size:11.5px; font-weight:500; border-radius: 7px; padding:5px 9px; flex:1; min-width:0; display:flex; align-items:center; flex-wrap:wrap; gap:5px;}`);
      let baseMsg = !twitch_streams?.length ? `${twitch_streams?.[0]?.channel_login || params?.channel_login} does not have any recent VODs available.`
          : !twitch_streams?.some(ii=> ii.vod_id) ? `${twitch_streams?.[0]?.channel_login} may not have VODs enabled.`
          : `Twitch keeps ${twitch_streams?.[0]?.channel_login} VODs for up to ${twitch_streams?.[0]?.vod_keep_days} days.`;
      let msgSpan = ele('span');
      msgSpan.textContent = baseMsg;
      information_cont.appendChild(msgSpan);
      radarSummarySpan = ele('span');
      a(radarSummarySpan, [['class', 'tvd_radar_summary']]);
      radarSummarySpan.style.display = 'none';
      information_cont.appendChild(radarSummarySpan);
    }

    var filter_input = null;
    var filter_count = null;
    if (allStreams.length > 5) {
      filter_input = ele('input');
      a(filter_input, [['type', 'text'], ['class', 'textarea tvd_vod_filter'], ['placeholder', 'Filter streams…']]);
      header_bar.appendChild(filter_input);
      filter_count = ele();
      a(filter_count, [['class', 'tvd_vod_count_badge']]);
      filter_count.textContent = String(allStreams.length);
      header_bar.appendChild(filter_count);
    } else if (is_kick) {
      header_bar.remove();
    }

    var priority_m3u8_servers = twitch_streams?.length ? unqHsh(twitch_streams?.map((r) => r.m3u8_server)?.filter((r) => r),{},): null;

    let itemsFrag = document.createDocumentFragment();
    let rowEntries = [];
    let hiddenProbeQueue = [];
    let recoveredCount = 0;

    const updateRadarSummary = () => {
      if (!radarSummarySpan) return;
      if (recoveredCount > 0) {
        radarSummarySpan.textContent = `· ${recoveredCount} hidden ready`;
        radarSummarySpan.style.display = 'inline';
      } else {
        radarSummarySpan.style.display = 'none';
      }
    };

    const mountRowCopyBtn = (actionSlot, sourceUrl) => {
      if (!actionSlot || !sourceUrl || actionSlot.dataset.hasCopy === '1') return;
      actionSlot.dataset.hasCopy = '1';
      actionSlot.innerHTML = '';
      let m3u8_cont = addBtnWithHoverTitle({
        parent_elm: actionSlot,
        btn_width: "26px",
        btn_svg: "copy",
        hover_text: "Copy m3u8",
        copy_text: sourceUrl,
      });
      m3u8_cont.classList.add('tvd_copy_btn');
    };

    const markRowRecovered = (ctx, found) => {
      if (!ctx || !found?.source) return;
      let wasAlreadyRecovered = !!ctx.r._countedRecovered;
      ctx.r.source = found.source;
      ctx.r.url = found.url || found.source;
      if (found.m3u8_server) ctx.r.m3u8_server = found.m3u8_server;
      ctx.r.is_recovered_hidden = true;
      if (found.duration && found.duration > 0) {
        ctx.r.duration = found.duration;
        if (ctx.durEl) ctx.durEl.textContent = parseTimeOffset(found.duration / 1000);
      }
      if (ctx.badgeEl) {
        ctx.badgeEl.className = 'tvd_hidden_badge recovered';
        ctx.badgeEl.innerHTML = '<span class="tvd_badge_dot"></span>Ready';
        ctx.badgeEl.title = 'Hidden VOD recovered — click to watch instantly';
      }
      if (ctx.thumbEl) {
        ctx.thumbEl.classList.add('tvd_thumb_recovered');
        if (!ctx.thumbEl.querySelector('img')) {
          let cdnThumb = _tvdBuildCdnThumbFromSource(found.source);
          if (cdnThumb) {
            ctx.thumbEl.innerHTML = `<img src="${escapeHtml(cdnThumb)}" style="width:100%; height:100%; object-fit:cover; display:block;">`;
          }
        }
      }
      mountRowCopyBtn(ctx.actionSlot, found.source);
      if (ctx.entry && ctx.entry.haystack.indexOf(' ready') === -1) {
        ctx.entry.haystack += ' hidden recovered ready';
      }
      if (!wasAlreadyRecovered) {
        ctx.r._countedRecovered = true;
        recoveredCount++;
        updateRadarSummary();
      }
    };

    allStreams.forEach((r) => {
      let itm_cont = ele();
      itemsFrag.appendChild(itm_cont);
      a(itm_cont, [["class", "recent_vod_btn gen_btn max-height43"]]);
      let info_cont = ele();
      itm_cont.appendChild(info_cont);

      let action_slot = ele();
      a(action_slot, [['class', 'tvd_row_action_slot']]);
      inlineStyler(action_slot, `{width:26px; height:26px; flex-shrink:0; display:flex; align-items:center; justify-content:center;}`);
      itm_cont.appendChild(action_slot);

      let fullTitle = r.title || r?.session_title || '';
      let displayTitle = fullTitle || r?.game_name || '';
      let isFallbackGame = !fullTitle && !!r?.game_name;
      let safeTitle = escapeHtml(displayTitle);
      let chName = r.channel_login || params?.channel_login || "";
      let safeCh = escapeHtml(chName);
      let dateLabel = r?.created_at || r.timestamp_seconds ? dateTimeString(r.created_at || (r.timestamp_seconds * 1000)) : r.startDateTime ? dateTimeString(r.startDateTime) : r.published_at ? dateTimeString(r.published_at) : r.timestamp ? dateTimeString(r.timestamp) : "";
      if (displayTitle.length > 26) {
        a(info_cont, [["title", displayTitle]]);
      }
      inlineStyler(info_cont,`{display: flex; flex-wrap:nowrap; align-items:center; gap:8px; width: 560px; flex:1; min-width:0; cursor:pointer; justify-content: space-between;}`);

      let isHiddenTwitch = !is_kick && !r.is_vod;
      let isPreRecovered = isHiddenTwitch && !!r.source;
      let canAutoProbe = isHiddenTwitch && !r.source && r.stream_id && (r.timestamp_seconds || r.timestamp) && hiddenProbeQueue.length < 12;

      if (r?.source) {
        mountRowCopyBtn(action_slot, r.source);
      }
      if (isPreRecovered) {
        r._countedRecovered = true;
        recoveredCount++;
      }

      let kick_src = r?.thumbnail?.srcset ? getSmallestKickThumbnail(r) : "";
      let clip_thumb = !r?.animated_preview_url && !kick_src && r?.clip_thumbnail_url ? r.clip_thumbnail_url : "";
      let cdn_thumb = !r?.animated_preview_url && !kick_src && !clip_thumb && r?.source ? _tvdBuildCdnThumbFromSource(r.source) : "";
      let static_thumb = kick_src || clip_thumb || cdn_thumb;
      let isSprite = !!r?.animated_preview_url;
      let thumbCls = isSprite
        ? 'tvd_thumb_wrap tvd_thumb_sprite'
        : `tvd_thumb_wrap tvd_thumb_static${isPreRecovered ? ' tvd_thumb_recovered' : ''}`;
      let img_info = isSprite
        ? `<img class="preview_img" src="${r.animated_preview_url}">`
        : static_thumb
          ? `<img src="${escapeHtml(static_thumb)}" style="width:100%; height:100%; object-fit:cover; display:block;">`
          : (svgs()?.hidden || '');

      let badgeHtml = '';
      if (isHiddenTwitch) {
        if (isPreRecovered) {
          badgeHtml = `<span class="tvd_hidden_badge recovered" title="Hidden VOD recovered — click to watch instantly"><span class="tvd_badge_dot"></span>Ready</span>`;
        } else if (canAutoProbe) {
          badgeHtml = `<span class="tvd_hidden_badge scanning" title="Auto-probing CloudFront CDNs…"><span class="tvd_badge_dot"></span>Scan…</span>`;
        } else {
          badgeHtml = `<span class="tvd_hidden_badge deep" title="Click to run multi-wave deep hidden VOD scan">Deep</span>`;
        }
      }

      info_cont.innerHTML = `
            <div class="${thumbCls}">${img_info}</div>
            <div style="text-align: left; width: 76px; flex-shrink:0; display:flex; flex-direction:column; justify-content:center; gap:2px; min-width:0;">
              <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:600; font-size:11.5px; line-height:14px;">${safeCh}</div>
              ${badgeHtml}
            </div>
            <div class="recent_title_view_cont"><div class="${displayTitle.length < 26 ? 'recent_title_view align_center' : displayTitle.length < 54 ? 'recent_title_view align_top' : 'recent_title_view align_top translateYneg20'}"${isFallbackGame ? ' style="opacity:0.62; font-style:italic;"' : ''}>${safeTitle}</div></div>
            <div class="tvd_row_dur" style="text-align: right; width: 62px; flex-shrink:0; display:flex; align-items:center; justify-content:flex-end; font-variant-numeric:tabular-nums; font-weight:500; font-size:11px; opacity:0.84;">${r?.duration ? parseTimeOffset(r?.duration / 1000) : ""}</div>
            <div style="text-align: right; width: 150px; flex-shrink:0; display:flex; align-items:center; justify-content:flex-end; white-space:nowrap; font-size:11px; opacity:0.72; padding-right:2px;">${dateLabel}</div>`;

      let entry = {
        elm: itm_cont,
        haystack: `${fullTitle} ${chName} ${dateLabel}${isHiddenTwitch ? ' hidden' : ''}${isPreRecovered ? ' recovered ready' : ''}`.toLowerCase(),
      };
      rowEntries.push(entry);

      let rowCtx = {
        r,
        entry,
        actionSlot: action_slot,
        badgeEl: info_cont.querySelector('.tvd_hidden_badge'),
        thumbEl: info_cont.querySelector('.tvd_thumb_wrap'),
        durEl: info_cont.querySelector('.tvd_row_dur'),
      };

      if (canAutoProbe) {
        hiddenProbeQueue.push(rowCtx);
      }

      info_cont.addEventListener("click", () => {
        getStreamInformationAndBuildUI({
          ...params,
          ...r,
          ref_elm: itm_cont,
          priority_m3u8_servers: priority_m3u8_servers,
          onRecovered: (found) => markRowRecovered(rowCtx, found),
        });
      });
    });
    cont.appendChild(itemsFrag);
    updateRadarSummary();

    // Background Hidden VOD Radar: auto-probes top hidden streams silently while panel is open
    if (hiddenProbeQueue.length) {
      (async () => {
        let qIdx = 0;
        const radarWorker = async () => {
          while (qIdx < hiddenProbeQueue.length && recent_streams_container.cont.isConnected) {
            let ctx = hiddenProbeQueue[qIdx++];
            if (ctx.r.source) continue;
            let res = await requestFromBackground({
              cmd: 'probeHiddenVodQuick',
              params: {
                channel_login: (ctx.r.channel_login || params?.channel_login || '').toLowerCase(),
                alt_logins: ctx.r.alt_logins,
                stream_id: ctx.r.stream_id,
                timestamp: ctx.r.timestamp,
                timestamp_seconds: ctx.r.timestamp_seconds,
                alt_timestamps: ctx.r.alt_timestamps,
                vodvod_link: ctx.r.vodvod_link,
                priority_m3u8_servers: priority_m3u8_servers,
              },
            });
            if (!recent_streams_container.cont.isConnected) return;
            if (res?.source) {
              markRowRecovered(ctx, res);
            } else if (!ctx.r.source && ctx.badgeEl) {
              ctx.badgeEl.className = 'tvd_hidden_badge deep';
              ctx.badgeEl.textContent = 'Deep';
              ctx.badgeEl.title = 'Not in quick scan — click to run multi-wave deep scan (±3m + legacy CDNs)';
            }
          }
        };
        await Promise.all([radarWorker(), radarWorker()]);
      })();
    }

    if (filter_input) {
      filter_input.addEventListener('input', () => {
        let q = filter_input.value.trim().toLowerCase();
        let shown = 0;
        for (let i = 0; i < rowEntries.length; i++) {
          let match = !q || rowEntries[i].haystack.indexOf(q) !== -1;
          rowEntries[i].elm.style.display = match ? '' : 'none';
          if (match) shown++;
        }
        if (filter_count) {
          filter_count.textContent = q ? `${shown}/${rowEntries.length}` : String(rowEntries.length);
        }
      });
    }
  // }
  keepContInBoundary({ cont: recent_streams_container.cont, anchor_rect: anchor.anchor_rect, gap: 10 });
}







/*
    BUILD STREAM UI
*/

// async function getTwitchVODSource(params){

// }


async function getStreamInformationAndBuildUI(params) {
  var { source, ref_ob, onRecovered } = params;
  let rect = params.ref_elm?.getBoundingClientRect?.() || { left: 40, top: 40 };

  if(source){
    if(is_twitch) {runTwitchSourceBuild(params);}
    if(is_kick){runKickSourceBuild(params)}
  }else{
    let scanId = `tvd_scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let cancelled = false;
    let baseMs = params.timestamp || (params.timestamp_seconds ? params.timestamp_seconds * 1000 : 0);
    let fixedMs = fixUTClocalityTimestamp(params);
    let utc_offset_seconds = (baseMs && fixedMs && Math.abs(fixedMs - baseMs) >= 60000)
      ? Math.round((fixedMs - baseMs) / 1000)
      : 0;

    let scanPill = createHiddenScanPill({
      left: rect.left + 8,
      top: rect.top + 4,
      initialText: `Wave 1 · Scanning ${is_kick ? 'Kick' : 'Twitch'}…`,
      onCancel: () => {
        cancelled = true;
        _tvdScanProgressListeners.delete(scanId);
        scanPill.remove();
        requestFromBackground({ cmd: 'cancelHiddenVodScan', params: { scanId } });
      },
    });

    _tvdScanProgressListeners.set(scanId, (msg) => {
      if (cancelled) return;
      if (msg?.text) scanPill.setText(msg.text);
    });

    let stream_info = null;
    try {
      stream_info = await requestFromBackground({
        cmd: "getStreamDetailsFromStreamId",
        params: { ...params, scanId, utc_offset_seconds },
      });
    } finally {
      _tvdScanProgressListeners.delete(scanId);
    }

    if (cancelled) {
      scanPill.remove();
      return;
    }

    if (stream_info?.source) {
      if (typeof onRecovered === 'function') {
        try { onRecovered(stream_info); } catch (e) {}
      }
      let meta = stream_info.recovered_meta;
      scanPill.setFound(meta ? `Found · ${(meta.elapsed_ms / 1000).toFixed(1)}s` : 'Found!');
      setTimeout(() => scanPill.remove(), 420);
      runTwitchSourceBuild({ ...params, ...stream_info });
    } else {
      scanPill.remove();
      let load_fail = addLoader({
        ...{ left: rect?.left, top: rect?.top },
        ...{ text: "VOD Does Not Exist" },
      });
      if(ref_ob?.input?.value){
        ref_ob.input.value = 'failed';
      }
      let latest_recordings = await getStreamrecorderAvailabilty({ channel_name: params?.channel_login || params?.channel_name, service: 'twitch' });

      var streamrecorder_promo = buildContainer({
        ...uiSettings(),
        ...{
          top: params.ref_elm?.getBoundingClientRect?.()?.top || rect.top || 40,
          left: params.ref_elm?.getBoundingClientRect?.()?.left || rect.left || 40,
          container_id: "streamrecorder_promo",
          parent_elm: document.body,
          movable_footer: false,
        }
      });

      addStreamRecorderBtn({
        parent_elm: streamrecorder_promo.menu_body,
        text:'This VOD is not on the Twitch server. Try using Streamrecorder.'
      });

      addBuffer({parent_elm:streamrecorder_promo.menu_body, height: 8, width:400 });

      if(latest_recordings?.length){
        var near = filterRecorderVODsWithin24h({
          latest_recordings:latest_recordings,
          target:params,
        });
        addAvailableStreamRecorderInfo( { parent_elm:streamrecorder_promo.menu_body, recordings:near });
      }

      await delay(1444);
      if(load_fail){load_fail.remove();}
    }
  }
}


async function runKickSourceBuild(params){
  let rect = params.ref_elm?.getBoundingClientRect();
  let load_elm3 = addLoader({
    ...{ left: rect?.left, top: rect?.top },
    ...{ text: "checking resolutions" },
  });
  let valid_resolutions = await requestFromBackground({
      cmd: "getKickVideoStreamData",
      params: params,
  });
  // console.log( {valid_resolutions});
  if (load_elm3){ load_elm3.remove(); }
  if(valid_resolutions?.length){
    buildVideoViewer({
      ...params,
      ...{ valid_resolutions },
    });
  }else{
    let novod = addLoader({
      ...{ left: rect?.left, top: rect?.top },
      ...{ text: "VOD HAS BEEN REMOVED" },
    });
    await delay(3333);
    if (novod) { novod.remove(); }
  }
}
async function runTwitchSourceBuild(params){
  let rect = params.ref_elm?.getBoundingClientRect();
  let load_elm3 = addLoader({
    ...{ left: rect?.left, top: rect?.top },
    ...{ text: "checking resolutions" },
  });
  let valid_resolutions = await requestFromBackground({
      cmd: "getValidResolutions",
      params: params,
  });
  if (load_elm3){ load_elm3.remove(); }
  if(valid_resolutions?.length){
    buildVideoViewer({
      ...params,
      ...{ valid_resolutions },
    });
  }else{
    let novod = addLoader({
      ...{ left: rect?.left, top: rect?.top },
      ...{ text: "VOD HAS BEEN REMOVED" },
    });
    await delay(3333);
    if (novod) { novod.remove(); }
  }
}
// async function runTwitchSourceBuild_old(params) {
//   // console.log("runTwitchSourceBuild", params);
//   let rect = params.ref_elm.getBoundingClientRect();
//   let load_elm3 = addLoader({
//     ...{ left: rect?.left, top: rect?.top },
//     ...{ text: "checking resolutions" },
//   });

//   let valid_resolutions = await requestFromBackground({
//     cmd: "getValidResolutions",
//     params: params,
//   });
//   // console.log("valid_resolutions", valid_resolutions);
//   if (load_elm3) load_elm3.remove();
//   if (valid_resolutions) {
//     buildVideoViewer({
//       ...params,
//       ...{ valid_resolutions },
//     });
//     // console.log(valid_resolutions);
//   }
// }





/*

    BUILD VIDEO VIEWER

*/

async function getTwitchLivestreamPlaybackInfo(params){
  // console.log('getTwitchLivestreamPlaybackInfo');
  if(/twitch\.tv/.test(window.location.href)){
    // console.log('getTwitchLivestreamPlaybackInfo',params)
    let tokens = getTokensFromCookies();
    // console.log('getTwitchStreamInformation',{ ...tokens, ...params })
    var channel_info = await requestFromBackground({
      cmd: "getTwitchStreamInformation",
      params: { ...tokens, ...params, ...(channel_info?.channel_login ? {channel_login:channel_info?.channel_login} : {}) },
    });

    // console.log("getTwitchStreamInformation channel_info=>", channel_info);
    var livestream_playback_token = await requestFromBackground({
      cmd: "getLivestreamPlaybackToken",
      params: { ...tokens, ...params },
    });
    // console.log("livestream_playback_token=>", livestream_playback_token);
    var livestream_urls = await requestFromBackground({
      cmd: "getTwitchLivestreamUrl",
      params: { ...tokens, ...params },
    });
    // console.log("livestream_url=>", livestream_urls);
    return {livestream_urls,channel_info,livestream_playback_token}
  }else{
    return {}
  }
}

async function buildKickVideoViewer(params){
  var { channel_login, timestamp, valid_resolutions, title } = params;
  // console.log({params})
  var resolution_obj = valid_resolutions?.length ? valid_resolutions.map((r) => ({ [r.name]: r })).reduce((a, b) => ({ ...a, ...b })) : {};
  var video_viewer_cont = buildContainer({
    ...uiSettings(),
    ...{
      top: 28, left: 28, container_id: "tvd_video_viewer",
      header_height: 22, left_panel_width: 6, right_panel_width: 6, footer_height: 6, close_btn_px: 15,
      parent_elm: document.body, movable_footer: false,
    },
  });
  var video = ele("video");
  inlineStyler(video_viewer_cont.menu_body, `{background:#0b0c10; position:relative; overflow:hidden;}`);
  video_viewer_cont.menu_body.appendChild(video);
  a(video, [["autoplay", ""],["webkit-playsinline", ""],["playsinline", ""],["class", "pop_out_video"],]);


}




async function buildVideoViewer(params) {
  var { channel_login, timestamp, valid_resolutions, title } = params;
  // console.log({params})
  cleanupTwitchVideoViewer();
  var resolution_obj = valid_resolutions?.length ? valid_resolutions.map((r) => ({ [r.name]: r })).reduce((a, b) => ({ ...a, ...b })) : {};
  var video_viewer_cont = buildContainer({
    ...uiSettings(),
    ...{
      top: 28, left: 28, container_id: "tvd_video_viewer",
      header_height: 22, left_panel_width: 6, right_panel_width: 6, footer_height: 6, close_btn_px: 15,
      parent_elm: document.body, movable_footer: false,
      close_action: () => {
        cleanupTwitchVideoViewer();
        video_viewer_cont.cont.remove();
      },
    },
  });

  var video = ele("video");
  inlineStyler(video_viewer_cont.menu_body, `{background:#0b0c10; position:relative; overflow:hidden;}`);
  video_viewer_cont.menu_body.appendChild(video);
  a(video, [["autoplay", ""],["webkit-playsinline", ""],["playsinline", ""],["class", "pop_out_video"],]);

  let tokens = getTokensFromCookies();
  var [channel_info, livestream_playback_token, last_resolution] = await Promise.all([
    requestFromBackground({
      cmd: "getTwitchStreamInformation",
      params: { ...tokens, ...params },
    }),
    requestFromBackground({
      cmd: "getLivestreamPlaybackToken",
      params: { ...tokens, ...params },
    }),
    requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'last_resolution' } }),
  ]);
  var selected_resolution = last_resolution ? valid_resolutions?.filter(r => r.name == last_resolution)?.[0] || valid_resolutions?.[0] : valid_resolutions?.[0];

  var playlist = await attachSourceToVideoElm({
    is_live:  channel_info?.is_live === true && channel_info?.stream_id && valid_resolutions?.[0]?.stream_id && (channel_info?.stream_id == valid_resolutions?.[0]?.stream_id),
    vod: selected_resolution,
    // vod:valid_resolutions.at(-2),
    video: video,
    cls_btn: video_viewer_cont?.cls_btn,
    cont: video_viewer_cont?.cont,
    // livestream_urls: livestream_urls,
  });
  // console.log("playlist=>", playlist);

  var activePlaylist = playlist;
  var activeSelectedRes = selected_resolution;

    var vod_info_cont = ele();
    video_viewer_cont.menu_body.appendChild(vod_info_cont);
    a(vod_info_cont, [["class", "vod_info_cont"]]);
    let vodDateLabel = params?.created_at ? dateTimeString(params.created_at) : params.startDateTime ? dateTimeString(params.startDateTime) : params.published_at ? dateTimeString(params.published_at) : params.timestamp ? dateTimeString(params.timestamp) : "";
    let safeVodTitle = escapeHtml(title || "");
    vod_info_cont.innerHTML = `${vodDateLabel ? `<div class="tvd_vod_date">${escapeHtml(vodDateLabel)}</div>` : ""}${safeVodTitle ? `<div class="tvd_vod_title">${safeVodTitle}</div>` : ""}`;
    if (!vodDateLabel && !safeVodTitle) vod_info_cont.style.display = 'none';

    var controls_cont = ele();
    video_viewer_cont.menu_body.appendChild(controls_cont);
    a(controls_cont, [["class", "video_controls_cont"]]);
    var current_res_selection = selected_resolution?.name;
    var copy_m3u8_btn = null;
    if (selected_resolution?.source || params?.source) {
      copy_m3u8_btn = addBtnWithHoverTitle({
        parent_elm: controls_cont,
        btn_width: "1fr",
        btn_svg: "link",
        hover_text: "Copy m3u8",
        copy_text: selected_resolution?.source || resolution_obj?.source || params?.source,
      });
      copy_m3u8_btn.classList.add('tvd_rail_btn');
    }
    valid_resolutions.forEach((r) => {
      var res_option = addBtnWithHoverTitle({
        parent_elm: controls_cont,
        btn_width: "1fr",
        btn_text:r.name == "chunked" ? "source" : r.name == "audio_only" ? "audio" : r.name,
        hover_text: `Switch to ${r.name == "chunked" ? "source" : r.name}`,
      });
      a(res_option, [["data-res_option", r.name]]);
      res_option.classList.add("res_option");
      if (r.name == current_res_selection) {
        res_option.classList.add("checked");
      }
      res_option.addEventListener("click", async () => {
        await requestFromBackground({ cmd: 'setLocalStorage', params: { key: 'last_resolution', data: r?.name } });
        if (copy_m3u8_btn && r?.source) {
          copy_m3u8_btn.dataset.copyText = r.source;
        }
        let tokens = getTokensFromCookies();
        let channel_info = await requestFromBackground({
          cmd: "getTwitchStreamInformation",
          params: { ...tokens, ...params },
        });
        changeResolutionSelection({
          elm: res_option,
          data: r,
          parent_elm: controls_cont,
        });
        if (typeof showPlayerToast === 'function') {
          showPlayerToast(r.name == "chunked" ? "Source" : r.name == "audio_only" ? "Audio only" : r.name);
        }
        activeSelectedRes = r;
        let nextPl = await attachSourceToVideoElm({
          is_live: channel_info?.is_live === true && channel_info?.stream_id && r?.stream_id && (channel_info?.stream_id == r?.stream_id),
          is_update: true,
          vod: r,
          video: video,
          cls_btn: video_viewer_cont?.cls_btn,
          cont: video_viewer_cont?.cont,
        });
        if (nextPl) activePlaylist = nextPl;
      });
    });

    let rail_divider = ele();
    a(rail_divider, [['class', 'tvd_rail_divider']]);
    controls_cont.appendChild(rail_divider);

    const resolveActiveDownloadPayload = async () => {
      var last_resolution = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'last_resolution' } });
      var chosen = activeSelectedRes || (last_resolution ? valid_resolutions?.filter(r => r.name == last_resolution)?.[0] : null) || valid_resolutions?.[0];
      if (!chosen) return null;
      var plVod = activePlaylist?.vod || playlist?.vod || params;
      var resLabel = chosen.name == 'chunked' ? 'source' : chosen.name;
      return {
        channel_login: plVod?.channel_login || params?.channel_login,
        timestamp: plVod?.timestamp || params?.timestamp,
        resolution: resLabel,
        filename: `${plVod?.channel_login || params?.channel_login || ''}_${plVod?.timestamp || params?.timestamp || ''}_${resLabel}`,
        source: chosen.source,
        chosenRes: chosen,
      };
    };

    // PRIMARY: Local In-Page Download (no redirect, stays right on page!)
    let dl_local_btn = addBtnWithHoverTitle({
      parent_elm: controls_cont,
      btn_width: "1fr",
      btn_svg: "dl_svg",
      hover_text: "Download here (Local)",
    });
    a(dl_local_btn, [['id', 'tvd_dl_local_btn']]);
    dl_local_btn.classList.add('tvd_rail_btn', 'tvd_rail_dl_primary');
    dl_local_btn.addEventListener("click", async () => {
      let payload = await resolveActiveDownloadPayload();
      if (!payload) return;
      let plData = (activePlaylist?.vod?.source === payload.source) ? activePlaylist?.playlist?.data : null;
      openLocalDownloadPanel({
        channel_login: payload.channel_login,
        timestamp: payload.timestamp,
        resolution: payload.chosenRes.name,
        filename: payload.filename,
        source: payload.source,
        valid_resolutions: valid_resolutions,
        fragments: plData?.fragments || null,
        is_mp4: plData?.is_mp4,
        init_uri: plData?.init_uri,
        video_elm: video,
        ref_rect: video_viewer_cont.cont.getBoundingClientRect(),
      });
    });

    // SECONDARY: External voddownloader.com tab
    let dl_ext_btn = addBtnWithHoverTitle({
      parent_elm: controls_cont,
      btn_width: "1fr",
      btn_svg: "external_link",
      hover_text: "Open on voddownloader.com",
    });
    a(dl_ext_btn, [['id', 'tvd_dl_ext_btn']]);
    dl_ext_btn.classList.add('tvd_rail_btn', 'tvd_rail_dl_ext');
    dl_ext_btn.addEventListener("click", async () => {
      let payload = await resolveActiveDownloadPayload();
      if (!payload) return;
      var data_send = btoaJSON({
        channel_login: payload.channel_login,
        timestamp: payload.timestamp,
        resolution: payload.resolution,
        filename: payload.filename,
        source: payload.source,
      });
      window.open(`https://voddownloader.com/?data=${data_send}`);
    });

    let fullscreen = addBtnWithHoverTitle({
      parent_elm: controls_cont,
      btn_width: "1fr",
      btn_svg: "fullscreen",
      hover_text: "Fullscreen (F)",
    });
    fullscreen.classList.add('tvd_rail_btn');
    fullscreen.addEventListener('click', () => {
      toggleVideoViewerFullscreen();
    });

    function changeResolutionSelection(params) {
      var { elm, parent_elm } = params;
      Array.from(cn(parent_elm, "checked") || [])?.forEach((itm) => { itm.classList.remove("checked"); });
      elm.classList.add("checked");
    }
    if(document.getElementById('tvd_chat_viewer_cont')){document.getElementById('tvd_chat_viewer_cont').remove()}
    if(params?.vod_id){
      buildChatContainer({ ...params, ...{video:video} });
    } else if (params?.channel_login && params?.timestamp && is_twitch) {
      // Non-blocking archived chat check via recent-messages.robotty.de for hidden/deleted VODs
      (async () => {
        let baseTs = Number(params.timestamp);
        if (!baseTs || isNaN(baseTs)) return;
        let probeDurMs = Math.max(600000, Math.min(Number(params.duration || 0), 3600000));
        let robotty_chat = await requestFromBackground({
          cmd: 'getRobottyChats',
          params: {
            after: baseTs,
            before: baseTs + probeDurMs,
            limit: 5,
            channel_login: params.channel_login,
            timestamp: baseTs,
          },
        });
        if (robotty_chat?.messages?.length && video.isConnected && !document.getElementById('tvd_chat_viewer_cont')) {
          buildChatContainer({ ...params, video: video, is_robotty: true });
        }
      })();
    }

  // console.log("twitch_livestream_info", twitch_livestream_info);
}





async function addVODViewButtonToTwitchMenu() {
  if (!/twitch.tv\/videos\/\d+/.test(window.location.href)) return;
  await delay(1111);
  if (!/twitch.tv\/videos\/\d+/.test(window.location.href)) return;
  var page_channel_login = getChannelLogin();
  var tokens = getTokensFromCookies();
  var vods = await getCachedAvailableVODinfo(page_channel_login, tokens);
  // console.log({ vods });
  let vod_id = /(?<=twitch.tv\/videos\/)\d+/.exec(window.location.href)?.[0];
  let vod = vods?.filter(r => r.vod_id == vod_id)?.[0];
  let second_vod_view_btn = await addViewVODBtnToLayoutBar();
  if (!second_vod_view_btn) return;

  if(!vod){
    let fallbackVod = await requestFromBackground({
      cmd: 'getVideoById',
      params: { ...tokens, vod_id },
    });
    let resolved = fallbackVod?.source ? fallbackVod : await getCurrentVODHighlightSource();
    second_vod_view_btn.addEventListener('click', async () => {
      if (resolved?.source) {
        runTwitchSourceBuild({ ...resolved, ...{ ref_elm: second_vod_view_btn?.parentElement } });
      } else if (fallbackVod?.stream_id && fallbackVod?.timestamp && fallbackVod?.channel_login) {
        getStreamInformationAndBuildUI({ ...fallbackVod, ref_elm: second_vod_view_btn?.parentElement });
      }
    });
  }else{
    second_vod_view_btn.addEventListener('click', async () => {
      runTwitchSourceBuild({ ...vod, ...{ ref_elm: second_vod_view_btn?.parentElement } });
    });
  }
}




var current_pathname = window.location.pathname;
var _tvdPageStateTimer = null;
const _tvdLoggedLiveMap = new Map();

function _tvdLogCurrentLiveChannel() {
  let ch = getChannelLogin();
  if (!ch || /^(directory|videos|downloads|settings|subscriptions|wallet|inventory|drops|turbo|jobs|p|u|search|moderator|categories|browse)$/i.test(ch)) return;
  let now = Date.now();
  let key = `${is_kick ? 'k' : 't'}:${ch}`;
  let last = _tvdLoggedLiveMap.get(key) || 0;
  if (now - last < 300000) return;
  _tvdLoggedLiveMap.set(key, now);
  if (is_twitch) {
    requestFromBackground({
      cmd: 'recordSeenLiveStream',
      params: { ...getTokensFromCookies(), channel_login: ch },
    });
  } else if (is_kick) {
    requestFromBackground({
      cmd: 'recordSeenKickLiveStream',
      params: { channel_login: ch },
    });
  }
}

function pageStateChange(e){
  if (e?.target?.closest?.('#init_tvd_program_btn, #tvd_main_cont, #tvd_recent_streams_cont, #tvd_settings_cont, #tvd_video_viewer, #tvd_local_dl_cont')) {
    current_pathname = window.location.pathname;
    return;
  }
  if (_tvdPageStateTimer) clearTimeout(_tvdPageStateTimer);
  _tvdPageStateTimer = setTimeout(() => {
    _tvdPageStateTimer = null;
    if(current_pathname != window.location.pathname){
      current_pathname = window.location.pathname;
      addVODViewBypass();
      addVODViewButtonToTwitchMenu();
      resetMainBtnIndexForTheatreMode();
      addDownloadStoryBtn();
      setTimeout(_tvdLogCurrentLiveChannel, 1800);
      if(document.getElementById('tvd_main_cont')){
        document.getElementById('tvd_main_cont').remove()
      }
      if(document.getElementById('tvd_recent_streams_cont')){
        document.getElementById('tvd_recent_streams_cont').remove()
      }
    }
  }, 1111);
}


function _tvdOnPageReady(fn) {
  if (document.readyState === "complete") {
    fn();
  } else {
    window.addEventListener("load", fn, { once: true });
  }
}

if(!/twitch\.tv\/popout\/\w+\/\w+/.test(window.location.href) && /twitch\.tv|kick\.com/.test(window.location.href)){//|kick\.com
  document.body.addEventListener('keyup', removeMainBtnZindex);
  document.body.addEventListener('click', pageStateChange);
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.fullscreenElement) return;
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable)) {
      if (active.classList.contains('tvd_vod_filter') && active.value) {
        active.value = '';
        active.dispatchEvent(new Event('input'));
      }
      return;
    }
    const dismissOrder = ['tvd_search_dropdown', 'tvd_filename_format_cont', 'tvd_settings_cont', 'tvd_updates_cont', 'streamrecorder_promo', ...(window._tvdLocalDlActive ? [] : ['tvd_local_dl_cont']), 'tvd_recent_streams_cont', 'tvd_main_cont'];
    for (let i = 0; i < dismissOrder.length; i++) {
      let el = gi(document, dismissOrder[i]);
      if (el) {
        el.remove();
        break;
      }
    }
  });
  _tvdOnPageReady(async ()=>{
   let color_settings = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'main_app_colors' } });
   if(color_settings == 'darkmode'){
     color_mode = 'darkmode';
   }else{
     color_mode = 'lightmode'
   }
    await delay(10);
    addVODViewBypass();
    addVODViewButtonToTwitchMenu();
    setCSS('tvd_main_app_css',getMainAppCss());
    setCSS('tvd_logo_app_css', getLogoCSS())
    addInitTVDBtn();
    addDownloadStoryBtn();
    setTimeout(_tvdLogCurrentLiveChannel, 2200);
  });

}

if(/(voddownloader\.com)\/\?data\=/.test(window.location.href)){
  _tvdOnPageReady(async ()=> {
    let color_settings = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'main_app_colors' } });
    if(color_settings == 'darkmode'){
      color_mode = 'darkmode';
    }else{
      color_mode = 'lightmode'
    }
    let data = atobJSON(/(?<=data\=).+/.exec(window.location.href)?.[0]);
    buildDownloadVODUI({
      start_in:'downloads',
      filename:data.filename,
      channel_login:data?.channel_login,
      timestamp:data?.timestamp,
      resolution:data?.resolution,
      // fragments: playlist?.playlist?.data?.fragments,
      source: data?.source,
      // parent_elm:video_viewer_cont.menu_body,
      // actor:dl_btn,
    });
    setCSS('tvd_main_app_css',getMainAppCss());
  });

}
