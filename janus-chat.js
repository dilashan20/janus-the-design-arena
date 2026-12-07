/* JANUS CHAT V1 — frontend integration for the authenticated JANUS Chat API. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = { conversations: [], activeId: '', activeConversation: null, messages: [], mode: 'private', selectedMembers: new Map(), busy: false, heartbeatTimer: null, pollTimer: null, listBusy: false, messageBusy: false, searchQuery: '' };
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
  const formatTime = value => { const d=new Date(value); return Number.isNaN(d.getTime())?'':d.toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}); };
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
  const renderMessages = () => {
    const box=$('janusChatMessages');box.replaceChildren();
    if(!state.messages.length){const p=document.createElement('div');p.className='janus-chat-welcome';const icon=document.createElement('span');icon.textContent='✦';const h=document.createElement('h3');h.textContent='START THE CONVERSATION';const t=document.createElement('p');t.textContent='Send the first message to this JANUS member group.';p.append(icon,h,t);box.append(p);return;}
    state.messages.forEach(m=>{
      const mine=String(m.senderEmail).toLowerCase()===currentEmail();
      const article=document.createElement('article');article.className='janus-chat-message'+(mine?' mine':'');
      const author=document.createElement('div');author.className='janus-chat-message-author';
      const sender=(state.activeConversation?.members||[]).find(member=>String(member.email).toLowerCase()===String(m.senderEmail).toLowerCase());
      if(!mine&&sender)author.append(createMemberAvatar(sender,true));
      const authorName=document.createElement('span');authorName.textContent=mine?'YOU':(m.senderName||m.senderEmail);author.append(authorName);
      const body=document.createElement('div');body.className='janus-chat-message-body';body.textContent=m.message;
      const time=document.createElement('div');time.className='janus-chat-message-time';const read=(m.readBy||[]).length>0;time.textContent=formatTime(m.createdAt)+(mine?(read?' · READ':' · SENT'):'');
      article.append(author,body,time);box.append(article);
    });
    box.scrollTop=box.scrollHeight;
  };
  const renderActiveHeader = () => {
    const c=state.activeConversation;
    setText('janusChatConversationTitle',c?conversationTitle(c).toUpperCase():'SELECT A CONVERSATION');
    if(!c){setText('janusChatConversationMeta','Choose a member or create a group to begin.');}
    else {
      const members=c.members||[];const online=members.filter(m=>m.isOnline===true&&String(m.email).toLowerCase()!==currentEmail()).length;
      setText('janusChatConversationMeta',(c.type==='GROUP'?members.length+' members':'PRIVATE CONVERSATION')+' · '+online+' online');
    }
    $('janusChatMessageInput').disabled=!c;$('janusChatSend').disabled=!c;
  };
  async function refreshConversations(keepSelection=true){
    if(state.listBusy)return;state.listBusy=true;
    try{
      const r=await api({action:'chatListConversations'});state.conversations=r.conversations||[];
      if(keepSelection&&state.activeId){state.activeConversation=state.conversations.find(c=>c.conversationId===state.activeId)||state.activeConversation;}
      renderConversations();renderActiveHeader();
      setText('janusChatSidebarStatus',state.conversations.length+' conversation(s)');
      if(state.activeId&&state.conversations.some(c=>c.conversationId===state.activeId)) await refreshMessages(true);
    }catch(e){setText('janusChatSidebarStatus',e.message||'Could not load conversations.');}
    finally{state.listBusy=false;}
  }
  async function refreshMessages(markRead=true){
    if(!state.activeId||state.messageBusy)return;state.messageBusy=true;
    try{
      const r=await api({action:'chatGetMessages',conversationId:state.activeId,limit:100});
      if(state.activeId!==r.conversationId)return;
      state.messages=r.messages||[];renderMessages();
      if(markRead){await api({action:'chatMarkRead',conversationId:state.activeId});}
      setText('janusChatMainStatus','Messages are synced with JANUS.');
    }catch(e){setText('janusChatMainStatus',e.message||'Could not load messages.');}
    finally{state.messageBusy=false;}
  }
  async function openConversation(id){
    state.activeId=id;state.activeConversation=state.conversations.find(c=>c.conversationId===id)||null;
    $('janusChatSection')?.classList.add('janus-chat-mobile-conversation');$('janusChatSection')?.classList.remove('janus-chat-mobile-list');
    renderConversations();renderActiveHeader();setText('janusChatMainStatus','Loading messages…');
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
    state.pollTimer=setInterval(()=>{if(document.visibilityState==='visible'){refreshConversations(true);}},12000);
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
    const message=input.value.trim();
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
    renderMessages();
    input.value='';
    input.style.height='auto';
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
      if(state.activeId===conversationId)setText('janusChatMainStatus','Message sent.');
      // The normal background sync will reconcile the local message with the server copy.
    }catch(error){
      state.messages=state.messages.filter(m=>m._localId!==optimisticId);
      if(state.activeId===conversationId)renderMessages();
      setText('janusChatMainStatus',error.message||'Message could not be sent.');
      if(conversation){conversation.lastMessagePreview='';refreshConversations(false);}
      input.value=message;
    }finally{
      state.busy=false;
      $('janusChatSend').disabled=!state.activeConversation;
    }
  });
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
