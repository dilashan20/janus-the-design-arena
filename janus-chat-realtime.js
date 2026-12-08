/* JANUS REAL-TIME CHAT — Firebase compat adapter.
 * Load Firebase App/Auth/Firestore compat SDKs before this file.
 * Set window.JANUS_FIREBASE_CONFIG with the Firebase Web App config.
 * This adapter is deliberately read-only: sends and membership changes stay
 * on the existing trusted Apps Script API until stricter write rules are deployed.
 */
(() => {
  'use strict';
  const state = { app: null, auth: null, db: null, uid: '', conversationUnsubscribe: null, messageUnsubscribe: null, indexUnsubscribe: null, connected: false };
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
  const getJanusToken = () => typeof window.janusAccountToken !== 'undefined' ? window.janusAccountToken : '';
  const api = payload => {
    if (!getJanusToken() || typeof window.sendJanusRequest !== 'function') {
      return Promise.reject(new Error('Please sign in to JANUS first.'));
    }
    return window.sendJanusRequest(payload);
  };
  const stopConversation = () => {
    if (state.conversationUnsubscribe) state.conversationUnsubscribe();
    if (state.messageUnsubscribe) state.messageUnsubscribe();
    state.conversationUnsubscribe = null;
    state.messageUnsubscribe = null;
  };
  const disconnect = () => {
    stopConversation();
    if (state.indexUnsubscribe) state.indexUnsubscribe();
    state.indexUnsubscribe = null;
    state.connected = false;
    state.uid = '';
    if (state.auth) state.auth.signOut().catch(() => {});
  };

  async function connect() {
    if (!getJanusToken()) throw new Error('Please sign in to JANUS first.');
    if (!window.firebase || !window.JANUS_FIREBASE_CONFIG) {
      throw new Error('Firebase Web App configuration is not installed yet.');
    }
    if (!state.app) {
      state.app = window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp(window.JANUS_FIREBASE_CONFIG);
      state.auth = window.firebase.auth();
      state.db = window.firebase.firestore();
    }
    if (!state.auth.currentUser) {
      const tokenResult = await api({ action: 'chatIssueFirebaseToken' });
      if (!tokenResult || !tokenResult.success || !tokenResult.customToken) {
        throw new Error('JANUS could not issue a Firebase sign-in token.');
      }
      await state.auth.signInWithCustomToken(tokenResult.customToken);
    }
    state.uid = state.auth.currentUser.uid;
    state.connected = true;
    subscribeConversationIndex();
    emit('janus:realtime-ready', { uid: state.uid });
    return { uid: state.uid };
  }

  function subscribeConversationIndex() {
    if (!state.db || !state.uid) return;
    if (state.indexUnsubscribe) state.indexUnsubscribe();
    const ref = state.db.collection('chatUserConversations').doc(state.uid).collection('items')
      .orderBy('lastMessageAt', 'desc');
    state.indexUnsubscribe = ref.onSnapshot(snapshot => {
      const rows = snapshot.docs.map(doc => ({ ...doc.data(), conversationId: doc.id }));
      emit('janus:realtime-conversations', { conversations: rows });
    }, error => emit('janus:realtime-error', { message: error.message, scope: 'conversations' }));
  }

  function watchConversation(conversationId) {
    if (!state.connected || !state.db || !conversationId) {
      throw new Error('Connect JANUS Real-Time Chat before opening a conversation.');
    }
    stopConversation();
    const conversationRef = state.db.collection('chatConversations').doc(conversationId);
    state.conversationUnsubscribe = conversationRef.onSnapshot(doc => {
      if (doc.exists) emit('janus:realtime-conversation', { conversationId, conversation: doc.data() });
    }, error => emit('janus:realtime-error', { message: error.message, scope: 'conversation' }));

    const messagesRef = conversationRef.collection('messages').orderBy('createdAt', 'asc');
    state.messageUnsubscribe = messagesRef.onSnapshot(snapshot => {
      const messages = snapshot.docs.map(doc => ({ ...doc.data(), messageId: doc.id }))
        .filter(message => String(message.status || 'SENT') !== 'DELETED');
      emit('janus:realtime-messages', { conversationId, messages });
    }, error => emit('janus:realtime-error', { message: error.message, scope: 'messages' }));
  }

  window.JANUSRealtimeChat = {
    connect,
    disconnect,
    watchConversation,
    stopConversation,
    get connected() { return state.connected; },
    get uid() { return state.uid; }
  };

  window.addEventListener('janus:google-verified', () => {
    connect().catch(error => emit('janus:realtime-error', { message: error.message, scope: 'auth' }));
  });
  window.addEventListener('beforeunload', stopConversation);
  if (getJanusToken()) connect().catch(error => console.warn('[JANUS realtime]', error.message));
})();
