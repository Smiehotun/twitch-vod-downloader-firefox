
async function addCustomVideoControls(params){
	var {data_ref,seeker_adjustment,video} = params;
	if(document.getElementById('custom_video_controls_cont')){document.getElementById('custom_video_controls_cont').remove()}
  let cont = ele();
  a(cont, [['id', 'custom_video_controls_cont'],['class','custom_video_controls_cont']]);
	appender({...{cont:cont},...params});

  let control_cont = ele();
  cont.appendChild(control_cont);
  inlineStyler(control_cont,`{background:transparent; width:100%; margin-bottom:2px;}`);

  let seeker_cont = ele();
  inlineStyler(seeker_cont, `{position:relative; width:100%;}`);
  control_cont.appendChild(seeker_cont);

  let seek_tooltip = ele();
  a(seek_tooltip, [['class', 'tvd_seek_tooltip']]);
  seeker_cont.appendChild(seek_tooltip);

  let seeker_input = ele('input');
  a(seeker_input,[['id','seeker_video_input'],['type','range'],['min',(data_ref?.min||0)],['max',(data_ref?.max)],['value',data_ref.current_time]]);
  inlineStyler(seeker_input,`{width:100%; display:block;}`);
  seeker_cont.appendChild(seeker_input);

  seeker_input.addEventListener('mousemove', (e) => {
    let rect = seeker_input.getBoundingClientRect();
    if (!rect.width) return;
    let ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    let minVal = parseFloat(seeker_input.getAttribute('min')) || 0;
    let maxVal = parseFloat(seeker_input.getAttribute('max')) || 0;
    let hoverSec = Math.floor(minVal + ratio * (maxVal - minVal));
    seek_tooltip.textContent = parseTimeOffset(hoverSec);
    let px = Math.max(30, Math.min(rect.width - 30, e.clientX - rect.left));
    seek_tooltip.style.left = `${px}px`;
    seek_tooltip.classList.add('visible');
  });
  seeker_input.addEventListener('mouseleave', () => {
    seek_tooltip.classList.remove('visible');
  });

  let info_cont = ele();
  cont.appendChild(info_cont);
  inlineStyler(info_cont, `{display:flex; flex-wrap:nowrap; align-items:center; justify-content:space-between; gap:8px; width:100%;}`);

    let left_control = ele();
    info_cont.appendChild(left_control);
    inlineStyler(left_control, `{display:flex; align-items:center; gap:6px; min-width:0;}`);

    let right_control = ele();
    info_cont.appendChild(right_control);
    inlineStyler(right_control, `{display:flex; align-items:center; gap:4px; flex-shrink:0;}`);

      let play_pause = ele();
      a(play_pause, [['class', 'tvd_player_btn']]);
      left_control.appendChild(play_pause);
      play_pause.innerHTML = svgs()?.controls_pause;

      let backward = ele();
      a(backward, [['id', 'seek_backward'], ['class', 'tvd_player_btn']]);
      left_control.appendChild(backward);
      backward.innerHTML = svgs()?.backward.replace(/\d+(?=<\/text>)/,seeker_adjustment);

      let forward = ele();
      left_control.appendChild(forward);
      a(forward, [['id', 'seek_forward'], ['class', 'tvd_player_btn']]);
      forward.innerHTML = svgs()?.forward.replace(/\d+(?=<\/text>)/,seeker_adjustment);

      let current_seek = ele();
      left_control.appendChild(current_seek);
      inlineStyler(current_seek,`{width:fit-content; text-align:left; color:#ffffff; font-size:11.5px; font-variant-numeric:tabular-nums; white-space:nowrap; margin-left:4px; opacity:0.92;}`);

      let speed_cont = ele();
      a(speed_cont, [['class', 'speed_cont']]);
      right_control.appendChild(speed_cont);
      inlineStyler(speed_cont, `{color:#ffffff; display:flex; align-items:center; gap:4px;}`);

        let speed_display = ele();
        a(speed_display, [['class', 'speed_display']]);
        speed_cont.appendChild(speed_display);
        speed_display.textContent = '1.00x';

        let speed_bar = ele('input');
        a(speed_bar, [['type', 'range'], ['min', '25'], ['max','400'],['class', 'speed_bar'],['value','100']]);
        speed_cont.appendChild(speed_bar);

        let speed_btn = ele();
        a(speed_btn, [['class', 'tvd_player_btn']]);
        speed_cont.appendChild(speed_btn);
        speed_btn.innerHTML = svgs()?.speed || '';

        let volume_cont = ele();
        a(volume_cont, [['class', 'volume_cont']]);
        inlineStyler(volume_cont,`{display:flex; align-items:center; gap:4px;}`);
        right_control.appendChild(volume_cont);

          let volume_btn = ele();
          a(volume_btn, [['class', 'tvd_player_btn']]);
          volume_cont.appendChild(volume_btn);
          volume_btn.innerHTML = svgs()?.volume || '';

          let volume_bar = ele('input');
          a(volume_bar, [['type','range'],['min','0'],['max','100'],['class', 'volume_bar']]);
          volume_cont.appendChild(volume_bar);

          let tvd_settings_volume = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'tvd_settings_volume' } });
          volume_bar.value = (tvd_settings_volume) || 60;

	current_seek.textContent = parseTimeOffset(data_ref.current_time) || '';
	updateSeekerDisplay({data_ref,seeker_input,current_seek})




  let seeker_params = {
  	...{seeker_input,current_seek},
    ...{
      data_ref:{
        ...data_ref,
        ...{current_time:seeker_input.value}
      }
		}
	};
  if (video._tvdClickHandler) {
    video.removeEventListener('click', video._tvdClickHandler);
  }
  if (video._tvdDblClickHandler) {
    video.removeEventListener('dblclick', video._tvdDblClickHandler);
  }
  if (video._tvdPlayHandler) {
    video.removeEventListener('play', video._tvdPlayHandler);
  }
  if (video._tvdPauseHandler) {
    video.removeEventListener('pause', video._tvdPauseHandler);
  }
  video._tvdClickHandler = () => {
    switchPlayPause({ actor: play_pause, video: video });
  };
  video._tvdDblClickHandler = () => {
    if (typeof toggleVideoViewerFullscreen === 'function') toggleVideoViewerFullscreen();
  };
  video._tvdPlayHandler = () => {
    play_pause.innerHTML = svgs()?.controls_pause;
  };
  video._tvdPauseHandler = () => {
    play_pause.innerHTML = svgs()?.controls_play;
  };
  video.addEventListener('click', video._tvdClickHandler);
  video.addEventListener('dblclick', video._tvdDblClickHandler);
  video.addEventListener('play', video._tvdPlayHandler);
  video.addEventListener('pause', video._tvdPauseHandler);
  play_pause.addEventListener('click', () => {
    switchPlayPause({ actor: play_pause, video: video });
  });
	seeker_input.addEventListener('input',()=>{
	    video.currentTime = parseInt(seeker_input.value);
      updateSeekerDisplay({
      ...{seeker_input,current_seek},
      ...{
        data_ref:{
          ...data_ref,
          ...{current_time:seeker_input.value}
        }
      }
    })
  });
  addSeekWithArrowKeys({
    video,
    play_pause,
    volume_bar,
    volume_btn,
    speed_bar,
    speed_display,
    seeker_adjustment,
  });
  return {cont,forward,backward,play_pause,seeker_input,current_seek,volume_bar,volume_btn,speed_display,speed_bar,speed_btn}
}

function switchPlayPause(params){
	var {actor,video} =params;
  var id = actor.getElementsByTagName('svg')?.[0]?.id;
	if(id == 'pause_svg'){
    if (video) { video.pause()}
  	actor.innerHTML = svgs()?.controls_play;
  }else{
    if (video) { video.play()}
  	actor.innerHTML = svgs()?.controls_pause;
  }
}

function updateSeekerDisplay(params){
  var {ref_elm,data_ref,seeker_input,current_seek,seek_time,video} = params;
  var vod_delay = 32;
  if (!current_seek._tvdCurSpan) {
    inlineStyler(current_seek,`{width:fit-content; color:#ffffff;}`);
    current_seek.textContent = '';
    current_seek._tvdCurSpan = document.createElement('span');
    current_seek._tvdMaxSpan = document.createElement('span');
    current_seek.appendChild(current_seek._tvdCurSpan);
    current_seek.appendChild(current_seek._tvdMaxSpan);
  }
  let variable_max = data_ref.is_live === true ? Math.floor((Date.now() - data_ref.stream_start_timestamp) / 1000)-vod_delay : 0;
  let max = data_ref?.is_live ? variable_max : data_ref.max;
  let max_color = data_ref?.is_live ? (data_ref.current_time >= variable_max ? '#eb4034' : '#59eb31') : '#ffffff';
  let curText = `${parseTimeOffset(data_ref.current_time) || ''} / `;
  let maxText = parseTimeOffset(max);
  if (current_seek._tvdCurSpan.textContent !== curText) {
    current_seek._tvdCurSpan.textContent = curText;
  }
  if (current_seek._tvdMaxSpan.textContent !== maxText) {
    current_seek._tvdMaxSpan.textContent = maxText;
  }
  if (current_seek._tvdLastColor !== max_color) {
    current_seek._tvdLastColor = max_color;
    current_seek._tvdMaxSpan.style.color = max_color;
  }
  if(data_ref?.max && seeker_input._tvdLastMax !== max) {
    seeker_input._tvdLastMax = max;
    seeker_input.setAttribute('max', max);
  }
}


async function addSeekWithArrowKeys(params) {
  var { video, play_pause, volume_bar, volume_btn, speed_bar, speed_display, seeker_adjustment } = params;
  var arrow_key_seek_setting = await requestFromBackground({ cmd: 'getLocalStorage', params: { key: 'arrow_key_seek_setting' } });
  var seekStep = parseFloat(arrow_key_seek_setting || 5);
  var defaultJump = parseFloat(seeker_adjustment || 30);
  if (window._tvdArrowKeyHandler) {
    window.removeEventListener('keydown', window._tvdArrowKeyHandler);
  }
  window._tvdArrowKeyHandler = (e) => {
    if (!video || !video.isConnected) {
      window.removeEventListener('keydown', window._tvdArrowKeyHandler);
      window._tvdArrowKeyHandler = null;
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable)) {
      return;
    }
    const key = e.key;
    if (key === ' ' || key === 'k' || key === 'K') {
      e.preventDefault();
      if (play_pause) switchPlayPause({ actor: play_pause, video });
      if (typeof showPlayerToast === 'function') showPlayerToast(video.paused ? 'Paused' : 'Playing');
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      e.preventDefault();
      let step = e.shiftKey ? defaultJump : seekStep;
      let delta = key === 'ArrowLeft' ? -step : step;
      seekWithArrowKeys({ video, seek: delta });
      if (typeof showPlayerToast === 'function') showPlayerToast(`${delta > 0 ? '+' : ''}${delta}s`);
      return;
    }
    if (key === 'j' || key === 'J' || key === 'l' || key === 'L') {
      e.preventDefault();
      let delta = (key === 'j' || key === 'J') ? -defaultJump : defaultJump;
      seekWithArrowKeys({ video, seek: delta });
      if (typeof showPlayerToast === 'function') showPlayerToast(`${delta > 0 ? '+' : ''}${delta}s`);
      return;
    }
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      e.preventDefault();
      let cur = Math.round((video.volume || 0) * 100);
      let next = Math.max(0, Math.min(100, cur + (key === 'ArrowUp' ? 5 : -5)));
      video.volume = next / 100;
      if (volume_bar) volume_bar.value = next;
      if (volume_btn) volume_btn.innerHTML = next === 0 ? svgs()?.muted : svgs()?.volume;
      requestFromBackground({ cmd: 'setLocalStorage', params: { key: 'tvd_settings_volume', data: String(next) } });
      if (typeof showPlayerToast === 'function') showPlayerToast(next === 0 ? 'Muted' : `Volume ${next}%`);
      return;
    }
    if (key === 'm' || key === 'M') {
      e.preventDefault();
      if (volume_btn) volume_btn.click();
      return;
    }
    if (key === 'f' || key === 'F') {
      e.preventDefault();
      if (typeof toggleVideoViewerFullscreen === 'function') toggleVideoViewerFullscreen();
      return;
    }
    if (key === '<' || key === '>') {
      e.preventDefault();
      let cur = Math.round((video.playbackRate || 1) * 100);
      let next = Math.max(25, Math.min(400, cur + (key === '>' ? 25 : -25)));
      let rate = next / 100;
      video.playbackRate = rate;
      if (speed_bar) speed_bar.value = next;
      if (speed_display) speed_display.textContent = `${rate.toFixed(2)}x`;
      if (typeof showPlayerToast === 'function') showPlayerToast(`${rate.toFixed(2)}x`);
      return;
    }
  };
  window.addEventListener('keydown', window._tvdArrowKeyHandler);
}
function seekWithArrowKeys(params){
  var { video,seek } = params;
  let raw = (video.currentTime || 0) + seek;
  if (raw < 0) raw = 0;
  if (video.duration && isFinite(video.duration) && raw > video.duration) raw = video.duration;
  video.currentTime = raw;
}
