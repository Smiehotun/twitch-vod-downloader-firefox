function getLogoCSS() { return `
      .ll_1_logo_v5{
          transform:translate(-0px,-4px);
      }
      .ll_1_logo_v4{
          transform:translate(-0px,-5.5px);
      }
      .ll_1_logo_v3{
          transform:translate(-0px,-6.5px);
      }
      .ll_1_logo_v2{
          transform:translate(-0px,-7.5px);
      }
      .ll_1_logo_v1{
          transform:translate(-0px,-8.5px);
      }

      .rightlogo_v5{
          transform:translate(-0px,-4.5px);
      }
      .rightlogo_v4{
          transform:translate(-0px,-3px);
      }
      .rightlogo_v3{
          transform:translate(-0px,-2px);
      }
      .rightlogo_v2{
          transform:translate(-0px,-1px);
      }
      .rightlogo_v1{
          transform:translate(-0px,-0px);
      }
      .left_vlogo{
          visibility:hidden;
          transform:translate(-0px,-2px);
      }
      #tvd_clipper_logo:hover .vlogo{
          transition:transform 200ms cubic-bezier(.22,1,.36,1);
          transform:translate(-0px,0px);
      }
      #tvd_clipper_logo:hover .ll_vlogo{
          visibility:hidden;
      }
      #tvd_clipper_logo:hover .left_vlogo{
          visibility:visible;
      }
      #tvd_clipper_logo:active .left_vlogo{
          transform:rotate(17deg) translate(2.4px,-0.3px);
          visibility:visible;
      }
      .d_vlogo{
          transform:translate(-0px,1.6px);
      }
      #tvd_clipper_logo{
          transition:transform 220ms cubic-bezier(.22,1,.36,1);
          transform:rotate(-90deg);
      }
      #tvd_clipper_logo:hover{
          transform:rotate(0deg);
      }
`}
function getMainAppCss(){
  const c = main_app_colors();
  const isDark = color_mode === 'darkmode';
  const borderSubtle = c?.border_subtle || (isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.09)');
  const hoverBg = c?.hover_bg || (isDark ? 'rgba(255,255,255,0.065)' : 'rgba(15,23,42,0.045)');
  const surfaceAlt = c?.surface_alt || (isDark ? '#21242e' : '#f6f8fb');
  const cardShadow = isDark
    ? '0 14px 34px rgba(0, 0, 0, 0.52), 0 2px 8px rgba(0, 0, 0, 0.34)'
    : '0 12px 30px rgba(15, 23, 42, 0.16), 0 2px 8px rgba(15, 23, 42, 0.07)';
  const btnShadow = isDark
    ? '0 1px 2px rgba(0, 0, 0, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.035)'
    : '0 1px 2px rgba(15, 23, 42, 0.05)';
  const btnHoverShadow = isDark
    ? '0 4px 12px rgba(0, 0, 0, 0.40), 0 0 0 1px rgba(219, 16, 118, 0.32)'
    : '0 3px 10px rgba(15, 23, 42, 0.09), 0 0 0 1px rgba(219, 16, 118, 0.24)';

  return `
  .fill_contrast_icon{
    fill:${c?.contrast_icon};
  }
  .stroke_contrast_icon{
    stroke:${c?.contrast_icon};
  }
  .fill_menu_bg{
    fill:${c?.menu_bg};
  }
  .fill_bg{
    fill:${c?.bg};
  }
  .fill_icon_color{
    fill:${c?.icon_color};
  }
  .stroke_icon_color{
    stroke:${c?.icon_color};
  }
  .whitetext{
    color: #ffffff !important;
  }
  .build_container,
  .build_container *,
  #download_view_holder,
  #download_view_holder * {
    box-sizing: border-box;
  }
  @keyframes tvd-panel-in {
    from {
      opacity: 0;
      transform: translateY(6px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
  .build_container {
    background:${main_background_gradient() || c?.bg};
    color: ${c?.text};
    font-family: Inter, 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    -webkit-font-smoothing: antialiased;
    border-radius: 11px !important;
    box-shadow: ${cardShadow} !important;
    border: 1px solid ${borderSubtle};
    animation: tvd-panel-in 180ms cubic-bezier(.22,1,.36,1);
  }
  .build_container.tvd_dragging {
    animation: none;
    transition: none !important;
  }
  .drag_actor_head {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .drag_actor_head::after {
    content: '';
    width: 28px;
    height: 3px;
    border-radius: 999px;
    background: ${isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.16)'};
    transition: width 180ms cubic-bezier(.22,1,.36,1), background-color 150ms ease;
    pointer-events: none;
  }
  .drag_actor_head:hover::after {
    width: 38px;
    background: ${isDark ? 'rgba(255,255,255,0.34)' : 'rgba(15,23,42,0.32)'};
  }
  .bg_000000 .drag_actor_head::after,
  .bg_1c1c1c .drag_actor_head::after,
  .bg_9047ff .drag_actor_head::after,
  .bg_glower .drag_actor_head::after,
  .bg_gradient .drag_actor_head::after {
    background: rgba(255,255,255,0.28);
  }
  .bg_000000 .drag_actor_head:hover::after,
  .bg_1c1c1c .drag_actor_head:hover::after,
  .bg_9047ff .drag_actor_head:hover::after,
  .bg_glower .drag_actor_head:hover::after,
  .bg_gradient .drag_actor_head:hover::after {
    background: rgba(255,255,255,0.52);
  }
  #init_tvd_program_btn .drag_actor_head::after,
  #tvd_chat_viewer_cont .drag_actor_head::after,
  #tvd_local_dl_cont .drag_actor_head::after {
    display: none;
  }
  #init_tvd_program_btn.build_container {
    animation: none;
    border-radius: 9px !important;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.26), 0 0 0 1px rgba(255,255,255,0.08) !important;
    transition: top 200ms cubic-bezier(.22,1,.36,1), left 200ms cubic-bezier(.22,1,.36,1), transform 150ms cubic-bezier(.22,1,.36,1), box-shadow 180ms ease;
  }
  #init_tvd_program_btn.build_container.tvd_dragging {
    transition: none !important;
  }
  #init_tvd_program_btn.build_container:hover {
    transform: translateY(-1px) scale(1.05);
    box-shadow: 0 5px 16px rgba(0, 0, 0, 0.34), 0 0 0 1.5px ${c?.edge}77 !important;
  }
  #init_tvd_program_btn.build_container:active {
    transform: scale(0.94);
  }
  #init_tvd_program_btn .menu_body {
    border: none !important;
    box-shadow: none !important;
  }
  .menu_body{
    background:${c?.menu_bg};
    color: ${c?.text};
    border-radius: 8px !important;
    border: 1px solid ${borderSubtle};
    scrollbar-width: thin;
    scrollbar-color: ${isDark ? 'rgba(255,255,255,0.20) transparent' : 'rgba(15,23,42,0.18) transparent'};
  }
  .custom_checkbox{
    border-radius: 5px;
    border: 1.5px solid ${c?.contrast_icon}70;
    appearance: none;
    -webkit-appearance: none;
    outline: none;
    cursor: pointer;
    accent-color: ${c?.edge};
    transition: border-color 150ms ease, background-color 150ms ease, transform 120ms ease;
  }
  .custom_checkbox:hover{
    border-color: ${c?.edge};
  }
  .custom_checkbox:checked{
    appearance: auto;
    accent-color: ${c?.edge};
    border-color: ${c?.edge};
    background-color: ${c?.edge};
  }
  .pad8 {
    padding:8px;
  }
  .gen_btn {
    background-color: ${surfaceAlt};
    color: ${c?.text};
    border: 1px solid ${borderSubtle};
    box-shadow: ${btnShadow};
    transition: background-color 140ms ease, border-color 150ms ease, box-shadow 160ms ease, transform 120ms cubic-bezier(.22,1,.36,1);
  }
  .gen_btn:hover {
    background-color: ${hoverBg};
    border-color: ${c?.edge}55;
    box-shadow: ${btnHoverShadow};
    transform: translateY(-1px);
  }
  .gen_btn:active {
    transform: translateY(0px) scale(0.985);
    box-shadow: ${btnShadow};
  }
  .tvd_play_ico {
    transition: transform 150ms cubic-bezier(.22,1,.36,1);
  }
  .gen_btn:hover .tvd_play_ico {
    transform: translateX(1.5px);
  }
  .tvd_gear_ico {
    transition: transform 280ms cubic-bezier(.22,1,.36,1);
  }
  .gen_btn:hover .tvd_gear_ico {
    transform: rotate(45deg);
  }
  .tvd_swatch {
    transition: transform 160ms cubic-bezier(.22,1,.36,1), box-shadow 160ms ease;
  }
  .tvd_swatch:hover {
    transform: scale(1.22);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
  }
  .move_btn {
    background-color: ${surfaceAlt};
    border: 1px solid ${borderSubtle};
    box-shadow: ${btnShadow};
    padding: 3px 6px;
    transition: border-color 140ms ease, box-shadow 150ms ease, background-color 140ms ease;
  }
  .move_btn:hover{
    border-color: ${c?.edge}66;
    box-shadow: ${btnHoverShadow};
  }
  .move_btn:active {
    background:${c?.edge}1a;
    border-color: ${c?.edge};
  }

  .hover_btn {
    cursor: pointer;
    border-radius: 50%;
    opacity: 0.9;
    transition: opacity 140ms ease, transform 180ms cubic-bezier(.22,1,.36,1), box-shadow 150ms ease, background-color 150ms ease, color 150ms ease;
    user-select: none;
  }
  .tvd_close_btn {
    background-color: ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.09)'};
    color: ${isDark ? 'rgba(255,255,255,0.78)' : 'rgba(15,23,42,0.68)'};
  }
  .bg_000000 .tvd_close_btn,
  .bg_1c1c1c .tvd_close_btn,
  .bg_9047ff .tvd_close_btn,
  .bg_glower .tvd_close_btn,
  .bg_gradient .tvd_close_btn {
    background-color: rgba(255,255,255,0.18);
    color: #ffffff;
  }
  .bg_f0f0f0 .tvd_close_btn {
    background-color: rgba(15,23,42,0.10);
    color: #1e2430;
  }
  .bg_f0f0f0 .resize_svg path {
    stroke: #1e2430;
  }
  .tvd_close_btn:hover {
    opacity: 1;
    background-color: #ef4444 !important;
    color: #ffffff !important;
    transform: scale(1.08) rotate(90deg);
    box-shadow: 0 2px 8px rgba(239, 68, 68, 0.38);
  }
  .tvd_close_btn:active {
    transform: scale(0.94) rotate(90deg);
  }
  .automargin{
    margin:auto;
  }
  .base_font{
    font-size:1em;
  }
  .textarea {
    outline: none !important;
    border-radius: 7px !important;
    border: 1px solid ${borderSubtle} !important;
    background: ${surfaceAlt} !important;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, ${isDark ? '0.26' : '0.035'}) !important;
    color: ${c?.text} !important;
    font-family: inherit;
    font-size: 12px;
    transition: border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease;
  }
  .textarea:hover {
    border-color: ${isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.22)'} !important;
  }
  .textarea:focus,
  .textarea:active {
    background: ${c?.menu_bg} !important;
    border-color: ${c?.edge} !important;
    box-shadow: 0 0 0 2.5px ${c?.edge}28 !important;
  }
  .textarea::placeholder {
    color:${c?.placeholder};
    opacity: 1;
  }
  .textarea::-ms-input-placeholder {
    color: ${c?.placeholder};
  }
  .textarea.input-error {
    border-color: #ef4444 !important;
    box-shadow: 0 0 0 2.5px rgba(239, 68, 68, 0.22) !important;
  }
  .build_container select,
  #download_view_holder select {
    border-radius: 7px;
    border: 1px solid ${borderSubtle};
    background-color: ${surfaceAlt};
    color: ${c?.text};
    padding: 4px 9px;
    font-family: inherit;
    font-size: 12px;
    font-weight: 500;
    outline: none;
    cursor: pointer;
    transition: border-color 140ms ease, box-shadow 140ms ease;
  }
  .build_container select:hover,
  #download_view_holder select:hover {
    border-color: ${c?.edge}88;
  }
  .build_container select:focus,
  #download_view_holder select:focus {
    border-color: ${c?.edge};
    box-shadow: 0 0 0 2.5px ${c?.edge}26;
  }
  .build_container input[type="range"] {
    accent-color: ${c?.edge};
    cursor: pointer;
    outline: none;
  }
  .build_container input[type="range"]::-moz-focus-outer {
    border: 0;
  }
  .load_box{
    border-radius: 999px;
    padding:2px;
    color:transparent;
    background:transparent;
    font-weight: 600;
  }

  /* Preview Sprite Thumbnails */
  .tvd_thumb_wrap {
    width: 60px;
    height: 34px;
    border-radius: 5px;
    overflow: hidden;
    flex-shrink: 0;
    background: ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)'};
  }
  .tvd_thumb_sprite {
    display: block;
    position: relative;
    line-height: 0;
  }
  .tvd_thumb_static {
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .preview_img {
    display: block !important;
    width: 60px !important;
    height: auto !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    border-radius: 0;
    will-change: transform;
    transform: translate3d(0px, 0px, 0px);
    animation: preview_img 33s infinite;
    animation-timing-function: cubic-bezier(0,1.19,.2,1);
  }
  @keyframes preview_img {
    0%   { transform: translate3d(0px, 0px, 0px); }
    6%   { transform: translate3d(0px, -33.75px, 0px); }
    12%  { transform: translate3d(0px, -67.5px, 0px); }
    18%  { transform: translate3d(0px, -101.25px, 0px); }
    24%  { transform: translate3d(0px, -135px, 0px); }
    30%  { transform: translate3d(0px, -168.75px, 0px); }
    36%  { transform: translate3d(0px, -202.5px, 0px); }
    42%  { transform: translate3d(0px, -236.25px, 0px); }
    48%  { transform: translate3d(0px, -270px, 0px); }
    54%  { transform: translate3d(0px, -303.5px, 0px); }
    60%  { transform: translate3d(0px, -270px, 0px); }
    66%  { transform: translate3d(0px, -236.25px, 0px); }
    72%  { transform: translate3d(0px, -202.5px, 0px); }
    78%  { transform: translate3d(0px, -168.75px, 0px); }
    84%  { transform: translate3d(0px, -135px, 0px); }
    90%  { transform: translate3d(0px, -101.25px, 0px); }
    95%  { transform: translate3d(0px, -33.75px, 0px); }
    100% { transform: translate3d(0px, 0px, 0px); }
  }

  .resize_svg {
    transition: transform 180ms cubic-bezier(.22,1,.36,1), opacity 180ms ease;
    opacity: 0.65;
  }
  .resize_svg:hover{
    opacity: 1;
    transform: translate(-1px,-1px) scale(1.16);
  }

  /* Download Range Slider */
  .vid_control_bar{
    border-radius: 999px;
    padding:0px;
    background: linear-gradient(90deg, #1d2330, #2c3547);
    box-shadow: inset 0 1px 2px rgba(0,0,0,0.42);
    cursor:pointer;
    margin:0px;
  }
  .tvd_range_highlight {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: 999px;
    background: linear-gradient(90deg, ${c?.edge}, #9047ff);
    box-shadow: 0 0 8px ${c?.edge}55;
    pointer-events: none;
  }
  .vid_control_ball.active{
    background: linear-gradient(135deg, #ff9f43, #f07b1d);
    box-shadow: 0 3px 10px rgba(246, 157, 60, 0.45);
  }
  .vid_control_ball.active:hover{
    box-shadow: 0 4px 12px rgba(246, 157, 60, 0.6);
  }
  .vid_control_ball.active:active{
    background: linear-gradient(135deg, #f69d3c, #e66b12);
  }
  .vid_control_ball{
    cursor: ew-resize;
    padding:0px;
    margin:0px;
    background: linear-gradient(180deg, #2d3444, #181c24);
    border: 2px solid rgba(255,255,255,0.88);
    border-radius: 7px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.28);
    transition: transform 110ms ease, box-shadow 140ms ease, background 140ms ease, border-color 140ms ease;
  }
  .vid_control_ball:hover{
    box-shadow: 0 3px 12px rgba(219, 16, 118, 0.35);
    border-color: ${c?.edge};
  }
  .vid_control_ball:active {
    cursor:col-resize;
    background: linear-gradient(135deg, #f69d3c, #db1076);
  }
  .vid_time_display{
    outline: none !important;
    border-radius: 6px;
    border: 1px solid rgba(255,255,255,0.14);
    background: #181c24;
    color: #ffffff;
    text-align: center;
    padding: 3px 4px;
    font-family: ui-monospace, 'Cascadia Mono', 'Consolas', monospace;
    font-variant-numeric: tabular-nums;
    transition: top 180ms cubic-bezier(.22,1,.36,1), left 60ms ease, border-color 140ms ease;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.22);
  }
  .vid_time_display:focus {
    border-color: ${c?.edge};
    box-shadow: 0 0 0 2px ${c?.edge}44;
  }
  #time_preview_cont{
    color:#ffffff;
    background: rgba(16, 18, 24, 0.92);
    padding: 3px 7px;
    border-radius: 6px;
    font-size: 11px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.28);
    pointer-events: none;
  }

  /* Video Viewer & Playback Overlays */
  #tvd_video_viewer_menu_body {
    position: relative !important;
    overflow: hidden !important;
    background: #0b0c10 !important;
    border-radius: 7px !important;
    border: none !important;
  }
  #tvd_video_viewer_menu_body:fullscreen {
    width: 100vw !important;
    height: 100vh !important;
    border-radius: 0 !important;
    display: flex !important;
    align-items: center;
    justify-content: center;
    background: #000000 !important;
  }
  #tvd_video_viewer_menu_body:fullscreen .pop_out_video {
    width: 100% !important;
    height: 100% !important;
    object-fit: contain;
  }
  #tvd_video_viewer_menu_body.tvd_idle {
    cursor: none !important;
  }
  #tvd_video_viewer_menu_body.tvd_idle .video_controls_cont,
  #tvd_video_viewer_menu_body.tvd_idle .custom_video_controls_cont,
  #tvd_video_viewer_menu_body.tvd_idle .vod_info_cont {
    visibility: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }
  .tvd_osd_toast {
    position: absolute;
    top: 16px;
    left: 50%;
    z-index: 12;
    transform: translate(-50%, -6px) scale(0.95);
    padding: 5px 12px;
    border-radius: 999px;
    background: rgba(12, 13, 18, 0.82);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.01em;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.42);
    opacity: 0;
    pointer-events: none;
    transition: opacity 150ms ease, transform 180ms cubic-bezier(.22,1,.36,1);
  }
  .tvd_osd_toast.visible {
    opacity: 1;
    transform: translate(-50%, 0px) scale(1);
  }
  .tvd_resume_pill {
    position: absolute;
    left: 12px;
    bottom: 66px;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 11px;
    border-radius: 999px;
    background: rgba(12, 13, 18, 0.86);
    backdrop-filter: blur(10px);
    border: 1px solid ${c?.edge}88;
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.42), 0 0 0 1px ${c?.edge}33;
    animation: tvd-panel-in 200ms cubic-bezier(.22,1,.36,1);
    transition: background-color 140ms ease, transform 140ms ease;
  }
  .tvd_resume_pill:hover {
    background: ${c?.edge};
    transform: translateY(-1px);
  }
  .tvd_resume_dismiss {
    opacity: 0.72;
    font-size: 13px;
    line-height: 1;
    padding: 0 2px;
  }
  .tvd_resume_dismiss:hover {
    opacity: 1;
  }
  .tvd_seek_tooltip {
    position: absolute;
    bottom: 18px;
    transform: translateX(-50%) translateY(3px);
    padding: 3px 7px;
    border-radius: 6px;
    background: rgba(12, 13, 18, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: #ffffff;
    font-size: 10.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    visibility: hidden;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
    transition: opacity 110ms ease, transform 120ms ease, visibility 110ms ease;
  }
  .tvd_seek_tooltip.visible {
    opacity: 1;
    visibility: visible;
    transform: translateX(-50%) translateY(0px);
  }
  .tvd_vod_filter_row {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
  }
  .tvd_vod_filter {
    width: 162px;
    height: 27px;
    padding: 4px 8px;
    font-size: 11.5px !important;
    flex-shrink: 0;
  }
  .tvd_vod_count_badge {
    min-width: 26px;
    height: 25px;
    padding: 0 7px;
    border-radius: 999px;
    background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)'};
    color: ${c?.text};
    font-size: 10.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    opacity: 0.82;
  }
  .pop_out_video{
    width:100%;
    display: block;
    border-radius: 0;
    background: #0b0c10;
  }
  .vod_info_cont{
    visibility:hidden;
    opacity: 0;
    transform: translateY(-5px);
    position: absolute;
    z-index: 4;
    max-width: calc(100% - 86px);
    width: auto;
    top: 10px;
    left: 10px;
    padding: 6px 10px;
    border-radius: 8px;
    color:#ffffff;
    background: rgba(12, 13, 18, 0.74);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.10);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
    line-height: 1.3;
    pointer-events: none;
    transition: opacity 180ms ease, transform 200ms cubic-bezier(.22,1,.36,1), visibility 180ms ease;
  }
  .tvd_vod_date {
    font-size: 10px;
    font-weight: 500;
    opacity: 0.72;
    margin-bottom: 1px;
    letter-spacing: 0.01em;
  }
  .tvd_vod_title {
    font-size: 12px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .video_controls_cont{
    background: rgba(12, 13, 18, 0.76);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.10);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.40);
    border-radius: 9px;
    padding: 5px 4px;
    width: 54px;
    visibility:hidden;
    opacity: 0;
    transform: translateX(5px);
    position: absolute;
    z-index: 5;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    top: 10px;
    right: 10px;
    transition: opacity 180ms ease, transform 200ms cubic-bezier(.22,1,.36,1), visibility 180ms ease;
  }
  .tvd_rail_btn {
    width: 100% !important;
    height: 26px;
    display: flex !important;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    transition: background-color 140ms ease, transform 110ms ease, box-shadow 160ms ease, opacity 140ms ease;
  }
  .tvd_rail_btn:hover {
    background: rgba(255, 255, 255, 0.15);
  }
  .tvd_rail_btn:active {
    transform: scale(0.92);
  }
  .tvd_rail_divider {
    width: 28px;
    height: 1px;
    margin: 2px 0;
    background: rgba(255, 255, 255, 0.14);
  }
  .tvd_rail_dl_primary {
    height: 30px !important;
    background: linear-gradient(135deg, ${c?.edge}, #9047ff) !important;
    border: 1px solid rgba(255, 255, 255, 0.22);
    box-shadow: 0 2px 10px ${c?.edge}66, inset 0 1px 0 rgba(255, 255, 255, 0.22);
  }
  .tvd_rail_dl_primary .stroke_icon_color {
    stroke: #ffffff !important;
  }
  .tvd_rail_dl_primary:hover {
    background: linear-gradient(135deg, #f01988, #9d5cff) !important;
    box-shadow: 0 4px 14px ${c?.edge}88, inset 0 1px 0 rgba(255, 255, 255, 0.30);
    transform: translateY(-1px);
  }
  .tvd_rail_dl_primary:active {
    transform: scale(0.93);
  }
  .tvd_rail_dl_ext {
    height: 22px !important;
    opacity: 0.62;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.08);
  }
  .tvd_rail_dl_ext .stroke_icon_color {
    stroke: rgba(255, 255, 255, 0.85) !important;
  }
  .tvd_rail_dl_ext:hover {
    opacity: 1;
    background: rgba(255, 255, 255, 0.14);
    border-color: rgba(255, 255, 255, 0.22);
  }
  .res_option {
    width: 100% !important;
    display: flex !important;
    align-items: center;
    justify-content: center;
    text-align: center;
    color: rgba(255, 255, 255, 0.86);
    padding: 3px 4px;
    background: rgba(255, 255, 255, 0.07);
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 5px;
    cursor: pointer;
    font-size: 10px;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: 0.01em;
    transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease, transform 100ms ease;
  }
  .res_option:hover {
    color:#ffffff;
    background:rgba(255, 255, 255, 0.18);
    border-color: rgba(255, 255, 255, 0.22);
  }
  .res_option:active {
    transform: scale(0.95);
  }
  .res_option.checked {
    color:#ffffff;
    background:${c?.edge};
    border-color: ${c?.edge};
    box-shadow: 0 2px 8px rgba(219, 16, 118, 0.45);
  }
  .custom_video_controls_cont{
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 6;
    visibility: hidden;
    opacity: 0;
    transform: translateY(6px);
    padding: 16px 12px 8px 12px;
    background: linear-gradient(180deg, rgba(10,11,15,0) 0%, rgba(10,11,15,0.74) 34%, rgba(10,11,15,0.94) 100%) !important;
    transition: opacity 180ms ease, transform 200ms cubic-bezier(.22,1,.36,1), visibility 180ms ease;
  }
  #tvd_video_viewer_menu_body:hover .video_controls_cont,
  #tvd_video_viewer_menu_body:hover .custom_video_controls_cont,
  #tvd_video_viewer_menu_body:hover .vod_info_cont,
  #tvd_video_viewer_menu_body:focus-within .video_controls_cont,
  #tvd_video_viewer_menu_body:focus-within .custom_video_controls_cont,
  #tvd_video_viewer_menu_body:focus-within .vod_info_cont,
  #tvd_video_viewer_menu_body.tvd_controls_visible .video_controls_cont,
  #tvd_video_viewer_menu_body.tvd_controls_visible .custom_video_controls_cont,
  #tvd_video_viewer_menu_body.tvd_controls_visible .vod_info_cont {
    visibility: visible;
    opacity: 1;
    transform: translate(0px, 0px);
  }
  .tvd_player_btn {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 140ms ease, transform 110ms ease;
  }
  .tvd_player_btn:hover {
    background: rgba(255, 255, 255, 0.16);
  }
  .tvd_player_btn:active {
    transform: scale(0.91);
  }
  .custom_video_controls_cont input[type="range"] {
    -moz-appearance: none;
    -webkit-appearance: none;
    appearance: none;
    background: transparent;
    cursor: pointer;
    outline: none !important;
    box-shadow: none !important;
    height: 14px;
    margin: 0;
    padding: 0;
  }
  .custom_video_controls_cont input[type="range"]::-moz-focus-outer {
    border: 0;
  }
  .custom_video_controls_cont input[type="range"]::-moz-range-track {
    height: 4px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.24);
  }
  .custom_video_controls_cont input[type="range"]::-moz-range-progress {
    height: 4px;
    border-radius: 999px;
    background: ${c?.edge};
  }
  .custom_video_controls_cont input[type="range"]::-moz-range-thumb {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    border: none;
    background: #ffffff;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
    transition: transform 120ms ease;
  }
  .custom_video_controls_cont input[type="range"]:hover::-moz-range-thumb {
    transform: scale(1.22);
  }
  .custom_video_controls_cont input[type="range"]::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.24);
  }
  .custom_video_controls_cont input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 11px;
    height: 11px;
    margin-top: -3.5px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  }
  .speed_cont,
  .volume_cont {
    padding: 2px;
    border-radius: 8px;
    transition: background-color 160ms ease;
  }
  .speed_cont:hover,
  .speed_cont:focus-within,
  .volume_cont:hover,
  .volume_cont:focus-within {
    background: rgba(255, 255, 255, 0.10);
  }
  .speed_display {
    max-width: 0;
    opacity: 0;
    overflow: hidden;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    font-size: 11px;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.92);
    transition: max-width 200ms cubic-bezier(.22,1,.36,1), opacity 160ms ease, padding 200ms ease;
  }
  .speed_cont:hover .speed_display,
  .speed_cont:focus-within .speed_display {
    max-width: 44px;
    opacity: 1;
    padding: 0 4px 0 6px;
  }
  .speed_bar,
  .volume_bar {
    width: 0 !important;
    opacity: 0;
    margin: 0 !important;
    pointer-events: none;
    transition: width 210ms cubic-bezier(.22,1,.36,1), opacity 160ms ease, margin 210ms ease;
  }
  .speed_cont:hover .speed_bar,
  .speed_cont:focus-within .speed_bar,
  .volume_cont:hover .volume_bar,
  .volume_cont:focus-within .volume_bar {
    width: 68px !important;
    opacity: 1;
    margin: 0 4px !important;
    pointer-events: auto;
  }

  /* Local In-Page Downloader Panel */
  #tvd_local_dl_cont .menu_body {
    padding: 12px 14px !important;
    width: 496px;
    max-width: calc(100vw - 36px);
    background: ${c?.menu_bg};
    color: ${c?.text};
  }
  .tvd_dl_quick_row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 6px;
  }
  .tvd_dl_quick_btn {
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 600;
    cursor: pointer;
    background: ${surfaceAlt};
    color: ${c?.text};
    border: 1px solid ${borderSubtle};
    transition: background-color 130ms ease, border-color 140ms ease, color 130ms ease;
  }
  .tvd_dl_quick_btn:hover {
    border-color: ${c?.edge}88;
    color: ${c?.edge};
    background: ${c?.edge}14;
  }
  .tvd_dl_stats_card {
    padding: 8px 12px;
    border-radius: 8px;
    background: ${surfaceAlt};
    border: 1px solid ${borderSubtle};
    color: ${c?.text};
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: space-between;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .tvd_dl_primary_cta {
    text-align: center;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    background: linear-gradient(135deg, ${c?.edge}, #9047ff) !important;
    color: #ffffff !important;
    padding: 9px 20px;
    border-radius: 9px;
    border: none !important;
    box-shadow: 0 3px 14px ${c?.edge}45;
    transition: transform 120ms ease, box-shadow 150ms ease, filter 140ms ease;
  }
  .tvd_dl_primary_cta:hover {
    filter: brightness(1.07);
    box-shadow: 0 5px 18px ${c?.edge}66;
    transform: translateY(-1px);
  }
  .tvd_dl_primary_cta:active {
    transform: translateY(0px) scale(0.985);
  }
  .tvd_dl_secondary_cta {
    text-align: center;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    background: ${surfaceAlt};
    color: ${c?.text};
    padding: 8px 14px;
    border-radius: 9px;
    border: 1px solid ${borderSubtle};
  }
  .tvd_dl_hint {
    font-size: 11px;
    opacity: 0.64;
    text-align: center;
    margin-top: 2px;
  }

  /* Download Page Card */
  #download_view_holder{
    background-color: #ffffff;
    color: #181c24;
    font-family: Inter, 'Segoe UI', system-ui, -apple-system, sans-serif;
    border-radius: 12px;
    border: 1px solid rgba(15, 23, 42, 0.08);
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.09), 0 2px 6px rgba(15, 23, 42, 0.05);
    padding: 20px;
  }
  #download_view_holder select {
    background-color: #f6f8fb;
    color: #181c24;
    border-color: rgba(15, 23, 42, 0.16);
  }
  .show_title_pop[title]:hover::after {
    content: attr(title);
    position: absolute;
    color:#ffffff;
    left: -100%;
    background:rgba(16, 18, 24, 0.94);
    font-size:10.5px;
    padding:4px 8px;
    border-radius:6px;
    text-align:center;
    box-shadow: 0 4px 12px rgba(0,0,0,0.28);
  }
  .side_vid_controls_btn{
    width:52px;
  }

  /* Recent Streams Rows & Tooltips */
  .max-height43{
    min-height: 42px;
    max-height: 48px;
  }
  .show_title_simple_ref {
    position: relative;
  }
  .tvd_copy_btn {
    width: 26px !important;
    height: 26px;
    border-radius: 6px;
    display: flex !important;
    align-items: center;
    justify-content: center;
    background: transparent;
    transition: background-color 140ms ease, transform 120ms ease;
  }
  .tvd_copy_btn:hover {
    background: ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.07)'};
  }
  .tvd_copy_btn:active {
    transform: scale(0.90);
  }
  .tvd_copy_btn.tvd_copied {
    background: ${c?.edge}24;
  }
  .tvd_copy_btn.tvd_copied .stroke_contrast_icon {
    stroke: ${c?.edge};
  }
  .title_simple_text{
    border-radius: 6px;
    color:#ffffff;
    background: rgba(16, 18, 24, 0.94);
    font-size: 10.5px;
    font-weight: 500;
    padding: 4px 8px;
    line-height: 1.2;
    text-align:center;
    width:fit-content;
    white-space: nowrap;
    word-break: keep-all;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28);
  }
  .title_simple_pointer{
    border-top: 4px solid transparent;
    border-bottom: 4px solid transparent;
    border-left: 5px solid rgba(16, 18, 24, 0.94);
    width:0px;
    height:0px;
  }
  .show_title_simple_elm{
    text-align:center;
    width:fit-content;
    white-space: nowrap;
    word-break: keep-all;
    background:transparent;
    display:flex;
    align-items: center;
    visibility:hidden;
    opacity: 0;
    pointer-events: none;
    position:absolute;
    right: calc(100% + 8px);
    top: 50%;
    transform: translateY(-50%) translateX(4px);
    z-index: 20;
    transition: opacity 140ms ease, transform 160ms cubic-bezier(.22,1,.36,1), visibility 140ms ease;
  }
  .show_title_simple_ref:hover .show_title_simple_elm,
  .show_title_simple_ref.tvd_copied .show_title_simple_elm {
    visibility:visible;
    opacity: 1;
    transform: translateY(-50%) translateX(0px);
  }
  .fitwidth{
    width:fit-content;
  }
  .updates_cont{
    background-color: ${surfaceAlt};
    color:${c?.text};
    border: 1px solid ${borderSubtle};
    border-radius: 9px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, ${isDark ? '0.26' : '0.05'});
    padding: 12px 14px;
    max-width: 420px;
    line-height: 1.48;
    font-size: 12px;
  }
  .updates_cont ul {
    margin: 8px 0 0 0;
    padding-left: 16px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .updates_cont li {
    list-style: disc;
  }
  .updates_cont b,
  .updates_cont strong {
    font-weight: 600;
  }
  .updates_cont i {
    font-style: italic;
    opacity: 0.76;
  }
  .tvd_footer_row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 2px 2px 0 2px;
    gap: 8px;
  }
  .tvd_footer_link {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    cursor: pointer;
    font-size: 10.5px;
    font-weight: 500;
    color: ${c?.text};
    opacity: 0.64;
    padding: 2px 5px;
    border-radius: 6px;
    text-decoration: none;
    transition: opacity 150ms ease, background-color 150ms ease;
    user-select: none;
  }
  .tvd_footer_link:hover {
    opacity: 1;
    background-color: ${hoverBg};
    text-decoration: none;
  }
  .recent_vod_btn{
    display:flex;
    align-items: center;
    justify-content: space-between;
    text-align: center;
    border-radius: 8px;
    padding: 4px 7px;
    gap: 6px;
  }
  .recent_vod_btn:hover .translateYneg20{
    transform:translate(0px,-14.5px);
  }
  .recent_title_view_cont{
    display:flex;
    align-items: flex-start;
    width: 180px;
    height: 29px;
    text-align:left;
    overflow: hidden;
  }
  .align_center {
    display:flex;
    align-items:center;
    height: 100%;
  }
  .align_top {
    display:block;
  }
  .recent_title_view{
    width: 180px;
    transition: transform 650ms cubic-bezier(.22,1,.36,1);
    text-align:left;
    overflow: visible;
    line-height: 14.5px;
    font-size: 11.5px;
    font-weight: 500;
  }
  @keyframes tvd-radar-pulse {
    0%, 100% {
      opacity: 0.38;
      transform: scale(0.84);
    }
    50% {
      opacity: 1;
      transform: scale(1.18);
    }
  }
  .tvd_radar_summary {
    color: ${c?.edge};
    font-weight: 600;
    font-size: 11px;
    white-space: nowrap;
  }
  .tvd_thumb_recovered {
    box-shadow: inset 0 0 0 1.5px ${c?.edge}aa, 0 0 8px ${c?.edge}33;
    background: ${c?.edge}16;
  }
  .tvd_hidden_badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    width: fit-content;
    max-width: 100%;
    height: 15px;
    padding: 0 5px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.02em;
    line-height: 1;
    white-space: nowrap;
    transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
  }
  .tvd_hidden_badge.scanning {
    background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)'};
    color: ${isDark ? 'rgba(255,255,255,0.72)' : 'rgba(15,23,42,0.62)'};
    border: 1px solid ${borderSubtle};
  }
  .tvd_hidden_badge.scanning .tvd_badge_dot {
    background: ${c?.edge};
    animation: tvd-radar-pulse 1.1s ease-in-out infinite;
  }
  .tvd_hidden_badge.recovered {
    background: ${c?.edge}1f;
    color: ${c?.edge};
    border: 1px solid ${c?.edge}55;
    box-shadow: 0 1px 6px ${c?.edge}24;
  }
  .tvd_hidden_badge.recovered .tvd_badge_dot {
    background: ${c?.edge};
    box-shadow: 0 0 5px ${c?.edge}aa;
  }
  .tvd_hidden_badge.deep {
    background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.045)'};
    color: ${isDark ? 'rgba(255,255,255,0.52)' : 'rgba(15,23,42,0.50)'};
    border: 1px solid ${borderSubtle};
  }
  .tvd_badge_dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    flex-shrink: 0;
    display: inline-block;
  }
  .tvd_dot_accent {
    width: 6px;
    height: 6px;
    background: ${c?.edge};
    box-shadow: 0 0 6px ${c?.edge}88;
  }
  .tvd_scan_pill {
    position: fixed;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 30px;
    padding: 0 8px 0 10px;
    border-radius: 999px;
    background: ${isDark ? 'rgba(18, 20, 27, 0.94)' : 'rgba(255, 255, 255, 0.96)'};
    color: ${c?.text};
    border: 1px solid ${c?.edge}66;
    box-shadow: 0 8px 24px rgba(0, 0, 0, ${isDark ? '0.52' : '0.18'}), 0 0 0 1px ${c?.edge}22;
    backdrop-filter: blur(10px);
    font-family: Inter, 'Segoe UI', system-ui, -apple-system, sans-serif;
    font-size: 11.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    animation: tvd-panel-in 160ms cubic-bezier(.22,1,.36,1);
    transition: border-color 160ms ease, background-color 160ms ease;
  }
  .tvd_scan_pill.tvd_scan_found {
    border-color: #10b981;
    box-shadow: 0 8px 24px rgba(16, 185, 129, 0.28);
  }
  .tvd_scan_pill.tvd_scan_found .tvd_radar_dot {
    background: #10b981;
    animation: none;
    box-shadow: 0 0 8px rgba(16, 185, 129, 0.75);
  }
  .tvd_radar_dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${c?.edge};
    flex-shrink: 0;
    box-shadow: 0 0 7px ${c?.edge}aa;
    animation: tvd-radar-pulse 1s ease-in-out infinite;
  }
  .tvd_scan_text {
    max-width: 240px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tvd_scan_cancel {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: none;
    padding: 0;
    margin-left: 2px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'};
    color: ${c?.text};
    font-size: 13px;
    line-height: 1;
    cursor: pointer;
    transition: background-color 130ms ease, color 130ms ease, transform 120ms ease;
  }
  .tvd_scan_cancel:hover {
    background: #ef4444;
    color: #ffffff;
    transform: scale(1.08);
  }
  .tvd_clip_vod_btn {
    border-color: ${c?.edge}44;
  }
  .control_btn{
    padding:4px;
    border-radius: 7px;
    display:flex;
    align-items:center;
    cursor:pointer;
    transition: background-color 130ms ease;
  }
  .control_btn:hover{
    background: rgba(255, 255, 255, 0.16);
  }
  #tvd_chat_viewer_cont .menu_body {
    padding: 7px 9px !important;
  }
  .stream-chat-message-container {
    margin: 3px 0;
    line-height: 1.4;
    font-size: 12px;
    word-break: break-word;
  }

  :root {
    --colr-1:#db1076;
    --colr-2:#d810db98;
    --colr-3:#6516db99;
    --colr-4:#1d56d198;
    --colr-5:#2497d1;
  }
  @property --gradient-angle {
    syntax: "<angle>";
    initial-value: 0deg;
    inherits: false;
  }
  @keyframes arotation{
    0% { --gradient-angle: 0deg; }
    100% { --gradient-angle: 360deg; }
  }
  .bg_glower {
    background: linear-gradient(
      var(--gradient-angle),
      var(--colr-2),
      var(--colr-3),
      var(--colr-4),
      var(--colr-5)
    );
    animation: arotation 15s linear infinite;
  }
  .bg_gradient {
    background:linear-gradient(
      var(--gradient-angle),
      #ee7752cc, #e73c7ecc, #23a6d5cc, #23a6d5cc, #23d5abcc);
    animation: arotation 15s linear infinite;
  }
  .bg_1c1c1c{
    background:#1c1c1c;
  }
  .bg_52fc18{
    background:#52fc18;
  }
  .bg_9047ff{
    background:#9047ff;
  }
  .bg_f0f0f0{
    background:#eceff4;
  }
  .bg_000000{
    background:#0d0e12;
  }
  .disabled {
    pointer-events: none;
    opacity: 0.5;
    cursor: not-allowed;
  }
  @keyframes loader-animation {
    0%, 100% {
      transform: translateY(0px) scale(1, 1);
      background-color: ${c?.menu_bg};
      color: ${c?.text};
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.14);
      opacity: 0.92;
      border-radius: 30%;
    }
    40% {
      transform: translateY(-4px) scale(1.06, 1.06);
      background-color: ${c?.edge};
      color: #ffffff;
      box-shadow: 0 4px 10px ${c?.edge}45;
      opacity: 1;
      border-radius: 36%;
    }
    60% {
      transform: translateY(-4px) scale(1.06, 1.06);
      background-color: ${c?.menu_bg};
      color: ${c?.text};
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.18);
      opacity: 1;
      border-radius: 36%;
    }
  }

  @keyframes cycle-frames {
    0%    { background-position: 0% 0%; }
    25%   { background-position: 100% 0%; }
    50%   { background-position: 0% 100%; }
    75%   { background-position: 100% 100%; }
    100%  { background-position: 0% 0%; }
  }
`;
}
