async function initChat(params){
    var {video_elm,stream_info,stream_duration,msg_cont} = params;


    function clearAllMessages(){
        if(msg_cont) {
            Array.from(tn(msg_cont,'p')).forEach(chat=> {            chat.remove()        });
        }
    }
    function removeSiteEntryChats(){
        let site_entry_chats= Array.from(tn(msg_cont,'p'));
        if(site_entry_chats?.length) {
            let not_gen = site_entry_chats.filter(p=> p.className != 'stream-chat-message-container');
            not_gen.forEach(chat=> {            chat.remove()        })
        }
    }
    var token_params = getTokensFromCookies();
    var messages = [];
    var isFetchingChat = false;

    function isChatAlive(){
        if (!msg_cont || !msg_cont.isConnected || !video_elm || !video_elm.isConnected) {
            if (video_elm) {
                video_elm.removeEventListener('timeupdate', updateMesages);
                if (video_elm.onseeked === addRecentMessages) video_elm.onseeked = null;
            }
            return false;
        }
        return true;
    }

    function getRecentMessagesInMemory(){
        var curCeil = Math.ceil(video_elm?.currentTime);
        var msgs = messages.filter(m=> Math.ceil(m.offset_seconds) <= curCeil);
        return msgs.slice(-50);
    }

    async function addRecentMessages(){
        if (!isChatAlive()) return;
        var current_time = Math.floor(video_elm?.currentTime);
        var target_offset = current_time < 1300 ? 0 : (current_time - 1300);
        var msgs = getRecentMessagesInMemory();
        if(msgs.length){
            await delay(1000);
            if (!isChatAlive()) return;
            clearAllMessages();
            addMessagesToDOM(msgs);
        }else{
            var fetched = await getChatMessages({
              ...token_params,
              ...params,
              ...stream_info,
              ...{offset_seconds:current_time}
            });
            if (!isChatAlive()) return;
            messages = unqKey([...messages,...(fetched || [])],'id').sort((a,b)=> a.timestamp - b.timestamp).slice(-350);
            let curCeil = Math.ceil(video_elm?.currentTime);
            let recents = messages.filter(m=> Math.ceil(m.offset_seconds) <= curCeil).slice(-50);
            clearAllMessages();
            addMessagesToDOM(recents);
        }
    }
    async function altRecentMessages(){
        if (isFetchingChat || !isChatAlive()) return;
        isFetchingChat = true;
        try {
            var current_time = Math.floor(video_elm?.currentTime-1);
            var msgs = await getChatMessages({
              ...token_params,
              ...params,
              ...stream_info,
              ...{offset_seconds:current_time}
            });
            if (!isChatAlive()) return;
            messages = unqKey([...messages,...(msgs || [])],'id').sort((a,b)=> a.timestamp - b.timestamp).slice(-350);
            let curCeil = Math.ceil(video_elm?.currentTime);
            let recents = messages.filter(m=> Math.ceil(m.offset_seconds) <= curCeil).slice(-50);
            addMessagesToDOM(recents);
        } finally {
            isFetchingChat = false;
        }
    }

    var last_vod_time = Math.floor(video_elm.currentTime);
    var last_robotty_bucket = -1;

    async function updateMesages(){
        if (!isChatAlive()) return;
        let curFloor = Math.floor(video_elm.currentTime);
        let newmsgs = messages.filter(m=> Math.floor(m.offset_seconds) == curFloor);
        if(newmsgs.length){
            addMessagesToDOM(newmsgs);
        }else{
            if(curFloor != last_vod_time){
                last_vod_time = curFloor;
                if (!params?.vod_id) {
                    let bucket = Math.floor(curFloor / 120);
                    if (bucket === last_robotty_bucket) return;
                    last_robotty_bucket = bucket;
                }
                altRecentMessages();
            }
        }
    }

    // video_elm.onplay = async ()=>{
    //     await delay(1000);
        await addRecentMessages();
    // }

    video_elm.addEventListener('timeupdate',updateMesages)
    video_elm.onseeked = addRecentMessages;





    async function addMessagesToDOM(msgs){
        if (!isChatAlive() || !msgs?.length) return;
        removeSiteEntryChats();
        let curTime = video_elm.currentTime;
        let new_chats = msgs.filter(msg=> ((msg.offset_seconds)-1) < curTime && msg.commenter_display_name);
        if (!new_chats.length) return;
        let liveChats = msg_cont.getElementsByClassName('stream-chat-message-container');
        let frag = document.createDocumentFragment();
        let lastAdded = null;
        let isNearBottom = (msg_cont.scrollHeight - msg_cont.scrollTop - msg_cont.clientHeight) < 64;
        for (let idx = 0; idx < new_chats.length; idx++) {
            let m = new_chats[idx];
            if(!gi(document,m.id)){
                let p = ele('p');
                a(p,[['id',`${m.id}`],['class','stream-chat-message-container'],['data-offset_seconds', m.offset_seconds]]);
                inlineStyler(p,`{opacity: 1; transition: opacity 0.2s ease;}`);

                let timesent = ele('span');
                p.appendChild(timesent);
                inlineStyler(timesent,`{font-size:10.5px; font-variant-numeric:tabular-nums; cursor:pointer; opacity:0.54; margin-right:5px;}`);
                a(timesent,[['data-video_offset',Math.floor(m.offset_seconds)]]);
                timesent.textContent = parseTimeOffsetColon(m.offset_seconds);
                timesent.onclick = async ()=> {
                    video_elm.currentTime = Math.floor(m.offset_seconds);
                    await delay(333);
                    addRecentMessages();
                }

                if(m.is_mod === true || /moderator/.test(m.is_mod)){
                    let badge = ele('span');
                    a(badge,[['class','stream-chat-badge']]);
                    p.appendChild(badge);
                    let img = ele('img');
                    a(img,[['src','https://static-cdn.jtvnw.net/badges/v1/3267646d-33f0-4b17-b3df-f923a41db1d0/1']]);
                    inlineStyler(img,`{background-size: contain; background-repeat: no-repeat; background-position: center center; margin-right: 0.25rem; display: inline-block; vertical-align: middle; border-radius: 4px; border: 1px solid rgb(101, 75, 123); box-shadow: rgb(101, 75, 123) 0px 0px 0px 1px;}`);
                    badge.appendChild(img);
                }

                let usera = ele('a');
                p.appendChild(usera);
                a(usera,[['href',`https://twitch.tv/${encodeURIComponent(m.commenter_display_name.toLowerCase())}`],['target',"_blank"],['rel','noopener noreferrer'],['class',"stream-chat-username-link"]]);
                let username = ele('span');
                usera.appendChild(username);
                a(username,[['class',"stream-chat-username"]]);
                inlineStyler(username,`{color: ${m.commenter_color ? m.commenter_color: '#9b6bff'}; font-weight:600;}`);
                username.textContent = m.commenter_display_name;

                let msg_divider = ele('span');
                p.appendChild(msg_divider);
                a(msg_divider,[['class',"stream-chat-divider"]]);
                inlineStyler(msg_divider,`{opacity:0.7;}`);
                msg_divider.textContent = `: `;

                let msg = ele('span');
                p.appendChild(msg);
                a(msg,[['class',"stream-chat-message"]]);
                let rawBody = String(m.message_body || '');
                let urlRe = /(https?:\/\/[^\s<>"']+)/gi;
                let lastIdx = 0;
                let um;
                while ((um = urlRe.exec(rawBody)) !== null) {
                    if (um.index > lastIdx) {
                        msg.appendChild(document.createTextNode(rawBody.slice(lastIdx, um.index)));
                    }
                    let linkEl = document.createElement('a');
                    linkEl.href = um[0];
                    linkEl.target = '_blank';
                    linkEl.rel = 'noopener noreferrer';
                    linkEl.textContent = um[0].replace(/^https?:\/\//i, '').slice(0, 48);
                    msg.appendChild(linkEl);
                    lastIdx = um.index + um[0].length;
                }
                if (lastIdx < rawBody.length) {
                    msg.appendChild(document.createTextNode(rawBody.slice(lastIdx)));
                }
                frag.appendChild(p);
                lastAdded = p;
            }
        }
        if (lastAdded) {
            msg_cont.appendChild(frag);
            while (liveChats.length > 350) {
                liveChats[0].remove();
            }
            if (isNearBottom) {
                msg_cont.scrollTop = msg_cont.scrollHeight;
            }
        }
    }
}



function parseTimeOffsetColon(s){
    let total = Math.max(0, Math.floor(Number(s) || 0));
    let h = Math.floor(total / 3600);
    let m = Math.floor((total % 3600) / 60);
    let sec = total % 60;
    const pad = (n) => (n < 10 ? '0' + n : String(n));
    return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

function jsonify(str){
    let matches = str.replace(/\{|\}/g,'').match(/'[\w-]+':.+?,\s+|'[\w-]+':.+?$/g);
    return matches?.length ? matches.map(m=> m.split(/':\s/)).map(kv=> {
        return {
            [kv[0]?.trim()?.replace(/^'/,'').replace(/-/g,'_')]:kv[1]?.trim()?.replace(/,$/,'')?.replace(/^'|'$/g,'')
        }
    }).reduce((a,b)=> {return {...a,...b}}) : []
}


async function getChatMessages(params){
  if(!params?.vod_id){
    let baseMs = Number(params?.timestamp || 0);
    if (!baseMs) return [];
    let curMs = baseMs + (Math.max(0, Number(params?.offset_seconds || 0)) * 1000);
    let robotty_chat = await requestFromBackground({
      cmd:'getRobottyChats',
        params:{
          after: Math.max(0, curMs - 5000),
          before: curMs + 180000,
          limit: 250,
          channel_login:params?.channel_login,
          timestamp:baseMs,
        },
    });
    if(robotty_chat?.messages?.length){
      let irc_msgs = parseIRCmessages({ messages: robotty_chat.messages, timestamp: baseMs });
      return irc_msgs?.length ? irc_msgs.filter((m) => m && m.message_body && m.commenter_display_name) : [];
    }
    return [];
  }else{
    let chat_messages = await requestFromBackground({
        cmd: 'vodChatExtraction',
        params:params,
    });
    let comments = [...parseChatMessages(chat_messages?.[1],params?.vod_id),...parseChatMessages(chat_messages?.[0],params?.vod_id)];
    return unqKey(comments?.filter(r=> r.message_body),'id');
  }
}

function parseChatMessages(d,vod_id){
    let has_next_page = d?.data?.video?.comments?.pageInfo?.hasNextPage;
    return d?.data?.video?.comments?.edges?.length ? d?.data?.video?.comments?.edges?.map(r=> {
        return {
            ...{
                cursor:r?.cursor,
                message_body:r.node?.message?.fragments?.map(m=> m.text)?.length ? r.node?.message?.fragments?.map(m=> m.text).reduce((a,b)=> a+' '+b) : '',
                id: r?.node?.id,
                vod_id: vod_id,
                offset_seconds: r?.node?.contentOffsetSeconds,
                // type: r?.node?.__typename,
                created_at: r?.node?.createdAt,
                timestamp: new Date(r?.node?.createdAt).getTime(),
                // updated_at: r?.node?.updatedAt,
                video_offset_link: `https://www.twitch.tv/videos/${vod_id}?t=${parseTimeOffsetColon(r.node?.contentOffsetSeconds)}`,
                commenter_color:r?.node?.message?.userColor,
                commenter_display_name: r?.node?.commenter?.displayName,
                commenter_id: r?.node?.commenter?.id,
                has_next_page:has_next_page,
            },
        }
    }) : [];
}

function parseIRCmessages(params){
  var {messages,timestamp}=params;
  return messages?.map(m=> {
      let data = /^.+?(?=\:\w+\!\w+\@\w+.tmi.twitch.tv PRIVMSG\s+#\w+\s+)/.exec(m)?.[0] || "";
      let badge = /(?:^@|;)badges=([^;]+)/.exec(data)?.[1] || "";
      let badges = badge ? badge.split(/,/) : [];
      let emotes = /(?:^@|;)emotes=([^;]*)/.exec(data)?.[1]?.split(/,/)?.filter(em=> em);

      let msg = /(?<=^.+?\:\w+\!\w+\@\w+.tmi.twitch.tv PRIVMSG\s+#\w+\s+).+/.exec(m)?.[0]?.replace(/^:/,'');
      let msg_received = /(?:^@|;)(?:rm-received-ts|tmi-sent-ts)=(\d+)/.exec(data)?.[1];
      let tsNum = msg_received ? parseInt(msg_received, 10) : 0;
      let offset_seconds = tsNum ? Math.max(0, Math.round((tsNum - timestamp)/1000)) : 0;
      let dispName = /(?:^@|;)display-name=([^;]+)/.exec(data)?.[1]?.trim() || /:(\w+)!\w+@\w+\.tmi\.twitch\.tv/.exec(m)?.[1];
      return cleanObject({
          reply_parent_user_id:/(?:^@|;)reply-thread-parent-user-id=(\d+)/.exec(data)?.[1],
          reply_parent_user_login:/(?:^@|;)reply-thread-parent-user-login=([^;]+)/.exec(data)?.[1],
          reply_parent_msg:/(?:^@|;)reply-parent-msg-body=([^;]+)/.exec(data)?.[1]?.replace(/\\s/g,' '),
          commenter_display_name:dispName,
          commenter_id:/(?:^@|;)user-id=(\d+)/.exec(data)?.[1],
          is_first_msg:/first-msg\/[1-9]/.test(data),
          commenter_color: /(?:^@|;)color=(#[0-9a-fA-F]{6})/.exec(data)?.[1],
          is_vip: /vip\/1/.test(badge),
          is_sub: /subscriber\/[1-9]+/.test(badge),
          is_mod: /moderator\/1/.test(badge),
          is_broadcaster: /broadcaster\/1/.test(badge),
          emotes:emotes?.length ? emotes : null,
          message_body:msg,
          badges:badges,
          offset_seconds:offset_seconds,
          id:/(?:^@|;)id=([\w-]+)/.exec(data)?.[1] || `irc_${tsNum}_${Math.random().toString(36).slice(2,7)}`,
          timestamp:tsNum || msg_received,
      });
  })
}
// parseIRCmessages({messages:d?.messages,timestamp:timestamp})


async function initChatViewerApp(params){
  var {msg_cont,video} = params;
  await delay(1333);
  // might change this to a listener for when video starts playing.
  initChat({
    msg_cont:msg_cont,
    stream_info:params,
    video_elm: video,
    stream_duration:video,
  })
}


function buildChatContainer(params){
  var ui_settings = uiSettings();
  let chat_viewer = buildContainer({
    ...{
      top: 16,
      left: params?.rect?.left && params?.rect?.width ? params?.rect?.left : 12,
      container_id: "tvd_chat_viewer_cont",
    },
    ...ui_settings,
    ...{header_height: 22, close_btn_px: 15}
  });



  inlineStyler(chat_viewer.menu_body, `{color:${main_app_colors()?.text};}`)
  let chat_body = ele('div');
  chat_viewer.menu_body.appendChild(chat_body);
  let tbod_offset = -((ui_settings.header_height));
  a(chat_body, [['id', 'stream-chat-messages'],['data-css',btoaJSON({height:tbod_offset,width:-4})]]);
  inlineStyler(chat_viewer.menu_body, `{padding: 0px; height:${Math.round(window.innerHeight * 0.78) + tbod_offset}px; overflow:auto;}`);

    alignChatElmToVODElm(params?.is_robotty ? 'Archived Chat' : 'Chat Logs');
    initChatViewerApp({
        ...params,
        ...{msg_cont:chat_viewer.menu_body},
    });
}
function alignChatElmToVODElm(titleText){
    let chat_header = document.getElementById('tvd_chat_viewer_cont_top_label');
    if (chat_header) chat_header.textContent = titleText || 'Chat Logs';
    inlineStyler(chat_header, `{text-align:center; font-size:10.5px; font-weight:600; opacity:0.75; letter-spacing:0.02em;}`);
    let chat_elm_cont = document.getElementById('tvd_chat_viewer_cont');
    let chat_elm_menu_body = document.getElementById('tvd_chat_viewer_cont_menu_body');
    let vod_elm = document.getElementById('tvd_video_viewer');
    let menu_body = document.getElementById('tvd_video_viewer_menu_body');
    let parent_dimensions = document.getElementById('tvd_video_viewer_foot_resizer').getAttribute('data-parent_dimensions') ? atobJSON(document.getElementById('tvd_video_viewer_foot_resizer').getAttribute('data-parent_dimensions')) : null;
    let chatW = Math.min(340, Math.floor(window.innerWidth * 0.25));
    let chatTotalW = chatW + 12;
    inlineStyler(chat_elm_cont,`{top:16px; left:12px;}`);
    inlineStyler(chat_elm_menu_body, `{width:${chatW}px;}`);
    let main_width = Math.min(Math.floor(window.innerWidth - chatTotalW - 32), Math.floor((window.innerHeight - 64) * (16 / 9)));
    let mw = Math.floor(main_width - ((parent_dimensions?.left_panel_width || 0) + (parent_dimensions?.right_panel_width || 0)));
    let syncedBodyH = Math.max(360, Math.min(Math.round(mw * 9 / 16), Math.round(window.innerHeight - 64)));
    inlineStyler(chat_elm_menu_body, `{width:${chatW}px; height:${syncedBodyH}px;}`);
    inlineStyler(vod_elm,`{top:16px; left:${chatTotalW + 20}px; width:${main_width}px;}`);
    inlineStyler(menu_body,`{width:${mw}px;}`);
}


// initChat(params){
//     var {video_elm,stream_info,stream_duration,msg_cont}

// {
//     vod_id: "2022426018",
//     channel_login: "chudlogic",
//     timestamp: 1704371918000,
//     total_seconds: 32014.963,
// }
