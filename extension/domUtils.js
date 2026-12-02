const cn = (o,s)=>o ? o.getElementsByClassName(s) : null;
const tn = (o,s)=>o ? o.getElementsByTagName(s) : null;
const gi = (o,s)=>o ? o.getElementById(s) : null;
const ele = (t)=> document.createElement(t||'div');
const attr = (o,k,v)=>o ? o.setAttribute(k, v) : false;
const a = (l,r)=>r.forEach(i=>attr(l, i[0], i[1]));

const _inlineStyleCache = new Map();
function inlineStyler(elm, css) {
    if (!elm || !css) return;
    let pairs = _inlineStyleCache.get(css);
    if (!pairs) {
        pairs = [];
        let start = css.indexOf('{');
        let end = css.lastIndexOf('}');
        let body = (start !== -1 && end > start) ? css.slice(start + 1, end) : css;
        let decls = body.split(';');
        for (let i = 0; i < decls.length; i++) {
            let decl = decls[i].trim();
            if (!decl) continue;
            let colon = decl.indexOf(':');
            if (colon === -1) continue;
            let prop = decl.slice(0, colon).trim();
            let val = decl.slice(colon + 1).trim();
            if (prop) pairs.push([prop, val]);
        }
        if (_inlineStyleCache.size > 512) _inlineStyleCache.clear();
        _inlineStyleCache.set(css, pairs);
    }
    const style = elm.style;
    for (let i = 0; i < pairs.length; i++) {
        style.setProperty(pairs[i][0], pairs[i][1], 'important');
    }
}
function topZIndexer() {
    return Math.ceil((new Date().getTime() - 2147483647)/1000) ;
}

function topIndexHover() {
    this.style.zIndex = topZIndexer();
}

function appender(params){
    var {cont,parent_elm,attach_method,ref_elm}=params;
    if(parent_elm){
        try{
            if(attach_method) parent_elm[attach_method](cont,(ref_elm))
            else parent_elm.appendChild(cont)
        }catch(err){
            parent_elm.appendChild(cont)
            // console.log(err);
            // console.log(`appended to parent elm instead`);
        }
    }else{
        document.body.appendChild(cont);
    }
}
async function copyTarget(params){
    var {text,ref_elm,show_copy_text} = params;
    domplate(text);
    let {top,left,height,width} = ref_elm.getBoundingClientRect();
    let cont = ele();
    inlineStyler(cont,`{text-align:center; position:fixed; z-index: ${topZIndexer()}; padding:6px; top:${top-(height/3)}px; left:${left+(width/4)}px; background:#1c1c1c; color:#f6ff00; border-radius:0.4em; cursor:copy;}`);
    ref_elm.appendChild(cont);
    cont.innerText = `${show_copy_text ? text : ''} copied!`;
    await delay(213);
    cont.remove();
}

function addBuffer(params){
    var {parent_elm, height, width} = params;
    let buffer = ele('div');
    parent_elm.appendChild(buffer);
    inlineStyler(buffer,`{${height ? 'height:'+height+'px; ' : ''}${width ? 'width:'+width+'px; ' : ''}}`)
}

function gridCol(arr,gap){return `display:grid; grid-template-columns: ${arr.reduce((a,b)=> a+' '+b)};${gap ? 'grid-gap:'+gap+'px;' : ''}`};



function dragElement() {
    var move_id = this.getAttribute('data-move_id');
    var el = move_id ? document.getElementById(move_id) : this.parentElement.parentElement;
    var pos3 = 0
      , pos4 = 0
      , curTop = 0
      , curLeft = 0
      , movedDist = 0
      , rafId = 0;
    if (document.getElementById(this.id))
        document.getElementById(this.id).onmousedown = dragMouseDown;
    else
        this.onmousedown = dragMouseDown;
    function dragMouseDown(e) {
        pos3 = e.clientX;
        pos4 = e.clientY;
        curTop = el.offsetTop;
        curLeft = el.offsetLeft;
        movedDist = 0;
        el.classList.add('tvd_dragging');
        el.style.opacity = "0.96";
        el.style.zIndex = topZIndexer();
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
    }
    function elementDrag(e) {
        var dx = e.clientX - pos3;
        var dy = e.clientY - pos4;
        pos3 = e.clientX;
        pos4 = e.clientY;
        movedDist += Math.abs(dx) + Math.abs(dy);
        curTop += dy;
        curLeft += dx;
        if (!rafId) {
            rafId = requestAnimationFrame(() => {
                rafId = 0;
                el.style.top = curTop + "px";
                el.style.left = curLeft + "px";
            });
        }
    }
    function closeDragElement() {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
            el.style.top = curTop + "px";
            el.style.left = curLeft + "px";
        }
        document.onmouseup = null;
        document.onmousemove = null;
        el.classList.remove('tvd_dragging');
        el.style.opacity = "1";
        el.style.zIndex = topZIndexer();
        if(el.id && movedDist > 10){
            let rect = el.getBoundingClientRect();
            if (el.id === 'init_tvd_program_btn') {
                if (rect.top >= 100) {
                    el.dataset.tvdUserDragged = '1';
                } else {
                    delete el.dataset.tvdUserDragged;
                    if (typeof _tvdApplyInitBtnPosition === 'function') {
                        _tvdApplyInitBtnPosition(el, null);
                    }
                    requestFromBackground({ cmd:'setLocalStorage', params:{ key:el.id, data: null } });
                    return;
                }
            }
            requestFromBackground({
                cmd:'setLocalStorage',
                params:{
                    key:el.id,
                    data: rect.bottom < window.innerHeight && rect.left < (window.innerWidth-50) ? rect : {...rect,...{top:5,left:5}}
                }
            })
        }
    }
}


function adjustElementSize(){
    var parent_dimensions = this.getAttribute('data-parent_dimensions') ? atobJSON(this.getAttribute('data-parent_dimensions')) : null;
    var resize_elm_ids = this.getAttribute('data-resize-id').split(/,/);
    var cbod = document.getElementById(resize_elm_ids[0]);
    var tbod = document.getElementById(resize_elm_ids[1]);

    let header_pxs = cbod?.firstChild.style.gridTemplateColumns.split(/\s/).map(r=> /[\d\.]+/.exec(r)?.[0]).filter(r=> r).map(r=> parseFloat(r));
    let min_width = header_pxs?.length ? header_pxs.reduce((a,b)=> a+b)+60 : 120;
    var foot_height = 0;
    var pos3 = 0, pos4 = 0, lastX = 0, lastY = 0, rafId = 0;
    var cbod_rect = cbod.getBoundingClientRect();
    var width = cbod_rect.width;
    var height = cbod_rect.height;
    var padX = (parent_dimensions?.left_panel_width || 0) + (parent_dimensions?.right_panel_width || 0);
    var padY = (parent_dimensions?.header_height || 0) + (parent_dimensions?.footer_height || 0);

    if (document.getElementById(this.id)) document.getElementById(this.id).onmousedown = dragMouseDown;
    else this.onmousedown = dragMouseDown;
    function dragMouseDown(e) {
        pos3 = e.clientX;
        pos4 = e.clientY;
        lastX = e.clientX;
        lastY = e.clientY;
        var rect = cbod.getBoundingClientRect();
        width = rect.width;
        height = rect.height;
        cbod.style.setProperty('z-index', String(topZIndexer()), 'important');
        if (tbod) tbod.style.setProperty('opacity', '0.98', 'important');
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
    }
    function applyResize() {
        rafId = 0;
        let moved_width = width - (pos3 - lastX);
        let main_width = moved_width < min_width ? min_width : moved_width;
        let main_height = (height - (pos4 - lastY)) - foot_height;
        cbod.style.setProperty('width', `${main_width}px`, 'important');
        if (moved_width >= min_width) {
            cbod.style.setProperty('height', `${main_height}px`, 'important');
        }
        if(tbod){
            tbod.style.setProperty('width', `${main_width - padX}px`, 'important');
            tbod.style.setProperty('height', `${main_height - padY}px`, 'important');
        }
    }
    function elementDrag(e) {
        lastX = e.clientX;
        lastY = e.clientY;
        if (!rafId) {
            rafId = requestAnimationFrame(applyResize);
        }
    }
    function closeDragElement() {
        if (rafId) {
            cancelAnimationFrame(rafId);
            applyResize();
        }
        document.onmouseup = null;
        document.onmousemove = null;
        if(tbod) tbod.style.opacity = '1';
    }
}




// function isValidDateFormatWarning(elm){
//     elm.addEventListener('keyup',validateDateTimeFormat)

// }

function warnMissingInput(elm){
    if (!elm._tvdWarnListener) {
        elm._tvdWarnListener = true;
        elm.addEventListener('keydown',()=> {
            if(elm.value?.trim()?.length){
                elm.classList.remove("input-error");
                elm.setCustomValidity("");
            }
        });
    }
    if(!elm.value?.trim()){
        elm.classList.add("input-error");
        elm.setCustomValidity('Required For Requested Action');
        elm.reportValidity();
    }
}
function validateDateTimeFormat(elm){ //returns timestamp or false
    var val = elm.value.trim();
    if(val?.length){
        var date = normalizeDateTimeInput(val);
        // console.log('isValidDateFormatWarning,normalizeDateTimeInput',date);
        let no_time = /00:00:00/.test(date.toString())
        if(!date){
            // set warning, invalid date
            elm.classList.add("input-error");
            elm.setCustomValidity('please enter a valid date and time');
            elm.reportValidity();
            return false;
        }
        if(date && no_time){
            elm.classList.add("input-error");
            elm.setCustomValidity(`add the time, example: ${dateString(date)} 09:23 PM`);
            elm.reportValidity();
            return false;
        }
        if(date && !no_time){
            elm.classList.remove("input-error");
            elm.setCustomValidity("");
            return date.getTime();
        }
    }else{
        elm.classList.remove("input-error");
        elm.setCustomValidity("");
    }
    return false;
}



function setCSS(style_id,css_text){
    let existing = gi(document,`${style_id}_style`);
    if(existing){
        existing.textContent = css_text;
        return;
    }
    let csselm = ele('style');
    a(csselm,[['id',`${style_id}_style`],['class',`${style_id}_style`]]);
    document.head.appendChild(csselm);
    csselm.textContent = css_text;
}



function _tvdGetSideAnchor(preferredId, gap = 10) {
    let anchorEl = document.getElementById(preferredId || 'tvd_main_cont')
      || document.getElementById('tvd_main_cont');
    if (!anchorEl) return { top: 56, left: 280, anchor_rect: null };
    let r = anchorEl.getBoundingClientRect();
    return {
      top: Math.round(r.top),
      left: Math.round(r.right + gap),
      anchor_rect: { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
    };
}

async function keepContInBoundary(params){
    var {cont, anchor_rect, gap = 10, prefer_below_on_overflow = false}=params || {};
    if (!cont || !cont.isConnected) return;
    if(params?.delay){
      await delay(params?.delay);
    }
    var rect = cont.getBoundingClientRect();
    let wh = window.innerHeight;
    let ww = window.innerWidth;
    let pad = 10;

    let nextLeft = rect.left;
    let nextTop = rect.top;
    if ((rect.left + rect.width) > (ww - pad)) {
      let mainEl = document.getElementById('tvd_main_cont');
      let mainR = (mainEl && mainEl !== cont) ? mainEl.getBoundingClientRect() : null;
      if (prefer_below_on_overflow && anchor_rect && (wh - (anchor_rect.bottom + gap) - pad) >= 180) {
        nextLeft = Math.min(Math.round(anchor_rect.left), Math.max(pad, Math.round(ww - rect.width - pad)));
        nextTop = Math.round(anchor_rect.bottom + gap);
      } else if (mainR && (mainR.left - rect.width - gap) >= pad) {
        nextLeft = Math.round(mainR.left - rect.width - gap);
      } else if (anchor_rect && (anchor_rect.left - rect.width - gap) >= pad) {
        nextLeft = Math.round(anchor_rect.left - rect.width - gap);
      } else {
        nextLeft = Math.max(pad, Math.round(ww - rect.width - pad));
      }
    }
    if (nextLeft < pad) nextLeft = pad;
    if (Math.round(nextLeft) !== Math.round(rect.left)) {
      inlineStyler(cont, `{left:${Math.round(nextLeft)}px;}`);
    }
    if (Math.round(nextTop) !== Math.round(rect.top)) {
      inlineStyler(cont, `{top:${Math.round(nextTop)}px;}`);
    }

    rect = cont.getBoundingClientRect();
    if ((rect.top + rect.height) > (wh - 12)) {
      let body = cont.querySelector('.menu_body');
      if (body) {
        let chromeH = Math.max(24, rect.height - body.getBoundingClientRect().height);
        let availBodyH = Math.floor(wh - rect.top - chromeH - 12);
        if (availBodyH >= 180) {
          body.style.maxHeight = `${availBodyH}px`;
          rect = cont.getBoundingClientRect();
        }
      }
    }
    if ((rect.top + rect.height) > (wh - 10)) {
      let nextTop = Math.max(10, Math.round(wh - rect.height - 10));
      inlineStyler(cont, `{top:${nextTop}px;}`);
    } else if (rect.top < 10) {
      inlineStyler(cont, `{top:10px;}`);
    }
}

function addBtnWithHoverTitle(params){
    var {parent_elm,btn_text,btn_svg,hover_text,copy_text,btn_width} = params;
    let btn_cont = ele();
    parent_elm.appendChild(btn_cont)
    let wCss = (btn_width && btn_width !== '1fr') ? `width:${btn_width};` : 'width:100%;';
    inlineStyler(btn_cont,`{display:flex; align-items:center; justify-content:center; ${wCss} cursor:pointer;}`);
    a(btn_cont,[['class','show_title_simple_ref']]);
    if(btn_svg?.length && svgs()[btn_svg] && btn_cont){
        try{
          // console.log('btn_svg',btn_svg);
          btn_cont.innerHTML = svgs()[btn_svg];
        } catch(err){
          // console.log('svgs','btn_svg');
        }
    }
    if(btn_text){ btn_cont.innerHTML = `<div>${btn_text}</div>`; }
    // if(btn_text){ btn_cont.innerHTML = `<div style="color:${main_app_colors()?.text};">${btn_text}</div>`; }

    if(copy_text){
        btn_cont.dataset.copyText = copy_text;
        btn_cont.addEventListener('click',(e)=>{
            e.stopPropagation();
            let textToCopy = btn_cont.dataset.copyText || copy_text;
            domplate(textToCopy);
            let orig = title_simple_text.textContent;
            title_simple_text.textContent = 'Copied!';
            btn_cont.classList.add('tvd_copied');
            setTimeout(() => {
                title_simple_text.textContent = orig;
                btn_cont.classList.remove('tvd_copied');
            }, 1200);
        });
    }
    let title_pop_cont = ele();
    a(title_pop_cont,[['class','show_title_simple_elm']]);
    btn_cont.appendChild(title_pop_cont);

        let title_simple_text = ele();
        a(title_simple_text,[['class','title_simple_text']]);
        title_pop_cont.appendChild(title_simple_text);
        title_simple_text.textContent = hover_text || '';

        let title_simple_pointer = ele();
        a(title_simple_pointer,[['class','title_simple_pointer']]);
        title_pop_cont.appendChild(title_simple_pointer);
        return btn_cont;
}


function setMainBtnZIndexOnTheaterModeState() {
  var main_btn_cont = document.getElementById('init_tvd_program_btn');
  if (!main_btn_cont) return;
  if (document.querySelector('[data-a-player-state="theatre"]')) {
    main_btn_cont.style.zIndex = 0;
  } else {
    main_btn_cont.style.zIndex = 199999;
  }
}
function removeMainBtnZindex(e) {
  if (e.key === 'Escape' || e.key === 'Alt') {
    setMainBtnZIndexOnTheaterModeState()
  }
}

async function resetMainBtnIndexForTheatreMode() {
  await delay(511);
  let btn = document.querySelector(`[aria-label*="Theatre Mode"]`);
  if(btn && !btn._tvdTheatreListener){
    btn._tvdTheatreListener = true;
    btn.addEventListener('click', async ()=>{
      // Theatre Mode (alt+t),Exit Theatre Mode (alt+t)
      await delay(500);
      setMainBtnZIndexOnTheaterModeState();
    })
  }
}


// function refitVideoCont(params){
//     var {cont} =params;
//     var min_ratio = 0.573;
//     var rect = cont.firstChild.getBoundingClientRect();
//     var exceeding = rect.bottom > window.innerHeight;
//     if(exceeding){
//         cont.style.width = `${rect.width-100}px`;
//     }
// }
// function refitVideoCont(params){
//     var {cont} =params;
//     var min_ratio = 0.573;
//     var rect = cont.getBoundingClientRect();
//     var cont_ratio = rect.height/rect.width;
//     console.log('refitVideoCont',{min_ratio,cont_ratio})
//     if(cont_ratio < min_ratio){
//       console.log('no fit',{min_ratio,cont_ratio})
//         cont.style.width = `${(rect.width * (1-(min_ratio-cont_ratio)))}px`;
//     }
// }
// function updatePlayerFromUI(){
//     let bar = gi(document,'vid_control_bar_cont');
//     let ball = gi(document,'vid_control_bar_ball');
//     let bar_rect = bar.getBoundingClientRect();
//     let ball_rect = ball.getBoundingClientRect();
//     let offset_allowance = (ball_rect.width/2);
//     let ball_offset = offset_allowance + ball.offsetLeft;
//     let percent = ball_offset/bar_rect.width;
//     let updated_position = (hls_video_fragment_information?.current_max_segment_avail) * percent;

//     console.log({updated_position,percent})
// }

// function dragBall(){
//     let bar = gi(document,'vid_control_bar_cont');
//     let ball = gi(document,'vid_control_bar_ball');
//     let bar_rect = bar.getBoundingClientRect();
//     let ball_rect = ball.getBoundingClientRect();
//     let offset_allowance = ball_rect.width/2;
//     var pos1 = 0, pos2 = 0;
//     ball.onmousedown = dragMouseDown;
//     function dragMouseDown(e) {
//         pos2 = e.clientX;
//         document.onmouseup = closeDragElement;
//         document.onmousemove = elementDrag;
//     }
//     function elementDrag(e) {
//         pos1 = pos2 - e.clientX;
//         pos2 = e.clientX;
//                 let left_pos = (ball.offsetLeft - pos1);
//         let left_in_boundary = (left_pos+(offset_allowance)) >= 0;
//         let right_in_boundary = (left_pos+(offset_allowance)) <= (bar_rect.width+1);
//         if(left_in_boundary && right_in_boundary){
//         ball.style.left = (left_pos) + "px";
//         ball.style.opacity = "0.48";
//         }
//     }
//     function closeDragElement() {
//         updatePlayerFromUI();
//         document.onmouseup = null;
//         document.onmousemove = null;
//         ball.style.opacity = "1";
//     }
// }

// function buildVideoProgressBar(params){
//     var {parent_elm,cont_height,total_segments,current_max_segment_avail,ball_width,ball_height} = params;

//     var bar_translate_y = ((ball_height)/2);
//     var ball_translate_x = (ball_width/2);

//     var bar_cont = ele();
//     a(bar_cont,[['class','vid_control_bar_cont'],['id','vid_control_bar_cont'],['data-move_id','vid_control_bar_ball']]);
//     parent_elm.appendChild(bar_cont);
//     inlineStyler(bar_cont,`{height:${cont_height || 20}px; position:relative; top:${ball_translate_x}px; left:${bar_translate_y}px;}`);
//     //  transform:translate(${ball_translate_x}px,${bar_translate_y}px);
//     //bar_cont.addEventListener('mouseover',dragBall);

//     var ball_cont = ele();
//     bar_cont.appendChild(ball_cont);
//     inlineStyler(ball_cont,`{position:relative; left:-${ball_translate_x}px; top:-${(bar_translate_y-(cont_height/2))}px; width:${ball_width}px;height:${ball_height}px;}`);
//     //transform:translate(-${ball_translate_x}px,-${(bar_translate_y-(cont_height/2))}px);
//     a(ball_cont,[['class','vid_control_bar_ball'],['id','vid_control_bar_ball']]);
//     ball_cont.addEventListener('mouseover',dragBall);

// }

// var hls_video_fragment_information = {
//     total_segments:2080,
//     current_max_segment_avail:676,
// };
// buildVideoProgressBar({
//     parent_elm:document.body,
//     cont_height:5,
//     total_segments:2080,
//     current_max_segment_avail:676,
//     ball_width:30,
//     ball_height:30,
// })
