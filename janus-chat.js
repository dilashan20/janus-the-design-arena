/* JANUS CHAT V1 — frontend integration for the authenticated JANUS Chat API. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = { conversations: [], activeId: '', activeConversation: null, messages: [], messageCursor: '', messagesInitialized: false, lastConversationRefreshAt: 0, mode: 'private', selectedMembers: new Map(), busy: false, heartbeatTimer: null, pollTimer: null, listBusy: false, messageBusy: false, messageRequestId: 0, searchQuery: '', messageQuery: '', replyDraft: null, localReactions: {}, localStars: {}, pinnedMessageId: '' };
  const api = payload => {
    if (typeof janusAccountToken === 'undefined' || !janusAccountToken) return Promise.reject(new Error('Please sign in to your JANUS account first.'));
    return sendJanusRequest(payload);
  };
  const setText = (id, value) => { const el=$(id); if(el) el.textContent=value || ''; };
  const escapeInitial = value => String(value || '?').trim().charAt(0).toUpperCase() || '?';
  const createMemberAvatar = (member, showPresence=true) => {
    const wrap=document.createElement('span');wrap.className='janus-chat-avatar-wrap';
    const avatar=document.createElement('span');avatar.className='janus-chat-avatar';
    const photo=member?.photoDataUrl||member?.avatarUrl||member?.photoUrl||'';
    if(photo){const img=document.createElement('img');img.src=photo;img.alt='';img.loading='lazy';avatar.append(img);}
    else avatar.textContent=escapeInitial(member?.displayName||member?.email);
    wrap.append(avatar);
    if(showPresence){const dot=document.createElement('i');dot.className='janus-chat-presence-dot'+(member?.isOnline===true?' online':'');dot.title=member?.isOnline===true?'Online':'Offline';dot.setAttribute('aria-label',dot.title);wrap.append(dot);}
    return wrap;
  };
  const currentEmail = () => String((typeof janusCurrentProfile !== 'undefined' && janusCurrentProfile?.email) || (typeof janusGoogleVerifiedUser !== 'undefined' && janusGoogleVerifiedUser?.email) || '').toLowerCase();
  const formatTime = value => { if(value===undefined||value===null||value==='')return ''; const d=typeof value==='number'?(value<1e12?new Date(value*1000):new Date(value)):new Date(value); return Number.isNaN(d.getTime())?'':d.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}); };
  const showDialog = mode => {
    state.mode=mode; state.selectedMembers.clear();
    $('janusChatGroupNameWrap').hidden=mode!=='group';
    $('janusChatDialogTitle').textContent=mode==='group'?'CREATE A GROUP CHAT':'START A PRIVATE CHAT';
    $('janusChatDialogHint').textContent=mode==='group'?'Select at least 2 other active members. You will be added automatically.':'Search and select one active JANUS member.';
    $('janusChatDialogSubmit').textContent=mode==='group'?'CREATE GROUP':'START PRIVATE CHAT';
    $('janusChatDialogSubmit').disabled=true;
    $('janusChatMemberSearch').value=''; $('janusChatMemberResults').replaceChildren(); $('janusChatSelectedMembers').replaceChildren();
    setText('janusChatDialogStatus','');
    $('janusChatDialog').hidden=false; $('janusChatMemberSearch').focus();
  };
  const renderSelected = () => {
    const box=$('janusChatSelectedMembers'); box.replaceChildren();
    state.selectedMembers.forEach(member=>{const chip=document.createElement('span');chip.className='janus-chat-chip';chip.textContent=member.displayName+' ×';box.append(chip);});
    $('janusChatDialogSubmit').disabled=state.mode==='private'?state.selectedMembers.size!==1:state.selectedMembers.size<2;
  };
  const renderMemberResults = members => {
    const box=$('janusChatMemberResults'); box.replaceChildren();
    if(!members.length){const p=document.createElement('p');p.className='janus-chat-empty';p.textContent='No active JANUS members found.';box.append(p);return;}
    members.forEach(member=>{
      const button=document.createElement('button');button.type='button';button.className='janus-chat-member-result';
      const avatar=createMemberAvatar(member,member.isOnline===true);
      const left=document.createElement('span');left.className='janus-chat-member-copy';const name=document.createElement('strong');name.textContent=member.displayName||member.email;const email=document.createElement('small');email.textContent=member.email;left.append(name,email);
      const right=document.createElement('span');right.className='janus-chat-member-action';right.textContent=state.selectedMembers.has(member.email)?'SELECTED ✓':(state.mode==='group'?'ADD +':'SELECT →');
      button.append(avatar,left,right);
      button.addEventListener('click',()=>{
        if(state.mode==='private'){state.selectedMembers.clear();state.selectedMembers.set(member.email,member);}
        else if(state.selectedMembers.has(member.email))state.selectedMembers.delete(member.email);
        else if(state.selectedMembers.size<49)state.selectedMembers.set(member.email,member);
        renderSelected(); renderMemberResults(members);
      });
      box.append(button);
    });
  };
  let searchTimer=null;
  $('janusChatMemberSearch')?.addEventListener('input',()=>{
    clearTimeout(searchTimer);
    const query=$('janusChatMemberSearch').value.trim();
    if(query.length<2){$('janusChatMemberResults').replaceChildren();return;}
    searchTimer=setTimeout(async()=>{
      try{const r=await api({action:'chatSearchMembers',query});renderMemberResults(r.members||[]);}
      catch(e){setText('janusChatDialogStatus',e.message||'Member search failed.');}
    },280);
  });
  const conversationTitle = c => {
    if(c.type==='GROUP') return c.title||'JANUS GROUP';
    const peer=(c.members||[]).find(m=>String(m.email).toLowerCase()!==currentEmail());
    return peer?.displayName||peer?.email||'PRIVATE CHAT';
  };
  const renderConversations = () => {
    const box=$('janusChatConversationList');box.replaceChildren();
    if(!state.conversations.length){const p=document.createElement('p');p.className='janus-chat-empty';p.textContent='No conversations yet. Start a private chat or create a group.';box.append(p);return;}
    state.conversations.filter(c=>{const q=state.searchQuery;return !q||(conversationTitle(c)+' '+(c.lastMessagePreview||'')).toLowerCase().includes(q);}).forEach(c=>{
      const b=document.createElement('button');b.type='button';b.className='janus-chat-conversation'+(c.conversationId===state.activeId?' active':'');
      const peer=(c.members||[]).find(m=>String(m.email).toLowerCase()!==currentEmail());
      const av=createMemberAvatar(peer||{displayName:conversationTitle(c)},!!peer);
      const copy=document.createElement('span');copy.className='janus-chat-conversation-copy';const name=document.createElement('strong');name.textContent=conversationTitle(c);const preview=document.createElement('small');preview.textContent=(c.type==='GROUP'?'GROUP · ':'')+(c.lastMessagePreview||'No messages yet');copy.append(name,preview);b.append(av,copy);
      if(c.unreadCount>0){const badge=document.createElement('span');badge.className='janus-chat-unread';badge.textContent=String(c.unreadCount);b.append(badge);}
      b.addEventListener('click',()=>openConversation(c.conversationId));box.append(b);
    });
  };
  const localRead = key => { try { return JSON.parse(localStorage.getItem('janus-chat-'+key)||'{}'); } catch (_) { return {}; } };
  const localWrite = (key,value) => { try { localStorage.setItem('janus-chat-'+key,JSON.stringify(value)); } catch (_) {} };
  const messageKey = m => String(m.messageId||m.id||m._localId||((m.senderEmail||'')+'|'+(m.createdAt||'')+'|'+(m.message||'')));
  const addComposerText = value => {
    const input=$('janusChatMessageInput'); if(!input||input.disabled)return;
    const start=input.selectionStart??input.value.length, end=input.selectionEnd??input.value.length;
    input.value=input.value.slice(0,start)+value+input.value.slice(end);
    input.focus(); input.setSelectionRange(start+value.length,start+value.length);
    input.dispatchEvent(new Event('input',{bubbles:true}));
  };
  const renderMessages = () => {
    const box=$('janusChatMessages');box.replaceChildren();
    if(!state.messages.length){const p=document.createElement('div');p.className='janus-chat-welcome';const icon=document.createElement('span');icon.textContent='✦';const h=document.createElement('h3');h.textContent='START THE CONVERSATION';const t=document.createElement('p');t.textContent='Send the first message to this JANUS member group.';p.append(icon,h,t);box.append(p);return;}
    const query=state.messageQuery;
    const visible=state.messages.filter(m=>!query||String(m.message||'').toLowerCase().includes(query));
    if(!visible.length){const p=document.createElement('p');p.className='janus-chat-empty';p.textContent='No messages match your search.';box.append(p);return;}
    const reactions=localRead('reactions-'+state.activeId);
    const stars=localRead('stars-'+state.activeId);
    visible.forEach(m=>{
      const mine=String(m.senderEmail).toLowerCase()===currentEmail();
      const key=messageKey(m);
      const article=document.createElement('article');article.className='janus-chat-message'+(mine?' mine':'');
      const author=document.createElement('div');author.className='janus-chat-message-author';
      const sender=(state.activeConversation?.members||[]).find(member=>String(member.email).toLowerCase()===String(m.senderEmail).toLowerCase());
      if(!mine&&sender)author.append(createMemberAvatar(sender,true));
      const authorName=document.createElement('span');authorName.textContent=mine?'YOU':(m.senderName||m.senderEmail);author.append(authorName);
      const body=document.createElement('div');body.className='janus-chat-message-body';body.textContent=m.message;
      const time=document.createElement('div');time.className='janus-chat-message-time';const read=(m.readBy||[]).length>0;const messageTime=formatTime(m.createdAt??m.sentAt??m.timestamp??m.created_at??m.date);time.textContent=(messageTime||'')+(mine?(read?' · READ':' · SENT'):'');
      const quickReactions=document.createElement('div');quickReactions.className='janus-chat-quick-reactions';quickReactions.setAttribute('role','toolbar');quickReactions.setAttribute('aria-label','React to message');

      ['❤️','😂','😮','😢','🙏','👍'].forEach(emoji=>{const button=document.createElement('button');button.type='button';button.textContent=emoji;button.setAttribute('aria-label','React '+emoji);button.addEventListener('click',e=>{e.stopPropagation();const next=localRead('reactions-'+state.activeId);next[key]=next[key]===emoji?'':emoji;localWrite('reactions-'+state.activeId,next);renderMessages();});quickReactions.append(button);});
      const reaction=document.createElement('div');reaction.className='janus-chat-message-reaction';reaction.textContent=reactions[key]||'';reaction.hidden=!reactions[key];
      const context=document.createElement('div');context.className='janus-chat-context-menu';context.hidden=true;context.setAttribute('role','menu');
      const addContextAction=(label,fn)=>{const button=document.createElement('button');button.type='button';button.textContent=label;button.setAttribute('role','menuitem');button.addEventListener('click',e=>{e.stopPropagation();context.hidden=true;fn();});context.append(button);};
      addContextAction('Reply',()=>{state.replyDraft={name:mine?'You':(m.senderName||m.senderEmail),text:String(m.message||'').slice(0,240)};renderReplyDraft();$('janusChatMessageInput')?.focus();});
      addContextAction('Copy',async()=>{try{await navigator.clipboard.writeText(String(m.message||''));setText('janusChatMainStatus','Message copied.');}catch(_){setText('janusChatMainStatus','Copy is unavailable in this browser.');}});
      addContextAction(stars[key]?'Unsave':'Save',()=>{const next=localRead('stars-'+state.activeId);if(next[key])delete next[key];else next[key]=true;localWrite('stars-'+state.activeId,next);setText('janusChatMainStatus','Saved messages are stored only on this device.');});
      addContextAction(state.pinnedMessageId===key?'Unpin':'Pin',()=>{state.pinnedMessageId=state.pinnedMessageId===key?'':key;localWrite('pin-'+state.activeId,{id:state.pinnedMessageId});renderMessages();});
      const dismissContext=()=>{context.hidden=true;quickReactions.hidden=true;article.classList.remove('is-active','show-quick-reactions');};
      if(state.activeConversation?.type==='GROUP'&&!mine)article.append(author);
      article.append(body,quickReactions,context,reaction,time);
      let pressTimer=null, pointerStartX=0, pointerStartY=0, longPressed=false, pointerActive=false;
      const clearPress=()=>{if(pressTimer){clearTimeout(pressTimer);pressTimer=null;}};
      const showMessageMenu=()=>{longPressed=true;article.classList.add('is-active','show-quick-reactions');context.hidden=false;quickReactions.hidden=false;};
      pressTimer=null;
      article.addEventListener('pointerdown',e=>{
        if(e.target.closest('.janus-chat-quick-reactions,.janus-chat-context-menu'))return;
        if(e.pointerType==='mouse'&&e.button!==0)return;
        pointerActive=true;longPressed=false;pointerStartX=e.clientX;pointerStartY=e.clientY;
        clearPress();
        pressTimer=setTimeout(showMessageMenu,520);
      });
      article.addEventListener('pointermove',e=>{
        if(!pointerActive)return;
        const dx=e.clientX-pointerStartX,dy=e.clientY-pointerStartY;
        if(Math.abs(dx)>12||Math.abs(dy)>12)clearPress();
        if(e.pointerType!=='mouse'&&dx<0&&Math.abs(dx)>18&&Math.abs(dx)>Math.abs(dy)){
          article.style.setProperty('--janus-swipe-x',Math.max(-82,dx)+'px');
          article.classList.add('is-swiping');
        }
      });
      const finishPointer=e=>{
        clearPress();
        if(!pointerActive)return;
        const dx=e.clientX-pointerStartX,dy=e.clientY-pointerStartY;
        pointerActive=false;
        article.classList.remove('is-swiping');article.style.removeProperty('--janus-swipe-x');
        if(!longPressed&&dx<-68&&Math.abs(dx)>Math.abs(dy)){
          dismissContext();
          state.replyDraft={name:mine?'You':(m.senderName||m.senderEmail),text:String(m.message||'').slice(0,240)};
          renderReplyDraft();$('janusChatMessageInput')?.focus();
        }
      };
      article.addEventListener('pointerup',finishPointer);
      article.addEventListener('pointercancel',()=>{clearPress();pointerActive=false;article.classList.remove('is-swiping');article.style.removeProperty('--janus-swipe-x');});
      article.addEventListener('contextmenu',e=>{e.preventDefault();showMessageMenu();});
      quickReactions.addEventListener('click',e=>e.stopPropagation());
      context.addEventListener('click',e=>e.stopPropagation());
      box.append(article);
    });
    box.scrollTop=box.scrollHeight;
  };
  const renderReplyDraft = () => {
    const wrap=$('janusChatReplyPreview'); if(!wrap)return;
    wrap.replaceChildren();
    if(!state.replyDraft){wrap.hidden=true;return;}
    wrap.hidden=false;
    const label=document.createElement('span');label.textContent='Replying to '+state.replyDraft.name+': '+state.replyDraft.text;
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='×';cancel.setAttribute('aria-label','Cancel reply');cancel.addEventListener('click',()=>{state.replyDraft=null;renderReplyDraft();});
    wrap.append(label,cancel);
  };
  const renderActiveHeader = () => {
    const c=state.activeConversation;
    setText('janusChatConversationTitle',c?conversationTitle(c).toUpperCase():'SELECT A CONVERSATION');
    if(!c){setText('janusChatConversationMeta','Choose a member or create a group to begin.');}
    else {
      const members=c.members||[];const online=members.filter(m=>m.isOnline===true&&String(m.email).toLowerCase()!==currentEmail()).length;
      setText('janusChatConversationMeta',(c.type==='GROUP'?members.length+' members':'PRIVATE CONVERSATION')+' · '+online+' online');
    }
    $('janusChatMessageInput').disabled=!c;$('janusChatSend').disabled=!c;$('janusChatWallpaper').disabled=!c;
  };
  async function refreshConversations(keepSelection=true){
    if(state.listBusy)return;state.listBusy=true;state.lastConversationRefreshAt=Date.now();
    try{
      const r=await api({action:'chatListConversations'});state.conversations=r.conversations||[];
      if(keepSelection&&state.activeId){state.activeConversation=state.conversations.find(c=>c.conversationId===state.activeId)||state.activeConversation;}
      renderConversations();renderActiveHeader();
      setText('janusChatSidebarStatus',state.conversations.length+' conversation(s)');
    }catch(e){setText('janusChatSidebarStatus',e.message||'Could not load conversations.');}
    finally{state.listBusy=false;}
  }
  const latestMessageCursor = messages => messages.reduce((latest,m)=>{
    const value=String(m.createdAt||'');
    return value>latest?value:latest;
  },'');
  async function refreshMessages(markRead=true,incremental=false){
    const conversationId=state.activeId;
    if(!conversationId||state.messageBusy)return;
    state.messageBusy=true;
    const requestId=++state.messageRequestId;
    const cursor=incremental?state.messageCursor:'';
    try{
      const payload={action:'chatGetMessages',conversationId,limit:100};
      if(incremental&&state.messagesInitialized)payload.after=cursor||'1970-01-01T00:00:00.000Z';
      const r=await api(payload);
      if(state.activeId!==conversationId||state.messageRequestId!==requestId||r.conversationId!==conversationId)return;
      const incoming=Array.isArray(r.messages)?r.messages:[];
      let hasIncoming=false;
      if(incremental){
        const known=new Set(state.messages.map(messageKey));
        incoming.forEach(message=>{if(!known.has(messageKey(message))){state.messages.push(message);hasIncoming=true;}});
        state.messages.sort((a,b)=>new Date(a.createdAt||0)-new Date(b.createdAt||0));
      }else{
        state.messages=incoming;
      }
      let readStateChanged=false;
      if(Array.isArray(r.members)&&state.activeConversation){
        state.activeConversation.members=r.members;
        state.messages.forEach(message=>{
          const sentAt=new Date(message.createdAt||0).getTime();
          const nextReadBy=r.members.filter(member=>
            String(member.email||'').toLowerCase()!==String(message.senderEmail||'').toLowerCase() &&
            member.lastReadAt && new Date(member.lastReadAt).getTime()>=sentAt
          ).map(member=>String(member.email));
          const previous=(message.readBy||[]).slice().sort().join('|');
          const next=nextReadBy.slice().sort().join('|');
          if(previous!==next)readStateChanged=true;
          message.readBy=nextReadBy;
        });
        renderActiveHeader();
      }
      state.messageCursor=latestMessageCursor(state.messages);
      if(!incremental)state.messagesInitialized=true;
      localWrite('messages-'+conversationId,state.messages);
      state.pinnedMessageId=localRead('pin-'+conversationId).id||'';
      if(!incremental||hasIncoming||readStateChanged)renderMessages();
      if(markRead&&(!incremental||hasIncoming))api({action:'chatMarkRead',conversationId}).catch(()=>{});
      if(!incremental)setText('janusChatMainStatus','Messages are synced with JANUS.');
      else if(hasIncoming)setText('janusChatMainStatus','New message received.');
    }catch(e){
      if(state.activeId===conversationId&&state.messageRequestId===requestId)setText('janusChatMainStatus',e.message||'Could not load messages.');
    }finally{
      if(state.messageRequestId===requestId)state.messageBusy=false;
    }
  }
  async function openConversation(id){
    state.activeId=id;state.activeConversation=state.conversations.find(c=>c.conversationId===id)||null;
    state.messageRequestId++;state.messageBusy=false;
    state.messages=localRead('messages-'+id);
    state.messagesInitialized=false;
    state.messageCursor=latestMessageCursor(state.messages);
    state.pinnedMessageId=localRead('pin-'+id).id||'';
    $('janusChatSection')?.classList.add('janus-chat-mobile-conversation');$('janusChatSection')?.classList.remove('janus-chat-mobile-list');
    renderConversations();renderActiveHeader();renderMessages();
    setText('janusChatMainStatus',state.messages.length?'Updating messages…':'Loading messages…');
    await refreshMessages(true);
  }
  async function heartbeat(){
    if(typeof janusAccountToken==='undefined'||!janusAccountToken)return;
    try{await api({action:'chatHeartbeat'});}catch(e){console.warn('[JANUS chat] Presence update failed:',e.message);}
  }
  function startSync(){
    if(typeof janusAccountToken==='undefined'||!janusAccountToken)return;
    clearInterval(state.heartbeatTimer);clearInterval(state.pollTimer);
    heartbeat();refreshConversations(false);
    state.heartbeatTimer=setInterval(heartbeat,60000);
    // Near-real-time sync: only fetch changes for the open conversation.
    // The sidebar is refreshed less often because its unread-count query is heavier.
    state.pollTimer=setInterval(()=>{
      if(document.visibilityState!=='visible')return;
      const popup=$('janusChatSection');
      if(popup&&!popup.hidden&&state.activeId)refreshMessages(true,true);
      if(Date.now()-state.lastConversationRefreshAt>=15000)refreshConversations(true);
    },4000);
  }
  async function createSelected(){
    const button=$('janusChatDialogSubmit');button.disabled=true;
    try{
      let r;
      if(state.mode==='private'){
        const target=Array.from(state.selectedMembers.values())[0];r=await api({action:'chatCreatePrivate',targetEmail:target.email});
      }else{
        const title=$('janusChatGroupName').value.trim();if(!title)throw new Error('Please enter a group name.');
        r=await api({action:'chatCreateGroup',title,memberEmails:Array.from(state.selectedMembers.keys())});
      }
      $('janusChatDialog').hidden=true;await refreshConversations(false);if(r.conversationId)await openConversation(r.conversationId);
    }catch(e){setText('janusChatDialogStatus',e.message||'Could not create conversation.');button.disabled=false;}
  }
  $('janusChatNewPrivate')?.addEventListener('click',()=>showDialog('private'));
  $('janusChatNewGroup')?.addEventListener('click',()=>showDialog('group'));
  $('janusChatDialogClose')?.addEventListener('click',()=>$('janusChatDialog').hidden=true);
  $('janusChatDialog')?.addEventListener('click',e=>{if(e.target===$('janusChatDialog'))$('janusChatDialog').hidden=true;});
  $('janusChatDialogSubmit')?.addEventListener('click',createSelected);
  $('janusChatRefresh')?.addEventListener('click',()=>refreshConversations(true));
  $('janusChatConversationSearch')?.addEventListener('input',e=>{state.searchQuery=e.target.value.trim().toLowerCase();renderConversations();});
  $('janusChatBack')?.addEventListener('click',()=>{chatPopup?.classList.remove('janus-chat-mobile-conversation');chatPopup?.classList.add('janus-chat-mobile-list');});
  const composerInput=$('janusChatMessageInput');
  composerInput?.addEventListener('input',()=>{composerInput.style.height='auto';composerInput.style.height=Math.min(composerInput.scrollHeight,120)+'px';});
  composerInput?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('janusChatComposer')?.requestSubmit();}});

  $('janusChatComposer')?.addEventListener('submit',async e=>{
    e.preventDefault();
    const input=$('janusChatMessageInput');
    const rawMessage=input.value.trim();
    const message=state.replyDraft?'↪ Reply to '+state.replyDraft.name+': '+state.replyDraft.text+'\n'+rawMessage:rawMessage;
    const conversationId=state.activeId;
    if(!message||!conversationId||state.busy)return;

    // Render immediately so the interface never waits for the network round-trip.
    const optimisticId='local-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);
    const optimisticMessage={
      _localId:optimisticId,
      senderEmail:currentEmail(),
      senderName:(typeof janusCurrentProfile!=='undefined'&&janusCurrentProfile?.displayName)||currentEmail(),
      message,
      createdAt:new Date().toISOString(),
      readBy:[]
    };
    state.messages.push(optimisticMessage);
    localWrite('messages-'+conversationId,state.messages);
    renderMessages();
    input.value='';
    input.style.height='auto';
    state.replyDraft=null;renderReplyDraft();
    state.busy=true;
    $('janusChatSend').disabled=true;
    setText('janusChatMainStatus','Sending…');

    const conversation=state.conversations.find(c=>c.conversationId===conversationId);
    if(conversation){
      conversation.lastMessagePreview=message;
      renderConversations();
    }

    try{
      await api({action:'chatSendMessage',conversationId,message});
      if(state.activeId===conversationId){
        await refreshMessages(false);
        await refreshConversations(true);
        setText('janusChatMainStatus','Message sent and synced.');
      }
    }catch(error){
      state.messages=state.messages.filter(m=>m._localId!==optimisticId);
      localWrite('messages-'+conversationId,state.messages);
      if(state.activeId===conversationId)renderMessages();
      setText('janusChatMainStatus',error.message||'Message could not be sent.');
      if(conversation){conversation.lastMessagePreview='';refreshConversations(false);}
      input.value=message;
    }finally{
      state.busy=false;
      $('janusChatSend').disabled=!state.activeConversation;
    }
  });
  $('janusChatMessageSearch')?.addEventListener('input',e=>{state.messageQuery=e.target.value.trim().toLowerCase();renderMessages();});
  $('janusChatWallpaper')?.addEventListener('click',()=>{
    const popup=$('janusChatSection');if(!popup)return;
    popup.classList.toggle('janus-chat-wallpaper-on');
    try{localStorage.setItem('janus-chat-wallpaper',popup.classList.contains('janus-chat-wallpaper-on')?'on':'off');}catch(_){}
  });
  try{if(localStorage.getItem('janus-chat-wallpaper')==='on')$('janusChatSection')?.classList.add('janus-chat-wallpaper-on');}catch(_){}
  // Close message reaction/context popups when tapping anywhere outside their panels.
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest('.janus-chat-quick-reactions,.janus-chat-context-menu'))return;
    document.querySelectorAll('.janus-chat-message.show-quick-reactions').forEach(article=>{
      article.classList.remove('is-active','show-quick-reactions');
      const quick=article.querySelector('.janus-chat-quick-reactions');
      const menu=article.querySelector('.janus-chat-context-menu');
      if(quick)quick.hidden=true;
      if(menu)menu.hidden=true;
    });
  },true);
  const chatLauncher=$('janusChatLauncher');
  const chatPopup=$('janusChatSection');
  const closeChatPopup=()=>{if(chatPopup){chatPopup.hidden=true;chatPopup.classList.remove('janus-chat-mobile-conversation');chatPopup.classList.add('janus-chat-mobile-list');chatLauncher?.setAttribute('aria-expanded','false');}};
  chatLauncher?.addEventListener('click',()=>{
    if(!chatPopup)return;
    const opening=chatPopup.hidden;
    chatPopup.hidden=!opening;
    chatLauncher.setAttribute('aria-expanded',String(opening));
    if(opening){chatPopup.classList.add('janus-chat-mobile-list');chatPopup.classList.remove('janus-chat-mobile-conversation');if(typeof janusAccountToken!=='undefined'&&janusAccountToken){startSync();$('janusChatConversationSearch')?.focus();}}
  });
  $('janusChatPopupClose')?.addEventListener('click',closeChatPopup);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&chatPopup&&!chatPopup.hidden)closeChatPopup();});
  window.addEventListener('janus:google-verified',startSync);
  window.addEventListener('load',()=>{if(typeof janusAccountToken!=='undefined'&&janusAccountToken&&!$('janus-auth-gate')?.hidden)return;if(typeof janusAccountToken!=='undefined'&&janusAccountToken)startSync();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&typeof janusAccountToken!=='undefined'&&janusAccountToken){heartbeat();refreshConversations(true);}});
  if(typeof janusAccountToken!=='undefined'&&janusAccountToken&&$('janus-auth-gate')?.hidden)startSync();
})();
